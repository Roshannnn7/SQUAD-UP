import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, Sun, Moon, Zap } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../ui/Avatar';

const navLinks = [
  { label: 'Features', href: '/#features' },
  { label: 'Squads', href: '/#squads' },
  { label: 'Mentors', href: '/#mentors' },
  { label: 'Community', href: '/#community' },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <nav className={`navbar ${scrolled ? 'scrolled' : ''}`}>
      <div style={{ maxWidth: 1280, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24 }}>
        {/* Logo */}
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
          <div style={{
            width: 30, height: 30,
            borderRadius: 7,
            background: 'var(--text-primary)',
            color: 'var(--bg-primary)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Zap size={15} fill="currentColor" />
          </div>
          <span style={{
            fontFamily: 'var(--font-heading)',
            fontWeight: 600,
            fontSize: '1.05rem',
            letterSpacing: '-0.02em',
            color: 'var(--text-primary)',
          }}>
            SquadUp
          </span>
        </Link>

        {/* Desktop Nav */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 1, justifyContent: 'center' }}
          className="hide-mobile"
        >
          {navLinks.map(link => (
            <a
              key={link.label}
              href={link.href}
              style={{
                padding: '6px 14px',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.875rem',
                fontWeight: 500,
                color: 'var(--text-secondary)',
                textDecoration: 'none',
                transition: 'color var(--transition-fast), background-color var(--transition-fast)',
              }}
              onMouseEnter={e => { e.target.style.color = 'var(--text-primary)'; e.target.style.background = 'var(--bg-tertiary)'; }}
              onMouseLeave={e => { e.target.style.color = 'var(--text-secondary)'; e.target.style.background = 'transparent'; }}
            >
              {link.label}
            </a>
          ))}
        </div>

        {/* Right Side */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            style={{
              width: 34, height: 34, borderRadius: 'var(--radius-md)',
              background: 'transparent', border: '1px solid var(--border-color)',
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: 'background-color var(--transition-fast)',
            }}
          >
            {theme === 'dark' ? <Sun size={15} color="var(--text-secondary)" /> : <Moon size={15} color="var(--text-secondary)" />}
          </button>

          {isAuthenticated ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                onClick={() => navigate('/dashboard')}
                className="btn btn-primary btn-sm"
              >
                Open App
              </button>
              <div style={{ cursor: 'pointer' }} onClick={() => navigate('/profile')}>
                <Avatar user={user} size={32} />
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }} className="hide-mobile">
              <Link to="/auth" state={{ mode: 'login' }} className="btn btn-ghost btn-sm" style={{ textDecoration: 'none' }}>
                Log in
              </Link>
              <Link to="/auth" state={{ mode: 'register' }} className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
                Get Started
              </Link>
            </div>
          )}

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            style={{
              display: 'none',
              width: 36, height: 36, borderRadius: 'var(--radius-md)',
              background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)',
              cursor: 'pointer', alignItems: 'center', justifyContent: 'center',
            }}
            className="show-mobile"
          >
            {mobileOpen ? <X size={18} color="var(--text-primary)" /> : <Menu size={18} color="var(--text-primary)" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            style={{
              marginTop: 12,
              background: 'var(--bg-secondary)',
              borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--border-color)',
              overflow: 'hidden',
              padding: 12,
            }}
          >
            {navLinks.map(link => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                style={{
                  display: 'block', padding: '10px 16px',
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--text-secondary)', textDecoration: 'none',
                  fontWeight: 500, marginBottom: 4,
                }}
              >
                {link.label}
              </a>
            ))}
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              {!isAuthenticated && (
                <>
                  <Link to="/auth" state={{ mode: 'login' }} className="btn btn-outline btn-sm" style={{ flex: 1, textDecoration: 'none' }} onClick={() => setMobileOpen(false)}>Log In</Link>
                  <Link to="/auth" state={{ mode: 'register' }} className="btn btn-primary btn-sm" style={{ flex: 1, textDecoration: 'none' }} onClick={() => setMobileOpen(false)}>Join Free</Link>
                </>
              )}
              {isAuthenticated && (
                <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => { navigate('/dashboard'); setMobileOpen(false); }}>Dashboard</button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        @media (max-width: 768px) {
          .hide-mobile { display: none !important; }
          .show-mobile { display: flex !important; }
        }
        @media (min-width: 769px) {
          .show-mobile { display: none !important; }
          .hide-mobile { display: flex !important; }
        }
      `}</style>
    </nav>
  );
}
