const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { isMongoConnected } = require('../config/db');

// Mongoose Models
const User = require('../models/User');
const Squad = require('../models/Squad');
const SquadMessage = require('../models/SquadMessage');
const Project = require('../models/Project');
const Mentor = require('../models/Mentor');
const MentorSession = require('../models/MentorSession');
const ForumThread = require('../models/ForumThread');
const Conversation = require('../models/Conversation');
const DirectMessage = require('../models/DirectMessage');
const Hackathon = require('../models/Hackathon');
const Resource = require('../models/Resource');
const ScheduleEvent = require('../models/ScheduleEvent');
const Notification = require('../models/Notification');
const Activity = require('../models/Activity');
const XpLog = require('../models/XpLog');
const Subscriber = require('../models/Subscriber');
const Repo = require('../models/Repo');
const HackathonSubmission = require('../models/HackathonSubmission');
const SquadRequest = require('../models/SquadRequest');
const Standup = require('../models/Standup');
const Report = require('../models/Report');
const AuditLog = require('../models/AuditLog');

const dataDir = path.join(__dirname, '../../data');
const uploadsDir = path.join(__dirname, '../../uploads');

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

// Lazy-init local store (prefers built-in node:sqlite on Node >= 22.5, falls back to atomic JSON file on older Node)
let sqliteDb = null;
let jsonCache = null;
const jsonPath = path.join(dataDir, 'squadup.json');
const sqlitePath = process.env.SQLITE_PATH || path.join(dataDir, 'squadup.db');

function ensureLocalDriver() {
  if (sqliteDb || jsonCache) return;
  try {
    const { DatabaseSync } = require('node:sqlite');
    sqliteDb = new DatabaseSync(sqlitePath);
    sqliteDb.exec('PRAGMA journal_mode = WAL;');
    sqliteDb.exec(`
      CREATE TABLE IF NOT EXISTS collections (
        collection TEXT NOT NULL,
        id TEXT NOT NULL,
        doc TEXT NOT NULL,
        PRIMARY KEY (collection, id)
      );
      CREATE INDEX IF NOT EXISTS idx_collections_name ON collections(collection);
    `);
  } catch {
    if (fs.existsSync(jsonPath)) {
      try {
        jsonCache = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      } catch {
        jsonCache = {};
      }
    } else {
      jsonCache = {};
    }
  }
}

