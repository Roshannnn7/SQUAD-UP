import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Avatar from '../components/ui/Avatar';
import { ProgressRing, Skeleton } from '../components/ui/index';
import {
  Trophy, Star, Zap, Flame, Lock, ChevronRight, Medal,
  CheckCircle, Users, FolderPlus, Check, Users2, BookOpen, Search,
  MessageSquare, Code, Briefcase, Crown, Shield, Award, Globe, Menu
} from 'lucide-react';
import { userService } from '../services/userService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';

const IconMap = {
  Trophy, Star, Zap, Flame, Lock, ChevronRight, Medal,
  CheckCircle, Users, FolderPlus, Check, Users2, BookOpen, Search,
  MessageSquare, Code, Briefcase, Crown, Shield, Award, Globe
};

export default function Achievements() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('badges');
  const [leaderboardTime, setLeaderboardTime] = useState('all'); // weekly | all
  const [badges, setBadges] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [totalBuilders, setTotalBuilders] = useState(0);
  const [loading, setLoading] = useState(true);

  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const loadData = useCallback(async () => {
    try {
      const [badgeList, lbRes] = await Promise.all([
        userService.getMyBadges(),
        userService.getLeaderboard(leaderboardTime),
      ]);
      setBadges(badgeList);
      setLeaderboard(lbRes.data || []);
      setTotalBuilders(lbRes.totalBuilders || (lbRes.data || []).length);
    } catch (err) {
      toast(err.message || 'Could not load achievements.', 'error');
    } finally {
      setLoading(false);
    }
  }, [leaderboardTime, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const unlockedCount = badges.filter(b => b.unlocked).length;
  const myEntry = leaderboard.find(r => r.isCurrentUser);

  return (
    <div className="dashboard-layout">
      <div className="hide-mobile"><Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} /></div>
      <div className="show-mobile"><Sidebar isOpen={sidebarMobileOpen} onToggle={() => setSidebarMobileOpen(o => !o)} isMobile /></div>

      <main className={`dashboard-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`} style={{ paddingBottom: 80 }}>
        <div className="show-mobile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <button onClick={() => setSidebarMobileOpen(true)} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 8, padding: 8, cursor: 'pointer', display: 'flex' }}>
            <Menu size={20} color="var(--text-primary)" />
          </button>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: 'var(--text-primary)' }}>Achievements</span>
          <div style={{ width: 36 }} />
        </div>

        <div style={{ marginBottom: 32 }}>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.75rem', color: 'var(--text-primary)', marginBottom: 8 }}>Achievements</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>Earn XP from real community activity, unlock badges, and climb the leaderboard.</p>
        </div>

        <div style={{ display: 'flex', gap: 12, marginBottom: 32, borderBottom: '1px solid var(--border-color)', paddingBottom: 16 }}>
          <button
            onClick={() => setActiveTab('badges')}
            style={{
              padding: '10px 24px', borderRadius: 'var(--radius-full)', border: 'none', cursor: 'pointer',
              background: activeTab === 'badges' ? 'var(--primary)' : 'transparent',
              color: activeTab === 'badges' ? '#fff' : 'var(--text-secondary)',
              fontWeight: 700, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 8
            }}
          >
            <Medal size={18} /> Badges Collection
          </button>
          <button
            onClick={() => setActiveTab('leaderboard')}
            style={{
              padding: '10px 24px', borderRadius: 'var(--radius-full)', border: 'none', cursor: 'pointer',
              background: activeTab === 'leaderboard' ? 'var(--primary)' : 'transparent',
              color: activeTab === 'leaderboard' ? '#fff' : 'var(--text-secondary)',
              fontWeight: 700, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 8
            }}
          >
            <Trophy size={18} /> XP Leaderboard
          </button>
        </div>

        {loading || !user ? (
          <Skeleton height={360} borderRadius={20} />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
              {activeTab === 'badges' && (
                <div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20, marginBottom: 40 }}>
                    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 20, background: 'linear-gradient(135deg, var(--bg-secondary), var(--bg-tertiary))' }}>
                      <ProgressRing value={user.xp} max={user.xpToNext} size={70} strokeWidth={6} label={user.level} sublabel="Lvl" color="var(--primary)" />
                      <div>
                        <h4 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.2rem', color: 'var(--primary)', marginBottom: 4 }}>{user.levelName}</h4>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>{user.xp.toLocaleString()} XP Total</div>
                      </div>
                    </div>
                    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                      <div style={{ width: 56, height: 56, borderRadius: 16, background: 'rgba(255,107,107,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Flame size={28} color="var(--accent)" />
                      </div>
                      <div>
                        <h4 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.5rem', color: 'var(--text-primary)', marginBottom: 2 }}>{user.streak} Days</h4>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Current Login Streak</div>
                      </div>
                    </div>
                    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                      <div style={{ width: 56, height: 56, borderRadius: 16, background: 'rgba(255,217,61,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Zap size={28} color="var(--accent-alt)" />
                      </div>
                      <div>
                        <h4 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.5rem', color: 'var(--text-primary)', marginBottom: 2 }}>+{user.weeklyXP} XP</h4>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Earned This Week</div>
                      </div>
                    </div>
                  </div>

                  <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.25rem', marginBottom: 20 }}>
                    Your Badges <span style={{ color: 'var(--text-muted)', fontSize: '1rem', fontWeight: 500, marginLeft: 8 }}>({unlockedCount} / {badges.length})</span>
                  </h3>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(165px, 1fr))', gap: 20 }}>
                    {badges.map((badge, i) => {
                      const Icon = IconMap[badge.iconName] || Trophy;
                      return (
                        <motion.div
                          key={badge.id}
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: Math.min(i * 0.03, 0.3) }}
                          whileHover={badge.unlocked ? { y: -5, scale: 1.03 } : {}}
                          style={{
                            background: badge.unlocked ? 'linear-gradient(145deg, var(--bg-secondary), rgba(108,99,255,0.08))' : 'var(--bg-secondary)',
                            border: `1px solid ${badge.unlocked ? 'rgba(108,99,255,0.35)' : 'var(--border-color)'}`,
                            borderRadius: 'var(--radius-xl)',
                            padding: '22px 16px',
                            textAlign: 'center',
                            position: 'relative',
                            opacity: badge.unlocked ? 1 : 0.72,
                            overflow: 'hidden',
                            boxShadow: badge.unlocked ? '0 4px 20px rgba(108,99,255,0.12)' : 'none',
                          }}
                          title={badge.description}
                        >
                          <div style={{
                            height: 52, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14,
                            color: badge.unlocked ? 'var(--primary-light)' : 'var(--text-secondary)',
                          }}>
                            <Icon size={38} strokeWidth={1.5} />
                          </div>
                          <h4 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: 6 }}>{badge.name}</h4>
                          <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 10 }}>{badge.description}</p>

                          {badge.unlocked ? (
                            <div style={{ background: 'rgba(0,217,166,0.1)', color: 'var(--secondary)', padding: '4px 0', borderRadius: 'var(--radius-full)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>
                              Earned {badge.earnedAt}
                            </div>
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                              <Lock size={12} /> Locked
                            </div>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeTab === 'leaderboard' && (
                <div>
                  {myEntry && (
                    <div style={{
                      background: 'linear-gradient(135deg, rgba(255,217,61,0.15), rgba(255,107,107,0.1))',
                      border: '1px solid rgba(255,217,61,0.3)',
                      borderRadius: 'var(--radius-lg)',
                      padding: '20px 24px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 16,
                      marginBottom: 32
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                        <div style={{ width: 48, height: 48, borderRadius: 12, background: 'linear-gradient(135deg, var(--accent-alt), #FF9A00)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                          <Trophy size={20} />
                        </div>
                        <div>
                          <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.25rem', color: 'var(--text-primary)', marginBottom: 2 }}>
                            Your Rank: #{myEntry.rank} of {totalBuilders}
                          </h3>
                          <p style={{ color: 'var(--accent-alt)', fontSize: '0.9rem', fontWeight: 600 }}>Keep shipping projects & helping peers to climb!</p>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.5rem', color: 'var(--text-primary)' }}>{myEntry.xp.toLocaleString()} XP</div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{myEntry.levelName} • {myEntry.badges} Badges</div>
                      </div>
                    </div>
                  )}

                  <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                      <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.1rem' }}>Community Leaderboard</h3>
                      <div style={{ display: 'flex', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-full)', padding: 4 }}>
                        {[
                          { key: 'weekly', label: 'Weekly' },
                          { key: 'all', label: 'All Time' },
                        ].map(t => (
                          <button
                            key={t.key}
                            onClick={() => setLeaderboardTime(t.key)}
                            style={{
                              padding: '6px 16px', borderRadius: 'var(--radius-full)', border: 'none', cursor: 'pointer',
                              background: leaderboardTime === t.key ? 'var(--bg-secondary)' : 'transparent',
                              color: leaderboardTime === t.key ? 'var(--text-primary)' : 'var(--text-muted)',
                              fontWeight: 600, fontSize: '0.8rem',
                            }}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                        <thead>
                          <tr style={{ background: 'var(--bg-tertiary)', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                            <th style={{ padding: '16px 24px', fontWeight: 600 }}>Rank</th>
                            <th style={{ padding: '16px 24px', fontWeight: 600 }}>Builder</th>
                            <th style={{ padding: '16px 24px', fontWeight: 600 }}>Level</th>
                            <th style={{ padding: '16px 24px', fontWeight: 600, textAlign: 'right' }}>{leaderboardTime === 'weekly' ? 'Weekly XP' : 'Total XP'}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {leaderboard.map((row) => (
                            <tr
                              key={row.id}
                              onClick={() => navigate(row.isCurrentUser ? '/profile' : `/profile/${row.id}`)}
                              style={{
                                borderBottom: '1px solid var(--border-color)',
                                background: row.isCurrentUser ? 'rgba(255,217,61,0.08)' : 'transparent',
                                borderLeft: row.isCurrentUser ? '4px solid var(--accent-alt)' : '4px solid transparent',
                                cursor: 'pointer',
                              }}
                            >
                              <td style={{ padding: '16px 24px' }}>
                                {row.rank === 1 ? <span style={{ display: 'inline-block', background: 'linear-gradient(135deg, #FFE066, #FFAE00)', color: '#000', padding: '3px 8px', borderRadius: 'var(--radius-sm)', fontWeight: 800, fontSize: '0.75rem' }}>#1</span> :
                                  row.rank === 2 ? <span style={{ display: 'inline-block', background: 'linear-gradient(135deg, #E0E0E0, #9E9E9E)', color: '#000', padding: '3px 8px', borderRadius: 'var(--radius-sm)', fontWeight: 800, fontSize: '0.75rem' }}>#2</span> :
                                    row.rank === 3 ? <span style={{ display: 'inline-block', background: 'linear-gradient(135deg, #FFB366, #C67A34)', color: '#000', padding: '3px 8px', borderRadius: 'var(--radius-sm)', fontWeight: 800, fontSize: '0.75rem' }}>#3</span> :
                                      <span style={{ fontWeight: 700, color: 'var(--text-secondary)', fontSize: '0.95rem', paddingLeft: 6 }}>#{row.rank}</span>}
                              </td>
                              <td style={{ padding: '16px 24px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                  <Avatar user={row} size={40} />
                                  <div>
                                    <div style={{ fontWeight: 700, color: row.isCurrentUser ? 'var(--accent-alt)' : 'var(--text-primary)', fontSize: '0.95rem' }}>{row.name} {row.isCurrentUser && '(You)'}</div>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{row.university}</div>
                                  </div>
                                </div>
                              </td>
                              <td style={{ padding: '16px 24px' }}>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', padding: '4px 10px', borderRadius: 'var(--radius-full)' }}>
                                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>Lvl {row.level}</span>
                                  <div style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--text-muted)' }} />
                                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{row.levelName}</span>
                                </div>
                              </td>
                              <td style={{ padding: '16px 24px', textAlign: 'right' }}>
                                <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.1rem', color: 'var(--primary-light)', marginBottom: 2 }}>{row.xp.toLocaleString()}</div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{row.badges} badges</div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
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
