const express = require('express');
const crypto = require('crypto');
const router = express.Router({ mergeParams: true });
const store = require('../db/store');
const { verifyToken, optionalAuth } = require('../middleware/auth');
const { awardXP, logActivity, createNotification, formatRelativeTime } = require('../utils/gamification');
const {
  ensureRepoForProject,
  getBranchFiles,
  commitToRepo,
  createBranchOnRepo,
  computeBranchDiff,
  mergeBranchIntoTarget,
  createZipBuffer,
  hasGitBinary,
} = require('../utils/gitEngine');

function parseGitHubRepo(rawUrl) {
  const m = String(rawUrl || '').match(/github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
  if (!m) return null;
  return { owner: m[1], name: m[2].replace(/\.git$/i, '') };
}

function serializeRepoSummary(repo, req) {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = req.get('host');
  const gitBase = `${proto}://${host}/git/${repo.projectId}.git`;

  return {
    id: repo.id,
    projectId: repo.projectId,
    squadId: repo.squadId,
    slug: repo.slug,
    defaultBranch: repo.defaultBranch || 'main',
    githubUrl: repo.githubUrl || '',
    gitCloneUrl: gitBase,
    gitHttpSupported: hasGitBinary(),
    branches: repo.branches || [],
    commits: (repo.commits || []).slice(0, 60).map(c => ({
      ...c,
      shortHash: String(c.hash || '').slice(0, 7),
      relativeTime: formatRelativeTime(c.createdAt),
    })),
    pullRequests: (repo.pullRequests || []).map(pr => ({
      ...pr,
      relativeTime: formatRelativeTime(pr.updatedAt || pr.createdAt),
    })),
    updatedAt: repo.updatedAt,
  };
}

function emitRepoUpdated(req, repo) {
  const io = req.app.get('io');
  if (io) {
    io.to(`project:${repo.projectId}`).emit('repo:updated', { projectId: repo.projectId, repoId: repo.id });
    io.to(repo.squadId).emit('project:updated', { projectId: repo.projectId });
  }
}

// GET /api/projects/:projectId/repo
router.get('/', optionalAuth, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.projectId);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const repo = await ensureRepoForProject(project, req.user);
    const branch = req.query.branch || repo.defaultBranch || 'main';
    const files = getBranchFiles(repo, branch);

    res.status(200).json({
      success: true,
      data: {
        ...serializeRepoSummary(repo, req),
        activeBranch: branch,
        files,
      },
    });
  } catch (error) {
    console.error('Get project repo error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PUT /api/projects/:projectId/repo/settings (link GitHub URL or update default branch)
router.put('/settings', verifyToken, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.projectId);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const repo = await ensureRepoForProject(project, req.user);
    const { githubUrl, defaultBranch } = req.body;
    const patch = { updatedAt: new Date().toISOString() };

    if (githubUrl !== undefined) {
      patch.githubUrl = String(githubUrl || '').trim();
      await store.projects.updateById(project.id, { githubRepoUrl: patch.githubUrl });
    }
    if (defaultBranch && (repo.branches || []).some(b => b.name === defaultBranch)) {
      patch.defaultBranch = defaultBranch;
    }

    const updated = await store.repos.updateById(repo.id, patch);
    emitRepoUpdated(req, updated);

    res.status(200).json({
      success: true,
      data: {
        ...serializeRepoSummary(updated, req),
        files: getBranchFiles(updated, updated.defaultBranch),
      },
    });
  } catch (error) {
    console.error('Update repo settings error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/projects/:projectId/repo/github-sync — fetch live metadata/README/commits from public GitHub repo
router.post('/github-sync', verifyToken, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.projectId);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const repo = await ensureRepoForProject(project, req.user);
    const targetUrl = String(req.body.githubUrl || repo.githubUrl || '').trim();
    const gh = parseGitHubRepo(targetUrl);
    if (!gh) {
      return res.status(400).json({ success: false, error: 'Provide a valid GitHub repository URL (e.g. https://github.com/owner/repo).' });
    }

    const headers = { 'User-Agent': 'SquadUp-App', Accept: 'application/vnd.github+json' };
    const [metaRes, commitsRes, readmeRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${gh.owner}/${gh.name}`, { headers }),
      fetch(`https://api.github.com/repos/${gh.owner}/${gh.name}/commits?per_page=5`, { headers }),
      fetch(`https://api.github.com/repos/${gh.owner}/${gh.name}/readme`, { headers }),
    ]);

    if (!metaRes.ok) {
      return res.status(400).json({ success: false, error: `GitHub repo "${gh.owner}/${gh.name}" is private or unreachable (HTTP ${metaRes.status}).` });
    }

    const meta = await metaRes.json();
    const ghCommits = commitsRes.ok ? await commitsRes.json() : [];
    const readmeJson = readmeRes.ok ? await readmeRes.json() : null;

    const filesToUpsert = [];
    if (readmeJson?.content) {
      const decoded = Buffer.from(readmeJson.content, 'base64').toString('utf8');
      filesToUpsert.push({ path: 'README.md', content: decoded });
    }

    let nextRepo = await store.repos.updateById(repo.id, {
      githubUrl: meta.html_url || targetUrl,
      updatedAt: new Date().toISOString(),
    });
    await store.projects.updateById(project.id, { githubRepoUrl: meta.html_url || targetUrl });

    if (filesToUpsert.length > 0) {
      const commitRes = await commitToRepo({
        repo: nextRepo,
        branch: nextRepo.defaultBranch || 'main',
        message: `chore: sync README from GitHub (${gh.owner}/${gh.name})`,
        filesToUpsert,
        authorId: req.user.id,
        authorName: req.user.name,
        source: 'github-sync',
      });
      nextRepo = commitRes.repo;
    }

    emitRepoUpdated(req, nextRepo);
    res.status(200).json({
      success: true,
      data: {
        repo: {
          ...serializeRepoSummary(nextRepo, req),
          files: getBranchFiles(nextRepo, nextRepo.defaultBranch),
        },
        github: {
          fullName: meta.full_name,
          stars: meta.stargazers_count,
          forks: meta.forks_count,
          language: meta.language,
          defaultBranch: meta.default_branch,
          recentCommits: Array.isArray(ghCommits) ? ghCommits.map(c => ({
            sha: String(c.sha || '').slice(0, 7),
            message: c.commit?.message?.split('\n')[0] || '',
            author: c.commit?.author?.name || 'Contributor',
            date: c.commit?.author?.date || '',
          })) : [],
        },
      },
    });
  } catch (error) {
    console.error('GitHub sync error:', error);
    res.status(500).json({ success: false, error: 'Could not reach GitHub API.' });
  }
});

