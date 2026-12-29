const mongoose = require('mongoose');
const crypto = require('crypto');

const AuditLogSchema = new mongoose.Schema({
  _id: { type: String, default: () => `audit_${crypto.randomUUID().slice(0, 12)}` },
  adminId: { type: String, required: true },
  adminName: { type: String, default: 'Admin' },
  action: { type: String, required: true },
  targetType: { type: String, default: '' },
  targetId: { type: String, default: '' },
  summary: { type: String, required: true },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('AuditLog', AuditLogSchema);
