const mongoose = require('mongoose');
const crypto = require('crypto');

const SquadRequestSchema = new mongoose.Schema({
  _id: { type: String, default: () => `sqreq_${crypto.randomUUID().slice(0, 12)}` },
  squadId: { type: String, required: true, index: true },
  userId: { type: String, required: true, index: true },
  roleWanted: { type: String, default: 'Full-Stack Developer' },
  pitch: { type: String, default: '' },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  reviewedBy: { type: String, default: '' },
  reviewedAt: { type: String, default: '' },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('SquadRequest', SquadRequestSchema);
