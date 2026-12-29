import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import {
  Camera, X, Check, ChevronRight, ChevronLeft,
  GitBranch, Link2, Globe, Code2, Zap, Users, Brain, Trophy, CheckCircle
} from 'lucide-react';
import { ProgressBar } from '../components/ui/index';
import confetti from 'canvas-confetti';

const STEPS = [
  { number: 1, label: 'Profile' },
  { number: 2, label: 'Academic' },
  { number: 3, label: 'Skills' },
  { number: 4, label: 'Links' },
  { number: 5, label: 'Goals' },
  { number: 6, label: 'Done!' },
];

const SKILLS_BY_CATEGORY = {
  'Languages': ['Java', 'Python', 'C++', 'C', 'JavaScript', 'TypeScript', 'Go', 'Rust', 'Kotlin', 'Swift', 'Dart'],
  'Web Dev': ['HTML', 'CSS', 'React', 'Next.js', 'Vue', 'Angular', 'Node.js', 'Express', 'Django', 'Flask', 'FastAPI', 'GraphQL'],
  'Databases': ['MySQL', 'PostgreSQL', 'MongoDB', 'Firebase', 'Redis', 'SQLite', 'Supabase'],
  'CS Core': ['DSA', 'DBMS', 'OS', 'OOP', 'Computer Networks', 'System Design'],
  'DevOps': ['Git', 'Docker', 'Kubernetes', 'AWS', 'GCP', 'Azure', 'Linux', 'CI/CD', 'Terraform'],
  'AI/ML': ['TensorFlow', 'PyTorch', 'Scikit-learn', 'NLP', 'Computer Vision', 'LLMs', 'Pandas', 'NumPy'],
  'Design': ['Figma', 'UI/UX', 'Blender', 'Tailwind'],
  'Other': ['Blockchain', 'Solidity', 'Cybersecurity', 'IoT', 'Unity', 'React Native', 'Flutter'],
};

const PROFICIENCY_LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];
const PROFICIENCY_COLORS = { Beginner: '#00D9A6', Intermediate: '#6C63FF', Advanced: '#FF6B6B', Expert: '#FFD93D' };

const PROJECT_INTERESTS = ['Web Apps', 'Mobile Apps', 'AI/ML', 'Data Science', 'Blockchain', 'Cybersecurity', 'Game Dev', 'Open Source', 'Cloud', 'DevOps', 'Automation', 'IoT'];
const GOALS = ['Build Portfolio', 'Learn New Skills', 'Win Hackathons', 'Find Co-founders', 'Get Mentorship', 'Prepare for Interviews', 'Network with Peers', 'Launch Startup'];
const TIME_COMMITMENTS = [
  { value: 'casual', label: 'Casual', desc: '1–3 hrs/week' },
  { value: 'moderate', label: 'Moderate', desc: '3–7 hrs/week' },
  { value: 'dedicated', label: 'Dedicated', desc: '7–15 hrs/week' },
  { value: 'fulltime', label: 'Full-time', desc: '15+ hrs/week' },
];

const TOP_COLLEGES = [
  'IIT Bombay', 'IIT Delhi', 'IIT Madras', 'IIT Kharagpur', 'IIT Kanpur', 'IIT Roorkee',
  'IIT Hyderabad', 'BITS Pilani', 'NIT Warangal', 'NIT Trichy',
  'NIT Surathkal', 'DTU Delhi', 'IIIT Hyderabad', 'IIIT Allahabad', 'VIT Vellore',
  'Amrita University', 'PSG Tech', 'Jadavpur University', 'Anna University',
  'MIT Cambridge', 'Stanford University', 'Carnegie Mellon', 'University of Toronto',
  'Other'
];

const BRANCHES = [
  'Computer Science & Engineering', 'Information Technology', 'Electronics & Communication',
  'Electrical Engineering', 'Mechanical Engineering', 'Civil Engineering',
  'Data Science', 'AI & ML', 'Other'
];

