const mongoose = require('mongoose');
const crypto = require('crypto');

const RepoSchema = new mongoose.Schema({
  _id: { type: String, default: () => `repo_${crypto.randomUUID().slice(0, 12)}` },
  projectId: { type: String, required: true, index: true },
  squadId: { type: String, required: true, index: true },
  slug: { type: String, required: true, index: true },
  defaultBranch: { type: String, default: 'main' },
  githubUrl: { type: String, default: '' },
  branches: [{
    name: { type: String, required: true },
    headCommitId: { type: String, default: '' },
    createdBy: { type: String, default: '' },
    updatedAt: { type: String, default: () => new Date().toISOString() },
  }],
  branchTrees: [{
    branch: { type: String, required: true },
    files: [{
      path: { type: String, required: true },
      content: { type: String, default: '' },
    }],
  }],
  commits: [{
    id: { type: String, required: true },
    hash: { type: String, required: true },
    branch: { type: String, default: 'main' },
    parentId: { type: String, default: '' },
    message: { type: String, required: true },
    authorId: { type: String, default: '' },
    authorName: { type: String, default: 'Builder' },
    changes: [{
      path: String,
      status: { type: String, enum: ['added', 'modified', 'deleted'], default: 'modified' },
      prevContent: { type: String, default: '' },
      nextContent: { type: String, default: '' },
    }],
    source: { type: String, default: 'web' },
    createdAt: { type: String, default: () => new Date().toISOString() },
  }],
  pullRequests: [{
    id: { type: String, required: true },
    number: { type: Number, required: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    sourceBranch: { type: String, required: true },
    targetBranch: { type: String, default: 'main' },
    linkedTaskIds: [String],
    authorId: { type: String, default: '' },
    authorName: { type: String, default: 'Builder' },
    status: { type: String, enum: ['open', 'merged', 'closed'], default: 'open' },
    mergedBy: { type: String, default: '' },
    mergedAt: { type: String, default: '' },
    approvals: [String],
    comments: [{
      id: String,
      authorId: String,
      authorName: String,
      body: String,
      filePath: { type: String, default: '' },
      createdAt: String,
    }],
    createdAt: { type: String, default: () => new Date().toISOString() },
    updatedAt: { type: String, default: () => new Date().toISOString() },
  }],
  createdAt: { type: String, default: () => new Date().toISOString() },
  updatedAt: { type: String, default: () => new Date().toISOString() },
}, { versionKey: false });

module.exports = mongoose.model('Repo', RepoSchema);
