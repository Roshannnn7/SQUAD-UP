const express = require('express');
const router = express.Router();
const store = require('../db/store');
const { verifyToken, optionalAuth } = require('../middleware/auth');
const { awardXP, createNotification, logActivity } = require('../utils/gamification');

// GET /api/mentors
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { expertise, company, available, search } = req.query;
    let mentors = await store.mentors.find({}, { sort: { rating: -1 } });

    if (available === 'true') mentors = mentors.filter(m => m.isAvailable);
    if (expertise) {
      const expQ = expertise.toLowerCase();
      mentors = mentors.filter(m => (m.expertise || []).some(e => e.toLowerCase().includes(expQ)));
    }
    if (company) {
      const compQ = company.toLowerCase();
      mentors = mentors.filter(m => (m.company || '').toLowerCase().includes(compQ));
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      mentors = mentors.filter(
        m => m.name.toLowerCase().includes(q)
          || m.title.toLowerCase().includes(q)
          || m.company.toLowerCase().includes(q)
          || (m.expertise || []).some(e => e.toLowerCase().includes(q))
      );
    }

    res.status(200).json({ success: true, count: mentors.length, data: mentors });
  } catch (error) {
    console.error('Get mentors error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/mentors/sessions/me
router.get('/sessions/me', verifyToken, async (req, res) => {
  try {
    const [sessions, mentors] = await Promise.all([
      store.mentorSessions.find({ studentId: req.user.id }, { sort: { scheduledDate: 1 } }),
      store.mentors.find({}),
    ]);
    const mentorMap = new Map(mentors.map(m => [m.id, m]));
    const formatted = sessions.map(s => {
      const m = mentorMap.get(s.mentorId);
      return {
        id: s.id,
        mentorId: s.mentorId,
        mentor: {
          id: s.mentorId,
          name: m?.name || 'Mentor',
          title: m?.title || '',
          company: m?.company || '',
          photoURL: m?.photoURL || null,
        },
        sessionType: s.sessionType,
        scheduledDate: s.scheduledDate,
        scheduledTime: s.scheduledTime,
        duration: s.duration,
        notes: s.notes,
        status: s.status,
        studentRating: s.studentRating,
        studentReview: s.studentReview,
        createdAt: s.createdAt,
      };
    });

    res.status(200).json({ success: true, data: formatted });
  } catch (error) {
    console.error('Get my sessions error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/mentors/apply — become a mentor
router.post('/apply', verifyToken, async (req, res) => {
  try {
    const { title, company, expertise = [], about = '', experience = 2, education = '' } = req.body;
    if (!title || !company) {
      return res.status(400).json({ success: false, error: 'Role title and company/organization are required.' });
    }

    const existing = await store.mentors.findOne({ userId: req.user.id });
    if (existing) {
      return res.status(400).json({ success: false, error: 'You are already listed as a mentor.' });
    }

    const mentor = await store.mentors.insert({
      userId: req.user.id,
      name: req.user.name,
      title: title.trim(),
      company: company.trim(),
      expertise: Array.isArray(expertise) ? expertise : String(expertise).split(',').map(s => s.trim()).filter(Boolean),
      about: about.trim() || req.user.bio || 'Happy to mentor students and help them grow!',
      experience: Number(experience) || 2,
      education: education.trim() || req.user.university || '',
      rating: 5.0,
      ratingCount: 1,
      totalSessions: 0,
      satisfaction: 100,
      isAvailable: true,
      photoURL: req.user.photoURL || '',
      isFree: true,
    });

    await store.users.updateById(req.user.id, { role: 'mentor' });
    const io = req.app.get('io');
    const xpResult = await awardXP(io, req.user.id, 100, 'Joined as a community mentor');

    res.status(201).json({ success: true, data: mentor, xpEarned: 100, xpResult });
  } catch (error) {
    console.error('Apply mentor error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/mentors/:id
router.get('/:id', async (req, res) => {
  try {
    const mentor = await store.mentors.findById(req.params.id);
    if (!mentor) return res.status(404).json({ success: false, error: 'Mentor not found' });
    res.status(200).json({ success: true, data: mentor });
  } catch (error) {
    console.error('Get mentor error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/mentors/:id/book
router.post('/:id/book', verifyToken, async (req, res) => {
  try {
    const { sessionType, scheduledDate, scheduledTime, duration = 45, notes = '' } = req.body;
    const mentor = await store.mentors.findById(req.params.id);
    if (!mentor) return res.status(404).json({ success: false, error: 'Mentor not found' });

    if (!sessionType || !scheduledDate || !scheduledTime) {
      return res.status(400).json({ success: false, error: 'Session type, date, and time are required.' });
    }

    const session = await store.mentorSessions.insert({
      mentorId: mentor.id,
      studentId: req.user.id,
      sessionType,
      scheduledDate,
      scheduledTime,
      duration: Number(duration) || 45,
      notes,
      status: 'confirmed',
      xpAwarded: 75,
    });

    await store.mentors.updateById(mentor.id, { totalSessions: (mentor.totalSessions || 0) + 1 });

    await store.scheduleEvents.insert({
      userId: req.user.id,
      title: `${mentor.name} — ${sessionType}`,
      eventDate: scheduledDate,
      eventTime: scheduledTime,
      type: 'mentor',
      relatedId: session.id,
    });

    const io = req.app.get('io');
    await createNotification(io, req.user.id, {
      type: 'mentor',
      title: `Session confirmed with ${mentor.name}`,
      description: `${sessionType} on ${scheduledDate} at ${scheduledTime}.`,
      link: '/schedule',
    });

    if (mentor.userId && mentor.userId !== req.user.id) {
      await createNotification(io, mentor.userId, {
        type: 'mentor',
        title: `New session booked by ${req.user.name}`,
        description: `${sessionType} on ${scheduledDate} at ${scheduledTime}.`,
        link: '/mentors',
      });
    }

    await logActivity({
      userId: req.user.id,
      type: 'session',
      icon: 'Calendar',
      message: `${req.user.name} booked a ${sessionType} session with ${mentor.name}`,
    });

    const xpResult = await awardXP(io, req.user.id, 75, `Booked mentor session with ${mentor.name}`);

    res.status(201).json({ success: true, data: session, xpEarned: 75, xpResult });
  } catch (error) {
    console.error('Book mentor error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PATCH /api/mentors/sessions/:sessionId
router.patch('/sessions/:sessionId', verifyToken, async (req, res) => {
  try {
    const session = await store.mentorSessions.findById(req.params.sessionId);
    if (!session) return res.status(404).json({ success: false, error: 'Session not found' });
    if (session.studentId !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Not authorized to update this session.' });
    }

    const { status, rating, review } = req.body;
    const patch = {};
    if (status) patch.status = status;
    if (rating !== undefined) patch.studentRating = Number(rating);
    if (review !== undefined) patch.studentReview = review;

    const updated = await store.mentorSessions.updateById(session.id, patch);

    if (rating !== undefined && !session.studentRating) {
      const mentor = await store.mentors.findById(session.mentorId);
      if (mentor) {
        const prevCount = mentor.ratingCount || 1;
        const newCount = prevCount + 1;
        const newAvg = Number((((mentor.rating * prevCount) + Number(rating)) / newCount).toFixed(1));
        await store.mentors.updateById(mentor.id, { rating: newAvg, ratingCount: newCount });
      }
      const io = req.app.get('io');
      await awardXP(io, req.user.id, 25, 'Reviewed mentor session');
    }

    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    console.error('Update session error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

module.exports = router;
