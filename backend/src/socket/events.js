const crypto = require('crypto');
const { resolveUserFromToken } = require('../middleware/auth');
const store = require('../db/store');
const { createNotification } = require('../utils/gamification');

const onlineUsers = new Map();

function getOnlineUserIds() {
  return Array.from(onlineUsers.keys());
}

function setupSocketHandlers(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) return next();
      const resolved = await resolveUserFromToken(token);
      if (resolved) {
        const candidate = resolved.firebaseDecoded ? resolved.user : resolved;
        if (candidate && candidate.status !== 'suspended') {
          socket.user = candidate;
        }
      }
    } catch {
      // Ignore invalid token on passive socket handshake
    }
    next();
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    if (user) {
      socket.join(`user:${user.id}`);
      if (!onlineUsers.has(user.id)) {
        onlineUsers.set(user.id, new Set());
      }
      onlineUsers.get(user.id).add(socket.id);
      io.emit('presence:update', { onlineUserIds: getOnlineUserIds() });
    }

    socket.on('get_online_users', (cb) => {
      if (typeof cb === 'function') cb(getOnlineUserIds());
    });

    socket.on('join_room', (roomId) => {
      if (roomId) socket.join(roomId);
    });

    socket.on('leave_room', (roomId) => {
      if (roomId) socket.leave(roomId);
    });

    socket.on('join_project', (projectId) => {
      if (projectId) socket.join(`project:${projectId}`);
    });

    socket.on('leave_project', (projectId) => {
      if (projectId) socket.leave(`project:${projectId}`);
    });

    socket.on('send_message', async (data) => {
      try {
        if (!data || !data.roomId || !data.text || !data.text.trim()) return;
        const senderId = socket.user?.id || data.senderId;
        if (!senderId) return;

        const sender = await store.users.findById(senderId);
        const now = new Date().toISOString();
        const id = `sm_${crypto.randomUUID().slice(0, 12)}`;
        const cleanText = data.text.trim();

        const squad = await store.squads.findById(data.roomId);
        if (squad) {
          await store.squadMessages.insert({
            id,
            squadId: data.roomId,
            senderId,
            text: cleanText,
            createdAt: now,
          });
          await store.squads.updateById(data.roomId, { lastActiveAt: now });
        }

        const payload = {
          id,
          roomId: data.roomId,
          senderId,
          senderName: sender?.name || data.senderName || 'Member',
          senderPhotoURL: sender?.photoURL || null,
          text: cleanText,
          createdAt: now,
        };
        io.to(data.roomId).emit('receive_message', payload);
      } catch (err) {
        console.error('Socket send_message error:', err);
      }
    });

    socket.on('typing', (data) => {
      if (!data || !data.roomId) return;
      socket.to(data.roomId).emit('user_typing', {
        roomId: data.roomId,
        userId: socket.user?.id,
        userName: socket.user?.name || data.userName || 'Someone',
        isTyping: Boolean(data.isTyping),
      });
    });

    socket.on('join_dm', (conversationId) => {
      if (conversationId) socket.join(`dm:${conversationId}`);
    });

    socket.on('dm_typing', (data) => {
      if (!data || !data.conversationId) return;
      socket.to(`dm:${data.conversationId}`).emit('dm_user_typing', {
        conversationId: data.conversationId,
        userId: socket.user?.id,
        userName: socket.user?.name,
        isTyping: Boolean(data.isTyping),
      });
    });

    socket.on('send_dm', async (data) => {
      try {
        if (!socket.user || !data || !data.conversationId || !data.text?.trim()) return;
        const conv = await store.conversations.findById(data.conversationId);
        if (!conv || !(conv.participants || []).includes(socket.user.id)) return;

        const now = new Date().toISOString();
        const cleanText = data.text.trim();
        const msg = await store.directMessages.insert({
          conversationId: conv.id,
          senderId: socket.user.id,
          text: cleanText,
          isRead: false,
          createdAt: now,
        });
        await store.conversations.updateById(conv.id, { lastMessageAt: now });

        const recipientId = (conv.participants || []).find(p => p !== socket.user.id);
        const payload = {
          id: msg.id,
          conversationId: conv.id,
          senderId: socket.user.id,
          senderName: socket.user.name,
          text: cleanText,
          isRead: false,
          createdAt: now,
        };

        io.to(`dm:${conv.id}`).emit('receive_dm', payload);
        if (recipientId) {
          io.to(`user:${recipientId}`).emit('dm:notification', payload);
          await createNotification(io, recipientId, {
            type: 'message',
            title: `New message from ${socket.user.name}`,
            description: cleanText.length > 80 ? `${cleanText.slice(0, 77)}...` : cleanText,
            link: `/messages?conv=${conv.id}`,
          });
        }
      } catch (err) {
        console.error('Socket send_dm error:', err);
      }
    });

    socket.on('disconnect', () => {
      if (user && onlineUsers.has(user.id)) {
        const sockets = onlineUsers.get(user.id);
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(user.id);
        }
        io.emit('presence:update', { onlineUserIds: getOnlineUserIds() });
      }
    });
  });
}

module.exports = {
  setupSocketHandlers,
  getOnlineUserIds,
};
