const crypto = require('crypto');
const store = require('../db/store');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

async function seedIfEmpty() {
  const count = await store.users.count({});
  if (count > 0) return;

  console.log('🌱 Seeding initial SquadUp community database...');

  const now = Date.now();
  const ago = (minutes) => new Date(now - minutes * 60000).toISOString();
  const futureDate = (daysAhead) => new Date(now + daysAhead * 86400000).toISOString().split('T')[0];
  const todayStr = new Date().toISOString().split('T')[0];
  const demoPasswordHash = hashPassword('SquadUp@2026');

  const users = [
    {
      id: 'user_001',
      email: 'arjun@iit.ac.in',
      name: 'Arjun Sharma',
      university: 'IIT Bombay',
      year: '3rd Year',
      branch: 'Computer Science & Engineering',
      bio: 'Full-stack developer passionate about AI/ML and building impactful products. Love hackathons and open source. Currently building Squad Up!',
      skills: [
        { name: 'React', category: 'Web Dev', proficiency: 'Advanced' },
        { name: 'Node.js', category: 'Web Dev', proficiency: 'Advanced' },
        { name: 'Python', category: 'Languages', proficiency: 'Expert' },
        { name: 'MongoDB', category: 'Databases', proficiency: 'Intermediate' },
        { name: 'Machine Learning', category: 'AI/ML', proficiency: 'Intermediate' },
        { name: 'TypeScript', category: 'Languages', proficiency: 'Advanced' },
      ],
      links: {
        github: 'https://github.com/arjunsharma',
        linkedin: 'https://linkedin.com/in/arjunsharma',
        portfolio: 'https://arjun.dev',
        leetcode: 'https://leetcode.com/arjun_s',
      },
      xp: 1647,
      weeklyXP: 450,
      level: 7,
      streak: 12,
      badges: [
        { id: 'first_steps', earnedAt: '2026-01-20' },
        { id: 'squad_up', earnedAt: '2026-01-21' },
        { id: 'rising_star', earnedAt: '2026-02-15' },
        { id: 'streak_master', earnedAt: '2026-03-10' },
        { id: 'mentee', earnedAt: '2026-03-01' },
        { id: 'squad_leader', earnedAt: '2026-02-01' },
      ],
      interests: ['Web Apps', 'AI/ML', 'Open Source'],
      goals: ['Build Portfolio', 'Win Hackathons', 'Get Mentorship'],
      timeCommitment: 'dedicated',
      isLeader: true,
      role: 'student',
    },
    {
      id: 'user_002',
      email: 'priya@iitb.ac.in',
      name: 'Priya Nair',
      university: 'IIT Bombay',
      year: '3rd Year',
      branch: 'Computer Science & Engineering',
      bio: 'Backend & database architect. Obsessed with clean APIs, distributed systems, and coffee.',
      skills: [
        { name: 'Node.js', category: 'Web Dev', proficiency: 'Expert' },
        { name: 'PostgreSQL', category: 'Databases', proficiency: 'Advanced' },
        { name: 'Docker', category: 'DevOps', proficiency: 'Intermediate' },
      ],
      links: { github: 'https://github.com/priyanair' },
      xp: 2840,
      weeklyXP: 320,
      level: 12,
      streak: 9,
      badges: [{ id: 'first_steps', earnedAt: '2026-01-12' }, { id: 'squad_up', earnedAt: '2026-01-16' }],
      interests: ['Web Apps', 'Cloud'],
      goals: ['Build Portfolio', 'Prepare for Interviews'],
      timeCommitment: 'dedicated',
      isLeader: false,
      role: 'student',
    },
    {
      id: 'user_003',
      email: 'rahul@nitw.ac.in',
      name: 'Rahul Verma',
      university: 'NIT Warangal',
      year: '4th Year',
      branch: 'Information Technology',
      bio: 'UI/UX engineer and frontend craftsman. Building accessible, animated interfaces.',
      skills: [
        { name: 'React', category: 'Web Dev', proficiency: 'Expert' },
        { name: 'TypeScript', category: 'Languages', proficiency: 'Advanced' },
        { name: 'Figma', category: 'Design', proficiency: 'Advanced' },
      ],
      links: { github: 'https://github.com/rahulverma' },
      xp: 3120,
      weeklyXP: 280,
      level: 13,
      streak: 5,
      badges: [{ id: 'first_steps', earnedAt: '2026-01-10' }, { id: 'squad_up', earnedAt: '2026-01-16' }],
      interests: ['Web Apps', 'Open Source'],
      goals: ['Build Portfolio', 'Launch Startup'],
      timeCommitment: 'moderate',
      isLeader: false,
      role: 'student',
    },
    {
      id: 'user_004',
      email: 'sneha@bits.ac.in',
      name: 'Sneha Patel',
      university: 'BITS Pilani',
      year: '2nd Year',
      branch: 'Computer Science & Engineering',
      bio: 'Real-time systems & WebSockets enthusiast. Always down for weekend hackathons.',
      skills: [
        { name: 'JavaScript', category: 'Languages', proficiency: 'Advanced' },
        { name: 'React', category: 'Web Dev', proficiency: 'Intermediate' },
        { name: 'MongoDB', category: 'Databases', proficiency: 'Intermediate' },
      ],
      links: {},
      xp: 1980,
      weeklyXP: 410,
      level: 8,
      streak: 6,
      badges: [{ id: 'first_steps', earnedAt: '2026-02-01' }, { id: 'squad_up', earnedAt: '2026-02-02' }],
      interests: ['Web Apps', 'Automation'],
      goals: ['Win Hackathons', 'Learn New Skills'],
      timeCommitment: 'dedicated',
      isLeader: false,
      role: 'student',
    },
    {
      id: 'user_005',
      email: 'kavya@iitm.ac.in',
      name: 'Kavya Iyer',
      university: 'IIT Madras',
      year: '4th Year',
      branch: 'AI & ML',
      bio: 'Researching LLMs, recommender systems, and multimodal vision models.',
      skills: [
        { name: 'Python', category: 'Languages', proficiency: 'Expert' },
        { name: 'PyTorch', category: 'AI/ML', proficiency: 'Expert' },
        { name: 'FastAPI', category: 'Web Dev', proficiency: 'Advanced' },
      ],
      links: { github: 'https://github.com/kavyaiyer' },
      xp: 4890,
      weeklyXP: 610,
      level: 20,
      streak: 18,
      badges: [{ id: 'first_steps', earnedAt: '2026-01-05' }, { id: 'squad_leader', earnedAt: '2026-02-10' }],
      interests: ['AI/ML', 'Data Science'],
      goals: ['Find Co-founders', 'Launch Startup'],
      timeCommitment: 'fulltime',
      isLeader: true,
      role: 'student',
    },
    {
      id: 'user_006',
      email: 'shreya@iitb.ac.in',
      name: 'Shreya Agarwal',
      university: 'IIT Bombay',
      year: '4th Year',
      branch: 'Computer Science & Engineering',
      bio: 'Open source maintainer & competitive programmer. 500+ LeetCode solved.',
      skills: [
        { name: 'C++', category: 'Languages', proficiency: 'Expert' },
        { name: 'Go', category: 'Languages', proficiency: 'Advanced' },
        { name: 'Kubernetes', category: 'DevOps', proficiency: 'Advanced' },
      ],
      links: {},
      xp: 8420,
      weeklyXP: 740,
      level: 34,
      streak: 24,
      badges: [{ id: 'first_steps', earnedAt: '2025-11-01' }, { id: 'rising_star', earnedAt: '2025-11-15' }],
      interests: ['Open Source', 'Cloud'],
      goals: ['Get Mentorship', 'Prepare for Interviews'],
      timeCommitment: 'fulltime',
      isLeader: true,
      role: 'student',
    },
    {
      id: 'user_007',
      email: 'rohan.kapoor@mentor.squadup.dev',
      name: 'Rohan Kapoor',
      university: 'Google · IIT Delhi Alumnus',
      year: 'Mentor',
      branch: 'Software Engineering',
      bio: 'Senior Software Engineer at Google. Happy to help students with System Design, DSA, and Full-Stack architecture.',
      skills: [
        { name: 'System Design', category: 'CS Core', proficiency: 'Expert' },
        { name: 'React', category: 'Web Dev', proficiency: 'Expert' },
        { name: 'Node.js', category: 'Web Dev', proficiency: 'Expert' },
      ],
      links: {},
      xp: 6200,
      weeklyXP: 180,
      level: 25,
      streak: 14,
      badges: [{ id: 'mentor', earnedAt: '2026-01-01' }],
      interests: ['Web Apps', 'Cloud'],
      goals: ['Network with Peers'],
      timeCommitment: 'moderate',
      isLeader: true,
      role: 'mentor',
    },
  ];

  for (const u of users) {
    await store.users.insert({
      ...u,
      passwordHash: demoPasswordHash,
      lastActiveDate: todayStr,
      onboardingCompleted: true,
      createdAt: ago(20000),
    });
  }

  const xpDays = [120, 200, 80, 350, 150, 420, 327];
  for (let idx = 0; idx < xpDays.length; idx++) {
    await store.xpLogs.insert({
      id: `xp_seed_${idx}`,
      userId: 'user_001',
      amount: xpDays[idx],
      reason: 'Completed sprint tasks & community help',
      createdAt: new Date(now - (6 - idx) * 86400000).toISOString(),
    });
  }

  const squads = [
    {
      id: 'squad_001',
      name: 'ByteBuilders',
      tagline: "Building tomorrow's web, today.",
      description: 'A passionate squad focused on building full-stack web applications with modern technologies. We love React, Node.js, and clean architecture.',
      techStack: ['React', 'Node.js', 'MongoDB', 'TypeScript'],
      status: 'active',
      maxMembers: 8,
      coverColor: '#6C63FF',
      totalXP: 4820,
      lastActiveAt: ago(120),
      createdBy: 'user_001',
      members: [
        { userId: 'user_001', role: 'admin', joinedAt: ago(14000) },
        { userId: 'user_002', role: 'member', joinedAt: ago(13000) },
        { userId: 'user_003', role: 'member', joinedAt: ago(12000) },
        { userId: 'user_004', role: 'member', joinedAt: ago(11000) },
      ],
      files: [
        { id: 'sf_1', uploadedBy: 'user_003', name: 'System Architecture & UI Kit (Figma)', fileType: 'link', sizeLabel: 'External Link', url: 'https://www.figma.com', createdAt: ago(2400) },
        { id: 'sf_2', uploadedBy: 'user_001', name: 'API Spec & Sprint Roadmap', fileType: 'link', sizeLabel: 'GitHub Repo', url: 'https://github.com', createdAt: ago(1200) },
      ],
    },
    {
      id: 'squad_002',
      name: 'MLMinds',
      tagline: 'Turning data into intelligence.',
      description: 'AI/ML focused squad working on cutting-edge projects. Currently building a recommendation system and an NLP study assistant.',
      techStack: ['Python', 'TensorFlow', 'PyTorch', 'FastAPI'],
      status: 'recruiting',
      maxMembers: 5,
      coverColor: '#00D9A6',
      totalXP: 3210,
      lastActiveAt: ago(30),
      createdBy: 'user_005',
      members: [
        { userId: 'user_005', role: 'admin', joinedAt: ago(14000) },
        { userId: 'user_002', role: 'member', joinedAt: ago(10000) },
      ],
      files: [],
    },
    {
      id: 'squad_003',
      name: 'AppForge',
      tagline: 'Mobile first. Always.',
      description: 'Cross-platform mobile development squad. We ship campus utility apps to Android and iOS using React Native and Flutter.',
      techStack: ['React Native', 'Flutter', 'Firebase', 'TypeScript'],
      status: 'recruiting',
      maxMembers: 6,
      coverColor: '#FF6B6B',
      totalXP: 2100,
      lastActiveAt: ago(300),
      createdBy: 'user_003',
      members: [
        { userId: 'user_003', role: 'admin', joinedAt: ago(12000) },
        { userId: 'user_001', role: 'member', joinedAt: ago(9000) },
        { userId: 'user_004', role: 'member', joinedAt: ago(8000) },
      ],
      files: [],
    },
    {
      id: 'squad_004',
      name: 'CloudCrafters',
      tagline: 'Infrastructure that scales.',
      description: 'DevOps and cloud-native development squad. We automate everything and love Kubernetes, Terraform, and CI/CD pipelines.',
      techStack: ['Docker', 'Kubernetes', 'AWS', 'Terraform'],
      status: 'recruiting',
      maxMembers: 6,
      coverColor: '#0EA5E9',
      totalXP: 1490,
      lastActiveAt: ago(1440),
      createdBy: 'user_006',
      members: [{ userId: 'user_006', role: 'admin', joinedAt: ago(11000) }],
      files: [],
    },
    {
      id: 'squad_005',
      name: 'OpenSourceCollective',
      tagline: 'Shipping public goods together.',
      description: 'Contributing to developer tools, student utilities, and community open-source packages every weekend.',
      techStack: ['TypeScript', 'Go', 'PostgreSQL', 'React'],
      status: 'recruiting',
      maxMembers: 6,
      coverColor: '#7C3AED',
      totalXP: 2980,
      lastActiveAt: ago(240),
      createdBy: 'user_006',
      members: [
        { userId: 'user_006', role: 'admin', joinedAt: ago(9000) },
        { userId: 'user_005', role: 'member', joinedAt: ago(7000) },
      ],
      files: [],
    },
  ];

  for (const s of squads) {
    await store.squads.insert({ ...s, openToApplications: true, createdAt: ago(15000) });
  }

  const squadChat = [
    { id: 'sm_1', squadId: 'squad_001', senderId: 'user_002', text: 'Hey team! Are we meeting tonight to finalize the database schema?', createdAt: ago(180) },
    { id: 'sm_2', squadId: 'squad_001', senderId: 'user_004', text: 'Yes, 8 PM works for me. I will bring the ER diagrams.', createdAt: ago(170) },
    { id: 'sm_3', squadId: 'squad_001', senderId: 'user_001', text: 'Awesome. I pushed the initial auth routes to the staging branch.', createdAt: ago(150) },
    { id: 'sm_4', squadId: 'squad_001', senderId: 'user_003', text: 'Just reviewed it. Looks solid, left a couple of comments on the PR.', createdAt: ago(130) },
    { id: 'sm_5', squadId: 'squad_002', senderId: 'user_005', text: 'Dataset cleaning pipeline is up! Anyone wants to help benchmark the retrieval model?', createdAt: ago(45) },
  ];
  for (const m of squadChat) await store.squadMessages.insert(m);

  await store.projects.insert({
    id: 'proj_001',
    name: 'SquadManager App',
    squadId: 'squad_001',
    description: 'Collaborative project tracker and student workspace built with React, Express, and WebSockets.',
    status: 'active',
    deadline: futureDate(14),
    githubRepoUrl: 'https://github.com/bytebuilders/squadmanager',
    createdBy: 'user_001',
    createdAt: ago(10000),
    tasks: [
      {
        id: 'task_1', title: 'Add real-time notifications',
        description: 'Push squad invites, mentions, and XP level-ups over Socket.IO.',
        columnKey: 'todo', priority: 'high', assigneeId: 'user_001', dueDate: futureDate(6),
        labels: ['feature'], checklist: [{ text: 'Design notification schema', done: true }, { text: 'Implement socket events', done: false }],
        comments: [], createdAt: ago(4000),
      },
      {
        id: 'task_2', title: 'Write integration tests for auth',
        description: 'Verify registration, login, and protected routes.',
        columnKey: 'todo', priority: 'medium', assigneeId: 'user_002', dueDate: futureDate(8),
        labels: ['testing'], checklist: [], comments: [], createdAt: ago(3900),
      },
      {
        id: 'task_3', title: 'SEO & OpenGraph metadata polish',
        description: 'Ensure landing page shares nicely on LinkedIn and X.',
        columnKey: 'todo', priority: 'low', assigneeId: 'user_003', dueDate: futureDate(11),
        labels: ['docs'], checklist: [], comments: [], createdAt: ago(3800),
      },
      {
        id: 'task_4', title: 'Implement Kanban drag-and-drop',
        description: 'Persist column changes immediately to backend API.',
        columnKey: 'inProgress', priority: 'high', assigneeId: 'user_001', dueDate: futureDate(4),
        labels: ['feature', 'ui'],
        checklist: [{ text: 'Drag handlers', done: true }, { text: 'Task detail modal', done: true }, { text: 'API sync', done: false }],
        comments: [{ id: 'tc_1', authorId: 'user_003', body: 'Looks super responsive on mobile too!', createdAt: ago(180) }],
        createdAt: ago(3700),
      },
      {
        id: 'task_5', title: 'Squad chat real-time sync',
        description: 'Typing indicator and persistent message log per squad room.',
        columnKey: 'inProgress', priority: 'high', assigneeId: 'user_004', dueDate: futureDate(5),
        labels: ['feature'], checklist: [], comments: [], createdAt: ago(3600),
      },
      {
        id: 'task_6', title: 'Landing page interactive showcase',
        description: 'Three.js hero and live community counters.',
        columnKey: 'review', priority: 'medium', assigneeId: 'user_003', dueDate: futureDate(2),
        labels: ['ui'], checklist: [{ text: 'Desktop done', done: true }, { text: 'Mobile done', done: true }, { text: 'Accessibility', done: true }],
        comments: [], createdAt: ago(3500),
      },
      {
        id: 'task_7', title: 'User authentication setup',
        description: 'Secure password hashing and JWT session tokens.',
        columnKey: 'done', priority: 'high', assigneeId: 'user_001', dueDate: todayStr,
        labels: ['backend'], checklist: [], comments: [], createdAt: ago(3400),
      },
      {
        id: 'task_8', title: 'Database schema design',
        description: 'Schemas for users, squads, tasks, forum, and messaging.',
        columnKey: 'done', priority: 'medium', assigneeId: 'user_002', dueDate: todayStr,
        labels: ['backend'], checklist: [], comments: [], createdAt: ago(3300),
      },
      {
        id: 'task_9', title: 'Project folder structure',
        description: 'Monorepo setup for frontend and backend.',
        columnKey: 'done', priority: 'low', assigneeId: 'user_003', dueDate: todayStr,
        labels: ['setup'], checklist: [], comments: [], createdAt: ago(3200),
      },
    ],
  });

  await store.projects.insert({
    id: 'proj_002',
    name: 'Campus AI Study Copilot',
    squadId: 'squad_002',
    description: 'RAG-powered lecture note summarizer and quiz generator for engineering courses.',
    status: 'active',
    deadline: futureDate(25),
    githubRepoUrl: 'https://github.com/mlminds/study-copilot',
    createdBy: 'user_005',
    createdAt: ago(5000),
    tasks: [
      {
        id: 'task_10', title: 'Build PDF chunking pipeline',
        description: 'Split lecture slides into semantic chunks for embedding.',
        columnKey: 'inProgress', priority: 'high', assigneeId: 'user_005', dueDate: futureDate(7),
        labels: ['feature'], checklist: [], comments: [], createdAt: ago(2000),
      },
    ],
  });

  const mentors = [
    {
      id: 'mentor_001', userId: 'user_007', name: 'Rohan Kapoor', title: 'Senior Software Engineer', company: 'Google',
      expertise: ['System Design', 'DSA', 'React', 'Node.js'], rating: 4.9, ratingCount: 42, totalSessions: 124, satisfaction: 97,
      about: 'SWE at Google with 6+ years of experience. Passionate about helping students crack FAANG and build scalable systems.',
      experience: 6, education: 'B.Tech CSE, IIT Delhi', isAvailable: true, isFree: true,
    },
    {
      id: 'mentor_002', userId: null, name: 'Ananya Krishnan', title: 'Machine Learning Engineer', company: 'Microsoft',
      expertise: ['ML', 'Deep Learning', 'Python', 'Computer Vision'], rating: 4.8, ratingCount: 31, totalSessions: 89, satisfaction: 95,
      about: 'ML engineer building AI products at Microsoft Research. Love teaching neural networks and computer vision.',
      experience: 5, education: 'M.Tech AI, IISc Bangalore', isAvailable: true, isFree: true,
    },
    {
      id: 'mentor_003', userId: null, name: 'Siddharth Mehra', title: 'Full-Stack Lead', company: 'Razorpay',
      expertise: ['Full-Stack', 'React', 'System Design', 'Microservices'], rating: 4.7, ratingCount: 24, totalSessions: 67, satisfaction: 94,
      about: 'Lead engineer at Razorpay. Built payment infrastructure serving millions. Code reviewer and mentor.',
      experience: 7, education: 'B.E. CSE, NIT Trichy', isAvailable: true, isFree: true,
    },
    {
      id: 'mentor_004', userId: null, name: 'Preethi Nair', title: 'Product Manager', company: 'Swiggy',
      expertise: ['Product Management', 'UX Strategy', 'Growth', 'Analytics'], rating: 4.9, ratingCount: 38, totalSessions: 98, satisfaction: 98,
      about: 'PM at Swiggy leading consumer growth. Ex-SWE turned PM. Help students transition to PM roles.',
      experience: 4, education: 'MBA, IIM Ahmedabad', isAvailable: true, isFree: true,
    },
    {
      id: 'mentor_005', userId: null, name: 'Varun Tiwari', title: 'DevOps Architect', company: 'Amazon',
      expertise: ['AWS', 'Kubernetes', 'CI/CD', 'Terraform'], rating: 4.6, ratingCount: 18, totalSessions: 45, satisfaction: 92,
      about: 'Cloud architect at Amazon AWS division. Help students master DevOps and cloud-native development.',
      experience: 8, education: 'B.Tech EE, IIT Kharagpur', isAvailable: true, isFree: true,
    },
    {
      id: 'mentor_006', userId: null, name: 'Divya Bansal', title: 'Android Engineer', company: 'Flipkart',
      expertise: ['Android', 'Kotlin', 'Jetpack Compose', 'Mobile Arch'], rating: 4.8, ratingCount: 21, totalSessions: 56, satisfaction: 96,
      about: 'Senior Android developer at Flipkart. Built apps with 50M+ downloads. Mobile performance enthusiast.',
      experience: 5, education: 'B.Tech IT, DTU Delhi', isAvailable: true, isFree: true,
    },
  ];
  for (const m of mentors) await store.mentors.insert({ ...m, createdAt: ago(30000) });

  await store.mentorSessions.insert({
    id: 'session_001', mentorId: 'mentor_001', studentId: 'user_001', sessionType: 'Problem Solving',
    scheduledDate: futureDate(1), scheduledTime: '7:00 PM', duration: 45,
    notes: 'Preparing for System Design round — caching & rate limiting.', status: 'confirmed', xpAwarded: 75, createdAt: ago(600),
  });
  await store.mentorSessions.insert({
    id: 'session_002', mentorId: 'mentor_002', studentId: 'user_001', sessionType: 'Code Review',
    scheduledDate: futureDate(4), scheduledTime: '6:30 PM', duration: 30,
    notes: 'Reviewing PyTorch dataloader and evaluation metrics.', status: 'confirmed', xpAwarded: 75, createdAt: ago(400),
  });

  const threads = [
    {
      id: 'thread_001',
      title: 'How to approach System Design interviews for FAANG?',
      body: 'I have a Google interview in 2 weeks and I am not sure how to structure my 45-minute System Design answer. Should I spend more time on high-level architecture or dive deep into database sharding and caching strategies?',
      authorId: 'user_003',
      category: 'Career & Interviews',
      tags: ['System Design', 'Interviews', 'FAANG'],
      upvotes: 67,
      upvotedBy: [],
      views: 847,
      isPinned: true,
      createdAt: ago(2000),
      lastActivityAt: ago(60),
      replies: [
        {
          id: 'rep_1', authorId: 'user_007',
          body: 'Start with 5 minutes of clarifying functional + non-functional requirements (QPS, latency, scale), then draw the core API & data model, then deep dive into bottlenecks (caching, queues, partitioning).',
          upvotes: 24, upvotedBy: [], isAccepted: true, createdAt: ago(45),
        },
      ],
    },
    {
      id: 'thread_002',
      title: 'We just won Smart India Hackathon 2026! Here is what we learned',
      body: 'After 36 hours of coding, debugging, and iteration, Team ByteBuilders won SIH 2026! Key takeaways: validate your problem statement with mentors early, keep your demo flow rock solid, and assign clear ownership inside your squad.',
      authorId: 'user_005',
      category: 'Project Showcase',
      tags: ['Hackathon', 'SIH', 'Teamwork'],
      upvotes: 234,
      upvotedBy: [],
      views: 2341,
      isPinned: false,
      createdAt: ago(1800),
      lastActivityAt: ago(30),
      replies: [
        {
          id: 'rep_2', authorId: 'user_001',
          body: 'Huge congrats Kavya and team! Having a dedicated QA/demo person in the last 3 hours saved us too.',
          upvotes: 15, upvotedBy: [], isAccepted: false, createdAt: ago(25),
        },
      ],
    },
    {
      id: 'thread_003',
      title: 'TypeScript vs JavaScript — Which should beginners start with?',
      body: 'I see this debated a lot. As someone who learned JS first and then migrated a full-stack React + Node app to TypeScript, here is my honest take on when to adopt TS in your squad projects.',
      authorId: 'user_001',
      category: 'Tech Help',
      tags: ['TypeScript', 'JavaScript', 'Web Dev'],
      upvotes: 128,
      upvotedBy: [],
      views: 1205,
      isPinned: false,
      createdAt: ago(1600),
      lastActivityAt: ago(180),
      replies: [
        {
          id: 'rep_3', authorId: 'user_002',
          body: 'Learn JS fundamentals for 2 weeks, then switch to TypeScript immediately for multi-person squad projects — type contracts prevent so many integration bugs.',
          upvotes: 19, upvotedBy: [], isAccepted: false, createdAt: ago(110),
        },
      ],
    },
    {
      id: 'thread_004',
      title: 'Looking for teammates for HackMIT 2026 — ML/Backend devs wanted',
      body: 'Our squad of 2 has a strong frontend dev and product designer. Looking for an ML engineer and backend developer to collaborate on an AI sustainability project!',
      authorId: 'user_004',
      category: 'Squad Recruitment',
      tags: ['HackMIT', 'ML', 'Backend'],
      upvotes: 34,
      upvotedBy: [],
      views: 445,
      isPinned: false,
      createdAt: ago(900),
      lastActivityAt: ago(90),
      replies: [],
    },
  ];
  for (const t of threads) await store.forumThreads.insert(t);

  const convs = [
    { id: 'conv_001', participants: ['user_001', 'user_005'], lastMessageAt: ago(20), createdAt: ago(5000) },
    { id: 'conv_002', participants: ['user_001', 'user_007'], lastMessageAt: ago(720), createdAt: ago(5000) },
    { id: 'conv_003', participants: ['user_001', 'user_003'], lastMessageAt: ago(1200), createdAt: ago(5000) },
  ];
  for (const c of convs) await store.conversations.insert(c);

  const dms = [
    { id: 'dm_1', conversationId: 'conv_001', senderId: 'user_005', text: 'Hey Arjun! Did you check out the new PyTorch 2 features?', isRead: true, createdAt: ago(55) },
    { id: 'dm_2', conversationId: 'conv_001', senderId: 'user_001', text: 'Yes! The compile speedup is awesome. Want me to review your ML model tonight?', isRead: true, createdAt: ago(40) },
    { id: 'dm_3', conversationId: 'conv_001', senderId: 'user_005', text: 'Sure, I can share the repo tomorrow morning!', isRead: false, createdAt: ago(20) },
    { id: 'dm_4', conversationId: 'conv_002', senderId: 'user_007', text: 'Hi Arjun! Looking forward to our System Design session tomorrow at 7 PM.', isRead: true, createdAt: ago(720) },
    { id: 'dm_5', conversationId: 'conv_003', senderId: 'user_003', text: 'Pushed the landing UI PR. Can you review when free?', isRead: true, createdAt: ago(1200) },
  ];
  for (const m of dms) await store.directMessages.insert(m);

  const hackathons = [
    {
      id: 'hack_001',
      name: 'Smart India Hackathon',
      description: "India's flagship national hackathon. Build scalable software and hardware solutions for real public-sector challenges.",
      startDate: futureDate(18),
      endDate: futureDate(20),
      mode: 'Offline',
      prizePool: '₹1,00,000',
      tracks: ['AI/ML', 'Smart Cities', 'FinTech', 'Healthcare'],
      maxTeamSize: 6,
      logoText: 'SIH',
      status: 'registrations_open',
      externalUrl: 'https://www.sih.gov.in',
      registrations: [],
      createdBy: 'user_001',
      createdAt: ago(8000),
    },
    {
      id: 'hack_002',
      name: 'HackMIT Global',
      description: "MIT's annual collegiate hackathon open to student builders worldwide with mentors from top labs.",
      startDate: futureDate(35),
      endDate: futureDate(37),
      mode: 'Online + Offline',
      prizePool: '$50,000',
      tracks: ['Web3', 'AI', 'Sustainability', 'Open Innovation'],
      maxTeamSize: 4,
      logoText: 'MIT',
      status: 'upcoming',
      externalUrl: 'https://hackmit.org',
      registrations: [],
      createdBy: 'user_001',
      createdAt: ago(8000),
    },
    {
      id: 'hack_003',
      name: 'Hack the Mountain 4.0',
      description: '48-hour community hackathon featuring workshops, squad matchmaking, and awesome developer prizes.',
      startDate: futureDate(9),
      endDate: futureDate(11),
      mode: 'Online',
      prizePool: '₹50,000',
      tracks: ['Web Dev', 'App Dev', 'Blockchain', 'Cybersecurity'],
      maxTeamSize: 5,
      logoText: 'HTM',
      status: 'registrations_open',
      externalUrl: 'https://devfolio.co',
      registrations: [],
      createdBy: 'user_001',
      createdAt: ago(8000),
    },
  ];
  for (const h of hackathons) await store.hackathons.insert(h);

  const resources = [
    {
      id: 'res_001', title: 'NeetCode 150 — Complete DSA Roadmap',
      url: 'https://neetcode.io/roadmap',
      description: 'Structured 150-problem roadmap covering arrays, graphs, trees, and dynamic programming.',
      type: 'video', category: 'DSA', tags: ['LeetCode', 'Arrays', 'DP', 'Graphs'],
      upvotes: 847, upvotedBy: [], bookmarkedBy: [], submittedBy: 'user_003', submittedByName: 'Rahul Verma', createdAt: ago(6000),
    },
    {
      id: 'res_002', title: 'System Design Primer by Donne Martin',
      url: 'https://github.com/donnemartin/system-design-primer',
      description: 'Learn how to design large-scale distributed systems and prepare for technical interviews.',
      type: 'article', category: 'System Design', tags: ['Scalability', 'Architecture', 'FAANG'],
      upvotes: 1204, upvotedBy: [], bookmarkedBy: [], submittedBy: 'user_002', submittedByName: 'Priya Nair', createdAt: ago(6000),
    },
    {
      id: 'res_003', title: 'Full Stack Open — University of Helsinki',
      url: 'https://fullstackopen.com/en/',
      description: 'Deep dive into modern web development with React, Node.js, REST, GraphQL, and TypeScript.',
      type: 'course', category: 'Web Dev', tags: ['React', 'Node.js', 'TypeScript', 'GraphQL'],
      upvotes: 923, upvotedBy: [], bookmarkedBy: [], submittedBy: 'user_001', submittedByName: 'Arjun Sharma', createdAt: ago(6000),
    },
    {
      id: 'res_004', title: 'Andrej Karpathy — Neural Networks: Zero to Hero',
      url: 'https://karpathy.ai/zero-to-hero.html',
      description: 'Build neural networks and GPT models from scratch in Python and PyTorch.',
      type: 'video', category: 'AI/ML', tags: ['Deep Learning', 'GPT', 'PyTorch'],
      upvotes: 1562, upvotedBy: [], bookmarkedBy: [], submittedBy: 'user_005', submittedByName: 'Kavya Iyer', createdAt: ago(6000),
    },
    {
      id: 'res_005', title: 'The Missing Semester of Your CS Education — MIT',
      url: 'https://missing.csail.mit.edu/',
      description: 'Master Git, shell scripting, debugging, and command-line tooling.',
      type: 'article', category: 'DevOps', tags: ['Shell', 'Git', 'Debugging'],
      upvotes: 1456, upvotedBy: [], bookmarkedBy: [], submittedBy: 'user_006', submittedByName: 'Shreya Agarwal', createdAt: ago(6000),
    },
  ];
  for (const r of resources) await store.resources.insert(r);

  const events = [
    { id: 'ev_1', userId: 'user_001', title: 'Rohan Kapoor — Problem Solving', eventDate: futureDate(1), eventTime: '7:00 PM', type: 'mentor', relatedId: 'session_001', createdAt: ago(1000) },
    { id: 'ev_2', userId: 'user_001', title: 'ByteBuilders Sprint Review', eventDate: futureDate(3), eventTime: '6:00 PM', type: 'squad', relatedId: 'squad_001', createdAt: ago(1000) },
    { id: 'ev_3', userId: 'user_001', title: 'Ananya Krishnan — Code Review', eventDate: futureDate(4), eventTime: '6:30 PM', type: 'mentor', relatedId: 'session_002', createdAt: ago(1000) },
    { id: 'ev_4', userId: 'user_001', title: 'Hack the Mountain 4.0 Begins', eventDate: futureDate(9), eventTime: '9:00 AM', type: 'hackathon', relatedId: 'hack_003', createdAt: ago(1000) },
    { id: 'ev_5', userId: 'user_001', title: 'SquadManager App Launch Milestone', eventDate: futureDate(14), eventTime: '11:59 PM', type: 'deadline', relatedId: 'proj_001', createdAt: ago(1000) },
  ];
  for (const ev of events) await store.scheduleEvents.insert(ev);

  const notifs = [
    { id: 'n_1', userId: 'user_001', type: 'squad', title: 'Sneha Patel joined ByteBuilders', description: 'Your squad now has 4 members.', link: '/squads/squad_001', isRead: false, createdAt: ago(120) },
    { id: 'n_2', userId: 'user_001', type: 'mentor', title: 'Upcoming Mentor Session', description: 'Your session with Rohan Kapoor (Google) is scheduled for tomorrow at 7:00 PM.', link: '/mentors', isRead: false, createdAt: ago(240) },
    { id: 'n_3', userId: 'user_001', type: 'message', title: 'New message from Kavya Iyer', description: '"Sure, I can share the repo tomorrow morning!"', link: '/messages', isRead: false, createdAt: ago(20) },
    { id: 'n_4', userId: 'user_001', type: 'badge', title: 'Badge Unlocked: Streak Master', description: '7-day login streak achieved!', link: '/achievements', isRead: true, createdAt: ago(1440) },
  ];
  for (const n of notifs) await store.notifications.insert(n);

  const acts = [
    { id: 'act_1', userId: 'user_001', squadId: 'squad_001', type: 'task_done', icon: 'CheckCircle', message: 'ByteBuilders completed task "User authentication setup"', createdAt: ago(120) },
    { id: 'act_2', userId: 'user_001', squadId: null, type: 'badge', icon: 'Award', message: 'Arjun Sharma earned the "Streak Master" badge!', createdAt: ago(240) },
    { id: 'act_3', userId: 'user_001', squadId: null, type: 'session', icon: 'Calendar', message: 'Mentor session with Rohan Kapoor confirmed for tomorrow', createdAt: ago(360) },
    { id: 'act_4', userId: 'user_004', squadId: 'squad_001', type: 'join', icon: 'UserPlus', message: 'Sneha Patel joined ByteBuilders', createdAt: ago(1440) },
    { id: 'act_5', userId: 'user_001', squadId: 'squad_001', type: 'project', icon: 'Folder', message: 'Project "SquadManager App" is actively in sprint review', createdAt: ago(1800) },
  ];
  for (const a of acts) await store.activities.insert(a);

  console.log('✅ SquadUp community seed data ready.');
}

