import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Zap, Users, Brain, Layout, Trophy, MessageSquare, Target, BookOpen, Link2,
  ArrowRight, Star, ChevronLeft, ChevronRight, GitBranch, Share2, AtSign, Code2
} from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import SquadUpLogo from '../components/ui/SquadUpLogo';
import Modal from '../components/ui/Modal';
import { mockSquads, mockMentors, mockTestimonials } from '../data/mockData';
import { communityService } from '../services/communityService';
import { useToast } from '../components/ui/Toast';

const IconMap = {
  Users,
  Brain,
  Layout,
  Trophy,
  MessageSquare,
  Target,
  BookOpen,
  Link2,
  Code2,
};

const features = [
  { icon: 'Users', title: 'Skill-matched squads', desc: 'Discover focused teams aligned with your stack, availability, and project goals.' },
  { icon: 'Brain', title: '1:1 engineering mentors', desc: 'Schedule practical architecture reviews, debugging sessions, and career feedback.' },
  { icon: 'Layout', title: 'Built-in kanban boards', desc: 'Plan milestones, assign sprint tasks, and track real progress inside each squad.' },
  { icon: 'MessageSquare', title: 'Real-time team channels', desc: 'Collaborate in squad threads and direct messages without jumping between tools.' },
  { icon: 'Target', title: 'Verified project history', desc: 'Turn shipped squad repositories and peer reviews into concrete portfolio proof.' },
  { icon: 'BookOpen', title: 'Curated resource library', desc: 'Access community-vetted study guides, system design notes, and interview prep.' },
  { icon: 'Link2', title: 'Hackathon matchmaking', desc: 'Assemble balanced engineering and design teams ahead of weekend hackathons.' },
  { icon: 'Code2', title: 'Structured code reviews', desc: 'Share pull requests and live demos for actionable feedback from peers and mentors.' },
  { icon: 'Trophy', title: 'Progress & milestones', desc: 'Track streaks, shipped tasks, and contributions across every active workspace.' },
];

const workflowSteps = [
  { step: '01', label: 'Create account', desc: 'Sign up in seconds with your email and university.' },
  { step: '02', label: 'Add your stack', desc: 'List the languages, tools, and topics you want to build with.' },
  { step: '03', label: 'Join a squad', desc: 'Browse open teams or start a new workspace of your own.' },
  { step: '04', label: 'Ship projects', desc: 'Break features into tasks and deliver working software.' },
  { step: '05', label: 'Book mentors', desc: 'Get code reviews and feedback from experienced engineers.' },
  { step: '06', label: 'Build proof', desc: 'Share verified projects and contributions with recruiters.' },
];

const footerLinks = {
  Product: [
    { label: 'Features', href: '/#features' },
    { label: 'Squads', to: '/squads' },
    { label: 'Mentors', to: '/mentors' },
    { label: 'Projects', to: '/projects' },
    { label: 'Hackathons', to: '/hackathons' },
  ],
  Resources: [
    { label: 'Library', to: '/resources' },
    { label: 'Community', to: '/discover' },
    { label: 'Forum', to: '/forum' },
    { label: 'Achievements', to: '/achievements' },
    { label: 'Status', modal: 'Status' },
  ],
  Company: [
    { label: 'About', modal: 'About' },
    { label: 'Privacy', modal: 'Privacy' },
    { label: 'Terms', modal: 'Terms' },
    { label: 'Contact', modal: 'Contact' },
  ],
};

const INFO_MODAL_COPY = {
  About: 'SquadUp helps student engineers form focused squads, run shared Kanban boards and Git repositories, and connect with mentors.',
  Privacy: 'We store only account, squad, project, and notification records required to power collaboration. Update visibility anytime in Settings.',
  Terms: 'Collaborate respectfully, avoid spam or abusive behavior, and credit teammates on shared repositories and hackathon submissions.',
  Security: 'Passwords use per-user salted scrypt hashing and sessions are authenticated via signed JWTs. Report issues via Community or Profile flags.',
  Contact: 'Need help or want to reach the team? Sign in and visit the Community Forum or send a direct message to an administrator.',
  Status: 'API & Socket.IO services are active. Live platform statistics on this page reflect the connected database.',
};

