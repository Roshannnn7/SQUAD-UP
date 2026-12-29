const mongoose = require('mongoose');
const crypto = require('crypto');

const HackathonSubmissionSchema = new mongoose.Schema({
  _id: { type: String, default: () => `subm_${crypto.randomUUID().slice(0, 12)}` },
  hackathonId: { type: String, required: true, index: true },
  squadId: { type: String, default: '' },
  squadName: { type: String, default: 'Solo Builder' },
  projectId: { type: String, default: '' },
  title: { type: String, required: true, trim: true },
  tagline: { type: String, default: '' },
  description: { type: String, default: '' },
  track: { type: String, default: 'General' },
  demoUrl: { type: String, default: '' },
  videoUrl: { type: String, default: '' },
  repoUrl: { type: String, default: '' },
  slidesUrl: { type: String, default: '' },
  submittedBy: { type: String, required: true },
  submittedByName: { type: String, default: 'Builder' },
  upvotes: { type: Number, default: 1 },
  upvotedBy: [String],
  status: { type: String, enum: ['submitted', 'finalist', 'winner'], default: 'submitted' },
  createdAt: { type: String, default: () => new Date().toISOString() },
  updatedAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('HackathonSubmission', HackathonSubmissionSchema);
