const fs = require('fs');
const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const store = require('../db/store');
const { verifyToken, optionalAuth } = require('../middleware/auth');
const { awardXP, logActivity } = require('../utils/gamification');
const { ensureRepoForProject, getBareRepoPath } = require('../utils/gitEngine');
const repoRoutes = require('./repos');

router.use('/:projectId/repo', repoRoutes);

function emitProjectUpdated(req, project) {
  const io = req.app.get('io');
  if (io && project) {
    io.to(`project:${project.id}`).emit('project:updated', { projectId: project.id });
    io.to(project.squadId).emit('project:updated', { projectId: project.id });
  }
}

function formatProject(proj, squad, userMap) {
  const tasks = proj.tasks || [];
  const columns = { todo: [], inProgress: [], review: [], done: [] };

  for (const t of tasks) {
    const col = columns[t.columnKey] ? t.columnKey : 'todo';
    const assignee = t.assigneeId ? userMap.get(t.assigneeId) : null;
    const enrichedComments = (t.comments || []).map(c => {
      const au = userMap.get(c.authorId);
      return {
        ...c,
        authorName: au?.name || 'Member',
        authorPhotoURL: au?.photoURL || null,
      };
    });
    columns[col].push({
      id: t.id,
      title: t.title,
      description: t.description || '',
      columnKey: col,
      priority: t.priority || 'medium',
      assignee: assignee ? { id: assignee.id, name: assignee.name, photoURL: assignee.photoURL || null } : { id: '', name: 'Unassigned', photoURL: null },
      assigneeId: t.assigneeId || '',
      dueDate: t.dueDate || '',
      branchName: t.branchName || '',
      prNumber: t.prNumber || 0,
      labels: t.labels || [],
      checklist: t.checklist || [],
      comments: enrichedComments.length,
      commentList: enrichedComments,
      createdAt: t.createdAt,
    });
  }

  const tasksTotal = tasks.length;
  const tasksDone = columns.done.length;
  const progress = tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : 0;

  const squadMembers = (squad?.members || []).map(m => {
    const u = userMap.get(m.userId);
    return { id: m.userId, name: u?.name || 'Member', photoURL: u?.photoURL || null, role: m.role };
  });

  return {
    id: proj.id,
    name: proj.name,
    squadId: proj.squadId,
    squadName: squad?.name || 'Squad',
    squadMembers,
    description: proj.description || '',
    status: proj.status || 'active',
    deadline: proj.deadline || '',
    githubRepoUrl: proj.githubRepoUrl || '',
    hackathonId: proj.hackathonId || '',
    repoId: proj.repoId || '',
    template: proj.template || 'fullstack',
    tasksTotal,
    tasksDone,
    progress,
    columns,
    createdAt: proj.createdAt,
  };
}

