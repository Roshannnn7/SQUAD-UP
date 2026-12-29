import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import Sidebar from '../components/layout/Sidebar';
import { ChevronLeft, ChevronRight, Plus, X, Clock, Menu, Trash2 } from 'lucide-react';
import { communityService } from '../services/communityService';
import { useToast } from '../components/ui/Toast';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const EVENT_COLORS = {
  mentor: { bg: 'rgba(108,99,255,0.15)', border: 'var(--primary)', text: 'var(--primary-light)', dot: 'var(--primary)', label: 'Mentor Session' },
  squad: { bg: 'rgba(0,217,166,0.12)', border: 'var(--secondary)', text: 'var(--secondary)', dot: 'var(--secondary)', label: 'Squad Meeting' },
  deadline: { bg: 'rgba(255,107,107,0.12)', border: 'var(--accent)', text: 'var(--accent)', dot: 'var(--accent)', label: 'Deadline' },
  hackathon: { bg: 'rgba(255,217,61,0.12)', border: 'var(--accent-alt)', text: 'var(--accent-alt)', dot: 'var(--accent-alt)', label: 'Hackathon' },
  study: { bg: 'rgba(96,165,250,0.12)', border: '#60A5FA', text: '#60A5FA', dot: '#60A5FA', label: 'Study Block' },
};

