const mongoose = require('mongoose');
const crypto = require('crypto');

const DirectMessageSchema = new mongoose.Schema({
  _id: { type: String, default: () => `dm_${crypto.randomUUID().slice(0, 12)}` },
  conversationId: { type: String, required: true, index: true },
  senderId: { type: String, required: true },
  text: { type: String, required: true },
  isRead: { type: Boolean, default: false },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('DirectMessage', DirectMessageSchema);
