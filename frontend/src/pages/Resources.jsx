import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import Sidebar from '../components/layout/Sidebar';
import Modal from '../components/ui/Modal';
import { Skeleton } from '../components/ui/index';
import { Search, Bookmark, ThumbsUp, ExternalLink, Play, BookOpen, GraduationCap, Menu, Lightbulb, Plus } from 'lucide-react';
import { communityService } from '../services/communityService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';

const TYPE_ICONS = {
  video: { icon: Play, color: '#FF6B6B', bg: 'rgba(255,107,107,0.12)' },
  article: { icon: BookOpen, color: '#6C63FF', bg: 'rgba(108,99,255,0.12)' },
  course: { icon: GraduationCap, color: '#00D9A6', bg: 'rgba(0,217,166,0.12)' },
  book: { icon: BookOpen, color: '#FFD93D', bg: 'rgba(255,217,61,0.12)' },
};

const CATEGORIES = ['All', 'DSA', 'Web Dev', 'System Design', 'AI/ML', 'Interview Prep', 'DevOps', 'Database', 'Mobile Dev'];

export default function Resources() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState('All');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showSubmit, setShowSubmit] = useState(false);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState('article');
  const [category, setCategory] = useState('Web Dev');
  const [tags, setTags] = useState('');

  const { refreshUser } = useAuth();
  const toast = useToast();

  const loadResources = useCallback(async () => {
    try {
      const list = await communityService.getResources({
        category: activeCategory,
        search: searchQuery,
        bookmarked: onlyBookmarked ? 'true' : 'false',
      });
      setResources(list);
    } catch (err) {
      toast(err.message || 'Could not load resources.', 'error');
    } finally {
      setLoading(false);
    }
  }, [activeCategory, searchQuery, onlyBookmarked, toast]);

  useEffect(() => {
    const timer = setTimeout(loadResources, 150);
    return () => clearTimeout(timer);
  }, [loadResources]);

  const handleToggleBookmark = async (id) => {
    try {
      const res = await communityService.bookmarkResource(id);
      setResources(prev => prev.map(r => r.id === id ? { ...r, isBookmarked: res.isBookmarked } : r));
    } catch (err) {
      toast(err.message || 'Could not update bookmark.', 'error');
    }
  };

  const handleUpvote = async (id) => {
    try {
      const res = await communityService.upvoteResource(id);
      setResources(prev => prev.map(r => r.id === id ? { ...r, upvotes: res.upvotes, hasUpvoted: res.hasUpvoted } : r));
    } catch (err) {
      toast(err.message || 'Could not upvote.', 'error');
    }
  };

  const handleSubmitResource = async (e) => {
    e.preventDefault();
    try {
      await communityService.submitResource({
        title,
        url,
        description,
        type,
        category,
        tags,
      });
      await refreshUser();
      setShowSubmit(false);
      setTitle('');
      setUrl('');
      setDescription('');
      setTags('');
      toast('Resource published! +20 XP earned', 'success');
      await loadResources();
    } catch (err) {
      toast(err.message || 'Could not submit resource.', 'error');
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
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: 'var(--text-primary)' }}>Resources</span>
          <div style={{ width: 36 }} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
          <div>
            <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.75rem', color: 'var(--text-primary)', marginBottom: 6 }}>Resource Library</h1>
            <p style={{ color: 'var(--text-muted)' }}>Community-curated learning resources, handpicked by builders for builders.</p>
          </div>
          <button onClick={() => setShowSubmit(true)} className="btn btn-primary">
            <Plus size={16} /> Submit Resource
          </button>
        </div>

        <div style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: 240 }}>
              <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)' }} />
              <input className="input" placeholder="Search resources by name, topic, or tag..." style={{ paddingLeft: 44 }} value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
            </div>
            <button
              onClick={() => setOnlyBookmarked(b => !b)}
              className={`btn ${onlyBookmarked ? 'btn-primary' : 'btn-outline'}`}
            >
              <Bookmark size={15} /> {onlyBookmarked ? 'Showing Bookmarked' : 'Bookmarked'}
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }} className="no-scrollbar">
            {CATEGORIES.map(cat => (
              <button key={cat} onClick={() => setActiveCategory(cat)} style={{
                padding: '6px 14px', borderRadius: 'var(--radius-full)', whiteSpace: 'nowrap',
                background: activeCategory === cat ? 'var(--primary)' : 'var(--bg-secondary)',
                border: `1px solid ${activeCategory === cat ? 'var(--primary)' : 'var(--border-color)'}`,
                color: activeCategory === cat ? '#fff' : 'var(--text-secondary)',
                fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer',
              }}>{cat}</button>
            ))}
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 20 }}>
            {[1, 2, 3].map(i => <Skeleton key={i} height={220} borderRadius={20} />)}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 20 }}>
            {resources.map((resource, i) => {
              const typeInfo = TYPE_ICONS[resource.type] || TYPE_ICONS.article;
              const TypeIcon = typeInfo.icon;

              return (
                <motion.div
                  key={resource.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i * 0.04, 0.25) }}
                  whileHover={{ y: -4 }}
                  style={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-xl)',
                    padding: 20,
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
                    <div style={{ width: 44, height: 44, borderRadius: 12, background: typeInfo.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <TypeIcon size={20} color={typeInfo.color} />
                    </div>
                    <button
                      onClick={() => handleToggleBookmark(resource.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: resource.isBookmarked ? 'var(--primary)' : 'var(--text-muted)' }}
                    >
                      <Bookmark size={18} fill={resource.isBookmarked ? 'var(--primary)' : 'none'} />
                    </button>
                  </div>

                  <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '0.98rem', color: 'var(--text-primary)', marginBottom: 6, lineHeight: 1.35 }}>
                    {resource.title}
                  </h3>
                  {resource.description && (
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 12, flex: 1 }}>{resource.description}</p>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 14 }}>
                    {(resource.tags || []).map(tag => (
                      <span key={tag} className="skill-tag" style={{ fontSize: '0.68rem', padding: '2px 7px' }}>{tag}</span>
                    ))}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                      <button
                        onClick={() => handleUpvote(resource.id)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.8rem', fontWeight: 600,
                          background: 'none', border: 'none', cursor: 'pointer',
                          color: resource.hasUpvoted ? 'var(--primary-light)' : 'var(--text-muted)',
                        }}
                      >
                        <ThumbsUp size={13} /> {resource.upvotes.toLocaleString()}
                      </button>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>by {resource.submittedBy}</span>
                    </div>
                    <a
                      href={resource.url}
                      target="_blank"
                      rel="noreferrer"
                      style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--primary)', textDecoration: 'none', fontSize: '0.8rem', fontWeight: 600 }}
                    >
                      Open <ExternalLink size={12} />
                    </a>
                  </div>
                </motion.div>
              );
            })}

            {resources.length === 0 && (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 48, color: 'var(--text-muted)' }}>
                No matching resources found. Share one with the community!
              </div>
            )}
          </div>
        )}

        <div style={{ marginTop: 36, background: 'linear-gradient(135deg, rgba(108,99,255,0.08), rgba(0,217,166,0.05))', border: '1px solid var(--glass-border)', borderRadius: 'var(--radius-xl)', padding: '28px 32px', textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', color: 'var(--accent)', marginBottom: 12 }}>
            <Lightbulb size={32} strokeWidth={1.5} />
          </div>
          <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>Know a great resource?</h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: 16, fontSize: '0.9rem' }}>Share it with the community and earn 20 XP immediately!</p>
          <button onClick={() => setShowSubmit(true)} className="btn btn-primary">+ Submit Resource</button>
        </div>

        <Modal isOpen={showSubmit} onClose={() => setShowSubmit(false)} title="Submit Learning Resource">
          <form onSubmit={handleSubmitResource} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <input className="input" placeholder="Resource Title *" value={title} onChange={e => setTitle(e.target.value)} required />
            <input type="url" className="input" placeholder="URL (https://...) *" value={url} onChange={e => setUrl(e.target.value)} required />
            <textarea className="input" rows={3} placeholder="Short summary of why this helps..." value={description} onChange={e => setDescription(e.target.value)} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <select className="input" value={type} onChange={e => setType(e.target.value)}>
                <option value="article">Article</option>
                <option value="video">Video</option>
                <option value="course">Course</option>
                <option value="book">Book</option>
              </select>
              <select className="input" value={category} onChange={e => setCategory(e.target.value)}>
                {CATEGORIES.filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <input className="input" placeholder="Tags (comma-separated, e.g. React, Hooks)" value={tags} onChange={e => setTags(e.target.value)} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" onClick={() => setShowSubmit(false)} className="btn btn-ghost">Cancel</button>
              <button type="submit" className="btn btn-primary">Publish (+20 XP)</button>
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
