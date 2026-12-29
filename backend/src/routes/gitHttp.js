const express = require('express');
const zlib = require('zlib');
const { spawn } = require('child_process');
const router = express.Router();
const store = require('../db/store');
const { verifyPassword } = require('../db/seed');
const { resolveUserFromToken } = require('../middleware/auth');
const { awardXP, logActivity } = require('../utils/gamification');
const {
  hasGitBinary,
  ensureRepoForProject,
  ensureBareRepoSynced,
  syncBareRepoToStore,
} = require('../utils/gitEngine');

function pktLine(str) {
  const len = (Buffer.byteLength(str) + 4).toString(16).padStart(4, '0');
  return Buffer.from(len + str, 'utf8');
}

async function resolveGitUser(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    const res = await resolveUserFromToken(auth.slice(7));
    return res?.user || res || null;
  }
  if (auth.startsWith('Basic ')) {
    const decoded = Buffer.from(auth.slice(6), 'base64').toString('utf8');
    const sep = decoded.indexOf(':');
    if (sep >= 0) {
      const userOrEmail = decoded.slice(0, sep).trim().toLowerCase();
      const secret = decoded.slice(sep + 1);
      if (userOrEmail === 'token' || userOrEmail === 'x-token') {
        const res = await resolveUserFromToken(secret);
        return res?.user || res || null;
      }
      const user = await store.users.findOne({ email: userOrEmail });
      if (user && verifyPassword(secret, user.passwordHash)) {
        return user;
      }
    }
  }
  return null;
}

async function resolveProjectAndRepo(rawRepoKey) {
  const cleanKey = String(rawRepoKey || '').replace(/\.git$/i, '');
  let project = await store.projects.findById(cleanKey);
  if (!project) {
    const existingRepo = await store.repos.findOne({ slug: cleanKey });
    if (existingRepo) {
      project = await store.projects.findById(existingRepo.projectId);
    }
  }
  if (!project) return { project: null, repo: null, bareDir: null };

  const repo = await ensureRepoForProject(project);
  const bareDir = await ensureBareRepoSynced(repo);
  return { project, repo, bareDir };
}

// GET /git/:repoKey/info/refs?service=git-upload-pack|git-receive-pack
router.get('/:repoKey/info/refs', async (req, res) => {
  try {
    if (!hasGitBinary()) {
      return res.status(501).send('Git CLI binary is not available on this host.');
    }

    const service = req.query.service;
    if (service !== 'git-upload-pack' && service !== 'git-receive-pack') {
      return res.status(403).send('Unsupported git service.');
    }

    const { project, bareDir } = await resolveProjectAndRepo(req.params.repoKey);
    if (!project || !bareDir) {
      return res.status(404).send('Repository not found.');
    }

    const cmd = service.replace(/^git-/, '');
    const gitProc = spawn('git', [cmd, '--stateless-rpc', '--advertise-refs', bareDir]);
    const chunks = [];
    gitProc.stdout.on('data', d => chunks.push(d));

    gitProc.on('close', (code) => {
      if (code !== 0) {
        return res.status(500).send('Failed to advertise git refs.');
      }
      res.setHeader('Content-Type', `application/x-${service}-advertisement`);
      res.setHeader('Cache-Control', 'no-cache');
      const header = pktLine(`# service=${service}\n`);
      const flush = Buffer.from('0000', 'utf8');
      res.send(Buffer.concat([header, flush, ...chunks]));
    });
  } catch (err) {
    console.error('Git info/refs error:', err);
    res.status(500).send('Git server error.');
  }
});

function readRequestBuffer(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => {
      let buf = Buffer.concat(chunks);
      if (String(req.headers['content-encoding'] || '').toLowerCase() === 'gzip' && buf.length > 0) {
        try {
          buf = zlib.gunzipSync(buf);
        } catch (e) {
          return reject(e);
        }
      }
      resolve(buf);
    });
    req.on('error', reject);
  });
}

// POST /git/:repoKey/:service (git-upload-pack | git-receive-pack)
router.post('/:repoKey/:service', async (req, res) => {
  try {
    // Capture request stream synchronously before any awaits so small git pack bodies never miss 'end'
    const rawBody = await readRequestBuffer(req);

    if (!hasGitBinary()) {
      return res.status(501).send('Git CLI binary is not available on this host.');
    }

    const service = req.params.service;
    if (service !== 'git-upload-pack' && service !== 'git-receive-pack') {
      return res.status(403).send('Unsupported git RPC service.');
    }

    const { project, bareDir } = await resolveProjectAndRepo(req.params.repoKey);
    if (!project || !bareDir) {
      return res.status(404).send('Repository not found.');
    }

    const pusherUser = await resolveGitUser(req);
    const cmd = service.replace(/^git-/, '');
    const gitProc = spawn('git', [cmd, '--stateless-rpc', bareDir]);

    res.setHeader('Content-Type', `application/x-${service}-result`);
    res.setHeader('Cache-Control', 'no-cache');

    gitProc.stdin.end(rawBody);
    gitProc.stdout.pipe(res, { end: false });

    gitProc.on('close', async (code) => {
      if (code === 0 && service === 'git-receive-pack') {
        try {
          const syncRes = await syncBareRepoToStore(project.id, pusherUser);
          if (syncRes && syncRes.newCommitsCount > 0) {
            const io = req.app.get('io');
            const actorId = pusherUser?.id || project.createdBy;
            const latest = syncRes.newCommits[0];
            if (actorId) {
              await awardXP(io, actorId, 15, `Git push to ${project.name}`, project.squadId);
            }
            await logActivity({
              userId: actorId || 'git',
              squadId: project.squadId,
              type: 'git_push',
              icon: 'Code2',
              message: `${latest?.authorName || 'Teammate'} pushed ${syncRes.newCommitsCount} commit(s) via git CLI to ${project.name}`,
            });
            if (io) {
              io.to(`project:${project.id}`).emit('repo:updated', { projectId: project.id, repoId: syncRes.repo.id });
              io.to(project.squadId).emit('project:updated', { projectId: project.id });
            }
          }
        } catch (syncErr) {
          console.error('Sync after git push error:', syncErr);
        }
      }
      res.end();
    });
  } catch (err) {
    console.error('Git RPC error:', err);
    if (!res.headersSent) res.status(500).send('Git RPC error.');
    else res.end();
  }
});

module.exports = router;
