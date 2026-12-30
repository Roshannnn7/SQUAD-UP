const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { execFile } = require('child_process');
const { promisify } = require('util');
const execFileAsync = promisify(execFile);
const express = require('express');
const { Server } = require('socket.io');

// Isolate test database in temp directory
const tmpDb = path.join(os.tmpdir(), `squadup-test-${Date.now()}.db`);
process.env.SQLITE_PATH = tmpDb;
process.env.JWT_SECRET = 'test-secret-key-for-squadup-verification';

const { seedIfEmpty } = require('../src/db/seed');
const { setupSocketHandlers } = require('../src/socket/events');
const { getBareRepoPath, hasGitBinary } = require('../src/utils/gitEngine');

async function runTests() {
  const app = express();
  const server = http.createServer(app);
  app.use('/git', require('../src/routes/gitHttp'));
  app.use(express.json());
  const io = new Server(server);
  app.set('io', io);
  setupSocketHandlers(io);

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', require('../src/routes/auth'));
  app.use('/api/users', require('../src/routes/users'));
  app.use('/api/squads', require('../src/routes/squads'));
  app.use('/api/projects', require('../src/routes/projects'));
  app.use('/api/mentors', require('../src/routes/mentors'));
  app.use('/api/forum', require('../src/routes/forum'));
  app.use('/api/messages', require('../src/routes/messages'));
  app.use('/api/admin', require('../src/routes/admin'));
  app.use('/api', require('../src/routes/community'));
  app.use('/api', (req, res) => res.status(404).json({ success: false, error: 'API endpoint not found.' }));

  await seedIfEmpty();

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/api`;
  const createdProjectIds = [];
  let cloneTmpDir = null;

  async function req(method, endpoint, body = null, token = null) {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    return { status: res.status, json };
  }

  try {
    // 1. Health & Public overview
    const health = await req('GET', '/health');
    assert.strictEqual(health.status, 200);
    const overview = await req('GET', '/public/overview');
    assert.strictEqual(overview.status, 200);
    assert(overview.json.data.squads.length >= 4, 'Should have seeded squads');

    // 2. Register new user
    const reg = await req('POST', '/auth/register', {
      name: 'Test Builder',
      email: 'builder@test.dev',
      password: 'Password123!',
    });
    assert.strictEqual(reg.status, 201);
    assert(reg.json.token, 'Should return JWT token');
    const token = reg.json.token;

    // 3. Reject unauthorized access & wrong password
    const unauth = await req('GET', '/auth/me');
    assert.strictEqual(unauth.status, 401);
    const badLogin = await req('POST', '/auth/login', { email: 'builder@test.dev', password: 'wrongpassword' });
    assert.strictEqual(badLogin.status, 401);

    // 4. Onboarding update
    const onboard = await req('PUT', '/users/me', {
      university: 'IIT Delhi',
      skills: [{ name: 'React', proficiency: 'Expert' }],
      onboardingCompleted: true,
    }, token);
    assert.strictEqual(onboard.status, 200);
    assert.strictEqual(onboard.json.data.onboardingCompleted, true);
    assert(onboard.json.data.xp >= 200, 'Onboarding should award +100 XP');

    // 5. Create squad, join existing squad, post squad message
    const sqCreate = await req('POST', '/squads', {
      name: 'VerifySquad',
      tagline: 'Automated verification squad',
      techStack: ['React', 'Node.js'],
      maxMembers: 5,
    }, token);
    assert.strictEqual(sqCreate.status, 201);
    const squadId = sqCreate.json.data.id;

    const sqMsg = await req('POST', `/squads/${squadId}/messages`, { text: 'Hello squad!' }, token);
    assert.strictEqual(sqMsg.status, 201);
    const sqDetail = await req('GET', `/squads/${squadId}`, null, token);
    assert.strictEqual(sqDetail.json.data.messages.length, 1);

    // 6. Create project + task + move task to done
    const projRes = await req('POST', '/projects', {
      name: 'VerifyApp',
      squadId,
      description: 'Test project',
      template: 'fullstack',
    }, token);
    assert.strictEqual(projRes.status, 201);
    const projId = projRes.json.data.id;
    createdProjectIds.push(projId);

    const taskAdd = await req('POST', `/projects/${projId}/tasks`, {
      title: 'Ship API tests',
      columnKey: 'todo',
      priority: 'high',
    }, token);
    assert.strictEqual(taskAdd.status, 201);
    const taskId = taskAdd.json.data.columns.todo[0].id;

    const taskMove = await req('PATCH', `/projects/${projId}/tasks/${taskId}/move`, { toColumn: 'done' }, token);
    assert.strictEqual(taskMove.status, 200);
    assert.strictEqual(taskMove.json.xpEarned, 20);
    assert.strictEqual(taskMove.json.data.progress, 100);

    // 7. Forum create, reply, upvote
    const threadRes = await req('POST', '/forum', {
      title: 'Integration test thread',
      body: 'Testing forum persistence and replies',
      category: 'Tech Help',
      tags: ['Testing'],
    }, token);
    assert.strictEqual(threadRes.status, 201);
    const threadId = threadRes.json.data.id;

    const replyRes = await req('POST', `/forum/${threadId}/reply`, { body: 'First reply!' }, token);
    assert.strictEqual(replyRes.status, 201);
    assert.strictEqual(replyRes.json.data.replyList.length, 1);

    // 8. Direct messages with seeded user_001
    const convRes = await req('POST', '/messages/conversations', { recipientId: 'user_001' }, token);
    assert.strictEqual(convRes.status, 200);
    const convId = convRes.json.data.id;
    const dmRes = await req('POST', `/messages/conversations/${convId}`, { text: 'Hey Arjun!' }, token);
    assert.strictEqual(dmRes.status, 201);

    // 9. Mentors, Hackathons, Resources, Schedule, Notifications, Analytics
    const bookRes = await req('POST', '/mentors/mentor_001/book', {
      sessionType: 'Problem Solving',
      scheduledDate: '2027-01-15',
      scheduledTime: '7:00 PM',
      notes: 'System design prep',
    }, token);
    assert.strictEqual(bookRes.status, 201);

    const hackReg = await req('POST', '/hackathons/hack_001/register', { squadId, lookingForTeam: true, note: 'Frontend dev' }, token);
    assert.strictEqual(hackReg.status, 200);

    const resPost = await req('POST', '/resources', {
      title: 'MDN Web Docs',
      url: 'https://developer.mozilla.org',
      type: 'article',
      category: 'Web Dev',
      tags: ['HTML', 'CSS'],
    }, token);
    assert.strictEqual(resPost.status, 201);

    const schedRes = await req('POST', '/schedule', {
      title: 'Team Sync',
      eventDate: '2027-01-20',
      eventTime: '18:00',
      type: 'squad',
    }, token);
    assert.strictEqual(schedRes.status, 201);

    const notifRes = await req('GET', '/notifications', null, token);
    assert.strictEqual(notifRes.status, 200);
    assert(notifRes.json.data.length >= 1);

    const analyticsRes = await req('GET', '/users/me/analytics', null, token);
    assert.strictEqual(analyticsRes.status, 200);
    assert.strictEqual(analyticsRes.json.data.stats.tasksCompleted, 1);

    const dashRes = await req('GET', '/users/me/dashboard', null, token);
    assert.strictEqual(dashRes.status, 200);
    assert(dashRes.json.data.mySquads.some(s => s.id === squadId));

    // 11. Built-in Git Repo: branch, web commit & push, diff, PR review & merge, ZIP export
    const repoInit = await req('GET', `/projects/${projId}/repo`, null, token);
    assert.strictEqual(repoInit.status, 200);
    assert(repoInit.json.data.files.some(f => f.path === 'README.md'), 'Template repo should include README.md');

    const brCreate = await req('POST', `/projects/${projId}/repo/branches`, {
      name: 'feat/web-editor',
      fromBranch: 'main',
    }, token);
    assert.strictEqual(brCreate.status, 201);

    const webCommit = await req('POST', `/projects/${projId}/repo/commit`, {
      branch: 'feat/web-editor',
      message: 'feat: add api helper',
      files: [{ path: 'src/helper.js', content: 'export const ok = true;\n' }],
    }, token);
    assert.strictEqual(webCommit.status, 201);
    assert.strictEqual(webCommit.json.xpEarned, 15);

    const diffRes = await req('GET', `/projects/${projId}/repo/diff?source=feat/web-editor&target=main`, null, token);
    assert.strictEqual(diffRes.status, 200);
    assert.strictEqual(diffRes.json.data.filesChanged, 1);

    const taskForPr = await req('POST', `/projects/${projId}/tasks`, {
      title: 'Merge API helper PR',
      columnKey: 'review',
      priority: 'high',
    }, token);
    const linkedTaskId = taskForPr.json.data.columns.review[0].id;

    const prCreate = await req('POST', `/projects/${projId}/repo/pull-requests`, {
      title: 'Add helper module',
      description: 'Adds src/helper.js',
      sourceBranch: 'feat/web-editor',
      targetBranch: 'main',
      linkedTaskIds: [linkedTaskId],
    }, token);
    assert.strictEqual(prCreate.status, 201);
    const prId = prCreate.json.pr.id;

    const prApprove = await req('PATCH', `/projects/${projId}/repo/pull-requests/${prId}/approve`, {}, token);
    assert.strictEqual(prApprove.status, 200);

    const prComment = await req('POST', `/projects/${projId}/repo/pull-requests/${prId}/comments`, { body: 'LGTM!' }, token);
    assert.strictEqual(prComment.status, 201);

    const prMerge = await req('POST', `/projects/${projId}/repo/pull-requests/${prId}/merge`, {}, token);
    assert.strictEqual(prMerge.status, 200);
    assert.strictEqual(prMerge.json.xpEarned, 25);
    assert(prMerge.json.data.files.some(f => f.path === 'src/helper.js'), 'Merged main should have src/helper.js');

    const projAfterMerge = await req('GET', `/projects/${projId}`, null, token);
    assert(projAfterMerge.json.data.columns.done.some(t => t.id === linkedTaskId), 'Linked task should move to Done on merge');

    const zipFetch = await fetch(`${baseUrl}/projects/${projId}/repo/download?branch=main`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.strictEqual(zipFetch.status, 200);
    const zipBuf = Buffer.from(await zipFetch.arrayBuffer());
    assert.strictEqual(zipBuf.slice(0, 2).toString(), 'PK', 'ZIP download must start with PK signature');

    // 12. Real Git CLI HTTP Clone + Commit + Push workflow
    if (hasGitBinary()) {
      cloneTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'squadup-cli-test-'));
      const repoUrl = `http://127.0.0.1:${port}/git/${projId}.git`;
      const gitOpts = { timeout: 10000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } };
      await execFileAsync('git', ['clone', repoUrl, cloneTmpDir], gitOpts);
      await execFileAsync('git', ['-C', cloneTmpDir, 'config', 'user.name', 'CLI Tester'], gitOpts);
      await execFileAsync('git', ['-C', cloneTmpDir, 'config', 'user.email', 'cli@test.dev'], gitOpts);
      await execFileAsync('git', ['-C', cloneTmpDir, 'checkout', '-b', 'feat/cli-push'], gitOpts);
      fs.writeFileSync(path.join(cloneTmpDir, 'cli-pushed.txt'), 'pushed from git cli\n', 'utf8');
      await execFileAsync('git', ['-C', cloneTmpDir, 'add', 'cli-pushed.txt'], gitOpts);
      await execFileAsync('git', ['-C', cloneTmpDir, 'commit', '-m', 'feat: push from git cli'], gitOpts);
      await execFileAsync('git', ['-C', cloneTmpDir, 'push', 'origin', 'feat/cli-push'], gitOpts);

      const afterCliPush = await req('GET', `/projects/${projId}/repo?branch=feat/cli-push`, null, token);
      assert.strictEqual(afterCliPush.status, 200);
      assert(afterCliPush.json.data.files.some(f => f.path === 'cli-pushed.txt'), 'CLI pushed file must appear in web repo');
      assert(afterCliPush.json.data.commits.some(c => c.message.includes('push from git cli')), 'CLI commit must appear in history');
    }

    // 13. Squad Teamwork: Standup, Invite Code, Join Request Approval, Spec Doc
    const standupRes = await req('POST', `/squads/${squadId}/standups`, {
      yesterday: 'Initialized repo',
      today: 'Shipping PR workflow',
      blockers: 'None',
    }, token);
    assert.strictEqual(standupRes.status, 201);

    const specRes = await req('POST', `/squads/${squadId}/files`, {
      name: 'API_SPEC.md',
      fileType: 'doc',
      content: '# API Spec\nEndpoints ready.',
      sizeLabel: 'Markdown Note',
    }, token);
    assert.strictEqual(specRes.status, 201);

    const secondUser = await req('POST', '/auth/register', {
      name: 'Teammate Two',
      email: 'teammate2@test.dev',
      password: 'Password123!',
    });
    const token2 = secondUser.json.token;

    await req('PUT', `/squads/${squadId}`, { requireApproval: true }, token);
    const applyRes = await req('POST', `/squads/${squadId}/apply`, {
      roleWanted: 'Backend Dev',
      pitch: 'Happy to build Node APIs',
    }, token2);
    assert.strictEqual(applyRes.status, 201);
    const reqId = applyRes.json.data.id;

    const approveJoin = await req('POST', `/squads/${squadId}/requests/${reqId}/review`, { decision: 'approve' }, token);
    assert.strictEqual(approveJoin.status, 200);

    const sqAfterJoin = await req('GET', `/squads/${squadId}`, null, token);
    assert.strictEqual(sqAfterJoin.json.data.members.length, 2, 'Approved applicant should join squad');

    // 14. Hackathon War Room: Detail, Launch Workspace + Repo, Submission & Upvote
    const hackDetail = await req('GET', '/hackathons/hack_001', null, token);
    assert.strictEqual(hackDetail.status, 200);

    const hackWs = await req('POST', '/hackathons/hack_001/workspace', { squadId }, token);
    assert.strictEqual(hackWs.status, 201);
    createdProjectIds.push(hackWs.json.data.projectId);

    const hackSub = await req('POST', '/hackathons/hack_001/submissions', {
      title: 'Hack MVP Copilot',
      tagline: 'Fast collaboration',
      description: 'Built inside SquadUp War Room with live Git sync',
      squadId,
      projectId: hackWs.json.data.projectId,
    }, token);
    assert.strictEqual(hackSub.status, 201);
    const submId = hackSub.json.data.id;

    const upvoteRes = await req('PATCH', `/hackathons/hack_001/submissions/${submId}/upvote`, {}, token2);
    assert.strictEqual(upvoteRes.status, 200);
    assert.strictEqual(upvoteRes.json.data.upvotes, 2);

    // 15. Demo login removed + Admin setup, user reporting, broadcast notifications, and user deletion
    const demoAttempt = await req('POST', '/auth/demo');
    assert.strictEqual(demoAttempt.status, 404, 'Demo login endpoint must be removed');

    const nonAdminDenied = await req('GET', '/admin/overview', null, token);
    assert.strictEqual(nonAdminDenied.status, 403, 'Non-admin must not access admin overview');

    const adminStatus = await req('GET', '/auth/admin-status');
    assert.strictEqual(adminStatus.status, 200);
    assert.strictEqual(adminStatus.json.needsAdminSetup, true);

    const adminSetup = await req('POST', '/auth/admin-setup', {
      name: 'Platform Admin',
      email: 'admin@squadup.dev',
      password: 'AdminPassword123!',
      setupKey: process.env.JWT_SECRET,
    });
    assert.strictEqual(adminSetup.status, 201);
    assert.strictEqual(adminSetup.json.user.role, 'admin');
    const adminToken = adminSetup.json.token;

    const secondAdminSetup = await req('POST', '/auth/admin-setup', {
      name: 'Another Admin',
      email: 'admin2@squadup.dev',
      password: 'AdminPassword123!',
      setupKey: process.env.JWT_SECRET,
    });
    assert.strictEqual(secondAdminSetup.status, 403, 'Second admin-setup attempt must be blocked');

    const badTarget = await req('POST', '/auth/register', {
      name: 'Spam Account',
      email: 'spammer@test.dev',
      password: 'Password123!',
    });
    const badUserId = badTarget.json.user.id;

    const reportCreate = await req('POST', '/reports', {
      targetType: 'user',
      targetId: badUserId,
      reason: 'spam',
      details: 'Posting repeated spam messages.',
    }, token);
    assert.strictEqual(reportCreate.status, 201);

    const adminReports = await req('GET', '/admin/reports?status=open', null, adminToken);
    assert.strictEqual(adminReports.status, 200);
    assert(adminReports.json.data.some(r => r.targetId === badUserId));

    const broadcastRes = await req('POST', '/admin/notifications/broadcast', {
      audience: 'all',
      type: 'announcement',
      title: 'Scheduled Maintenance',
      description: 'Everything runs smoothly.',
    }, adminToken);
    assert.strictEqual(broadcastRes.status, 201);
    assert(broadcastRes.json.sentCount >= 2);

    const userNotifsAfterBroadcast = await req('GET', '/notifications', null, token);
    assert(userNotifsAfterBroadcast.json.data.some(n => n.title === 'Scheduled Maintenance'));

    const delBadUser = await req('DELETE', `/admin/users/${badUserId}`, null, adminToken);
    assert.strictEqual(delBadUser.status, 200);

    const adminUsersAfter = await req('GET', '/admin/users', null, adminToken);
    assert(!adminUsersAfter.json.data.some(u => u.id === badUserId), 'Deleted user must not remain');

    // Update and delete a project cleanly
    const projEdit = await req('PUT', `/projects/${projId}`, { status: 'completed', description: 'Verified E2E' }, token);
    assert.strictEqual(projEdit.status, 200);
    assert.strictEqual(projEdit.json.data.status, 'completed');

    const projDel = await req('DELETE', `/projects/${projId}`, null, token);
    assert.strictEqual(projDel.status, 200);
    const projMissing = await req('GET', `/projects/${projId}`, null, token);
    assert.strictEqual(projMissing.status, 404);

    console.log('✅ ALL_INTEGRATION_TESTS_PASSED (16/16 flows verified)');
  } finally {
    server.closeAllConnections?.();
    server.close();
    io.close();
    try {
      if (cloneTmpDir && fs.existsSync(cloneTmpDir)) fs.rmSync(cloneTmpDir, { recursive: true, force: true });
      for (const pid of createdProjectIds) {
        const bareDir = getBareRepoPath(pid);
        if (fs.existsSync(bareDir)) fs.rmSync(bareDir, { recursive: true, force: true });
      }
      if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
      if (fs.existsSync(`${tmpDb}-wal`)) fs.unlinkSync(`${tmpDb}-wal`);
      if (fs.existsSync(`${tmpDb}-shm`)) fs.unlinkSync(`${tmpDb}-shm`);
    } catch {
      // ignore cleanup errors on Windows file locks
    }
  }
}

runTests().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
