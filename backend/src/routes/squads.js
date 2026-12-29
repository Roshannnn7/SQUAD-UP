const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const store = require('../db/store');
const { verifyToken, optionalAuth } = require('../middleware/auth');
const {
  formatRelativeTime,
  awardXP,
  createNotification,
  logActivity,
} = require('../utils/gamification');

async function enrichSquad(squad, allUsersMap, allProjects, allActivities, allStandups = [], allRequests = []) {
  const members = (squad.members || []).map(m => {
    const u = allUsersMap.get(m.userId);
    return {
      id: m.userId,
      name: u?.name || 'Member',
      photoURL: u?.photoURL || null,
      university: u?.university || '',
      skills: (u?.skills || []).slice(0, 4).map(sk => sk.name || sk),
      level: u?.level || 1,
      role: m.role || 'member',
      title: m.title || (m.role === 'admin' ? 'Squad Lead' : 'Contributor'),
      joinedAt: m.joinedAt ? m.joinedAt.split('T')[0] : '',
    };
  });
  const squadProjects = allProjects.filter(p => p.squadId === squad.id);
  const recentActs = (allActivities || [])
    .filter(a => a.squadId === squad.id)
    .slice(0, 8)
    .map(a => ({
      id: a.id,
      type: a.type,
      icon: a.icon,
      message: a.message,
      time: formatRelativeTime(a.createdAt),
    }));

  const inviteCode = squad.inviteCode || squad.id.replace(/[^a-zA-Z0-9]/g, '').slice(-8).toUpperCase();

  const standups = (allStandups || [])
    .filter(s => s.squadId === squad.id)
    .slice(0, 12)
    .map(s => {
      const u = allUsersMap.get(s.userId);
      return {
        id: s.id,
        userId: s.userId,
        userName: u?.name || 'Member',
        userPhotoURL: u?.photoURL || null,
        yesterday: s.yesterday || '',
        today: s.today || '',
        blockers: s.blockers || '',
        createdAt: s.createdAt,
        relativeTime: formatRelativeTime(s.createdAt),
      };
    });

  const pendingRequests = (allRequests || [])
    .filter(r => r.squadId === squad.id && r.status === 'pending')
    .map(r => {
      const u = allUsersMap.get(r.userId);
      return {
        id: r.id,
        userId: r.userId,
        userName: u?.name || 'Builder',
        userPhotoURL: u?.photoURL || null,
        university: u?.university || '',
        skills: (u?.skills || []).slice(0, 4).map(sk => sk.name || sk),
        roleWanted: r.roleWanted || 'Builder',
        pitch: r.pitch || '',
        createdAt: r.createdAt,
        relativeTime: formatRelativeTime(r.createdAt),
      };
    });

  return {
    id: squad.id,
    name: squad.name,
    tagline: squad.tagline,
    description: squad.description || '',
    techStack: squad.techStack || [],
    status: squad.status || 'active',
    maxMembers: squad.maxMembers || 6,
    coverColor: squad.coverColor || '#0A84FF',
    totalXP: squad.totalXP || 0,
    openToApplications: squad.openToApplications !== false,
    requireApproval: Boolean(squad.requireApproval),
    inviteCode,
    pinnedAnnouncement: squad.pinnedAnnouncement || '',
    members,
    projects: squadProjects.length,
    lastActive: formatRelativeTime(squad.lastActiveAt || squad.createdAt),
    createdAt: squad.createdAt ? squad.createdAt.split('T')[0] : '',
    files: squad.files || [],
    activities: recentActs,
    standups,
    pendingRequests,
  };
}

function emitSquadUpdated(req, squadId) {
  const io = req.app.get('io');
  if (io && squadId) io.to(squadId).emit('squad:updated', { squadId });
}

