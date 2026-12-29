const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const store = require('../db/store');

const REPOS_DIR = path.join(__dirname, '../../data/repos');
if (!fs.existsSync(REPOS_DIR)) fs.mkdirSync(REPOS_DIR, { recursive: true });

let gitAvailableCache = null;
function hasGitBinary() {
  if (gitAvailableCache !== null) return gitAvailableCache;
  try {
    execFileSync('git', ['--version'], { stdio: 'ignore' });
    gitAvailableCache = true;
  } catch {
    gitAvailableCache = false;
  }
  return gitAvailableCache;
}

function slugify(str) {
  return String(str || 'project')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'project';
}

function sanitizeFilePath(rawPath) {
  const cleaned = String(rawPath || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/\.\.\//g, '')
    .trim();
  if (!cleaned || cleaned.includes('..') || cleaned.startsWith('.git/')) return null;
  return cleaned;
}

function isValidBranchName(name) {
  return /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,60}$/.test(name || '') && !name.includes('..') && !name.endsWith('/');
}

function makeHash(seed = '') {
  return crypto.createHash('sha1').update(`${seed}:${Date.now()}:${Math.random()}`).digest('hex');
}

function getTemplateFiles(project, template = 'fullstack') {
  const name = project.name || 'SquadUp Project';
  const desc = project.description || 'Collaborative engineering project hosted on SquadUp.';
  const slug = slugify(name);

  if (template === 'ai-python') {
    return [
      {
        path: 'README.md',
        content: `# ${name}\n\n${desc}\n\n## Setup\n\n\`\`\`bash\npip install -r requirements.txt\npython app.py\n\`\`\`\n`,
      },
      { path: '.gitignore', content: '__pycache__/\n*.pyc\n.env\n.venv/\n' },
      { path: 'requirements.txt', content: 'fastapi==0.115.0\nuvicorn==0.30.0\npydantic==2.9.0\n' },
      {
        path: 'app.py',
        content: `from fastapi import FastAPI\n\napp = FastAPI(title="${name}")\n\n@app.get("/")\ndef health():\n    return {"project": "${name}", "status": "running"}\n`,
      },
    ];
  }

  if (template === 'hackathon') {
    return [
      {
        path: 'README.md',
        content: `# ${name}\n\n${desc}\n\n## Hackathon Checklist\n- [ ] Problem statement & architecture\n- [ ] Working core MVP\n- [ ] Demo video & pitch deck\n`,
      },
      { path: '.gitignore', content: 'node_modules/\ndist/\n.env\n' },
      {
        path: 'PITCH.md',
        content: `# Pitch — ${name}\n\n## Problem\nDescribe the user pain point.\n\n## Solution\nSummarize your technical approach.\n\n## Demo Flow\n1. Step one\n2. Step two\n`,
      },
      {
        path: 'src/index.js',
        content: `export function start() {\n  console.log("${name} hackathon MVP running");\n}\n\nstart();\n`,
      },
    ];
  }

  if (template === 'blank') {
    return [
      { path: 'README.md', content: `# ${name}\n\n${desc}\n` },
      { path: '.gitignore', content: 'node_modules/\n.env\ndist/\n' },
    ];
  }

  // Default fullstack template
  return [
    {
      path: 'README.md',
      content: `# ${name}\n\n${desc}\n\n## Getting Started\n\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n`,
    },
    { path: '.gitignore', content: 'node_modules/\ndist/\n.env\n*.log\n' },
    {
      path: 'package.json',
      content: JSON.stringify({
        name: slug,
        version: '0.1.0',
        private: true,
        scripts: { dev: 'node src/index.js', test: 'node --test' },
      }, null, 2) + '\n',
    },
    {
      path: 'src/index.js',
      content: `function main() {\n  console.log('${name} initialized');\n}\n\nmain();\n`,
    },
  ];
}

function getBranchFiles(repo, branchName) {
  const entry = (repo.branchTrees || []).find(bt => bt.branch === branchName);
  return entry ? [...entry.files] : [];
}

