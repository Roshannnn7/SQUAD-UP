import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Eye, EyeOff, Mail, Lock, User, Zap, ArrowLeft, CheckCircle, Send,
  FolderOpen, Brain, Trophy
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';

function getPasswordStrength(password) {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  const levels = ['', 'Weak', 'Medium', 'Strong', 'Very Strong'];
  const colors = ['', '#FF6B6B', '#FFD93D', '#00D9A6', '#6C63FF'];
  return { score, label: levels[score], color: colors[score] };
}

function AuthIllustration() {
  const highlights = [
    { icon: FolderOpen, title: 'Shared project boards', desc: 'Organize sprints, assign tasks, and ship projects together.' },
    { icon: Brain, title: '1:1 engineering mentors', desc: 'Book code reviews and architecture sessions with practitioners.' },
    { icon: Trophy, title: 'Verified portfolio proof', desc: 'Track contributions and milestones across every squad.' },
  ];

  return (
    <div style={{ maxWidth: 380, padding: '0 24px', display: 'flex', flexDirection: 'column', gap: 28 }}>
      <div>
        <div style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: 10 }}>
          SquadUp Workspace
        </div>
        <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.65rem', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.25, marginBottom: 10 }}>
          Build real software with peers who ship.
        </h2>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          Join squads by stack, manage work in kanban boards, and connect with mentors in one calm workspace.
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, borderTop: '1px solid var(--border-color)', paddingTop: 22 }}>
        {highlights.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div style={{
                width: 32, height: 32, borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-secondary)', border: '1px solid var(--border-color)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
                <Icon size={15} color="var(--text-primary)" strokeWidth={1.75} />
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)', marginBottom: 2 }}>{item.title}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>{item.desc}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Auth() {
  const location = useLocation();
  const navigate = useNavigate();
  const { login, loginDemo, register, forgotPassword } = useAuth();
  const toast = useToast();

  const initialMode = location.state?.mode || 'login';
  const [mode, setMode] = useState(initialMode); // 'login' | 'register' | 'forgot'

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const passwordStrength = getPasswordStrength(password);

  const validate = () => {
    const newErrors = {};
    if (mode === 'register') {
      if (!name.trim() || name.trim().length < 2) newErrors.name = 'Please enter your full name';
      if (!email || !/\S+@\S+\.\S+/.test(email)) newErrors.email = 'Please enter a valid email address';
      if (password.length < 8) newErrors.password = 'Password must be at least 8 characters';
      if (password !== confirmPassword) newErrors.confirmPassword = 'Passwords do not match';
      if (!agreed) newErrors.agreed = 'You must agree to the community guidelines';
    } else if (mode === 'login') {
      if (!email || !/\S+@\S+\.\S+/.test(email)) newErrors.email = 'Please enter a valid email address';
      if (!password) newErrors.password = 'Password is required';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      if (mode === 'register') {
        await register(name.trim(), email.trim(), password);
        toast('Account created! Let us customize your profile.', 'success');
        navigate('/onboarding');
      } else if (mode === 'login') {
        const res = await login(email.trim(), password);
        toast(`Welcome back, ${res.user?.name?.split(' ')[0] || 'Builder'}!`, 'success');
        navigate(res.user?.onboardingCompleted ? '/dashboard' : '/onboarding');
      }
    } catch (err) {
      toast(err.message || 'Authentication failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setLoading(true);
    try {
      const res = await loginDemo();
      toast(`Signed in as ${res.user?.name}!`, 'success');
      navigate('/dashboard');
    } catch (err) {
      toast(err.message || 'Could not sign into demo account.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const formVariants = {
    hidden: { opacity: 0, x: 20 },
    visible: { opacity: 1, x: 0, transition: { duration: 0.35 } },
    exit: { opacity: 0, x: -20, transition: { duration: 0.25 } },
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      {/* Left Panel — Form */}
      <div style={{
        flex: '0 0 min(520px, 100%)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: 'clamp(24px, 5vw, 60px)',
        overflowY: 'auto',
        background: 'var(--bg-secondary)',
        borderRight: '1px solid var(--border-color)',
      }}>
        <Link to="/" style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          color: 'var(--text-muted)', textDecoration: 'none', fontSize: '0.875rem',
          marginBottom: 32, width: 'fit-content',
          transition: 'color 0.2s',
        }}>
          <ArrowLeft size={16} /> Back to home
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 36 }}>
          <div style={{
            width: 40, height: 40, borderRadius: 12,
            background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 0 16px rgba(108,99,255,0.4)',
          }}>
            <Zap size={20} color="#fff" fill="#fff" />
          </div>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.4rem', color: 'var(--text-primary)' }}>
            Squad<span style={{ color: 'var(--primary)' }}>Up</span>
          </span>
        </div>

        <AnimatePresence mode="wait">
          {mode === 'forgot' && (
            <motion.div key="forgot" variants={formVariants} initial="hidden" animate="visible" exit="exit">
              <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
                Reset Password
              </h1>
              <p style={{ color: 'var(--text-secondary)', marginBottom: 32 }}>
                Enter your email and we will prepare password reset instructions.
              </p>

              <form onSubmit={async (e) => {
                e.preventDefault();
                setLoading(true);
                try {
                  const res = await forgotPassword(email);
                  toast(res.message || 'Reset instructions sent.', 'success');
                  setMode('login');
                } catch (err) {
                  toast(err.message || 'Request failed.', 'error');
                } finally {
                  setLoading(false);
                }
              }}>
                <div style={{ marginBottom: 20 }}>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Email Address</label>
                  <div style={{ position: 'relative' }}>
                    <Mail size={16} color="var(--text-muted)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                    <input type="email" className="input" style={{ paddingLeft: 42 }} placeholder="you@college.edu" value={email} onChange={e => setEmail(e.target.value)} required />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary" style={{ width: '100%', marginBottom: 16 }} disabled={loading}>
                  {loading ? 'Sending...' : <><Send size={16} /> Send Reset Link</>}
                </button>
                <button type="button" className="btn btn-ghost" style={{ width: '100%' }} onClick={() => setMode('login')}>
                  <ArrowLeft size={16} /> Back to Log In
                </button>
              </form>
            </motion.div>
          )}

          {(mode === 'register' || mode === 'login') && (
            <motion.div key={mode} variants={formVariants} initial="hidden" animate="visible" exit="exit">
              <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 6 }}>
                {mode === 'register' ? 'Create Your Account' : 'Welcome Back!'}
              </h1>
              <p style={{ color: 'var(--text-secondary)', marginBottom: 24, fontSize: '0.95rem' }}>
                {mode === 'register' ? 'Join students and builders collaborating on real projects.' : 'Log in to continue building with your squad.'}
              </p>

              {/* Quick Demo Account Button */}
              <button
                type="button"
                className="btn btn-outline"
                style={{ width: '100%', justifyContent: 'center', gap: 8, fontWeight: 500, marginBottom: 20 }}
                onClick={handleDemoLogin}
                disabled={loading}
              >
                Continue as Demo Member (Arjun)
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
                <div style={{ flex: 1, height: 1, background: 'var(--border-color)' }} />
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>or continue with your email</span>
                <div style={{ flex: 1, height: 1, background: 'var(--border-color)' }} />
              </div>

              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {mode === 'register' && (
                  <div>
                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Full Name</label>
                    <div style={{ position: 'relative' }}>
                      <User size={16} color="var(--text-muted)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                      <input
                        type="text" className={`input ${errors.name ? 'error' : ''}`} style={{ paddingLeft: 42 }}
                        placeholder="Your full name" value={name} onChange={e => setName(e.target.value)}
                      />
                    </div>
                    {errors.name && <p style={{ fontSize: '0.8rem', color: 'var(--accent)', marginTop: 4 }}>{errors.name}</p>}
                  </div>
                )}

                <div>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Email Address</label>
                  <div style={{ position: 'relative' }}>
                    <Mail size={16} color="var(--text-muted)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                    <input
                      type="email" className={`input ${errors.email ? 'error' : ''}`} style={{ paddingLeft: 42 }}
                      placeholder="you@college.edu" value={email} onChange={e => setEmail(e.target.value)}
                    />
                  </div>
                  {errors.email && <p style={{ fontSize: '0.8rem', color: 'var(--accent)', marginTop: 4 }}>{errors.email}</p>}
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Password</label>
                  <div style={{ position: 'relative' }}>
                    <Lock size={16} color="var(--text-muted)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className={`input ${errors.password ? 'error' : ''}`}
                      style={{ paddingLeft: 42, paddingRight: 44 }}
                      placeholder={mode === 'register' ? 'Min 8 chars, include number & symbol' : 'Your password'}
                      value={password} onChange={e => setPassword(e.target.value)}
                    />
                    <button type="button" onClick={() => setShowPassword(s => !s)}
                      style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer' }}>
                      {showPassword ? <EyeOff size={16} color="var(--text-muted)" /> : <Eye size={16} color="var(--text-muted)" />}
                    </button>
                  </div>
                  {mode === 'register' && password && (
                    <div style={{ marginTop: 8 }}>
                      <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
                        {[1, 2, 3, 4].map(i => (
                          <div key={i} style={{
                            flex: 1, height: 3, borderRadius: 2,
                            background: i <= passwordStrength.score ? passwordStrength.color : 'var(--bg-tertiary)',
                            transition: 'background 0.3s',
                          }} />
                        ))}
                      </div>
                      <span style={{ fontSize: '0.75rem', color: passwordStrength.color, fontWeight: 600 }}>{passwordStrength.label}</span>
                    </div>
                  )}
                  {errors.password && <p style={{ fontSize: '0.8rem', color: 'var(--accent)', marginTop: 4 }}>{errors.password}</p>}
                </div>

                {mode === 'register' && (
                  <div>
                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Confirm Password</label>
                    <div style={{ position: 'relative' }}>
                      <Lock size={16} color="var(--text-muted)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        className={`input ${errors.confirmPassword ? 'error' : ''}`}
                        style={{
                          paddingLeft: 42, paddingRight: 44,
                          borderColor: confirmPassword && confirmPassword === password ? 'var(--secondary)' : errors.confirmPassword ? 'var(--accent)' : undefined,
                        }}
                        placeholder="Re-enter your password"
                        value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
                      />
                      <button type="button" onClick={() => setShowConfirmPassword(s => !s)}
                        style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer' }}>
                        {showConfirmPassword ? <EyeOff size={16} color="var(--text-muted)" /> : <Eye size={16} color="var(--text-muted)" />}
                      </button>
                    </div>
                    {confirmPassword && confirmPassword === password && (
                      <p style={{ fontSize: '0.8rem', color: 'var(--secondary)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <CheckCircle size={12} /> Passwords match
                      </p>
                    )}
                    {errors.confirmPassword && <p style={{ fontSize: '0.8rem', color: 'var(--accent)', marginTop: 4 }}>{errors.confirmPassword}</p>}
                  </div>
                )}

                {mode === 'login' && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: -4 }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Demo login: arjun@iit.ac.in / SquadUp@2026
                    </span>
                    <button type="button" onClick={() => setMode('forgot')} style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', fontSize: '0.875rem', fontWeight: 500 }}>
                      Forgot Password?
                    </button>
                  </div>
                )}

                {mode === 'register' && (
                  <div>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={agreed}
                        onChange={e => setAgreed(e.target.checked)}
                        style={{ marginTop: 3, accentColor: 'var(--primary)', width: 16, height: 16 }}
                      />
                      <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                        I agree to the Squad Up{' '}
                        <span style={{ color: 'var(--primary)', fontWeight: 600 }}>Community Guidelines</span>
                        {' '}and{' '}
                        <span style={{ color: 'var(--primary)', fontWeight: 600 }}>Privacy Policy</span>
                      </span>
                    </label>
                    {errors.agreed && <p style={{ fontSize: '0.8rem', color: 'var(--accent)', marginTop: 4 }}>{errors.agreed}</p>}
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: '100%', marginTop: 4 }}
                  disabled={loading}
                >
                  {loading ? 'Processing...' : (mode === 'register' ? 'Create My Free Account' : 'Log In to Squad Up →')}
                </button>
              </form>

              <p style={{ textAlign: 'center', marginTop: 24, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                {mode === 'register' ? 'Already have an account? ' : "Don't have an account? "}
                <button
                  onClick={() => { setMode(mode === 'register' ? 'login' : 'register'); setErrors({}); }}
                  style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', fontWeight: 700, fontSize: '0.9rem' }}
                >
                  {mode === 'register' ? 'Log In' : 'Sign Up Free'}
                </button>
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Right Panel */}
      <div style={{
        flex: 1,
        background: 'linear-gradient(135deg, var(--bg-primary) 0%, var(--bg-tertiary) 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        position: 'relative',
        overflow: 'hidden',
      }}
        className="hide-mobile"
      >
        <AuthIllustration />
        <div style={{ position: 'absolute', bottom: 32, textAlign: 'center' }}>
          <p style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: 4 }}>
            "No student should build alone."
          </p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>— Squad Up Mission</p>
        </div>
      </div>

      <style>{`
        @media (max-width: 768px) {
          .hide-mobile { display: none !important; }
        }
      `}</style>
    </div>
  );
}