// POST /api/projects/:projectId/repo/branches
router.post('/branches', verifyToken, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.projectId);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const repo = await ensureRepoForProject(project, req.user);
    const { name, fromBranch = repo.defaultBranch || 'main', taskId = '' } = req.body;
    const updated = await createBranchOnRepo({
      repo,
      branchName: name,
      fromBranch,
      authorId: req.user.id,
    });

    if (taskId) {
      const tasks = (project.tasks || []).map(t => (t.id === taskId ? { ...t, branchName: name.trim() } : t));
      await store.projects.updateById(project.id, { tasks });
    }

    emitRepoUpdated(req, updated);
    res.status(201).json({
      success: true,
      data: {
        ...serializeRepoSummary(updated, req),
        activeBranch: name.trim(),
        files: getBranchFiles(updated, name.trim()),
      },
    });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message || 'Could not create branch.' });
  }
});

// POST /api/projects/:projectId/repo/commit — commit & push files from web code editor
router.post('/commit', verifyToken, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.projectId);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const repo = await ensureRepoForProject(project, req.user);
    const { branch = repo.defaultBranch || 'main', message, files = [], deletePaths = [] } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, error: 'Commit message is required.' });
    }
    if ((!Array.isArray(files) || files.length === 0) && (!Array.isArray(deletePaths) || deletePaths.length === 0)) {
      return res.status(400).json({ success: false, error: 'Provide at least one file change to push.' });
    }

    const { repo: updated, commit } = await commitToRepo({
      repo,
      branch,
      message: message.trim(),
      filesToUpsert: files,
      filesToDelete: deletePaths,
      authorId: req.user.id,
      authorName: req.user.name,
      source: 'web',
    });

    const io = req.app.get('io');
    const xpResult = await awardXP(io, req.user.id, 15, `Pushed commit to ${project.name} (${branch})`, project.squadId);
    await logActivity({
      userId: req.user.id,
      squadId: project.squadId,
      type: 'commit',
      icon: 'Code2',
      message: `${req.user.name} pushed "${commit.message}" to ${project.name}:${branch}`,
    });
    emitRepoUpdated(req, updated);

    res.status(201).json({
      success: true,
      commit,
      xpEarned: 15,
      xpResult,
      data: {
        ...serializeRepoSummary(updated, req),
        activeBranch: branch,
        files: getBranchFiles(updated, branch),
      },
    });
  } catch (error) {
    console.error('Commit error:', error);
    res.status(500).json({ success: false, error: 'Failed to commit changes.' });
  }
});