function setBranchFiles(repo, branchName, files) {
  const normalized = [...files].sort((a, b) => a.path.localeCompare(b.path));
  const trees = [...(repo.branchTrees || [])];
  const idx = trees.findIndex(bt => bt.branch === branchName);
  if (idx >= 0) trees[idx] = { branch: branchName, files: normalized };
  else trees.push({ branch: branchName, files: normalized });
  return trees;
}

function getBareRepoPath(projectId) {
  const safe = String(projectId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(REPOS_DIR, `${safe}.git`);
}

function gitExec(args, opts = {}) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], ...opts });
}

function initEmptyBareRepo(bareDir, defaultBranch = 'main') {
  if (!hasGitBinary()) return false;
  fs.mkdirSync(bareDir, { recursive: true });
  if (!fs.existsSync(path.join(bareDir, 'HEAD'))) {
    gitExec(['init', '--bare', bareDir]);
    try {
      gitExec(['--git-dir', bareDir, 'symbolic-ref', 'HEAD', `refs/heads/${defaultBranch}`]);
    } catch {
      // fallback
    }
    gitExec(['--git-dir', bareDir, 'config', 'core.autocrlf', 'false']);
    gitExec(['--git-dir', bareDir, 'config', 'http.receivepack', 'true']);
    gitExec(['--git-dir', bareDir, 'config', 'receive.denyCurrentBranch', 'ignore']);
  }
  return true;
}

