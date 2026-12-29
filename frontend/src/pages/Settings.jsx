import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Modal from '../components/ui/Modal';
import {
  User, Bell, Palette, Lock, Globe, Sun, Moon,
  Save, Trash2, Camera, Eye, EyeOff, Menu, Users
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';

const TABS = [
  { id: 'profile', icon: User, label: 'Edit Profile' },
  { id: 'account', icon: Lock, label: 'Account' },
  { id: 'notifications', icon: Bell, label: 'Notifications' },
  { id: 'privacy', icon: Eye, label: 'Privacy' },
  { id: 'appearance', icon: Palette, label: 'Appearance' },
];

const NotifToggle = ({ label, desc, checked, onChange }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 0', borderBottom: '1px solid var(--border-color)' }}>
    <div>
      <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)', marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{desc}</div>
    </div>
    <div onClick={() => onChange(!checked)} style={{
      width: 46, height: 26, borderRadius: 13, cursor: 'pointer',
      background: checked ? 'var(--primary)' : 'var(--bg-tertiary)',
      border: `2px solid ${checked ? 'var(--primary)' : 'var(--border-color)'}`,
      position: 'relative', transition: 'all 0.3s',
      flexShrink: 0,
    }}>
      <div style={{ width: 18, height: 18, borderRadius: '50%', background: '#fff', position: 'absolute', top: 2, left: checked ? 22 : 2, transition: 'left 0.3s', boxShadow: '0 1px 4px rgba(0,0,0,0.3)' }} />
    </div>
  </div>
);

