const mongoose = require('mongoose');
const crypto = require('crypto');

const UserSchema = new mongoose.Schema({
  _id: { type: String, default: () => `user_${crypto.randomUUID().slice(0, 12)}` },
  firebaseUid: { type: String, sparse: true, unique: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, default: '' },
  name: { type: String, required: true, trim: true },
  photoURL: { type: String, default: '' },
  university: { type: String, default: '' },
  year: { type: String, default: '' },
  branch: { type: String, default: '' },
  rollNumber: { type: String, default: '' },
  bio: { type: String, default: '' },
  skills: [{ name: String, category: String, proficiency: mongoose.Schema.Types.Mixed }],
  links: { type: mongoose.Schema.Types.Mixed, default: {} },
  interests: [String],
  goals: [String],
  timeCommitment: { type: String, default: 'moderate' },
  isLeader: { type: Boolean, default: false },
  xp: { type: Number, default: 0 },
  weeklyXP: { type: Number, default: 0 },
  level: { type: Number, default: 1 },
  streak: { type: Number, default: 1 },
  lastActiveDate: { type: String, default: '' },
  badges: [{ id: String, earnedAt: String }],
  notificationPrefs: { type: mongoose.Schema.Types.Mixed, default: {} },
  privacyPrefs: { type: mongoose.Schema.Types.Mixed, default: {} },
  appearancePrefs: { type: mongoose.Schema.Types.Mixed, default: {} },
  onboardingCompleted: { type: Boolean, default: false },
  role: { type: String, enum: ['student', 'mentor', 'admin'], default: 'student' },
  resetToken: { type: String, default: null },
  resetTokenExpires: { type: Number, default: null },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('User', UserSchema);
