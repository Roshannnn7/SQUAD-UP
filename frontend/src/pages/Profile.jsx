import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Modal from '../components/ui/Modal';
import { Skeleton } from '../components/ui/index';
import {
  GitBranch, Link2, Globe, ExternalLink, Edit3,
  Star, Trophy, Users, FolderOpen, Zap, Menu,
  MessageCircle, UserPlus, Code2, CheckCircle, FolderPlus,
  Check, Users2, BookOpen, Search, MessageSquare, Code,
  Briefcase, Crown, Shield, Award, Medal, Flag
} from 'lucide-react';
import ReportModal from '../components/ui/ReportModal';
import { userService } from '../services/userService';
import { squadService } from '../services/squadService';
import { messageService } from '../services/messageService';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../components/ui/Toast';

const IconMap = {
  Trophy, Star, Zap, Users, FolderOpen, Code2,
  CheckCircle, FolderPlus, Check, Users2, BookOpen, Search,
  MessageSquare, Code, Briefcase, Crown, Shield, Award, Globe, Medal
};

export default function Profile() {
  const { id: routeUserId } = useParams();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);

  const { user: authUser } = useAuth();
  const { onlineUserIds } = useSocket();
  const toast = useToast();

  const targetId = routeUserId || authUser?.id;
  const isSelf = !routeUserId || routeUserId === authUser?.id;

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [mySquads, setMySquads] = useState([]);
  const [reportOpen, setReportOpen] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!targetId) return;
    setLoading(true);
    try {
      const data = await userService.getUserById(targetId);
      setProfile(data);
    } catch (err) {
      toast(err.message || 'Could not load profile.', 'error');
    } finally {
      setLoading(false);
    }
  }, [targetId, toast]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleMessage = async () => {
    if (!profile) return;
    try {
      const conv = await messageService.startConversation(profile.id);
      navigate(`/messages?conv=${conv.id}`);
    } catch (err) {
      toast(err.message || 'Could not start conversation.', 'error');
    }
  };

  const openInvite = async () => {
    setShowInviteModal(true);
    try {
      const squads = await squadService.getAll();
      setMySquads(squads.filter(s => (s.members || []).some(m => m.id === authUser?.id)));
    } catch {
      // ignore
    }
  };

  const handleInviteToSquad = async (squadId) => {
    try {
      await squadService.invite(squadId, { userId: profile.id });
      toast(`Added ${profile.name} to the squad!`, 'success');
      setShowInviteModal(false);
      await loadProfile();
    } catch (err) {
      toast(err.message || 'Could not invite member.', 'error');
    }
  };

  const proficiencyWidth = { Beginner: 25, Intermediate: 55, Advanced: 80, Expert: 100 };
  const proficiencyColor = { Beginner: 'var(--secondary)', Intermediate: 'var(--primary)', Advanced: 'var(--accent)', Expert: 'var(--accent-alt)' };
  const isOnline = profile ? (isSelf || onlineUserIds.includes(profile.id)) : false;

  return (
    <div className="dashboard-layout">
      <div className="hide-mobile"><Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} /></div>
      <div className="show-mobile"><Sidebar isOpen={sidebarMobileOpen} onToggle={() => setSidebarMobileOpen(o => !o)} isMobile /></div>

      <main className={`dashboard-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`} style={{ paddingBottom: 60 }}>
        <div className="show-mobile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <button onClick={() => setSidebarMobileOpen(true)} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 8, padding: 8, cursor: 'pointer', display: 'flex' }}>
            <Menu size={20} color="var(--text-primary)" />
          </button>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: 'var(--text-primary)' }}>Profile</span>
          <div style={{ width: 36 }} />
        </div>

        {loading || !profile ? (
          <Skeleton height={480} borderRadius={24} />
        ) : (
          <>
            <div style={{
              height: 200,
              background: 'linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%)',
              borderRadius: 'var(--radius-xl)',
              marginBottom: -60,
              position: 'relative',
              overflow: 'hidden',
            }}>
              <div style={{ position: 'absolute', inset: 0, opacity: 0.1, backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
            </div>

            <div style={{ padding: '0 24px', marginBottom: 24 }}>
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
                <div style={{ position: 'relative' }}>
                  {profile.photoURL ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.name}
                      style={{
                        width: 96, height: 96, borderRadius: '50%', objectFit: 'cover',
                        border: '4px solid var(--bg-primary)', boxShadow: '0 0 20px rgba(108,99,255,0.4)',
                      }}
                    />
                  ) : (
                    <div style={{
                      width: 96, height: 96, borderRadius: '50%',
                      background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
                      border: '4px solid var(--bg-primary)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontWeight: 800, fontSize: '2rem', color: '#fff', fontFamily: 'var(--font-heading)',
                      boxShadow: '0 0 20px rgba(108,99,255,0.4)',
                    }}>
                      {profile.name.split(' ').map(n => n[0]).join('')}
                    </div>
                  )}
                  <div style={{
                    position: 'absolute', bottom: 4, right: 4,
                    background: isOnline ? 'var(--secondary)' : 'var(--text-muted)', borderRadius: '50%',
                    width: 20, height: 20, border: '2px solid var(--bg-primary)',
                  }} />
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {!isSelf && (
                    <>
                      <button onClick={handleMessage} className="btn btn-primary" style={{ borderRadius: 'var(--radius-md)' }}>
                        <MessageCircle size={16} /> Message
                      </button>
                      <button onClick={openInvite} className="btn btn-outline" style={{ borderRadius: 'var(--radius-md)' }}>
                        <UserPlus size={16} /> Invite to Squad
                      </button>
                      <button onClick={() => setReportOpen(true)} className="btn btn-ghost" style={{ borderRadius: 'var(--radius-md)', color: 'var(--text-muted)' }}>
                        <Flag size={15} /> Report
                      </button>
                    </>
                  )}
                  {isSelf && (
                    <button onClick={() => navigate('/settings')} className="btn btn-primary" style={{ borderRadius: 'var(--radius-md)' }}>
                      <Edit3 size={16} /> Edit Profile
                    </button>
                  )}
                </div>
              </div>

              <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.75rem', color: 'var(--text-primary)', marginBottom: 4 }}>{profile.name}</h1>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', marginBottom: 6 }}>
                {[profile.year, profile.branch, profile.university].filter(Boolean).join(' · ') || 'Community Builder'}
              </p>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, maxWidth: 640, marginBottom: 16 }}>
                {profile.bio || 'Building projects and collaborating with squads on Squad Up.'}
              </p>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 20 }}>
                {[
                  { href: profile.links?.github, icon: GitBranch, label: 'GitHub', color: 'var(--text-primary)' },
                  { href: profile.links?.linkedin, icon: Link2, label: 'LinkedIn', color: '#0077B5' },
                  { href: profile.links?.portfolio, icon: Globe, label: 'Portfolio', color: 'var(--secondary)' },
                  { href: profile.links?.leetcode, icon: Code2, label: 'LeetCode', color: '#FFA116' },
                ].map(link => (
                  link.href && (
                    <a key={link.label} href={link.href} target="_blank" rel="noreferrer" style={{
                      display: 'flex', alignItems: 'center', gap: 6,
                      padding: '6px 14px', borderRadius: 'var(--radius-full)',
                      background: 'var(--bg-secondary)', border: '1px solid var(--border-color)',
                      textDecoration: 'none', fontSize: '0.8rem', fontWeight: 600, color: link.color,
                    }}>
                      <link.icon size={14} /> {link.label} <ExternalLink size={11} />
                    </a>
                  )
                ))}
              </div>

              <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', padding: '16px 20px', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-xl)', border: '1px solid var(--border-color)', marginBottom: 32 }}>
                {[
                  { icon: Zap, val: `${(profile.xp || 0).toLocaleString()} XP`, label: `Level ${profile.level}`, color: '#FFD93D' },
                  { icon: Trophy, val: profile.unlockedBadges?.length || 0, label: 'Badges', color: 'var(--primary)' },
                  { icon: Users, val: profile.squadDetails?.length || 0, label: 'Squads', color: 'var(--secondary)' },
                  { icon: FolderOpen, val: profile.projectsCount || 0, label: 'Projects', color: 'var(--accent)' },
                  { icon: Star, val: profile.streak || 1, label: 'Streak Days', color: '#FF6B6B' },
                ].map((stat, i) => (
                  <div key={i} style={{ textAlign: 'center', minWidth: 80 }}>
                    <stat.icon size={20} color={stat.color} style={{ marginBottom: 4 }} />
                    <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.25rem', color: 'var(--text-primary)' }}>{stat.val}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{stat.label}</div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 24 }}>
                <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', padding: 24 }}>
                  <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: 20 }}>Skills</h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {(profile.skills || []).length === 0 && (
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>No skills added yet.</p>
                    )}
                    {(profile.skills || []).map(skill => {
                      const profLabel = typeof skill.proficiency === 'number' ? 'Advanced' : (skill.proficiency || 'Intermediate');
                      const widthPct = typeof skill.proficiency === 'number' ? skill.proficiency : (proficiencyWidth[profLabel] || 55);
                      return (
                        <div key={skill.name}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                            <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)' }}>{skill.name}</span>
                            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: proficiencyColor[profLabel] || 'var(--primary)' }}>{profLabel}</span>
                          </div>
                          <div className="progress-bar">
                            <div className="progress-bar-fill" style={{ width: `${widthPct}%`, background: `linear-gradient(90deg, ${proficiencyColor[profLabel] || 'var(--primary)'}, ${proficiencyColor[profLabel] || 'var(--primary)'}bb)` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                  <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', padding: 24 }}>
                    <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: 16 }}>Badges</h2>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                      {(profile.unlockedBadges || []).length === 0 && (
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No badges earned yet.</p>
                      )}
                      {(profile.unlockedBadges || []).map(badge => {
                        const Icon = IconMap[badge.iconName] || Trophy;
                        return (
                          <motion.div
                            key={badge.id}
                            whileHover={{ scale: 1.1 }}
                            title={`${badge.name} — ${badge.description}`}
                            style={{
                              width: 52, height: 52, borderRadius: 12,
                              background: 'rgba(74,86,240,0.1)',
                              border: '1.5px solid rgba(74,86,240,0.2)',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              color: 'var(--primary)', cursor: 'pointer',
                            }}
                          >
                            <Icon size={24} strokeWidth={1.5} />
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', padding: 24 }}>
                    <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: 16 }}>Squads</h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {(profile.squadDetails || []).length === 0 && (
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Not a member of any squad yet.</p>
                      )}
                      {(profile.squadDetails || []).map(squad => (
                        <Link key={squad.id} to={`/squads/${squad.id}`} style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none' }}>
                          <div style={{
                            width: 36, height: 36, borderRadius: 8,
                            background: `linear-gradient(135deg, ${squad.coverColor}, ${squad.coverColor}80)`,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontWeight: 700, color: '#fff', fontSize: '0.85rem', fontFamily: 'var(--font-heading)',
                          }}>
                            {squad.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-primary)' }}>{squad.name}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{squad.memberCount} members</div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        <Modal isOpen={showInviteModal} onClose={() => setShowInviteModal(false)} title={`Invite ${profile?.name || ''} to a Squad`}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {mySquads.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>Create or join a squad first before inviting members.</p>
            ) : mySquads.map(sq => (
              <div key={sq.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{sq.name}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{sq.members.length}/{sq.maxMembers} members</div>
                </div>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={sq.members.some(m => m.id === profile?.id)}
                  onClick={() => handleInviteToSquad(sq.id)}
                >
                  {sq.members.some(m => m.id === profile?.id) ? 'Already In' : 'Invite'}
                </button>
              </div>
            ))}
          </div>
        </Modal>

        <ReportModal
          isOpen={reportOpen}
          onClose={() => setReportOpen(false)}
          target={profile ? {
            targetType: 'user',
            targetId: profile.id,
            targetLabel: profile.name,
            reportedUserId: profile.id,
          } : null}
        />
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
