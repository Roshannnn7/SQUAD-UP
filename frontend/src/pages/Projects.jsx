import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Modal from '../components/ui/Modal';
import { ProgressBar, Skeleton } from '../components/ui/index';
import { FolderOpen, Plus, Calendar, GitBranch, ArrowRight, Menu } from 'lucide-react';
import { projectService } from '../services/projectService';
import { squadService } from '../services/squadService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';

export default function Projects() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [projects, setProjects] = useState([]);
  const [mySquads, setMySquads] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [squadId, setSquadId] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState('');
  const [template, setTemplate] = useState('fullstack');
  const [githubRepoUrl, setGithubRepoUrl] = useState('');
  const [creating, setCreating] = useState(false);

  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const loadData = useCallback(async () => {
    try {
      const [projList, squadList] = await Promise.all([
        projectService.getAll(),
        squadService.getAll(),
      ]);
      setProjects(projList);
      const mine = squadList.filter(s => (s.members || []).some(m => m.id === user?.id));
      setMySquads(mine);
      if (mine.length > 0 && !squadId) setSquadId(mine[0].id);
    } catch (err) {
      toast(err.message || 'Could not load projects.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user?.id, squadId, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim() || !squadId) {
      toast('Project name and squad are required.', 'warning');
      return;
    }
    setCreating(true);
    try {
      const res = await projectService.create({
        name: name.trim(),
        squadId,
        description: description.trim(),
        deadline,
        template,
        githubRepoUrl: githubRepoUrl.trim(),
      });
      await refreshUser();
      toast('Project & Git repository initialized (+40 XP)', 'success');
      setShowCreate(false);
      navigate(`/projects/${res.data.id}`);
    } catch (err) {
      toast(err.message || 'Could not create project.', 'error');
    } finally {
      setCreating(false);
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
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, color: 'var(--text-primary)' }}>Projects</span>
          <div style={{ width: 34 }} />
        </div>

        <div style={{
          display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
          paddingBottom: 20, marginBottom: 24, borderBottom: '1px solid var(--border-color)',
          flexWrap: 'wrap', gap: 16,
        }}>
          <div>
            <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.55rem', color: 'var(--text-primary)', marginBottom: 4 }}>
              Projects & Repositories
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Collaborate across shared Kanban boards, branches, code reviews, and Git push remotes.
            </p>
          </div>
          {mySquads.length > 0 ? (
            <button onClick={() => setShowCreate(true)} className="btn btn-primary btn-sm">
              <Plus size={15} /> New Project
            </button>
          ) : (
            <Link to="/squads" className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
              Join or Create a Squad
            </Link>
          )}
        </div>

        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 16 }}>
            {[1, 2, 3].map(i => <Skeleton key={i} height={190} borderRadius={10} />)}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 16 }}>
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="card"
                style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div>
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 2 }}>{proj.name}</h3>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{proj.squadName}</span>
                  </div>
                  <span style={{
                    fontSize: '0.72rem', fontWeight: 500, fontFamily: 'var(--font-mono)',
                    color: proj.isMember ? 'var(--secondary)' : 'var(--text-secondary)',
                    background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)',
                    padding: '2px 8px', borderRadius: 'var(--radius-sm)',
                  }}>
                    {proj.isMember ? 'Member' : proj.status}
                  </span>
                </div>

                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5, flex: 1 }}>
                  {proj.description || 'Collaborative repository and Kanban board.'}
                </p>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', marginBottom: 6 }}>
                    <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{proj.tasksDone}/{proj.tasksTotal} tasks</span>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>{proj.progress}%</span>
                  </div>
                  <ProgressBar value={proj.progress} color="var(--primary)" height={4} />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, borderTop: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Calendar size={12} /> {proj.deadline || 'Open'}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontFamily: 'var(--font-mono)' }}>
                      <GitBranch size={12} /> main
                    </span>
                  </div>
                  <Link to={`/projects/${proj.id}`} className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
                    Workspace <ArrowRight size={13} />
                  </Link>
                </div>
              </div>
            ))}

            {projects.length === 0 && (
              <div className="empty-state" style={{ gridColumn: '1 / -1', padding: 48 }}>
                <FolderOpen size={36} color="var(--text-muted)" style={{ margin: '0 auto 12px' }} />
                <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, marginBottom: 6 }}>No projects yet</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>Create a squad project to initialize a Kanban board and shared Git repository.</p>
              </div>
            )}
          </div>
        )}

        <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="Create Project & Repository">
          <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label className="form-label">Squad</label>
              <select className="input" value={squadId} onChange={e => setSquadId(e.target.value)} required>
                {mySquads.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Project Name *</label>
              <input className="input" placeholder="e.g. Realtime Code Reviewer" value={name} onChange={e => setName(e.target.value)} required />
            </div>
            <div>
              <label className="form-label">Description</label>
              <textarea className="input" rows={2} placeholder="Goals and architecture..." value={description} onChange={e => setDescription(e.target.value)} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label className="form-label">Starter Repository Template</label>
                <select className="input" value={template} onChange={e => setTemplate(e.target.value)}>
                  <option value="fullstack">Node / React Starter</option>
                  <option value="ai-python">Python FastAPI AI</option>
                  <option value="hackathon">Hackathon MVP + Pitch</option>
                  <option value="blank">Blank README + .gitignore</option>
                </select>
              </div>
              <div>
                <label className="form-label">Target Deadline</label>
                <input type="date" className="input" value={deadline} onChange={e => setDeadline(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="form-label">External GitHub Repo (Optional)</label>
              <input className="input" placeholder="https://github.com/org/repo" value={githubRepoUrl} onChange={e => setGithubRepoUrl(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              <button type="button" onClick={() => setShowCreate(false)} className="btn btn-ghost">Cancel</button>
              <button type="submit" disabled={creating} className="btn btn-primary">
                {creating ? 'Initializing...' : 'Create Project & Repo'}
              </button>
            </div>
          </form>
        </Modal>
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
