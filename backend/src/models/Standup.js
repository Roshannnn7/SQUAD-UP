const mongoose = require('mongoose');
const crypto = require('crypto');

const StandupSchema = new mongoose.Schema({
  _id: { type: String, default: () => `stand_${crypto.randomUUID().slice(0, 12)}` },
  squadId: { type: String, required: true, index: true },
  userId: { type: String, required: true },
  yesterday: { type: String, default: '' },
  today: { type: String, required: true },
  blockers: { type: String, default: '' },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('Standup', StandupSchema);
