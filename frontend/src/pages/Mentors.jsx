import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useParams } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Modal from '../components/ui/Modal';
import { Skeleton } from '../components/ui/index';
import { Search, Star, Clock, Briefcase, Check, Calendar, ArrowRight, X, Brain, Code, GraduationCap, Mic, Menu, HeartHandshake } from 'lucide-react';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../context/AuthContext';
import { mentorService } from '../services/mentorService';

const SESSION_TYPES = [
  { id: 'Problem Solving', title: 'Problem Solving', duration: 45, icon: Brain },
  { id: 'Code Review', title: 'Code Review', duration: 30, icon: Code },
  { id: 'Career Guidance', title: 'Career Guidance', duration: 30, icon: GraduationCap },
  { id: 'Mock Interview', title: 'Mock Interview', duration: 60, icon: Mic },
];

function MentorCard({ mentor, onBook }) {
  return (
    <motion.div
      whileHover={{ y: -6 }}
      className="card hover-lift"
      style={{ display: 'flex', flexDirection: 'column', padding: 24 }}
    >
      <div style={{ display: 'flex', gap: 16, marginBottom: 20 }}>
        <div style={{ position: 'relative' }}>
          <div style={{
            width: 72, height: 72, borderRadius: '50%',
            background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.75rem', fontWeight: 800, fontFamily: 'var(--font-heading)',
            color: '#fff', border: '3px solid var(--bg-primary)',
          }}>
            {mentor.name.split(' ').map(n => n[0]).join('')}
          </div>
          {mentor.isAvailable && (
            <div style={{
              position: 'absolute', bottom: 2, right: 2,
              width: 18, height: 18, borderRadius: '50%',
              background: 'var(--secondary)', border: '3px solid var(--bg-primary)',
            }} />
          )}
        </div>

        <div>
          <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: 2 }}>{mentor.name}</h3>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500, marginBottom: 2 }}>{mentor.title}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            <Briefcase size={12} /> {mentor.company}
          </div>
        </div>
      </div>

      <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: 16, flex: 1 }}>{mentor.about}</p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 20 }}>
        {(mentor.expertise || []).map(exp => (
          <span key={exp} className="skill-tag" style={{ fontSize: '0.72rem', padding: '3px 8px' }}>{exp}</span>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, paddingBottom: 16, borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Star size={16} color="var(--accent-alt)" fill="var(--accent-alt)" />
          <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{mentor.rating}</span>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>({mentor.totalSessions} sessions)</span>
        </div>
        {mentor.isFree && (
          <span style={{ background: 'rgba(0,217,166,0.12)', color: 'var(--secondary)', padding: '2px 8px', borderRadius: 'var(--radius-sm)', fontSize: '0.75rem', fontWeight: 700 }}>FREE</span>
        )}
      </div>

      <button onClick={() => onBook(mentor)} className="btn btn-primary" style={{ width: '100%', padding: '10px' }}>
        Book Session
      </button>
    </motion.div>
  );
}

export default function Mentors() {
  const { id: routeMentorId } = useParams();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('browse');
  const [search, setSearch] = useState('');

  const [mentors, setMentors] = useState([]);
  const [mySessions, setMySessions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showBooking, setShowBooking] = useState(false);
  const [selectedMentor, setSelectedMentor] = useState(null);
  const [bookingStep, setBookingStep] = useState(1);
  const [selectedType, setSelectedType] = useState(null);
  const [selectedDate, setSelectedDate] = useState(() => new Date(Date.now() + 86400000).toISOString().split('T')[0]);
  const [selectedTime, setSelectedTime] = useState('7:00 PM');
  const [bookingNotes, setBookingNotes] = useState('');
  const [booking, setBooking] = useState(false);

  const [showApplyModal, setShowApplyModal] = useState(false);
  const [applyTitle, setApplyTitle] = useState('');
  const [applyCompany, setApplyCompany] = useState('');
  const [applyExpertise, setApplyExpertise] = useState('');
  const [applyAbout, setApplyAbout] = useState('');

  const toast = useToast();
  const { refreshUser } = useAuth();

  const loadData = useCallback(async () => {
    try {
      const [mentorList, sessionList] = await Promise.all([
        mentorService.getAll(),
        mentorService.getMySessions(),
      ]);
      setMentors(mentorList);
      setMySessions(sessionList);
      if (routeMentorId) {
        const m = mentorList.find(x => x.id === routeMentorId);
        if (m) handleBook(m);
      }
    } catch (err) {
      toast(err.message || 'Could not load mentors.', 'error');
    } finally {
      setLoading(false);
    }
  }, [routeMentorId, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleBook = (mentor) => {
    setSelectedMentor(mentor);
    setBookingStep(1);
    setSelectedType(null);
    setSelectedTime('7:00 PM');
    setBookingNotes('');
    setShowBooking(true);
  };

  const handleConfirm = async () => {
    if (!selectedMentor || !selectedType || !selectedDate || !selectedTime) return;
    setBooking(true);
    try {
      const typeObj = SESSION_TYPES.find(t => t.id === selectedType);
      await mentorService.bookSession(selectedMentor.id, {
        sessionType: selectedType,
        scheduledDate: selectedDate,
        scheduledTime: selectedTime,
        duration: typeObj?.duration || 45,
        notes: bookingNotes,
      });
      await refreshUser();
      setShowBooking(false);
      toast('Session booked! +75 XP earned', 'success');
      await loadData();
      setActiveTab('sessions');
    } catch (err) {
      toast(err.message || 'Booking failed.', 'error');
    } finally {
      setBooking(false);
    }
  };

  const handleSessionAction = async (sessionId, status, rating) => {
    try {
      await mentorService.updateSession(sessionId, { status, ...(rating ? { rating } : {}) });
      toast(status === 'cancelled' ? 'Session cancelled.' : 'Session updated!', 'success');
      await loadData();
    } catch (err) {
      toast(err.message || 'Could not update session.', 'error');
    }
  };

  const handleApplyMentor = async (e) => {
    e.preventDefault();
    try {
      await mentorService.applyAsMentor({
        title: applyTitle,
        company: applyCompany,
        expertise: applyExpertise,
        about: applyAbout,
      });
      await refreshUser();
      setShowApplyModal(false);
      toast('Welcome to the Mentor directory! +100 XP earned', 'success');
      await loadData();
    } catch (err) {
      toast(err.message || 'Could not submit mentor profile.', 'error');
    }
  };

  const filteredMentors = mentors.filter(m => {
    const q = search.trim().toLowerCase();
    return !q
      || m.name.toLowerCase().includes(q)
      || m.company.toLowerCase().includes(q)
      || m.title.toLowerCase().includes(q)
      || (m.expertise || []).some(e => e.toLowerCase().includes(q));
  });

  return (
    <div className="dashboard-layout">
      <div className="hide-mobile"><Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} /></div>
      <div className="show-mobile"><Sidebar isOpen={sidebarMobileOpen} onToggle={() => setSidebarMobileOpen(o => !o)} isMobile /></div>

      <main className={`dashboard-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`} style={{ paddingBottom: 80 }}>
        <div className="show-mobile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <button onClick={() => setSidebarMobileOpen(true)} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 8, padding: 8, cursor: 'pointer', display: 'flex' }}>
            <Menu size={20} color="var(--text-primary)" />
          </button>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: 'var(--text-primary)' }}>Mentors</span>
          <div style={{ width: 36 }} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
          <div>
            <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.75rem', color: 'var(--text-primary)', marginBottom: 8 }}>Find Your Mentor</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', maxWidth: 600 }}>Get 1-on-1 guidance from engineers, designers, and mentors. Free for students.</p>
          </div>
          <button onClick={() => setShowApplyModal(true)} className="btn btn-outline">
            <HeartHandshake size={16} /> Become a Mentor
          </button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 24, borderBottom: '1px solid var(--border-color)', paddingBottom: 14 }}>
          <button
            onClick={() => setActiveTab('browse')}
            style={{
              padding: '8px 20px', borderRadius: 'var(--radius-full)', border: 'none', cursor: 'pointer',
              background: activeTab === 'browse' ? 'var(--primary)' : 'transparent',
              color: activeTab === 'browse' ? '#fff' : 'var(--text-secondary)', fontWeight: 700, fontSize: '0.88rem'
            }}
          >
            Browse Mentors ({mentors.length})
          </button>
          <button
            onClick={() => setActiveTab('sessions')}
            style={{
              padding: '8px 20px', borderRadius: 'var(--radius-full)', border: 'none', cursor: 'pointer',
              background: activeTab === 'sessions' ? 'var(--primary)' : 'transparent',
              color: activeTab === 'sessions' ? '#fff' : 'var(--text-secondary)', fontWeight: 700, fontSize: '0.88rem'
            }}
          >
            My Sessions ({mySessions.length})
          </button>
        </div>

        {activeTab === 'browse' ? (
          <>
            <div style={{ display: 'flex', gap: 16, marginBottom: 28, flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flex: 1, minWidth: 280 }}>
                <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  className="input"
                  placeholder="Search by name, role, company, or expertise..."
                  style={{ paddingLeft: 44 }}
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
            </div>

            {loading ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 24 }}>
                {[1, 2, 3].map(i => <Skeleton key={i} height={320} borderRadius={20} />)}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 24 }}>
                {filteredMentors.map((mentor, i) => (
                  <motion.div key={mentor.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                    <MentorCard mentor={mentor} onBook={handleBook} />
                  </motion.div>
                ))}
              </div>
            )}
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 760 }}>
            {mySessions.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: 48 }}>
                <Brain size={40} color="var(--text-muted)" style={{ margin: '0 auto 12px' }} />
                <h3 style={{ marginBottom: 8 }}>No booked sessions yet</h3>
                <button onClick={() => setActiveTab('browse')} className="btn btn-primary btn-sm">Browse Mentors</button>
              </div>
            ) : mySessions.map(s => (
              <div key={s.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, padding: 20 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                    <h4 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.05rem' }}>{s.mentor.name}</h4>
                    <span style={{
                      fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: 6,
                      background: s.status === 'confirmed' ? 'rgba(0,217,166,0.12)' : s.status === 'completed' ? 'rgba(108,99,255,0.12)' : 'rgba(255,107,107,0.12)',
                      color: s.status === 'confirmed' ? 'var(--secondary)' : s.status === 'completed' ? 'var(--primary-light)' : 'var(--accent)',
                      textTransform: 'uppercase'
                    }}>
                      {s.status}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
                    {s.sessionType} · {s.duration} min · {s.mentor.company}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    <Calendar size={12} style={{ display: 'inline', marginRight: 4 }} /> {s.scheduledDate} at {s.scheduledTime}
                  </div>
                  {s.notes && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 6, fontStyle: 'italic' }}>"{s.notes}"</div>}
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  {s.status === 'confirmed' && (
                    <>
                      <button onClick={() => handleSessionAction(s.id, 'completed', 5)} className="btn btn-secondary btn-sm">
                        Mark Completed ★5
                      </button>
                      <button onClick={() => handleSessionAction(s.id, 'cancelled')} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent)' }}>
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Booking Modal */}
        <AnimatePresence>
          {showBooking && selectedMentor && (
            <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setShowBooking(false); }}>
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="modal-content"
                style={{ padding: 0, overflow: 'hidden' }}
              >
                <div style={{ padding: '24px 32px', background: 'linear-gradient(135deg, var(--bg-secondary), var(--bg-tertiary))', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.25rem', color: 'var(--text-primary)', marginBottom: 4 }}>Book Session</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>with {selectedMentor.name} ({selectedMentor.company})</p>
                  </div>
                  <button onClick={() => setShowBooking(false)} style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', padding: 8, borderRadius: 8, cursor: 'pointer' }}>
                    <X size={16} color="var(--text-muted)" />
                  </button>
                </div>

                <div style={{ display: 'flex', gap: 4, padding: '0 32px', marginTop: 16 }}>
                  {[1, 2, 3].map(step => (
                    <div key={step} style={{ height: 4, flex: 1, background: bookingStep >= step ? 'var(--primary)' : 'var(--bg-tertiary)', borderRadius: 2 }} />
                  ))}
                </div>

                <div style={{ padding: '24px 32px', minHeight: 340 }}>
                  {bookingStep === 1 && (
                    <div>
                      <h4 style={{ fontWeight: 700, marginBottom: 16, color: 'var(--text-primary)' }}>Select Session Type</h4>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        {SESSION_TYPES.map(type => {
                          const Icon = type.icon;
                          return (
                            <div
                              key={type.id}
                              onClick={() => setSelectedType(type.id)}
                              style={{
                                padding: 16, borderRadius: 'var(--radius-md)', border: '1px solid',
                                background: selectedType === type.id ? 'rgba(108,99,255,0.1)' : 'var(--bg-secondary)',
                                borderColor: selectedType === type.id ? 'var(--primary)' : 'var(--border-color)',
                                cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 8
                              }}
                            >
                              <Icon size={24} color="var(--primary)" />
                              <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{type.title}</span>
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}><Clock size={10} style={{ display: 'inline', marginRight: 2 }} /> {type.duration} min</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {bookingStep === 2 && (
                    <div>
                      <h4 style={{ fontWeight: 700, marginBottom: 16, color: 'var(--text-primary)' }}>Select Date & Time</h4>
                      <div style={{ marginBottom: 20 }}>
                        <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Date</label>
                        <input type="date" className="input" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} />
                      </div>
                      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>Available Time Slots</label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                        {['10:00 AM', '11:30 AM', '2:00 PM', '4:30 PM', '6:00 PM', '7:00 PM'].map(time => (
                          <div
                            key={time}
                            onClick={() => setSelectedTime(time)}
                            style={{
                              padding: '12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)',
                              background: selectedTime === time ? 'var(--primary)' : 'var(--bg-secondary)',
                              color: selectedTime === time ? '#fff' : 'var(--text-primary)',
                              cursor: 'pointer', textAlign: 'center', fontWeight: 600, fontSize: '0.85rem'
                            }}
                          >
                            {time}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {bookingStep === 3 && (
                    <div>
                      <h4 style={{ fontWeight: 700, marginBottom: 12, color: 'var(--text-primary)' }}>Add Context for {selectedMentor.name.split(' ')[0]}</h4>
                      <textarea
                        className="input"
                        placeholder="Share what you'd like to discuss or review..."
                        rows={4}
                        style={{ resize: 'none', marginBottom: 18 }}
                        value={bookingNotes}
                        onChange={e => setBookingNotes(e.target.value)}
                      />

                      <div style={{ padding: 16, background: 'rgba(0,217,166,0.1)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(0,217,166,0.2)', display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                        <Check size={18} color="var(--secondary)" style={{ flexShrink: 0, marginTop: 2 }} />
                        <div>
                          <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.9rem', marginBottom: 4 }}>Ready to confirm</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            {selectedType} on {selectedDate} at {selectedTime}.
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div style={{ padding: '24px 32px', background: 'var(--bg-tertiary)', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between' }}>
                  {bookingStep > 1 ? (
                    <button onClick={() => setBookingStep(s => s - 1)} className="btn btn-ghost">Back</button>
                  ) : <div />}

                  {bookingStep < 3 ? (
                    <button
                      onClick={() => setBookingStep(s => s + 1)}
                      className="btn btn-primary"
                      disabled={bookingStep === 1 ? !selectedType : (!selectedTime || !selectedDate)}
                    >
                      Next Step <ArrowRight size={16} />
                    </button>
                  ) : (
                    <button onClick={handleConfirm} disabled={booking} className="btn btn-primary" style={{ background: 'linear-gradient(135deg, var(--secondary), var(--secondary-dark))' }}>
                      {booking ? 'Booking...' : 'Confirm Booking'}
                    </button>
                  )}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Become a Mentor Modal */}
        <Modal isOpen={showApplyModal} onClose={() => setShowApplyModal(false)} title="Join as a Community Mentor">
          <form onSubmit={handleApplyMentor} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Role / Title *</label>
              <input className="input" placeholder="e.g. Senior Backend Engineer" value={applyTitle} onChange={e => setApplyTitle(e.target.value)} required />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Company / Organization *</label>
              <input className="input" placeholder="e.g. Stripe / Open Source" value={applyCompany} onChange={e => setApplyCompany(e.target.value)} required />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Expertise (comma-separated)</label>
              <input className="input" placeholder="System Design, React, Career Advice" value={applyExpertise} onChange={e => setApplyExpertise(e.target.value)} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>About You</label>
              <textarea className="input" rows={3} placeholder="How can you help students?" value={applyAbout} onChange={e => setApplyAbout(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" onClick={() => setShowApplyModal(false)} className="btn btn-ghost">Cancel</button>
              <button type="submit" className="btn btn-primary">Publish Mentor Profile</button>
            </div>
          </form>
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
