const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const store = require('../db/store');
const { hashPassword, verifyPassword } = require('../db/seed');
const { verifyToken, signAuthToken } = require('../middleware/auth');
const { sanitizeUser, updateUserStreak, checkAndAwardBadges, createNotification } = require('../utils/gamification');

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

// POST /api/auth/demo — quick sign-in as seeded builder
router.post('/demo', async (req, res) => {
  try {
    const userRow = (await store.users.findById('user_001')) || (await store.users.find({}, { limit: 1 }))[0];
    if (!userRow) {
      return res.status(404).json({ success: false, error: 'No demo account available.' });
    }
    await updateUserStreak(userRow.id);
    const freshUser = await store.users.findById(userRow.id);
    const token = signAuthToken(freshUser);
    res.status(200).json({
      success: true,
      token,
      user: await sanitizeUser(freshUser),
    });
  } catch (error) {
    console.error('Demo auth error:', error);
    res.status(500).json({ success: false, error: 'Demo login failed.' });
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
    const userId = req.user.id;
    // Remove user from squads
    const squads = await store.squads.find({});
    for (const sq of squads) {
      if ((sq.members || []).some(m => m.userId === userId)) {
        await store.squads.updateById(sq.id, {
          members: sq.members.filter(m => m.userId !== userId),
        });
      }
    }
    await store.notifications.deleteMany({ userId });
    await store.scheduleEvents.deleteMany({ userId });
    await store.users.deleteById(userId);
    res.status(200).json({ success: true, message: 'Account deleted.' });
  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

module.exports = router;
