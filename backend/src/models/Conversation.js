const mongoose = require('mongoose');
const crypto = require('crypto');

const ConversationSchema = new mongoose.Schema({
  _id: { type: String, default: () => `conv_${crypto.randomUUID().slice(0, 12)}` },
  participants: [{ type: String, required: true }],
  lastMessageAt: { type: String, default: () => new Date().toISOString() },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('Conversation', ConversationSchema);
