import { useState } from 'react';
import { Search, Trash2, Ban, CheckCircle, ShieldAlert } from 'lucide-react';
import Avatar from '../ui/Avatar';
import Modal from '../ui/Modal';

export default function AdminUsersTab({ users, currentUserId, onUpdateUser, onDeleteUser }) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyId, setBusyId] = useState('');

  const filtered = users.filter(u => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (statusFilter !== 'all' && u.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${u.name || ''} ${u.email || ''} ${u.university || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleRoleChange = async (userId, nextRole) => {
    setBusyId(userId);
    try {
      await onUpdateUser(userId, { role: nextRole });
    } finally {
      setBusyId('');
    }
  };

  const confirmSuspend = async (e) => {
    e.preventDefault();
    if (!suspendTarget) return;
    setBusyId(suspendTarget.id);
    try {
      await onUpdateUser(suspendTarget.id, { status: 'suspended', suspendedReason: suspendReason.trim() });
      setSuspendTarget(null);
      setSuspendReason('');
    } finally {
      setBusyId('');
    }
  };

  const handleActivate = async (userId) => {
    setBusyId(userId);
    try {
      await onUpdateUser(userId, { status: 'active' });
    } finally {
      setBusyId('');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await onDeleteUser(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setBusyId('');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
          <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
          <input
            className="input"
            style={{ paddingLeft: 36 }}
            placeholder="Search users by name, email, or university..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select className="input" style={{ width: 150 }} value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
          <option value="all">All Roles</option>
          <option value="student">Students</option>
          <option value="mentor">Mentors</option>
          <option value="admin">Admins</option>
        </select>
        <select className="input" style={{ width: 150 }} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
        Showing {filtered.length} of {users.length} users
      </div>

      {/* User Rows */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {filtered.map(u => {
          const isSelf = u.id === currentUserId;
          const isBusy = busyId === u.id;
          return (
            <div key={u.id} className="card" style={{ padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 240, flex: 1 }}>
                <Avatar user={u} size={40} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 600, fontSize: '0.94rem', color: 'var(--text-primary)' }}>{u.name}</span>
                    {isSelf && (
                      <span style={{ fontSize: '0.7rem', color: 'var(--primary)', fontWeight: 600 }}>(You)</span>
                    )}
                    {u.status === 'suspended' && (
                      <span style={{ fontSize: '0.7rem', fontWeight: 600, padding: '1px 7px', borderRadius: 5, background: 'rgba(239,68,68,0.14)', color: 'var(--accent)' }}>
                        Suspended
                      </span>
                    )}
                    {u.openReportsCount > 0 && (
                      <span style={{ fontSize: '0.7rem', fontWeight: 600, padding: '1px 7px', borderRadius: 5, background: 'rgba(245,158,11,0.14)', color: 'var(--warning)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <ShieldAlert size={11} /> {u.openReportsCount} open report{u.openReportsCount > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {u.email} · {u.university || 'No university'} · {u.squadCount} squads · Lv {u.level} ({u.xp} XP) · Joined {u.joinedAgo}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <select
                  className="input"
                  style={{ width: 118, height: 34, padding: '0 8px', fontSize: '0.82rem' }}
                  value={u.role}
                  disabled={isSelf || isBusy}
                  onChange={e => handleRoleChange(u.id, e.target.value)}
                  aria-label={`Change role for ${u.name}`}
                >
                  <option value="student">Student</option>
                  <option value="mentor">Mentor</option>
                  <option value="admin">Admin</option>
                </select>

                {!isSelf && (
                  u.status === 'suspended' ? (
                    <button
                      onClick={() => handleActivate(u.id)}
                      disabled={isBusy}
                      className="btn btn-outline btn-sm"
                      style={{ color: 'var(--secondary)', borderColor: 'var(--secondary)' }}
                    >
                      <CheckCircle size={13} /> Activate
                    </button>
                  ) : (
                    <button
                      onClick={() => { setSuspendTarget(u); setSuspendReason(''); }}
                      disabled={isBusy}
                      className="btn btn-outline btn-sm"
                      style={{ color: 'var(--warning)' }}
                    >
                      <Ban size={13} /> Suspend
                    </button>
                  )
                )}

                {!isSelf && (
                  <button
                    onClick={() => setDeleteTarget(u)}
                    disabled={isBusy}
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--accent)' }}
                    aria-label={`Delete ${u.name}`}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="card" style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
            No users matched your filter.
          </div>
        )}
      </div>

      {/* Suspend Modal */}
      <Modal isOpen={Boolean(suspendTarget)} onClose={() => setSuspendTarget(null)} title={`Suspend ${suspendTarget?.name || ''}`}>
        <form onSubmit={confirmSuspend} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Suspending blocks sign-in and active API sessions for <strong>{suspendTarget?.email}</strong> until reactivated.
          </p>
          <div>
            <label className="form-label">Reason (Optional)</label>
            <input
              className="input"
              placeholder="e.g. Spam or policy violation"
              value={suspendReason}
              onChange={e => setSuspendReason(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setSuspendTarget(null)}>Cancel</button>
            <button type="submit" disabled={Boolean(busyId)} className="btn btn-primary" style={{ background: 'var(--warning)', borderColor: 'var(--warning)', color: '#111' }}>
              Confirm Suspend
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal isOpen={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Delete User Account">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            Permanently delete <strong>{deleteTarget?.name}</strong> ({deleteTarget?.email})? This removes their account, squad memberships, schedules, and notifications, and closes any open reports against them.
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setDeleteTarget(null)}>Cancel</button>
            <button
              type="button"
              onClick={confirmDelete}
              disabled={Boolean(busyId)}
              className="btn btn-primary"
              style={{ background: 'var(--accent)', borderColor: 'var(--accent)' }}
            >
              <Trash2 size={14} /> Delete Permanently
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
