import { useState } from 'react';
import { Send, Bell, Megaphone, Trophy, Calendar, Users, AlertTriangle } from 'lucide-react';

const TYPE_META = {
  announcement: { label: 'Announcement', icon: Megaphone, color: 'var(--primary)' },
  hackathon: { label: 'Hackathon Alert', icon: Trophy, color: '#F43F5E' },
  mentor: { label: 'Mentor Update', icon: Calendar, color: 'var(--accent-alt)' },
  squad: { label: 'Squad / Community', icon: Users, color: 'var(--secondary)' },
  warning: { label: 'Important Notice', icon: AlertTriangle, color: 'var(--warning)' },
};

const QUICK_LINKS = [
  { label: 'Notifications', path: '/notifications' },
  { label: 'Hackathons', path: '/hackathons' },
  { label: 'Squads', path: '/squads' },
  { label: 'Mentors', path: '/mentors' },
  { label: 'Forum', path: '/forum' },
];

export default function AdminBroadcastTab({ users, onBroadcast }) {
  const [audience, setAudience] = useState('all');
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [type, setType] = useState('announcement');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [link, setLink] = useState('/notifications');
  const [sending, setSending] = useState(false);

  const toggleUser = (id) => {
    setSelectedUserIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const activeUsers = users.filter(u => u.status !== 'suspended');
  const filteredPickers = activeUsers.filter(u => {
    if (!userSearch.trim()) return true;
    const q = userSearch.trim().toLowerCase();
    return `${u.name} ${u.email}`.toLowerCase().includes(q);
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setSending(true);
    try {
      await onBroadcast({
        audience,
        userIds: selectedUserIds,
        type,
        title: title.trim(),
        description: description.trim(),
        link: link.trim(),
      });
      setTitle('');
      setDescription('');
      setSelectedUserIds([]);
    } finally {
      setSending(false);
    }
  };

  const previewMeta = TYPE_META[type] || TYPE_META.announcement;
  const PreviewIcon = previewMeta.icon;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20, alignItems: 'start' }}>
      <form onSubmit={handleSubmit} className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.05rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Bell size={18} color="var(--primary)" /> Send Platform Notification
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <label className="form-label">Audience</label>
            <select className="input" value={audience} onChange={e => setAudience(e.target.value)}>
              <option value="all">All Active Users ({activeUsers.length})</option>
              <option value="students">Students Only</option>
              <option value="mentors">Mentors Only</option>
              <option value="admins">Admins Only</option>
              <option value="specific">Selected Users ({selectedUserIds.length})</option>
            </select>
          </div>
          <div>
            <label className="form-label">Notification Type</label>
            <select className="input" value={type} onChange={e => setType(e.target.value)}>
              {Object.entries(TYPE_META).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
          </div>
        </div>

        {audience === 'specific' && (
          <div style={{ padding: 12, borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', background: 'var(--bg-tertiary)' }}>
            <input
              className="input"
              style={{ marginBottom: 8, height: 34, fontSize: '0.82rem' }}
              placeholder="Filter users to select..."
              value={userSearch}
              onChange={e => setUserSearch(e.target.value)}
            />
            <div style={{ maxHeight: 160, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {filteredPickers.map(u => (
                <label key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', cursor: 'pointer', padding: '4px 6px' }}>
                  <input
                    type="checkbox"
                    checked={selectedUserIds.includes(u.id)}
                    onChange={() => toggleUser(u.id)}
                  />
                  <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{u.name}</span>
                  <span style={{ color: 'var(--text-muted)' }}>({u.email})</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="form-label">Title *</label>
          <input
            className="input"
            placeholder="e.g. Spring Hackathon Registration Open!"
            value={title}
            onChange={e => setTitle(e.target.value)}
            maxLength={100}
            required
          />
        </div>

        <div>
          <label className="form-label">Message *</label>
          <textarea
            className="input"
            rows={4}
            placeholder="Write the announcement or alert users will receive in real time..."
            value={description}
            onChange={e => setDescription(e.target.value)}
            style={{ resize: 'vertical' }}
            required
          />
        </div>

        <div>
          <label className="form-label">Destination Link (Optional)</label>
          <input
            className="input"
            placeholder="/hackathons"
            value={link}
            onChange={e => setLink(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            {QUICK_LINKS.map(q => (
              <button
                key={q.path}
                type="button"
                onClick={() => setLink(q.path)}
                className="btn btn-outline btn-sm"
                style={{ fontSize: '0.72rem', padding: '2px 8px' }}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={sending || (audience === 'specific' && selectedUserIds.length === 0)}
          className="btn btn-primary"
          style={{ width: '100%' }}
        >
          <Send size={14} /> {sending ? 'Sending...' : 'Send Notification'}
        </button>
      </form>

      {/* Live Preview */}
      <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          Inbox Preview
        </div>
        <div style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 14,
          padding: 16,
          borderRadius: 'var(--radius-lg)',
          background: 'rgba(10, 132, 255, 0.08)',
          border: '1px solid var(--border-color)',
        }}>
          <div style={{
            width: 38,
            height: 38,
            borderRadius: 10,
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}>
            <PreviewIcon size={17} color={previewMeta.color} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span style={{ fontWeight: 600, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                {title.trim() || 'Notification title appears here'}
              </span>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>just now</span>
            </div>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {description.trim() || 'Your announcement message will appear in every matched user’s notification center and live toast.'}
            </p>
            {link.trim() && (
              <div style={{ fontSize: '0.75rem', color: 'var(--primary)', marginTop: 6 }}>
                Links to {link.trim()}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