function SquadCard({ squad }) {
  const statusLabels = { active: 'Active', recruiting: 'Recruiting', full: 'Full', completed: 'Completed' };

  return (
    <div className="card" style={{ minWidth: 280, maxWidth: 300, flexShrink: 0, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{
          width: 36, height: 36, borderRadius: 'var(--radius-sm)',
          background: 'var(--bg-tertiary)',
          border: '1px solid var(--border-color)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: 600, fontSize: '0.82rem', color: 'var(--text-primary)',
          fontFamily: 'var(--font-mono)',
        }}>
          {squad.name.slice(0, 2).toUpperCase()}
        </div>
        <span style={{
          fontSize: '0.72rem',
          fontWeight: 500,
          color: squad.status === 'recruiting' ? 'var(--secondary)' : 'var(--text-muted)',
          background: 'var(--bg-tertiary)',
          border: '1px solid var(--border-color)',
          padding: '2px 8px',
          borderRadius: 'var(--radius-sm)',
        }}>
          {statusLabels[squad.status] || 'Active'}
        </span>
      </div>

      <div>
        <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '0.98rem', color: 'var(--text-primary)', marginBottom: 4 }}>
          {squad.name}
        </h3>
        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
          {squad.tagline}
        </p>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
        {squad.techStack.slice(0, 3).map(tag => (
          <span key={tag} className="skill-tag" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>{tag}</span>
        ))}
        {squad.techStack.length > 3 && (
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', alignSelf: 'center' }}>+{squad.techStack.length - 3}</span>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid var(--border-color)', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <Users size={12} /> {squad.members.length}/{squad.maxMembers} members
        </span>
        <span>{squad.lastActive}</span>
      </div>
    </div>
  );
}

function MentorCard({ mentor }) {
  return (
    <div className="card" style={{ minWidth: 235, maxWidth: 250, flexShrink: 0, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 'var(--radius-full)',
            background: 'var(--bg-tertiary)',
            border: '1px solid var(--border-color)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)',
            fontFamily: 'var(--font-heading)',
          }}>
            {mentor.name.split(' ').map(n => n[0]).join('')}
          </div>
          {mentor.isAvailable && (
            <div className="online-dot" style={{ position: 'absolute', bottom: 0, right: 0 }} />
          )}
        </div>
        <div style={{ minWidth: 0 }}>
          <h4 style={{ fontWeight: 600, fontSize: '0.92rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {mentor.name}
          </h4>
          <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {mentor.company}
          </p>
        </div>
      </div>

      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>{mentor.title}</p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
        {mentor.expertise.slice(0, 2).map(e => (
          <span key={e} className="skill-tag" style={{ fontSize: '0.72rem', padding: '2px 7px' }}>{e}</span>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid var(--border-color)', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--text-primary)', fontWeight: 500 }}>
          <Star size={12} fill="currentColor" /> {mentor.rating}
        </span>
        <span>{mentor.totalSessions} sessions</span>
      </div>
    </div>
  );
}

function TestimonialCard({ t }) {
  return (
    <div className="testimonial-card">
      <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.65, marginBottom: 18 }}>
        “{t.quote}”
      </p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{
          width: 32, height: 32, borderRadius: '50%',
          background: 'var(--bg-tertiary)',
          border: '1px solid var(--border-color)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.78rem',
        }}>
          {t.name.split(' ').map(n => n[0]).join('')}
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-primary)' }}>{t.name}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t.university}</div>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const [squadIndex, setSquadIndex] = useState(0);
  const [featuredSquads, setFeaturedSquads] = useState(mockSquads);
  const [featuredMentors, setFeaturedMentors] = useState(mockMentors);
  const [liveStats, setLiveStats] = useState(null);
  const [subEmail, setSubEmail] = useState('');
  const [subLoading, setSubLoading] = useState(false);
  const [infoModalKey, setInfoModalKey] = useState('');
  const toast = useToast();

  const visibleSquads = 3;

  useEffect(() => {
    communityService.getPublicOverview()
      .then((overview) => {
        if (overview?.squads?.length) setFeaturedSquads(overview.squads);
        if (overview?.mentors?.length) setFeaturedMentors(overview.mentors);
        if (overview?.stats) setLiveStats(overview.stats);
      })
      .catch(() => {
        // Keep defaults if backend is unavailable
      });
  }, []);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!subEmail.trim()) return;
    setSubLoading(true);
    try {
      const res = await communityService.subscribeNewsletter(subEmail.trim());
      toast(res.message || 'Subscribed.', 'success');
      setSubEmail('');
    } catch (err) {
      toast(err.message || 'Could not subscribe.', 'error');
    } finally {
      setSubLoading(false);
    }
  };

  const metrics = [
    { val: liveStats ? `${liveStats.students}+` : '12,800+', label: 'Active students' },
    { val: liveStats ? `${liveStats.squads}+` : '3,200+', label: 'Squads formed' },
    { val: liveStats ? `${liveStats.sessions}+` : '5,600+', label: 'Mentor sessions' },
    { val: liveStats ? `${liveStats.projects}+` : '8,400+', label: 'Projects shipped' },
  ];

  return (
    <div style={{ background: 'var(--bg-primary)', minHeight: '100vh' }}>
      <Navbar />

      {/* ===== HERO ===== */}
      <section style={{ padding: '148px 24px 80px', borderBottom: '1px solid var(--border-color)' }}>
        <div className="container" style={{ maxWidth: 820, textAlign: 'center' }}>
          <div style={{
            display: 'inline-block',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.75rem',
            color: 'var(--text-secondary)',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-sm)',
            padding: '4px 10px',
            marginBottom: 24,
          }}>
            Student Engineering Community
          </div>

          <h1 style={{
            fontFamily: 'var(--font-heading)',
            fontSize: 'clamp(2.35rem, 5.2vw, 3.8rem)',
            fontWeight: 600,
            letterSpacing: '-0.032em',
            lineHeight: 1.08,
            color: 'var(--text-primary)',
            marginBottom: 20,
          }}>
            Build software together, not in isolation.
          </h1>

          <p style={{
            fontSize: '1.08rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.65,
            maxWidth: 580,
            margin: '0 auto 36px',
          }}>
            Form engineering squads matched to your stack, track sprints on shared boards, and get direct feedback from experienced mentors.
          </p>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 64 }}>
            <Link to="/auth" state={{ mode: 'register' }} className="btn btn-primary btn-lg">
              Get Started
              <ArrowRight size={16} />
            </Link>
            <Link to="/squads" className="btn btn-outline btn-lg">
              Browse Squads
            </Link>
          </div>

          {/* Clean Metric Strip */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 1,
            background: 'var(--border-color)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-lg)',
            overflow: 'hidden',
          }}>
            {metrics.map((m) => (
              <div key={m.label} style={{ background: 'var(--bg-secondary)', padding: '18px 16px' }}>
                <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.35rem', color: 'var(--text-primary)', marginBottom: 2 }}>
                  {m.val}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{m.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== FEATURES ===== */}
      <section id="features" className="section" style={{ borderBottom: '1px solid var(--border-color)' }}>
        <div className="container" style={{ maxWidth: 1120 }}>
          <div style={{ maxWidth: 560, marginBottom: 44 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', display: 'block', marginBottom: 8 }}>
              Capabilities
            </span>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(1.65rem, 3vw, 2.2rem)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 10 }}>
              Everything required to take a project from idea to launch.
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.96rem', lineHeight: 1.6 }}>
              Focused collaboration primitives designed around student project teams.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 16 }}>
            {features.map((f) => {
              const Icon = IconMap[f.icon] || Zap;
              return (
                <div key={f.title} className="feature-card">
                  <div className="feature-icon">
                    <Icon size={18} color="var(--text-primary)" strokeWidth={1.75} />
                  </div>
                  <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 6 }}>
                    {f.title}
                  </h3>
                  <p style={{ color: 'var(--text-secondary)', lineHeight: 1.55, fontSize: '0.88rem' }}>
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===== WORKFLOW ===== */}
      <section id="how-it-works" className="section" style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
        <div className="container" style={{ maxWidth: 1120 }}>
          <div style={{ maxWidth: 520, marginBottom: 40 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', display: 'block', marginBottom: 8 }}>
              Workflow
            </span>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(1.65rem, 3vw, 2.2rem)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 10 }}>
              How SquadUp works
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              A clear path from finding teammates to shipping portfolio-grade software.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(165px, 1fr))', gap: 16 }}>
            {workflowSteps.map((s) => (
              <div key={s.step} style={{ padding: '18px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-lg)' }}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 10 }}>{s.step}</div>
                <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '0.94rem', color: 'var(--text-primary)', marginBottom: 6 }}>{s.label}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{s.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== FEATURED SQUADS ===== */}
      <section id="squads" className="section" style={{ borderBottom: '1px solid var(--border-color)' }}>
        <div className="container" style={{ maxWidth: 1120 }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 16 }}>
            <div>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', display: 'block', marginBottom: 8 }}>
                Active teams
              </span>
              <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(1.5rem, 3vw, 2rem)', fontWeight: 600, color: 'var(--text-primary)' }}>
                Featured Squads
              </h2>
            </div>
            <Link to="/squads" className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
              Browse all squads <ArrowRight size={14} />
            </Link>
          </div>

          <div style={{ display: 'flex', gap: 16, overflowX: 'auto', paddingBottom: 8 }} className="no-scrollbar">
            {featuredSquads.slice(squadIndex, squadIndex + visibleSquads).map(squad => (
              <Link key={squad.id} to={`/squads/${squad.id}`} style={{ textDecoration: 'none' }}>
                <SquadCard squad={squad} />
              </Link>
            ))}
          </div>

          {featuredSquads.length > visibleSquads && (
            <div style={{ display: 'flex', gap: 8, marginTop: 20 }}>
              <button
                onClick={() => setSquadIndex(i => Math.max(0, i - 1))}
                aria-label="Previous squads"
                className="btn btn-outline btn-icon"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                onClick={() => setSquadIndex(i => Math.min(Math.max(0, featuredSquads.length - visibleSquads), i + 1))}
                aria-label="Next squads"
                className="btn btn-outline btn-icon"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ===== MENTOR SPOTLIGHT ===== */}
      <section id="mentors" className="section" style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
        <div className="container" style={{ maxWidth: 1120 }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 16 }}>
            <div>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', display: 'block', marginBottom: 8 }}>
                Mentorship
              </span>
              <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(1.5rem, 3vw, 2rem)', fontWeight: 600, color: 'var(--text-primary)' }}>
                Guidance from industry engineers
              </h2>
            </div>
            <Link to="/mentors" className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
              View all mentors <ArrowRight size={14} />
            </Link>
          </div>

          <div style={{ display: 'flex', gap: 16, overflowX: 'auto', paddingBottom: 8 }} className="no-scrollbar">
            {featuredMentors.map((mentor) => (
              <Link key={mentor.id} to={`/mentors/${mentor.id}`} style={{ textDecoration: 'none' }}>
                <MentorCard mentor={mentor} />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ===== TESTIMONIALS ===== */}
      <section id="community" className="section" style={{ borderBottom: '1px solid var(--border-color)' }}>
        <div className="container" style={{ maxWidth: 1120 }}>
          <div style={{ maxWidth: 520, marginBottom: 36 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', display: 'block', marginBottom: 8 }}>
              Community
            </span>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(1.5rem, 3vw, 2rem)', fontWeight: 600, color: 'var(--text-primary)' }}>
              Built with student engineering teams
            </h2>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
            {mockTestimonials.slice(0, 6).map((t) => (
              <TestimonialCard key={t.id} t={t} />
            ))}
          </div>
        </div>
      </section>

      {/* ===== CTA ===== */}
      <section className="section">
        <div className="container" style={{ maxWidth: 820, textAlign: 'center' }}>
          <div className="card" style={{ padding: '48px 32px' }}>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(1.65rem, 3.5vw, 2.3rem)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 12 }}>
              Start building with a squad.
            </h2>
            <p style={{ fontSize: '0.96rem', color: 'var(--text-secondary)', marginBottom: 28, maxWidth: 480, margin: '0 auto 28px', lineHeight: 1.6 }}>
              Create an account, list your skills, and join an active engineering team in minutes.
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/auth" state={{ mode: 'register' }} className="btn btn-primary btn-lg">
                Create Free Account
              </Link>
              <Link to="/squads" className="btn btn-outline btn-lg">
                Explore Squads
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer style={{
        background: 'var(--bg-secondary)',
        borderTop: '1px solid var(--border-color)',
        padding: '56px 0 32px',
      }}>
        <div className="container" style={{ maxWidth: 1120 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 36, marginBottom: 40 }}>
            <div style={{ gridColumn: 'span 1' }}>
              <div style={{ marginBottom: 12 }}>
                <SquadUpLogo size="sm" />
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', lineHeight: 1.6, marginBottom: 16 }}>
                Structured team formation, project boards, and mentorship for student developers.
              </p>
              <form onSubmit={handleSubscribe} style={{ display: 'flex', gap: 8 }}>
                <input
                  type="email"
                  placeholder="Email updates"
                  className="input"
                  value={subEmail}
                  onChange={e => setSubEmail(e.target.value)}
                  required
                  style={{ fontSize: '0.82rem', padding: '8px 12px' }}
                />
                <button type="submit" disabled={subLoading} className="btn btn-primary btn-sm">
                  {subLoading ? '...' : 'Join'}
                </button>
              </form>
              <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                {[
                  { Icon: Share2, to: '/discover', label: 'Community' },
                  { Icon: GitBranch, to: '/projects', label: 'Projects' },
                  { Icon: Link2, to: '/squads', label: 'Squads' },
                  { Icon: AtSign, to: '/forum', label: 'Forum' },
                ].map(({ Icon, to, label }) => (
                  <Link
                    key={label}
                    to={to}
                    aria-label={label}
                    title={label}
                    style={{
                      width: 32, height: 32, borderRadius: 'var(--radius-sm)',
                      background: 'transparent', border: '1px solid var(--border-color)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: 'var(--text-muted)', textDecoration: 'none',
                    }}
                  >
                    <Icon size={14} />
                  </Link>
                ))}
              </div>
            </div>

            {Object.entries(footerLinks).map(([title, links]) => (
              <div key={title}>
                <h4 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-primary)', marginBottom: 14 }}>{title}</h4>
                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {links.map(item => (
                    <li key={item.label}>
                      {item.to ? (
                        <Link to={item.to} style={{ color: 'var(--text-muted)', textDecoration: 'none', fontSize: '0.84rem' }}>
                          {item.label}
                        </Link>
                      ) : item.href ? (
                        <a href={item.href} style={{ color: 'var(--text-muted)', textDecoration: 'none', fontSize: '0.84rem' }}>
                          {item.label}
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setInfoModalKey(item.modal)}
                          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--text-muted)', fontSize: '0.84rem' }}
                        >
                          {item.label}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, paddingTop: 20, borderTop: '1px solid var(--border-color)' }}>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
              © 2026 SquadUp. Built for student engineering communities.
            </p>
            <div style={{ display: 'flex', gap: 18 }}>
              {['Privacy', 'Terms', 'Security'].map(item => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setInfoModalKey(item)}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--text-muted)', fontSize: '0.8rem' }}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>
      </footer>

      <Modal isOpen={Boolean(infoModalKey)} onClose={() => setInfoModalKey('')} title={`SquadUp · ${infoModalKey}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            {INFO_MODAL_COPY[infoModalKey] || ''}
          </p>
          {infoModalKey === 'Status' && liveStats && (
            <div style={{ padding: 12, borderRadius: 'var(--radius-md)', background: 'var(--bg-tertiary)', fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--secondary)' }}>
              Online · {liveStats.students} members · {liveStats.squads} squads · {liveStats.projects} projects
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setInfoModalKey('')}>Close</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
