import { useState, useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useSearchParams, Link } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import { Send, Search, Plus, Menu, MessageCircle } from 'lucide-react';
import { messageService } from '../services/messageService';
import { userService } from '../services/userService';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../components/ui/Toast';

export default function Messages() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [convSearch, setConvSearch] = useState('');
  const [typingUser, setTypingUser] = useState(false);

  const [showNewModal, setShowNewModal] = useState(false);
  const [directoryUsers, setDirectoryUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const { user } = useAuth();
  const { socket, onlineUserIds, refreshCounts } = useSocket();
  const toast = useToast();
  const onlineSet = new Set(onlineUserIds);

  const loadConversations = useCallback(async () => {
    try {
      const list = await messageService.getConversations();
      setConversations(list);
      const targetId = searchParams.get('conv');
      if (targetId) {
        const found = list.find(c => c.id === targetId);
        if (found) setActiveConv(found);
      } else if (list.length > 0) {
        setActiveConv(prev => prev || list[0]);
      }
    } catch (err) {
      toast(err.message || 'Could not load conversations.', 'error');
    }
  }, [searchParams, toast]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const loadHistory = useCallback(async (convId) => {
    if (!convId) return;
    try {
      const hist = await messageService.getMessages(convId);
      setMessages(hist);
      setConversations(prev => prev.map(c => c.id === convId ? { ...c, unread: 0 } : c));
      refreshCounts();
    } catch (err) {
      toast(err.message || 'Could not load messages.', 'error');
    }
  }, [refreshCounts, toast]);

  useEffect(() => {
    if (!activeConv?.id) return;
    loadHistory(activeConv.id);
    if (socket) {
      socket.emit('join_dm', activeConv.id);
    }
  }, [activeConv?.id, loadHistory, socket]);

  useEffect(() => {
    if (!socket) return;

    const onReceiveDM = (payload) => {
      if (payload.conversationId === activeConv?.id) {
        const formatted = {
          ...payload,
          time: new Date(payload.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages(prev => prev.some(m => m.id === payload.id) ? prev : [...prev, formatted]);
      }
      setConversations(prev => prev.map(c =>
        c.id === payload.conversationId
          ? { ...c, lastMessage: payload.text, timestamp: 'just now' }
          : c
      ));
    };

    const onTyping = (data) => {
      if (data.conversationId === activeConv?.id && data.userId !== user?.id) {
        setTypingUser(Boolean(data.isTyping));
      }
    };

    socket.on('receive_dm', onReceiveDM);
    socket.on('dm_user_typing', onTyping);

    return () => {
      socket.off('receive_dm', onReceiveDM);
      socket.off('dm_user_typing', onTyping);
    };
  }, [socket, activeConv?.id, user?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleTypingChange = (val) => {
    setInputText(val);
    if (socket && activeConv?.id) {
      socket.emit('dm_typing', { conversationId: activeConv.id, isTyping: true });
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('dm_typing', { conversationId: activeConv.id, isTyping: false });
      }, 1400);
    }
  };

  const sendMessage = async () => {
    if (!inputText.trim() || !activeConv?.id) return;
    const text = inputText.trim();
    setInputText('');

    if (socket?.connected) {
      socket.emit('send_dm', { conversationId: activeConv.id, text });
      socket.emit('dm_typing', { conversationId: activeConv.id, isTyping: false });
    } else {
      try {
        const saved = await messageService.sendMessage(activeConv.id, text);
        setMessages(prev => prev.some(m => m.id === saved.id) ? prev : [...prev, saved]);
        setConversations(prev => prev.map(c => c.id === activeConv.id ? { ...c, lastMessage: text, timestamp: 'just now' } : c));
      } catch (err) {
        toast(err.message || 'Could not send message.', 'error');
      }
    }
  };

  const openNewChat = async () => {
    setShowNewModal(true);
    try {
      const users = await userService.getDirectory();
      setDirectoryUsers(users.filter(u => u.id !== user?.id));
    } catch {
      // ignore
    }
  };

  const handleStartConversation = async (recipientId) => {
    try {
      const conv = await messageService.startConversation(recipientId);
      setShowNewModal(false);
      setSearchParams({ conv: conv.id });
      await loadConversations();
      setActiveConv(conv);
    } catch (err) {
      toast(err.message || 'Could not start conversation.', 'error');
    }
  };

  const filteredConvs = conversations.filter(c =>
    !convSearch || c.user?.name?.toLowerCase().includes(convSearch.toLowerCase())
  );

  const activeIsOnline = activeConv?.user?.id ? (onlineSet.has(activeConv.user.id) || activeConv.user.isOnline) : false;

  return (
    <div className="dashboard-layout">
      <div className="hide-mobile"><Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} /></div>
      <div className="show-mobile"><Sidebar isOpen={sidebarMobileOpen} onToggle={() => setSidebarMobileOpen(o => !o)} isMobile /></div>

      <main className={`dashboard-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`} style={{ padding: 0, height: '100vh', display: 'flex', flexDirection: 'column' }}>
        <div className="show-mobile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
          <button onClick={() => setSidebarMobileOpen(true)} style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: 8, padding: 8, cursor: 'pointer', display: 'flex' }}>
            <Menu size={18} color="var(--text-primary)" />
          </button>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: 'var(--text-primary)' }}>Messages</span>
          <button onClick={openNewChat} style={{ background: 'var(--primary)', border: 'none', borderRadius: 8, padding: 8, cursor: 'pointer', display: 'flex' }}>
            <Plus size={16} color="#fff" />
          </button>
        </div>

        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {/* Conversation List */}
          <div style={{
            width: 300, flexShrink: 0,
            background: 'var(--bg-secondary)',
            borderRight: '1px solid var(--border-color)',
            display: 'flex', flexDirection: 'column',
          }}>
            <div style={{ padding: '20px 16px', borderBottom: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <h2 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>Messages</h2>
                <button
                  onClick={openNewChat}
                  title="New Message"
                  style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <Plus size={14} color="var(--text-primary)" />
                </button>
              </div>
              <div style={{ position: 'relative' }}>
                <Search size={14} color="var(--text-muted)" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  className="input"
                  placeholder="Search conversations..."
                  style={{ paddingLeft: 32, fontSize: '0.85rem', padding: '8px 8px 8px 32px' }}
                  value={convSearch}
                  onChange={e => setConvSearch(e.target.value)}
                />
              </div>
            </div>

            <div style={{ flex: 1, overflowY: 'auto' }}>
              {filteredConvs.map(conv => {
                const isOnline = onlineSet.has(conv.user?.id) || conv.user?.isOnline;
                return (
                  <div
                    key={conv.id}
                    onClick={() => { setActiveConv(conv); setSearchParams({ conv: conv.id }); }}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 12,
                      padding: '14px 16px',
                      cursor: 'pointer',
                      background: activeConv?.id === conv.id ? 'rgba(108,99,255,0.08)' : 'transparent',
                      borderLeft: activeConv?.id === conv.id ? '3px solid var(--primary)' : '3px solid transparent',
                    }}
                  >
                    <Avatar user={conv.user} size={44} showOnline isOnline={isOnline} />
                    <div style={{ flex: 1, overflow: 'hidden' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                        <span style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-primary)' }}>{conv.user.name}</span>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{conv.timestamp}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 160 }}>
                          {conv.lastMessage}
                        </span>
                        {conv.unread > 0 && (
                          <span style={{ background: 'var(--primary)', color: '#fff', fontSize: '0.65rem', fontWeight: 700, padding: '2px 6px', borderRadius: 10, minWidth: 18, textAlign: 'center' }}>
                            {conv.unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {filteredConvs.length === 0 && (
                <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  No conversations yet. Click + to message a community builder!
                </div>
              )}
            </div>
          </div>

          {/* Chat Window */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: 'var(--bg-primary)' }}>
            {activeConv ? (
              <>
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '14px 24px',
                  background: 'var(--bg-secondary)',
                  borderBottom: '1px solid var(--border-color)',
                }}>
                  <Link to={`/profile/${activeConv.user.id}`} style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none' }}>
                    <Avatar user={activeConv.user} size={40} showOnline isOnline={activeIsOnline} />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>{activeConv.user.name}</div>
                      <div style={{ fontSize: '0.75rem', color: activeIsOnline ? 'var(--secondary)' : 'var(--text-muted)' }}>
                        {activeIsOnline ? '● Online' : activeConv.user.university || 'Community Builder'}
                      </div>
                    </div>
                  </Link>
                </div>

                <div style={{ flex: 1, overflowY: 'auto', padding: '24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {messages.map((msg) => {
                    const isSent = msg.senderId === user?.id;
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        style={{ display: 'flex', flexDirection: isSent ? 'row-reverse' : 'row', gap: 10, alignItems: 'flex-end' }}
                      >
                        {!isSent && <Avatar user={activeConv.user} size={32} />}
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: isSent ? 'flex-end' : 'flex-start', gap: 4 }}>
                          <div className={`chat-bubble ${isSent ? 'sent' : 'received'}`}>{msg.text}</div>
                          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{msg.time} {isSent && '✓✓'}</span>
                        </div>
                      </motion.div>
                    );
                  })}

                  {typingUser && (
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                      {activeConv.user.name} is typing...
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                <div style={{ padding: '16px 24px', background: 'var(--bg-secondary)', borderTop: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-full)', padding: '8px 16px' }}>
                    <input
                      type="text"
                      placeholder="Type a message..."
                      value={inputText}
                      onChange={e => handleTypingChange(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && sendMessage()}
                      style={{ flex: 1, background: 'none', border: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: '0.9rem', fontFamily: 'var(--font-body)' }}
                    />
                    <button
                      onClick={sendMessage}
                      style={{
                        width: 36, height: 36, borderRadius: '50%',
                        background: inputText.trim() ? 'linear-gradient(135deg, var(--primary), var(--primary-dark))' : 'var(--bg-secondary)',
                        border: 'none', cursor: inputText.trim() ? 'pointer' : 'default',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}
                    >
                      <Send size={15} color={inputText.trim() ? '#fff' : 'var(--text-muted)'} />
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12 }}>
                <MessageCircle size={48} strokeWidth={1.5} color="var(--text-muted)" />
                <h3 style={{ fontFamily: 'var(--font-heading)', color: 'var(--text-primary)' }}>No conversation selected</h3>
                <button onClick={openNewChat} className="btn btn-primary btn-sm">Start a New Chat</button>
              </div>
            )}
          </div>
        </div>

        <Modal isOpen={showNewModal} onClose={() => setShowNewModal(false)} title="Start Direct Message">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input className="input" placeholder="Search community members..." value={userSearch} onChange={e => setUserSearch(e.target.value)} />
            <div style={{ maxHeight: 320, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {directoryUsers
                .filter(u => !userSearch || u.name.toLowerCase().includes(userSearch.toLowerCase()))
                .map(u => (
                  <div
                    key={u.id}
                    onClick={() => handleStartConversation(u.id)}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', cursor: 'pointer' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Avatar user={u} size={36} showOnline isOnline={onlineSet.has(u.id)} />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{u.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{u.university || 'Builder'}</div>
                      </div>
                    </div>
                    <span style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 600 }}>Message →</span>
                  </div>
                ))}
            </div>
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
