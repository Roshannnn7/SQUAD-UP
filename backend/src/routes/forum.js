const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const store = require('../db/store');
const { verifyToken, optionalAuth } = require('../middleware/auth');
const { formatRelativeTime, awardXP, createNotification } = require('../utils/gamification');

function formatThreadSummary(t, userMap, currentUserId) {
  const author = userMap.get(t.authorId);
  const upvotedBy = t.upvotedBy || [];
  return {
    id: t.id,
    title: t.title,
    body: t.body,
    preview: t.body.length > 160 ? `${t.body.slice(0, 157)}...` : t.body,
    author: {
      id: t.authorId,
      name: author?.name || 'Community Member',
      university: author?.university || 'SquadUp',
      photoURL: author?.photoURL || null,
    },
    category: t.category,
    tags: t.tags || [],
    replies: (t.replies || []).length,
    views: t.views || 0,
    upvotes: t.upvotes || 0,
    hasUpvoted: currentUserId ? upvotedBy.includes(currentUserId) : false,
    isPinned: Boolean(t.isPinned),
    isHot: (t.upvotes || 0) >= 50 || (t.replies || []).length >= 10,
    lastActivity: formatRelativeTime(t.lastActivityAt || t.createdAt),
    createdAt: t.createdAt,
  };
}

