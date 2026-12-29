const express = require('express');
const router = express.Router();
const store = require('../db/store');
const { verifyToken } = require('../middleware/auth');
const { formatRelativeTime, createNotification } = require('../utils/gamification');
const { getOnlineUserIds } = require('../socket/events');

// GET /api/messages/conversations
router.get('/conversations', verifyToken, async (req, res) => {
  try {
    const [convs, allUsers, allMsgs] = await Promise.all([
      store.conversations.find({ participants: req.user.id }, { sort: { lastMessageAt: -1 } }),
      store.users.find({}),
      store.directMessages.find({}),
    ]);

    const userMap = new Map(allUsers.map(u => [u.id, u]));
    const onlineSet = new Set(getOnlineUserIds());

    const formatted = convs.map(c => {
      const otherId = (c.participants || []).find(p => p !== req.user.id) || req.user.id;
      const other = userMap.get(otherId);
      const convMsgs = allMsgs
        .filter(m => m.conversationId === c.id)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const lastMsg = convMsgs[convMsgs.length - 1];
      const unread = convMsgs.filter(m => m.senderId !== req.user.id && !m.isRead).length;

      return {
        id: c.id,
        user: {
          id: otherId,
          name: other?.name || 'Community Member',
          university: other?.university || 'SquadUp',
          photoURL: other?.photoURL || null,
          isOnline: onlineSet.has(otherId) && other?.privacyPrefs?.showOnlineStatus !== false,
        },
        lastMessage: lastMsg?.text || 'Start a conversation',
        timestamp: lastMsg ? formatRelativeTime(lastMsg.createdAt) : formatRelativeTime(c.createdAt),
        unread,
        lastMessageAt: lastMsg?.createdAt || c.lastMessageAt,
      };
    });

    res.status(200).json({ success: true, data: formatted });
  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/messages/conversations — start or fetch 1:1 conversation
router.post('/conversations', verifyToken, async (req, res) => {
  try {
    const { recipientId } = req.body;
    if (!recipientId || recipientId === req.user.id) {
      return res.status(400).json({ success: false, error: 'Valid recipientId is required.' });
    }

    const recipient = await store.users.findById(recipientId);
    if (!recipient) return res.status(404).json({ success: false, error: 'User not found' });

    const existingList = await store.conversations.find({ participants: req.user.id });
    let conv = existingList.find(c => (c.participants || []).includes(recipientId));

    if (!conv) {
      const now = new Date().toISOString();
      conv = await store.conversations.insert({
        participants: [req.user.id, recipientId],
        lastMessageAt: now,
        createdAt: now,
      });
    }

    const onlineSet = new Set(getOnlineUserIds());
    res.status(200).json({
      success: true,
      data: {
        id: conv.id,
        user: {
          id: recipient.id,
          name: recipient.name,
          university: recipient.university || 'SquadUp',
          photoURL: recipient.photoURL || null,
          isOnline: onlineSet.has(recipient.id),
        },
        lastMessage: 'Start a conversation',
        timestamp: 'just now',
        unread: 0,
      },
    });
  } catch (error) {
    console.error('Create conversation error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/messages/conversations/:id — load message history and mark read
router.get('/conversations/:id', verifyToken, async (req, res) => {
  try {
    const conv = await store.conversations.findById(req.params.id);
    if (!conv || !(conv.participants || []).includes(req.user.id)) {
      return res.status(404).json({ success: false, error: 'Conversation not found' });
    }

    const msgs = await store.directMessages.find({ conversationId: conv.id }, { sort: { createdAt: 1 } });

    // Mark incoming messages as read
    for (const m of msgs) {
      if (m.senderId !== req.user.id && !m.isRead) {
        await store.directMessages.updateById(m.id, { isRead: true });
      }
    }

    const formatted = msgs.map(m => ({
      id: m.id,
      conversationId: m.conversationId,
      senderId: m.senderId,
      text: m.text,
      isRead: m.senderId !== req.user.id ? true : Boolean(m.isRead),
      createdAt: m.createdAt,
      time: new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }));

    res.status(200).json({ success: true, data: formatted });
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/messages/conversations/:id — send DM
router.post('/conversations/:id', verifyToken, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) return res.status(400).json({ success: false, error: 'Message text is required.' });

    const conv = await store.conversations.findById(req.params.id);
    if (!conv || !(conv.participants || []).includes(req.user.id)) {
      return res.status(404).json({ success: false, error: 'Conversation not found' });
    }

    const now = new Date().toISOString();
    const cleanText = text.trim();
    const msg = await store.directMessages.insert({
      conversationId: conv.id,
      senderId: req.user.id,
      text: cleanText,
      isRead: false,
      createdAt: now,
    });
    await store.conversations.updateById(conv.id, { lastMessageAt: now });

    const payload = {
      id: msg.id,
      conversationId: conv.id,
      senderId: req.user.id,
      senderName: req.user.name,
      text: cleanText,
      isRead: false,
      createdAt: now,
      time: new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const io = req.app.get('io');
    const recipientId = (conv.participants || []).find(p => p !== req.user.id);
    if (io) {
      io.to(`dm:${conv.id}`).emit('receive_dm', payload);
      if (recipientId) {
        io.to(`user:${recipientId}`).emit('dm:notification', payload);
      }
    }
    if (recipientId) {
      await createNotification(io, recipientId, {
        type: 'message',
        title: `New message from ${req.user.name}`,
        description: cleanText.length > 80 ? `${cleanText.slice(0, 77)}...` : cleanText,
        link: `/messages?conv=${conv.id}`,
      });
    }

    res.status(201).json({ success: true, data: payload });
  } catch (error) {
    console.error('Send DM error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

module.exports = router;