// GET /api/projects/:projectId/repo/diff?source=...&target=...
router.get('/diff', optionalAuth, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.projectId);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const repo = await ensureRepoForProject(project, req.user);
    const source = req.query.source || repo.defaultBranch || 'main';
    const target = req.query.target || repo.defaultBranch || 'main';

    const diff = computeBranchDiff(repo, source, target);
    res.status(200).json({ success: true, data: diff });
  } catch (error) {
    console.error('Diff error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/projects/:projectId/repo/pull-requests
router.post('/pull-requests', verifyToken, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.projectId);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const repo = await ensureRepoForProject(project, req.user);
    const { title, description = '', sourceBranch, targetBranch = repo.defaultBranch || 'main', linkedTaskIds = [] } = req.body;

    if (!title || !title.trim() || !sourceBranch) {
      return res.status(400).json({ success: false, error: 'Pull request title and source branch are required.' });
    }
    if (sourceBranch === targetBranch) {
      return res.status(400).json({ success: false, error: 'Source and target branches must differ.' });
    }

    const prs = [...(repo.pullRequests || [])];
    const nextNumber = prs.length > 0 ? Math.max(...prs.map(p => p.number || 0)) + 1 : 1;
    const now = new Date().toISOString();

    const pr = {
      id: `pr_${crypto.randomUUID().slice(0, 10)}`,
      number: nextNumber,
      title: title.trim(),
      description: description.trim(),
      sourceBranch,
      targetBranch,
      linkedTaskIds: Array.isArray(linkedTaskIds) ? linkedTaskIds : [],
      authorId: req.user.id,
      authorName: req.user.name,
      status: 'open',
      mergedBy: '',
      mergedAt: '',
      approvals: [],
      comments: [],
      createdAt: now,
      updatedAt: now,
    };

    const updated = await store.repos.updateById(repo.id, {
      pullRequests: [pr, ...prs],
      updatedAt: now,
    });

    if (pr.linkedTaskIds.length > 0) {
      const tasks = (project.tasks || []).map(t =>
        pr.linkedTaskIds.includes(t.id) ? { ...t, prNumber: pr.number, columnKey: t.columnKey === 'todo' ? 'review' : t.columnKey } : t
      );
      await store.projects.updateById(project.id, { tasks });
    }

    const squad = await store.squads.findById(project.squadId);
    const io = req.app.get('io');
    for (const m of squad?.members || []) {
      if (m.userId !== req.user.id) {
        await createNotification(io, m.userId, {
          type: 'squad',
          title: `PR #${pr.number}: ${pr.title}`,
          description: `${req.user.name} opened a pull request in ${project.name} (${sourceBranch} → ${targetBranch}).`,
          link: `/projects/${project.id}`,
        });
      }
    }

    await awardXP(io, req.user.id, 15, `Opened PR #${pr.number} in ${project.name}`, project.squadId);
    emitRepoUpdated(req, updated);

    res.status(201).json({ success: true, pr, data: serializeRepoSummary(updated, req) });
  } catch (error) {
    console.error('Create PR error:', error);
    res.status(500).json({ success: false, error: 'Failed to create pull request.' });
  }
});

