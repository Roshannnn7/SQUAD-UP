const mongoose = require('mongoose');
const crypto = require('crypto');

const ResourceSchema = new mongoose.Schema({
  _id: { type: String, default: () => `res_${crypto.randomUUID().slice(0, 12)}` },
  title: { type: String, required: true },
  url: { type: String, required: true },
  description: { type: String, default: '' },
  type: { type: String, enum: ['video', 'article', 'course', 'book'], default: 'article' },
  category: { type: String, required: true },
  tags: [String],
  upvotes: { type: Number, default: 0 },
  upvotedBy: [String],
  bookmarkedBy: [String],
  submittedBy: { type: String, default: '' },
  submittedByName: { type: String, default: '' },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('Resource', ResourceSchema);
