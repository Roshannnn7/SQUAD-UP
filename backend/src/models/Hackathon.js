const mongoose = require('mongoose');
const crypto = require('crypto');

const HackathonSchema = new mongoose.Schema({
  _id: { type: String, default: () => `hack_${crypto.randomUUID().slice(0, 12)}` },
  name: { type: String, required: true },
  description: { type: String, required: true },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  mode: { type: String, required: true },
  prizePool: { type: String, required: true },
  tracks: [String],
  maxTeamSize: { type: Number, default: 4 },
  logoText: { type: String, default: 'HK' },
  status: { type: String, enum: ['registrations_open', 'upcoming', 'live', 'ended'], default: 'registrations_open' },
  externalUrl: { type: String, default: '' },
  registrations: [{
    userId: String,
    squadId: { type: String, default: null },
    lookingForTeam: { type: Boolean, default: false },
    note: { type: String, default: '' },
    createdAt: String,
  }],
  createdBy: { type: String, default: '' },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('Hackathon', HackathonSchema);
