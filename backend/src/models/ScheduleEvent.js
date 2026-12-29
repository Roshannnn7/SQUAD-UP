const mongoose = require('mongoose');
const crypto = require('crypto');

const ScheduleEventSchema = new mongoose.Schema({
  _id: { type: String, default: () => `ev_${crypto.randomUUID().slice(0, 12)}` },
  userId: { type: String, required: true, index: true },
  title: { type: String, required: true },
  eventDate: { type: String, required: true },
  eventTime: { type: String, required: true },
  type: { type: String, enum: ['mentor', 'squad', 'deadline', 'hackathon', 'study'], default: 'study' },
  relatedId: { type: String, default: '' },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('ScheduleEvent', ScheduleEventSchema);