export default function Onboarding() {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const toast = useToast();

  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState(1);
  const [saving, setSaving] = useState(false);

  const [photoURL, setPhotoURL] = useState(user?.photoURL || null);
  const [college, setCollege] = useState(user?.university || '');
  const [collegeSearch, setCollegeSearch] = useState(user?.university || '');
  const [showCollegeDropdown, setShowCollegeDropdown] = useState(false);
  const [year, setYear] = useState(user?.year || '');
  const [branch, setBranch] = useState(user?.branch || '');
  const [rollNumber, setRollNumber] = useState(user?.rollNumber || '');

  const [skills, setSkills] = useState(user?.skills || []);
  const [selectedCategory, setSelectedCategory] = useState(Object.keys(SKILLS_BY_CATEGORY)[0]);

  const [github, setGithub] = useState(user?.links?.github || '');
  const [linkedin, setLinkedin] = useState(user?.links?.linkedin || '');
  const [portfolio, setPortfolio] = useState(user?.links?.portfolio || '');
  const [leetcode, setLeetcode] = useState(user?.links?.leetcode || '');

  const [interests, setInterests] = useState(user?.interests || []);
  const [goals, setGoals] = useState(user?.goals || []);
  const [timeCommitment, setTimeCommitment] = useState(user?.timeCommitment || 'moderate');
  const [isLeader, setIsLeader] = useState(Boolean(user?.isLeader));

  const fileRef = useRef(null);

  const goNext = () => {
    setDirection(1);
    setStep(s => s + 1);
  };
  const goPrev = () => {
    setDirection(-1);
    setStep(s => s - 1);
  };
  const skip = () => goNext();

  const toggleSkill = (skillName) => {
    setSkills(prev => {
      const exists = prev.find(s => s.name === skillName);
      if (exists) return prev.filter(s => s.name !== skillName);
      return [...prev, { name: skillName, category: selectedCategory, proficiency: 'Intermediate' }];
    });
  };

  const setSkillProficiency = (skillName, proficiency) => {
    setSkills(prev => prev.map(s => s.name === skillName ? { ...s, proficiency } : s));
  };

  const toggleInterest = (i) => setInterests(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i]);
  const toggleGoal = (g) => setGoals(prev => prev.includes(g) ? prev.filter(x => x !== g) : [...prev, g]);

  const filteredColleges = TOP_COLLEGES.filter(c => c.toLowerCase().includes(collegeSearch.toLowerCase()));

  const fireConfetti = () => {
    confetti({ particleCount: 160, spread: 80, origin: { y: 0.6 }, colors: ['#6C63FF', '#00D9A6', '#FF6B6B', '#FFD93D'] });
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      await updateUser({
        photoURL: photoURL || '',
        university: college || collegeSearch || 'Community Builder',
        year,
        branch,
        rollNumber,
        skills,
        links: { github, linkedin, portfolio, leetcode },
        interests,
        goals,
        timeCommitment,
        isLeader,
        onboardingCompleted: true,
      });
      fireConfetti();
      toast('Profile saved! +100 XP earned.', 'success');
      setTimeout(() => navigate('/dashboard'), 1200);
    } catch (err) {
      toast(err.message || 'Could not save onboarding profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const stepVariants = {
    enter: (dir) => ({ opacity: 0, x: dir > 0 ? 60 : -60 }),
    center: { opacity: 1, x: 0, transition: { duration: 0.35, ease: [0.4, 0, 0.2, 1] } },
    exit: (dir) => ({ opacity: 0, x: dir > 0 ? -60 : 60, transition: { duration: 0.25 } }),
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 32 }}>
        <div style={{ width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg, var(--primary), var(--secondary))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Zap size={16} color="#fff" fill="#fff" />
        </div>
        <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.2rem', color: 'var(--text-primary)' }}>Squad<span style={{ color: 'var(--primary)' }}>Up</span></span>
      </div>

      {/* Progress bar */}
      <div style={{ width: '100%', maxWidth: 640, marginBottom: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Step {step} of {STEPS.length}</span>
          <span style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 600 }}>{Math.round((step / STEPS.length) * 100)}% Complete</span>
        </div>
        <ProgressBar value={step} max={STEPS.length} height={6} />
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10 }}>
          {STEPS.map(s => (
            <div key={s.number} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <div style={{
                width: 28, height: 28, borderRadius: '50%',
                background: s.number < step ? 'var(--secondary)' : s.number === step ? 'var(--primary)' : 'var(--bg-tertiary)',
                border: `2px solid ${s.number <= step ? (s.number < step ? 'var(--secondary)' : 'var(--primary)') : 'var(--border-color)'}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.75rem',
                transition: 'all 0.3s',
                boxShadow: s.number === step ? '0 0 12px rgba(108,99,255,0.4)' : 'none',
              }}>
                {s.number < step ? <Check size={12} color="#fff" strokeWidth={3} /> : s.number}
              </div>
              <span style={{ fontSize: '0.65rem', color: s.number === step ? 'var(--text-primary)' : 'var(--text-muted)', fontWeight: s.number === step ? 600 : 400, whiteSpace: 'nowrap' }}>{s.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Step Card */}
      <div style={{
        width: '100%', maxWidth: 640,
        background: 'var(--bg-secondary)',
        border: '1px solid var(--border-color)',
        borderRadius: 'var(--radius-xl)',
        padding: 40,
        minHeight: 400,
        position: 'relative',
        overflow: 'hidden',
      }}>
        <AnimatePresence mode="wait" custom={direction}>
          {step === 1 && (
            <motion.div key="step1" custom={direction} variants={stepVariants} initial="enter" animate="center" exit="exit">
              <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>Add Your Profile Photo</h2>
              <p style={{ color: 'var(--text-secondary)', marginBottom: 32 }}>Let your squad know who you are. You can skip this and use your initials instead.</p>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
                <div
                  onClick={() => fileRef.current?.click()}
                  style={{
                    width: 160, height: 160, borderRadius: '50%',
                    border: `3px dashed ${photoURL ? 'var(--secondary)' : 'var(--border-color)'}`,
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    cursor: 'pointer', position: 'relative', overflow: 'hidden',
                    transition: 'all 0.3s',
                    background: photoURL ? 'transparent' : 'var(--bg-tertiary)',
                  }}
                >
                  {photoURL ? (
                    <img src={photoURL} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <>
                      <Camera size={32} color="var(--text-muted)" style={{ marginBottom: 8 }} />
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center' }}>Click to upload</span>
                    </>
                  )}
                  <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) {
                      if (file.size > 2 * 1024 * 1024) {
                        toast('Please pick an image under 2MB.', 'warning');
                        return;
                      }
                      const reader = new FileReader();
                      reader.onloadend = () => setPhotoURL(reader.result);
                      reader.readAsDataURL(file);
                    }
                  }} />
                </div>

                {photoURL && (
                  <button onClick={() => setPhotoURL(null)} style={{ background: 'rgba(255,107,107,0.1)', border: '1px solid rgba(255,107,107,0.25)', borderRadius: 8, padding: '6px 14px', color: 'var(--accent)', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <X size={14} /> Remove Photo
                  </button>
                )}

                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>PNG or JPG • Max 2MB</p>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div key="step2" custom={direction} variants={stepVariants} initial="enter" animate="center" exit="exit">
              <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>Academic & Background</h2>
              <p style={{ color: 'var(--text-secondary)', marginBottom: 32 }}>Tell us about your college or community so we can match you with peers.</p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div style={{ position: 'relative' }}>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>College / Organization</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="Search or enter your college..."
                    value={collegeSearch}
                    onChange={e => { setCollegeSearch(e.target.value); setCollege(e.target.value); setShowCollegeDropdown(true); }}
                    onFocus={() => setShowCollegeDropdown(true)}
                    onBlur={() => setTimeout(() => setShowCollegeDropdown(false), 200)}
                  />
                  {showCollegeDropdown && filteredColleges.length > 0 && (
                    <div style={{
                      position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 10,
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 'var(--radius-md)',
                      maxHeight: 200, overflowY: 'auto',
                      boxShadow: 'var(--shadow-lg)',
                      marginTop: 4,
                    }}>
                      {filteredColleges.slice(0, 8).map(c => (
                        <div
                          key={c}
                          style={{ padding: '10px 16px', cursor: 'pointer', fontSize: '0.9rem', color: 'var(--text-primary)' }}
                          onClick={() => { setCollege(c); setCollegeSearch(c); setShowCollegeDropdown(false); }}
                        >
                          {c}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Year / Stage</label>
                    <select className="input" value={year} onChange={e => setYear(e.target.value)} style={{ cursor: 'pointer' }}>
                      <option value="">Select year...</option>
                      {['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', 'Graduate', 'PhD', 'Self-Taught'].map(y => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Branch / Focus</label>
                    <select className="input" value={branch} onChange={e => setBranch(e.target.value)} style={{ cursor: 'pointer' }}>
                      <option value="">Select branch...</option>
                      {BRANCHES.map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Roll Number / Handle <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(optional)</span></label>
                  <input type="text" className="input" placeholder="e.g. 210020031" value={rollNumber} onChange={e => setRollNumber(e.target.value)} />
                </div>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div key="step3" custom={direction} variants={stepVariants} initial="enter" animate="center" exit="exit">
              <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>Your Technical Skills</h2>
              <p style={{ color: 'var(--text-secondary)', marginBottom: 20 }}>Select your skills so we can recommend matching squads and projects.</p>

              <div style={{ display: 'flex', gap: 6, overflowX: 'auto', marginBottom: 16, paddingBottom: 4 }} className="no-scrollbar">
                {Object.keys(SKILLS_BY_CATEGORY).map(cat => (
                  <button key={cat} onClick={() => setSelectedCategory(cat)} style={{
                    padding: '5px 12px', borderRadius: 'var(--radius-full)', whiteSpace: 'nowrap',
                    background: selectedCategory === cat ? 'rgba(108,99,255,0.15)' : 'var(--bg-tertiary)',
                    border: `1px solid ${selectedCategory === cat ? 'rgba(108,99,255,0.3)' : 'var(--border-color)'}`,
                    color: selectedCategory === cat ? 'var(--primary-light)' : 'var(--text-muted)',
                    fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer',
                  }}>{cat}</button>
                ))}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20, maxHeight: 160, overflowY: 'auto' }} className="no-scrollbar">
                {SKILLS_BY_CATEGORY[selectedCategory].map(skill => {
                  const selected = skills.find(s => s.name === skill);
                  return (
                    <button key={skill} onClick={() => toggleSkill(skill)} style={{
                      padding: '6px 14px', borderRadius: 'var(--radius-full)',
                      background: selected ? 'rgba(108,99,255,0.15)' : 'var(--bg-tertiary)',
                      border: `1px solid ${selected ? 'rgba(108,99,255,0.4)' : 'var(--border-color)'}`,
                      color: selected ? 'var(--primary-light)' : 'var(--text-secondary)',
                      fontSize: '0.85rem', fontWeight: 500, cursor: 'pointer',
                      display: 'flex', alignItems: 'center', gap: 6,
                    }}>
                      {selected && <Check size={12} strokeWidth={3} />}
                      {skill}
                    </button>
                  );
                })}
              </div>

              {skills.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 10 }}>
                    {skills.length} skill{skills.length > 1 ? 's' : ''} selected — set proficiency:
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 180, overflowY: 'auto' }} className="no-scrollbar">
                    {skills.map(skill => (
                      <div key={skill.name} style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-md)', padding: '8px 12px',
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: PROFICIENCY_COLORS[skill.proficiency] || 'var(--primary)' }} />
                          <span style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)' }}>{skill.name}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 4 }}>
                          {PROFICIENCY_LEVELS.map(level => (
                            <button key={level} onClick={() => setSkillProficiency(skill.name, level)} style={{
                              padding: '3px 8px', borderRadius: 6, fontSize: '0.68rem', fontWeight: 600, cursor: 'pointer',
                              background: skill.proficiency === level ? PROFICIENCY_COLORS[level] + '22' : 'transparent',
                              border: `1px solid ${skill.proficiency === level ? PROFICIENCY_COLORS[level] : 'var(--border-color)'}`,
                              color: skill.proficiency === level ? PROFICIENCY_COLORS[level] : 'var(--text-muted)',
                            }}>{level}</button>
                          ))}
                          <button onClick={() => toggleSkill(skill.name)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px' }}>
                            <X size={12} color="var(--text-muted)" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {step === 4 && (
            <motion.div key="step4" custom={direction} variants={stepVariants} initial="enter" animate="center" exit="exit">
              <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>Social & Developer Links</h2>
              <p style={{ color: 'var(--text-secondary)', marginBottom: 32 }}>Help squads and mentors discover your work. All fields are optional.</p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {[
                  { icon: GitBranch, label: 'GitHub', placeholder: 'https://github.com/username', value: github, setter: setGithub, color: 'var(--text-primary)' },
                  { icon: Link2, label: 'LinkedIn', placeholder: 'https://linkedin.com/in/username', value: linkedin, setter: setLinkedin, color: '#0077B5' },
                  { icon: Globe, label: 'Portfolio / Website', placeholder: 'https://yourwebsite.dev', value: portfolio, setter: setPortfolio, color: 'var(--secondary)' },
                  { icon: Code2, label: 'LeetCode / Codeforces', placeholder: 'https://leetcode.com/username', value: leetcode, setter: setLeetcode, color: '#FFA116' },
                ].map(({ icon: Icon, label, placeholder, value, setter, color }) => (
                  <div key={label}>
                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                      {label}
                    </label>
                    <div style={{ position: 'relative' }}>
                      <Icon size={16} color={color} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                      <input type="url" className="input" style={{ paddingLeft: 42 }} placeholder={placeholder} value={value} onChange={e => setter(e.target.value)} />
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {step === 5 && (
            <motion.div key="step5" custom={direction} variants={stepVariants} initial="enter" animate="center" exit="exit">
              <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>Interests & Goals</h2>
              <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>This helps us match you with the best squads and mentors.</p>

              <div style={{ marginBottom: 24 }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 10 }}>What kind of projects interest you?</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {PROJECT_INTERESTS.map(i => (
                    <button key={i} onClick={() => toggleInterest(i)} style={{
                      padding: '7px 14px', borderRadius: 'var(--radius-full)', fontSize: '0.85rem', fontWeight: 500, cursor: 'pointer',
                      background: interests.includes(i) ? 'rgba(108,99,255,0.15)' : 'var(--bg-tertiary)',
                      border: `1px solid ${interests.includes(i) ? 'rgba(108,99,255,0.4)' : 'var(--border-color)'}`,
                      color: interests.includes(i) ? 'var(--primary-light)' : 'var(--text-secondary)',
                    }}>
                      {interests.includes(i) && '✓ '}{i}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ marginBottom: 24 }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 10 }}>What are your main goals?</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {GOALS.map(g => (
                    <button key={g} onClick={() => toggleGoal(g)} style={{
                      padding: '7px 14px', borderRadius: 'var(--radius-full)', fontSize: '0.85rem', fontWeight: 500, cursor: 'pointer',
                      background: goals.includes(g) ? 'rgba(0,217,166,0.12)' : 'var(--bg-tertiary)',
                      border: `1px solid ${goals.includes(g) ? 'rgba(0,217,166,0.35)' : 'var(--border-color)'}`,
                      color: goals.includes(g) ? 'var(--secondary)' : 'var(--text-secondary)',
                    }}>
                      {goals.includes(g) && '✓ '}{g}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 10 }}>Weekly time commitment</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {TIME_COMMITMENTS.map(t => (
                    <button key={t.value} onClick={() => setTimeCommitment(t.value)} style={{
                      padding: '10px 14px', borderRadius: 'var(--radius-md)', textAlign: 'left', cursor: 'pointer',
                      background: timeCommitment === t.value ? 'rgba(108,99,255,0.12)' : 'var(--bg-tertiary)',
                      border: `1.5px solid ${timeCommitment === t.value ? 'var(--primary)' : 'var(--border-color)'}`,
                    }}>
                      <div style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-primary)', marginBottom: 2 }}>{t.label}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', padding: '12px 16px' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)', marginBottom: 2 }}>Interested in Leading a Squad?</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Highlight your profile to teammates looking for leads</div>
                </div>
                <div
                  onClick={() => setIsLeader(l => !l)}
                  style={{
                    width: 46, height: 26, borderRadius: 13, cursor: 'pointer',
                    background: isLeader ? 'var(--primary)' : 'var(--bg-secondary)',
                    border: `2px solid ${isLeader ? 'var(--primary)' : 'var(--border-color)'}`,
                    position: 'relative', transition: 'all 0.3s',
                  }}
                >
                  <div style={{
                    width: 18, height: 18, borderRadius: '50%', background: '#fff',
                    position: 'absolute', top: 2,
                    left: isLeader ? 22 : 2,
                    transition: 'left 0.3s',
                  }} />
                </div>
              </div>
            </motion.div>
          )}

          {step === 6 && (
            <motion.div key="step6" custom={direction} variants={stepVariants} initial="enter" animate="center" exit="exit" style={{ textAlign: 'center' }}>
              <motion.div
                animate={{ scale: [1, 1.15, 1], y: [0, -5, 0] }}
                transition={{ duration: 0.8, delay: 0.2 }}
                style={{ display: 'flex', justifyContent: 'center', marginBottom: 20, color: 'var(--secondary)' }}
              >
                <CheckCircle size={64} strokeWidth={1.5} />
              </motion.div>

              <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
                You're All Set, {user?.name?.split(' ')[0] || 'Builder'}!
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', marginBottom: 32, lineHeight: 1.6 }}>
                Save your profile to unlock the <strong>First Steps</strong> badge and +100 XP!
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 32 }}>
                {[
                  { icon: Users, val: 'Squads', label: 'Find or Lead Teams', color: 'var(--primary)' },
                  { icon: Brain, val: 'Mentors', label: 'Free 1:1 Guidance', color: 'var(--secondary)' },
                  { icon: Trophy, val: '+100 XP', label: 'Onboarding Bonus', color: 'var(--accent)' },
                ].map((item, i) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={i}
                      style={{
                        background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-md)', padding: '16px 12px',
                        display: 'flex', flexDirection: 'column', alignItems: 'center'
                      }}
                    >
                      <div style={{ color: item.color, marginBottom: 8 }}><Icon size={20} /></div>
                      <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.1rem', color: 'var(--primary)' }}>{item.val}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center' }}>{item.label}</div>
                    </div>
                  );
                })}
              </div>

              <motion.button
                className="btn btn-primary btn-lg"
                style={{ width: '100%', marginBottom: 12 }}
                onClick={handleFinish}
                disabled={saving}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {saving ? 'Saving Profile...' : 'Enter Squad Up Community →'}
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Navigation Buttons */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 32, paddingTop: 24, borderTop: '1px solid var(--border-color)' }}>
          <button
            onClick={goPrev}
            disabled={step === 1}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)', padding: '10px 20px',
              color: 'var(--text-secondary)', fontWeight: 600, cursor: step === 1 ? 'not-allowed' : 'pointer',
              opacity: step === 1 ? 0.4 : 1, fontSize: '0.9rem',
            }}
          >
            <ChevronLeft size={16} /> Back
          </button>

          <div style={{ display: 'flex', gap: 8 }}>
            {step < 6 && (
              <button onClick={skip} style={{ background: 'none', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '10px 16px', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.875rem' }}>
                Skip
              </button>
            )}
            {step < 6 && (
              <button onClick={goNext} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                Continue <ChevronRight size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
