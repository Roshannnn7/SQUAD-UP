const mongoose = require('mongoose');
const crypto = require('crypto');

const ProjectSchema = new mongoose.Schema({
  _id: { type: String, default: () => `proj_${crypto.randomUUID().slice(0, 12)}` },
  name: { type: String, required: true, trim: true },
  squadId: { type: String, required: true, index: true },
  description: { type: String, default: '' },
  status: { type: String, enum: ['active', 'completed', 'on-hold'], default: 'active' },
  deadline: { type: String, default: '' },
  githubRepoUrl: { type: String, default: '' },
  hackathonId: { type: String, default: '' },
  repoId: { type: String, default: '' },
  template: { type: String, default: 'fullstack' },
  tasks: [{
    id: { type: String, default: () => `task_${crypto.randomUUID().slice(0, 10)}` },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    columnKey: { type: String, enum: ['todo', 'inProgress', 'review', 'done'], default: 'todo' },
    priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
    assigneeId: { type: String, default: '' },
    dueDate: { type: String, default: '' },
    branchName: { type: String, default: '' },
    prNumber: { type: Number, default: 0 },
    labels: [String],
    checklist: [{ text: String, done: Boolean }],
    comments: [{
      id: String,
      authorId: String,
      body: String,
      createdAt: String,
    }],
    createdAt: { type: String, default: () => new Date().toISOString() },
  }],
  createdBy: { type: String, default: '' },
  createdAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('Project', ProjectSchema);
