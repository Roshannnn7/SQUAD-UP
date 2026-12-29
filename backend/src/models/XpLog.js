const mongoose = require('mongoose');
const crypto = require('crypto');

const XpLogSchema = new mongoose.Schema({
  _id: { type: String, default: () => `xp_${crypto.randomUUID().slice(0, 12)}` },
  userId: { type: String, required: true, index: true },
  amount: { type: Number, required: true },
  reason: { type: String, required: true },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('XpLog', XpLogSchema);
