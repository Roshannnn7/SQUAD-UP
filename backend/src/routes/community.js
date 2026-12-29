const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const store = require('../db/store');
const { verifyToken, optionalAuth } = require('../middleware/auth');
const { formatRelativeTime, awardXP, logActivity, createNotification, sanitizeUser } = require('../utils/gamification');
const { ensureRepoForProject } = require('../utils/gitEngine');

// ==================== PUBLIC OVERVIEW & NEWSLETTER ====================
router.get('/public/overview', async (req, res) => {
  try {
    const [userCount, squadList, mentorList, projectCount, sessionCount] = await Promise.all([
      store.users.count({}),
      store.squads.find({}, { sort: { totalXP: -1 }, limit: 8 }),
      store.mentors.find({}, { sort: { rating: -1 }, limit: 6 }),
      store.projects.count({}),
      store.mentorSessions.count({}),
    ]);

    const users = await store.users.find({});
    const userMap = new Map(users.map(u => [u.id, u]));

    const squads = squadList.map(s => ({
      id: s.id,
      name: s.name,
      tagline: s.tagline,
      coverColor: s.coverColor,
      techStack: s.techStack || [],
      status: s.status,
      maxMembers: s.maxMembers,
      members: (s.members || []).map(m => {
        const u = userMap.get(m.userId);
        return { id: m.userId, name: u?.name || 'Member', photoURL: u?.photoURL || null, role: m.role };
      }),
      lastActive: formatRelativeTime(s.lastActiveAt),
    }));

    res.status(200).json({
      success: true,
      data: {
        stats: {
          students: userCount,
          squads: squadList.length,
          sessions: sessionCount,
          projects: projectCount,
        },
        squads,
        mentors: mentorList,
      },
    });
  } catch (error) {
    console.error('Public overview error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

router.post('/public/subscribe', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      return res.status(400).json({ success: false, error: 'Valid email address is required.' });
    }
    const normalized = email.trim().toLowerCase();
    const existing = await store.subscribers.findOne({ email: normalized });
    if (!existing) {
      await store.subscribers.insert({ email: normalized });
    }
    res.status(200).json({ success: true, message: 'Subscribed to Squad Up community updates!' });
  } catch (error) {
    console.error('Subscribe error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// ==================== HACKATHONS ====================
router.get('/hackathons', optionalAuth, async (req, res) => {
  try {
    const [hacks, users, squads, submissions] = await Promise.all([
      store.hackathons.find({}, { sort: { startDate: 1 } }),
      store.users.find({}),
      store.squads.find({}),
      store.hackathonSubmissions.find({}),
    ]);

    const userMap = new Map(users.map(u => [u.id, u]));
    const squadMap = new Map(squads.map(s => [s.id, s]));

    const formatted = hacks.map(h => {
      const regs = h.registrations || [];
      const userReg = req.user ? regs.find(r => r.userId === req.user.id) : null;
      const hackSubs = submissions.filter(s => s.hackathonId === h.id);
      const lookingForTeamList = regs
        .filter(r => r.lookingForTeam)
        .map(r => {
          const u = userMap.get(r.userId);
          return {
            userId: r.userId,
            name: u?.name || 'Builder',
            university: u?.university || '',
            skills: (u?.skills || []).slice(0, 4).map(sk => sk.name || sk),
            note: r.note || '',
          };
        });

      return {
        id: h.id,
        name: h.name,
        description: h.description,
        startDate: h.startDate,
        endDate: h.endDate,
        mode: h.mode,
        prizePool: h.prizePool,
        tracks: h.tracks || [],
        maxTeamSize: h.maxTeamSize || 4,
        logoText: h.logoText || h.name.slice(0, 3).toUpperCase(),
        status: h.status,
        externalUrl: h.externalUrl || '',
        registrationCount: regs.length,
        submissionCount: hackSubs.length,
        isRegistered: Boolean(userReg),
        registeredSquadId: userReg?.squadId || null,
        registeredSquad: userReg?.squadId ? squadMap.get(userReg.squadId)?.name || null : null,
        lookingForTeamList,
      };
    });

    res.status(200).json({ success: true, data: formatted });
  } catch (error) {
    console.error('Get hackathons error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/hackathons/:id — full Hackathon War Room details
router.get('/hackathons/:id', optionalAuth, async (req, res) => {
  try {
    const hack = await store.hackathons.findById(req.params.id);
    if (!hack) return res.status(404).json({ success: false, error: 'Hackathon not found' });

    const [users, squads, projects, submissions] = await Promise.all([
      store.users.find({}),
      store.squads.find({}),
      store.projects.find({ hackathonId: hack.id }),
      store.hackathonSubmissions.find({ hackathonId: hack.id }, { sort: { upvotes: -1 } }),
    ]);

    const userMap = new Map(users.map(u => [u.id, u]));
    const squadMap = new Map(squads.map(s => [s.id, s]));
    const projMap = new Map(projects.map(p => [p.id, p]));
    const regs = hack.registrations || [];
    const userReg = req.user ? regs.find(r => r.userId === req.user.id) : null;

    const lookingForTeamList = regs
      .filter(r => r.lookingForTeam)
      .map(r => {
        const u = userMap.get(r.userId);
        return {
          userId: r.userId,
          name: u?.name || 'Builder',
          university: u?.university || '',
          photoURL: u?.photoURL || null,
          skills: (u?.skills || []).slice(0, 5).map(sk => sk.name || sk),
          note: r.note || '',
          registeredAt: r.createdAt,
        };
      });

    // Registered squads participating
    const teamIds = Array.from(new Set(regs.map(r => r.squadId).filter(Boolean)));
    const registeredSquads = teamIds
      .map(sid => squadMap.get(sid))
      .filter(Boolean)
      .map(s => ({
        id: s.id,
        name: s.name,
        tagline: s.tagline,
        memberCount: (s.members || []).length,
        maxMembers: s.maxMembers || 6,
        techStack: s.techStack || [],
      }));

    const formattedSubmissions = submissions.map(subm => {
      const p = subm.projectId ? projMap.get(subm.projectId) : null;
      return {
        ...subm,
        projectName: p?.name || '',
        hasUpvoted: req.user ? (subm.upvotedBy || []).includes(req.user.id) : false,
        relativeTime: formatRelativeTime(subm.updatedAt || subm.createdAt),
      };
    });

    const userHackProjects = req.user
      ? projects
          .filter(p => {
            const sq = squadMap.get(p.squadId);
            return (sq?.members || []).some(m => m.userId === req.user.id);
          })
          .map(p => ({ id: p.id, name: p.name, squadId: p.squadId, squadName: squadMap.get(p.squadId)?.name || 'Squad' }))
      : [];

    res.status(200).json({
      success: true,
      data: {
        id: hack.id,
        name: hack.name,
        description: hack.description,
        startDate: hack.startDate,
        endDate: hack.endDate,
        mode: hack.mode,
        prizePool: hack.prizePool,
        tracks: hack.tracks || [],
        maxTeamSize: hack.maxTeamSize || 4,
        logoText: hack.logoText || hack.name.slice(0, 3).toUpperCase(),
        status: hack.status,
        externalUrl: hack.externalUrl || '',
        registrationCount: regs.length,
        isRegistered: Boolean(userReg),
        registeredSquadId: userReg?.squadId || null,
        registeredSquad: userReg?.squadId ? squadMap.get(userReg.squadId)?.name || null : null,
        lookingForTeamList,
        registeredSquads,
        userHackProjects,
        submissions: formattedSubmissions,
      },
    });
  } catch (error) {
    console.error('Get hackathon detail error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/hackathons/:id/team-up — invite a looking-for-team builder or form a new hackathon squad
router.post('/hackathons/:id/team-up', verifyToken, async (req, res) => {
  try {
    const hack = await store.hackathons.findById(req.params.id);
    if (!hack) return res.status(404).json({ success: false, error: 'Hackathon not found' });

    const { partnerUserId, squadId = '', newSquadName = '' } = req.body;
    const partner = partnerUserId ? await store.users.findById(partnerUserId) : null;
    if (partnerUserId && !partner) {
      return res.status(404).json({ success: false, error: 'Builder not found' });
    }

    const now = new Date().toISOString();
    let targetSquad = squadId ? await store.squads.findById(squadId) : null;

    if (!targetSquad) {
      const sqName = newSquadName.trim() || `${hack.logoText} ${req.user.name.split(' ')[0]} Team`;
      targetSquad = await store.squads.insert({
        name: sqName,
        tagline: `Building for ${hack.name}`,
        description: `Hackathon squad formed for ${hack.name} (${hack.tracks?.join(', ') || 'Open Track'}).`,
        techStack: (req.user.skills || []).slice(0, 4).map(s => s.name || s),
        status: 'active',
        maxMembers: hack.maxTeamSize || 4,
        coverColor: '#0A84FF',
        totalXP: 50,
        openToApplications: true,
        requireApproval: false,
        inviteCode: crypto.randomBytes(4).toString('hex').toUpperCase(),
        pinnedAnnouncement: `Hackathon target: ${hack.name} · Submission deadline ${hack.endDate}`,
        members: [{ userId: req.user.id, role: 'admin', title: 'Team Lead', joinedAt: now }],
        files: [],
        lastActiveAt: now,
        createdBy: req.user.id,
        createdAt: now,
      });
    }

    const members = [...(targetSquad.members || [])];
    if (!members.some(m => m.userId === req.user.id)) {
      members.push({ userId: req.user.id, role: 'member', title: 'Builder', joinedAt: now });
    }
    if (partner && !members.some(m => m.userId === partner.id)) {
      if (members.length >= (targetSquad.maxMembers || 6)) {
        return res.status(400).json({ success: false, error: 'Selected squad is already full.' });
      }
      members.push({ userId: partner.id, role: 'member', title: 'Teammate', joinedAt: now });
    }

    await store.squads.updateById(targetSquad.id, { members, lastActiveAt: now });

    // Attach squad to both users' hackathon registrations
    const regs = [...(hack.registrations || [])];
    for (const uid of [req.user.id, partner?.id].filter(Boolean)) {
      const idx = regs.findIndex(r => r.userId === uid);
      if (idx >= 0) {
        regs[idx] = { ...regs[idx], squadId: targetSquad.id, lookingForTeam: false };
      } else {
        regs.push({ userId: uid, squadId: targetSquad.id, lookingForTeam: false, note: '', createdAt: now });
      }
    }
    await store.hackathons.updateById(hack.id, { registrations: regs });

    const io = req.app.get('io');
    if (partner && partner.id !== req.user.id) {
      await createNotification(io, partner.id, {
        type: 'squad',
        title: `Teamed up for ${hack.name}`,
        description: `${req.user.name} added you to ${targetSquad.name} for ${hack.name}.`,
        link: `/squads/${targetSquad.id}`,
      });
    }
    await logActivity({
      userId: req.user.id,
      squadId: targetSquad.id,
      type: 'hackathon',
      icon: 'Users',
      message: `${targetSquad.name} teamed up for ${hack.name}`,
    });

    res.status(200).json({ success: true, data: { squadId: targetSquad.id, squadName: targetSquad.name } });
  } catch (error) {
    console.error('Hackathon team-up error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/hackathons/:id/workspace — launch a dedicated Hackathon Project Board + Git Repo + Starter Tasks
router.post('/hackathons/:id/workspace', verifyToken, async (req, res) => {
  try {
    const hack = await store.hackathons.findById(req.params.id);
    if (!hack) return res.status(404).json({ success: false, error: 'Hackathon not found' });

    let { squadId, projectName = '', description = '' } = req.body;
    const now = new Date().toISOString();

    if (!squadId) {
      const createdSquad = await store.squads.insert({
        name: `${hack.logoText} ${req.user.name.split(' ')[0]} Squad`,
        tagline: `Hackathon team for ${hack.name}`,
        description: `Building our hackathon submission for ${hack.name}.`,
        techStack: (req.user.skills || []).slice(0, 4).map(s => s.name || s),
        status: 'active',
        maxMembers: hack.maxTeamSize || 4,
        coverColor: '#0A84FF',
        totalXP: 50,
        openToApplications: true,
        inviteCode: crypto.randomBytes(4).toString('hex').toUpperCase(),
        members: [{ userId: req.user.id, role: 'admin', title: 'Team Lead', joinedAt: now }],
        files: [],
        lastActiveAt: now,
        createdBy: req.user.id,
        createdAt: now,
      });
      squadId = createdSquad.id;
    }

    const squad = await store.squads.findById(squadId);
    if (!squad) return res.status(404).json({ success: false, error: 'Squad not found' });

    const starterTasks = [
      { id: `task_${crypto.randomUUID().slice(0, 10)}`, title: 'Finalize problem statement & track alignment', description: `Align architecture with ${hack.name} tracks: ${(hack.tracks || []).join(', ')}`, columnKey: 'done', priority: 'high', assigneeId: req.user.id, dueDate: hack.startDate, labels: ['planning'], checklist: [], comments: [], createdAt: now },
      { id: `task_${crypto.randomUUID().slice(0, 10)}`, title: 'Set up shared Git repo & project boilerplate', description: 'Clone SquadUp repo locally or push starter code from browser', columnKey: 'inProgress', priority: 'high', assigneeId: req.user.id, dueDate: hack.startDate, branchName: 'main', labels: ['setup'], checklist: [], comments: [], createdAt: now },
      { id: `task_${crypto.randomUUID().slice(0, 10)}`, title: 'Build core MVP feature & API integration', description: 'Create feature branch, implement end-to-end flow, open PR for review', columnKey: 'todo', priority: 'urgent', assigneeId: req.user.id, dueDate: hack.endDate, branchName: 'feat/mvp', labels: ['feature'], checklist: [], comments: [], createdAt: now },
      { id: `task_${crypto.randomUUID().slice(0, 10)}`, title: 'Record 2-minute live walkthrough & write PITCH.md', description: 'Prepare demo script and deploy live link before deadline', columnKey: 'todo', priority: 'medium', assigneeId: req.user.id, dueDate: hack.endDate, labels: ['demo'], checklist: [], comments: [], createdAt: now },
      { id: `task_${crypto.randomUUID().slice(0, 10)}`, title: 'Submit project to Hackathon portal', description: 'Attach Git repo, demo URL, and pitch deck on the Hackathon War Room', columnKey: 'todo', priority: 'urgent', assigneeId: req.user.id, dueDate: hack.endDate, labels: ['submission'], checklist: [], comments: [], createdAt: now },
    ];

    const projTitle = projectName.trim() || `${hack.name} — ${squad.name}`;
    const project = await store.projects.insert({
      name: projTitle,
      squadId: squad.id,
      description: description.trim() || `Official workspace & Git repository for ${hack.name}.`,
      status: 'active',
      deadline: hack.endDate,
      githubRepoUrl: '',
      hackathonId: hack.id,
      repoId: '',
      template: 'hackathon',
      tasks: starterTasks,
      createdBy: req.user.id,
      createdAt: now,
    });

    const repo = await ensureRepoForProject(project, req.user, 'hackathon');
    await store.projects.updateById(project.id, { repoId: repo.id });

    // Ensure registration links this squad
    const regs = [...(hack.registrations || [])];
    const rIdx = regs.findIndex(r => r.userId === req.user.id);
    if (rIdx >= 0) regs[rIdx] = { ...regs[rIdx], squadId: squad.id };
    else regs.push({ userId: req.user.id, squadId: squad.id, lookingForTeam: false, note: '', createdAt: now });
    await store.hackathons.updateById(hack.id, { registrations: regs });

    const io = req.app.get('io');
    await awardXP(io, req.user.id, 40, `Launched hackathon workspace for ${hack.name}`, squad.id);
    await logActivity({
      userId: req.user.id,
      squadId: squad.id,
      type: 'project',
      icon: 'Folder',
      message: `${req.user.name} launched hackathon workspace "${projTitle}"`,
    });

    res.status(201).json({ success: true, data: { projectId: project.id, squadId: squad.id, repoId: repo.id } });
  } catch (error) {
    console.error('Launch hackathon workspace error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/hackathons/:id/submissions — submit project to hackathon gallery
router.post('/hackathons/:id/submissions', verifyToken, async (req, res) => {
  try {
    const hack = await store.hackathons.findById(req.params.id);
    if (!hack) return res.status(404).json({ success: false, error: 'Hackathon not found' });

    const { title, tagline = '', description = '', track = '', squadId = '', projectId = '', demoUrl = '', videoUrl = '', repoUrl = '', slidesUrl = '' } = req.body;
    if (!title || !title.trim() || !description || !description.trim()) {
      return res.status(400).json({ success: false, error: 'Submission title and project description are required.' });
    }

    const squad = squadId ? await store.squads.findById(squadId) : null;
    const now = new Date().toISOString();

    const submission = await store.hackathonSubmissions.insert({
      hackathonId: hack.id,
      squadId: squad?.id || '',
      squadName: squad?.name || `${req.user.name} (Solo)`,
      projectId: projectId || '',
      title: title.trim(),
      tagline: tagline.trim(),
      description: description.trim(),
      track: track || hack.tracks?.[0] || 'Open Innovation',
      demoUrl: demoUrl.trim(),
      videoUrl: videoUrl.trim(),
      repoUrl: repoUrl.trim(),
      slidesUrl: slidesUrl.trim(),
      submittedBy: req.user.id,
      submittedByName: req.user.name,
      upvotes: 1,
      upvotedBy: [req.user.id],
      status: 'submitted',
      createdAt: now,
      updatedAt: now,
    });

    const io = req.app.get('io');
    const xpResult = await awardXP(io, req.user.id, 75, `Submitted "${submission.title}" to ${hack.name}`, squad?.id || null);
    await logActivity({
      userId: req.user.id,
      squadId: squad?.id || null,
      type: 'hackathon',
      icon: 'Trophy',
      message: `${req.user.name} submitted "${submission.title}" to ${hack.name}`,
    });

    res.status(201).json({ success: true, data: submission, xpEarned: 75, xpResult });
  } catch (error) {
    console.error('Submit hackathon project error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PATCH /api/hackathons/:id/submissions/:submId/upvote
router.patch('/hackathons/:id/submissions/:submId/upvote', verifyToken, async (req, res) => {
  try {
    const subm = await store.hackathonSubmissions.findById(req.params.submId);
    if (!subm || subm.hackathonId !== req.params.id) {
      return res.status(404).json({ success: false, error: 'Submission not found' });
    }
    const upvotedBy = [...(subm.upvotedBy || [])];
    const idx = upvotedBy.indexOf(req.user.id);
    let upvotes = subm.upvotes || 0;
    let hasUpvoted = false;
    if (idx >= 0) {
      upvotedBy.splice(idx, 1);
      upvotes = Math.max(0, upvotes - 1);
    } else {
      upvotedBy.push(req.user.id);
      upvotes += 1;
      hasUpvoted = true;
    }
    await store.hackathonSubmissions.updateById(subm.id, { upvotes, upvotedBy });
    res.status(200).json({ success: true, data: { upvotes, hasUpvoted } });
  } catch (error) {
    console.error('Upvote submission error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

router.post('/hackathons', verifyToken, async (req, res) => {
  try {
    const { name, description, startDate, endDate, mode = 'Online', prizePool = 'Community', tracks = [], maxTeamSize = 4, externalUrl = '' } = req.body;
    if (!name || !description || !startDate || !endDate) {
      return res.status(400).json({ success: false, error: 'Name, description, and start/end dates are required.' });
    }
    const created = await store.hackathons.insert({
      name: name.trim(),
      description: description.trim(),
      startDate,
      endDate,
      mode,
      prizePool,
      tracks: Array.isArray(tracks) ? tracks : String(tracks).split(',').map(s => s.trim()).filter(Boolean),
      maxTeamSize: Number(maxTeamSize) || 4,
      logoText: name.trim().slice(0, 3).toUpperCase(),
      status: 'registrations_open',
      externalUrl,
      registrations: [],
      createdBy: req.user.id,
    });
    res.status(201).json({ success: true, data: created });
  } catch (error) {
    console.error('Create hackathon error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

router.post('/hackathons/:id/register', verifyToken, async (req, res) => {
  try {
    const { squadId = null, lookingForTeam = false, note = '' } = req.body;
    const hack = await store.hackathons.findById(req.params.id);
    if (!hack) return res.status(404).json({ success: false, error: 'Hackathon not found' });

    const regs = [...(hack.registrations || [])];
    const existingIdx = regs.findIndex(r => r.userId === req.user.id);
    const entry = {
      userId: req.user.id,
      squadId: squadId || null,
      lookingForTeam: Boolean(lookingForTeam),
      note: note.trim(),
      createdAt: new Date().toISOString(),
    };

    let xpEarned = 0;
    if (existingIdx >= 0) {
      regs[existingIdx] = entry;
    } else {
      regs.push(entry);
      xpEarned = 50;
      await store.scheduleEvents.insert({
        userId: req.user.id,
        title: `${hack.name} Begins`,
        eventDate: hack.startDate,
        eventTime: '9:00 AM',
        type: 'hackathon',
        relatedId: hack.id,
      });
      await logActivity({
        userId: req.user.id,
        squadId: squadId || null,
        type: 'hackathon',
        icon: 'Trophy',
        message: `${req.user.name} registered for ${hack.name}`,
      });
    }

    await store.hackathons.updateById(hack.id, { registrations: regs });
    const io = req.app.get('io');
    const xpResult = xpEarned ? await awardXP(io, req.user.id, xpEarned, `Registered for ${hack.name}`, squadId || null) : null;

    res.status(200).json({ success: true, xpEarned, xpResult });
  } catch (error) {
    console.error('Register hackathon error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

router.delete('/hackathons/:id/register', verifyToken, async (req, res) => {
  try {
    const hack = await store.hackathons.findById(req.params.id);
    if (!hack) return res.status(404).json({ success: false, error: 'Hackathon not found' });
    const regs = (hack.registrations || []).filter(r => r.userId !== req.user.id);
    await store.hackathons.updateById(hack.id, { registrations: regs });
    res.status(200).json({ success: true, message: 'Registration cancelled.' });
  } catch (error) {
    console.error('Unregister hackathon error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// ==================== RESOURCES ====================
router.get('/resources', optionalAuth, async (req, res) => {
  try {
    const { category = 'All', search = '', bookmarked = 'false' } = req.query;
    let items = await store.resources.find({}, { sort: { upvotes: -1 } });

    if (category && category !== 'All') {
      items = items.filter(r => r.category === category);
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        r => r.title.toLowerCase().includes(q)
          || (r.description || '').toLowerCase().includes(q)
          || (r.tags || []).some(t => t.toLowerCase().includes(q))
      );
    }

    let formatted = items.map(r => ({
      id: r.id,
      title: r.title,
      url: r.url,
      description: r.description || '',
      type: r.type,
      category: r.category,
      tags: r.tags || [],
      upvotes: r.upvotes || 0,
      hasUpvoted: req.user ? (r.upvotedBy || []).includes(req.user.id) : false,
      isBookmarked: req.user ? (r.bookmarkedBy || []).includes(req.user.id) : false,
      submittedBy: r.submittedByName || 'Community',
      createdAt: r.createdAt,
    }));

    if (bookmarked === 'true') {
      formatted = formatted.filter(r => r.isBookmarked);
    }

    res.status(200).json({ success: true, data: formatted });
  } catch (error) {
    console.error('Get resources error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

router.post('/resources', verifyToken, async (req, res) => {
  try {
    const { title, url, description = '', type = 'article', category = 'Web Dev', tags = [] } = req.body;
    if (!title || !title.trim() || !url || !url.trim()) {
      return res.status(400).json({ success: false, error: 'Title and resource URL are required.' });
    }

    const created = await store.resources.insert({
      title: title.trim(),
      url: url.trim(),
      description: description.trim(),
      type,
      category,
      tags: Array.isArray(tags) ? tags : String(tags).split(',').map(s => s.trim()).filter(Boolean),
      upvotes: 1,
      upvotedBy: [req.user.id],
      bookmarkedBy: [],
      submittedBy: req.user.id,
      submittedByName: req.user.name,
    });

    const io = req.app.get('io');
    const xpResult = await awardXP(io, req.user.id, 20, `Shared resource "${created.title}"`);

    res.status(201).json({
      success: true,
      data: {
        ...created,
        submittedBy: created.submittedByName,
        hasUpvoted: true,
        isBookmarked: false,
      },
      xpEarned: 20,
      xpResult,
    });
  } catch (error) {
    console.error('Submit resource error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

router.patch('/resources/:id/upvote', verifyToken, async (req, res) => {
  try {
    const resItem = await store.resources.findById(req.params.id);
    if (!resItem) return res.status(404).json({ success: false, error: 'Resource not found' });

    const upvotedBy = [...(resItem.upvotedBy || [])];
    const idx = upvotedBy.indexOf(req.user.id);
    let upvotes = resItem.upvotes || 0;
    let hasUpvoted = false;

    if (idx >= 0) {
      upvotedBy.splice(idx, 1);
      upvotes = Math.max(0, upvotes - 1);
    } else {
      upvotedBy.push(req.user.id);
      upvotes += 1;
      hasUpvoted = true;
    }

    await store.resources.updateById(resItem.id, { upvotes, upvotedBy });
    res.status(200).json({ success: true, data: { upvotes, hasUpvoted } });
  } catch (error) {
    console.error('Upvote resource error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

router.patch('/resources/:id/bookmark', verifyToken, async (req, res) => {
  try {
    const resItem = await store.resources.findById(req.params.id);
    if (!resItem) return res.status(404).json({ success: false, error: 'Resource not found' });

    const bookmarkedBy = [...(resItem.bookmarkedBy || [])];
    const idx = bookmarkedBy.indexOf(req.user.id);
    let isBookmarked = false;
    if (idx >= 0) bookmarkedBy.splice(idx, 1);
    else {
      bookmarkedBy.push(req.user.id);
      isBookmarked = true;
    }

    await store.resources.updateById(resItem.id, { bookmarkedBy });
    res.status(200).json({ success: true, data: { isBookmarked } });
  } catch (error) {
    console.error('Bookmark resource error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// ==================== SCHEDULE ====================
router.get('/schedule', verifyToken, async (req, res) => {
  try {
    const events = await store.scheduleEvents.find({ userId: req.user.id }, { sort: { eventDate: 1 } });
    res.status(200).json({ success: true, data: events });
  } catch (error) {
    console.error('Get schedule error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

router.post('/schedule', verifyToken, async (req, res) => {
  try {
    const { title, eventDate, eventTime = '6:00 PM', type = 'study' } = req.body;
    if (!title || !title.trim() || !eventDate) {
      return res.status(400).json({ success: false, error: 'Event title and date are required.' });
    }
    const created = await store.scheduleEvents.insert({
      userId: req.user.id,
      title: title.trim(),
      eventDate,
      eventTime,
      type,
    });
    res.status(201).json({ success: true, data: created });
  } catch (error) {
    console.error('Create schedule event error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

router.delete('/schedule/:id', verifyToken, async (req, res) => {
  try {
    const ev = await store.scheduleEvents.findById(req.params.id);
    if (!ev || ev.userId !== req.user.id) {
      return res.status(404).json({ success: false, error: 'Event not found' });
    }
    await store.scheduleEvents.deleteById(ev.id);
    res.status(200).json({ success: true, message: 'Event removed.' });
  } catch (error) {
    console.error('Delete schedule event error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// ==================== NOTIFICATIONS ====================
router.get('/notifications', verifyToken, async (req, res) => {
  try {
    const [notifs, unreadMsgs] = await Promise.all([
      store.notifications.find({ userId: req.user.id }, { sort: { createdAt: -1 }, limit: 60 }),
      store.directMessages.find({ isRead: false }),
    ]);

    const myConvs = await store.conversations.find({ participants: req.user.id });
    const myConvIds = new Set(myConvs.map(c => c.id));
    const unreadMessageCount = unreadMsgs.filter(m => myConvIds.has(m.conversationId) && m.senderId !== req.user.id).length;

    const formatted = notifs.map(n => ({
      id: n.id,
      type: n.type,
      title: n.title,
      description: n.description,
      link: n.link || '',
      read: Boolean(n.isRead),
      time: formatRelativeTime(n.createdAt),
      createdAt: n.createdAt,
    }));

    const unreadNotificationCount = formatted.filter(n => !n.read).length;

    res.status(200).json({
      success: true,
      data: formatted,
      counts: {
        notifications: unreadNotificationCount,
        messages: unreadMessageCount,
      },
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

router.patch('/notifications/read-all', verifyToken, async (req, res) => {
  try {
    await store.notifications.updateMany({ userId: req.user.id, isRead: false }, { isRead: true });
    res.status(200).json({ success: true, message: 'All notifications marked as read.' });
  } catch (error) {
    console.error('Mark all read error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

router.patch('/notifications/:id/read', verifyToken, async (req, res) => {
  try {
    const notif = await store.notifications.findById(req.params.id);
    if (!notif || notif.userId !== req.user.id) {
      return res.status(404).json({ success: false, error: 'Notification not found' });
    }
    await store.notifications.updateById(notif.id, { isRead: true });
    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Mark read error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

router.delete('/notifications/:id', verifyToken, async (req, res) => {
  try {
    const notif = await store.notifications.findById(req.params.id);
    if (!notif || notif.userId !== req.user.id) {
      return res.status(404).json({ success: false, error: 'Notification not found' });
    }
    await store.notifications.deleteById(notif.id);
    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Delete notification error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// ==================== USER REPORTS ====================
router.post('/reports', verifyToken, async (req, res) => {
  try {
    const {
      targetType = 'user',
      targetId,
      targetLabel = '',
      reportedUserId = '',
      reason,
      details = '',
    } = req.body;

    if (!targetId || !reason || !String(reason).trim()) {
      return res.status(400).json({ success: false, error: 'Target and reason are required.' });
    }
    const allowedTypes = ['user', 'squad', 'forum_thread', 'resource', 'message'];
    const cleanType = allowedTypes.includes(targetType) ? targetType : 'user';
    const cleanReportedUserId = cleanType === 'user' ? targetId : reportedUserId;

    if (cleanReportedUserId && cleanReportedUserId === req.user.id) {
      return res.status(400).json({ success: false, error: 'You cannot report yourself.' });
    }

    const existingOpen = await store.reports.find({
      reporterId: req.user.id,
      targetType: cleanType,
      targetId,
      status: 'open',
    });
    if (existingOpen.length > 0) {
      return res.status(409).json({ success: false, error: 'You already have an open report for this item.' });
    }

    let resolvedLabel = String(targetLabel || '').trim();
    if (!resolvedLabel && cleanType === 'user') {
      const targetUser = await store.users.findById(targetId);
      resolvedLabel = targetUser ? `${targetUser.name} (${targetUser.email})` : targetId;
    }

    const report = await store.reports.insert({
      reporterId: req.user.id,
      targetType: cleanType,
      targetId,
      targetLabel: resolvedLabel || targetId,
      reportedUserId: cleanReportedUserId || '',
      reason: String(reason).trim(),
      details: String(details || '').trim(),
      status: 'open',
    });

    const io = req.app.get('io');
    const admins = await store.users.find({ role: 'admin' });
    for (const adm of admins) {
      if (adm.status !== 'suspended') {
        await createNotification(io, adm.id, {
          type: 'warning',
          title: 'New Moderation Report',
          description: `${req.user.name} reported ${resolvedLabel || cleanType} (${report.reason}).`,
          link: '/admin?tab=reports',
        });
      }
    }

    res.status(201).json({ success: true, data: report, message: 'Report submitted to administrators.' });
  } catch (error) {
    console.error('Create report error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

module.exports = router;
