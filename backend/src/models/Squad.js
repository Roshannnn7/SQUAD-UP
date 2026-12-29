const mongoose = require('mongoose');
const crypto = require('crypto');

const SquadSchema = new mongoose.Schema({
  _id: { type: String, default: () => `squad_${crypto.randomUUID().slice(0, 12)}` },
  name: { type: String, required: true, trim: true },
  tagline: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  techStack: [String],
  status: { type: String, enum: ['active', 'recruiting', 'full', 'completed'], default: 'recruiting' },
  maxMembers: { type: Number, default: 6 },
  coverColor: { type: String, default: '#6C63FF' },
  totalXP: { type: Number, default: 0 },
  openToApplications: { type: Boolean, default: true },
  requireApproval: { type: Boolean, default: false },
  inviteCode: { type: String, default: () => crypto.randomBytes(4).toString('hex').toUpperCase() },
  pinnedAnnouncement: { type: String, default: '' },
  members: [{
    userId: { type: String, required: true },
    role: { type: String, enum: ['admin', 'co-admin', 'member'], default: 'member' },
    title: { type: String, default: 'Builder' },
    joinedAt: { type: String, default: () => new Date().toISOString() },
  }],
  files: [{
    id: String,
    name: String,
    fileType: String,
    sizeLabel: String,
    url: String,
    content: { type: String, default: '' },
    uploadedBy: String,
    uploadedByName: String,
    createdAt: String,
  }],
  lastActiveAt: { type: String, default: () => new Date().toISOString() },
  createdBy: { type: String, default: '' },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('Squad', SquadSchema);
