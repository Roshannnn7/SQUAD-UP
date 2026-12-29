import { useState } from 'react';
import { ShieldAlert, AlertTriangle, Ban, Trash2, CheckCircle, XCircle } from 'lucide-react';
import Modal from '../ui/Modal';

const STATUS_BADGE = {
  open: { bg: 'rgba(239,68,68,0.14)', color: 'var(--accent)', label: 'Open' },
  reviewing: { bg: 'rgba(245,158,11,0.14)', color: 'var(--warning)', label: 'Reviewing' },
  resolved: { bg: 'rgba(34,197,94,0.14)', color: 'var(--secondary)', label: 'Resolved' },
  dismissed: { bg: 'var(--bg-tertiary)', color: 'var(--text-muted)', label: 'Dismissed' },
};

export default function AdminReportsTab({ reports, onModerateReport }) {
  const [statusFilter, setStatusFilter] = useState('open');
  const [pendingAction, setPendingAction] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const visible = statusFilter === 'all' ? reports : reports.filter(r => r.status === statusFilter);

  const runAction = async (report, action, status = 'resolved', resolutionNote = '') => {
    setBusy(true);
    try {
      await onModerateReport(report.id, { action, status, resolutionNote });
      setPendingAction(null);
      setNote('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {['open', 'reviewing', 'resolved', 'dismissed', 'all'].map(st => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            style={{
              padding: '6px 14px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-color)',
              cursor: 'pointer',
              fontSize: '0.82rem',
              fontWeight: 600,
              textTransform: 'capitalize',
              background: statusFilter === st ? 'var(--primary)' : 'var(--bg-secondary)',
              color: statusFilter === st ? '#fff' : 'var(--text-secondary)',
            }}
          >
            {st} ({st === 'all' ? reports.length : reports.filter(r => r.status === st).length})
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {visible.map(r => {
          const badge = STATUS_BADGE[r.status] || STATUS_BADGE.open;
          const isClosed = r.status === 'resolved' || r.status === 'dismissed';
          return (
            <div key={r.id} className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: 5, background: badge.bg, color: badge.color }}>
                      {badge.label}
                    </span>
                    <span className="skill-tag" style={{ fontSize: '0.72rem', textTransform: 'capitalize' }}>
                      {r.targetType.replace('_', ' ')}
                    </span>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--warning)' }}>
                      Reason: {r.reason}
                    </span>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '0.96rem', color: 'var(--text-primary)' }}>
                    {r.targetLabel || r.targetId}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    Reported by <strong>{r.reporter?.name}</strong> ({r.reporter?.email}) · {r.timeAgo}
                    {r.reportedUser && (
                      <> · Account: <strong>{r.reportedUser.name}</strong> ({r.reportedUser.status})</>
                    )}
                  </div>
                </div>
              </div>

              {r.details && (
                <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-md)', background: 'var(--bg-tertiary)', fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {r.details}
                </div>
              )}

              {r.resolutionNote && (
                <div style={{ fontSize: '0.8rem', color: 'var(--secondary)' }}>
                  Resolution: {r.resolutionNote}
                </div>
              )}

              {!isClosed && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 8, borderTop: '1px solid var(--border-color)' }}>
                  {r.reportedUser && (
                    <>
                      <button
                        onClick={() => { setPendingAction({ report: r, action: 'warn_user', label: 'Send Warning Notification' }); setNote(''); }}
                        disabled={busy}
                        className="btn btn-outline btn-sm"
                      >
                        <AlertTriangle size={13} /> Warn User
                      </button>
                      <button
                        onClick={() => { setPendingAction({ report: r, action: 'suspend_user', label: 'Suspend Reported User' }); setNote(''); }}
                        disabled={busy}
                        className="btn btn-outline btn-sm"
                        style={{ color: 'var(--warning)' }}
                      >
                        <Ban size={13} /> Suspend User
                      </button>
                      <button
                        onClick={() => { setPendingAction({ report: r, action: 'delete_user', label: 'Delete Reported User' }); setNote(''); }}
                        disabled={busy}
                        className="btn btn-outline btn-sm"
                        style={{ color: 'var(--accent)', borderColor: 'var(--accent)' }}
                      >
                        <Trash2 size={13} /> Delete User
                      </button>
                    </>
                  )}

                  {['forum_thread', 'squad', 'resource'].includes(r.targetType) && (
                    <button
                      onClick={() => { setPendingAction({ report: r, action: 'delete_content', label: 'Delete Flagged Content' }); setNote(''); }}
                      disabled={busy}
                      className="btn btn-outline btn-sm"
                      style={{ color: 'var(--accent)' }}
                    >
                      <Trash2 size={13} /> Delete Content
                    </button>
                  )}

                  <button
                    onClick={() => runAction(r, 'none', 'resolved', 'Reviewed and resolved')}
                    disabled={busy}
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--secondary)' }}
                  >
                    <CheckCircle size={13} /> Mark Resolved
                  </button>
                  <button
                    onClick={() => runAction(r, 'none', 'dismissed', 'Dismissed by administrator')}
                    disabled={busy}
                    className="btn btn-ghost btn-sm"
                  >
                    <XCircle size={13} /> Dismiss
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {visible.length === 0 && (
          <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
            <ShieldAlert size={26} style={{ marginBottom: 8, opacity: 0.6 }} />
            <div>No {statusFilter === 'all' ? '' : statusFilter} reports right now.</div>
          </div>
        )}
      </div>

      <Modal isOpen={Boolean(pendingAction)} onClose={() => setPendingAction(null)} title={pendingAction?.label || 'Moderate Report'}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (pendingAction) runAction(pendingAction.report, pendingAction.action, 'resolved', note);
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Target: <strong>{pendingAction?.report?.targetLabel}</strong>
          </p>
          <div>
            <label className="form-label">Moderator Note / Reason</label>
            <textarea
              className="input"
              rows={3}
              placeholder="Optional note recorded in audit logs and user notice..."
              value={note}
              onChange={e => setNote(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setPendingAction(null)}>Cancel</button>
            <button
              type="submit"
              disabled={busy}
              className="btn btn-primary"
              style={pendingAction?.action?.startsWith('delete') ? { background: 'var(--accent)', borderColor: 'var(--accent)' } : {}}
            >
              {busy ? 'Applying...' : 'Confirm Action'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
