# Squad Up v2 — Backend API

This is the backend service for Squad Up, built with Node.js, Express, MongoDB, and Firebase Auth.

## Features
- **Express API** handling REST endpoints for Users, Squads, and Projects.
- **MongoDB Atlas** for scalable document storage (via Mongoose).
- **Firebase Admin SDK** for validating authentication tokens from the frontend.
- **Socket.io** integration for real-time chat, typing indicators, and presence.

## Setup Instructions

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Environment Variables**
   Create a `.env` file in the `backend` directory based on `.env.example`:
   ```env
   PORT=5000
   MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/squadup?retryWrites=true&w=majority
   FRONTEND_URL=http://localhost:5173
   FIREBASE_PROJECT_ID=your-project-id
   FIREBASE_CLIENT_EMAIL=your-client-email
   FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
   ```

3. **Run the Server**
   For development (auto-restarts with nodemon):
   ```bash
   npm run start
   ```
   *Note: Ensure you add `"start": "nodemon server.js"` to your `package.json` scripts, or run `npx nodemon server.js` directly.*

## Architecture
- `server.js` - Main entry point and Express/Socket.io setup.
- `src/config/db.js` - Database connection logic.
- `src/models/` - Mongoose schemas (User, Squad, Project).
- `src/routes/` - Express routers for API endpoints.
- `src/middleware/` - Express middleware (e.g., `auth.js` for token verification).
- `src/socket/` - Socket.io event handlers for real-time features.
