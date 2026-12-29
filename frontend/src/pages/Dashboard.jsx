import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Avatar, { AvatarStack } from '../components/ui/Avatar';
import { ProgressBar, Skeleton } from '../components/ui/index';
import {
  Plus, Compass, Brain, FolderPlus, Trophy,
  Flame, ArrowRight, Clock, CheckCircle,
  Zap, Calendar, Users, ChevronRight, Menu,
  UserPlus, Folder, Award
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { userService } from '../services/userService';
import { squadService } from '../services/squadService';

const IconMap = {
  CheckCircle,
  Award,
  Calendar,
  UserPlus,
  Folder,
  Zap,
  Users,
  Trophy,
};

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

const quickActions = [
  { icon: Compass, label: 'Find a squad', desc: 'Browse teams matched to your stack', link: '/squads' },
  { icon: Brain, label: 'Book a mentor', desc: 'Schedule 1:1 technical guidance', link: '/mentors' },
  { icon: FolderPlus, label: 'Open projects', desc: 'Track tasks on shared kanban boards', link: '/projects' },
  { icon: Trophy, label: 'Leaderboard', desc: 'View community rankings and milestones', link: '/achievements' },
];

export default function Dashboard() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const { user: authUser, refreshUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState(null);

  const loadDashboard = useCallback(async () => {
    try {
      const dash = await userService.getDashboard();
      setData(dash);
    } catch (err) {
      toast(err.message || 'Could not load dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleJoinSquad = async (squadId) => {
    setJoiningId(squadId);
    try {
      await squadService.join(squadId);
      toast('Joined squad! +30 XP earned', 'success');
      await refreshUser();
      await loadDashboard();
      navigate(`/squads/${squadId}`);
    } catch (err) {
      toast(err.message || 'Unable to join squad.', 'error');
    } finally {
      setJoiningId(null);
    }
  };

  const user = data?.user || authUser;
  const greeting = getGreeting();
  const xpToNextLevel = user ? Math.max(0, user.xpToNext - user.xp) : 0;

  return (
    <div className="dashboard-layout">
      <div className="hide-mobile">
        <Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} />
      </div>
      <div className="show-mobile">
        <Sidebar isOpen={sidebarMobileOpen} onToggle={() => setSidebarMobileOpen(o => !o)} isMobile />
      </div>

      <main className={`dashboard-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`} style={{ paddingBottom: 56 }}>
        <div className="show-mobile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <button onClick={() => setSidebarMobileOpen(true)} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 6, padding: 8, cursor: 'pointer', display: 'flex' }}>
            <Menu size={18} color="var(--text-primary)" />
          </button>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, color: 'var(--text-primary)' }}>Home</span>
          <Avatar user={user} size={30} />
        </div>

        {loading || !user ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Skeleton height={88} borderRadius={10} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
              {[1, 2, 3, 4].map(i => <Skeleton key={i} height={96} borderRadius={10} />)}
            </div>
            <Skeleton height={200} borderRadius={10} />
          </div>
        ) : (
          <div>
            {/* Overview Header */}
            <div style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 16,
              paddingBottom: 20,
              marginBottom: 22,
              borderBottom: '1px solid var(--border-color)',
            }}>
              <div>
                <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.55rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                  {greeting}, {user.name.split(' ')[0]}
                </h1>
                <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  <span>Level {user.level} · {user.levelName}</span>
                  <span>·</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Flame size={13} color="var(--text-secondary)" />
                    {user.streak}-day streak
                  </span>
                  <span>·</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
                    {user.weeklyXP} XP this week ({xpToNextLevel} XP to Level {user.level + 1})
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 140 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 4, fontFamily: 'var(--font-mono)' }}>
                    <span>{user.xp} XP</span>
                    <span>{user.xpToNext}</span>
                  </div>
                  <ProgressBar value={user.xp} max={user.xpToNext} height={4} />
                </div>
                <Link to="/squads?create=1" className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
                  <Plus size={14} /> New Squad
                </Link>
              </div>
            </div>

            {/* Quick Navigation Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12, marginBottom: 28 }}>
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <Link key={action.label} to={action.link} style={{ textDecoration: 'none' }}>
                    <div
                      className="card"
                      style={{
                        padding: '16px 18px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 12,
                        height: '100%',
                      }}
                    >
                      <div style={{
                        width: 34, height: 34, borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-tertiary)',
                        border: '1px solid var(--border-color)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexShrink: 0,
                      }}>
                        <Icon size={16} color="var(--text-primary)" strokeWidth={1.75} />
                      </div>
                      <div>
                        <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)', marginBottom: 2 }}>{action.label}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>{action.desc}</div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>

            {/* Recommended Squads */}
            {data.recommendedSquads?.length > 0 && (
              <div style={{ marginBottom: 28 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                  <div>
                    <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.05rem', color: 'var(--text-primary)' }}>Recommended Squads</h2>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Matched from your listed skills and interests</p>
                  </div>
                  <Link to="/squads" style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 4 }}>
                    View all <ArrowRight size={13} />
                  </Link>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
                  {data.recommendedSquads.map((squad) => (
                    <div
                      key={squad.id}
                      className="card"
                      style={{
                        padding: 18,
                        display: 'flex',
                        flexDirection: 'column',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <div style={{
                          width: 36, height: 36, borderRadius: 'var(--radius-sm)',
                          background: 'var(--bg-tertiary)',
                          border: '1px solid var(--border-color)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', fontSize: '0.82rem',
                        }}>
                          {squad.name.slice(0, 2).toUpperCase()}
                        </div>
                        <span style={{
                          background: 'var(--bg-tertiary)', color: 'var(--text-secondary)',
                          border: '1px solid var(--border-color)',
                          fontSize: '0.72rem', fontWeight: 500, fontFamily: 'var(--font-mono)',
                          padding: '2px 8px', borderRadius: 'var(--radius-sm)',
                        }}>
                          {squad.matchScore}% match
                        </span>
                      </div>

                      <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: 4 }}>{squad.name}</h3>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 12, lineHeight: 1.45, flex: 1 }}>{squad.tagline}</p>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 14 }}>
                        {squad.techStack.slice(0, 3).map(tag => (
                          <span key={tag} className="skill-tag" style={{ fontSize: '0.72rem', padding: '2px 7px' }}>{tag}</span>
                        ))}
                      </div>

                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          onClick={() => handleJoinSquad(squad.id)}
                          disabled={joiningId === squad.id}
                          className="btn btn-primary btn-sm"
                          style={{ flex: 1 }}
                        >
                          {joiningId === squad.id ? 'Joining...' : 'Join'}
                        </button>
                        <Link to={`/squads/${squad.id}`} className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
                          View
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Two Column: Sessions + Activity */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16, marginBottom: 28 }}>
              <div className="card" style={{ padding: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                  <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)' }}>Upcoming Sessions</h2>
                  <Link to="/schedule" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textDecoration: 'none' }}>Schedule →</Link>
                </div>

                {data.upcomingSessions?.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {data.upcomingSessions.map(session => (
                      <div key={session.id} style={{
                        background: 'var(--bg-primary)',
                        borderRadius: 'var(--radius-md)',
                        padding: '12px 14px',
                        border: '1px solid var(--border-color)',
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                          <Avatar user={session.mentor} size={30} />
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-primary)' }}>{session.mentor.name}</div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{session.mentor.company}</div>
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div>
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 500, background: 'var(--bg-tertiary)', padding: '2px 7px', borderRadius: 4, border: '1px solid var(--border-color)' }}>{session.type}</span>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 4 }}>
                              <Clock size={11} style={{ display: 'inline', marginRight: 4 }} />{session.date} · {session.time}
                            </div>
                          </div>
                          <Link to="/mentors" className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>Details</Link>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '24px 0' }}>
                    <Brain size={24} color="var(--text-muted)" style={{ marginBottom: 8 }} />
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', marginBottom: 8 }}>No upcoming sessions booked.</p>
                    <Link to="/mentors" style={{ color: 'var(--primary)', textDecoration: 'none', fontSize: '0.84rem', fontWeight: 500 }}>Browse mentors →</Link>
                  </div>
                )}
              </div>

              <div className="card" style={{ padding: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                  <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)' }}>Recent Activity</h2>
                  <Link to="/notifications" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textDecoration: 'none' }}>All activity →</Link>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                  {data.activities?.map((activity, i) => {
                    const Icon = IconMap[activity.icon] || Zap;
                    return (
                      <div key={activity.id} style={{
                        display: 'flex', gap: 10, padding: '10px 0',
                        borderBottom: i < data.activities.length - 1 ? '1px solid var(--border-color)' : 'none',
                      }}>
                        <div style={{
                          width: 30, height: 30, borderRadius: 'var(--radius-sm)', flexShrink: 0,
                          background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          <Icon size={14} color="var(--text-secondary)" />
                        </div>
                        <div style={{ flex: 1 }}>
                          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>{activity.message}</p>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{activity.time}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* My Active Squads */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.05rem', color: 'var(--text-primary)' }}>Your Squads</h2>
                <Link to="/squads" style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 4 }}>
                  Explore all <ArrowRight size={13} />
                </Link>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 14 }}>
                {(data.mySquads || []).map((squad) => (
                  <Link key={squad.id} to={`/squads/${squad.id}`} style={{ textDecoration: 'none' }}>
                    <div className="card" style={{ padding: 18, cursor: 'pointer', height: '100%' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                        <div style={{
                          width: 38, height: 38, borderRadius: 'var(--radius-sm)',
                          background: 'var(--bg-tertiary)',
                          border: '1px solid var(--border-color)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-primary)', fontFamily: 'var(--font-mono)',
                        }}>
                          {squad.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '0.94rem', color: 'var(--text-primary)', marginBottom: 2 }}>{squad.name}</h3>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--secondary)' }} />
                            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{squad.status} · {squad.lastActive}</span>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 5, marginBottom: 14, flexWrap: 'wrap' }}>
                        {squad.techStack.slice(0, 3).map(tag => (
                          <span key={tag} className="skill-tag" style={{ fontSize: '0.72rem', padding: '2px 7px' }}>{tag}</span>
                        ))}
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <AvatarStack users={squad.members} size={24} max={4} />
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                            {squad.projects} projects
                          </span>
                          <ChevronRight size={14} color="var(--text-muted)" />
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}

                <Link to="/squads?create=1" style={{ textDecoration: 'none' }}>
                  <div style={{
                    background: 'transparent',
                    border: '1px dashed var(--border-color)',
                    borderRadius: 'var(--radius-lg)',
                    padding: 20,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: 136,
                    height: '100%',
                  }}>
                    <Plus size={20} color="var(--text-secondary)" style={{ marginBottom: 6 }} />
                    <span style={{ fontWeight: 500, color: 'var(--text-primary)', fontSize: '0.88rem' }}>Create New Squad</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>Start a team workspace</span>
                  </div>
                </Link>
              </div>
            </div>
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
