const express = require('express');
const router = express.Router();
const store = require('../db/store');
const { verifyToken, optionalAuth } = require('../middleware/auth');
const {
  BADGE_CATALOG,
  sanitizeUser,
  calculateLevelInfo,
  formatRelativeTime,
  checkAndAwardBadges,
  awardXP,
} = require('../utils/gamification');

// GET /api/users/leaderboard
router.get('/leaderboard', optionalAuth, async (req, res) => {
  try {
    const { timeFrame = 'all', limit = 50 } = req.query;
    const sortField = timeFrame === 'weekly' ? 'weeklyXP' : 'xp';
    const users = await store.users.find({}, { sort: { [sortField]: -1 }, limit: Number(limit) || 50 });

    const visibleUsers = users.filter(u => {
      const priv = u.privacyPrefs || {};
      return priv.showOnLeaderboard !== false || (req.user && u.id === req.user.id);
    });

    const leaderboard = visibleUsers.map((u, idx) => {
      const { level, levelName } = calculateLevelInfo(u.xp);
      return {
        rank: idx + 1,
        id: u.id,
        name: u.name,
        university: u.university || 'Community Builder',
        level,
        levelName,
        xp: timeFrame === 'weekly' ? (u.weeklyXP || 0) : (u.xp || 0),
        totalXP: u.xp || 0,
        badges: (u.badges || []).length,
        photoURL: u.photoURL || null,
        isCurrentUser: req.user ? u.id === req.user.id : false,
      };
    });

    const totalBuilders = await store.users.count({});
    res.status(200).json({ success: true, data: leaderboard, totalBuilders });
  } catch (error) {
    console.error('Leaderboard error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/users/directory — discover community members
router.get('/directory', optionalAuth, async (req, res) => {
  try {
    const { search = '', skill = '' } = req.query;
    const rows = await store.users.find({}, { sort: { xp: -1 }, limit: 100 });
    const q = search.trim().toLowerCase();
    const skillQ = skill.trim().toLowerCase();

    const sanitized = await Promise.all(rows.map(r => sanitizeUser(r)));
    const members = sanitized.filter(u => {
      if (u.privacyPrefs?.profileVisibility === 'private' && (!req.user || req.user.id !== u.id)) {
        return false;
      }
      const matchSearch = !q
        || u.name.toLowerCase().includes(q)
        || u.university.toLowerCase().includes(q)
        || u.bio.toLowerCase().includes(q)
        || u.skills.some(s => s.name?.toLowerCase().includes(q));
      const matchSkill = !skillQ || u.skills.some(s => s.name?.toLowerCase().includes(skillQ));
      return matchSearch && matchSkill;
    });

    res.status(200).json({ success: true, data: members });
  } catch (error) {
    console.error('Directory error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/users/me/dashboard — aggregated live dashboard data
router.get('/me/dashboard', verifyToken, async (req, res) => {
  try {
    const user = await sanitizeUser(req.user);
    const userSkillNames = new Set((user.skills || []).map(s => (s.name || '').toLowerCase()));
    const userInterests = new Set((user.interests || []).map(i => i.toLowerCase()));

    const [allSquads, allUsers, allProjects, sessions, allActivities] = await Promise.all([
      store.squads.find({}, { sort: { lastActiveAt: -1 } }),
      store.users.find({}),
      store.projects.find({}),
      store.mentorSessions.find({ studentId: user.id, status: 'confirmed' }, { sort: { scheduledDate: 1 }, limit: 5 }),
      store.activities.find({}, { sort: { createdAt: -1 }, limit: 30 }),
    ]);

    const userMap = new Map(allUsers.map(u => [u.id, u]));
    const projectCounts = new Map();
    for (const p of allProjects) {
      projectCounts.set(p.squadId, (projectCounts.get(p.squadId) || 0) + 1);
    }

    const squads = allSquads.map(s => {
      const members = (s.members || []).map(m => {
        const u = userMap.get(m.userId);
        return {
          id: m.userId,
          name: u?.name || 'Member',
          photoURL: u?.photoURL || null,
          role: m.role,
          joinedAt: m.joinedAt,
        };
      });
      const techStack = s.techStack || [];
      let overlap = 0;
      for (const tech of techStack) {
        if (userSkillNames.has(tech.toLowerCase()) || userInterests.has(tech.toLowerCase())) {
          overlap += 1;
        }
      }
      const matchScore = techStack.length > 0 ? Math.min(98, 65 + Math.round((overlap / techStack.length) * 33)) : 75;
      return {
        id: s.id,
        name: s.name,
        tagline: s.tagline,
        description: s.description,
        coverColor: s.coverColor,
        techStack,
        status: s.status,
        maxMembers: s.maxMembers,
        members,
        projects: projectCounts.get(s.id) || 0,
        totalXP: s.totalXP || 0,
        lastActive: formatRelativeTime(s.lastActiveAt),
        matchScore,
      };
    });

    const mySquads = squads.filter(s => s.members.some(m => m.id === user.id));
    const recommendedSquads = squads
      .filter(s => s.status === 'recruiting' && !s.members.some(m => m.id === user.id))
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 6);

    const allMentors = await store.mentors.find({});
    const mentorMap = new Map(allMentors.map(m => [m.id, m]));
    const upcomingSessions = sessions.map(s => {
      const m = mentorMap.get(s.mentorId);
      return {
        id: s.id,
        mentor: {
          id: s.mentorId,
          name: m?.name || 'Mentor',
          company: m?.company || '',
          photoURL: m?.photoURL || null,
        },
        type: s.sessionType,
        date: s.scheduledDate,
        time: s.scheduledTime,
        status: s.status,
      };
    });

    const mySquadSet = new Set(mySquads.map(s => s.id));
    const relevantActivities = allActivities
      .filter(a => a.userId === user.id || (a.squadId && mySquadSet.has(a.squadId)))
      .slice(0, 8);
    const feed = (relevantActivities.length > 0 ? relevantActivities : allActivities.slice(0, 8)).map(a => ({
      id: a.id,
      type: a.type,
      icon: a.icon,
      message: a.message,
      time: formatRelativeTime(a.createdAt),
    }));

    res.status(200).json({
      success: true,
      data: {
        user,
        mySquads,
        recommendedSquads,
        upcomingSessions,
        activities: feed,
      },
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/users/me/badges
router.get('/me/badges', verifyToken, async (req, res) => {
  try {
    const user = await sanitizeUser(req.user);
    const ownedMap = new Map();
    for (const b of user.badges) {
      if (typeof b === 'string') ownedMap.set(b, '2026-01-20');
      else if (b && b.id) ownedMap.set(b.id, b.earnedAt || '');
    }

    const badges = BADGE_CATALOG.map(b => ({
      ...b,
      unlocked: ownedMap.has(b.id),
      earnedAt: ownedMap.get(b.id) || null,
    }));

    res.status(200).json({ success: true, data: badges });
  } catch (error) {
    console.error('Badges error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/users/me/analytics
router.get('/me/analytics', verifyToken, async (req, res) => {
  try {
    const user = await sanitizeUser(req.user);
    const [allProjects, sessions, threads, xpLogs, allSquads] = await Promise.all([
      store.projects.find({}),
      store.mentorSessions.find({ studentId: user.id }),
      store.forumThreads.find({}),
      store.xpLogs.find({ userId: user.id }),
      store.squads.find({}),
    ]);

    let tasksCompleted = 0;
    let totalAssigned = 0;
    for (const p of allProjects) {
      for (const t of (p.tasks || [])) {
        if (t.assigneeId === user.id) {
          totalAssigned += 1;
          if (t.columnKey === 'done') tasksCompleted += 1;
        }
      }
    }

    const activeSessions = sessions.filter(s => s.status !== 'cancelled');
    const ratedSessions = sessions.filter(s => typeof s.studentRating === 'number');
    const avgRating = ratedSessions.length > 0
      ? (ratedSessions.reduce((sum, s) => sum + s.studentRating, 0) / ratedSessions.length).toFixed(1)
      : '4.9';

    let forumPosts = 0;
    for (const th of threads) {
      if (th.authorId === user.id) forumPosts += 1;
      for (const r of (th.replies || [])) {
        if (r.authorId === user.id) forumPosts += 1;
      }
    }

    const xpHistory = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const dateStr = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const dayTotal = xpLogs
        .filter(x => (x.createdAt || '').slice(0, 10) === dateStr)
        .reduce((sum, x) => sum + (x.amount || 0), 0);
      xpHistory.push({ label, date: dateStr, xp: dayTotal });
    }

    const mySquads = allSquads.filter(s => (s.members || []).some(m => m.userId === user.id));
    const squadContributions = mySquads.map(s => {
      const sqProjects = allProjects.filter(p => p.squadId === s.id);
      const sqTasks = sqProjects.flatMap(p => p.tasks || []);
      const myDone = sqTasks.filter(t => t.assigneeId === user.id && t.columnKey === 'done').length;
      const pct = sqTasks.length > 0 ? Math.min(100, Math.round((myDone / sqTasks.length) * 100) + 25) : 50;
      return {
        id: s.id,
        name: s.name,
        coverColor: s.coverColor,
        contributionPct: pct,
        totalXP: s.totalXP || 0,
      };
    });

    const profPct = { Beginner: 30, Intermediate: 60, Advanced: 82, Expert: 96 };
    const skillColors = ['#61DAFB', '#68A063', '#3776AB', '#00D9A6', '#3178C6', '#FF9A00'];
    const skillProgress = (user.skills || []).map((sk, idx) => ({
      name: sk.name,
      progress: typeof sk.proficiency === 'number' ? sk.proficiency : (profPct[sk.proficiency] || 50),
      color: skillColors[idx % skillColors.length],
    }));

    const completionRate = totalAssigned > 0 ? Math.round((tasksCompleted / totalAssigned) * 100) : 85;

    res.status(200).json({
      success: true,
      data: {
        stats: {
          tasksCompleted,
          squadContributions: forumPosts + tasksCompleted,
          mentorSessions: activeSessions.length,
          avgRating,
          completionRate,
        },
        xpHistory,
        skillProgress,
        squadContributions,
      },
    });
  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PUT /api/users/me — update profile, onboarding, or settings
router.put('/me', verifyToken, async (req, res) => {
  try {
    const current = await store.users.findById(req.user.id);
    if (!current) return res.status(404).json({ success: false, error: 'User not found' });

    const {
      name,
      bio,
      university,
      year,
      branch,
      rollNumber,
      photoURL,
      skills,
      links,
      interests,
      goals,
      timeCommitment,
      isLeader,
      onboardingCompleted,
      notificationPrefs,
      privacyPrefs,
      appearancePrefs,
    } = req.body;

    const wasOnboarded = Boolean(current.onboardingCompleted);

    const patch = {};
    if (name !== undefined) patch.name = name;
    if (bio !== undefined) patch.bio = bio;
    if (university !== undefined) patch.university = university;
    if (year !== undefined) patch.year = year;
    if (branch !== undefined) patch.branch = branch;
    if (rollNumber !== undefined) patch.rollNumber = rollNumber;
    if (photoURL !== undefined) patch.photoURL = photoURL || '';
    if (skills !== undefined) patch.skills = skills;
    if (links !== undefined) patch.links = links;
    if (interests !== undefined) patch.interests = interests;
    if (goals !== undefined) patch.goals = goals;
    if (timeCommitment !== undefined) patch.timeCommitment = timeCommitment;
    if (isLeader !== undefined) patch.isLeader = Boolean(isLeader);
    if (onboardingCompleted !== undefined) patch.onboardingCompleted = Boolean(onboardingCompleted);
    if (notificationPrefs !== undefined) {
      patch.notificationPrefs = { ...(current.notificationPrefs || {}), ...notificationPrefs };
    }
    if (privacyPrefs !== undefined) {
      patch.privacyPrefs = { ...(current.privacyPrefs || {}), ...privacyPrefs };
    }
    if (appearancePrefs !== undefined) {
      patch.appearancePrefs = { ...(current.appearancePrefs || {}), ...appearancePrefs };
    }

    await store.users.updateById(current.id, patch);

    const io = req.app.get('io');
    if (onboardingCompleted && !wasOnboarded) {
      await awardXP(io, current.id, 100, 'Completed profile onboarding');
    } else {
      await checkAndAwardBadges(io, current.id);
    }

    const updated = await store.users.findById(current.id);
    res.status(200).json({ success: true, data: await sanitizeUser(updated) });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/users/:id — public profile
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const userRow = await store.users.findById(req.params.id);
    if (!userRow) return res.status(404).json({ success: false, error: 'User not found' });

    const profile = await sanitizeUser(userRow);
    const isSelf = req.user && req.user.id === profile.id;
    if (profile.privacyPrefs?.profileVisibility === 'private' && !isSelf) {
      return res.status(403).json({ success: false, error: 'This profile is private.' });
    }

    const [allSquads, allProjects] = await Promise.all([
      store.squads.find({}),
      store.projects.find({}),
    ]);

    const userSquads = allSquads
      .filter(s => (s.members || []).some(m => m.userId === profile.id))
      .map(s => ({
        id: s.id,
        name: s.name,
        coverColor: s.coverColor,
        tagline: s.tagline,
        memberCount: (s.members || []).length,
      }));

    const mySquadIds = new Set(userSquads.map(s => s.id));
    const projectsCount = allProjects.filter(p => mySquadIds.has(p.squadId)).length;

    const ownedIds = new Set((profile.badges || []).map(b => (typeof b === 'string' ? b : b.id)));
    const unlockedBadges = BADGE_CATALOG.filter(b => ownedIds.has(b.id)).map(b => ({ ...b, unlocked: true }));

    res.status(200).json({
      success: true,
      data: {
        ...profile,
        squadDetails: userSquads,
        unlockedBadges,
        projectsCount,
      },
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

module.exports = router;