// POST /api/projects/:projectId/repo/pull-requests/:prId/comments
router.post('/pull-requests/:prId/comments', verifyToken, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.projectId);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const repo = await ensureRepoForProject(project, req.user);
    const { body, filePath = '' } = req.body;
    if (!body || !body.trim()) return res.status(400).json({ success: false, error: 'Review comment cannot be empty.' });

    const now = new Date().toISOString();
    const prs = (repo.pullRequests || []).map(pr => {
      if (pr.id !== req.params.prId) return pr;
      return {
        ...pr,
        comments: [
          ...(pr.comments || []),
          {
            id: `prc_${crypto.randomUUID().slice(0, 10)}`,
            authorId: req.user.id,
            authorName: req.user.name,
            body: body.trim(),
            filePath,
            createdAt: now,
          },
        ],
        updatedAt: now,
      };
    });

    const updated = await store.repos.updateById(repo.id, { pullRequests: prs, updatedAt: now });
    emitRepoUpdated(req, updated);
    res.status(201).json({ success: true, data: serializeRepoSummary(updated, req) });
  } catch (error) {
    console.error('PR comment error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// PATCH /api/projects/:projectId/repo/pull-requests/:prId/approve
router.patch('/pull-requests/:prId/approve', verifyToken, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.projectId);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const repo = await ensureRepoForProject(project, req.user);
    const now = new Date().toISOString();
    const prs = (repo.pullRequests || []).map(pr => {
      if (pr.id !== req.params.prId) return pr;
      const approvals = new Set(pr.approvals || []);
      if (approvals.has(req.user.id)) approvals.delete(req.user.id);
      else approvals.add(req.user.id);
      return { ...pr, approvals: Array.from(approvals), updatedAt: now };
    });

    const updated = await store.repos.updateById(repo.id, { pullRequests: prs, updatedAt: now });
    emitRepoUpdated(req, updated);
    res.status(200).json({ success: true, data: serializeRepoSummary(updated, req) });
  } catch (error) {
    console.error('PR approve error:', error);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// POST /api/projects/:projectId/repo/pull-requests/:prId/merge
router.post('/pull-requests/:prId/merge', verifyToken, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.projectId);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const repo = await ensureRepoForProject(project, req.user);
    const pr = (repo.pullRequests || []).find(p => p.id === req.params.prId);
    if (!pr) return res.status(404).json({ success: false, error: 'Pull request not found' });
    if (pr.status === 'merged') return res.status(400).json({ success: false, error: 'Pull request is already merged.' });

    const { repo: mergedRepo } = await mergeBranchIntoTarget({
      repo,
      sourceBranch: pr.sourceBranch,
      targetBranch: pr.targetBranch,
      message: `Merge PR #${pr.number}: ${pr.title}`,
      authorId: req.user.id,
      authorName: req.user.name,
    });

    const now = new Date().toISOString();
    const updatedPRs = (mergedRepo.pullRequests || []).map(p =>
      p.id === pr.id ? { ...p, status: 'merged', mergedBy: req.user.name, mergedAt: now, updatedAt: now } : p
    );

    const finalRepo = await store.repos.updateById(mergedRepo.id, { pullRequests: updatedPRs, updatedAt: now });

    // Move linked Kanban tasks to Done
    if (pr.linkedTaskIds?.length > 0) {
      const nextTasks = (project.tasks || []).map(t =>
        pr.linkedTaskIds.includes(t.id) ? { ...t, columnKey: 'done', prNumber: pr.number } : t
      );
      await store.projects.updateById(project.id, { tasks: nextTasks });
    }

    const io = req.app.get('io');
    const xpResult = await awardXP(io, req.user.id, 25, `Merged PR #${pr.number} in ${project.name}`, project.squadId);
    await logActivity({
      userId: req.user.id,
      squadId: project.squadId,
      type: 'merge',
      icon: 'CheckCircle',
      message: `${req.user.name} merged PR #${pr.number} (${pr.sourceBranch} → ${pr.targetBranch}) in ${project.name}`,
    });
    emitRepoUpdated(req, finalRepo);

    res.status(200).json({
      success: true,
      xpEarned: 25,
      xpResult,
      data: {
        ...serializeRepoSummary(finalRepo, req),
        activeBranch: pr.targetBranch,
        files: getBranchFiles(finalRepo, pr.targetBranch),
      },
    });
  } catch (error) {
    console.error('Merge PR error:', error);
    res.status(500).json({ success: false, error: 'Failed to merge pull request.' });
  }
});

// GET /api/projects/:projectId/repo/download?branch=main
router.get('/download', optionalAuth, async (req, res) => {
  try {
    const project = await store.projects.findById(req.params.projectId);
    if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

    const repo = await ensureRepoForProject(project, req.user);
    const branch = req.query.branch || repo.defaultBranch || 'main';
    const files = getBranchFiles(repo, branch);
    const zipBuffer = createZipBuffer(files);

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${repo.slug}-${branch}.zip"`);
    res.send(zipBuffer);
  } catch (error) {
    console.error('Download zip error:', error);
    res.status(500).json({ success: false, error: 'Could not bundle repository.' });
  }
});

module.exports = router;
