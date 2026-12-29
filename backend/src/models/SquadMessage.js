const mongoose = require('mongoose');
const crypto = require('crypto');

const SquadMessageSchema = new mongoose.Schema({
  _id: { type: String, default: () => `sm_${crypto.randomUUID().slice(0, 12)}` },
  squadId: { type: String, required: true, index: true },
  senderId: { type: String, required: true },
  text: { type: String, required: true },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('SquadMessage', SquadMessageSchema);
