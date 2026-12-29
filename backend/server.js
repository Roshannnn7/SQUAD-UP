require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const http = require('http');
const { Server } = require('socket.io');
const { connectDB, isMongoConnected } = require('./src/config/db');
const { seedIfEmpty, ensureAdminAccount } = require('./src/db/seed');
const { setupSocketHandlers } = require('./src/socket/events');

const app = express();
const server = http.createServer(app);

// Support comma-separated FRONTEND_URL(s) for Vercel previews + local dev
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

const corsOrigin = (origin, callback) => {
  if (!origin) return callback(null, true);
  if (
    allowedOrigins.includes(origin) ||
    origin.startsWith('http://localhost:') ||
    origin.startsWith('http://127.0.0.1:')
  ) {
    return callback(null, true);
  }
  return callback(null, false);
};

app.use(cors({ origin: corsOrigin, credentials: true }));

// Git Smart HTTP endpoints receive raw/gzip git packfile streams before JSON parser
app.use('/git', require('./src/routes/gitHttp'));

app.use(express.json({ limit: '8mb' }));
app.use(morgan('dev'));

const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true,
  },
});

app.set('io', io);
setupSocketHandlers(io);

// Health Check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'Squad Up API is running',
    database: isMongoConnected() ? 'mongodb' : 'local',
  });
});

// API Routes
app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/users', require('./src/routes/users'));
app.use('/api/squads', require('./src/routes/squads'));
app.use('/api/projects', require('./src/routes/projects'));
app.use('/api/mentors', require('./src/routes/mentors'));
app.use('/api/forum', require('./src/routes/forum'));
app.use('/api/messages', require('./src/routes/messages'));
app.use('/api/admin', require('./src/routes/admin'));
app.use('/api', require('./src/routes/community'));

// JSON 404 for unknown API routes
app.use('/api', (req, res) => {
  res.status(404).json({ success: false, error: 'API endpoint not found.' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, error: err.message || 'Server Error' });
});

const PORT = process.env.PORT || 5000;

async function startServer() {
  await connectDB();
  await seedIfEmpty();
  await ensureAdminAccount();
  server.listen(PORT, () => {
    console.log(`🚀 Squad Up API running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
