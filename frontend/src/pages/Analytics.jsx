import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import Sidebar from '../components/layout/Sidebar';
import { ProgressBar, ProgressRing, Skeleton } from '../components/ui/index';
import { TrendingUp, Zap, CheckSquare, Users, Code, Star, Calendar, Menu } from 'lucide-react';
import { userService } from '../services/userService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';

export default function Analytics() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  const { user } = useAuth();
  const toast = useToast();

  useEffect(() => {
    userService.getMyAnalytics()
      .then(setAnalytics)
      .catch(err => toast(err.message || 'Could not load analytics.', 'error'))
      .finally(() => setLoading(false));
  }, [toast]);

  const xpHistory = analytics?.xpHistory || [];
  const maxXP = Math.max(10, ...xpHistory.map(d => d.xp));
  const totalWeekXP = xpHistory.reduce((sum, d) => sum + d.xp, 0);

  const STATS = analytics ? [
    { label: 'Tasks Completed', value: analytics.stats.tasksCompleted, icon: CheckSquare, color: 'var(--success)' },
    { label: 'Community Contributions', value: analytics.stats.squadContributions, icon: Users, color: 'var(--primary-light)' },
    { label: 'Mentor Sessions', value: analytics.stats.mentorSessions, icon: Calendar, color: 'var(--secondary)' },
    { label: 'Avg. Session Rating', value: analytics.stats.avgRating, icon: Star, color: 'var(--warning)' },
  ] : [];

  return (
    <div className="dashboard-layout">
      <div className="hide-mobile"><Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} /></div>
      <div className="show-mobile"><Sidebar isOpen={sidebarMobileOpen} onToggle={() => setSidebarMobileOpen(o => !o)} isMobile /></div>

      <main className={`dashboard-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`} style={{ paddingBottom: 80 }}>
        <div className="show-mobile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <button onClick={() => setSidebarMobileOpen(true)} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 8, padding: 8, cursor: 'pointer', display: 'flex' }}>
            <Menu size={20} color="var(--text-primary)" />
          </button>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: 'var(--text-primary)' }}>Analytics</span>
          <div style={{ width: 36 }} />
        </div>

        <div style={{ marginBottom: 32 }}>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.75rem', color: 'var(--text-primary)', marginBottom: 4 }}>
            My Analytics
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Live growth metrics computed from your tasks, squads, forum posts, and mentor sessions.</p>
        </div>

        {loading || !user || !analytics ? (
          <Skeleton height={420} borderRadius={20} />
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 32 }}>
              {STATS.map((stat, i) => {
                const Icon = stat.icon;
                return (
                  <motion.div key={i} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="card" style={{ padding: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 8 }}>{stat.label}</p>
                        <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.8rem', color: 'var(--text-primary)', marginBottom: 4 }}>{stat.value}</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: 'var(--secondary)' }}>
                          <TrendingUp size={13} /> Live tracked
                        </div>
                      </div>
                      <div style={{ width: 48, height: 48, borderRadius: 12, background: 'var(--bg-tertiary)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border-color)' }}>
                        <Icon size={20} color={stat.color} />
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 24, marginBottom: 24 }}>
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                  <div>
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.15rem', marginBottom: 4 }}>XP Earned (Last 7 Days)</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>7-Day Total: <strong style={{ color: 'var(--primary-light)' }}>{totalWeekXP} XP</strong></p>
                  </div>
                  <Zap size={24} color="var(--secondary)" />
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 160, paddingBottom: 8 }}>
                  {xpHistory.map((d, i) => (
                    <div key={d.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontWeight: 700 }}>{d.xp}</span>
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${Math.max(4, (d.xp / maxXP) * 100)}%` }}
                        transition={{ delay: i * 0.06, duration: 0.4 }}
                        style={{
                          width: '100%', borderRadius: '6px 6px 4px 4px',
                          background: i === xpHistory.length - 1
                            ? 'linear-gradient(180deg, var(--primary), var(--primary-dark))'
                            : 'linear-gradient(180deg, rgba(108,99,255,0.5), rgba(108,99,255,0.2))',
                        }}
                      />
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>{d.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, background: 'linear-gradient(135deg, var(--bg-secondary), var(--bg-tertiary))' }}>
                <ProgressRing
                  value={user.xp}
                  max={user.xpToNext}
                  size={140}
                  strokeWidth={10}
                  color="var(--primary)"
                  label={`Lvl ${user.level}`}
                  sublabel={user.levelName}
                />
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.4rem', color: 'var(--text-primary)', marginBottom: 4 }}>{user.xp.toLocaleString()} XP</div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{Math.max(0, user.xpToNext - user.xp)} XP to Level {user.level + 1}</div>
                </div>
                <div style={{ display: 'flex', gap: 16, paddingTop: 16, borderTop: '1px solid var(--border-color)', width: '100%', justifyContent: 'space-around' }}>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontWeight: 800, fontSize: '1.2rem', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                      <Zap size={16} fill="var(--accent)" color="var(--accent)" /> {user.streak}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Day Streak</div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontWeight: 800, fontSize: '1.2rem', color: 'var(--secondary)' }}>+{user.weeklyXP}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Weekly XP</div>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 24 }}>
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                  <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.15rem' }}>Skill Breakdown</h3>
                  <Code size={22} color="var(--primary)" />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  {(analytics.skillProgress || []).length === 0 && (
                    <p style={{ color: 'var(--text-muted)' }}>Add skills in your profile to see them here.</p>
                  )}
                  {(analytics.skillProgress || []).map((skill) => (
                    <div key={skill.name}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>{skill.name}</span>
                        <span style={{ fontSize: '0.85rem', fontWeight: 700, color: skill.color }}>{skill.progress}%</span>
                      </div>
                      <ProgressBar value={skill.progress} color={skill.color} height={8} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                  <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.15rem' }}>Squad Contributions</h3>
                  <Users size={22} color="var(--secondary)" />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {(analytics.squadContributions || []).length === 0 && (
                    <p style={{ color: 'var(--text-muted)' }}>Join a squad to track collaborative contributions.</p>
                  )}
                  {(analytics.squadContributions || []).map((squad) => (
                    <div key={squad.id} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 16px', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)' }}>
                      <div style={{ width: 40, height: 40, borderRadius: 10, background: squad.coverColor, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1rem', color: '#fff', flexShrink: 0 }}>
                        {squad.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: 4 }}>{squad.name}</div>
                        <ProgressBar value={squad.contributionPct} color={squad.coverColor} height={5} />
                      </div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', flexShrink: 0 }}>{squad.contributionPct}%</div>
                    </div>
                  ))}

                  <div style={{ marginTop: 8, padding: '16px', background: 'rgba(108,99,255,0.08)', borderRadius: 'var(--radius-lg)', border: '1px solid rgba(108,99,255,0.15)', textAlign: 'center' }}>
                    <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.5rem', color: 'var(--primary)', marginBottom: 4 }}>{analytics.stats.completionRate}%</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Task Completion Rate</div>
                  </div>
                </div>
              </div>
            </div>
          </>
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
