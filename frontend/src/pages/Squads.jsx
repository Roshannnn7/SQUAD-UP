import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import { Skeleton } from '../components/ui/index';
import { Search, Plus, Clock, X, ChevronRight, Check, Menu, KeyRound } from 'lucide-react';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../context/AuthContext';
import { squadService } from '../services/squadService';

const STATUS_LABELS = {
  active: 'Active',
  recruiting: 'Recruiting',
  full: 'Full',
  completed: 'Completed',
};

const TECH_OPTIONS = ['React', 'Node.js', 'Python', 'TypeScript', 'MongoDB', 'PostgreSQL', 'Flutter', 'React Native', 'AWS', 'Docker', 'Firebase', 'Solidity', 'PyTorch', 'Go', 'Figma'];

function SquadCard({ squad, isMember, onClick }) {
  return (
    <div
      onClick={onClick}
      className="card"
      style={{ display: 'flex', flexDirection: 'column', cursor: 'pointer', padding: 20, gap: 12 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <div style={{
            width: 38, height: 38, borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '0.88rem', fontWeight: 600, fontFamily: 'var(--font-mono)',
            color: 'var(--text-primary)', flexShrink: 0,
          }}>
            {squad.name.substring(0, 2).toUpperCase()}
          </div>
          <div style={{ minWidth: 0 }}>
            <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '0.98rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {squad.name}
            </h3>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
              {(squad.members || []).length}/{squad.maxMembers} members
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
          {isMember && (
            <span style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', padding: '2px 8px', borderRadius: 'var(--radius-sm)', fontSize: '0.7rem', fontWeight: 500 }}>
              Joined
            </span>
          )}
          <span style={{
            background: 'var(--bg-tertiary)',
            border: '1px solid var(--border-color)',
            color: squad.status === 'recruiting' ? 'var(--secondary)' : 'var(--text-muted)',
            padding: '2px 8px', borderRadius: 'var(--radius-sm)', fontSize: '0.7rem', fontWeight: 500,
          }}>
            {STATUS_LABELS[squad.status] || 'Active'}
          </span>
        </div>
      </div>

      <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5, flex: 1, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
        {squad.tagline}
      </p>

      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
        {(squad.techStack || []).slice(0, 4).map(tech => (
          <span key={tech} className="skill-tag" style={{ fontSize: '0.72rem', padding: '2px 7px' }}>{tech}</span>
        ))}
        {(squad.techStack || []).length > 4 && <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', alignSelf: 'center' }}>+{squad.techStack.length - 4}</span>}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, borderTop: '1px solid var(--border-color)' }}>
        <div className="avatar-stack">
          {(squad.members || []).slice(0, 4).map((m) => <Avatar key={m.id} user={m} size={26} />)}
        </div>
        <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.74rem', color: 'var(--text-muted)' }}>
          <Clock size={12} /> {squad.lastActive}
        </span>
      </div>
    </div>
  );
}

export default function Squads() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState('All');
  const [search, setSearch] = useState('');
  const [squads, setSquads] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(searchParams.get('create') === '1');
  const [createStep, setCreateStep] = useState(1);
  const [creating, setCreating] = useState(false);

  const [showInviteJoin, setShowInviteJoin] = useState(false);
  const [inviteCodeInput, setInviteCodeInput] = useState(searchParams.get('invite') || '');
  const [joiningByCode, setJoiningByCode] = useState(false);

  // Create form state
  const [newName, setNewName] = useState('');
  const [newTagline, setNewTagline] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newTechStack, setNewTechStack] = useState(['React', 'Node.js']);
  const [newMaxMembers, setNewMaxMembers] = useState(6);
  const [newOpenToApps, setNewOpenToApps] = useState(true);
  const [newRequireApproval, setNewRequireApproval] = useState(false);

  const toast = useToast();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();

  const TABS = ['All', 'My Squads', 'Recruiting', 'Active', 'Full'];

  const loadSquads = useCallback(async () => {
    try {
      const list = await squadService.getAll();
      setSquads(list);
    } catch (err) {
      toast(err.message || 'Could not load squads.', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadSquads();
  }, [loadSquads]);

  useEffect(() => {
    const inv = searchParams.get('invite');
    if (inv) {
      setInviteCodeInput(inv);
      setShowInviteJoin(true);
    }
  }, [searchParams]);

  const toggleTech = (tech) => {
    setNewTechStack(prev => prev.includes(tech) ? prev.filter(t => t !== tech) : [...prev, tech]);
  };

  const resetCreateModal = () => {
    setShowCreate(false);
    setCreateStep(1);
    setNewName('');
    setNewTagline('');
    setNewDesc('');
    setNewTechStack(['React', 'Node.js']);
    setNewMaxMembers(6);
    setNewOpenToApps(true);
    setNewRequireApproval(false);
    if (searchParams.get('create')) setSearchParams({});
  };

  const handleCreateComplete = async () => {
    if (!newName.trim() || !newTagline.trim()) {
      toast('Please provide a squad name and tagline.', 'warning');
      setCreateStep(1);
      return;
    }
    setCreating(true);
    try {
      const res = await squadService.create({
        name: newName.trim(),
        tagline: newTagline.trim(),
        description: newDesc.trim(),
        techStack: newTechStack,
        maxMembers: Number(newMaxMembers),
        openToApplications: newOpenToApps,
        requireApproval: newRequireApproval,
        coverColor: '#0A84FF',
      });
      await refreshUser();
      resetCreateModal();
      toast('Squad created (+50 XP)', 'success');
      navigate(`/squads/${res.data.id}`);
    } catch (err) {
      toast(err.message || 'Failed to create squad.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinByCode = async (e) => {
    e.preventDefault();
    if (!inviteCodeInput.trim()) return;
    setJoiningByCode(true);
    try {
      const res = await squadService.joinByInviteCode(inviteCodeInput.trim());
      await refreshUser();
      toast(res.alreadyMember ? 'Already in this squad!' : 'Joined squad via invite (+30 XP)', 'success');
      setShowInviteJoin(false);
      navigate(`/squads/${res.data.id}`);
    } catch (err) {
      toast(err.message || 'Invalid invite code.', 'error');
    } finally {
      setJoiningByCode(false);
    }
  };

  const filteredSquads = squads.filter(s => {
    const isMine = (s.members || []).some(m => m.id === user?.id);
    const matchTab =
      activeTab === 'All'
      || (activeTab === 'My Squads' && isMine)
      || s.status.toLowerCase() === activeTab.toLowerCase();
    const q = search.trim().toLowerCase();
    const matchSearch = !q
      || s.name.toLowerCase().includes(q)
      || (s.tagline || '').toLowerCase().includes(q)
      || (s.techStack || []).some(t => t.toLowerCase().includes(q));
    return matchTab && matchSearch;
  });

  return (
    <div className="dashboard-layout">
      <div className="hide-mobile"><Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} /></div>
      <div className="show-mobile"><Sidebar isOpen={sidebarMobileOpen} onToggle={() => setSidebarMobileOpen(o => !o)} isMobile /></div>

      <main className={`dashboard-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`} style={{ paddingBottom: 80 }}>
        <div className="show-mobile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <button onClick={() => setSidebarMobileOpen(true)} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 6, padding: 8, cursor: 'pointer', display: 'flex' }}>
            <Menu size={18} color="var(--text-primary)" />
          </button>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, color: 'var(--text-primary)' }}>Squads</span>
          <div style={{ width: 34 }} />
        </div>

        <div style={{
          display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
          paddingBottom: 20, marginBottom: 22, borderBottom: '1px solid var(--border-color)',
          flexWrap: 'wrap', gap: 14,
        }}>
          <div>
            <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.55rem', color: 'var(--text-primary)', marginBottom: 4 }}>Squads</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>Form teams, coordinate standups, and collaborate on shared repositories.</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => setShowInviteJoin(true)} className="btn btn-outline btn-sm">
              <KeyRound size={14} /> Join with Code
            </button>
            <button onClick={() => setShowCreate(true)} className="btn btn-primary btn-sm">
              <Plus size={14} /> New Squad
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, marginBottom: 22, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 3, background: 'var(--bg-secondary)', padding: 3, borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', overflowX: 'auto' }} className="no-scrollbar">
            {TABS.map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                style={{
                  padding: '6px 13px', borderRadius: 'var(--radius-sm)', border: 'none', cursor: 'pointer',
                  background: activeTab === tab ? 'var(--text-primary)' : 'transparent',
                  color: activeTab === tab ? 'var(--bg-primary)' : 'var(--text-secondary)',
                  fontWeight: 500, fontSize: '0.82rem', whiteSpace: 'nowrap',
                }}
              >
                {tab}
              </button>
            ))}
          </div>
          <div style={{ position: 'relative', flex: 1, minWidth: 240, maxWidth: 380 }}>
            <Search size={14} color="var(--text-muted)" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="input"
              placeholder="Search squads or tech stack..."
              style={{ paddingLeft: 36, height: 36, fontSize: '0.84rem' }}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 16 }}>
            {[1, 2, 3, 4].map(i => <Skeleton key={i} height={210} borderRadius={10} />)}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 16 }}>
            {filteredSquads.map(squad => (
              <SquadCard
                key={squad.id}
                squad={squad}
                isMember={(squad.members || []).some(m => m.id === user?.id)}
                onClick={() => navigate(`/squads/${squad.id}`)}
              />
            ))}

            {filteredSquads.length === 0 && (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 56, border: '1px dashed var(--border-color)', borderRadius: 'var(--radius-lg)' }}>
                <h3 style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-heading)', fontWeight: 600, marginBottom: 6 }}>No squads matched</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 18 }}>Adjust your filters or start a new team.</p>
                <button onClick={() => setShowCreate(true)} className="btn btn-primary btn-sm">Create Squad</button>
              </div>
            )}
          </div>
        )}

        {/* Join by Invite Code Modal */}
        <Modal isOpen={showInviteJoin} onClose={() => { setShowInviteJoin(false); if (searchParams.get('invite')) setSearchParams({}); }} title="Join Squad by Invite Code">
          <form onSubmit={handleJoinByCode} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Paste the 8-character invite code shared by a teammate to join their squad workspace immediately.
            </p>
            <div>
              <label className="form-label">Invite Code *</label>
              <input
                className="input"
                style={{ fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.08em' }}
                placeholder="e.g. A1B2C3D4"
                value={inviteCodeInput}
                onChange={e => setInviteCodeInput(e.target.value)}
                required
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => setShowInviteJoin(false)} className="btn btn-ghost">Cancel</button>
              <button type="submit" disabled={joiningByCode} className="btn btn-primary">
                {joiningByCode ? 'Joining...' : 'Join Squad'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Create Squad Modal */}
        {showCreate && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(6px)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
            <div className="modal-content" style={{ maxWidth: 540 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.15rem' }}>Create Squad</h3>
                <button onClick={resetCreateModal} style={{ background: 'transparent', border: '1px solid var(--border-color)', padding: 6, borderRadius: 6, cursor: 'pointer', display: 'flex' }}>
                  <X size={16} color="var(--text-secondary)" />
                </button>
              </div>

              {createStep === 1 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <label className="form-label">Squad Name *</label>
                    <input type="text" className="input" placeholder="e.g. Systems Lab" value={newName} onChange={e => setNewName(e.target.value)} />
                  </div>
                  <div>
                    <label className="form-label">Short Tagline *</label>
                    <input type="text" className="input" placeholder="e.g. Distributed backend & DevTools builders" value={newTagline} onChange={e => setNewTagline(e.target.value)} />
                  </div>
                  <div>
                    <label className="form-label">Overview</label>
                    <textarea className="input" rows={3} placeholder="What is the squad building together?" value={newDesc} onChange={e => setNewDesc(e.target.value)} />
                  </div>
                </div>
              )}

              {createStep === 2 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div>
                    <label className="form-label">Primary Stack ({newTechStack.length} selected)</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {TECH_OPTIONS.map(t => {
                        const sel = newTechStack.includes(t);
                        return (
                          <button
                            key={t} type="button" onClick={() => toggleTech(t)}
                            style={{
                              padding: '5px 11px', borderRadius: 'var(--radius-sm)',
                              border: `1px solid ${sel ? 'var(--primary)' : 'var(--border-color)'}`,
                              background: sel ? 'var(--bg-tertiary)' : 'transparent',
                              color: sel ? 'var(--text-primary)' : 'var(--text-secondary)',
                              cursor: 'pointer', fontSize: '0.8rem', fontWeight: 500,
                            }}
                          >
                            {t}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <label className="form-label">Team Capacity: {newMaxMembers} members</label>
                    <input type="range" min={2} max={10} value={newMaxMembers} onChange={e => setNewMaxMembers(e.target.value)} style={{ width: '100%', accentColor: 'var(--primary)' }} />
                  </div>
                </div>
              )}

              {createStep === 3 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 14, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={newOpenToApps} onChange={e => setNewOpenToApps(e.target.checked)} style={{ accentColor: 'var(--primary)' }} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>Open for new members</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Visible in directory for other students to find</div>
                    </div>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 14, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={newRequireApproval} onChange={e => setNewRequireApproval(e.target.checked)} style={{ accentColor: 'var(--primary)' }} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>Require admin approval to join</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Builders submit a short application & role pitch before joining</div>
                    </div>
                  </label>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--border-color)' }}>
                {createStep > 1 ? (
                  <button type="button" onClick={() => setCreateStep(s => s - 1)} className="btn btn-outline btn-sm">Back</button>
                ) : <div />}

                {createStep < 3 ? (
                  <button type="button" onClick={() => setCreateStep(s => s + 1)} className="btn btn-primary btn-sm">
                    Continue <ChevronRight size={14} />
                  </button>
                ) : (
                  <button type="button" onClick={handleCreateComplete} disabled={creating} className="btn btn-primary btn-sm">
                    {creating ? 'Creating...' : 'Create Squad'} <Check size={14} />
                  </button>
                )}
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
