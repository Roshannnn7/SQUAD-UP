import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import { Skeleton } from '../components/ui/index';
import { Search, MessageCircle, UserPlus, Menu, Flag } from 'lucide-react';
import ReportModal from '../components/ui/ReportModal';
import { userService } from '../services/userService';
import { squadService } from '../services/squadService';
import { messageService } from '../services/messageService';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../components/ui/Toast';

export default function Community() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [members, setMembers] = useState([]);
  const [mySquads, setMySquads] = useState([]);
  const [search, setSearch] = useState('');
  const [skillFilter, setSkillFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [inviteTarget, setInviteTarget] = useState(null);
  const [inviting, setInviting] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);

  const { user } = useAuth();
  const { onlineUserIds } = useSocket();
  const toast = useToast();
  const navigate = useNavigate();

  const onlineSet = new Set(onlineUserIds);

  const loadDirectory = useCallback(async () => {
    try {
      const [dir, allSquads] = await Promise.all([
        userService.getDirectory({ search, skill: skillFilter }),
        squadService.getAll(),
      ]);
      setMembers(dir);
      setMySquads(allSquads.filter(s => (s.members || []).some(m => m.id === user?.id)));
    } catch (err) {
      toast(err.message || 'Failed to load community directory.', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, skillFilter, user?.id, toast]);

  useEffect(() => {
    const timer = setTimeout(loadDirectory, 200);
    return () => clearTimeout(timer);
  }, [loadDirectory]);

  const handleMessage = async (memberId) => {
    try {
      const conv = await messageService.startConversation(memberId);
      navigate(`/messages?conv=${conv.id}`);
    } catch (err) {
      toast(err.message || 'Could not start conversation.', 'error');
    }
  };

  const handleInviteToSquad = async (squadId) => {
    if (!inviteTarget) return;
    setInviting(true);
    try {
      await squadService.invite(squadId, { userId: inviteTarget.id });
      toast(`Invited ${inviteTarget.name} to the squad!`, 'success');
      setInviteTarget(null);
    } catch (err) {
      toast(err.message || 'Could not invite user.', 'error');
    } finally {
      setInviting(false);
    }
  };

  const popularSkills = ['', 'React', 'Node.js', 'Python', 'TypeScript', 'PyTorch', 'Docker', 'Figma'];

  return (
    <div className="dashboard-layout">
      <div className="hide-mobile"><Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} /></div>
      <div className="show-mobile"><Sidebar isOpen={sidebarMobileOpen} onToggle={() => setSidebarMobileOpen(o => !o)} isMobile /></div>

      <main className={`dashboard-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`} style={{ paddingBottom: 80 }}>
        <div className="show-mobile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <button onClick={() => setSidebarMobileOpen(true)} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 8, padding: 8, cursor: 'pointer', display: 'flex' }}>
            <Menu size={20} color="var(--text-primary)" />
          </button>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: 'var(--text-primary)' }}>Community</span>
          <div style={{ width: 36 }} />
        </div>

        <div style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          paddingBottom: 20,
          marginBottom: 22,
          borderBottom: '1px solid var(--border-color)',
        }}>
          <div>
            <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.55rem', color: 'var(--text-primary)', marginBottom: 4 }}>
              Community Directory
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Discover engineers, designers, and mentors across SquadUp.
            </p>
          </div>
          {!loading && (
            <span style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.78rem',
              color: 'var(--text-secondary)',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              padding: '4px 10px',
              borderRadius: 'var(--radius-sm)',
            }}>
              {members.length} {members.length === 1 ? 'member' : 'members'}
            </span>
          )}
        </div>

        {/* Search & Skill Filter */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
          <div style={{ position: 'relative', maxWidth: 440 }}>
            <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="input"
              placeholder="Search by name, university, or skill..."
              style={{ paddingLeft: 40 }}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {popularSkills.map(sk => (
              <button
                key={sk || 'all'}
                onClick={() => setSkillFilter(sk)}
                style={{
                  padding: '5px 12px', borderRadius: 'var(--radius-sm)', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 500,
                  background: skillFilter === sk ? 'var(--text-primary)' : 'var(--bg-secondary)',
                  color: skillFilter === sk ? 'var(--bg-primary)' : 'var(--text-secondary)',
                  border: `1px solid ${skillFilter === sk ? 'var(--text-primary)' : 'var(--border-color)'}`,
                  transition: 'all var(--transition-fast)',
                }}
              >
                {sk || 'All Skills'}
              </button>
            ))}
          </div>
        </div>

        {/* Directory Grid */}
        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
            {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} height={210} borderRadius={10} />)}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
            {members.map((member) => {
              const isSelf = member.id === user?.id;
              const isOnline = isSelf || onlineSet.has(member.id);
              return (
                <div
                  key={member.id}
                  className="card"
                  style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <Avatar user={member} size={44} showOnline isOnline={isOnline} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '0.96rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {member.name}
                        </h3>
                        {isSelf && <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 500 }}>(You)</span>}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {member.university || 'Community Builder'}
                      </div>
                    </div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', flexShrink: 0 }}>
                      Lv {member.level}
                    </span>
                  </div>

                  <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', lineHeight: 1.5, flex: 1, minHeight: 38 }}>
                    {member.bio || 'Building projects and collaborating with squads on SquadUp.'}
                  </p>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {(member.skills || []).slice(0, 4).map(sk => (
                      <span key={sk.name || sk} className="skill-tag" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                        {sk.name || sk}
                      </span>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: 8, paddingTop: 12, borderTop: '1px solid var(--border-color)' }}>
                    <button
                      onClick={() => navigate(isSelf ? '/profile' : `/profile/${member.id}`)}
                      className="btn btn-outline btn-sm"
                      style={{ flex: 1 }}
                    >
                      Profile
                    </button>
                    {!isSelf && (
                      <>
                        <button
                          onClick={() => handleMessage(member.id)}
                          className="btn btn-primary btn-sm"
                          style={{ flex: 1 }}
                        >
                          <MessageCircle size={13} /> Message
                        </button>
                        {mySquads.length > 0 && (
                          <button
                            onClick={() => setInviteTarget(member)}
                            className="btn btn-outline btn-sm"
                            title="Invite to Squad"
                            aria-label={`Invite ${member.name} to Squad`}
                          >
                            <UserPlus size={14} />
                          </button>
                        )}
                        <button
                          onClick={() => setReportTarget({
                            targetType: 'user',
                            targetId: member.id,
                            targetLabel: member.name,
                            reportedUserId: member.id,
                          })}
                          className="btn btn-ghost btn-sm"
                          title="Report user"
                          aria-label={`Report ${member.name}`}
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <Flag size={13} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            {members.length === 0 && (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 56, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                No builders matched your filter. Try a different keyword or skill.
              </div>
            )}
          </div>
        )}

        <Modal isOpen={Boolean(inviteTarget)} onClose={() => setInviteTarget(null)} title={`Invite ${inviteTarget?.name || ''} to a Squad`}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
              Select one of your squads to add {inviteTarget?.name}:
            </p>
            {mySquads.map(sq => (
              <div key={sq.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                <div>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{sq.name}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{sq.members.length}/{sq.maxMembers} members</div>
                </div>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={inviting || sq.members.some(m => m.id === inviteTarget?.id)}
                  onClick={() => handleInviteToSquad(sq.id)}
                >
                  {sq.members.some(m => m.id === inviteTarget?.id) ? 'Already In' : inviting ? 'Adding...' : 'Add Member'}
                </button>
              </div>
            ))}
          </div>
        </Modal>

        <ReportModal
          isOpen={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          target={reportTarget}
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
