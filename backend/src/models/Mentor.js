const mongoose = require('mongoose');
const crypto = require('crypto');

const MentorSchema = new mongoose.Schema({
  _id: { type: String, default: () => `mentor_${crypto.randomUUID().slice(0, 12)}` },
  userId: { type: String, default: null },
  name: { type: String, required: true, trim: true },
  title: { type: String, required: true, trim: true },
  company: { type: String, required: true, trim: true },
  expertise: [String],
  about: { type: String, default: '' },
  experience: { type: Number, default: 1 },
  education: { type: String, default: '' },
  rating: { type: Number, default: 5.0 },
  ratingCount: { type: Number, default: 1 },
  totalSessions: { type: Number, default: 0 },
  satisfaction: { type: Number, default: 98 },
  isAvailable: { type: Boolean, default: true },
  photoURL: { type: String, default: '' },
  isFree: { type: Boolean, default: true },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('Mentor', MentorSchema);
