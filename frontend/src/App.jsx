import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './components/ui/Toast';
import { SocketProvider } from './context/SocketContext';
import { Zap, Home } from 'lucide-react';
import { lazy, Suspense } from 'react';
import SquadUpLogo from './components/ui/SquadUpLogo';

// Pages
import Landing from './pages/Landing';
import Auth from './pages/Auth';
import Onboarding from './pages/Onboarding';
import Dashboard from './pages/Dashboard';
import Forum from './pages/Forum';
import Messages from './pages/Messages';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import Schedule from './pages/Schedule';
import Hackathons from './pages/Hackathons';
import Resources from './pages/Resources';

// Lazy load pages
const Squads = lazy(() => import('./pages/Squads'));
const SquadDetail = lazy(() => import('./pages/SquadDetail'));
const Projects = lazy(() => import('./pages/Projects'));
const ProjectBoard = lazy(() => import('./pages/ProjectBoard'));
const Mentors = lazy(() => import('./pages/Mentors'));
const Achievements = lazy(() => import('./pages/Achievements'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Community = lazy(() => import('./pages/Community'));
const HackathonDetail = lazy(() => import('./pages/HackathonDetail'));
const Admin = lazy(() => import('./pages/Admin'));
const AdminSetup = lazy(() => import('./pages/AdminSetup'));

const PageLoader = () => (
  <div style={{
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    minHeight: '100vh', background: 'var(--bg-primary)', flexDirection: 'column', gap: 12
  }}>
    <SquadUpLogo size="lg" showWordmark={false} />
    <p style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-body)', fontSize: '0.88rem', fontWeight: 500 }}>Loading workspace...</p>
  </div>
);

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/auth" replace />;
  return children;
}

function AdminRoute({ children }) {
  const { isAuthenticated, loading, user } = useAuth();
  if (loading) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/auth" replace />;
  if (user?.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return children;
}

function NotFound() {
  return (
    <div style={{
      minHeight: '100vh', background: 'var(--bg-primary)',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 24
    }}>
      <div style={{ color: 'var(--text-muted)', marginBottom: 24, display: 'flex', justifyContent: 'center' }}>
        <Zap size={96} strokeWidth={1} />
      </div>
      <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: 'clamp(2rem, 5vw, 4rem)', color: 'var(--text-primary)', marginBottom: 12 }}>
        404 — Lost in Space
      </h1>
      <p style={{ color: 'var(--text-secondary)', fontSize: '1.1rem', marginBottom: 32, maxWidth: 480 }}>
        Looks like you drifted into the void. Squad Up is this way →
      </p>
      <a href="/" className="btn btn-primary btn-lg" style={{ textDecoration: 'none' }}>
        <Home size={16} /> Back to Home
      </a>
    </div>
  );
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Landing />} />
      <Route path="/auth" element={<Auth />} />
      <Route path="/admin-setup" element={
        <Suspense fallback={<PageLoader />}><AdminSetup /></Suspense>
      } />

      {/* Onboarding */}
      <Route path="/onboarding" element={
        <ProtectedRoute><Onboarding /></ProtectedRoute>
      } />

      {/* App Routes */}
      <Route path="/dashboard" element={
        <ProtectedRoute><Dashboard /></ProtectedRoute>
      } />
      <Route path="/discover" element={
        <ProtectedRoute>
          <Suspense fallback={<PageLoader />}><Community /></Suspense>
        </ProtectedRoute>
      } />
      <Route path="/squads" element={
        <ProtectedRoute>
          <Suspense fallback={<PageLoader />}><Squads /></Suspense>
        </ProtectedRoute>
      } />
      <Route path="/squads/:id" element={
        <ProtectedRoute>
          <Suspense fallback={<PageLoader />}><SquadDetail /></Suspense>
        </ProtectedRoute>
      } />
      <Route path="/projects" element={
        <ProtectedRoute>
          <Suspense fallback={<PageLoader />}><Projects /></Suspense>
        </ProtectedRoute>
      } />
      <Route path="/projects/:id" element={
        <ProtectedRoute>
          <Suspense fallback={<PageLoader />}><ProjectBoard /></Suspense>
        </ProtectedRoute>
      } />
      <Route path="/mentors" element={
        <ProtectedRoute>
          <Suspense fallback={<PageLoader />}><Mentors /></Suspense>
        </ProtectedRoute>
      } />
      <Route path="/mentors/:id" element={
        <ProtectedRoute>
          <Suspense fallback={<PageLoader />}><Mentors /></Suspense>
        </ProtectedRoute>
      } />
      <Route path="/achievements" element={
        <ProtectedRoute>
          <Suspense fallback={<PageLoader />}><Achievements /></Suspense>
        </ProtectedRoute>
      } />
      <Route path="/messages" element={
        <ProtectedRoute><Messages /></ProtectedRoute>
      } />
      <Route path="/forum" element={
        <ProtectedRoute><Forum /></ProtectedRoute>
      } />
      <Route path="/profile" element={
        <ProtectedRoute><Profile /></ProtectedRoute>
      } />
      <Route path="/profile/:id" element={
        <ProtectedRoute><Profile /></ProtectedRoute>
      } />
      <Route path="/settings" element={
        <ProtectedRoute><Settings /></ProtectedRoute>
      } />
      <Route path="/schedule" element={
        <ProtectedRoute><Schedule /></ProtectedRoute>
      } />
      <Route path="/hackathons" element={
        <ProtectedRoute><Hackathons /></ProtectedRoute>
      } />
      <Route path="/hackathons/:id" element={
        <ProtectedRoute>
          <Suspense fallback={<PageLoader />}><HackathonDetail /></Suspense>
        </ProtectedRoute>
      } />
      <Route path="/resources" element={
        <ProtectedRoute><Resources /></ProtectedRoute>
      } />
      <Route path="/notifications" element={
        <ProtectedRoute>
          <Suspense fallback={<PageLoader />}><Notifications /></Suspense>
        </ProtectedRoute>
      } />
      <Route path="/analytics" element={
        <ProtectedRoute>
          <Suspense fallback={<PageLoader />}><Analytics /></Suspense>
        </ProtectedRoute>
      } />
      <Route path="/admin" element={
        <AdminRoute>
          <Suspense fallback={<PageLoader />}><Admin /></Suspense>
        </AdminRoute>
      } />

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <SocketProvider>
              <AppRoutes />
            </SocketProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
