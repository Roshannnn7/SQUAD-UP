import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import { Skeleton } from '../components/ui/index';
import { Bell, CheckCheck, Trash2, Users, Zap, MessageSquare, Calendar, Trophy, Menu, Megaphone, AlertTriangle } from 'lucide-react';
import { communityService } from '../services/communityService';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../components/ui/Toast';

const ICON_MAP = {
  squad: Users,
  xp: Zap,
  mentor: Calendar,
  badge: Trophy,
  message: MessageSquare,
  forum: MessageSquare,
  hackathon: Trophy,
  announcement: Megaphone,
  warning: AlertTriangle,
};

const TYPE_COLORS = {
  squad: 'var(--primary)',
  xp: 'var(--secondary)',
  mentor: 'var(--accent-alt)',
  badge: '#FF9A00',
  message: '#A78BFA',
  forum: '#60A5FA',
  hackathon: '#F43F5E',
  announcement: 'var(--primary)',
  warning: 'var(--warning)',
};

export default function Notifications() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState('All');
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const { refreshCounts } = useSocket();
  const toast = useToast();
  const navigate = useNavigate();

  const FILTERS = ['All', 'Unread', 'Announcements', 'Squad', 'Mentor', 'XP & Badges'];

  const loadNotifications = useCallback(async () => {
    try {
      const res = await communityService.getNotifications();
      setNotifications(res.data || []);
      refreshCounts();
    } catch (err) {
      toast(err.message || 'Could not load notifications.', 'error');
    } finally {
      setLoading(false);
    }
  }, [refreshCounts, toast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markAllRead = async () => {
    try {
      await communityService.markAllNotificationsRead();
      setNotifications(n => n.map(item => ({ ...item, read: true })));
      refreshCounts();
    } catch (err) {
      toast(err.message || 'Could not mark notifications read.', 'error');
    }
  };

  const handleNotifClick = async (notif) => {
    if (!notif.read) {
      try {
        await communityService.markNotificationRead(notif.id);
        setNotifications(n => n.map(item => item.id === notif.id ? { ...item, read: true } : item));
        refreshCounts();
      } catch {
        // ignore
      }
    }
    if (notif.link) {
      navigate(notif.link);
    }
  };

  const deleteNotif = async (id) => {
    try {
      await communityService.deleteNotification(id);
      setNotifications(n => n.filter(item => item.id !== id));
      refreshCounts();
    } catch (err) {
      toast(err.message || 'Could not delete notification.', 'error');
    }
  };

  const filtered = notifications.filter(n => {
    if (activeFilter === 'All') return true;
    if (activeFilter === 'Unread') return !n.read;
    if (activeFilter === 'Announcements') return n.type === 'announcement' || n.type === 'warning';
    if (activeFilter === 'Squad') return n.type === 'squad';
    if (activeFilter === 'Mentor') return n.type === 'mentor';
    if (activeFilter === 'XP & Badges') return n.type === 'xp' || n.type === 'badge';
    return true;
  });

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="dashboard-layout">
      <div className="hide-mobile"><Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} /></div>
      <div className="show-mobile"><Sidebar isOpen={sidebarMobileOpen} onToggle={() => setSidebarMobileOpen(o => !o)} isMobile /></div>

      <main className={`dashboard-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`} style={{ paddingBottom: 80 }}>
        <div className="show-mobile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <button onClick={() => setSidebarMobileOpen(true)} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 8, padding: 8, cursor: 'pointer', display: 'flex' }}>
            <Menu size={20} color="var(--text-primary)" />
          </button>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: 'var(--text-primary)' }}>Notifications</span>
          <div style={{ width: 36 }} />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.75rem', color: 'var(--text-primary)' }}>
              Notifications
            </h1>
            {unreadCount > 0 && (
              <span style={{ background: 'var(--primary)', color: '#fff', width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.85rem' }}>
                {unreadCount}
              </span>
            )}
          </div>
          <button onClick={markAllRead} className="btn btn-ghost" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem' }}>
            <CheckCheck size={16} /> Mark all as read
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 24, background: 'var(--bg-secondary)', padding: 4, borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', width: 'fit-content', overflowX: 'auto' }} className="no-scrollbar">
          {FILTERS.map(f => (
            <button key={f} onClick={() => setActiveFilter(f)} style={{
              padding: '8px 20px', borderRadius: 'var(--radius-md)', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem',
              background: activeFilter === f ? 'var(--primary)' : 'transparent',
              color: activeFilter === f ? '#fff' : 'var(--text-secondary)',
              whiteSpace: 'nowrap'
            }}>{f}</button>
          ))}
        </div>

        {loading ? (
          <Skeleton height={300} borderRadius={20} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 760 }}>
            <AnimatePresence>
              {filtered.map((notif, i) => {
                const Icon = ICON_MAP[notif.type] || Bell;
                return (
                  <motion.div
                    key={notif.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20, height: 0 }}
                    transition={{ delay: i * 0.02 }}
                    onClick={() => handleNotifClick(notif)}
                    style={{
                      background: notif.read ? 'var(--bg-secondary)' : 'rgba(108, 99, 255, 0.06)',
                      border: `1px solid ${notif.read ? 'var(--border-color)' : 'rgba(108, 99, 255, 0.25)'}`,
                      borderLeft: `4px solid ${notif.read ? 'var(--border-color)' : TYPE_COLORS[notif.type] || 'var(--primary)'}`,
                      borderRadius: 'var(--radius-lg)',
                      padding: '16px 20px',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 16,
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{
                      width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                      background: `${TYPE_COLORS[notif.type] || 'var(--primary)'}20`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: TYPE_COLORS[notif.type] || 'var(--primary)'
                    }}>
                      <Icon size={18} />
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                        <div>
                          <h4 style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: 4 }}>
                            {notif.title}
                          </h4>
                          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 0 }}>{notif.description}</p>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                          {!notif.read && (
                            <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--primary)' }} />
                          )}
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{notif.time}</span>
                          <button
                            onClick={(e) => { e.stopPropagation(); deleteNotif(notif.id); }}
                            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4 }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {filtered.length === 0 && (
              <div style={{ textAlign: 'center', padding: '60px 24px', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-xl)', border: '1px solid var(--border-color)' }}>
                <Bell size={48} color="var(--text-muted)" style={{ margin: '0 auto 16px' }} />
                <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.25rem', marginBottom: 8 }}>All caught up!</h3>
                <p style={{ color: 'var(--text-muted)' }}>No notifications to show.</p>
              </div>
            )}
          </div>
        )}
      </main>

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
    </div>
  );
}
