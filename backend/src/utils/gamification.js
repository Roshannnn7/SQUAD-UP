const crypto = require('crypto');
const store = require('../db/store');

const BADGE_CATALOG = [
  { id: 'first_steps', iconName: 'CheckCircle', name: 'First Steps', description: 'Complete your profile' },
  { id: 'squad_up', iconName: 'Users', name: 'Squad Up', description: 'Join your first squad' },
  { id: 'project_launcher', iconName: 'FolderPlus', name: 'Project Launcher', description: 'Start your first project' },
  { id: 'task_master', iconName: 'Check', name: 'Task Master', description: 'Complete 10 tasks' },
  { id: 'team_player', iconName: 'Users2', name: 'Team Player', description: 'Complete 25 tasks in squads' },
  { id: 'rising_star', iconName: 'Star', name: 'Rising Star', description: 'Earn 500 XP' },
  { id: 'mentee', iconName: 'BookOpen', name: 'Mentee', description: 'Book your first mentor session' },
  { id: 'knowledge_seeker', iconName: 'Search', name: 'Knowledge Seeker', description: 'Complete 5 mentor sessions' },
  { id: 'streak_master', iconName: 'Flame', name: 'Streak Master', description: '7-day login streak' },
  { id: 'streak_legend', iconName: 'Zap', name: 'Streak Legend', description: '30-day login streak' },
  { id: 'forum_helper', iconName: 'MessageSquare', name: 'Forum Helper', description: 'Post 5 forum threads or replies' },
  { id: 'code_reviewer', iconName: 'Code', name: 'Code Reviewer', description: 'Review 5 peer submissions' },
  { id: 'skill_master', iconName: 'Briefcase', name: 'Skill Master', description: 'Reach Expert level in 3 skills' },
  { id: 'squad_leader', iconName: 'Crown', name: 'Squad Leader', description: 'Create and lead a squad' },
  { id: 'diamond_hand', iconName: 'Shield', name: 'Diamond Hand', description: 'Complete a full project' },
  { id: 'hackathon_hero', iconName: 'Trophy', name: 'Hackathon Hero', description: 'Register for a hackathon' },
  { id: 'champion', iconName: 'Award', name: 'Champion', description: 'Win a hackathon with your squad' },
  { id: 'community_builder', iconName: 'Globe', name: 'Community Builder', description: 'Share 3 learning resources' },
  { id: 'mentor', iconName: 'Award', name: 'Mentor', description: 'Join as a community mentor' },
  { id: 'legendary', iconName: 'Medal', name: 'Legendary', description: 'Reach Level 50' },
];

const TIER_NAMES = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Master'];
const ROMANS = ['I', 'II', 'III', 'IV'];

function calculateLevelInfo(xp = 0) {
  const safeXp = Math.max(0, Number(xp) || 0);
  const level = Math.min(50, Math.floor(safeXp / 250) + 1);
  const xpToNext = level * 250;
  const tierIndex = Math.min(TIER_NAMES.length - 1, Math.floor((level - 1) / 4));
  const subIndex = (level - 1) % 4;
  const levelName = `${TIER_NAMES[tierIndex]} ${ROMANS[subIndex]}`;
  return { level, levelName, xpToNext };
}