// GET /api/projects — all projects (prioritize user's squads)
router.get('/', verifyToken, async (req, res) => {
  try {
    const [projects, squads, users] = await Promise.all([
      store.projects.find({}, { sort: { createdAt: -1 } }),
      store.squads.find({}),
      store.users.find({}),
    ]);

    const squadMap = new Map(squads.map(s => [s.id, s]));
    const userMap = new Map(users.map(u => [u.id, u]));

    const formatted = projects.map(p => {
      const sq = squadMap.get(p.squadId);
      const isMySquad = (sq?.members || []).some(m => m.userId === req.user.id);
      return {
        ...formatProject(p, sq, userMap),
        isMember: isMySquad,
      };
    });

    res.status(200).json({ success: true, count: formatted.length, data: formatted });
  } catch (error) {
    console.error('Get projects error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/projects/squad/:squadId
router.get('/squad/:squadId', optionalAuth, async (req, res) => {
  try {
    const [projects, squad, users] = await Promise.all([
      store.projects.find({ squadId: req.params.squadId }),
      store.squads.findById(req.params.squadId),
      store.users.find({}),
    ]);

    const userMap = new Map(users.map(u => [u.id, u]));
    const data = projects.map(p => formatProject(p, squad, userMap));
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    console.error('Get squad projects error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// GET /api/projects/:id
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.id);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const [squad, users] = await Promise.all([
      store.squads.findById(project.squadId),
      store.users.find({}),
    ]);
    const userMap = new Map(users.map(u => [u.id, u]));
    res.status(200).json({ success: true, data: formatProject(project, squad, userMap) });
  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/projects
router.post('/', verifyToken, async (req, res) => {
  try {
    const { name, squadId, description = '', deadline = '', githubRepoUrl = '', hackathonId = '', template = 'fullstack' } = req.body;
    if (!name || !name.trim() || !squadId) {
      return res.status(400).json({ success: false, error: 'Project name and squad are required.' });
    }

    const squad = await store.squads.findById(squadId);
    if (!squad) return res.status(404).json({ success: false, error: 'Squad not found' });

    const now = new Date().toISOString();
    const project = await store.projects.insert({
      name: name.trim(),
      squadId,
      description: description.trim(),
      status: 'active',
      deadline,
      githubRepoUrl,
      hackathonId,
      repoId: '',
      template,
      tasks: [],
      createdBy: req.user.id,
      createdAt: now,
    });

    const repo = await ensureRepoForProject(project, req.user, template);
    project.repoId = repo.id;

    if (deadline) {
      await store.scheduleEvents.insert({
        userId: req.user.id,
        title: `${project.name} Deadline`,
        eventDate: deadline,
        eventTime: '11:59 PM',
        type: 'deadline',
        relatedId: project.id,
      });
    }

    const io = req.app.get('io');
    await logActivity({
      userId: req.user.id,
      squadId,
      type: 'project',
      icon: 'Folder',
      message: `${req.user.name} launched project "${project.name}" in ${squad.name}`,
    });
    const xpResult = await awardXP(io, req.user.id, 40, `Started project ${project.name}`, squadId);

    const users = await store.users.find({});
    res.status(201).json({
      success: true,
      data: formatProject(project, squad, new Map(users.map(u => [u.id, u]))),
      xpEarned: 40,
      xpResult,
    });
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/projects/:id/tasks
router.post('/:id/tasks', verifyToken, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.id);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const { title, description = '', columnKey = 'todo', priority = 'medium', assigneeId = req.user.id, dueDate = '', branchName = '', labels = [], checklist = [] } = req.body;
    if (!title || !title.trim()) return res.status(400).json({ success: false, error: 'Task title is required.' });

    const task = {
      id: `task_${crypto.randomUUID().slice(0, 10)}`,
      title: title.trim(),
      description: description.trim(),
      columnKey: ['todo', 'inProgress', 'review', 'done'].includes(columnKey) ? columnKey : 'todo',
      priority: ['low', 'medium', 'high', 'urgent'].includes(priority) ? priority : 'medium',
      assigneeId,
      dueDate,
      branchName: branchName.trim(),
      prNumber: 0,
      labels,
      checklist,
      comments: [],
      createdAt: new Date().toISOString(),
    };

    const updated = await store.projects.updateById(project.id, { tasks: [...(project.tasks || []), task] });
    const io = req.app.get('io');
    await awardXP(io, req.user.id, 10, `Added task "${task.title}"`, project.squadId);
    emitProjectUpdated(req, updated);

    const [squad, users] = await Promise.all([store.squads.findById(project.squadId), store.users.find({})]);
    res.status(201).json({ success: true, data: formatProject(updated, squad, new Map(users.map(u => [u.id, u]))) });
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PUT /api/projects/:id/tasks/:taskId
router.put('/:id/tasks/:taskId', verifyToken, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.id);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const tasks = [...(project.tasks || [])];
    const idx = tasks.findIndex(t => t.id === req.params.taskId);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Task not found' });

    const prevCol = tasks[idx].columnKey;
    const { title, description, columnKey, priority, assigneeId, dueDate, branchName, prNumber, labels, checklist } = req.body;
    tasks[idx] = {
      ...tasks[idx],
      ...(title !== undefined ? { title } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(columnKey !== undefined ? { columnKey } : {}),
      ...(priority !== undefined ? { priority } : {}),
      ...(assigneeId !== undefined ? { assigneeId } : {}),
      ...(dueDate !== undefined ? { dueDate } : {}),
      ...(branchName !== undefined ? { branchName } : {}),
      ...(prNumber !== undefined ? { prNumber } : {}),
      ...(labels !== undefined ? { labels } : {}),
      ...(checklist !== undefined ? { checklist } : {}),
    };

    const updated = await store.projects.updateById(project.id, { tasks });
    const io = req.app.get('io');
    if (prevCol !== 'done' && tasks[idx].columnKey === 'done') {
      await awardXP(io, req.user.id, 20, `Completed task "${tasks[idx].title}"`, project.squadId);
      await logActivity({
        userId: req.user.id,
        squadId: project.squadId,
        type: 'task_done',
        icon: 'CheckCircle',
        message: `${req.user.name} completed task "${tasks[idx].title}"`,
      });
    }
    emitProjectUpdated(req, updated);

    const [squad, users] = await Promise.all([store.squads.findById(project.squadId), store.users.find({})]);
    res.status(200).json({ success: true, data: formatProject(updated, squad, new Map(users.map(u => [u.id, u]))) });
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PATCH /api/projects/:id/tasks/:taskId/move
router.patch('/:id/tasks/:taskId/move', verifyToken, async (req, res) => {
  try {
    const { toColumn } = req.body;
    if (!['todo', 'inProgress', 'review', 'done'].includes(toColumn)) {
      return res.status(400).json({ success: false, error: 'Invalid column.' });
    }

    const project = await store.projects.findById(req.params.id);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const tasks = [...(project.tasks || [])];
    const idx = tasks.findIndex(t => t.id === req.params.taskId);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Task not found' });

    const prevCol = tasks[idx].columnKey;
    tasks[idx] = { ...tasks[idx], columnKey: toColumn };

    const updated = await store.projects.updateById(project.id, { tasks });
    const io = req.app.get('io');
    let xpEarned = 0;

    if (prevCol !== 'done' && toColumn === 'done') {
      xpEarned = 20;
      await awardXP(io, req.user.id, 20, `Completed task "${tasks[idx].title}"`, project.squadId);
      await logActivity({
        userId: req.user.id,
        squadId: project.squadId,
        type: 'task_done',
        icon: 'CheckCircle',
        message: `${req.user.name} completed task "${tasks[idx].title}"`,
      });
    }
    emitProjectUpdated(req, updated);

    const [squad, users] = await Promise.all([store.squads.findById(project.squadId), store.users.find({})]);
    res.status(200).json({
      success: true,
      xpEarned,
      data: formatProject(updated, squad, new Map(users.map(u => [u.id, u]))),
    });
  } catch (error) {
    console.error('Move task error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/projects/:id/tasks/:taskId/comments
router.post('/:id/tasks/:taskId/comments', verifyToken, async (req, res) => {
  try {
    const { body } = req.body;
    if (!body || !body.trim()) return res.status(400).json({ success: false, error: 'Comment text is required.' });

    const project = await store.projects.findById(req.params.id);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const tasks = [...(project.tasks || [])];
    const idx = tasks.findIndex(t => t.id === req.params.taskId);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Task not found' });

    const comment = {
      id: `tc_${crypto.randomUUID().slice(0, 10)}`,
      authorId: req.user.id,
      body: body.trim(),
      createdAt: new Date().toISOString(),
    };
    tasks[idx] = { ...tasks[idx], comments: [...(tasks[idx].comments || []), comment] };

    const updated = await store.projects.updateById(project.id, { tasks });
    emitProjectUpdated(req, updated);
    const [squad, users] = await Promise.all([store.squads.findById(project.squadId), store.users.find({})]);
    res.status(201).json({ success: true, data: formatProject(updated, squad, new Map(users.map(u => [u.id, u]))) });
  } catch (error) {
    console.error('Task comment error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// DELETE /api/projects/:id/tasks/:taskId
router.delete('/:id/tasks/:taskId', verifyToken, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.id);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });
    const tasks = (project.tasks || []).filter(t => t.id !== req.params.taskId);
    const updated = await store.projects.updateById(project.id, { tasks });
    emitProjectUpdated(req, updated);
    const [squad, users] = await Promise.all([store.squads.findById(project.squadId), store.users.find({})]);
    res.status(200).json({ success: true, data: formatProject(updated, squad, new Map(users.map(u => [u.id, u]))) });
  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PUT /api/projects/:id — update project name, description, deadline, or status
router.put('/:id', verifyToken, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.id);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const squad = await store.squads.findById(project.squadId);
    const isSquadMember = (squad?.members || []).some(m => m.userId === req.user.id);
    if (!isSquadMember && project.createdBy !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only squad members can edit project settings.' });
    }

    const { name, description, deadline, status } = req.body;
    const patch = {};
    if (name !== undefined && String(name).trim()) patch.name = String(name).trim();
    if (description !== undefined) patch.description = String(description).trim();
    if (deadline !== undefined) patch.deadline = String(deadline || '');
    if (status !== undefined && ['active', 'completed', 'archived'].includes(status)) patch.status = status;

    const updated = await store.projects.updateById(project.id, patch);
    emitProjectUpdated(req, updated);
    const users = await store.users.find({});
    res.status(200).json({ success: true, data: formatProject(updated, squad, new Map(users.map(u => [u.id, u]))) });
  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// DELETE /api/projects/:id — delete project and its built-in repository
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.id);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const squad = await store.squads.findById(project.squadId);
    const isLead = (squad?.members || []).some(m => m.userId === req.user.id && (m.role === 'admin' || m.role === 'co-admin'));
    if (!isLead && project.createdBy !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only the project creator or squad lead can delete this project.' });
    }

    await store.repos.deleteMany({ projectId: project.id });
    const bareDir = getBareRepoPath(project.id);
    if (fs.existsSync(bareDir)) {
      fs.rmSync(bareDir, { recursive: true, force: true });
    }
    await store.projects.deleteById(project.id);
    res.status(200).json({ success: true, message: 'Project deleted.' });
  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

module.exports = router;
