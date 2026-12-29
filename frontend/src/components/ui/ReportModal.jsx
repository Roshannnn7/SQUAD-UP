import { useState } from 'react';
import Modal from './Modal';
import { Flag } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { useToast } from './Toast';

const REASONS = [
  { value: 'spam', label: 'Spam or self-promotion' },
  { value: 'harassment', label: 'Harassment or abusive behavior' },
  { value: 'inappropriate', label: 'Inappropriate or unsafe content' },
  { value: 'fake_profile', label: 'Fake or impersonating profile' },
  { value: 'other', label: 'Other policy violation' },
];

/**
 * Reusable moderation report modal for reporting users, squads, forum threads, or resources.
 */
export default function ReportModal({ isOpen, onClose, target }) {
  const [reason, setReason] = useState('spam');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();

  if (!target) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await adminService.submitReport({
        targetType: target.targetType || 'user',
        targetId: target.targetId,
        targetLabel: target.targetLabel || '',
        reportedUserId: target.reportedUserId || '',
        reason,
        details,
      });
      toast('Report submitted to site administrators.', 'success');
      setDetails('');
      setReason('spam');
      onClose();
    } catch (err) {
      toast(err.message || 'Could not submit report.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Report ${target.targetLabel || 'Content'}`}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          Flag this {target.targetType === 'forum_thread' ? 'forum thread' : target.targetType || 'account'} for review by the SquadUp admin team.
        </p>

        <div>
          <label className="form-label">Reason</label>
          <select className="input" value={reason} onChange={e => setReason(e.target.value)}>
            {REASONS.map(r => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="form-label">Details (Optional)</label>
          <textarea
            className="input"
            rows={4}
            placeholder="Share context so an admin can review quickly..."
            value={details}
            onChange={e => setDetails(e.target.value)}
            style={{ resize: 'vertical' }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" disabled={submitting} className="btn btn-primary" style={{ background: 'var(--accent)', borderColor: 'var(--accent)' }}>
            <Flag size={14} /> {submitting ? 'Submitting...' : 'Submit Report'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
