const mongoose = require('mongoose');
const crypto = require('crypto');

const ActivitySchema = new mongoose.Schema({
  _id: { type: String, default: () => `act_${crypto.randomUUID().slice(0, 12)}` },
  userId: { type: String, default: null, index: true },
  squadId: { type: String, default: null, index: true },
  type: { type: String, required: true },
  icon: { type: String, default: 'Zap' },
  message: { type: String, required: true },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('Activity', ActivitySchema);