function formatRelativeTime(isoString) {
  if (!isoString) return 'just now';
  const diffMs = Date.now() - new Date(isoString).getTime();
  if (Number.isNaN(diffMs) || diffMs < 60000) return 'just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(isoString).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

async function sanitizeUser(userDoc) {
  if (!userDoc) return null;
  const { level, levelName, xpToNext } = calculateLevelInfo(userDoc.xp);
  const allSquads = await store.squads.find({});
  const squads = allSquads
    .filter(s => (s.members || []).some(m => m.userId === userDoc.id))
    .map(s => s.id);

  const defaultNotifPrefs = {
    emailNotifications: true,
    inAppNotifications: true,
    mentorReminders: true,
    squadInvites: true,
    achievementAlerts: true,
    newMessages: true,
    weeklyDigest: false,
    marketingEmails: false,
    hackathonAlerts: true,
  };
  const defaultPrivacyPrefs = {
    profileVisibility: 'everyone',
    showOnLeaderboard: true,
    showOnlineStatus: true,
    allowDirectMessages: true,
  };
  const defaultAppearancePrefs = {
    accentColor: '#0A84FF',
  };

  return {
    id: userDoc.id,
    email: userDoc.email,
    name: userDoc.name,
    photoURL: userDoc.photoURL || null,
    university: userDoc.university || '',
    year: userDoc.year || '',
    branch: userDoc.branch || '',
    rollNumber: userDoc.rollNumber || '',
    bio: userDoc.bio || '',
    skills: userDoc.skills || [],
    links: userDoc.links || {},
    interests: userDoc.interests || [],
    goals: userDoc.goals || [],
    timeCommitment: userDoc.timeCommitment || 'moderate',
    isLeader: Boolean(userDoc.isLeader),
    xp: userDoc.xp || 0,
    weeklyXP: userDoc.weeklyXP || 0,
    level,
    levelName,
    xpToNext,
    streak: userDoc.streak || 1,
    lastActiveDate: userDoc.lastActiveDate || '',
    badges: userDoc.badges || [],
    squads,
    notificationPrefs: { ...defaultNotifPrefs, ...(userDoc.notificationPrefs || {}) },
    privacyPrefs: { ...defaultPrivacyPrefs, ...(userDoc.privacyPrefs || {}) },
    appearancePrefs: { ...defaultAppearancePrefs, ...(userDoc.appearancePrefs || {}) },
    onboardingCompleted: Boolean(userDoc.onboardingCompleted),
    role: userDoc.role || 'student',
    status: userDoc.status || 'active',
    suspendedReason: userDoc.suspendedReason || '',
    createdAt: userDoc.createdAt,
  };
}

async function createNotification(io, userId, { type, title, description, link = '' }) {
  const notif = await store.notifications.insert({
    userId,
    type,
    title,
    description,
    link,
    isRead: false,
  });

  const payload = {
    id: notif.id,
    type: notif.type,
    title: notif.title,
    description: notif.description,
    link: notif.link,
    read: false,
    time: 'just now',
    createdAt: notif.createdAt,
  };

  if (io) {
    io.to(`user:${userId}`).emit('notification:new', payload);
  }
  return payload;
}

async function logActivity({ userId = null, squadId = null, type, icon = 'Zap', message }) {
  return store.activities.insert({ userId, squadId, type, icon, message });
}

async function checkAndAwardBadges(io, userId) {
  const user = await store.users.findById(userId);
  if (!user) return [];

  const currentBadges = [...(user.badges || [])];
  const ownedIds = new Set(currentBadges.map(b => (typeof b === 'string' ? b : b.id)));
  const newlyEarned = [];
  const nowDate = new Date().toISOString().split('T')[0];

  const unlock = (badgeId) => {
    if (!ownedIds.has(badgeId)) {
      ownedIds.add(badgeId);
      const badgeDef = BADGE_CATALOG.find(b => b.id === badgeId);
      if (badgeDef) {
        currentBadges.push({ id: badgeId, earnedAt: nowDate });
        newlyEarned.push(badgeDef);
      }
    }
  };

  const [allSquads, allProjects, sessions, threads, hackathons, resources, mentorProfile] = await Promise.all([
    store.squads.find({}),
    store.projects.find({}),
    store.mentorSessions.find({ studentId: userId }),
    store.forumThreads.find({}),
    store.hackathons.find({}),
    store.resources.find({ submittedBy: userId }),
    store.mentors.findOne({ userId }),
  ]);

  const squadCount = allSquads.filter(s => (s.members || []).some(m => m.userId === userId)).length;
  const adminSquadCount = allSquads.filter(s => (s.members || []).some(m => m.userId === userId && m.role === 'admin')).length;
  const projectCount = allProjects.filter(p => p.createdBy === userId).length;

  let doneTasksCount = 0;
  for (const p of allProjects) {
    for (const t of (p.tasks || [])) {
      if (t.assigneeId === userId && t.columnKey === 'done') doneTasksCount += 1;
    }
  }

  const activeSessions = sessions.filter(s => s.status !== 'cancelled').length;
  const completedSessions = sessions.filter(s => s.status === 'completed').length;

  let forumCount = 0;
  for (const th of threads) {
    if (th.authorId === userId) forumCount += 1;
    for (const rep of (th.replies || [])) {
      if (rep.authorId === userId) forumCount += 1;
    }
  }

  const hackCount = hackathons.filter(h => (h.registrations || []).some(r => r.userId === userId)).length;
  const skills = user.skills || [];
  const { level } = calculateLevelInfo(user.xp);

  if (user.onboardingCompleted || (user.university && skills.length > 0)) unlock('first_steps');
  if (squadCount >= 1) unlock('squad_up');
  if (adminSquadCount >= 1) unlock('squad_leader');
  if (projectCount >= 1) unlock('project_launcher');
  if (doneTasksCount >= 10) unlock('task_master');
  if (doneTasksCount >= 25) unlock('team_player');
  if ((user.xp || 0) >= 500) unlock('rising_star');
  if (activeSessions >= 1) unlock('mentee');
  if (completedSessions >= 5) unlock('knowledge_seeker');
  if ((user.streak || 0) >= 7) unlock('streak_master');
  if ((user.streak || 0) >= 30) unlock('streak_legend');
  if (forumCount >= 5) unlock('forum_helper');
  if (skills.filter(s => s.proficiency === 'Expert').length >= 3) unlock('skill_master');
  if (hackCount >= 1) unlock('hackathon_hero');
  if (resources.length >= 3) unlock('community_builder');
  if (mentorProfile) unlock('mentor');
  if (level >= 50) unlock('legendary');

  if (newlyEarned.length > 0) {
    await store.users.updateById(userId, { badges: currentBadges });
    for (const badge of newlyEarned) {
      await createNotification(io, userId, {
        type: 'badge',
        title: `New Badge Unlocked: ${badge.name}!`,
        description: badge.description,
        link: '/achievements',
      });
      await logActivity({
        userId,
        type: 'badge',
        icon: 'Award',
        message: `${user.name} earned the "${badge.name}" badge!`,
      });
    }
  }

  return newlyEarned;
}

async function awardXP(io, userId, amount, reason = 'Community activity', squadId = null) {
  if (!userId || !amount) return null;
  const user = await store.users.findById(userId);
  if (!user) return null;

  const newXp = (user.xp || 0) + amount;
  const newWeeklyXp = (user.weeklyXP || 0) + amount;
  const { level: newLevel } = calculateLevelInfo(newXp);
  const leveledUp = newLevel > (user.level || 1);

  await store.users.updateById(userId, {
    xp: newXp,
    weeklyXP: newWeeklyXp,
    level: newLevel,
  });

  await store.xpLogs.insert({
    id: `xp_${crypto.randomUUID().slice(0, 12)}`,
    userId,
    amount,
    reason,
    createdAt: new Date().toISOString(),
  });

  if (squadId) {
    await store.squads.updateById(squadId, (sq) => ({
      totalXP: (sq.totalXP || 0) + amount,
      lastActiveAt: new Date().toISOString(),
    }));
  }

  if (leveledUp) {
    await createNotification(io, userId, {
      type: 'xp',
      title: `Level Up! You reached Level ${newLevel}`,
      description: `Earned +${amount} XP (${reason}). Keep building!`,
      link: '/achievements',
    });
  }

  const newBadges = await checkAndAwardBadges(io, userId);

  if (io) {
    io.to(`user:${userId}`).emit('user:xp_updated', {
      xp: newXp,
      weeklyXP: newWeeklyXp,
      level: newLevel,
      xpEarned: amount,
      reason,
      newBadges,
    });
  }

  return { xp: newXp, level: newLevel, xpEarned: amount, newBadges };
}

async function updateUserStreak(userId) {
  const user = await store.users.findById(userId);
  if (!user) return;
  const today = new Date().toISOString().split('T')[0];
  if (user.lastActiveDate === today) return;

  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  const nextStreak = user.lastActiveDate === yesterday ? (user.streak || 1) + 1 : 1;

  await store.users.updateById(userId, { streak: nextStreak, lastActiveDate: today });
}

module.exports = {
  BADGE_CATALOG,
  calculateLevelInfo,
  formatRelativeTime,
  sanitizeUser,
  createNotification,
  logActivity,
  checkAndAwardBadges,
  awardXP,
  updateUserStreak,
};