function writeSnapshotToBareBranch(bareDir, branch, files, message, authorName = 'SquadUp Builder', parentCommitHash = null) {
  if (!hasGitBinary()) return null;
  initEmptyBareRepo(bareDir, branch);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'squadup-git-'));
  const tmpIndex = path.join(os.tmpdir(), `squadup-idx-${crypto.randomUUID().slice(0, 8)}`);
  try {
    for (const file of files) {
      const clean = sanitizeFilePath(file.path);
      if (!clean) continue;
      const fullPath = path.join(tmpDir, clean);
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, file.content ?? '', 'utf8');
    }

    const env = {
      ...process.env,
      GIT_INDEX_FILE: tmpIndex,
      GIT_AUTHOR_NAME: authorName || 'SquadUp Builder',
      GIT_AUTHOR_EMAIL: 'builder@squadup.local',
      GIT_COMMITTER_NAME: authorName || 'SquadUp Builder',
      GIT_COMMITTER_EMAIL: 'builder@squadup.local',
    };

    gitExec(['--git-dir', bareDir, '--work-tree', tmpDir, 'add', '-A'], { env, stdio: ['ignore', 'pipe', 'ignore'] });
    const treeHash = gitExec(['--git-dir', bareDir, 'write-tree'], { env }).trim();

    let resolvedParent = parentCommitHash;
    if (!resolvedParent) {
      try {
        resolvedParent = gitExec(['--git-dir', bareDir, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}`], { env, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      } catch {
        resolvedParent = null;
      }
    }

    const commitArgs = ['--git-dir', bareDir, 'commit-tree', treeHash, '-m', message || 'Update repository'];
    if (resolvedParent) {
      commitArgs.push('-p', resolvedParent);
    }
    const commitHash = gitExec(commitArgs, { env }).trim();
    gitExec(['--git-dir', bareDir, 'update-ref', `refs/heads/${branch}`, commitHash], { env });
    return commitHash;
  } catch (err) {
    console.warn('writeSnapshotToBareBranch warning:', err.message);
    return null;
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(tmpIndex, { force: true }); } catch {}
  }
}

async function ensureBareRepoSynced(repo) {
  if (!hasGitBinary() || !repo) return null;
  const bareDir = getBareRepoPath(repo.projectId);
  initEmptyBareRepo(bareDir, repo.defaultBranch || 'main');

  for (const br of repo.branches || []) {
    let refExists = false;
    try {
      gitExec(['--git-dir', bareDir, 'rev-parse', '--verify', '--quiet', `refs/heads/${br.name}`], { stdio: ['ignore', 'pipe', 'ignore'] });
      refExists = true;
    } catch {
      refExists = false;
    }
    if (!refExists) {
      const files = getBranchFiles(repo, br.name);
      writeSnapshotToBareBranch(bareDir, br.name, files, `Sync branch ${br.name} from SquadUp`, 'SquadUp Sync');
    }
  }
  return bareDir;
}

async function ensureRepoForProject(project, creatorUser = null, template = null) {
  let repo = await store.repos.findOne({ projectId: project.id });
  if (repo) return repo;

  const tpl = template || project.template || 'fullstack';
  const files = getTemplateFiles(project, tpl);
  const now = new Date().toISOString();
  const initialHash = makeHash(`${project.id}:init`);
  const commitId = `c_${crypto.randomUUID().slice(0, 10)}`;

  let realHash = initialHash;
  if (hasGitBinary()) {
    const bareDir = getBareRepoPath(project.id);
    const gitHash = writeSnapshotToBareBranch(
      bareDir,
      'main',
      files,
      `chore: initialize ${project.name} (${tpl})`,
      creatorUser?.name || 'SquadUp'
    );
    if (gitHash) realHash = gitHash;
  }

  repo = await store.repos.insert({
    projectId: project.id,
    squadId: project.squadId,
    slug: slugify(project.name),
    defaultBranch: 'main',
    githubUrl: project.githubRepoUrl || '',
    branches: [{
      name: 'main',
      headCommitId: commitId,
      createdBy: creatorUser?.id || project.createdBy || '',
      updatedAt: now,
    }],
    branchTrees: [{ branch: 'main', files }],
    commits: [{
      id: commitId,
      hash: realHash,
      branch: 'main',
      parentId: '',
      message: `chore: initialize ${project.name} (${tpl})`,
      authorId: creatorUser?.id || project.createdBy || '',
      authorName: creatorUser?.name || 'SquadUp',
      changes: files.map(f => ({ path: f.path, status: 'added', prevContent: '', nextContent: f.content })),
      source: 'template',
      createdAt: now,
    }],
    pullRequests: [],
    createdAt: now,
    updatedAt: now,
  });

  if (!project.repoId) {
    await store.projects.updateById(project.id, { repoId: repo.id });
  }
  return repo;
}

async function commitToRepo({
  repo,
  branch = 'main',
  message,
  filesToUpsert = [],
  filesToDelete = [],
  authorId = '',
  authorName = 'Builder',
  source = 'web',
}) {
  const existingFiles = getBranchFiles(repo, branch);
  const fileMap = new Map(existingFiles.map(f => [f.path, f.content]));
  const changes = [];

  for (const item of filesToUpsert) {
    const clean = sanitizeFilePath(item.path);
    if (!clean) continue;
    const prev = fileMap.has(clean) ? fileMap.get(clean) : null;
    const next = String(item.content ?? '');
    if (prev === null) {
      changes.push({ path: clean, status: 'added', prevContent: '', nextContent: next });
    } else if (prev !== next) {
      changes.push({ path: clean, status: 'modified', prevContent: prev, nextContent: next });
    }
    fileMap.set(clean, next);
  }

  for (const rawDel of filesToDelete) {
    const clean = sanitizeFilePath(rawDel);
    if (!clean || !fileMap.has(clean)) continue;
    changes.push({ path: clean, status: 'deleted', prevContent: fileMap.get(clean), nextContent: '' });
    fileMap.delete(clean);
  }

  const nextFiles = Array.from(fileMap.entries())
    .map(([filePath, content]) => ({ path: filePath, content }))
    .sort((a, b) => a.path.localeCompare(b.path));

  const now = new Date().toISOString();
  const branches = [...(repo.branches || [])];
  const brIdx = branches.findIndex(b => b.name === branch);
  const parentId = brIdx >= 0 ? branches[brIdx].headCommitId : '';
  const commitId = `c_${crypto.randomUUID().slice(0, 10)}`;

  let hash = makeHash(`${repo.id}:${branch}:${message}`);
  if (hasGitBinary()) {
    const bareDir = getBareRepoPath(repo.projectId);
    const parentCommit = (repo.commits || []).find(c => c.id === parentId);
    const gitHash = writeSnapshotToBareBranch(bareDir, branch, nextFiles, message, authorName, parentCommit?.hash || null);
    if (gitHash) hash = gitHash;
  }

  const newCommit = {
    id: commitId,
    hash,
    branch,
    parentId,
    message: message.trim(),
    authorId,
    authorName,
    changes,
    source,
    createdAt: now,
  };

  if (brIdx >= 0) {
    branches[brIdx] = { ...branches[brIdx], headCommitId: commitId, updatedAt: now };
  } else {
    branches.push({ name: branch, headCommitId: commitId, createdBy: authorId, updatedAt: now });
  }

  const branchTrees = setBranchFiles(repo, branch, nextFiles);
  const commits = [newCommit, ...(repo.commits || [])].slice(0, 200);

  const updated = await store.repos.updateById(repo.id, {
    branches,
    branchTrees,
    commits,
    updatedAt: now,
  });

  return { repo: updated, commit: newCommit, changes };
}

async function createBranchOnRepo({ repo, branchName, fromBranch = 'main', authorId = '' }) {
  const cleanName = String(branchName || '').trim();
  if (!isValidBranchName(cleanName)) {
    throw new Error('Invalid branch name. Use letters, numbers, -, _, ., or /.');
  }
  if ((repo.branches || []).some(b => b.name === cleanName)) {
    throw new Error(`Branch "${cleanName}" already exists.`);
  }

  const base = (repo.branches || []).find(b => b.name === fromBranch) || repo.branches?.[0];
  const baseFiles = getBranchFiles(repo, base?.name || 'main');
  const now = new Date().toISOString();

  if (hasGitBinary()) {
    const bareDir = getBareRepoPath(repo.projectId);
    await ensureBareRepoSynced(repo);
    try {
      const targetHash = gitExec(['--git-dir', bareDir, 'rev-parse', '--verify', `refs/heads/${base?.name || 'main'}`]).trim();
      gitExec(['--git-dir', bareDir, 'update-ref', `refs/heads/${cleanName}`, targetHash]);
    } catch {
      writeSnapshotToBareBranch(bareDir, cleanName, baseFiles, `Branch ${cleanName} from ${base?.name || 'main'}`);
    }
  }

  const branches = [
    ...(repo.branches || []),
    { name: cleanName, headCommitId: base?.headCommitId || '', createdBy: authorId, updatedAt: now },
  ];
  const branchTrees = setBranchFiles(repo, cleanName, baseFiles);

  return store.repos.updateById(repo.id, { branches, branchTrees, updatedAt: now });
}

function buildLineDiff(prevText = '', nextText = '') {
  const prevLines = prevText ? prevText.replace(/\r\n/g, '\n').split('\n') : [];
  const nextLines = nextText ? nextText.replace(/\r\n/g, '\n').split('\n') : [];

  // Compact Myers-style LCS line diff for readable PR review
  const m = prevLines.length;
  const n = nextLines.length;
  if (m + n > 900) {
    // Fallback summary for huge files
    const lines = [
      ...prevLines.slice(0, 60).map(l => ({ type: 'del', text: l })),
      ...nextLines.slice(0, 60).map(l => ({ type: 'add', text: l })),
    ];
    return { additions: n, deletions: m, lines };
  }

  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (prevLines[i] === nextLines[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
    }
  }

  const lines = [];
  let i = 0;
  let j = 0;
  let additions = 0;
  let deletions = 0;
  while (i < m && j < n) {
    if (prevLines[i] === nextLines[j]) {
      lines.push({ type: 'ctx', text: prevLines[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({ type: 'del', text: prevLines[i] });
      deletions++;
      i++;
    } else {
      lines.push({ type: 'add', text: nextLines[j] });
      additions++;
      j++;
    }
  }
  while (i < m) {
    lines.push({ type: 'del', text: prevLines[i++] });
    deletions++;
  }
  while (j < n) {
    lines.push({ type: 'add', text: nextLines[j++] });
    additions++;
  }

  return { additions, deletions, lines };
}

function computeBranchDiff(repo, sourceBranch, targetBranch = 'main') {
  const srcFiles = new Map(getBranchFiles(repo, sourceBranch).map(f => [f.path, f.content]));
  const tgtFiles = new Map(getBranchFiles(repo, targetBranch).map(f => [f.path, f.content]));
  const allPaths = Array.from(new Set([...srcFiles.keys(), ...tgtFiles.keys()])).sort();

  const diffs = [];
  let totalAdditions = 0;
  let totalDeletions = 0;

  for (const filePath of allPaths) {
    const inSrc = srcFiles.has(filePath);
    const inTgt = tgtFiles.has(filePath);
    const srcContent = srcFiles.get(filePath) || '';
    const tgtContent = tgtFiles.get(filePath) || '';

    if (inSrc && !inTgt) {
      const d = buildLineDiff('', srcContent);
      totalAdditions += d.additions;
      diffs.push({ path: filePath, status: 'added', ...d });
    } else if (!inSrc && inTgt) {
      const d = buildLineDiff(tgtContent, '');
      totalDeletions += d.deletions;
      diffs.push({ path: filePath, status: 'deleted', ...d });
    } else if (srcContent !== tgtContent) {
      const d = buildLineDiff(tgtContent, srcContent);
      totalAdditions += d.additions;
      totalDeletions += d.deletions;
      diffs.push({ path: filePath, status: 'modified', ...d });
    }
  }

  return {
    sourceBranch,
    targetBranch,
    filesChanged: diffs.length,
    totalAdditions,
    totalDeletions,
    files: diffs,
  };
}

async function mergeBranchIntoTarget({ repo, sourceBranch, targetBranch = 'main', message, authorId, authorName }) {
  const diff = computeBranchDiff(repo, sourceBranch, targetBranch);
  const srcFiles = getBranchFiles(repo, sourceBranch);
  const tgtMap = new Map(getBranchFiles(repo, targetBranch).map(f => [f.path, f.content]));

  const filesToUpsert = [];
  const filesToDelete = [];

  for (const fileDiff of diff.files) {
    if (fileDiff.status === 'deleted') filesToDelete.push(fileDiff.path);
    else {
      const srcEntry = srcFiles.find(f => f.path === fileDiff.path);
      if (srcEntry) filesToUpsert.push(srcEntry);
    }
  }

  if (filesToUpsert.length === 0 && filesToDelete.length === 0 && tgtMap.size === 0) {
    filesToUpsert.push(...srcFiles);
  }

  return commitToRepo({
    repo,
    branch: targetBranch,
    message: message || `Merge branch '${sourceBranch}' into ${targetBranch}`,
    filesToUpsert,
    filesToDelete,
    authorId,
    authorName,
    source: 'merge',
  });
}

// Sync pushed git refs/commits from bare repo on disk into DB store.repos
async function syncBareRepoToStore(projectId, pusherUser = null) {
  if (!hasGitBinary()) return null;
  const bareDir = getBareRepoPath(projectId);
  if (!fs.existsSync(bareDir)) return null;

  let repo = await store.repos.findOne({ projectId });
  if (!repo) {
    const project = await store.projects.findById(projectId);
    if (!project) return null;
    repo = await ensureRepoForProject(project, pusherUser);
  }

  const refsRaw = gitExec(['--git-dir', bareDir, 'for-each-ref', '--format=%(refname:short)|%(objectname)', 'refs/heads']).trim();
  if (!refsRaw) return repo;

  const branchEntries = refsRaw.split('\n').filter(Boolean).map(line => {
    const [name, hash] = line.split('|');
    return { name: name.trim(), hash: hash.trim() };
  });

  const existingCommitsByHash = new Map((repo.commits || []).map(c => [c.hash, c]));
  const newCommits = [];
  let branchTrees = [...(repo.branchTrees || [])];
  const nextBranches = [];
  const now = new Date().toISOString();

  for (const br of branchEntries) {
    // Extract files at HEAD of this branch
    let filePaths = [];
    try {
      const treeRaw = gitExec(['--git-dir', bareDir, 'ls-tree', '-r', '--name-only', br.hash]).trim();
      filePaths = treeRaw ? treeRaw.split('\n').filter(Boolean) : [];
    } catch {
      filePaths = [];
    }

    const files = [];
    for (const fp of filePaths.slice(0, 150)) {
      const clean = sanitizeFilePath(fp);
      if (!clean) continue;
      try {
        const buf = execFileSync('git', ['--git-dir', bareDir, 'show', `${br.hash}:${fp}`], { maxBuffer: 512 * 1024 });
        if (buf.includes(0)) continue; // Skip binary blobs in DB snapshot
        files.push({ path: clean, content: buf.toString('utf8') });
      } catch {
        // Ignore oversized/binary file
      }
    }
    branchTrees = setBranchFiles({ branchTrees }, br.name, files);

    // Extract recent commit log from Git
    let headCommitId = existingCommitsByHash.get(br.hash)?.id || '';
    try {
      const logRaw = gitExec([
        '--git-dir', bareDir, 'log', br.hash, '-n', '20',
        '--format=%H%x1f%an%x1f%aI%x1f%s',
      ]).trim();
      const lines = logRaw ? logRaw.split('\n').filter(Boolean) : [];
      for (const l of lines) {
        const [hash, authorName, createdAt, msg] = l.split('\x1f');
        if (!hash) continue;
        if (!existingCommitsByHash.has(hash) && !newCommits.some(c => c.hash === hash)) {
          let changed = [];
          try {
            const diffRaw = gitExec(['--git-dir', bareDir, 'diff-tree', '--no-commit-id', '--name-status', '-r', '--root', hash]).trim();
            changed = diffRaw.split('\n').filter(Boolean).map(dl => {
              const [st, p] = dl.split('\t');
              return {
                path: p || '',
                status: st === 'A' ? 'added' : st === 'D' ? 'deleted' : 'modified',
                prevContent: '',
                nextContent: '',
              };
            });
          } catch {
            changed = [];
          }
          const cid = `c_${crypto.randomUUID().slice(0, 10)}`;
          const entry = {
            id: cid,
            hash,
            branch: br.name,
            parentId: '',
            message: (msg || 'git commit').trim(),
            authorId: pusherUser?.id || '',
            authorName: authorName || pusherUser?.name || 'Git User',
            changes: changed,
            source: 'git-cli',
            createdAt: createdAt || now,
          };
          newCommits.push(entry);
          if (hash === br.hash) headCommitId = cid;
        }
      }
    } catch {
      // ignore
    }

    nextBranches.push({
      name: br.name,
      headCommitId: headCommitId || br.hash,
      createdBy: pusherUser?.id || '',
      updatedAt: now,
    });
  }

  const mergedCommits = [...newCommits, ...(repo.commits || [])].slice(0, 200);
  const updated = await store.repos.updateById(repo.id, {
    branches: nextBranches,
    branchTrees,
    commits: mergedCommits,
    updatedAt: now,
  });

  return { repo: updated, newCommitsCount: newCommits.length, newCommits };
}

// Lightweight ZIP buffer generator (store mode with valid CRC32) for repo download
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  }
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function createZipBuffer(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.path, 'utf8');
    const dataBuf = Buffer.from(file.content || '', 'utf8');
    const crc = crc32(dataBuf);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8
    local.writeUInt16LE(0, 8); // store
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(dataBuf.length, 18);
    local.writeUInt32LE(dataBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);

    localParts.push(local, nameBuf, dataBuf);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(dataBuf.length, 20);
    central.writeUInt32LE(dataBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);

    centralParts.push(central, nameBuf);
    offset += local.length + nameBuf.length + dataBuf.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

module.exports = {
  REPOS_DIR,
  hasGitBinary,
  slugify,
  sanitizeFilePath,
  isValidBranchName,
  getBareRepoPath,
  getBranchFiles,
  ensureBareRepoSynced,
  ensureRepoForProject,
  commitToRepo,
  createBranchOnRepo,
  computeBranchDiff,
  mergeBranchIntoTarget,
  syncBareRepoToStore,
  createZipBuffer,
};
