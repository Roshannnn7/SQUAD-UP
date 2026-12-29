const store = require('../db/store');

/**
 * Deletes a squad and its dependent workspace records.
 */
async function deleteSquadCascade(squadId) {
  await Promise.all([
    store.projects.deleteMany({ squadId }),
    store.squadMessages.deleteMany({ squadId }),
    store.squadRequests.deleteMany({ squadId }),
    store.standups.deleteMany({ squadId }),
  ]);
  return store.squads.deleteById(squadId);
}

/**
 * Deletes a user account and cleans up squad memberships, notifications, schedules, and open reports.
 */
async function deleteUserCascade(userId) {
  const squads = await store.squads.find({});
  for (const sq of squads) {
    const members = sq.members || [];
    if (!members.some(m => m.userId === userId)) continue;
    const remaining = members.filter(m => m.userId !== userId);
    if (remaining.length === 0) {
      await deleteSquadCascade(sq.id);
    } else {
      if (!remaining.some(m => m.role === 'admin')) {
        remaining[0] = { ...remaining[0], role: 'admin', title: remaining[0].title || 'Squad Lead' };
      }
      await store.squads.updateById(sq.id, { members: remaining });
    }
  }

  await Promise.all([
    store.notifications.deleteMany({ userId }),
    store.scheduleEvents.deleteMany({ userId }),
    store.xpLogs.deleteMany({ userId }),
    store.mentors.deleteMany({ userId }),
    store.squadRequests.deleteMany({ userId }),
    store.mentorSessions.updateMany(
      { studentId: userId, status: 'confirmed' },
      { status: 'cancelled' }
    ),
  ]);

  const openReports = await store.reports.find({ status: 'open' });
  const now = new Date().toISOString();
  for (const rep of openReports) {
    if (rep.reportedUserId === userId || (rep.targetType === 'user' && rep.targetId === userId)) {
      await store.reports.updateById(rep.id, {
        status: 'resolved',
        resolutionNote: 'User account removed.',
        resolvedAt: now,
      });
    }
  }

  return store.users.deleteById(userId);
}

module.exports = {
  deleteUserCascade,
  deleteSquadCascade,
};