export default function Schedule() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(null);
  const [events, setEvents] = useState([]);

  const [showAddEvent, setShowAddEvent] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [newTime, setNewTime] = useState('18:00');
  const [newType, setNewType] = useState('study');

  const toast = useToast();

  const loadEvents = useCallback(async () => {
    try {
      const list = await communityService.getSchedule();
      setEvents(list);
    } catch (err) {
      toast(err.message || 'Could not load schedule.', 'error');
    }
  }, [toast]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

  const getDateKey = (day) => `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  const eventsByDate = events.reduce((acc, ev) => {
    if (!acc[ev.eventDate]) acc[ev.eventDate] = [];
    acc[ev.eventDate].push(ev);
    return acc;
  }, {});

  const selectedEvents = selectedDate ? (eventsByDate[getDateKey(selectedDate)] || []) : [];

  const upcomingEvents = [...events]
    .sort((a, b) => (a.eventDate || '').localeCompare(b.eventDate || ''))
    .slice(0, 6);

  const handleAddEvent = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDate) return;
    try {
      await communityService.addScheduleEvent({
        title: newTitle.trim(),
        eventDate: newDate,
        eventTime: newTime || '6:00 PM',
        type: newType,
      });
      setShowAddEvent(false);
      setNewTitle('');
      toast('Event added to your schedule!', 'success');
      await loadEvents();
    } catch (err) {
      toast(err.message || 'Could not add event.', 'error');
    }
  };

  const handleDeleteEvent = async (id) => {
    try {
      await communityService.deleteScheduleEvent(id);
      toast('Event removed.', 'info');
      await loadEvents();
    } catch (err) {
      toast(err.message || 'Could not remove event.', 'error');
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
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: 'var(--text-primary)' }}>Schedule</span>
          <div style={{ width: 36 }} />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.75rem', color: 'var(--text-primary)' }}>Schedule</h1>
          <button
            onClick={() => {
              if (selectedDate) setNewDate(getDateKey(selectedDate));
              setShowAddEvent(true);
            }}
            className="btn btn-primary btn-sm"
          >
            <Plus size={16} /> Add Event
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 24 }}>
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
              <button onClick={prevMonth} style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ChevronLeft size={16} color="var(--text-muted)" />
              </button>
              <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.25rem', color: 'var(--text-primary)' }}>
                {MONTHS[month]} {year}
              </h2>
              <button onClick={nextMonth} style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ChevronRight size={16} color="var(--text-muted)" />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 8 }}>
              {DAYS.map(d => <div key={d} style={{ textAlign: 'center', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', padding: '4px 0' }}>{d}</div>)}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
              {Array.from({ length: firstDay }).map((_, i) => <div key={`empty-${i}`} />)}

              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
                const dateKey = getDateKey(day);
                const dayEvents = eventsByDate[dateKey] || [];
                const isToday = today.getFullYear() === year && today.getMonth() === month && today.getDate() === day;
                const isSelected = selectedDate === day;

                return (
                  <motion.div
                    key={day}
                    whileHover={{ scale: 1.05 }}
                    onClick={() => setSelectedDate(day === selectedDate ? null : day)}
                    style={{
                      aspectRatio: '1',
                      borderRadius: 10,
                      padding: '6px',
                      cursor: 'pointer',
                      background: isSelected ? 'rgba(108,99,255,0.15)' : isToday ? 'rgba(108,99,255,0.08)' : 'transparent',
                      border: isSelected ? '2px solid var(--primary)' : isToday ? '2px solid rgba(108,99,255,0.3)' : '2px solid transparent',
                    }}
                  >
                    <div style={{
                      fontWeight: isToday || isSelected ? 700 : 500,
                      fontSize: '0.85rem',
                      color: isSelected ? 'var(--primary-light)' : isToday ? 'var(--primary)' : 'var(--text-primary)',
                      textAlign: 'center',
                    }}>{day}</div>
                    {dayEvents.length > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'center', gap: 2, marginTop: 2 }}>
                        {dayEvents.slice(0, 3).map((e, i) => (
                          <div key={i} style={{ width: 5, height: 5, borderRadius: '50%', background: (EVENT_COLORS[e.type] || EVENT_COLORS.study).dot }} />
                        ))}
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>

            {selectedDate && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                style={{ marginTop: 20, paddingTop: 20, borderTop: '1px solid var(--border-color)' }}
              >
                <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: 12 }}>
                  {MONTHS[month]} {selectedDate} — {selectedEvents.length > 0 ? selectedEvents.length + ' event(s)' : 'No events'}
                </h3>
                {selectedEvents.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {selectedEvents.map(e => {
                      const c = EVENT_COLORS[e.type] || EVENT_COLORS.study;
                      return (
                        <div key={e.id} style={{ background: c.bg, border: `1px solid ${c.border}30`, borderRadius: 'var(--radius-md)', padding: '10px 14px', borderLeft: `3px solid ${c.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.875rem', marginBottom: 2 }}>{e.title}</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', color: c.text }}>
                              <Clock size={11} /> {e.eventTime}
                            </div>
                          </div>
                          <button onClick={() => handleDeleteEvent(e.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                    No events on this day.{' '}
                    <button onClick={() => { setNewDate(getDateKey(selectedDate)); setShowAddEvent(true); }} style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }}>
                      Add one?
                    </button>
                  </p>
                )}
              </motion.div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', padding: 20 }}>
              <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 16 }}>Upcoming Events</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {upcomingEvents.length === 0 && (
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No upcoming events scheduled.</p>
                )}
                {upcomingEvents.map(e => {
                  const c = EVENT_COLORS[e.type] || EVENT_COLORS.study;
                  return (
                    <div key={e.id} style={{ background: c.bg, borderRadius: 'var(--radius-md)', padding: '10px 12px', borderLeft: `3px solid ${c.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.82rem', color: 'var(--text-primary)', marginBottom: 2 }}>{e.title}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{e.eventDate} · {e.eventTime}</div>
                      </div>
                      <button onClick={() => handleDeleteEvent(e.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', padding: 20 }}>
              <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 14 }}>Event Types</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {Object.values(EVENT_COLORS).map((c, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 10, height: 10, borderRadius: '50%', background: c.dot }} />
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{c.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {showAddEvent && (
          <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setShowAddEvent(false); }}>
            <motion.div className="modal-content" initial={{ scale: 0.9 }} animate={{ scale: 1 }} style={{ maxWidth: 480 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
                <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: 'var(--text-primary)' }}>Add Schedule Event</h3>
                <button onClick={() => setShowAddEvent(false)} style={{ background: 'var(--bg-tertiary)', border: 'none', borderRadius: 8, padding: 6, cursor: 'pointer' }}>
                  <X size={16} color="var(--text-muted)" />
                </button>
              </div>
              <form onSubmit={handleAddEvent} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Event Title *</label>
                  <input className="input" placeholder="e.g. ByteBuilders Sprint Sync" value={newTitle} onChange={e => setNewTitle(e.target.value)} required />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Date *</label>
                    <input type="date" className="input" value={newDate} onChange={e => setNewDate(e.target.value)} required />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Time</label>
                    <input type="time" className="input" value={newTime} onChange={e => setNewTime(e.target.value)} />
                  </div>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Type</label>
                  <select className="input" value={newType} onChange={e => setNewType(e.target.value)}>
                    {Object.entries(EVENT_COLORS).map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}
                  </select>
                </div>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setShowAddEvent(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Add Event</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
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
