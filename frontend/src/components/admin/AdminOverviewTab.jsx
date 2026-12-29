import {
  Users, FolderOpen, ShieldAlert, MessageSquare, Swords, BookOpen,
  Mail, Award, Bell, ArrowUpRight, Activity
} from 'lucide-react';

export default function AdminOverviewTab({ overview, onNavigateTab }) {
  const stats = overview?.stats || {};
  const kpis = [
    { label: 'Total Users', value: stats.totalUsers ?? 0, sub: `${stats.students ?? 0} students · ${stats.mentors ?? 0} mentors · ${stats.admins ?? 0} admin`, icon: Users, color: 'var(--primary)' },
    { label: 'Open Reports', value: stats.openReports ?? 0, sub: `${stats.suspendedUsers ?? 0} suspended accounts`, icon: ShieldAlert, color: (stats.openReports || 0) > 0 ? 'var(--accent)' : 'var(--secondary)' },
    { label: 'Active Squads', value: stats.totalSquads ?? 0, sub: `${stats.totalProjects ?? 0} projects · ${stats.doneTasks ?? 0}/${stats.totalTasks ?? 0} tasks done`, icon: FolderOpen, color: '#60A5FA' },
    { label: 'Hackathons', value: stats.totalHackathons ?? 0, sub: `${stats.totalSessions ?? 0} mentor sessions`, icon: Swords, color: '#F59E0B' },
    { label: 'Forum Threads', value: stats.totalThreads ?? 0, sub: `${stats.totalResources ?? 0} curated resources`, icon: MessageSquare, color: '#A78BFA' },
    { label: 'Subscribers', value: stats.subscribers ?? 0, sub: 'Newsletter opt-ins', icon: Mail, color: 'var(--secondary)' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* KPI Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 14 }}>
        {kpis.map(k => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  {k.label}
                </span>
                <Icon size={16} color={k.color} />
              </div>
              <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.75rem', color: 'var(--text-primary)', lineHeight: 1.1 }}>
                {k.value}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{k.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
        <button
          onClick={() => onNavigateTab('notifications')}
          className="card"
          style={{ padding: 16, textAlign: 'left', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid var(--border-color)' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Bell size={18} color="var(--primary)" />
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>Broadcast Notification</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Alert all users or specific roles</div>
            </div>
          </div>
          <ArrowUpRight size={16} color="var(--text-muted)" />
        </button>

        <button
          onClick={() => onNavigateTab('reports')}
          className="card"
          style={{ padding: 16, textAlign: 'left', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid var(--border-color)' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <ShieldAlert size={18} color="var(--accent)" />
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>Review Reports ({stats.openReports ?? 0})</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Warn, suspend, or remove flagged users</div>
            </div>
          </div>
          <ArrowUpRight size={16} color="var(--text-muted)" />
        </button>

        <button
          onClick={() => onNavigateTab('content')}
          className="card"
          style={{ padding: 16, textAlign: 'left', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid var(--border-color)' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <BookOpen size={18} color="var(--secondary)" />
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>Manage Site Content</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Hackathons, squads, forum & mentors</div>
            </div>
          </div>
          <ArrowUpRight size={16} color="var(--text-muted)" />
        </button>
      </div>

      {/* Recent Signups & Audit Log */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Award size={16} color="var(--primary)" /> Recent Members
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(overview?.recentUsers || []).map(u => (
              <div key={u.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingBottom: 8, borderBottom: '1px solid var(--border-color)' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.86rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {u.name}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {u.email}
                  </div>
                </div>
                <span className="skill-tag" style={{ fontSize: '0.7rem', textTransform: 'capitalize', flexShrink: 0 }}>
                  {u.role}
                </span>
              </div>
            ))}
            {(overview?.recentUsers || []).length === 0 && (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No users found.</p>
            )}
          </div>
        </div>

        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={16} color="var(--secondary)" /> Recent Admin Actions
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(overview?.auditLogs || []).slice(0, 6).map(log => (
              <div key={log.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, paddingBottom: 8, borderBottom: '1px solid var(--border-color)' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-primary)' }}>{log.summary}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>by {log.adminName} · {log.action}</div>
                </div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', flexShrink: 0 }}>{log.time}</span>
              </div>
            ))}
            {(overview?.auditLogs || []).length === 0 && (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No moderation or broadcast actions logged yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
