import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Home, Users, FolderOpen, Brain, Trophy, MessageCircle,
  Calendar, BookOpen, Settings, LogOut, ChevronLeft, ChevronRight,
  Zap, Sun, Moon, Bell, Swords, BarChart2, MessageSquare, UserCircle, Compass
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useSocket } from '../../context/SocketContext';
import Avatar from '../ui/Avatar';
import { ProgressBar } from '../ui/index';

export default function Sidebar({ isOpen, onToggle, isMobile = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { counts } = useSocket();
  const collapsed = !isOpen;

  const squadCount = user?.squads?.length || 0;

  const navGroups = [
    {
      label: 'Workspace',
      items: [
        { path: '/dashboard', icon: Home, label: 'Home' },
        { path: '/discover', icon: Compass, label: 'Community' },
        { path: '/squads', icon: Users, label: 'Squads', badge: squadCount > 0 ? squadCount : null },
        { path: '/projects', icon: FolderOpen, label: 'Projects' },
        { path: '/schedule', icon: Calendar, label: 'Schedule' },
      ],
    },
    {
      label: 'Collaborate',
      items: [
        { path: '/mentors', icon: Brain, label: 'Mentors' },
        { path: '/messages', icon: MessageCircle, label: 'Messages', badge: counts.messages > 0 ? counts.messages : null, badgeColor: 'var(--primary)' },
        { path: '/forum', icon: MessageSquare, label: 'Forum' },
        { path: '/hackathons', icon: Swords, label: 'Hackathons' },
        { path: '/resources', icon: BookOpen, label: 'Resources' },
      ],
    },
    {
      label: 'Account',
      items: [
        { path: '/achievements', icon: Trophy, label: 'Achievements' },
        { path: '/analytics', icon: BarChart2, label: 'Analytics' },
        { path: '/notifications', icon: Bell, label: 'Notifications', badge: counts.notifications > 0 ? counts.notifications : null, badgeColor: 'var(--accent)' },
        { path: '/profile', icon: UserCircle, label: 'Profile' },
      ],
    },
  ];

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <>
      {isMobile && isOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 49, backdropFilter: 'blur(4px)' }}
          onClick={onToggle}
        />
      )}

      <motion.aside
        className={`sidebar ${collapsed && !isMobile ? 'collapsed' : ''}`}
        animate={{ width: collapsed && !isMobile ? 68 : 244 }}
        style={isMobile ? { transform: isOpen ? 'translateX(0)' : 'translateX(-100%)', transition: 'transform 0.25s ease', width: 244 } : {}}
        transition={{ type: 'spring', stiffness: 420, damping: 38 }}
      >
        {/* Brand Header */}
        <div style={{
          padding: collapsed && !isMobile ? '14px 12px' : '14px 16px',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed && !isMobile ? 'center' : 'space-between',
          gap: 8,
        }}>
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 9, textDecoration: 'none', overflow: 'hidden' }}>
            <div style={{
              width: 26, height: 26, borderRadius: 6,
              background: 'var(--text-primary)',
              color: 'var(--bg-primary)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0,
            }}>
              <Zap size={13} fill="currentColor" />
            </div>
            {(!collapsed || isMobile) && (
              <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '0.98rem', letterSpacing: '-0.02em', color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                SquadUp
              </span>
            )}
          </Link>
          {!isMobile && (
            <button
              onClick={onToggle}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              style={{
                width: 24, height: 24, borderRadius: 6,
                background: 'transparent', border: '1px solid var(--border-color)',
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {collapsed ? <ChevronRight size={13} color="var(--text-muted)" /> : <ChevronLeft size={13} color="var(--text-muted)" />}
            </button>
          )}
        </div>

        {/* User Profile Compact */}
        {(!collapsed || isMobile) && user && (
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, cursor: 'pointer' }} onClick={() => navigate('/profile')}>
              <Avatar user={user} size={32} showOnline isOnline />
              <div style={{ overflow: 'hidden', flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.name}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.university || 'Community Builder'}</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
                Level {user.level} · {user.levelName}
              </span>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{user.xp}/{user.xpToNext}</span>
            </div>
            <ProgressBar value={user.xp} max={user.xpToNext} height={3} />
          </div>
        )}

        {/* Grouped Navigation */}
        <nav style={{ flex: 1, padding: '8px 0 12px', overflowY: 'auto' }}>
          {navGroups.map((group, gi) => (
            <div key={group.label} style={{ marginTop: gi === 0 ? 2 : 12 }}>
              {(!collapsed || isMobile) && (
                <div style={{
                  padding: '4px 20px 5px',
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: 'var(--text-muted)',
                }}>
                  {group.label}
                </div>
              )}
              {group.items.map(item => {
                const isActive = item.path === '/profile'
                  ? location.pathname === '/profile'
                  : location.pathname === item.path || location.pathname.startsWith(item.path + '/');
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={isMobile ? onToggle : undefined}
                    className={`sidebar-nav-item ${isActive ? 'active' : ''}`}
                    title={collapsed && !isMobile ? item.label : undefined}
                    style={{ justifyContent: collapsed && !isMobile ? 'center' : 'flex-start' }}
                  >
                    <div style={{ position: 'relative', flexShrink: 0, display: 'flex', alignItems: 'center' }}>
                      <Icon size={16} strokeWidth={isActive ? 2.1 : 1.75} color={isActive ? 'var(--primary)' : 'currentColor'} />
                      {item.badge && collapsed && !isMobile && (
                        <span style={{
                          position: 'absolute', top: -5, right: -6,
                          background: item.badgeColor || 'var(--primary)',
                          color: '#fff', fontSize: '0.58rem', fontWeight: 700,
                          width: 13, height: 13, borderRadius: '50%',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>{item.badge}</span>
                      )}
                    </div>
                    {(!collapsed || isMobile) && (
                      <>
                        <span style={{ flex: 1 }}>{item.label}</span>
                        {item.badge && (
                          <span style={{
                            background: 'var(--bg-primary)',
                            border: '1px solid var(--border-color)',
                            color: item.badgeColor || 'var(--text-secondary)',
                            fontSize: '0.7rem', fontWeight: 600,
                            fontFamily: 'var(--font-mono)',
                            padding: '0 6px', borderRadius: 5, minWidth: 20,
                            textAlign: 'center', lineHeight: '18px',
                          }}>{item.badge}</span>
                        )}
                      </>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Actions */}
        <div style={{ padding: '10px 0 12px', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Link
            to="/settings"
            className={`sidebar-nav-item ${location.pathname === '/settings' ? 'active' : ''}`}
            style={{ justifyContent: collapsed && !isMobile ? 'center' : 'flex-start' }}
          >
            <Settings size={16} strokeWidth={1.75} />
            {(!collapsed || isMobile) && <span>Settings</span>}
          </Link>

          <button
            onClick={toggleTheme}
            className="sidebar-nav-item"
            style={{
              background: 'none', border: 'none', cursor: 'pointer', width: 'calc(100% - 20px)',
              justifyContent: collapsed && !isMobile ? 'center' : 'flex-start',
            }}
          >
            {theme === 'dark' ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
            {(!collapsed || isMobile) && <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>}
          </button>

          <button
            onClick={handleLogout}
            className="sidebar-nav-item"
            style={{
              background: 'none', border: 'none', cursor: 'pointer', width: 'calc(100% - 20px)',
              color: 'var(--text-muted)',
              justifyContent: collapsed && !isMobile ? 'center' : 'flex-start',
            }}
          >
            <LogOut size={16} strokeWidth={1.75} />
            {(!collapsed || isMobile) && <span>Sign out</span>}
          </button>
        </div>
      </motion.aside>
    </>
  );
}
