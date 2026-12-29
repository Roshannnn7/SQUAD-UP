const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const store = require('../db/store');
const { hashPassword, verifyPassword } = require('../db/seed');
const { verifyToken, signAuthToken, JWT_SECRET } = require('../middleware/auth');
const { sanitizeUser, updateUserStreak, checkAndAwardBadges, createNotification } = require('../utils/gamification');
const { deleteUserCascade } = require('../utils/userCleanup');

function safeKeyMatch(provided, expected) {
  if (!provided || !expected) return false;
  const a = crypto.createHash('sha256').update(String(provided)).digest();
  const b = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, university = '', skills = [] } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, error: 'Full name is required.' });
    }
    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      return res.status(400).json({ success: false, error: 'A valid email address is required.' });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ success: false, error: 'Password must be at least 8 characters.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await store.users.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ success: false, error: 'An account with this email already exists. Please log in.' });
    }

    const today = new Date().toISOString().split('T')[0];
    const userRow = await store.users.insert({
      email: normalizedEmail,
      passwordHash: hashPassword(password),
      name: name.trim(),
      university: university.trim(),
      skills,
      xp: 100,
      weeklyXP: 100,
      level: 1,
      streak: 1,
      lastActiveDate: today,
      badges: [],
      onboardingCompleted: false,
      role: 'student',
    });

    const io = req.app.get('io');
    await createNotification(io, userRow.id, {
      type: 'squad',
      title: 'Welcome to Squad Up!',
      description: 'Complete your profile, join a squad, or explore community mentors to earn XP.',
      link: '/squads',
    });

    const token = signAuthToken(userRow);
    res.status(201).json({
      success: true,
      token,
      user: await sanitizeUser(userRow),
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ success: false, error: 'Unable to create account right now.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const userRow = await store.users.findOne({ email: normalizedEmail });
    if (!userRow || !verifyPassword(password, userRow.passwordHash)) {
      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    }
    if (userRow.status === 'suspended') {
      const reason = userRow.suspendedReason ? ` (${userRow.suspendedReason})` : '';
      return res.status(403).json({
        success: false,
        error: `Account suspended by administrator${reason}.`,
      });
    }

    await updateUserStreak(userRow.id);
    const io = req.app.get('io');
    await checkAndAwardBadges(io, userRow.id);

    const freshUser = await store.users.findById(userRow.id);
    const token = signAuthToken(freshUser);

    res.status(200).json({
      success: true,
      token,
      user: await sanitizeUser(freshUser),
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, error: 'Login failed.' });
  }
});

// GET /api/auth/admin-status — indicates whether initial admin account setup is still open
router.get('/admin-status', async (req, res) => {
  try {
    const adminCount = await store.users.count({ role: 'admin' });
    res.status(200).json({ success: true, needsAdminSetup: adminCount === 0 });
  } catch (error) {
    console.error('Admin status error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/auth/admin-setup — one-time creation/promotion of the first admin account
router.post('/admin-setup', async (req, res) => {
  try {
    const existingAdminCount = await store.users.count({ role: 'admin' });
    if (existingAdminCount > 0) {
      return res.status(403).json({
        success: false,
        error: 'An admin account already exists. Sign in via /auth or contact an existing admin.',
      });
    }

    const { name, email, password, setupKey } = req.body;
    const expectedKey = process.env.ADMIN_SETUP_KEY || JWT_SECRET;
    if (!safeKeyMatch(setupKey, expectedKey)) {
      return res.status(403).json({ success: false, error: 'Invalid setup key.' });
    }
    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      return res.status(400).json({ success: false, error: 'A valid email address is required.' });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ success: false, error: 'Password must be at least 8 characters.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    let adminUser = await store.users.findOne({ email: normalizedEmail });
    if (adminUser) {
      await store.users.updateById(adminUser.id, {
        name: (name && name.trim()) || adminUser.name,
        passwordHash: hashPassword(password),
        role: 'admin',
        status: 'active',
        onboardingCompleted: true,
      });
      adminUser = await store.users.findById(adminUser.id);
    } else {
      adminUser = await store.users.insert({
        email: normalizedEmail,
        passwordHash: hashPassword(password),
        name: (name && name.trim()) || 'SquadUp Admin',
        university: 'SquadUp Administration',
        bio: 'Platform Administrator',
        xp: 1000,
        weeklyXP: 0,
        level: 5,
        streak: 1,
        lastActiveDate: new Date().toISOString().split('T')[0],
        badges: [],
        onboardingCompleted: true,
        role: 'admin',
        status: 'active',
      });
    }

    const token = signAuthToken(adminUser);
    res.status(201).json({
      success: true,
      token,
      user: await sanitizeUser(adminUser),
    });
  } catch (error) {
    console.error('Admin setup error:', error);
    res.status(500).json({ success: false, error: 'Unable to complete admin setup.' });
  }
});

// POST /api/auth/firebase — sync Firebase Auth user to SquadUp DB + issue app JWT
router.post('/firebase', verifyToken, async (req, res) => {
  try {
    let userRow = req.user;
    if (!userRow && req.firebaseUser) {
      const fb = req.firebaseUser;
      const email = (fb.email || `${fb.uid}@firebase.local`).toLowerCase();
      const today = new Date().toISOString().split('T')[0];
      userRow = await store.users.insert({
        firebaseUid: fb.uid,
        email,
        name: fb.name || email.split('@')[0],
        photoURL: fb.picture || '',
        xp: 100,
        weeklyXP: 100,
        level: 1,
        streak: 1,
        lastActiveDate: today,
        badges: [],
        onboardingCompleted: false,
        role: 'student',
      });
    }
    if (!userRow) {
      return res.status(401).json({ success: false, error: 'Unable to authenticate Firebase session.' });
    }
    if (userRow.status === 'suspended') {
      return res.status(403).json({ success: false, error: 'Account suspended by administrator.' });
    }
    const token = signAuthToken(userRow);
    res.status(200).json({ success: true, token, user: await sanitizeUser(userRow) });
  } catch (error) {
    console.error('Firebase sync error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/auth/me
router.get('/me', verifyToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(404).json({ success: false, error: 'User profile not found.' });
    }
    await updateUserStreak(req.user.id);
    const fresh = await store.users.findById(req.user.id);
    res.status(200).json({ success: true, data: await sanitizeUser(fresh) });
  } catch (error) {
    console.error('Auth me error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, error: 'Email is required.' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    const user = await store.users.findOne({ email: normalizedEmail });
    if (user) {
      const resetToken = crypto.randomBytes(20).toString('hex');
      const resetTokenExpires = Date.now() + 3600000;
      await store.users.updateById(user.id, { resetToken, resetTokenExpires });
    }
    res.status(200).json({
      success: true,
      message: 'If an account matches that email, password reset instructions have been sent.',
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PUT /api/auth/password
router.put('/password', verifyToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 8) {
      return res.status(400).json({ success: false, error: 'Provide your current password and a new password (min 8 characters).' });
    }
    const userRow = await store.users.findById(req.user.id);
    if (!verifyPassword(currentPassword, userRow.passwordHash)) {
      return res.status(403).json({ success: false, error: 'Current password is incorrect.' });
    }
    await store.users.updateById(req.user.id, { passwordHash: hashPassword(newPassword) });
    res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (error) {
    console.error('Update password error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// DELETE /api/auth/account
router.delete('/account', verifyToken, async (req, res) => {
  try {
    await deleteUserCascade(req.user.id);
    res.status(200).json({ success: true, message: 'Account deleted.' });
  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

module.exports = router;