// GET /api/squads
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { status, search } = req.query;
    const [squads, users, projects] = await Promise.all([
      store.squads.find({}, { sort: { lastActiveAt: -1 } }),
      store.users.find({}),
      store.projects.find({}),
    ]);

    const userMap = new Map(users.map(u => [u.id, u]));
    let enriched = await Promise.all(squads.map(s => enrichSquad(s, userMap, projects, [])));

    if (status && status !== 'All') {
      enriched = enriched.filter(s => s.status.toLowerCase() === status.toLowerCase());
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      enriched = enriched.filter(
        s => s.name.toLowerCase().includes(q)
          || s.tagline.toLowerCase().includes(q)
          || s.techStack.some(t => t.toLowerCase().includes(q))
      );
    }

    res.status(200).json({ success: true, count: enriched.length, data: enriched });
  } catch (error) {
    console.error('Get squads error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/squads/invite/:code — inspect invite code before joining
router.get('/invite/:code', optionalAuth, async (req, res) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const squads = await store.squads.find({});
    const match = squads.find(
      s => (s.inviteCode || s.id.replace(/[^a-zA-Z0-9]/g, '').slice(-8)).toUpperCase() === code
    );
    if (!match) return res.status(404).json({ success: false, error: 'Invalid or expired invite code.' });
    const [users, projects] = await Promise.all([store.users.find({}), store.projects.find({ squadId: match.id })]);
    const detail = await enrichSquad(match, new Map(users.map(u => [u.id, u])), projects, []);
    res.status(200).json({ success: true, data: detail });
  } catch (error) {
    console.error('Get squad by invite error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/squads/invite/:code/join — join directly via shareable invite code/link
router.post('/invite/:code/join', verifyToken, async (req, res) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const squads = await store.squads.find({});
    const squad = squads.find(
      s => (s.inviteCode || s.id.replace(/[^a-zA-Z0-9]/g, '').slice(-8)).toUpperCase() === code
    );
    if (!squad) return res.status(404).json({ success: false, error: 'Invalid or expired invite code.' });

    const members = [...(squad.members || [])];
    if (members.some(m => m.userId === req.user.id)) {
      return res.status(200).json({ success: true, alreadyMember: true, data: { id: squad.id } });
    }
    if (members.length >= (squad.maxMembers || 6)) {
      return res.status(400).json({ success: false, error: 'This squad is already full.' });
    }

    const now = new Date().toISOString();
    members.push({ userId: req.user.id, role: 'member', title: 'Contributor', joinedAt: now });
    const nextStatus = members.length >= (squad.maxMembers || 6) ? 'full' : squad.status;
    await store.squads.updateById(squad.id, { members, status: nextStatus, lastActiveAt: now });

    const io = req.app.get('io');
    await logActivity({
      userId: req.user.id,
      squadId: squad.id,
      type: 'join',
      icon: 'UserPlus',
      message: `${req.user.name} joined ${squad.name} via invite link`,
    });
    const xpResult = await awardXP(io, req.user.id, 30, `Joined squad ${squad.name}`, squad.id);
    emitSquadUpdated(req, squad.id);

    res.status(200).json({ success: true, data: { id: squad.id }, xpEarned: 30, xpResult });
  } catch (error) {
    console.error('Join by invite error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/squads/:id
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const squad = await store.squads.findById(req.params.id);
    if (!squad) return res.status(404).json({ success: false, error: 'Squad not found' });

    const [users, projects, activities, messages, standups, requests] = await Promise.all([
      store.users.find({}),
      store.projects.find({ squadId: squad.id }),
      store.activities.find({ squadId: squad.id }, { sort: { createdAt: -1 }, limit: 15 }),
      store.squadMessages.find({ squadId: squad.id }, { sort: { createdAt: 1 }, limit: 100 }),
      store.standups.find({ squadId: squad.id }, { sort: { createdAt: -1 }, limit: 20 }),
      store.squadRequests.find({ squadId: squad.id }, { sort: { createdAt: -1 } }),
    ]);

    const userMap = new Map(users.map(u => [u.id, u]));
    const detail = await enrichSquad(squad, userMap, projects, activities, standups, requests);
    const hasPendingRequest = req.user ? requests.some(r => r.userId === req.user.id && r.status === 'pending') : false;

    const formattedProjects = projects.map(p => {
      const tasks = p.tasks || [];
      const doneCount = tasks.filter(t => t.columnKey === 'done').length;
      const progress = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;
      return {
        id: p.id,
        name: p.name,
        squadId: p.squadId,
        description: p.description,
        status: p.status,
        deadline: p.deadline || 'TBD',
        tasksTotal: tasks.length,
        tasksDone: doneCount,
        progress,
      };
    });

    const formattedMessages = messages.map(m => {
      const sender = userMap.get(m.senderId);
      return {
        id: m.id,
        roomId: m.squadId,
        senderId: m.senderId,
        senderName: sender?.name || 'Member',
        senderPhotoURL: sender?.photoURL || null,
        text: m.text,
        createdAt: m.createdAt,
      };
    });

    res.status(200).json({
      success: true,
      data: {
        ...detail,
        hasPendingRequest,
        projectList: formattedProjects,
        messages: formattedMessages,
      },
    });
  } catch (error) {
    console.error('Get squad detail error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/squads
router.post('/', verifyToken, async (req, res) => {
  try {
    const { name, tagline, description = '', techStack = [], maxMembers = 6, coverColor = '#0A84FF', openToApplications = true, requireApproval = false } = req.body;
    if (!name || !name.trim() || !tagline || !tagline.trim()) {
      return res.status(400).json({ success: false, error: 'Squad name and tagline are required.' });
    }

    const now = new Date().toISOString();
    const created = await store.squads.insert({
      name: name.trim(),
      tagline: tagline.trim(),
      description: description.trim(),
      techStack,
      status: openToApplications ? 'recruiting' : 'active',
      maxMembers: Number(maxMembers) || 6,
      coverColor,
      totalXP: 50,
      openToApplications: Boolean(openToApplications),
      requireApproval: Boolean(requireApproval),
      inviteCode: crypto.randomBytes(4).toString('hex').toUpperCase(),
      pinnedAnnouncement: '',
      members: [{ userId: req.user.id, role: 'admin', title: 'Squad Lead', joinedAt: now }],
      files: [],
      lastActiveAt: now,
      createdBy: req.user.id,
      createdAt: now,
    });

    const io = req.app.get('io');
    await logActivity({
      userId: req.user.id,
      squadId: created.id,
      type: 'squad',
      icon: 'Users',
      message: `${req.user.name} created squad "${created.name}"`,
    });
    const xpResult = await awardXP(io, req.user.id, 50, `Created squad ${created.name}`, created.id);

    const users = await store.users.find({});
    const userMap = new Map(users.map(u => [u.id, u]));
    const enriched = await enrichSquad(created, userMap, [], []);

    res.status(201).json({ success: true, data: enriched, xpEarned: 50, xpResult });
  } catch (error) {
    console.error('Create squad error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PUT /api/squads/:id
router.put('/:id', verifyToken, async (req, res) => {
  try {
    const squad = await store.squads.findById(req.params.id);
    if (!squad) return res.status(404).json({ success: false, error: 'Squad not found' });

    const isAdmin = (squad.members || []).some(m => m.userId === req.user.id && (m.role === 'admin' || m.role === 'co-admin'));
    if (!isAdmin) return res.status(403).json({ success: false, error: 'Only squad admins can edit squad settings.' });

    const { name, tagline, description, techStack, status, maxMembers, coverColor, openToApplications, requireApproval, pinnedAnnouncement } = req.body;
    const patch = { lastActiveAt: new Date().toISOString() };
    if (name !== undefined) patch.name = name;
    if (tagline !== undefined) patch.tagline = tagline;
    if (description !== undefined) patch.description = description;
    if (techStack !== undefined) patch.techStack = techStack;
    if (status !== undefined) patch.status = status;
    if (maxMembers !== undefined) patch.maxMembers = Number(maxMembers) || squad.maxMembers;
    if (coverColor !== undefined) patch.coverColor = coverColor;
    if (openToApplications !== undefined) patch.openToApplications = Boolean(openToApplications);
    if (requireApproval !== undefined) patch.requireApproval = Boolean(requireApproval);
    if (pinnedAnnouncement !== undefined) patch.pinnedAnnouncement = String(pinnedAnnouncement || '').trim();

    const updated = await store.squads.updateById(squad.id, patch);
    emitSquadUpdated(req, squad.id);
    const users = await store.users.find({});
    const projects = await store.projects.find({ squadId: squad.id });
    const enriched = await enrichSquad(updated, new Map(users.map(u => [u.id, u])), projects, []);

    res.status(200).json({ success: true, data: enriched });
  } catch (error) {
    console.error('Update squad error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// DELETE /api/squads/:id
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const squad = await store.squads.findById(req.params.id);
    if (!squad) return res.status(404).json({ success: false, error: 'Squad not found' });
    const isAdmin = (squad.members || []).some(m => m.userId === req.user.id && m.role === 'admin');
    if (!isAdmin) return res.status(403).json({ success: false, error: 'Only the squad admin can delete this squad.' });

    await store.projects.deleteMany({ squadId: squad.id });
    await store.squadMessages.deleteMany({ squadId: squad.id });
    await store.squads.deleteById(squad.id);
    res.status(200).json({ success: true, message: 'Squad deleted.' });
  } catch (error) {
    console.error('Delete squad error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/squads/:id/join
router.post('/:id/join', verifyToken, async (req, res) => {
  try {
    const squad = await store.squads.findById(req.params.id);
    if (!squad) return res.status(404).json({ success: false, error: 'Squad not found' });

    const members = [...(squad.members || [])];
    if (members.some(m => m.userId === req.user.id)) {
      return res.status(400).json({ success: false, error: 'You are already a member of this squad.' });
    }
    if (members.length >= (squad.maxMembers || 6)) {
      return res.status(400).json({ success: false, error: 'This squad is currently full.' });
    }

    const now = new Date().toISOString();
    members.push({ userId: req.user.id, role: 'member', joinedAt: now });
    const nextStatus = members.length >= (squad.maxMembers || 6) ? 'full' : squad.status;

    const updated = await store.squads.updateById(squad.id, {
      members,
      status: nextStatus,
      lastActiveAt: now,
    });

    const io = req.app.get('io');
    await logActivity({
      userId: req.user.id,
      squadId: squad.id,
      type: 'join',
      icon: 'UserPlus',
      message: `${req.user.name} joined ${squad.name}`,
    });

    const adminMember = members.find(m => m.role === 'admin' && m.userId !== req.user.id);
    if (adminMember) {
      await createNotification(io, adminMember.userId, {
        type: 'squad',
        title: `${req.user.name} joined ${squad.name}`,
        description: `Your squad now has ${members.length} members.`,
        link: `/squads/${squad.id}`,
      });
    }

    const xpResult = await awardXP(io, req.user.id, 30, `Joined squad ${squad.name}`, squad.id);
    const users = await store.users.find({});
    const projects = await store.projects.find({ squadId: squad.id });
    const enriched = await enrichSquad(updated, new Map(users.map(u => [u.id, u])), projects, []);

    res.status(200).json({ success: true, data: enriched, xpEarned: 30, xpResult });
  } catch (error) {
    console.error('Join squad error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/squads/:id/leave
router.post('/:id/leave', verifyToken, async (req, res) => {
  try {
    const squad = await store.squads.findById(req.params.id);
    if (!squad) return res.status(404).json({ success: false, error: 'Squad not found' });

    const remaining = (squad.members || []).filter(m => m.userId !== req.user.id);
    if (remaining.length === (squad.members || []).length) {
      return res.status(400).json({ success: false, error: 'You are not a member of this squad.' });
    }

    if (remaining.length > 0 && !remaining.some(m => m.role === 'admin')) {
      remaining[0].role = 'admin';
    }

    const nextStatus = squad.status === 'full' && remaining.length < (squad.maxMembers || 6) ? 'recruiting' : squad.status;
    await store.squads.updateById(squad.id, { members: remaining, status: nextStatus, lastActiveAt: new Date().toISOString() });

    await logActivity({
      userId: req.user.id,
      squadId: squad.id,
      type: 'leave',
      icon: 'Users',
      message: `${req.user.name} left ${squad.name}`,
    });

    res.status(200).json({ success: true, message: `Left ${squad.name}.` });
  } catch (error) {
    console.error('Leave squad error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/squads/:id/invite — add/invite a community member
router.post('/:id/invite', verifyToken, async (req, res) => {
  try {
    const { userId, email } = req.body;
    const squad = await store.squads.findById(req.params.id);
    if (!squad) return res.status(404).json({ success: false, error: 'Squad not found' });

    const isMember = (squad.members || []).some(m => m.userId === req.user.id);
    if (!isMember) return res.status(403).json({ success: false, error: 'Join the squad before inviting members.' });

    const target = userId
      ? await store.users.findById(userId)
      : email
        ? await store.users.findOne({ email: email.trim().toLowerCase() })
        : null;

    if (!target) return res.status(404).json({ success: false, error: 'User not found.' });

    const members = [...(squad.members || [])];
    if (members.some(m => m.userId === target.id)) {
      return res.status(400).json({ success: false, error: `${target.name} is already in this squad.` });
    }
    if (members.length >= (squad.maxMembers || 6)) {
      return res.status(400).json({ success: false, error: 'Squad has reached its member capacity.' });
    }

    const now = new Date().toISOString();
    members.push({ userId: target.id, role: 'member', joinedAt: now });
    const nextStatus = members.length >= (squad.maxMembers || 6) ? 'full' : squad.status;

    const updated = await store.squads.updateById(squad.id, { members, status: nextStatus, lastActiveAt: now });
    const io = req.app.get('io');
    await createNotification(io, target.id, {
      type: 'squad',
      title: `Added to squad ${squad.name}`,
      description: `${req.user.name} added you to ${squad.name}. Jump into the chat and project board!`,
      link: `/squads/${squad.id}`,
    });
    await logActivity({
      userId: target.id,
      squadId: squad.id,
      type: 'join',
      icon: 'UserPlus',
      message: `${target.name} joined ${squad.name}`,
    });

    const users = await store.users.find({});
    const projects = await store.projects.find({ squadId: squad.id });
    const enriched = await enrichSquad(updated, new Map(users.map(u => [u.id, u])), projects, []);

    res.status(200).json({ success: true, data: enriched });
  } catch (error) {
    console.error('Invite member error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/squads/:id/messages
router.get('/:id/messages', verifyToken, async (req, res) => {
  try {
    const messages = await store.squadMessages.find({ squadId: req.params.id }, { sort: { createdAt: 1 }, limit: 150 });
    const users = await store.users.find({});
    const userMap = new Map(users.map(u => [u.id, u]));

    const formatted = messages.map(m => {
      const sender = userMap.get(m.senderId);
      return {
        id: m.id,
        roomId: m.squadId,
        senderId: m.senderId,
        senderName: sender?.name || 'Member',
        senderPhotoURL: sender?.photoURL || null,
        text: m.text,
        createdAt: m.createdAt,
      };
    });

    res.status(200).json({ success: true, data: formatted });
  } catch (error) {
    console.error('Get squad messages error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/squads/:id/messages
router.post('/:id/messages', verifyToken, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) return res.status(400).json({ success: false, error: 'Message text is required.' });

    const squad = await store.squads.findById(req.params.id);
    if (!squad) return res.status(404).json({ success: false, error: 'Squad not found' });

    const now = new Date().toISOString();
    const saved = await store.squadMessages.insert({
      squadId: squad.id,
      senderId: req.user.id,
      text: text.trim(),
      createdAt: now,
    });
    await store.squads.updateById(squad.id, { lastActiveAt: now });

    const payload = {
      id: saved.id,
      roomId: squad.id,
      senderId: req.user.id,
      senderName: req.user.name,
      senderPhotoURL: req.user.photoURL || null,
      text: saved.text,
      createdAt: now,
    };

    const io = req.app.get('io');
    if (io) io.to(squad.id).emit('receive_message', payload);

    res.status(201).json({ success: true, data: payload });
  } catch (error) {
    console.error('Post squad message error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/squads/:id/apply — submit join request with role & pitch
router.post('/:id/apply', verifyToken, async (req, res) => {
  try {
    const squad = await store.squads.findById(req.params.id);
    if (!squad) return res.status(404).json({ success: false, error: 'Squad not found' });

    if ((squad.members || []).some(m => m.userId === req.user.id)) {
      return res.status(400).json({ success: false, error: 'You are already a member of this squad.' });
    }
    const existing = await store.squadRequests.findOne({ squadId: squad.id, userId: req.user.id, status: 'pending' });
    if (existing) {
      return res.status(400).json({ success: false, error: 'Your join request is already pending review.' });
    }

    const { roleWanted = 'Full-Stack Developer', pitch = '' } = req.body;
    const requestDoc = await store.squadRequests.insert({
      squadId: squad.id,
      userId: req.user.id,
      roleWanted: roleWanted.trim(),
      pitch: pitch.trim(),
      status: 'pending',
    });

    const io = req.app.get('io');
    const admins = (squad.members || []).filter(m => m.role === 'admin' || m.role === 'co-admin');
    for (const adm of admins) {
      await createNotification(io, adm.userId, {
        type: 'squad',
        title: `Join request for ${squad.name}`,
        description: `${req.user.name} applied as ${requestDoc.roleWanted}.`,
        link: `/squads/${squad.id}`,
      });
    }
    emitSquadUpdated(req, squad.id);
    res.status(201).json({ success: true, data: requestDoc });
  } catch (error) {
    console.error('Apply squad error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/squads/:id/requests/:reqId/review
router.post('/:id/requests/:reqId/review', verifyToken, async (req, res) => {
  try {
    const squad = await store.squads.findById(req.params.id);
    if (!squad) return res.status(404).json({ success: false, error: 'Squad not found' });

    const isAdmin = (squad.members || []).some(m => m.userId === req.user.id && (m.role === 'admin' || m.role === 'co-admin'));
    if (!isAdmin) return res.status(403).json({ success: false, error: 'Only squad leads can review requests.' });

    const reqDoc = await store.squadRequests.findById(req.params.reqId);
    if (!reqDoc || reqDoc.squadId !== squad.id) return res.status(404).json({ success: false, error: 'Request not found' });

    const decision = req.body.decision === 'approve' ? 'approved' : 'rejected';
    const now = new Date().toISOString();
    await store.squadRequests.updateById(reqDoc.id, { status: decision, reviewedBy: req.user.id, reviewedAt: now });

    const io = req.app.get('io');
    if (decision === 'approved') {
      const members = [...(squad.members || [])];
      if (!members.some(m => m.userId === reqDoc.userId)) {
        if (members.length >= (squad.maxMembers || 6)) {
          return res.status(400).json({ success: false, error: 'Squad has reached member capacity.' });
        }
        members.push({ userId: reqDoc.userId, role: 'member', title: reqDoc.roleWanted || 'Contributor', joinedAt: now });
        const nextStatus = members.length >= (squad.maxMembers || 6) ? 'full' : squad.status;
        await store.squads.updateById(squad.id, { members, status: nextStatus, lastActiveAt: now });

        const targetUser = await store.users.findById(reqDoc.userId);
        await logActivity({
          userId: reqDoc.userId,
          squadId: squad.id,
          type: 'join',
          icon: 'UserPlus',
          message: `${targetUser?.name || 'Builder'} joined ${squad.name} (${reqDoc.roleWanted})`,
        });
        await awardXP(io, reqDoc.userId, 30, `Joined squad ${squad.name}`, squad.id);
        await createNotification(io, reqDoc.userId, {
          type: 'squad',
          title: `Accepted into ${squad.name}`,
          description: `Your application as ${reqDoc.roleWanted} was approved.`,
          link: `/squads/${squad.id}`,
        });
      }
    }

    emitSquadUpdated(req, squad.id);
    res.status(200).json({ success: true, decision });
  } catch (error) {
    console.error('Review request error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PATCH /api/squads/:id/members/:memberId — update member role/specialty title
router.patch('/:id/members/:memberId', verifyToken, async (req, res) => {
  try {
    const squad = await store.squads.findById(req.params.id);
    if (!squad) return res.status(404).json({ success: false, error: 'Squad not found' });

    const isAdmin = (squad.members || []).some(m => m.userId === req.user.id && (m.role === 'admin' || m.role === 'co-admin'));
    if (!isAdmin) return res.status(403).json({ success: false, error: 'Only squad leads can update team roles.' });

    const { role, title } = req.body;
    const members = (squad.members || []).map(m => {
      if (m.userId !== req.params.memberId) return m;
      return {
        ...m,
        ...(role && ['admin', 'co-admin', 'member'].includes(role) ? { role } : {}),
        ...(title !== undefined ? { title: String(title).trim() || 'Contributor' } : {}),
      };
    });

    await store.squads.updateById(squad.id, { members, lastActiveAt: new Date().toISOString() });
    emitSquadUpdated(req, squad.id);
    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Update squad member error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// DELETE /api/squads/:id/members/:memberId — remove member
router.delete('/:id/members/:memberId', verifyToken, async (req, res) => {
  try {
    const squad = await store.squads.findById(req.params.id);
    if (!squad) return res.status(404).json({ success: false, error: 'Squad not found' });
    const isAdmin = (squad.members || []).some(m => m.userId === req.user.id && m.role === 'admin');
    if (!isAdmin) return res.status(403).json({ success: false, error: 'Only the squad admin can remove members.' });
    if (req.params.memberId === req.user.id) return res.status(400).json({ success: false, error: 'Use Leave Squad to exit yourself.' });

    const remaining = (squad.members || []).filter(m => m.userId !== req.params.memberId);
    const nextStatus = squad.status === 'full' && remaining.length < (squad.maxMembers || 6) ? 'recruiting' : squad.status;
    await store.squads.updateById(squad.id, { members: remaining, status: nextStatus, lastActiveAt: new Date().toISOString() });
    emitSquadUpdated(req, squad.id);
    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Remove member error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/squads/:id/standups — async team check-in
router.post('/:id/standups', verifyToken, async (req, res) => {
  try {
    const squad = await store.squads.findById(req.params.id);
    if (!squad) return res.status(404).json({ success: false, error: 'Squad not found' });
    const isMember = (squad.members || []).some(m => m.userId === req.user.id);
    if (!isMember) return res.status(403).json({ success: false, error: 'Join the squad to post standup updates.' });

    const { yesterday = '', today, blockers = '' } = req.body;
    if (!today || !today.trim()) {
      return res.status(400).json({ success: false, error: "Share what you're focusing on today." });
    }

    const entry = await store.standups.insert({
      squadId: squad.id,
      userId: req.user.id,
      yesterday: yesterday.trim(),
      today: today.trim(),
      blockers: blockers.trim(),
    });

    await store.squads.updateById(squad.id, { lastActiveAt: new Date().toISOString() });
    const io = req.app.get('io');
    const xpResult = await awardXP(io, req.user.id, 10, `Posted standup in ${squad.name}`, squad.id);
    await logActivity({
      userId: req.user.id,
      squadId: squad.id,
      type: 'standup',
      icon: 'CheckCircle',
      message: `${req.user.name} posted a standup check-in: "${today.trim().slice(0, 60)}"`,
    });
    emitSquadUpdated(req, squad.id);

    res.status(201).json({ success: true, data: entry, xpEarned: 10, xpResult });
  } catch (error) {
    console.error('Standup error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/squads/:id/files — supports links, inline markdown docs, and uploaded file content
router.post('/:id/files', verifyToken, async (req, res) => {
  try {
    const { name, url = '', content = '', fileType = 'link', sizeLabel = 'Shared Resource' } = req.body;
    if (!name || !name.trim() || (!url?.trim() && !content?.trim())) {
      return res.status(400).json({ success: false, error: 'Title and either a URL or file/note content are required.' });
    }

    const squad = await store.squads.findById(req.params.id);
    if (!squad) return res.status(404).json({ success: false, error: 'Squad not found' });

    const fileId = `sf_${crypto.randomUUID().slice(0, 10)}`;
    const fileEntry = {
      id: fileId,
      name: name.trim(),
      url: url.trim() || `/api/squads/${squad.id}/files/${fileId}/download`,
      content: content || '',
      fileType,
      sizeLabel,
      uploadedBy: req.user.id,
      uploadedByName: req.user.name,
      createdAt: new Date().toISOString(),
    };

    const files = [...(squad.files || []), fileEntry];
    await store.squads.updateById(squad.id, { files, lastActiveAt: new Date().toISOString() });
    emitSquadUpdated(req, squad.id);
    res.status(201).json({ success: true, data: fileEntry });
  } catch (error) {
    console.error('Add squad file error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/squads/:id/files/:fileId/download
router.get('/:id/files/:fileId/download', async (req, res) => {
  try {
    const squad = await store.squads.findById(req.params.id);
    if (!squad) return res.status(404).send('Squad not found');
    const file = (squad.files || []).find(f => f.id === req.params.fileId);
    if (!file) return res.status(404).send('File not found');

    const safeName = file.name.replace(/[^\w.-]/g, '_');
    const content = file.content || '';
    if (content.startsWith('data:')) {
      const m = content.match(/^data:([^;]+);base64,(.+)$/);
      if (m) {
        const buf = Buffer.from(m[2], 'base64');
        res.setHeader('Content-Type', m[1]);
        res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
        return res.send(buf);
      }
    }

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName.endsWith('.md') || safeName.includes('.') ? safeName : `${safeName}.md`}"`);
    res.send(content || file.url);
  } catch (error) {
    console.error('Download file error:', error);
    res.status(500).send('Server error');
  }
});

// DELETE /api/squads/:id/files/:fileId
router.delete('/:id/files/:fileId', verifyToken, async (req, res) => {
  try {
    const squad = await store.squads.findById(req.params.id);
    if (!squad) return res.status(404).json({ success: false, error: 'Squad not found' });
    const files = (squad.files || []).filter(f => f.id !== req.params.fileId);
    await store.squads.updateById(squad.id, { files });
    res.status(200).json({ success: true, message: 'File removed.' });
  } catch (error) {
    console.error('Delete squad file error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

module.exports = router;
