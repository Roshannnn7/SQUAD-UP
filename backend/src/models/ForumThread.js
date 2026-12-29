const mongoose = require('mongoose');
const crypto = require('crypto');

const ForumThreadSchema = new mongoose.Schema({
  _id: { type: String, default: () => `thread_${crypto.randomUUID().slice(0, 12)}` },
  title: { type: String, required: true, trim: true },
  body: { type: String, required: true },
  authorId: { type: String, required: true, index: true },
  category: { type: String, required: true },
  tags: [String],
  upvotes: { type: Number, default: 0 },
  upvotedBy: [String],
  views: { type: Number, default: 0 },
  isPinned: { type: Boolean, default: false },
  replies: [{
    id: { type: String, default: () => `rep_${crypto.randomUUID().slice(0, 10)}` },
    authorId: { type: String, required: true },
    body: { type: String, required: true },
    upvotes: { type: Number, default: 0 },
    upvotedBy: [String],
    isAccepted: { type: Boolean, default: false },
    createdAt: { type: String, default: () => new Date().toISOString() },
  }],
  createdAt: { type: String, default: () => new Date().toISOString() },
  lastActivityAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('ForumThread', ForumThreadSchema);
