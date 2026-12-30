import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, KeyRound, Mail, Lock, User, ArrowLeft } from 'lucide-react';
import SquadUpLogo from '../components/ui/SquadUpLogo';
import { adminService } from '../services/adminService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';

/**
 * One-time bootstrap screen to create or claim the initial SquadUp admin account.
 */
export default function AdminSetup() {
  const [checking, setChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupKey, setSetupKey] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();
  const toast = useToast();
  const { refreshUser } = useAuth();

  useEffect(() => {
    adminService.getAdminStatus()
      .then((res) => setNeedsSetup(Boolean(res?.needsAdminSetup)))
      .catch(() => setNeedsSetup(false))
      .finally(() => setChecking(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await adminService.setupAdmin({
        name: name.trim(),
        email: email.trim(),
        password,
        setupKey: setupKey.trim(),
      });
      if (res?.token) {
        localStorage.setItem('squadup_token', res.token);
        await refreshUser();
      }
      toast('Admin account configured!', 'success');
      navigate('/admin');
    } catch (err) {
      toast(err.message || 'Admin setup failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--bg-primary)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
    }}>
      <div className="card" style={{ width: '100%', maxWidth: 460, padding: 32 }}>
        <Link to="/auth" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', textDecoration: 'none', fontSize: '0.84rem', marginBottom: 24 }}>
          <ArrowLeft size={14} /> Back to sign in
        </Link>

        <div style={{ marginBottom: 20 }}>
          <SquadUpLogo size="md" />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <ShieldCheck size={20} color="var(--primary)" />
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.4rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Initial Admin Setup
          </h1>
        </div>

        {checking ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Checking admin configuration...</p>
        ) : !needsSetup ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.55 }}>
              An administrator account is already active on this SquadUp instance. Please sign in with your admin email and password.
            </p>
            <Link to="/auth" className="btn btn-primary" style={{ textDecoration: 'none', justifyContent: 'center' }}>
              Go to Sign In
            </Link>
          </div>
        ) : (
          <>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.55, marginBottom: 20 }}>
              Create your site administrator account. Enter the <code style={{ fontFamily: 'var(--font-mono)' }}>JWT_SECRET</code> (or <code style={{ fontFamily: 'var(--font-mono)' }}>ADMIN_SETUP_KEY</code>) configured on Render to authorize this one-time setup.
            </p>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label className="form-label">Admin Name</label>
                <div style={{ position: 'relative' }}>
                  <User size={15} color="var(--text-muted)" style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }} />
                  <input className="input" style={{ paddingLeft: 38 }} placeholder="Admin full name" value={name} onChange={e => setName(e.target.value)} required />
                </div>
              </div>

              <div>
                <label className="form-label">Admin Email</label>
                <div style={{ position: 'relative' }}>
                  <Mail size={15} color="var(--text-muted)" style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }} />
                  <input type="email" className="input" style={{ paddingLeft: 38 }} placeholder="you@domain.com" value={email} onChange={e => setEmail(e.target.value)} required />
                </div>
              </div>

              <div>
                <label className="form-label">Admin Password (min 8 chars)</label>
                <div style={{ position: 'relative' }}>
                  <Lock size={15} color="var(--text-muted)" style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }} />
                  <input type="password" className="input" style={{ paddingLeft: 38 }} placeholder="Strong admin password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required />
                </div>
              </div>

              <div>
                <label className="form-label">Setup Key (Render JWT_SECRET)</label>
                <div style={{ position: 'relative' }}>
                  <KeyRound size={15} color="var(--text-muted)" style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }} />
                  <input type="password" className="input" style={{ paddingLeft: 38 }} placeholder="Paste your Render JWT_SECRET" value={setupKey} onChange={e => setSetupKey(e.target.value)} required />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn btn-primary" style={{ width: '100%', marginTop: 6 }}>
                {submitting ? 'Creating Admin...' : 'Create Admin Account'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