export default function Settings() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('profile');
  const { theme, toggleTheme } = useTheme();
  const { user, updateUser, updatePassword, deleteAccount } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const fileRef = useRef(null);

  const [name, setName] = useState(user?.name || '');
  const [university, setUniversity] = useState(user?.university || '');
  const [year, setYear] = useState(user?.year || '3rd Year');
  const [branch, setBranch] = useState(user?.branch || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [photoURL, setPhotoURL] = useState(user?.photoURL || '');
  const [github, setGithub] = useState(user?.links?.github || '');
  const [linkedin, setLinkedin] = useState(user?.links?.linkedin || '');
  const [portfolio, setPortfolio] = useState(user?.links?.portfolio || '');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const [notifPrefs, setNotifPrefs] = useState(user?.notificationPrefs || {});
  const [privacyPrefs, setPrivacyPrefs] = useState(user?.privacyPrefs || {});
  const [accentColor, setAccentColor] = useState(user?.appearancePrefs?.accentColor || '#0A84FF');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setUniversity(user.university || '');
      setYear(user.year || '3rd Year');
      setBranch(user.branch || '');
      setBio(user.bio || '');
      setPhotoURL(user.photoURL || '');
      setGithub(user.links?.github || '');
      setLinkedin(user.links?.linkedin || '');
      setPortfolio(user.links?.portfolio || '');
      setNotifPrefs(user.notificationPrefs || {});
      setPrivacyPrefs(user.privacyPrefs || {});
      setAccentColor(user.appearancePrefs?.accentColor || '#0A84FF');
    }
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUser({
        name: name.trim(),
        university: university.trim(),
        year,
        branch: branch.trim(),
        bio: bio.trim(),
        photoURL,
        links: { ...(user?.links || {}), github, linkedin, portfolio },
      });
      toast('Profile changes saved!', 'success');
    } catch (err) {
      toast(err.message || 'Could not save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    try {
      await updatePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      toast('Password updated successfully!', 'success');
    } catch (err) {
      toast(err.message || 'Could not update password.', 'error');
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await deleteAccount();
      toast('Account deleted.', 'info');
      navigate('/');
    } catch (err) {
      toast(err.message || 'Could not delete account.', 'error');
    }
  };

  const updateNotif = async (key, val) => {
    const next = { ...notifPrefs, [key]: val };
    setNotifPrefs(next);
    try {
      await updateUser({ notificationPrefs: next });
      toast('Notification preference saved.', 'success');
    } catch (err) {
      toast(err.message || 'Could not save preference.', 'error');
    }
  };

  const updatePrivacy = async (key, val) => {
    const next = { ...privacyPrefs, [key]: val };
    setPrivacyPrefs(next);
    try {
      await updateUser({ privacyPrefs: next });
      toast('Privacy setting saved.', 'success');
    } catch (err) {
      toast(err.message || 'Could not save setting.', 'error');
    }
  };

  const updateAccent = async (color) => {
    setAccentColor(color);
    try {
      await updateUser({ appearancePrefs: { accentColor: color } });
      toast('Accent color updated!', 'success');
    } catch (err) {
      toast(err.message || 'Could not update color.', 'error');
    }
  };

  return (
    <div className="dashboard-layout">
      <div className="hide-mobile"><Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} /></div>
      <div className="show-mobile"><Sidebar isOpen={sidebarMobileOpen} onToggle={() => setSidebarMobileOpen(o => !o)} isMobile /></div>

      <main className={`dashboard-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`} style={{ paddingBottom: 60 }}>
        <div className="show-mobile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <button onClick={() => setSidebarMobileOpen(true)} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 8, padding: 8, cursor: 'pointer', display: 'flex' }}>
            <Menu size={20} color="var(--text-primary)" />
          </button>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: 'var(--text-primary)' }}>Settings</span>
          <div style={{ width: 36 }} />
        </div>

        <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.75rem', color: 'var(--text-primary)', marginBottom: 28 }}>Settings</h1>

        <div style={{ display: 'flex', gap: 28, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div style={{ width: 220, flexShrink: 0, background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', padding: 8 }}>
            {TABS.map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    width: '100%', display: 'flex', alignItems: 'center', gap: 12,
                    padding: '10px 14px', borderRadius: 'var(--radius-md)',
                    background: isActive ? 'rgba(108,99,255,0.12)' : 'transparent',
                    border: 'none', cursor: 'pointer',
                    color: isActive ? 'var(--primary-light)' : 'var(--text-muted)',
                    fontWeight: isActive ? 600 : 500, fontSize: '0.875rem',
                    textAlign: 'left', marginBottom: 2,
                  }}
                >
                  <Icon size={16} />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div style={{ flex: 1, minWidth: 280, background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', padding: 32 }}>
            {activeTab === 'profile' && (
              <motion.form initial={{ opacity: 0 }} animate={{ opacity: 1 }} onSubmit={handleSaveProfile}>
                <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.25rem', color: 'var(--text-primary)', marginBottom: 24 }}>Edit Profile</h2>

                <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 28, paddingBottom: 24, borderBottom: '1px solid var(--border-color)' }}>
                  <div style={{ position: 'relative' }}>
                    {photoURL ? (
                      <img src={photoURL} alt={name} style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'linear-gradient(135deg, var(--primary), var(--secondary))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.5rem', color: '#fff', fontFamily: 'var(--font-heading)' }}>
                        {(name || 'U').split(' ').map(n => n[0]).join('')}
                      </div>
                    )}
                    <button type="button" onClick={() => fileRef.current?.click()} style={{ position: 'absolute', bottom: 0, right: 0, width: 28, height: 28, borderRadius: '50%', background: 'var(--primary)', border: '3px solid var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                      <Camera size={13} color="#fff" />
                    </button>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 2 * 1024 * 1024) {
                          toast('Max photo size is 2MB.', 'warning');
                          return;
                        }
                        const reader = new FileReader();
                        reader.onloadend = () => setPhotoURL(reader.result);
                        reader.readAsDataURL(file);
                      }}
                    />
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, marginBottom: 4, color: 'var(--text-primary)' }}>Profile Photo</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 8 }}>JPG or PNG. Max 2MB</div>
                    <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-outline btn-sm">Upload Photo</button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Full Name</label>
                      <input className="input" value={name} onChange={e => setName(e.target.value)} required />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>University / Organization</label>
                      <input className="input" value={university} onChange={e => setUniversity(e.target.value)} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Year of Study</label>
                      <select className="input" value={year} onChange={e => setYear(e.target.value)}>
                        {['1st Year', '2nd Year', '3rd Year', '4th Year', 'Graduate', 'Self-Taught', 'Mentor'].map(y => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Branch / Focus</label>
                      <input className="input" value={branch} onChange={e => setBranch(e.target.value)} />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>GitHub URL</label>
                      <input type="url" className="input" placeholder="https://github.com/..." value={github} onChange={e => setGithub(e.target.value)} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>LinkedIn URL</label>
                      <input type="url" className="input" placeholder="https://linkedin.com/in/..." value={linkedin} onChange={e => setLinkedin(e.target.value)} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Portfolio URL</label>
                      <input type="url" className="input" placeholder="https://..." value={portfolio} onChange={e => setPortfolio(e.target.value)} />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Bio</label>
                    <textarea className="input" rows={3} maxLength={280} value={bio} onChange={e => setBio(e.target.value)} style={{ resize: 'vertical', fontFamily: 'var(--font-body)' }} />
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'right', marginTop: 4 }}>{bio.length}/280</div>
                  </div>

                  <button type="submit" disabled={saving} className="btn btn-primary" style={{ width: 'fit-content' }}>
                    <Save size={16} /> {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </motion.form>
            )}

            {activeTab === 'account' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.25rem', color: 'var(--text-primary)', marginBottom: 24 }}>Account Security</h2>
                <form onSubmit={handleUpdatePassword} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Current Password</label>
                    <div style={{ position: 'relative' }}>
                      <input type={showCurrentPassword ? 'text' : 'password'} className="input" placeholder="Enter current password" style={{ paddingRight: 40 }} value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required />
                      <button type="button" onClick={() => setShowCurrentPassword(s => !s)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer' }}>
                        {showCurrentPassword ? <EyeOff size={16} color="var(--text-muted)" /> : <Eye size={16} color="var(--text-muted)" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>New Password (min 8 characters)</label>
                    <div style={{ position: 'relative' }}>
                      <input type={showNewPassword ? 'text' : 'password'} className="input" placeholder="Enter new password" style={{ paddingRight: 40 }} value={newPassword} onChange={e => setNewPassword(e.target.value)} minLength={8} required />
                      <button type="button" onClick={() => setShowNewPassword(s => !s)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer' }}>
                        {showNewPassword ? <EyeOff size={16} color="var(--text-muted)" /> : <Eye size={16} color="var(--text-muted)" />}
                      </button>
                    </div>
                  </div>
                  <button type="submit" className="btn btn-primary" style={{ width: 'fit-content' }}><Lock size={16} /> Update Password</button>
                </form>

                <div style={{ marginTop: 28, paddingTop: 24, borderTop: '1px solid var(--border-color)' }}>
                  <h3 style={{ color: 'var(--accent)', fontFamily: 'var(--font-heading)', fontWeight: 700, marginBottom: 8 }}>Danger Zone</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: 12 }}>Once you delete your account, there is no going back.</p>
                  <button type="button" onClick={() => setShowDeleteConfirm(true)} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,107,107,0.1)', border: '1.5px solid rgba(255,107,107,0.3)', color: 'var(--accent)', borderRadius: 'var(--radius-md)', padding: '10px 20px', cursor: 'pointer', fontWeight: 600, fontSize: '0.875rem' }}>
                    <Trash2 size={16} /> Delete Account
                  </button>
                </div>
              </motion.div>
            )}

            {activeTab === 'notifications' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.25rem', color: 'var(--text-primary)', marginBottom: 24 }}>Notification Preferences</h2>
                <NotifToggle label="Email Notifications" desc="Receive important updates via email" checked={notifPrefs.emailNotifications !== false} onChange={v => updateNotif('emailNotifications', v)} />
                <NotifToggle label="In-App Notifications" desc="Show notifications within Squad Up" checked={notifPrefs.inAppNotifications !== false} onChange={v => updateNotif('inAppNotifications', v)} />
                <NotifToggle label="Mentor Session Reminders" desc="Get reminded before your session" checked={notifPrefs.mentorReminders !== false} onChange={v => updateNotif('mentorReminders', v)} />
                <NotifToggle label="Squad Invites" desc="Notify when someone adds or invites you to a squad" checked={notifPrefs.squadInvites !== false} onChange={v => updateNotif('squadInvites', v)} />
                <NotifToggle label="Achievement Alerts" desc="Get notified when you earn a new badge or level up" checked={notifPrefs.achievementAlerts !== false} onChange={v => updateNotif('achievementAlerts', v)} />
                <NotifToggle label="New Messages" desc="Notify when you receive a new direct message" checked={notifPrefs.newMessages !== false} onChange={v => updateNotif('newMessages', v)} />
                <NotifToggle label="Hackathon Alerts" desc="Get notified about new community hackathons" checked={Boolean(notifPrefs.hackathonAlerts)} onChange={v => updateNotif('hackathonAlerts', v)} />
              </motion.div>
            )}

            {activeTab === 'privacy' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.25rem', color: 'var(--text-primary)', marginBottom: 24 }}>Privacy Settings</h2>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>Profile Visibility</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {[
                        { val: 'everyone', label: 'Everyone', desc: 'Anyone in the community can view your profile', icon: Globe },
                        { val: 'squads', label: 'Squad Members Only', desc: 'Limit discovery to squad collaborators', icon: Users },
                        { val: 'private', label: 'Private', desc: 'Hide your profile from the public directory', icon: Lock },
                      ].map(opt => (
                        <label key={opt.val} style={{ display: 'flex', gap: 12, padding: '12px 14px', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', cursor: 'pointer' }}>
                          <input
                            type="radio"
                            name="visibility"
                            checked={(privacyPrefs.profileVisibility || 'everyone') === opt.val}
                            onChange={() => updatePrivacy('profileVisibility', opt.val)}
                            style={{ accentColor: 'var(--primary)', marginTop: 2 }}
                          />
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                              <opt.icon size={14} color="var(--text-muted)" />
                              {opt.label}
                            </div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{opt.desc}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                  <NotifToggle label="Show on Leaderboard" desc="Appear in the public XP leaderboard" checked={privacyPrefs.showOnLeaderboard !== false} onChange={v => updatePrivacy('showOnLeaderboard', v)} />
                  <NotifToggle label="Show Online Status" desc="Let others see when you're online" checked={privacyPrefs.showOnlineStatus !== false} onChange={v => updatePrivacy('showOnlineStatus', v)} />
                  <NotifToggle label="Allow Direct Messages" desc="Let other members message you directly" checked={privacyPrefs.allowDirectMessages !== false} onChange={v => updatePrivacy('allowDirectMessages', v)} />
                </div>
              </motion.div>
            )}

            {activeTab === 'appearance' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.25rem', color: 'var(--text-primary)', marginBottom: 24 }}>Appearance</h2>

                <div style={{ marginBottom: 28 }}>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 12 }}>Theme</label>
                  <div style={{ display: 'flex', gap: 12 }}>
                    {[
                      { val: 'dark', icon: Moon, label: 'Dark', desc: 'Default dark theme' },
                      { val: 'light', icon: Sun, label: 'Light', desc: 'Clean light theme' },
                    ].map(opt => {
                      const Icon = opt.icon;
                      return (
                        <div
                          key={opt.val}
                          onClick={() => { if (theme !== opt.val) toggleTheme(); }}
                          style={{
                            flex: 1, padding: '16px', borderRadius: 'var(--radius-xl)',
                            border: `2px solid ${theme === opt.val ? 'var(--primary)' : 'var(--border-color)'}`,
                            cursor: 'pointer', textAlign: 'center',
                            background: theme === opt.val ? 'rgba(108,99,255,0.08)' : 'var(--bg-tertiary)',
                          }}
                        >
                          <Icon size={24} color={theme === opt.val ? 'var(--primary)' : 'var(--text-muted)'} style={{ marginBottom: 8 }} />
                          <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>{opt.label}</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{opt.desc}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 12 }}>Accent Color</label>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    {['#0A84FF', '#30D158', '#FF453A', '#FF9F0A', '#BF5AF2', '#64D2FF', '#FF375F', '#5E5CE6'].map(color => (
                      <div
                        key={color}
                        onClick={() => updateAccent(color)}
                        style={{
                          width: 36, height: 36, borderRadius: '50%',
                          background: color, cursor: 'pointer',
                          border: `3px solid ${color === accentColor ? 'var(--bg-primary)' : 'transparent'}`,
                          boxShadow: color === accentColor ? `0 0 0 2px ${color}` : 'none',
                        }}
                      />
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </div>

        <Modal isOpen={showDeleteConfirm} onClose={() => setShowDeleteConfirm(false)} title="Confirm Account Deletion">
          <p style={{ color: 'var(--text-secondary)', marginBottom: 20 }}>
            Are you sure you want to permanently delete your Squad Up account? This removes your profile and preferences.
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button onClick={() => setShowDeleteConfirm(false)} className="btn btn-ghost">Cancel</button>
            <button onClick={handleDeleteAccount} className="btn btn-primary" style={{ background: 'var(--accent)' }}>Delete My Account</button>
          </div>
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
