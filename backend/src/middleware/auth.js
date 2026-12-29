const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const admin = require('firebase-admin');
const store = require('../db/store');

try {
  if (
    process.env.FIREBASE_PRIVATE_KEY &&
    !process.env.FIREBASE_PRIVATE_KEY.includes('...') &&
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_PROJECT_ID !== 'your-project-id'
  ) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
    });
    console.log('✅ Firebase Admin initialized');
  }
} catch (error) {
  console.warn('⚠️ Firebase Admin initialization skipped:', error.message);
}

function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const dataDir = path.join(__dirname, '../../data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  const secretPath = path.join(dataDir, '.jwt_secret');
  if (fs.existsSync(secretPath)) {
    return fs.readFileSync(secretPath, 'utf8').trim();
  }
  const generated = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(secretPath, generated, { mode: 0o600 });
  return generated;
}

const JWT_SECRET = getJwtSecret();

function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role || 'student',
    },
    JWT_SECRET,
    { expiresIn: '14d' }
  );
}

async function resolveUserFromToken(token) {
  if (!token) return null;

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = await store.users.findById(payload.sub);
    if (user) return user;
  } catch {
    // Fall through to Firebase if configured
  }

  if (admin.apps && admin.apps.length > 0) {
    try {
      const decoded = await admin.auth().verifyIdToken(token);
      const user = await store.users.findOne({
        $or: [{ firebaseUid: decoded.uid }, { email: (decoded.email || '').toLowerCase() }],
      });
      return { firebaseDecoded: decoded, user };
    } catch {
      return null;
    }
  }

  return null;
}

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Unauthorized: Please log in to continue.' });
  }

  const token = authHeader.split(' ')[1];
  const resolved = await resolveUserFromToken(token);

  if (!resolved) {
    return res.status(401).json({ success: false, error: 'Session expired or invalid. Please log in again.' });
  }

  const activeUser = resolved.firebaseDecoded ? resolved.user : resolved;
  if (activeUser?.status === 'suspended') {
    const reason = activeUser.suspendedReason ? ` (${activeUser.suspendedReason})` : '';
    return res.status(403).json({
      success: false,
      error: `Account suspended by administrator${reason}.`,
    });
  }

  if (resolved.firebaseDecoded) {
    req.firebaseUser = resolved.firebaseDecoded;
    req.user = resolved.user || null;
  } else {
    req.user = resolved;
  }

  next();
};

const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    const resolved = await resolveUserFromToken(token);
    if (resolved) {
      req.user = resolved.firebaseDecoded ? resolved.user : resolved;
    }
  }
  next();
};

const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Administrator access required.' });
  }
  next();
};

module.exports = {
  JWT_SECRET,
  signAuthToken,
  resolveUserFromToken,
  verifyToken,
  optionalAuth,
  requireAdmin,
};
