const mongoose = require('mongoose');
const crypto = require('crypto');

const MentorSessionSchema = new mongoose.Schema({
  _id: { type: String, default: () => `session_${crypto.randomUUID().slice(0, 12)}` },
  mentorId: { type: String, required: true, index: true },
  studentId: { type: String, required: true, index: true },
  sessionType: { type: String, required: true },
  scheduledDate: { type: String, required: true },
  scheduledTime: { type: String, required: true },
  duration: { type: Number, default: 45 },
  notes: { type: String, default: '' },
  status: { type: String, enum: ['confirmed', 'completed', 'cancelled'], default: 'confirmed' },
  studentRating: { type: Number, default: null },
  studentReview: { type: String, default: '' },
  xpAwarded: { type: Number, default: 75 },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('MentorSession', MentorSessionSchema);
