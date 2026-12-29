const mongoose = require('mongoose');
const crypto = require('crypto');

const ReportSchema = new mongoose.Schema({
  _id: { type: String, default: () => `rep_${crypto.randomUUID().slice(0, 12)}` },
  reporterId: { type: String, required: true, index: true },
  targetType: {
    type: String,
    enum: ['user', 'squad', 'forum_thread', 'resource', 'message'],
    default: 'user',
  },
  targetId: { type: String, required: true },
  targetLabel: { type: String, default: '' },
  reportedUserId: { type: String, default: '' },
  reason: { type: String, required: true },
  details: { type: String, default: '' },
  status: {
    type: String,
    enum: ['open', 'reviewing', 'resolved', 'dismissed'],
    default: 'open',
  },
  resolutionNote: { type: String, default: '' },
  resolvedBy: { type: String, default: '' },
  resolvedAt: { type: String, default: '' },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('Report', ReportSchema);
