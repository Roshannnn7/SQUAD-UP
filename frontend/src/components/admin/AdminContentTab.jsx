import { useState } from 'react';
import { Trash2, Pin, Plus, Swords, Users, MessageSquare, BookOpen, Brain, Mail } from 'lucide-react';

export default function AdminContentTab({
  content,
  onCreateHackathon,
  onUpdateHackathonStatus,
  onDeleteHackathon,
  onDeleteSquad,
  onTogglePinThread,
  onDeleteThread,
  onDeleteResource,
  onToggleMentor,
  onDeleteMentor,
}) {
  const [section, setSection] = useState('hackathons');
  const [hackName, setHackName] = useState('');
  const [hackDesc, setHackDesc] = useState('');
  const [hackStart, setHackStart] = useState('');
  const [hackEnd, setHackEnd] = useState('');
  const [hackPrize, setHackPrize] = useState('$2,500');
  const [hackTracks, setHackTracks] = useState('AI/ML, Web3, Open Innovation');
  const [creatingHack, setCreatingHack] = useState(false);

  const sections = [
    { id: 'hackathons', label: `Hackathons (${content?.hackathons?.length || 0})`, icon: Swords },
    { id: 'squads', label: `Squads (${content?.squads?.length || 0})`, icon: Users },
    { id: 'threads', label: `Forum (${content?.threads?.length || 0})`, icon: MessageSquare },
    { id: 'mentors', label: `Mentors (${content?.mentors?.length || 0})`, icon: Brain },
    { id: 'resources', label: `Resources (${content?.resources?.length || 0})`, icon: BookOpen },
    { id: 'subscribers', label: `Subscribers (${content?.subscribers?.length || 0})`, icon: Mail },
  ];

  const handleAddHackathon = async (e) => {
    e.preventDefault();
    if (!hackName.trim() || !hackDesc.trim() || !hackStart || !hackEnd) return;
    setCreatingHack(true);
    try {
      await onCreateHackathon({
        name: hackName.trim(),
        description: hackDesc.trim(),
        startDate: hackStart,
        endDate: hackEnd,
        prizePool: hackPrize.trim(),
        tracks: hackTracks.split(',').map(s => s.trim()).filter(Boolean),
      });
      setHackName('');
      setHackDesc('');
      setHackStart('');
      setHackEnd('');
    } finally {
      setCreatingHack(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {sections.map(s => {
          const Icon = s.icon;
          return (
            <button
              key={s.id}
              onClick={() => setSection(s.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-color)',
                cursor: 'pointer',
                fontSize: '0.82rem',
                fontWeight: 600,
                background: section === s.id ? 'var(--primary)' : 'var(--bg-secondary)',
                color: section === s.id ? '#fff' : 'var(--text-secondary)',
              }}
            >
              <Icon size={14} /> {s.label}
            </button>
          );
        })}
      </div>

      {section === 'hackathons' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <form onSubmit={handleAddHackathon} className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h4 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '0.96rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Plus size={15} color="var(--primary)" /> Publish New Hackathon
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              <div>
                <label className="form-label">Hackathon Name *</label>
                <input className="input" placeholder="e.g. Global Buildathon" value={hackName} onChange={e => setHackName(e.target.value)} required />
              </div>
              <div>
                <label className="form-label">Prize Pool</label>
                <input className="input" placeholder="e.g. $2,500" value={hackPrize} onChange={e => setHackPrize(e.target.value)} />
              </div>
              <div>
                <label className="form-label">Start Date *</label>
                <input type="date" aria-label="Start Date" className="input" value={hackStart} onChange={e => setHackStart(e.target.value)} required />
              </div>
              <div>
                <label className="form-label">End Date *</label>
                <input type="date" aria-label="End Date" className="input" value={hackEnd} onChange={e => setHackEnd(e.target.value)} required />
              </div>
            </div>
            <input className="input" placeholder="Tracks (comma-separated)" value={hackTracks} onChange={e => setHackTracks(e.target.value)} />
            <textarea className="input" rows={2} placeholder="Short description *" value={hackDesc} onChange={e => setHackDesc(e.target.value)} required />
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" disabled={creatingHack} className="btn btn-primary btn-sm">
                <Plus size={14} /> {creatingHack ? 'Creating...' : 'Create Hackathon'}
              </button>
            </div>
          </form>

          {(content?.hackathons || []).map(h => (
            <div key={h.id} className="card" style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)' }}>{h.name}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {h.startDate} → {h.endDate} · {h.prizePool} · {h.registrationCount} registrations
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <select
                  className="input"
                  style={{ width: 124, height: 32, padding: '0 8px', fontSize: '0.8rem' }}
                  value={h.status}
                  onChange={e => onUpdateHackathonStatus(h.id, e.target.value)}
                >
                  <option value="upcoming">Upcoming</option>
                  <option value="ongoing">Ongoing</option>
                  <option value="completed">Completed</option>
                </select>
                <button onClick={() => onDeleteHackathon(h.id)} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent)' }}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {section === 'squads' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {(content?.squads || []).map(sq => (
            <div key={sq.id} className="card" style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.94rem', color: 'var(--text-primary)' }}>{sq.name}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {sq.tagline} · {sq.memberCount}/{sq.maxMembers} members · {sq.status}
                </div>
              </div>
              <button onClick={() => onDeleteSquad(sq.id)} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent)' }}>
                <Trash2 size={14} /> Delete
              </button>
            </div>
          ))}
        </div>
      )}

      {section === 'threads' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {(content?.threads || []).map(th => (
            <div key={th.id} className="card" style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.94rem', color: 'var(--text-primary)' }}>
                  {th.isPinned ? '📌 ' : ''}{th.title}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {th.category} · by {th.authorName} · {th.replies} replies · {th.upvotes} upvotes
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => onTogglePinThread(th.id)} className="btn btn-outline btn-sm">
                  <Pin size={13} /> {th.isPinned ? 'Unpin' : 'Pin'}
                </button>
                <button onClick={() => onDeleteThread(th.id)} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent)' }}>
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {section === 'mentors' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {(content?.mentors || []).map(m => (
            <div key={m.id} className="card" style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.94rem', color: 'var(--text-primary)' }}>{m.name}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {m.title} @ {m.company} · ★ {m.rating} · {m.totalSessions} sessions
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => onToggleMentor(m.id, !m.isAvailable)} className="btn btn-outline btn-sm">
                  {m.isAvailable ? 'Set Unavailable' : 'Set Available'}
                </button>
                <button onClick={() => onDeleteMentor(m.id)} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent)' }}>
                  <Trash2 size={14} /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {section === 'resources' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {(content?.resources || []).map(r => (
            <div key={r.id} className="card" style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.94rem', color: 'var(--text-primary)' }}>{r.title}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {r.category} · {r.type} · by {r.submittedByName} · {r.upvotes} upvotes
                </div>
              </div>
              <button onClick={() => onDeleteResource(r.id)} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent)' }}>
                <Trash2 size={14} /> Delete
              </button>
            </div>
          ))}
        </div>
      )}

      {section === 'subscribers' && (
        <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {(content?.subscribers || []).map(sub => (
            <div key={sub.id} style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 8, borderBottom: '1px solid var(--border-color)', fontSize: '0.86rem' }}>
              <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{sub.email}</span>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>{(sub.createdAt || '').slice(0, 10)}</span>
            </div>
          ))}
          {(content?.subscribers || []).length === 0 && (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>No newsletter subscribers yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