// GET /api/forum
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { category, sort = 'latest', search = '' } = req.query;
    const [allThreads, users] = await Promise.all([
      store.forumThreads.find({}),
      store.users.find({}),
    ]);

    const userMap = new Map(users.map(u => [u.id, u]));
    const categoryCounts = {};
    for (const th of allThreads) {
      categoryCounts[th.category] = (categoryCounts[th.category] || 0) + 1;
    }

    let filtered = [...allThreads];
    if (category && category !== 'All') {
      filtered = filtered.filter(t => t.category === category);
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      filtered = filtered.filter(
        t => t.title.toLowerCase().includes(q)
          || t.body.toLowerCase().includes(q)
          || (t.tags || []).some(tag => tag.toLowerCase().includes(q))
      );
    }

    filtered.sort((a, b) => {
      if ((b.isPinned ? 1 : 0) !== (a.isPinned ? 1 : 0)) {
        return (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0);
      }
      if (sort === 'hot') return (b.upvotes || 0) - (a.upvotes || 0);
      if (sort === 'discussed') return (b.replies || []).length - (a.replies || []).length;
      return (b.lastActivityAt || b.createdAt).localeCompare(a.lastActivityAt || a.createdAt);
    });

    const data = filtered.map(t => formatThreadSummary(t, userMap, req.user?.id));
    res.status(200).json({
      success: true,
      count: data.length,
      totalCount: allThreads.length,
      categoryCounts,
      data,
    });
  } catch (error) {
    console.error('Get forum error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/forum/:id
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const thread = await store.forumThreads.findById(req.params.id);
    if (!thread) return res.status(404).json({ success: false, error: 'Thread not found' });

    const updated = await store.forumThreads.updateById(thread.id, { views: (thread.views || 0) + 1 });
    const users = await store.users.find({});
    const userMap = new Map(users.map(u => [u.id, u]));

    const summary = formatThreadSummary(updated, userMap, req.user?.id);
    const replies = (updated.replies || []).map(r => {
      const au = userMap.get(r.authorId);
      const upvotedBy = r.upvotedBy || [];
      return {
        id: r.id,
        body: r.body,
        author: {
          id: r.authorId,
          name: au?.name || 'Member',
          university: au?.university || 'SquadUp',
          photoURL: au?.photoURL || null,
        },
        upvotes: r.upvotes || 0,
        hasUpvoted: req.user ? upvotedBy.includes(req.user.id) : false,
        isAccepted: Boolean(r.isAccepted),
        createdAt: r.createdAt,
        time: formatRelativeTime(r.createdAt),
      };
    });

    res.status(200).json({ success: true, data: { ...summary, replyList: replies } });
  } catch (error) {
    console.error('Get thread detail error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/forum
router.post('/', verifyToken, async (req, res) => {
  try {
    const { title, body, category = 'General Discussion', tags = [] } = req.body;
    if (!title || !title.trim() || !body || !body.trim()) {
      return res.status(400).json({ success: false, error: 'Thread title and content are required.' });
    }

    const now = new Date().toISOString();
    const created = await store.forumThreads.insert({
      title: title.trim(),
      body: body.trim(),
      authorId: req.user.id,
      category,
      tags: Array.isArray(tags) ? tags : String(tags).split(',').map(s => s.trim()).filter(Boolean),
      upvotes: 1,
      upvotedBy: [req.user.id],
      views: 1,
      isPinned: false,
      replies: [],
      createdAt: now,
      lastActivityAt: now,
    });

    const io = req.app.get('io');
    const xpResult = await awardXP(io, req.user.id, 25, 'Started a forum discussion');
    const users = await store.users.find({});
    const summary = formatThreadSummary(created, new Map(users.map(u => [u.id, u])), req.user.id);

    res.status(201).json({ success: true, data: summary, xpEarned: 25, xpResult });
  } catch (error) {
    console.error('Create thread error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/forum/:id/reply
router.post('/:id/reply', verifyToken, async (req, res) => {
  try {
    const { body } = req.body;
    if (!body || !body.trim()) return res.status(400).json({ success: false, error: 'Reply content is required.' });

    const thread = await store.forumThreads.findById(req.params.id);
    if (!thread) return res.status(404).json({ success: false, error: 'Thread not found' });

    const now = new Date().toISOString();
    const reply = {
      id: `rep_${crypto.randomUUID().slice(0, 10)}`,
      authorId: req.user.id,
      body: body.trim(),
      upvotes: 0,
      upvotedBy: [],
      isAccepted: false,
      createdAt: now,
    };

    const updated = await store.forumThreads.updateById(thread.id, {
      replies: [...(thread.replies || []), reply],
      lastActivityAt: now,
    });

    const io = req.app.get('io');
    if (thread.authorId !== req.user.id) {
      await createNotification(io, thread.authorId, {
        type: 'forum',
        title: `${req.user.name} replied to your thread`,
        description: thread.title,
        link: `/forum?thread=${thread.id}`,
      });
    }

    const xpResult = await awardXP(io, req.user.id, 10, 'Replied on community forum');
    const users = await store.users.find({});
    const userMap = new Map(users.map(u => [u.id, u]));

    const replies = (updated.replies || []).map(r => {
      const au = userMap.get(r.authorId);
      return {
        id: r.id,
        body: r.body,
        author: { id: r.authorId, name: au?.name || 'Member', university: au?.university || 'SquadUp', photoURL: au?.photoURL || null },
        upvotes: r.upvotes || 0,
        hasUpvoted: (r.upvotedBy || []).includes(req.user.id),
        isAccepted: Boolean(r.isAccepted),
        createdAt: r.createdAt,
        time: formatRelativeTime(r.createdAt),
      };
    });

    res.status(201).json({
      success: true,
      data: { ...formatThreadSummary(updated, userMap, req.user.id), replyList: replies },
      xpEarned: 10,
      xpResult,
    });
  } catch (error) {
    console.error('Reply error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PATCH /api/forum/:id/upvote
router.patch('/:id/upvote', verifyToken, async (req, res) => {
  try {
    const thread = await store.forumThreads.findById(req.params.id);
    if (!thread) return res.status(404).json({ success: false, error: 'Thread not found' });

    const upvotedBy = [...(thread.upvotedBy || [])];
    const idx = upvotedBy.indexOf(req.user.id);
    let upvotes = thread.upvotes || 0;
    let hasUpvoted = false;

    if (idx >= 0) {
      upvotedBy.splice(idx, 1);
      upvotes = Math.max(0, upvotes - 1);
      hasUpvoted = false;
    } else {
      upvotedBy.push(req.user.id);
      upvotes += 1;
      hasUpvoted = true;
    }

    await store.forumThreads.updateById(thread.id, { upvotes, upvotedBy });
    res.status(200).json({ success: true, data: { upvotes, hasUpvoted } });
  } catch (error) {
    console.error('Upvote thread error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PATCH /api/forum/:id/replies/:replyId/upvote
router.patch('/:id/replies/:replyId/upvote', verifyToken, async (req, res) => {
  try {
    const thread = await store.forumThreads.findById(req.params.id);
    if (!thread) return res.status(404).json({ success: false, error: 'Thread not found' });

    const replies = [...(thread.replies || [])];
    const rIdx = replies.findIndex(r => r.id === req.params.replyId);
    if (rIdx === -1) return res.status(404).json({ success: false, error: 'Reply not found' });

    const r = { ...replies[rIdx] };
    const upvotedBy = [...(r.upvotedBy || [])];
    const uIdx = upvotedBy.indexOf(req.user.id);
    let hasUpvoted = false;

    if (uIdx >= 0) {
      upvotedBy.splice(uIdx, 1);
      r.upvotes = Math.max(0, (r.upvotes || 0) - 1);
    } else {
      upvotedBy.push(req.user.id);
      r.upvotes = (r.upvotes || 0) + 1;
      hasUpvoted = true;
    }
    r.upvotedBy = upvotedBy;
    replies[rIdx] = r;

    await store.forumThreads.updateById(thread.id, { replies });
    res.status(200).json({ success: true, data: { upvotes: r.upvotes, hasUpvoted } });
  } catch (error) {
    console.error('Upvote reply error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PATCH /api/forum/:id/replies/:replyId/accept
router.patch('/:id/replies/:replyId/accept', verifyToken, async (req, res) => {
  try {
    const thread = await store.forumThreads.findById(req.params.id);
    if (!thread) return res.status(404).json({ success: false, error: 'Thread not found' });
    if (thread.authorId !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Only the thread author can accept an answer.' });
    }

    const replies = (thread.replies || []).map(r => ({
      ...r,
      isAccepted: r.id === req.params.replyId,
    }));
    await store.forumThreads.updateById(thread.id, { replies });

    const accepted = replies.find(r => r.id === req.params.replyId);
    if (accepted && accepted.authorId !== req.user.id) {
      const io = req.app.get('io');
      await awardXP(io, accepted.authorId, 20, 'Answer accepted on forum');
    }

    res.status(200).json({ success: true, message: 'Answer accepted.' });
  } catch (error) {
    console.error('Accept reply error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// DELETE /api/forum/:id
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const thread = await store.forumThreads.findById(req.params.id);
    if (!thread) return res.status(404).json({ success: false, error: 'Thread not found' });
    if (thread.authorId !== req.user.id) {
      return res.status(403).json({ success: false, error: 'You can only delete your own threads.' });
    }
    await store.forumThreads.deleteById(thread.id);
    res.status(200).json({ success: true, message: 'Thread deleted.' });
  } catch (error) {
    console.error('Delete thread error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

module.exports = router;
