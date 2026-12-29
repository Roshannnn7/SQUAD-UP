const mongoose = require('mongoose');
const crypto = require('crypto');

const NotificationSchema = new mongoose.Schema({
  _id: { type: String, default: () => `notif_${crypto.randomUUID().slice(0, 12)}` },
  userId: { type: String, required: true, index: true },
  type: { type: String, default: 'squad' },
  title: { type: String, required: true },
  description: { type: String, required: true },
  link: { type: String, default: '' },
  isRead: { type: Boolean, default: false },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('Notification', NotificationSchema);
