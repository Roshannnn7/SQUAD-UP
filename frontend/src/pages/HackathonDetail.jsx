import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Avatar from '../components/ui/Avatar';
import { Skeleton } from '../components/ui/index';
import {
  ArrowLeft, Trophy, ExternalLink, Menu, FolderPlus,
  Send, ArrowUp, GitBranch, UserPlus, CheckCircle, Play
} from 'lucide-react';
import { communityService } from '../services/communityService';
import { squadService } from '../services/squadService';
import { projectService } from '../services/projectService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';

export default function HackathonDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);

  const [hack, setHack] = useState(null);
  const [mySquads, setMySquads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('teams');

  // Launch workspace states
  const [selectedSquadId, setSelectedSquadId] = useState('');
  const [launching, setLaunching] = useState(false);

  // Submission form states
  const [subTitle, setSubTitle] = useState('');
  const [subTagline, setSubTagline] = useState('');
  const [subDesc, setSubDesc] = useState('');
  const [subTrack, setSubTrack] = useState('');
  const [subProjectId, setSubProjectId] = useState('');
  const [subRepoUrl, setSubRepoUrl] = useState('');
  const [subDemoUrl, setSubDemoUrl] = useState('');
  const [subVideoUrl, setSubVideoUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const loadDetail = useCallback(async () => {
    try {
      const [detail, allSquads] = await Promise.all([
        communityService.getHackathonById(id),
        squadService.getAll(),
      ]);
      setHack(detail);
      const mine = allSquads.filter(s => (s.members || []).some(m => m.id === user?.id));
      setMySquads(mine);

      if (!selectedSquadId) {
        setSelectedSquadId(detail.registeredSquadId || mine[0]?.id || '');
      }
      if (!subTrack && detail.tracks?.length > 0) {
        setSubTrack(detail.tracks[0]);
      }
      if (!subProjectId && detail.userHackProjects?.length > 0) {
        const firstProj = detail.userHackProjects[0];
        setSubProjectId(firstProj.id);
        projectService.getRepo(firstProj.id).then(r => {
          if (r?.gitCloneUrl) setSubRepoUrl(prev => prev || r.gitCloneUrl);
        }).catch(() => {});
      }
    } catch (err) {
      toast(err.message || 'Could not load hackathon war room.', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, user?.id, selectedSquadId, subTrack, subProjectId, toast]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleQuickRegister = async () => {
    try {
      await communityService.registerHackathon(hack.id, {
        squadId: selectedSquadId || null,
        lookingForTeam: !selectedSquadId,
        note: 'Ready to collaborate in the war room',
      });
      await refreshUser();
      toast(`Registered for ${hack.name} (+50 XP)`, 'success');
      await loadDetail();
    } catch (err) {
      toast(err.message || 'Registration failed.', 'error');
    }
  };

  const handleTeamUp = async (partnerUserId, partnerName) => {
    try {
      const res = await communityService.teamUpHackathon(hack.id, {
        partnerUserId,
        squadId: selectedSquadId || '',
      });
      toast(`Teamed up with ${partnerName} in ${res.squadName}!`, 'success');
      await refreshUser();
      await loadDetail();
    } catch (err) {
      toast(err.message || 'Could not form team.', 'error');
    }
  };

  const handleLaunchWorkspace = async () => {
    setLaunching(true);
    try {
      const res = await communityService.launchHackathonWorkspace(hack.id, {
        squadId: selectedSquadId || '',
      });
      await refreshUser();
      toast('Hackathon Kanban Board & Git Repo initialized (+40 XP)', 'success');
      navigate(`/projects/${res.projectId}`);
    } catch (err) {
      toast(err.message || 'Could not launch workspace.', 'error');
    } finally {
      setLaunching(false);
    }
  };

  const handleSubmitProject = async (e) => {
    e.preventDefault();
    if (!subTitle.trim() || !subDesc.trim()) return;
    setSubmitting(true);
    try {
      await communityService.submitHackathonProject(hack.id, {
        title: subTitle.trim(),
        tagline: subTagline.trim(),
        description: subDesc.trim(),
        track: subTrack,
        squadId: selectedSquadId || '',
        projectId: subProjectId || '',
        repoUrl: subRepoUrl.trim(),
        demoUrl: subDemoUrl.trim(),
        videoUrl: subVideoUrl.trim(),
      });
      setSubTitle('');
      setSubTagline('');
      setSubDesc('');
      setSubDemoUrl('');
      setSubVideoUrl('');
      await refreshUser();
      await loadDetail();
      setActiveTab('submissions');
      toast('Project submitted to Hackathon Gallery (+75 XP)', 'success');
    } catch (err) {
      toast(err.message || 'Could not submit project.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpvote = async (submId) => {
    try {
      const res = await communityService.upvoteHackathonSubmission(hack.id, submId);
      setHack(prev => ({
        ...prev,
        submissions: (prev.submissions || []).map(s =>
          s.id === submId ? { ...s, upvotes: res.upvotes, hasUpvoted: res.hasUpvoted } : s
        ),
      }));
    } catch (err) {
      toast(err.message || 'Could not upvote.', 'error');
    }
  };

  return (
    <div className="dashboard-layout">
      <div className="hide-mobile"><Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} /></div>
      <div className="show-mobile"><Sidebar isOpen={sidebarMobileOpen} onToggle={() => setSidebarMobileOpen(o => !o)} isMobile /></div>

      <main className={`dashboard-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`} style={{ paddingBottom: 80 }}>
        <div className="show-mobile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <button onClick={() => setSidebarMobileOpen(true)} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 6, padding: 8, cursor: 'pointer', display: 'flex' }}>
            <Menu size={18} color="var(--text-primary)" />
          </button>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, color: 'var(--text-primary)' }}>War Room</span>
          <div style={{ width: 34 }} />
        </div>

        <Link to="/hackathons" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', textDecoration: 'none', fontWeight: 500, fontSize: '0.82rem', marginBottom: 14 }}>
          <ArrowLeft size={14} /> Hackathons
        </Link>

        {loading || !hack ? (
          <Skeleton height={340} borderRadius={10} />
        ) : (
          <>
            {/* War Room Header */}
            <div className="card" style={{ padding: 24, marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 18 }}>
                <div style={{ flex: 1, minWidth: 260 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)',
                    }}>
                      {hack.logoText}
                    </div>
                    <div>
                      <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.5rem', margin: 0 }}>{hack.name}</h1>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                        {hack.startDate} → {hack.endDate} · {hack.mode} · {hack.prizePool}
                      </div>
                    </div>
                  </div>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.55, marginBottom: 12 }}>
                    {hack.description}
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {(hack.tracks || []).map(t => <span key={t} className="skill-tag">{t}</span>)}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 240 }}>
                  {mySquads.length > 0 && (
                    <div>
                      <label className="form-label" style={{ fontSize: '0.74rem' }}>Active Team / Squad</label>
                      <select className="input" style={{ height: 34, fontSize: '0.82rem', padding: '0 10px' }} value={selectedSquadId} onChange={e => setSelectedSquadId(e.target.value)}>
                        <option value="">Create new hackathon team</option>
                        {mySquads.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 8 }}>
                    {!hack.isRegistered && (
                      <button onClick={handleQuickRegister} className="btn btn-outline btn-sm" style={{ flex: 1 }}>
                        <CheckCircle size={13} /> Register
                      </button>
                    )}
                    <button onClick={handleLaunchWorkspace} disabled={launching} className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                      <FolderPlus size={13} /> {launching ? 'Launching...' : 'Launch Repo & Board'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* War Room Tabs */}
            <div style={{ display: 'flex', gap: 4, marginBottom: 20, borderBottom: '1px solid var(--border-color)', paddingBottom: 10, overflowX: 'auto' }} className="no-scrollbar">
              {[
                { id: 'teams', label: `Teammates & Squads (${hack.lookingForTeamList?.length || 0} open)` },
                { id: 'submit', label: 'Build & Submit Project' },
                { id: 'submissions', label: `Submissions Gallery (${hack.submissions?.length || 0})` },
              ].map(t => (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  style={{
                    padding: '7px 14px', borderRadius: 'var(--radius-sm)', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
                    background: activeTab === t.id ? 'var(--bg-tertiary)' : 'transparent',
                    color: activeTab === t.id ? 'var(--text-primary)' : 'var(--text-muted)',
                    fontWeight: activeTab === t.id ? 600 : 500, fontSize: '0.84rem',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* TAB 1: TEAMMATES & SQUADS */}
            {activeTab === 'teams' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18 }}>
                <div className="card" style={{ padding: 20 }}>
                  <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1rem', marginBottom: 14 }}>
                    Builders Looking for a Team
                  </h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {(hack.lookingForTeamList || []).length === 0 && (
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No solo builders marked &ldquo;Looking for Team&rdquo; yet.</p>
                    )}
                    {(hack.lookingForTeamList || []).map(b => (
                      <div key={b.userId} style={{ padding: 14, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <Avatar user={{ name: b.name, photoURL: b.photoURL }} size={34} />
                            <div>
                              <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{b.name}</div>
                              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{b.university || 'Builder'}</div>
                            </div>
                          </div>
                          {b.userId !== user?.id && (
                            <button onClick={() => handleTeamUp(b.userId, b.name)} className="btn btn-primary btn-sm">
                              <UserPlus size={13} /> Team Up
                            </button>
                          )}
                        </div>
                        {b.note && <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{b.note}</div>}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {(b.skills || []).map(sk => <span key={sk} className="skill-tag" style={{ fontSize: '0.7rem', padding: '1px 6px' }}>{sk}</span>)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card" style={{ padding: 20 }}>
                  <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1rem', marginBottom: 14 }}>
                    Registered Squads ({hack.registeredSquads?.length || 0})
                  </h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {(hack.registeredSquads || []).length === 0 && (
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No squads registered yet. Team up or launch a workspace to register yours.</p>
                    )}
                    {(hack.registeredSquads || []).map(sq => (
                      <Link key={sq.id} to={`/squads/${sq.id}`} style={{ textDecoration: 'none' }}>
                        <div style={{ padding: 14, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <strong style={{ color: 'var(--text-primary)', fontSize: '0.9rem' }}>{sq.name}</strong>
                            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--text-muted)' }}>{sq.memberCount}/{sq.maxMembers}</span>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 8 }}>{sq.tagline}</div>
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {(sq.techStack || []).slice(0, 4).map(t => <span key={t} className="skill-tag" style={{ fontSize: '0.7rem', padding: '1px 6px' }}>{t}</span>)}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: WORKSPACE & SUBMISSION PORTAL */}
            {activeTab === 'submit' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18 }}>
                <div className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.05rem' }}>
                    Your Hackathon Workspaces
                  </h2>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                    Launch a dedicated project board with starter hackathon tasks and a built-in Git repository (<code style={{ fontFamily: 'var(--font-mono)' }}>PITCH.md</code> + <code style={{ fontFamily: 'var(--font-mono)' }}>src/</code>) so your squad can push commits together.
                  </p>

                  {(hack.userHackProjects || []).map(hp => (
                    <div key={hp.id} style={{ padding: 14, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{hp.name}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Squad: {hp.squadName}</div>
                      </div>
                      <Link to={`/projects/${hp.id}`} className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
                        <GitBranch size={13} /> Open Code & Board
                      </Link>
                    </div>
                  ))}

                  <button onClick={handleLaunchWorkspace} disabled={launching} className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }}>
                    <FolderPlus size={14} /> {launching ? 'Launching...' : 'Launch New Hackathon Repo & Board'}
                  </button>
                </div>

                <div className="card" style={{ padding: 22 }}>
                  <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.05rem', marginBottom: 14 }}>
                    Submit Final Project (+75 XP)
                  </h2>
                  <form onSubmit={handleSubmitProject} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <div>
                        <label className="form-label">Track</label>
                        <select className="input" value={subTrack} onChange={e => setSubTrack(e.target.value)}>
                          {(hack.tracks || ['General']).map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="form-label">Linked Workspace</label>
                        <select className="input" value={subProjectId} onChange={e => setSubProjectId(e.target.value)}>
                          <option value="">External / None</option>
                          {(hack.userHackProjects || []).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="form-label">Project Title *</label>
                      <input className="input" placeholder="e.g. PulseGrid Copilot" value={subTitle} onChange={e => setSubTitle(e.target.value)} required />
                    </div>
                    <div>
                      <label className="form-label">One-line Tagline</label>
                      <input className="input" placeholder="e.g. Real-time team telemetry and sprint triage" value={subTagline} onChange={e => setSubTagline(e.target.value)} />
                    </div>
                    <div>
                      <label className="form-label">Architecture & Demo Summary *</label>
                      <textarea className="input" rows={3} placeholder="Problem solved, tech stack, and key features..." value={subDesc} onChange={e => setSubDesc(e.target.value)} required />
                    </div>
                    <div>
                      <label className="form-label">Git Repository URL</label>
                      <input className="input" placeholder="http://localhost:5000/git/proj_... or https://github.com/..." value={subRepoUrl} onChange={e => setSubRepoUrl(e.target.value)} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <div>
                        <label className="form-label">Live Demo URL</label>
                        <input type="url" className="input" placeholder="https://app.vercel.app" value={subDemoUrl} onChange={e => setSubDemoUrl(e.target.value)} />
                      </div>
                      <div>
                        <label className="form-label">Demo Video URL</label>
                        <input type="url" className="input" placeholder="https://youtu.be/..." value={subVideoUrl} onChange={e => setSubVideoUrl(e.target.value)} />
                      </div>
                    </div>
                    <button type="submit" disabled={submitting} className="btn btn-primary" style={{ marginTop: 4 }}>
                      <Send size={14} /> {submitting ? 'Submitting...' : 'Submit Hackathon Build'}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* TAB 3: SUBMISSIONS GALLERY */}
            {activeTab === 'submissions' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 16 }}>
                {(hack.submissions || []).map(subm => (
                  <div key={subm.id} className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                      <div>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--primary)', display: 'block', marginBottom: 4 }}>
                          {subm.track}
                        </span>
                        <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.05rem', margin: 0 }}>{subm.title}</h3>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                          by {subm.squadName} · {subm.relativeTime}
                        </div>
                      </div>
                      <button
                        onClick={() => handleUpvote(subm.id)}
                        className={subm.hasUpvoted ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm'}
                        style={{ padding: '4px 10px', fontFamily: 'var(--font-mono)' }}
                      >
                        <ArrowUp size={13} /> {subm.upvotes}
                      </button>
                    </div>

                    {subm.tagline && (
                      <div style={{ fontSize: '0.84rem', fontWeight: 500, color: 'var(--text-primary)' }}>{subm.tagline}</div>
                    )}
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5, flex: 1 }}>
                      {subm.description}
                    </p>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 10, borderTop: '1px solid var(--border-color)' }}>
                      {subm.projectId && (
                        <Link to={`/projects/${subm.projectId}`} className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
                          <GitBranch size={12} /> Repo & Board
                        </Link>
                      )}
                      {subm.demoUrl && (
                        <a href={subm.demoUrl} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
                          Live Demo <ExternalLink size={12} />
                        </a>
                      )}
                      {subm.videoUrl && (
                        <a href={subm.videoUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm" style={{ textDecoration: 'none', border: '1px solid var(--border-color)' }}>
                          <Play size={12} /> Video
                        </a>
                      )}
                    </div>
                  </div>
                ))}

                {(hack.submissions || []).length === 0 && (
                  <div className="empty-state" style={{ gridColumn: '1 / -1', padding: 48 }}>
                    <Trophy size={32} color="var(--text-muted)" style={{ margin: '0 auto 10px' }} />
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, marginBottom: 6 }}>No submissions yet</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginBottom: 16 }}>
                      Launch a project workspace and be the first team to submit!
                    </p>
                    <button onClick={() => setActiveTab('submit')} className="btn btn-primary btn-sm">Go to Submission Portal</button>
                  </div>
                )}
              </div>
            )}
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