function flushJson() {
  if (!jsonCache) return;
  const tmpPath = `${jsonPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(jsonCache, null, 2));
  fs.renameSync(tmpPath, jsonPath);
}

function normalizeDoc(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const id = plain.id || plain._id;
  if (id) {
    plain.id = String(id);
    plain._id = String(id);
  }
  return plain;
}

function getNestedValue(obj, dotPath) {
  return dotPath.split('.').reduce((acc, part) => (acc == null ? undefined : acc[part]), obj);
}

function matchesFilter(doc, filter = {}) {
  if (!filter || Object.keys(filter).length === 0) return true;
  for (const [key, cond] of Object.entries(filter)) {
    if (key === '$or' && Array.isArray(cond)) {
      if (!cond.some(sub => matchesFilter(doc, sub))) return false;
      continue;
    }
    if (key === '$and' && Array.isArray(cond)) {
      if (!cond.every(sub => matchesFilter(doc, sub))) return false;
      continue;
    }
    const targetKey = key === 'id' ? '_id' : key;
    const val = targetKey.includes('.') ? getNestedValue(doc, targetKey) : (doc[targetKey] ?? doc[key]);

    if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof RegExp)) {
      if ('$in' in cond) {
        if (Array.isArray(val)) {
          if (!val.some(v => cond.$in.includes(v))) return false;
        } else if (!cond.$in.includes(val)) {
          return false;
        }
      }
      if ('$ne' in cond) {
        if (val === cond.$ne) return false;
      }
      if ('$gt' in cond && !(val > cond.$gt)) return false;
      if ('$gte' in cond && !(val >= cond.$gte)) return false;
      if ('$lt' in cond && !(val < cond.$lt)) return false;
      if ('$lte' in cond && !(val <= cond.$lte)) return false;
    } else if (Array.isArray(val)) {
      if (!val.includes(cond)) return false;
    } else if (val !== cond) {
      return false;
    }
  }
  return true;
}

function sortDocs(docs, sortSpec) {
  if (!sortSpec || Object.keys(sortSpec).length === 0) return docs;
  const entries = Object.entries(sortSpec);
  return [...docs].sort((a, b) => {
    for (const [field, dir] of entries) {
      const av = a[field] ?? '';
      const bv = b[field] ?? '';
      if (av < bv) return dir < 0 ? 1 : -1;
      if (av > bv) return dir < 0 ? -1 : 1;
    }
    return 0;
  });
}

function translateFilterForMongo(filter = {}) {
  const out = {};
  for (const [k, v] of Object.entries(filter)) {
    if (k === 'id') out._id = v;
    else if (k === '$or' && Array.isArray(v)) out.$or = v.map(translateFilterForMongo);
    else out[k] = v;
  }
  return out;
}

class Repository {
  constructor(name, mongooseModel, idPrefix) {
    this.name = name;
    this.Model = mongooseModel;
    this.idPrefix = idPrefix;
  }

  _localReadAll() {
    ensureLocalDriver();
    if (sqliteDb) {
      const rows = sqliteDb.prepare('SELECT doc FROM collections WHERE collection = ?').all(this.name);
      return rows.map(r => normalizeDoc(JSON.parse(r.doc)));
    }
    const bucket = jsonCache[this.name] || {};
    return Object.values(bucket).map(d => normalizeDoc(d));
  }

  _localWriteDoc(doc) {
    ensureLocalDriver();
    const norm = normalizeDoc(doc);
    if (sqliteDb) {
      sqliteDb.prepare(
        'INSERT OR REPLACE INTO collections (collection, id, doc) VALUES (?, ?, ?)'
      ).run(this.name, norm.id, JSON.stringify(norm));
    } else {
      if (!jsonCache[this.name]) jsonCache[this.name] = {};
      jsonCache[this.name][norm.id] = norm;
      flushJson();
    }
    return norm;
  }

  _localDeleteById(id) {
    ensureLocalDriver();
    if (sqliteDb) {
      const res = sqliteDb.prepare('DELETE FROM collections WHERE collection = ? AND id = ?').run(this.name, id);
      return res.changes > 0;
    }
    if (jsonCache[this.name] && jsonCache[this.name][id]) {
      delete jsonCache[this.name][id];
      flushJson();
      return true;
    }
    return false;
  }

  async find(filter = {}, { sort = null, limit = 0 } = {}) {
    if (isMongoConnected()) {
      let query = this.Model.find(translateFilterForMongo(filter)).lean();
      if (sort) query = query.sort(sort);
      if (limit > 0) query = query.limit(limit);
      const docs = await query.exec();
      return docs.map(normalizeDoc);
    }
    let docs = this._localReadAll().filter(d => matchesFilter(d, filter));
    if (sort) docs = sortDocs(docs, sort);
    if (limit > 0) docs = docs.slice(0, limit);
    return docs;
  }

  async findOne(filter = {}) {
    if (isMongoConnected()) {
      const doc = await this.Model.findOne(translateFilterForMongo(filter)).lean().exec();
      return normalizeDoc(doc);
    }
    const docs = this._localReadAll();
    const found = docs.find(d => matchesFilter(d, filter));
    return found ? normalizeDoc(found) : null;
  }

  async findById(id) {
    if (!id) return null;
    if (isMongoConnected()) {
      const doc = await this.Model.findById(id).lean().exec();
      return normalizeDoc(doc);
    }
    ensureLocalDriver();
    if (sqliteDb) {
      const row = sqliteDb.prepare('SELECT doc FROM collections WHERE collection = ? AND id = ?').get(this.name, id);
      return row ? normalizeDoc(JSON.parse(row.doc)) : null;
    }
    const item = jsonCache[this.name]?.[id];
    return item ? normalizeDoc(item) : null;
  }

  async count(filter = {}) {
    if (isMongoConnected()) {
      return this.Model.countDocuments(translateFilterForMongo(filter)).exec();
    }
    return this._localReadAll().filter(d => matchesFilter(d, filter)).length;
  }

  async insert(data) {
    const id = data.id || data._id || `${this.idPrefix}_${crypto.randomUUID().slice(0, 12)}`;
    const now = new Date().toISOString();
    const payload = {
      ...data,
      _id: id,
      id,
      createdAt: data.createdAt || now,
    };

    if (isMongoConnected()) {
      const created = await this.Model.create(payload);
      return normalizeDoc(created);
    }
    return this._localWriteDoc(payload);
  }

  async updateById(id, updater) {
    const existing = await this.findById(id);
    if (!existing) return null;
    const patch = typeof updater === 'function' ? updater(existing) : updater;
    const nextDoc = normalizeDoc({ ...existing, ...patch, _id: id, id });

    if (isMongoConnected()) {
      const { _id, id: _omitId, ...setFields } = nextDoc;
      const updated = await this.Model.findByIdAndUpdate(id, { $set: setFields }, { new: true }).lean().exec();
      return normalizeDoc(updated);
    }
    return this._localWriteDoc(nextDoc);
  }

  async updateMany(filter, patch) {
    if (isMongoConnected()) {
      await this.Model.updateMany(translateFilterForMongo(filter), { $set: patch }).exec();
      return;
    }
    const items = await this.find(filter);
    for (const item of items) {
      this._localWriteDoc({ ...item, ...patch });
    }
  }

  async deleteById(id) {
    if (isMongoConnected()) {
      const res = await this.Model.findByIdAndDelete(id).exec();
      return Boolean(res);
    }
    return this._localDeleteById(id);
  }

  async deleteMany(filter) {
    if (isMongoConnected()) {
      await this.Model.deleteMany(translateFilterForMongo(filter)).exec();
      return;
    }
    const items = await this.find(filter);
    for (const item of items) {
      this._localDeleteById(item.id);
    }
  }
}

const store = {
  uploadsDir,
  users: new Repository('users', User, 'user'),
  squads: new Repository('squads', Squad, 'squad'),
  squadMessages: new Repository('squad_messages', SquadMessage, 'sm'),
  projects: new Repository('projects', Project, 'proj'),
  mentors: new Repository('mentors', Mentor, 'mentor'),
  mentorSessions: new Repository('mentor_sessions', MentorSession, 'session'),
  forumThreads: new Repository('forum_threads', ForumThread, 'thread'),
  conversations: new Repository('conversations', Conversation, 'conv'),
  directMessages: new Repository('direct_messages', DirectMessage, 'dm'),
  hackathons: new Repository('hackathons', Hackathon, 'hack'),
  resources: new Repository('resources', Resource, 'res'),
  scheduleEvents: new Repository('schedule_events', ScheduleEvent, 'ev'),
  notifications: new Repository('notifications', Notification, 'notif'),
  activities: new Repository('activities', Activity, 'act'),
  xpLogs: new Repository('xp_logs', XpLog, 'xp'),
  subscribers: new Repository('subscribers', Subscriber, 'sub'),
  repos: new Repository('repos', Repo, 'repo'),
  hackathonSubmissions: new Repository('hackathon_submissions', HackathonSubmission, 'subm'),
  squadRequests: new Repository('squad_requests', SquadRequest, 'sqreq'),
  standups: new Repository('standups', Standup, 'stand'),
  reports: new Repository('reports', Report, 'rep'),
  auditLogs: new Repository('audit_logs', AuditLog, 'audit'),
};

module.exports = store;
