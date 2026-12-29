const mongoose = require('mongoose');
const crypto = require('crypto');

const SubscriberSchema = new mongoose.Schema({
  _id: { type: String, default: () => `sub_${crypto.randomUUID().slice(0, 12)}` },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('Subscriber', SubscriberSchema);