/**
 * Ensures an admin account configured via ADMIN_EMAIL / ADMIN_PASSWORD exists and has role='admin'.
 */
async function ensureAdminAccount() {
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (!adminEmail) return null;

  const adminPassword = process.env.ADMIN_PASSWORD || '';
  const adminName = (process.env.ADMIN_NAME || 'SquadUp Admin').trim();
  const forceReset = process.env.ADMIN_RESET_PASSWORD === 'true';

  const existing = await store.users.findOne({ email: adminEmail });
  if (existing) {
    const patch = { role: 'admin', status: 'active', onboardingCompleted: true };
    if (adminPassword && (!existing.passwordHash || forceReset)) {
      patch.passwordHash = hashPassword(adminPassword);
    }
    await store.users.updateById(existing.id, patch);
    console.log(`🛡️ Admin account ready: ${adminEmail}`);
    return store.users.findById(existing.id);
  }

  if (!adminPassword || adminPassword.length < 8) {
    console.warn('⚠️ ADMIN_EMAIL is set but ADMIN_PASSWORD (min 8 chars) is missing; skipping admin creation.');
    return null;
  }

  const created = await store.users.insert({
    email: adminEmail,
    passwordHash: hashPassword(adminPassword),
    name: adminName,
    university: 'SquadUp Administration',
    bio: 'Platform Administrator',
    xp: 1000,
    weeklyXP: 0,
    level: 5,
    streak: 1,
    lastActiveDate: new Date().toISOString().split('T')[0],
    badges: [],
    onboardingCompleted: true,
    role: 'admin',
    status: 'active',
  });
  console.log(`🛡️ Admin account created: ${adminEmail}`);
  return created;
}

module.exports = {
  hashPassword,
  verifyPassword,
  seedIfEmpty,
  ensureAdminAccount,
};
