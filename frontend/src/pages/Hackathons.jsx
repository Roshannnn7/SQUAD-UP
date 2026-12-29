import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Modal from '../components/ui/Modal';
import { Skeleton } from '../components/ui/index';
import { Calendar, Users, ExternalLink, Menu, Bell, Plus, CheckCircle, ArrowRight } from 'lucide-react';
import { communityService } from '../services/communityService';
import { squadService } from '../services/squadService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';

function HackathonCard({ hack, onRegisterClick, onCancelRegistration }) {
  const statusMap = {
    registrations_open: { color: 'var(--secondary)', label: 'Open' },
    upcoming: { color: 'var(--text-secondary)', label: 'Upcoming' },
    live: { color: 'var(--accent)', label: 'Live Now' },
  };
  const status = statusMap[hack.status] || statusMap.upcoming;

  return (
    <div
      className="card"
      style={{
        padding: 20,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        borderColor: hack.isRegistered ? 'var(--primary)' : 'var(--border-color)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 38, height: 38, borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.82rem',
          }}>
            {hack.logoText}
          </div>
          <div>
            <Link to={`/hackathons/${hack.id}`} style={{ textDecoration: 'none' }}>
              <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.02rem', color: 'var(--text-primary)', marginBottom: 2 }}>
                {hack.name}
              </h3>
            </Link>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              {hack.mode} · {hack.prizePool}
            </div>
          </div>
        </div>
        <span style={{
          fontSize: '0.7rem', fontWeight: 500, fontFamily: 'var(--font-mono)',
          padding: '2px 8px', borderRadius: 'var(--radius-sm)',
          background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)',
          color: status.color,
        }}>
          {status.label}
        </span>
      </div>

      <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', lineHeight: 1.5, flex: 1 }}>
        {hack.description}
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: '0.76rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Calendar size={12} /> {hack.startDate} → {hack.endDate}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Users size={12} /> {hack.registrationCount} builders · {hack.submissionCount || 0} submissions
        </span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
        {(hack.tracks || []).map(track => (
          <span key={track} className="skill-tag" style={{ fontSize: '0.72rem', padding: '2px 7px' }}>{track}</span>
        ))}
      </div>

      {hack.lookingForTeamList?.length > 0 && (
        <div style={{ padding: '8px 10px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
          <strong style={{ color: 'var(--text-primary)' }}>{hack.lookingForTeamList.length}</strong> builder(s) looking for a team: {hack.lookingForTeamList.map(x => x.name).join(', ')}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, paddingTop: 10, borderTop: '1px solid var(--border-color)' }}>
        <Link to={`/hackathons/${hack.id}`} className="btn btn-primary btn-sm" style={{ flex: 1, textDecoration: 'none' }}>
          War Room <ArrowRight size={13} />
        </Link>
        {hack.isRegistered ? (
          <button onClick={() => onCancelRegistration(hack.id)} className="btn btn-outline btn-sm" title="Cancel registration">
            <CheckCircle size={13} color="var(--secondary)" /> {hack.registeredSquad ? hack.registeredSquad : 'Joined'}
          </button>
        ) : (
          <button onClick={() => onRegisterClick(hack)} className="btn btn-outline btn-sm">
            Register
          </button>
        )}
        {hack.externalUrl && (
          <a href={hack.externalUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm" style={{ border: '1px solid var(--border-color)', padding: '0 10px' }}>
            <ExternalLink size={13} />
          </a>
        )}
      </div>
    </div>
  );
}

export default function Hackathons() {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [filter, setFilter] = useState('All');
  const [hackathons, setHackathons] = useState([]);
  const [mySquads, setMySquads] = useState([]);
  const [loading, setLoading] = useState(true);

  const [regTarget, setRegTarget] = useState(null);
  const [regSquadId, setRegSquadId] = useState('');
  const [lookingForTeam, setLookingForTeam] = useState(true);
  const [regNote, setRegNote] = useState('');

  const [showHost, setShowHost] = useState(false);
  const [hostName, setHostName] = useState('');
  const [hostDesc, setHostDesc] = useState('');
  const [hostStart, setHostStart] = useState('');
  const [hostEnd, setHostEnd] = useState('');
  const [hostMode, setHostMode] = useState('Online');
  const [hostPrize, setHostPrize] = useState('₹25,000');
  const [hostTracks, setHostTracks] = useState('AI/ML, Web Dev');

  const { user, updateUser, refreshUser } = useAuth();
  const toast = useToast();

  const filters = ['All', 'Registrations Open', 'Upcoming', 'Online', 'Offline'];

  const loadData = useCallback(async () => {
    try {
      const [hackList, squadList] = await Promise.all([
        communityService.getHackathons(),
        squadService.getAll(),
      ]);
      setHackathons(hackList);
      setMySquads(squadList.filter(s => (s.members || []).some(m => m.id === user?.id)));
    } catch (err) {
      toast(err.message || 'Could not load hackathons.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user?.id, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!regTarget) return;
    try {
      const res = await communityService.registerHackathon(regTarget.id, {
        squadId: regSquadId || null,
        lookingForTeam,
        note: regNote,
      });
      await refreshUser();
      const targetId = regTarget.id;
      setRegTarget(null);
      setRegNote('');
      toast(`Registered for ${regTarget.name}${res.xpEarned ? ` (+${res.xpEarned} XP)` : ''}`, 'success');
      navigate(`/hackathons/${targetId}`);
    } catch (err) {
      toast(err.message || 'Registration failed.', 'error');
    }
  };

  const handleCancelRegistration = async (hackId) => {
    try {
      await communityService.unregisterHackathon(hackId);
      toast('Registration cancelled.', 'info');
      await loadData();
    } catch (err) {
      toast(err.message || 'Could not cancel.', 'error');
    }
  };

  const handleHostHackathon = async (e) => {
    e.preventDefault();
    try {
      const created = await communityService.createHackathon({
        name: hostName,
        description: hostDesc,
        startDate: hostStart,
        endDate: hostEnd,
        mode: hostMode,
        prizePool: hostPrize,
        tracks: hostTracks,
      });
      setShowHost(false);
      setHostName('');
      setHostDesc('');
      toast('Hackathon published!', 'success');
      navigate(`/hackathons/${created.id}`);
    } catch (err) {
      toast(err.message || 'Could not host hackathon.', 'error');
    }
  };

  const handleEnableAlerts = async () => {
    try {
      await updateUser({ notificationPrefs: { hackathonAlerts: true } });
      toast('Hackathon alerts enabled.', 'success');
    } catch (err) {
      toast(err.message || 'Could not save preference.', 'error');
    }
  };

  const filteredHacks = hackathons.filter(h => {
    if (filter === 'All') return true;
    if (filter === 'Registrations Open') return h.status === 'registrations_open';
    if (filter === 'Upcoming') return h.status === 'upcoming';
    if (filter === 'Online') return h.mode.toLowerCase().includes('online');
    if (filter === 'Offline') return h.mode.toLowerCase().includes('offline');
    return true;
  });

  return (
    <div className="dashboard-layout">
      <div className="hide-mobile"><Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} /></div>
      <div className="show-mobile"><Sidebar isOpen={sidebarMobileOpen} onToggle={() => setSidebarMobileOpen(o => !o)} isMobile /></div>

      <main className={`dashboard-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`} style={{ paddingBottom: 60 }}>
        <div className="show-mobile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <button onClick={() => setSidebarMobileOpen(true)} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 6, padding: 8, cursor: 'pointer', display: 'flex' }}>
            <Menu size={18} color="var(--text-primary)" />
          </button>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, color: 'var(--text-primary)' }}>Hackathons</span>
          <div style={{ width: 34 }} />
        </div>

        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16,
          paddingBottom: 20, marginBottom: 22, borderBottom: '1px solid var(--border-color)',
        }}>
          <div>
            <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.55rem', color: 'var(--text-primary)', marginBottom: 4 }}>
              Hackathons & War Rooms
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Form teams, launch hackathon project workspaces + Git repos, and submit finished builds.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {hackathons.length} events · {hackathons.reduce((acc, h) => acc + (h.registrationCount || 0), 0)} builders
            </span>
            <button onClick={() => setShowHost(true)} className="btn btn-primary btn-sm">
              <Plus size={14} /> Host Hackathon
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, marginBottom: 22, overflowX: 'auto' }} className="no-scrollbar">
          {filters.map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{
                padding: '6px 13px', borderRadius: 'var(--radius-sm)', whiteSpace: 'nowrap',
                background: filter === f ? 'var(--text-primary)' : 'var(--bg-secondary)',
                border: `1px solid ${filter === f ? 'var(--text-primary)' : 'var(--border-color)'}`,
                color: filter === f ? 'var(--bg-primary)' : 'var(--text-secondary)',
                fontSize: '0.82rem', fontWeight: 500, cursor: 'pointer',
              }}
            >{f}</button>
          ))}
        </div>

        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
            {[1, 2, 3].map(i => <Skeleton key={i} height={260} borderRadius={10} />)}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
            {filteredHacks.map(hack => (
              <HackathonCard
                key={hack.id}
                hack={hack}
                onRegisterClick={(h) => { setRegTarget(h); setRegSquadId(mySquads[0]?.id || ''); }}
                onCancelRegistration={handleCancelRegistration}
              />
            ))}
          </div>
        )}

        <div className="card" style={{ marginTop: 32, padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Bell size={18} color="var(--text-secondary)" />
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Hackathon notifications</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Get alerted when new student hackathons open for registration</div>
            </div>
          </div>
          <button onClick={handleEnableAlerts} className="btn btn-outline btn-sm">
            {user?.notificationPrefs?.hackathonAlerts ? 'Alerts enabled' : 'Enable notifications'}
          </button>
        </div>

        {/* Register Modal */}
        <Modal isOpen={Boolean(regTarget)} onClose={() => setRegTarget(null)} title={`Register: ${regTarget?.name || ''}`}>
          <form onSubmit={handleRegisterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label className="form-label">Register With Squad (Optional)</label>
              <select className="input" value={regSquadId} onChange={e => setRegSquadId(e.target.value)}>
                <option value="">Solo / Looking for Squad</option>
                {mySquads.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: '0.86rem' }}>
              <input type="checkbox" checked={lookingForTeam} onChange={e => setLookingForTeam(e.target.checked)} style={{ accentColor: 'var(--primary)' }} />
              List me in the War Room as &ldquo;Looking for Teammates&rdquo;
            </label>
            <div>
              <label className="form-label">Role / Skills Note</label>
              <input className="input" placeholder="e.g. React/Node engineer looking for ML teammate" value={regNote} onChange={e => setRegNote(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => setRegTarget(null)} className="btn btn-ghost">Cancel</button>
              <button type="submit" className="btn btn-primary">Confirm Registration (+50 XP)</button>
            </div>
          </form>
        </Modal>

        {/* Host Hackathon Modal */}
        <Modal isOpen={showHost} onClose={() => setShowHost(false)} title="List a Hackathon">
          <form onSubmit={handleHostHackathon} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input className="input" placeholder="Hackathon Name *" value={hostName} onChange={e => setHostName(e.target.value)} required />
            <textarea className="input" rows={3} placeholder="Theme, tracks, and rules *" value={hostDesc} onChange={e => setHostDesc(e.target.value)} required />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label className="form-label">Start Date</label>
                <input type="date" className="input" value={hostStart} onChange={e => setHostStart(e.target.value)} required />
              </div>
              <div>
                <label className="form-label">End Date</label>
                <input type="date" className="input" value={hostEnd} onChange={e => setHostEnd(e.target.value)} required />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <select className="input" value={hostMode} onChange={e => setHostMode(e.target.value)}>
                <option value="Online">Online</option>
                <option value="Offline">Offline</option>
                <option value="Online + Offline">Online + Offline</option>
              </select>
              <input className="input" placeholder="Prize Pool (e.g. ₹50,000)" value={hostPrize} onChange={e => setHostPrize(e.target.value)} />
            </div>
            <input className="input" placeholder="Tracks (comma-separated)" value={hostTracks} onChange={e => setHostTracks(e.target.value)} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => setShowHost(false)} className="btn btn-ghost">Cancel</button>
              <button type="submit" className="btn btn-primary">Publish Hackathon</button>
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
