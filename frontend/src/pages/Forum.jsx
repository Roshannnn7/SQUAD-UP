import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import { Skeleton } from '../components/ui/index';
import {
  Search, MessageSquare, ThumbsUp, Eye, Flame, Pin, Plus,
  Clock, Menu, Code, FolderOpen, Briefcase, Users, BookOpen,
  Trophy, Globe, PenTool, CheckCircle, Trash2, Send, Flag
} from 'lucide-react';
import ReportModal from '../components/ui/ReportModal';
import { forumService } from '../services/forumService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';

const CATEGORIES = [
  { label: 'General Discussion', icon: MessageSquare, color: 'var(--primary-light)' },
  { label: 'Tech Help', icon: Code, color: 'var(--secondary)' },
  { label: 'Project Showcase', icon: FolderOpen, color: 'var(--accent)' },
  { label: 'Career & Interviews', icon: Briefcase, color: 'var(--accent-alt)' },
  { label: 'Squad Recruitment', icon: Users, color: 'var(--success)' },
  { label: 'Resources', icon: BookOpen, color: 'var(--info)' },
  { label: 'Hackathons', icon: Trophy, color: 'var(--warning)' },
  { label: 'Off-Topic', icon: Globe, color: 'var(--error)' },
];

function ThreadCard({ thread, onOpen, onUpvote }) {
  return (
    <motion.div
      whileHover={{ scale: 1.005 }}
      onClick={() => onOpen(thread.id)}
      style={{
        background: 'var(--bg-secondary)',
        border: `1px solid ${thread.isPinned ? 'rgba(108,99,255,0.25)' : 'var(--border-color)'}`,
        borderRadius: 'var(--radius-xl)',
        padding: '20px 24px',
        cursor: 'pointer',
        transition: 'all 0.2s',
      }}
    >
      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
        <Avatar user={thread.author} size={40} />

        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            {thread.isPinned && (
              <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: '0.72rem', color: 'var(--primary)', fontWeight: 700 }}>
                <Pin size={11} /> Pinned
              </span>
            )}
            {thread.isHot && (
              <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: '0.72rem', color: 'var(--accent)', fontWeight: 700 }}>
                <Flame size={11} /> Hot
              </span>
            )}
            <span style={{ fontSize: '0.72rem', background: 'rgba(108,99,255,0.1)', color: 'var(--primary-light)', padding: '2px 8px', borderRadius: 'var(--radius-full)', fontWeight: 600 }}>
              {thread.category}
            </span>
          </div>

          <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 6, lineHeight: 1.3 }}>
            {thread.title}
          </h3>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: 12 }}>{thread.preview}</p>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>
              by <span style={{ color: 'var(--text-secondary)' }}>{thread.author.name}</span> · {thread.author.university}
            </span>
            <div style={{ display: 'flex', gap: 14, marginLeft: 'auto', alignItems: 'center' }}>
              <button
                onClick={(e) => { e.stopPropagation(); onUpvote(thread.id); }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem',
                  background: thread.hasUpvoted ? 'rgba(108,99,255,0.15)' : 'transparent',
                  border: '1px solid transparent',
                  borderColor: thread.hasUpvoted ? 'rgba(108,99,255,0.3)' : 'transparent',
                  borderRadius: 6, padding: '2px 7px', cursor: 'pointer',
                  color: thread.hasUpvoted ? 'var(--primary-light)' : 'var(--text-muted)', fontWeight: 600
                }}
              >
                <ThumbsUp size={13} /> {thread.upvotes}
              </button>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                <MessageSquare size={13} /> {thread.replies}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                <Eye size={13} /> {thread.views.toLocaleString()}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                <Clock size={13} /> {thread.lastActivity}
              </span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default function Forum() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [searchParams] = useSearchParams();
  const [activeCategory, setActiveCategory] = useState('All');
  const [sortBy, setSortBy] = useState('latest');
  const [searchQuery, setSearchQuery] = useState('');

  const [threads, setThreads] = useState([]);
  const [categoryCounts, setCategoryCounts] = useState({});
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [showNewThread, setShowNewThread] = useState(false);
  const [newCategory, setNewCategory] = useState(CATEGORIES[0].label);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newTags, setNewTags] = useState('');
  const [posting, setPosting] = useState(false);

  const [activeThread, setActiveThread] = useState(null);
  const [replyBody, setReplyBody] = useState('');
  const [replying, setReplying] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);

  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const loadThreads = useCallback(async () => {
    try {
      const res = await forumService.getAll({ category: activeCategory, sort: sortBy, search: searchQuery });
      setThreads(res.data || []);
      setCategoryCounts(res.categoryCounts || {});
      setTotalCount(res.totalCount || 0);
    } catch (err) {
      toast(err.message || 'Could not load forum.', 'error');
    } finally {
      setLoading(false);
    }
  }, [activeCategory, sortBy, searchQuery, toast]);

  useEffect(() => {
    const timer = setTimeout(loadThreads, 150);
    return () => clearTimeout(timer);
  }, [loadThreads]);

  const openThreadDetail = useCallback(async (threadId) => {
    try {
      const detail = await forumService.getById(threadId);
      setActiveThread(detail);
    } catch (err) {
      toast(err.message || 'Could not load thread.', 'error');
    }
  }, [toast]);

  useEffect(() => {
    const qThread = searchParams.get('thread');
    if (qThread) openThreadDetail(qThread);
  }, [searchParams, openThreadDetail]);

  const handleCreateThread = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) {
      toast('Please fill in both title and content.', 'warning');
      return;
    }
    setPosting(true);
    try {
      const res = await forumService.create({
        title: newTitle.trim(),
        body: newContent.trim(),
        category: newCategory,
        tags: newTags.split(',').map(t => t.trim()).filter(Boolean),
      });
      await refreshUser();
      setShowNewThread(false);
      setNewTitle('');
      setNewContent('');
      setNewTags('');
      toast('Thread published! +25 XP earned', 'success');
      await loadThreads();
      if (res.data?.id) openThreadDetail(res.data.id);
    } catch (err) {
      toast(err.message || 'Could not publish thread.', 'error');
    } finally {
      setPosting(false);
    }
  };

  const handleUpvoteThread = async (threadId) => {
    try {
      const res = await forumService.upvoteThread(threadId);
      setThreads(prev => prev.map(t => t.id === threadId ? { ...t, upvotes: res.upvotes, hasUpvoted: res.hasUpvoted } : t));
      if (activeThread?.id === threadId) {
        setActiveThread(prev => ({ ...prev, upvotes: res.upvotes, hasUpvoted: res.hasUpvoted }));
      }
    } catch (err) {
      toast(err.message || 'Could not upvote.', 'error');
    }
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!replyBody.trim() || !activeThread) return;
    setReplying(true);
    try {
      const res = await forumService.reply(activeThread.id, replyBody.trim());
      setActiveThread(res.data);
      setReplyBody('');
      await refreshUser();
      await loadThreads();
      toast('Reply posted! +10 XP earned', 'success');
    } catch (err) {
      toast(err.message || 'Could not post reply.', 'error');
    } finally {
      setReplying(false);
    }
  };

  const handleUpvoteReply = async (replyId) => {
    if (!activeThread) return;
    try {
      const res = await forumService.upvoteReply(activeThread.id, replyId);
      setActiveThread(prev => ({
        ...prev,
        replyList: (prev.replyList || []).map(r => r.id === replyId ? { ...r, upvotes: res.upvotes, hasUpvoted: res.hasUpvoted } : r),
      }));
    } catch (err) {
      toast(err.message || 'Could not upvote reply.', 'error');
    }
  };

  const handleAcceptReply = async (replyId) => {
    if (!activeThread) return;
    try {
      await forumService.acceptReply(activeThread.id, replyId);
      setActiveThread(prev => ({
        ...prev,
        replyList: (prev.replyList || []).map(r => ({ ...r, isAccepted: r.id === replyId })),
      }));
      toast('Marked as accepted solution!', 'success');
    } catch (err) {
      toast(err.message || 'Could not accept reply.', 'error');
    }
  };

  const handleDeleteThread = async (threadId) => {
    try {
      await forumService.deleteThread(threadId);
      setActiveThread(null);
      toast('Thread deleted.', 'info');
      await loadThreads();
    } catch (err) {
      toast(err.message || 'Could not delete thread.', 'error');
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
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: 'var(--text-primary)' }}>Forum</span>
          <div style={{ width: 36 }} />
        </div>

        <div style={{ marginBottom: 28 }}>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.75rem', color: 'var(--text-primary)', marginBottom: 6 }}>
            Community Forum
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>Ask questions, share knowledge, and collaborate with fellow builders.</p>
        </div>

        <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>
          {/* Category Sidebar */}
          <div style={{ width: 225, flexShrink: 0 }} className="hide-mobile">
            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', padding: '16px', marginBottom: 16 }}>
              <button
                onClick={() => setShowNewThread(true)}
                className="btn btn-primary"
                style={{ width: '100%', marginBottom: 16, borderRadius: 'var(--radius-md)' }}
              >
                <Plus size={16} /> New Thread
              </button>
              <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Categories</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div
                  onClick={() => setActiveCategory('All')}
                  style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '8px 10px', borderRadius: 8, cursor: 'pointer',
                    background: activeCategory === 'All' ? 'rgba(108,99,255,0.12)' : 'transparent',
                    color: activeCategory === 'All' ? 'var(--primary-light)' : 'var(--text-secondary)',
                    fontWeight: activeCategory === 'All' ? 600 : 400, fontSize: '0.875rem',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Globe size={14} color="var(--primary-light)" />
                    All Topics
                  </span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{totalCount}</span>
                </div>
                {CATEGORIES.map(cat => {
                  const Icon = cat.icon;
                  return (
                    <div
                      key={cat.label}
                      onClick={() => setActiveCategory(cat.label)}
                      style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        padding: '8px 10px', borderRadius: 8, cursor: 'pointer',
                        background: activeCategory === cat.label ? 'rgba(108,99,255,0.12)' : 'transparent',
                        color: activeCategory === cat.label ? 'var(--primary-light)' : 'var(--text-secondary)',
                        fontWeight: activeCategory === cat.label ? 600 : 400, fontSize: '0.875rem',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        <Icon size={14} color={cat.color} />
                        {cat.label}
                      </span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', flexShrink: 0 }}>{categoryCounts[cat.label] || 0}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Main content */}
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
                <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                <input
                  type="text"
                  className="input"
                  placeholder="Search threads or tags..."
                  style={{ paddingLeft: 40 }}
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
              </div>
              <select className="input" style={{ width: 160 }} value={sortBy} onChange={e => setSortBy(e.target.value)}>
                <option value="latest">Latest Activity</option>
                <option value="hot">Top Upvoted</option>
                <option value="discussed">Most Discussed</option>
              </select>
              <button className="btn btn-primary show-mobile" style={{ borderRadius: 'var(--radius-md)' }} onClick={() => setShowNewThread(true)}>
                <Plus size={15} /> New
              </button>
            </div>

            {loading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {[1, 2, 3].map(i => <Skeleton key={i} height={140} borderRadius={20} />)}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {threads.map((thread, i) => (
                  <motion.div
                    key={thread.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i * 0.04, 0.25) }}
                  >
                    <ThreadCard thread={thread} onOpen={openThreadDetail} onUpvote={handleUpvoteThread} />
                  </motion.div>
                ))}
                {threads.length === 0 && (
                  <div style={{ textAlign: 'center', padding: 60, background: 'var(--bg-secondary)', borderRadius: 'var(--radius-xl)', border: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                    No threads found in this category. Start the conversation!
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* New Thread Modal */}
        <AnimatePresence>
          {showNewThread && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="modal-overlay"
              onClick={e => { if (e.target === e.currentTarget) setShowNewThread(false); }}
            >
              <motion.div
                className="modal-content"
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.9, y: 20 }}
                style={{ maxWidth: 640 }}
              >
                <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.25rem', fontWeight: 700, marginBottom: 20, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <PenTool size={18} color="var(--primary)" /> Create New Thread
                </h3>

                <form onSubmit={handleCreateThread} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div>
                    <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>Category</label>
                    <select className="input" value={newCategory} onChange={e => setNewCategory(e.target.value)} style={{ cursor: 'pointer' }}>
                      {CATEGORIES.map(c => <option key={c.label} value={c.label}>{c.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>Title *</label>
                    <input
                      className="input"
                      placeholder="What's your question or topic?"
                      value={newTitle}
                      onChange={e => setNewTitle(e.target.value)}
                      maxLength={120}
                      required
                    />
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'right', marginTop: 4 }}>{newTitle.length}/120</div>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>Content *</label>
                    <textarea
                      className="input"
                      placeholder="Describe your question, idea, or project in detail..."
                      value={newContent}
                      onChange={e => setNewContent(e.target.value)}
                      rows={6}
                      style={{ resize: 'vertical', fontFamily: 'var(--font-body)' }}
                      required
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>Tags (comma-separated)</label>
                    <input
                      className="input"
                      placeholder="e.g. React, System Design, Hackathon"
                      value={newTags}
                      onChange={e => setNewTags(e.target.value)}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                    <button type="button" className="btn btn-ghost" onClick={() => setShowNewThread(false)}>Cancel</button>
                    <button type="submit" disabled={posting} className="btn btn-primary">
                      {posting ? 'Publishing...' : 'Publish Thread'}
                    </button>
                  </div>
                </form>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Thread Detail Modal */}
        <Modal isOpen={Boolean(activeThread)} onClose={() => setActiveThread(null)} title={activeThread?.category || 'Thread'} maxWidth="740px">
          {activeThread && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxHeight: '72vh', overflowY: 'auto', paddingRight: 4 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.35rem', color: 'var(--text-primary)', marginBottom: 10 }}>
                    {activeThread.title}
                  </h2>
                  {activeThread.author?.id === user?.id ? (
                    <button onClick={() => handleDeleteThread(activeThread.id)} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent)' }}>
                      <Trash2 size={14} />
                    </button>
                  ) : (
                    <button
                      onClick={() => setReportTarget({
                        targetType: 'forum_thread',
                        targetId: activeThread.id,
                        targetLabel: activeThread.title,
                        reportedUserId: activeThread.author?.id || '',
                      })}
                      className="btn btn-ghost btn-sm"
                      style={{ color: 'var(--text-muted)' }}
                      title="Report thread"
                    >
                      <Flag size={14} />
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                  <Avatar user={activeThread.author} size={32} />
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    <strong>{activeThread.author?.name}</strong> · {activeThread.author?.university}
                  </span>
                </div>

                <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7, whiteSpace: 'pre-wrap', marginBottom: 14 }}>
                  {activeThread.body}
                </p>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingTop: 12, borderTop: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {(activeThread.tags || []).map(tag => (
                      <span key={tag} className="skill-tag" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>{tag}</span>
                    ))}
                  </div>
                  <button
                    onClick={() => handleUpvoteThread(activeThread.id)}
                    className={`btn btn-sm ${activeThread.hasUpvoted ? 'btn-primary' : 'btn-outline'}`}
                  >
                    <ThumbsUp size={14} /> Upvote ({activeThread.upvotes})
                  </button>
                </div>
              </div>

              {/* Replies */}
              <div>
                <h4 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, marginBottom: 12 }}>
                  Replies ({activeThread.replyList?.length || 0})
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 16 }}>
                  {(activeThread.replyList || []).map(r => (
                    <div
                      key={r.id}
                      style={{
                        padding: 16,
                        background: r.isAccepted ? 'rgba(0,217,166,0.08)' : 'var(--bg-tertiary)',
                        border: `1px solid ${r.isAccepted ? 'rgba(0,217,166,0.4)' : 'var(--border-color)'}`,
                        borderRadius: 'var(--radius-md)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <Avatar user={r.author} size={26} />
                          <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>{r.author?.name}</span>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>· {r.time}</span>
                        </div>
                        {r.isAccepted && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', color: 'var(--secondary)', fontWeight: 700 }}>
                            <CheckCircle size={13} /> Accepted Answer
                          </span>
                        )}
                      </div>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: 10 }}>{r.body}</p>
                      <div style={{ display: 'flex', gap: 10 }}>
                        <button
                          onClick={() => handleUpvoteReply(r.id)}
                          className="btn btn-ghost btn-sm"
                          style={{ padding: '4px 10px', fontSize: '0.76rem', color: r.hasUpvoted ? 'var(--primary-light)' : 'var(--text-muted)' }}
                        >
                          <ThumbsUp size={12} /> {r.upvotes}
                        </button>
                        {activeThread.author?.id === user?.id && !r.isAccepted && (
                          <button
                            onClick={() => handleAcceptReply(r.id)}
                            className="btn btn-ghost btn-sm"
                            style={{ padding: '4px 10px', fontSize: '0.76rem', color: 'var(--secondary)' }}
                          >
                            <CheckCircle size={12} /> Accept Answer
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleReply} style={{ display: 'flex', gap: 10 }}>
                  <input
                    className="input"
                    placeholder="Write a helpful reply..."
                    value={replyBody}
                    onChange={e => setReplyBody(e.target.value)}
                    required
                  />
                  <button type="submit" disabled={replying} className="btn btn-primary">
                    <Send size={15} /> {replying ? '...' : 'Reply'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </Modal>

        <ReportModal
          isOpen={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          target={reportTarget}
        />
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
