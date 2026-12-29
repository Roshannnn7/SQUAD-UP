const express = require('express');
const router = express.Router();
const store = require('../db/store');
const { verifyToken, requireAdmin } = require('../middleware/auth');
const { createNotification, sanitizeUser, formatRelativeTime } = require('../utils/gamification');
const { deleteUserCascade, deleteSquadCascade } = require('../utils/userCleanup');

router.use(verifyToken, requireAdmin);

async function recordAudit(adminUser, { action, targetType = '', targetId = '', summary }) {
  return store.auditLogs.insert({
    adminId: adminUser.id,
    adminName: adminUser.name,
    action,
    targetType,
    targetId,
    summary,
  });
}

// GET /api/admin/overview — platform stats, open reports count, and recent audit activity
router.get('/overview', async (req, res) => {
  try {
    const [
      users,
      squads,
      projects,
      sessions,
      threads,
      hackathons,
      resources,
      reports,
      subscribers,
      auditLogs,
    ] = await Promise.all([
      store.users.find({}, { sort: { createdAt: -1 } }),
      store.squads.find({}),
      store.projects.find({}),
      store.mentorSessions.find({}),
      store.forumThreads.find({}),
      store.hackathons.find({}),
      store.resources.find({}),
      store.reports.find({}, { sort: { createdAt: -1 } }),
      store.subscribers.find({}, { sort: { createdAt: -1 } }),
      store.auditLogs.find({}, { sort: { createdAt: -1 }, limit: 25 }),
    ]);

    const openReports = reports.filter(r => r.status === 'open' || r.status === 'reviewing');
    const suspendedUsers = users.filter(u => u.status === 'suspended');
    const totalTasks = projects.reduce((sum, p) => sum + (p.tasks || []).length, 0);
    const doneTasks = projects.reduce(
      (sum, p) => sum + (p.tasks || []).filter(t => t.columnKey === 'done').length,
      0
    );

    const recentUsers = await Promise.all(users.slice(0, 6).map(u => sanitizeUser(u)));

    res.status(200).json({
      success: true,
      data: {
        stats: {
          totalUsers: users.length,
          students: users.filter(u => (u.role || 'student') === 'student').length,
          mentors: users.filter(u => u.role === 'mentor').length,
          admins: users.filter(u => u.role === 'admin').length,
          suspendedUsers: suspendedUsers.length,
          totalSquads: squads.length,
          totalProjects: projects.length,
          totalTasks,
          doneTasks,
          totalSessions: sessions.length,
          totalThreads: threads.length,
          totalHackathons: hackathons.length,
          totalResources: resources.length,
          openReports: openReports.length,
          totalReports: reports.length,
          subscribers: subscribers.length,
        },
        recentUsers,
        auditLogs: auditLogs.map(log => ({
          ...log,
          time: formatRelativeTime(log.createdAt),
        })),
      },
    });
  } catch (error) {
    console.error('Admin overview error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/admin/users — list all users with search, role, status, squadCount & openReportsCount
router.get('/users', async (req, res) => {
  try {
    const { search = '', role = 'all', status = 'all' } = req.query;
    const [users, squads, reports] = await Promise.all([
      store.users.find({}, { sort: { createdAt: -1 } }),
      store.squads.find({}),
      store.reports.find({}),
    ]);

    const openReportCounts = new Map();
    for (const r of reports) {
      if (r.status !== 'open' && r.status !== 'reviewing') continue;
      const targetUid = r.reportedUserId || (r.targetType === 'user' ? r.targetId : '');
      if (targetUid) openReportCounts.set(targetUid, (openReportCounts.get(targetUid) || 0) + 1);
    }

    const squadCounts = new Map();
    for (const sq of squads) {
      for (const m of (sq.members || [])) {
        squadCounts.set(m.userId, (squadCounts.get(m.userId) || 0) + 1);
      }
    }

    const q = search.trim().toLowerCase();
    const filtered = users.filter(u => {
      if (role !== 'all' && (u.role || 'student') !== role) return false;
      if (status !== 'all' && (u.status || 'active') !== status) return false;
      if (q) {
        const hay = `${u.name || ''} ${u.email || ''} ${u.university || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const data = filtered.map(u => ({
      id: u.id,
      name: u.name,
      email: u.email,
      photoURL: u.photoURL || null,
      university: u.university || '',
      role: u.role || 'student',
      status: u.status || 'active',
      suspendedReason: u.suspendedReason || '',
      xp: u.xp || 0,
      level: u.level || 1,
      streak: u.streak || 1,
      squadCount: squadCounts.get(u.id) || 0,
      openReportsCount: openReportCounts.get(u.id) || 0,
      onboardingCompleted: Boolean(u.onboardingCompleted),
      createdAt: u.createdAt,
      joinedAgo: formatRelativeTime(u.createdAt),
    }));

    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    console.error('Admin list users error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PATCH /api/admin/users/:id — update role, suspend/activate, or adjust XP
router.patch('/users/:id', async (req, res) => {
  try {
    const target = await store.users.findById(req.params.id);
    if (!target) return res.status(404).json({ success: false, error: 'User not found.' });

    const { role, status, suspendedReason, xp } = req.body;
    const isSelf = target.id === req.user.id;
    const patch = {};
    const io = req.app.get('io');

    if (role !== undefined) {
      if (!['student', 'mentor', 'admin'].includes(role)) {
        return res.status(400).json({ success: false, error: 'Invalid role.' });
      }
      if (isSelf && role !== 'admin') {
        return res.status(400).json({ success: false, error: 'You cannot remove your own admin role.' });
      }
      patch.role = role;
    }

    if (status !== undefined) {
      if (!['active', 'suspended'].includes(status)) {
        return res.status(400).json({ success: false, error: 'Invalid status.' });
      }
      if (isSelf && status === 'suspended') {
        return res.status(400).json({ success: false, error: 'You cannot suspend your own account.' });
      }
      patch.status = status;
      patch.suspendedReason = status === 'suspended' ? String(suspendedReason || '').trim() : '';
    }

    if (xp !== undefined && !Number.isNaN(Number(xp))) {
      patch.xp = Math.max(0, Number(xp));
    }

    if (Object.keys(patch).length === 0) {
      return res.status(400).json({ success: false, error: 'No valid fields provided.' });
    }

    await store.users.updateById(target.id, patch);
    const updated = await store.users.findById(target.id);

    if (patch.status === 'suspended') {
      await recordAudit(req.user, {
        action: 'USER_SUSPENDED',
        targetType: 'user',
        targetId: target.id,
        summary: `Suspended ${target.name} (${target.email})${patch.suspendedReason ? `: ${patch.suspendedReason}` : ''}`,
      });
    } else if (patch.status === 'active' && target.status === 'suspended') {
      await recordAudit(req.user, {
        action: 'USER_ACTIVATED',
        targetType: 'user',
        targetId: target.id,
        summary: `Reactivated ${target.name} (${target.email})`,
      });
      await createNotification(io, target.id, {
        type: 'announcement',
        title: 'Account Reinstated',
        description: 'Your SquadUp account access has been restored by an administrator.',
        link: '/dashboard',
      });
    }

    if (patch.role && patch.role !== target.role) {
      await recordAudit(req.user, {
        action: 'USER_ROLE_CHANGED',
        targetType: 'user',
        targetId: target.id,
        summary: `Changed ${target.name}'s role from ${target.role || 'student'} to ${patch.role}`,
      });
      await createNotification(io, target.id, {
        type: 'announcement',
        title: 'Account Role Updated',
        description: `An administrator updated your SquadUp role to ${patch.role}.`,
        link: '/dashboard',
      });
    }

    res.status(200).json({ success: true, data: await sanitizeUser(updated) });
  } catch (error) {
    console.error('Admin update user error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// DELETE /api/admin/users/:id — permanently delete a user account and cascade cleanup
router.delete('/users/:id', async (req, res) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ success: false, error: 'You cannot delete your own active admin account.' });
    }
    const target = await store.users.findById(req.params.id);
    if (!target) return res.status(404).json({ success: false, error: 'User not found.' });

    await deleteUserCascade(target.id);
    await recordAudit(req.user, {
      action: 'USER_DELETED',
      targetType: 'user',
      targetId: target.id,
      summary: `Deleted user ${target.name} (${target.email})`,
    });

    res.status(200).json({ success: true, message: `Deleted ${target.name}.` });
  } catch (error) {
    console.error('Admin delete user error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/admin/reports — list moderation reports
router.get('/reports', async (req, res) => {
  try {
    const { status = 'all' } = req.query;
    const [reports, users] = await Promise.all([
      store.reports.find({}, { sort: { createdAt: -1 } }),
      store.users.find({}),
    ]);

    const userMap = new Map(users.map(u => [u.id, u]));
    const filtered = status === 'all' ? reports : reports.filter(r => r.status === status);

    const data = filtered.map(r => {
      const reporter = userMap.get(r.reporterId);
      const targetUserId = r.reportedUserId || (r.targetType === 'user' ? r.targetId : '');
      const reportedUser = targetUserId ? userMap.get(targetUserId) : null;
      return {
        ...r,
        reporter: reporter
          ? { id: reporter.id, name: reporter.name, email: reporter.email }
          : { id: r.reporterId, name: 'Former Member', email: '' },
        reportedUser: reportedUser
          ? {
              id: reportedUser.id,
              name: reportedUser.name,
              email: reportedUser.email,
              status: reportedUser.status || 'active',
              role: reportedUser.role || 'student',
            }
          : null,
        timeAgo: formatRelativeTime(r.createdAt),
      };
    });

    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    console.error('Admin reports error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PATCH /api/admin/reports/:id — resolve, dismiss, warn, suspend, or delete reported user/content
router.patch('/reports/:id', async (req, res) => {
  try {
    const report = await store.reports.findById(req.params.id);
    if (!report) return res.status(404).json({ success: false, error: 'Report not found.' });

    const { status = 'resolved', resolutionNote = '', action = 'none' } = req.body;
    const validStatuses = ['open', 'reviewing', 'resolved', 'dismissed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid report status.' });
    }

    const io = req.app.get('io');
    const targetUid = report.reportedUserId || (report.targetType === 'user' ? report.targetId : '');
    let actionSummary = '';

    if (action === 'warn_user' && targetUid) {
      await createNotification(io, targetUid, {
        type: 'warning',
        title: 'Community Guidelines Warning',
        description: resolutionNote.trim() || `A report regarding "${report.reason}" was reviewed by an administrator. Please follow community guidelines.`,
        link: '/notifications',
      });
      actionSummary = 'Warned reported user';
    } else if (action === 'suspend_user' && targetUid) {
      if (targetUid === req.user.id) {
        return res.status(400).json({ success: false, error: 'Cannot suspend your own account.' });
      }
      await store.users.updateById(targetUid, {
        status: 'suspended',
        suspendedReason: resolutionNote.trim() || `Report: ${report.reason}`,
      });
      actionSummary = 'Suspended reported user';
    } else if (action === 'delete_user' && targetUid) {
      if (targetUid === req.user.id) {
        return res.status(400).json({ success: false, error: 'Cannot delete your own account.' });
      }
      await deleteUserCascade(targetUid);
      actionSummary = 'Deleted reported user';
    } else if (action === 'delete_content') {
      if (report.targetType === 'forum_thread') {
        await store.forumThreads.deleteById(report.targetId);
        actionSummary = 'Deleted reported forum thread';
      } else if (report.targetType === 'squad') {
        await deleteSquadCascade(report.targetId);
        actionSummary = 'Deleted reported squad';
      } else if (report.targetType === 'resource') {
        await store.resources.deleteById(report.targetId);
        actionSummary = 'Deleted reported resource';
      }
      if (targetUid) {
        await createNotification(io, targetUid, {
          type: 'warning',
          title: 'Content Removed by Moderator',
          description: resolutionNote.trim() || `Your reported content (${report.targetLabel || report.targetType}) was removed.`,
          link: '/notifications',
        });
      }
    }

    const now = new Date().toISOString();
    const finalStatus = action !== 'none' ? 'resolved' : status;
    const updated = await store.reports.updateById(report.id, {
      status: finalStatus,
      resolutionNote: resolutionNote.trim() || actionSummary || report.resolutionNote,
      resolvedBy: req.user.id,
      resolvedAt: ['resolved', 'dismissed'].includes(finalStatus) ? now : '',
    });

    await recordAudit(req.user, {
      action: 'REPORT_MODERATED',
      targetType: 'report',
      targetId: report.id,
      summary: `${finalStatus.toUpperCase()} report on ${report.targetLabel || report.targetId}${actionSummary ? ` (${actionSummary})` : ''}`,
    });

    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    console.error('Admin moderate report error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/admin/notifications/broadcast — send announcement/alert to all or targeted users
router.post('/notifications/broadcast', async (req, res) => {
  try {
    const {
      audience = 'all',
      userIds = [],
      type = 'announcement',
      title,
      description,
      link = '/notifications',
    } = req.body;

    if (!title || !title.trim() || !description || !description.trim()) {
      return res.status(400).json({ success: false, error: 'Notification title and message are required.' });
    }

    const allUsers = await store.users.find({});
    let recipients = allUsers.filter(u => u.status !== 'suspended');

    if (audience === 'students') {
      recipients = recipients.filter(u => (u.role || 'student') === 'student');
    } else if (audience === 'mentors') {
      recipients = recipients.filter(u => u.role === 'mentor');
    } else if (audience === 'admins') {
      recipients = recipients.filter(u => u.role === 'admin');
    } else if (audience === 'specific') {
      const idSet = new Set(Array.isArray(userIds) ? userIds : []);
      recipients = recipients.filter(u => idSet.has(u.id));
    }

    if (recipients.length === 0) {
      return res.status(400).json({ success: false, error: 'No active recipients matched that audience.' });
    }

    const io = req.app.get('io');
    const cleanType = ['announcement', 'hackathon', 'mentor', 'squad', 'warning'].includes(type) ? type : 'announcement';
    await Promise.all(
      recipients.map(u =>
        createNotification(io, u.id, {
          type: cleanType,
          title: title.trim(),
          description: description.trim(),
          link: (link || '').trim(),
        })
      )
    );

    await recordAudit(req.user, {
      action: 'BROADCAST_SENT',
      targetType: 'notification',
      targetId: audience,
      summary: `Sent "${title.trim()}" to ${recipients.length} user(s) [${audience}]`,
    });

    res.status(201).json({
      success: true,
      sentCount: recipients.length,
      message: `Notification sent to ${recipients.length} user(s).`,
    });
  } catch (error) {
    console.error('Broadcast notification error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/admin/content — manage squads, forum threads, mentors, hackathons, resources, subscribers, audit logs
router.get('/content', async (req, res) => {
  try {
    const [users, squads, threads, mentors, hackathons, resources, subscribers, auditLogs] = await Promise.all([
      store.users.find({}),
      store.squads.find({}, { sort: { createdAt: -1 } }),
      store.forumThreads.find({}, { sort: { createdAt: -1 } }),
      store.mentors.find({}, { sort: { rating: -1 } }),
      store.hackathons.find({}, { sort: { startDate: 1 } }),
      store.resources.find({}, { sort: { createdAt: -1 } }),
      store.subscribers.find({}, { sort: { createdAt: -1 } }),
      store.auditLogs.find({}, { sort: { createdAt: -1 }, limit: 50 }),
    ]);

    const userMap = new Map(users.map(u => [u.id, u]));

    res.status(200).json({
      success: true,
      data: {
        squads: squads.map(s => ({
          id: s.id,
          name: s.name,
          tagline: s.tagline,
          status: s.status,
          memberCount: (s.members || []).length,
          maxMembers: s.maxMembers || 6,
          createdAt: s.createdAt,
        })),
        threads: threads.map(t => ({
          id: t.id,
          title: t.title,
          category: t.category,
          authorName: userMap.get(t.authorId)?.name || 'Member',
          authorId: t.authorId,
          replies: (t.replies || []).length,
          upvotes: t.upvotes || 0,
          isPinned: Boolean(t.isPinned),
          createdAt: t.createdAt,
        })),
        mentors: mentors.map(m => ({
          id: m.id,
          name: m.name,
          title: m.title,
          company: m.company,
          isAvailable: Boolean(m.isAvailable),
          rating: m.rating || 5,
          totalSessions: m.totalSessions || 0,
        })),
        hackathons: hackathons.map(h => ({
          id: h.id,
          name: h.name,
          startDate: h.startDate,
          endDate: h.endDate,
          mode: h.mode,
          prizePool: h.prizePool,
          status: h.status,
          registrationCount: (h.registrations || []).length,
        })),
        resources: resources.map(r => ({
          id: r.id,
          title: r.title,
          category: r.category,
          type: r.type,
          submittedByName: r.submittedByName || 'Member',
          upvotes: r.upvotes || 0,
        })),
        subscribers,
        auditLogs: auditLogs.map(log => ({ ...log, time: formatRelativeTime(log.createdAt) })),
      },
    });
  } catch (error) {
    console.error('Admin content error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// DELETE /api/admin/squads/:id
router.delete('/squads/:id', async (req, res) => {
  try {
    const sq = await store.squads.findById(req.params.id);
    if (!sq) return res.status(404).json({ success: false, error: 'Squad not found.' });
    await deleteSquadCascade(sq.id);
    await recordAudit(req.user, {
      action: 'SQUAD_DELETED',
      targetType: 'squad',
      targetId: sq.id,
      summary: `Deleted squad "${sq.name}"`,
    });
    res.status(200).json({ success: true, message: 'Squad deleted.' });
  } catch (error) {
    console.error('Admin delete squad error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PATCH /api/admin/forum/:id/pin
router.patch('/forum/:id/pin', async (req, res) => {
  try {
    const th = await store.forumThreads.findById(req.params.id);
    if (!th) return res.status(404).json({ success: false, error: 'Thread not found.' });
    const nextPinned = !th.isPinned;
    await store.forumThreads.updateById(th.id, { isPinned: nextPinned });
    await recordAudit(req.user, {
      action: nextPinned ? 'THREAD_PINNED' : 'THREAD_UNPINNED',
      targetType: 'forum_thread',
      targetId: th.id,
      summary: `${nextPinned ? 'Pinned' : 'Unpinned'} thread "${th.title}"`,
    });
    res.status(200).json({ success: true, isPinned: nextPinned });
  } catch (error) {
    console.error('Admin pin thread error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// DELETE /api/admin/forum/:id
router.delete('/forum/:id', async (req, res) => {
  try {
    const th = await store.forumThreads.findById(req.params.id);
    if (!th) return res.status(404).json({ success: false, error: 'Thread not found.' });
    await store.forumThreads.deleteById(th.id);
    await recordAudit(req.user, {
      action: 'THREAD_DELETED',
      targetType: 'forum_thread',
      targetId: th.id,
      summary: `Deleted forum thread "${th.title}"`,
    });
    res.status(200).json({ success: true, message: 'Thread deleted.' });
  } catch (error) {
    console.error('Admin delete thread error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// DELETE /api/admin/resources/:id
router.delete('/resources/:id', async (req, res) => {
  try {
    const r = await store.resources.findById(req.params.id);
    if (!r) return res.status(404).json({ success: false, error: 'Resource not found.' });
    await store.resources.deleteById(r.id);
    await recordAudit(req.user, {
      action: 'RESOURCE_DELETED',
      targetType: 'resource',
      targetId: r.id,
      summary: `Deleted resource "${r.title}"`,
    });
    res.status(200).json({ success: true, message: 'Resource deleted.' });
  } catch (error) {
    console.error('Admin delete resource error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/admin/hackathons
router.post('/hackathons', async (req, res) => {
  try {
    const {
      name,
      description,
      startDate,
      endDate,
      mode = 'Online',
      prizePool = '$1,000',
      tracks = [],
      maxTeamSize = 4,
      status = 'upcoming',
      externalUrl = '',
    } = req.body;

    if (!name || !description || !startDate || !endDate) {
      return res.status(400).json({ success: false, error: 'Name, description, start date, and end date are required.' });
    }

    const created = await store.hackathons.insert({
      name: name.trim(),
      description: description.trim(),
      startDate,
      endDate,
      mode,
      prizePool,
      tracks: Array.isArray(tracks)
        ? tracks
        : String(tracks).split(',').map(s => s.trim()).filter(Boolean),
      maxTeamSize: Number(maxTeamSize) || 4,
      logoText: name.trim().slice(0, 3).toUpperCase(),
      status: ['upcoming', 'ongoing', 'completed'].includes(status) ? status : 'upcoming',
      externalUrl: externalUrl.trim(),
      registrations: [],
    });

    await recordAudit(req.user, {
      action: 'HACKATHON_CREATED',
      targetType: 'hackathon',
      targetId: created.id,
      summary: `Created hackathon "${created.name}"`,
    });
    res.status(201).json({ success: true, data: created });
  } catch (error) {
    console.error('Admin create hackathon error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PATCH /api/admin/hackathons/:id
router.patch('/hackathons/:id', async (req, res) => {
  try {
    const h = await store.hackathons.findById(req.params.id);
    if (!h) return res.status(404).json({ success: false, error: 'Hackathon not found.' });
    const { status } = req.body;
    if (!['upcoming', 'ongoing', 'completed'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid status.' });
    }
    const updated = await store.hackathons.updateById(h.id, { status });
    await recordAudit(req.user, {
      action: 'HACKATHON_UPDATED',
      targetType: 'hackathon',
      targetId: h.id,
      summary: `Set "${h.name}" status to ${status}`,
    });
    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    console.error('Admin update hackathon error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// DELETE /api/admin/hackathons/:id
router.delete('/hackathons/:id', async (req, res) => {
  try {
    const h = await store.hackathons.findById(req.params.id);
    if (!h) return res.status(404).json({ success: false, error: 'Hackathon not found.' });
    await store.hackathons.deleteById(h.id);
    await recordAudit(req.user, {
      action: 'HACKATHON_DELETED',
      targetType: 'hackathon',
      targetId: h.id,
      summary: `Deleted hackathon "${h.name}"`,
    });
    res.status(200).json({ success: true, message: 'Hackathon deleted.' });
  } catch (error) {
    console.error('Admin delete hackathon error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PATCH /api/admin/mentors/:id
router.patch('/mentors/:id', async (req, res) => {
  try {
    const m = await store.mentors.findById(req.params.id);
    if (!m) return res.status(404).json({ success: false, error: 'Mentor not found.' });
    const nextAvail = typeof req.body.isAvailable === 'boolean' ? req.body.isAvailable : !m.isAvailable;
    const updated = await store.mentors.updateById(m.id, { isAvailable: nextAvail });
    await recordAudit(req.user, {
      action: 'MENTOR_UPDATED',
      targetType: 'mentor',
      targetId: m.id,
      summary: `Set mentor ${m.name} availability to ${nextAvail ? 'available' : 'unavailable'}`,
    });
    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    console.error('Admin update mentor error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// DELETE /api/admin/mentors/:id
router.delete('/mentors/:id', async (req, res) => {
  try {
    const m = await store.mentors.findById(req.params.id);
    if (!m) return res.status(404).json({ success: false, error: 'Mentor not found.' });
    await store.mentors.deleteById(m.id);
    await recordAudit(req.user, {
      action: 'MENTOR_DELETED',
      targetType: 'mentor',
      targetId: m.id,
      summary: `Removed mentor listing "${m.name}"`,
    });
    res.status(200).json({ success: true, message: 'Mentor removed.' });
  } catch (error) {
    console.error('Admin delete mentor error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

module.exports = router;
