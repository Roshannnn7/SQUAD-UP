import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Avatar from '../components/ui/Avatar';
import Modal from '../components/ui/Modal';
import { ProgressBar, Skeleton } from '../components/ui/index';
import {
  Users, Folder, ArrowLeft, Settings, LogOut, Plus, Calendar, Send, UserPlus,
  Trash2, ExternalLink, Menu, CheckCircle, MessageSquare, FileText, Copy,
  Pin, Download, Upload, Check, X, GitBranch, Megaphone
} from 'lucide-react';
import { squadService } from '../services/squadService';
import { projectService } from '../services/projectService';
import { userService } from '../services/userService';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../components/ui/Toast';

const TABS = [
  { id: 'overview', label: 'Overview', icon: Megaphone },
  { id: 'projects', label: 'Projects & Code', icon: Folder },
  { id: 'members', label: 'Team & Requests', icon: Users },
  { id: 'chat', label: 'Team Chat', icon: MessageSquare },
  { id: 'files', label: 'Docs & Files', icon: FileText },
];

function ChatTab({ squadId, initialMessages, isMember, user }) {
  const [messages, setMessages] = useState(initialMessages || []);
  const [msg, setMsg] = useState('');
  const [typingUser, setTypingUser] = useState(null);
  const { socket } = useSocket();
  const toast = useToast();
  const endRef = useRef(null);
  const typingTimerRef = useRef(null);

  useEffect(() => {
    setMessages(initialMessages || []);
  }, [initialMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!socket || !squadId) return;
    socket.emit('join_room', squadId);

    const onReceive = (payload) => {
      if (payload.roomId !== squadId) return;
      setMessages(prev => prev.some(m => m.id === payload.id) ? prev : [...prev, payload]);
    };
    const onTyping = (data) => {
      if (data.roomId !== squadId || data.userId === user?.id) return;
      setTypingUser(data.isTyping ? data.userName : null);
    };

    socket.on('receive_message', onReceive);
    socket.on('user_typing', onTyping);
    return () => {
      socket.emit('leave_room', squadId);
      socket.off('receive_message', onReceive);
      socket.off('user_typing', onTyping);
    };
  }, [socket, squadId, user?.id]);

  const handleTyping = (val) => {
    setMsg(val);
    if (!socket) return;
    socket.emit('typing', { roomId: squadId, isTyping: true });
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socket.emit('typing', { roomId: squadId, isTyping: false });
    }, 1500);
  };

  const handleSend = async () => {
    if (!msg.trim()) return;
    if (!isMember) {
      toast('Join this squad to message teammates.', 'warning');
      return;
    }
    const text = msg.trim();
    setMsg('');
    if (socket?.connected) {
      socket.emit('send_message', { roomId: squadId, text });
      socket.emit('typing', { roomId: squadId, isTyping: false });
    } else {
      try {
        const saved = await squadService.sendMessage(squadId, text);
        setMessages(prev => prev.some(m => m.id === saved.id) ? prev : [...prev, saved]);
      } catch (err) {
        toast(err.message || 'Could not send message.', 'error');
      }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 520, background: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
      <div style={{ flex: 1, padding: 20, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {messages.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', marginTop: 80, fontSize: '0.88rem' }}>
            No messages yet. Coordinate tasks, standups, or repo updates here.
          </div>
        )}
        {messages.map(c => {
          const isMe = c.senderId === user?.id;
          const timeLabel = c.createdAt ? new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
          return (
            <div key={c.id} style={{ display: 'flex', flexDirection: 'column', alignItems: isMe ? 'flex-end' : 'flex-start' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 3 }}>
                {!isMe && <span style={{ fontWeight: 600, color: 'var(--text-secondary)', marginRight: 6 }}>{c.senderName}</span>}
                {timeLabel}
              </div>
              <div className={`chat-bubble ${isMe ? 'sent' : 'received'}`} style={{ padding: '9px 13px', fontSize: '0.86rem' }}>
                {c.text}
              </div>
            </div>
          );
        })}
        {typingUser && (
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
            {typingUser} is typing...
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div style={{ padding: 12, background: 'var(--bg-primary)', borderTop: '1px solid var(--border-color)', display: 'flex', gap: 8, alignItems: 'center' }}>
        <input
          type="text"
          className="input"
          placeholder={isMember ? 'Message your squad...' : 'Join squad to chat'}
          value={msg}
          onChange={e => handleTyping(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          disabled={!isMember}
          style={{ height: 38, flex: 1, fontSize: '0.86rem' }}
        />
        <button onClick={handleSend} disabled={!isMember || !msg.trim()} className="btn btn-primary btn-sm">
          <Send size={14} /> Send
        </button>
      </div>
    </div>
  );
}

export default function SquadDetail() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [squad, setSquad] = useState(null);
  const [loading, setLoading] = useState(true);

  // Standup check-in
  const [standYesterday, setStandYesterday] = useState('');
  const [standToday, setStandToday] = useState('');
  const [standBlockers, setStandBlockers] = useState('');
  const [postingStandup, setPostingStandup] = useState(false);

  // Project creation
  const [showNewProject, setShowNewProject] = useState(false);
  const [projName, setProjName] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projDeadline, setProjDeadline] = useState('');
  const [projTemplate, setProjTemplate] = useState('fullstack');

  // Edit squad settings
  const [showEditModal, setShowEditModal] = useState(false);
  const [editTagline, setEditTagline] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editStatus, setEditStatus] = useState('recruiting');
  const [editAnnouncement, setEditAnnouncement] = useState('');
  const [editRequireApproval, setEditRequireApproval] = useState(false);

  // Join Application modal (when approval required)
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [applyRole, setApplyRole] = useState('Full-Stack Developer');
  const [applyPitch, setApplyPitch] = useState('');

  // Invite modal
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [directoryUsers, setDirectoryUsers] = useState([]);
  const [inviteSearch, setInviteSearch] = useState('');

  // Docs & File Upload modal
  const [showFileModal, setShowFileModal] = useState(false);
  const [fileMode, setFileMode] = useState('link'); // 'link' | 'doc' | 'upload'
  const [fileName, setFileName] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [fileContent, setFileContent] = useState('');
  const [fileSizeLabel, setFileSizeLabel] = useState('Shared Link');

  const { user, refreshUser } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();

  const inviteParam = searchParams.get('invite');

  const loadSquad = useCallback(async () => {
    try {
      const data = await squadService.getById(id);
      setSquad(data);
      setEditTagline(data.tagline || '');
      setEditDesc(data.description || '');
      setEditStatus(data.status || 'recruiting');
      setEditAnnouncement(data.pinnedAnnouncement || '');
      setEditRequireApproval(Boolean(data.requireApproval));
    } catch (err) {
      toast(err.message || 'Squad not found.', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadSquad();
  }, [loadSquad]);

  useEffect(() => {
    if (!socket || !id) return;
    socket.emit('join_room', id);
    const onUpdate = (payload) => {
      if (payload?.squadId === id) loadSquad();
    };
    const onProjUpdate = () => loadSquad();
    socket.on('squad:updated', onUpdate);
    socket.on('project:updated', onProjUpdate);
    return () => {
      socket.emit('leave_room', id);
      socket.off('squad:updated', onUpdate);
      socket.off('project:updated', onProjUpdate);
    };
  }, [socket, id, loadSquad]);

  const isMember = squad?.members?.some(m => m.id === user?.id);
  const isAdmin = squad?.members?.some(m => m.id === user?.id && (m.role === 'admin' || m.role === 'co-admin'));

  const handleJoin = async () => {
    try {
      if (inviteParam) {
        await squadService.joinByInviteCode(inviteParam);
        setSearchParams({});
      } else {
        await squadService.join(squad.id);
      }
      toast(`Joined ${squad.name} (+30 XP)`, 'success');
      await refreshUser();
      await loadSquad();
    } catch (err) {
      toast(err.message || 'Could not join squad.', 'error');
    }
  };

  const handleApplySubmit = async (e) => {
    e.preventDefault();
    try {
      await squadService.apply(squad.id, { roleWanted: applyRole, pitch: applyPitch });
      toast('Application submitted to squad leads.', 'success');
      setShowApplyModal(false);
      setApplyPitch('');
      await loadSquad();
    } catch (err) {
      toast(err.message || 'Could not send application.', 'error');
    }
  };

  const handleReviewRequest = async (reqId, decision) => {
    try {
      await squadService.reviewRequest(squad.id, reqId, decision);
      toast(decision === 'approve' ? 'Member accepted!' : 'Request declined.', 'info');
      await loadSquad();
    } catch (err) {
      toast(err.message || 'Review failed.', 'error');
    }
  };

  const handleUpdateMemberRole = async (memberId, nextRole, nextTitle) => {
    try {
      await squadService.updateMember(squad.id, memberId, { role: nextRole, title: nextTitle });
      toast('Team role updated.', 'success');
      await loadSquad();
    } catch (err) {
      toast(err.message || 'Could not update role.', 'error');
    }
  };

  const handleRemoveMember = async (memberId, memberName) => {
    if (!window.confirm(`Remove ${memberName} from ${squad.name}?`)) return;
    try {
      await squadService.removeMember(squad.id, memberId);
      toast(`Removed ${memberName}.`, 'info');
      await loadSquad();
    } catch (err) {
      toast(err.message || 'Could not remove member.', 'error');
    }
  };

  const handleLeave = async () => {
    try {
      await squadService.leave(squad.id);
      toast(`Left ${squad.name}.`, 'info');
      await refreshUser();
      await loadSquad();
    } catch (err) {
      toast(err.message || 'Could not leave squad.', 'error');
    }
  };

  const handlePostStandup = async (e) => {
    e.preventDefault();
    if (!standToday.trim()) return;
    setPostingStandup(true);
    try {
      await squadService.postStandup(squad.id, {
        yesterday: standYesterday,
        today: standToday,
        blockers: standBlockers,
      });
      setStandYesterday('');
      setStandToday('');
      setStandBlockers('');
      await refreshUser();
      await loadSquad();
      toast('Standup posted (+10 XP)', 'success');
    } catch (err) {
      toast(err.message || 'Could not post standup.', 'error');
    } finally {
      setPostingStandup(false);
    }
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!projName.trim()) return;
    try {
      const res = await projectService.create({
        name: projName.trim(),
        squadId: squad.id,
        description: projDesc.trim(),
        deadline: projDeadline,
        template: projTemplate,
      });
      toast('Project & Git repository initialized (+40 XP)', 'success');
      setShowNewProject(false);
      setProjName('');
      setProjDesc('');
      setProjDeadline('');
      await refreshUser();
      navigate(`/projects/${res.data.id}`);
    } catch (err) {
      toast(err.message || 'Could not create project.', 'error');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try {
      await squadService.update(squad.id, {
        tagline: editTagline,
        description: editDesc,
        status: editStatus,
        pinnedAnnouncement: editAnnouncement,
        requireApproval: editRequireApproval,
      });
      toast('Squad settings saved.', 'success');
      setShowEditModal(false);
      await loadSquad();
    } catch (err) {
      toast(err.message || 'Update failed.', 'error');
    }
  };

  const openInvite = async () => {
    setShowInviteModal(true);
    try {
      const list = await userService.getDirectory();
      setDirectoryUsers(list);
    } catch {
      // ignore
    }
  };

  const handleInviteUser = async (targetUser) => {
    try {
      await squadService.invite(squad.id, { userId: targetUser.id });
      toast(`Added ${targetUser.name} to ${squad.name}`, 'success');
      setShowInviteModal(false);
      await loadSquad();
    } catch (err) {
      toast(err.message || 'Invite failed.', 'error');
    }
  };

  const handleFileInputSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      toast('File must be under 1.5 MB.', 'warning');
      return;
    }
    setFileName(file.name);
    setFileSizeLabel(`${Math.max(1, Math.round(file.size / 1024))} KB`);
    const reader = new FileReader();
    reader.onload = () => setFileContent(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleAddFile = async (e) => {
    e.preventDefault();
    if (!fileName.trim()) return;
    if (fileMode === 'link' && !fileUrl.trim()) return;
    if ((fileMode === 'doc' || fileMode === 'upload') && !fileContent.trim()) return;
    try {
      await squadService.addFile(squad.id, {
        name: fileName.trim(),
        url: fileMode === 'link' ? fileUrl.trim() : '',
        content: fileMode === 'link' ? '' : fileContent,
        fileType: fileMode,
        sizeLabel: fileMode === 'doc' ? 'Markdown Note' : fileMode === 'upload' ? fileSizeLabel : 'External Link',
      });
      toast('Added to team docs & files.', 'success');
      setShowFileModal(false);
      setFileName('');
      setFileUrl('');
      setFileContent('');
      await loadSquad();
    } catch (err) {
      toast(err.message || 'Could not share resource.', 'error');
    }
  };

  const handleDeleteFile = async (fileId) => {
    try {
      await squadService.deleteFile(squad.id, fileId);
      toast('Removed item.', 'info');
      await loadSquad();
    } catch (err) {
      toast(err.message || 'Could not remove item.', 'error');
    }
  };

  const copyInviteLink = () => {
    const link = `${window.location.origin}/squads/${squad.id}?invite=${squad.inviteCode}`;
    navigator.clipboard.writeText(link);
    toast(`Copied invite link (Code: ${squad.inviteCode})`, 'success');
  };

  const copyInviteCode = () => {
    navigator.clipboard.writeText(squad.inviteCode);
    toast(`Copied invite code: ${squad.inviteCode}`, 'success');
  };

  return (
    <div className="dashboard-layout">
      <div className="hide-mobile"><Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} /></div>
      <div className="show-mobile"><Sidebar isOpen={sidebarMobileOpen} onToggle={() => setSidebarMobileOpen(o => !o)} isMobile /></div>

      <main className={`dashboard-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`} style={{ paddingBottom: 80 }}>
        <div className="show-mobile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <button onClick={() => setSidebarMobileOpen(true)} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 6, padding: 8, cursor: 'pointer', display: 'flex' }}>
            <Menu size={18} color="var(--text-primary)" />
          </button>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, color: 'var(--text-primary)' }}>{squad?.name || 'Squad'}</span>
          <div style={{ width: 34 }} />
        </div>

        <Link to="/squads" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', textDecoration: 'none', fontWeight: 500, fontSize: '0.82rem', marginBottom: 14 }}>
          <ArrowLeft size={14} /> Squads
        </Link>

        {loading || !squad ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Skeleton height={130} borderRadius={10} />
            <Skeleton height={280} borderRadius={10} />
          </div>
        ) : (
          <>
            {/* Invite Acceptance Banner */}
            {!isMember && inviteParam && (
              <div className="card" style={{ padding: '14px 18px', marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderColor: 'var(--primary)' }}>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                  You have an invite to collaborate in <strong>{squad.name}</strong>.
                </div>
                <button onClick={handleJoin} className="btn btn-primary btn-sm">Accept Invite & Join</button>
              </div>
            )}

            {/* Squad Header */}
            <div style={{
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-lg)',
              padding: 24,
              marginBottom: 20,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              gap: 18,
            }}>
              <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flex: 1, minWidth: 260 }}>
                <div style={{
                  width: 56, height: 56, borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '1.25rem', fontWeight: 600, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', flexShrink: 0,
                }}>
                  {squad.name.substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4, flexWrap: 'wrap' }}>
                    <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.45rem', color: 'var(--text-primary)', margin: 0 }}>{squad.name}</h1>
                    <span style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', padding: '2px 8px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                      {squad.status}
                    </span>
                  </div>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 10 }}>{squad.tagline}</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, color: 'var(--text-muted)', fontSize: '0.78rem', fontFamily: 'var(--font-mono)', flexWrap: 'wrap' }}>
                    <span>{squad.members.length}/{squad.maxMembers} members</span>
                    <span>{squad.projectList?.length || 0} projects</span>
                    <span>{(squad.totalXP || 0).toLocaleString()} XP</span>
                    {isMember && (
                      <button onClick={copyInviteCode} style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', fontFamily: 'var(--font-mono)', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Copy size={11} /> Code: {squad.inviteCode}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {isMember && (
                  <button onClick={copyInviteLink} className="btn btn-outline btn-sm">
                    <Copy size={13} /> Share Invite
                  </button>
                )}
                {isAdmin && (
                  <button onClick={() => setShowEditModal(true)} className="btn btn-outline btn-sm">
                    <Settings size={13} /> Settings
                  </button>
                )}
                {isMember ? (
                  <button onClick={handleLeave} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent)' }}>
                    <LogOut size={13} /> Leave
                  </button>
                ) : squad.requireApproval ? (
                  squad.hasPendingRequest ? (
                    <span className="btn btn-outline btn-sm" style={{ cursor: 'default' }}>Application Pending</span>
                  ) : (
                    <button onClick={() => setShowApplyModal(true)} className="btn btn-primary btn-sm">
                      <UserPlus size={13} /> Request to Join
                    </button>
                  )
                ) : (
                  <button onClick={handleJoin} disabled={squad.members.length >= squad.maxMembers} className="btn btn-primary btn-sm">
                    <UserPlus size={13} /> {squad.members.length >= squad.maxMembers ? 'Squad Full' : 'Join Squad'}
                  </button>
                )}
              </div>
            </div>

            {/* Pinned Announcement Banner */}
            {squad.pinnedAnnouncement && (
              <div style={{
                padding: '10px 14px', marginBottom: 18, borderRadius: 'var(--radius-md)',
                background: 'var(--bg-secondary)', border: '1px solid var(--border-color)',
                display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.85rem', color: 'var(--text-primary)',
              }}>
                <Pin size={14} color="var(--primary)" style={{ flexShrink: 0 }} />
                <span>{squad.pinnedAnnouncement}</span>
              </div>
            )}

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 4, marginBottom: 20, borderBottom: '1px solid var(--border-color)', paddingBottom: 10, overflowX: 'auto' }} className="no-scrollbar">
              {TABS.map(tab => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                const pendingCount = tab.id === 'members' && isAdmin ? (squad.pendingRequests?.length || 0) : 0;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 7, padding: '7px 13px',
                      borderRadius: 'var(--radius-sm)', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
                      background: isActive ? 'var(--bg-tertiary)' : 'transparent',
                      color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                      fontWeight: isActive ? 600 : 500, fontSize: '0.84rem',
                    }}
                  >
                    <Icon size={14} /> {tab.label}
                    {pendingCount > 0 && (
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', padding: '0 6px', borderRadius: 4, background: 'var(--primary)', color: '#fff' }}>
                        {pendingCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* OVERVIEW */}
            {activeTab === 'overview' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <div className="card" style={{ padding: 20 }}>
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1rem', marginBottom: 8 }}>About</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.6, marginBottom: 16 }}>
                      {squad.description || squad.tagline}
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {(squad.techStack || []).map(t => <span key={t} className="skill-tag">{t}</span>)}
                    </div>
                  </div>

                  {/* Standup Check-ins */}
                  <div className="card" style={{ padding: 20 }}>
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1rem', marginBottom: 12 }}>Daily Standup Check-ins</h3>
                    {isMember && (
                      <form onSubmit={handlePostStandup} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16, paddingBottom: 16, borderBottom: '1px solid var(--border-color)' }}>
                        <input className="input" style={{ height: 34, fontSize: '0.82rem' }} placeholder="Yesterday: completed..." value={standYesterday} onChange={e => setStandYesterday(e.target.value)} />
                        <input className="input" style={{ height: 34, fontSize: '0.82rem' }} placeholder="Today: focusing on... *" value={standToday} onChange={e => setStandToday(e.target.value)} required />
                        <div style={{ display: 'flex', gap: 8 }}>
                          <input className="input" style={{ height: 34, fontSize: '0.82rem', flex: 1 }} placeholder="Blockers (optional)" value={standBlockers} onChange={e => setStandBlockers(e.target.value)} />
                          <button type="submit" disabled={postingStandup} className="btn btn-primary btn-sm">Post (+10 XP)</button>
                        </div>
                      </form>
                    )}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {(squad.standups || []).length === 0 && (
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>No check-ins posted yet.</p>
                      )}
                      {(squad.standups || []).map(st => (
                        <div key={st.id} style={{ padding: '10px 12px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: '0.76rem' }}>
                            <strong style={{ color: 'var(--text-primary)' }}>{st.userName}</strong>
                            <span style={{ color: 'var(--text-muted)' }}>{st.relativeTime}</span>
                          </div>
                          {st.yesterday && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Done: {st.yesterday}</div>}
                          <div style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', marginTop: 2 }}>Focus: {st.today}</div>
                          {st.blockers && <div style={{ fontSize: '0.8rem', color: 'var(--accent)', marginTop: 2 }}>Blocker: {st.blockers}</div>}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Activity & Stats */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <div className="card" style={{ padding: 20 }}>
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1rem', marginBottom: 14 }}>Workspace Activity</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {(squad.activities || []).length === 0 && (
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>No recent activity recorded.</p>
                      )}
                      {(squad.activities || []).map(act => (
                        <div key={act.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                          <CheckCircle size={14} color="var(--text-muted)" style={{ marginTop: 3, flexShrink: 0 }} />
                          <div>
                            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{act.message}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{act.time}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="card" style={{ padding: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: '0.84rem' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Squad Level {Math.max(1, Math.floor((squad.totalXP || 0) / 500) + 1)}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>{squad.totalXP || 0} XP</span>
                    </div>
                    <ProgressBar value={(squad.totalXP || 0) % 500} max={500} height={4} />
                  </div>
                </div>
              </div>
            )}

            {/* PROJECTS & REPOS */}
            {activeTab === 'projects' && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                  <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.05rem' }}>Projects & Git Repositories</h3>
                  {isMember && (
                    <button onClick={() => setShowNewProject(true)} className="btn btn-primary btn-sm"><Plus size={14} /> New Project</button>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {(squad.projectList || []).map(proj => (
                    <div key={proj.id} className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20, padding: 18, flexWrap: 'wrap' }}>
                      <div style={{ flex: 2, minWidth: 220 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                          <h4 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1rem', color: 'var(--text-primary)' }}>{proj.name}</h4>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', padding: '1px 7px', borderRadius: 4, background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                            {proj.status}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: '0.78rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Calendar size={12} /> {proj.deadline || 'Flexible'}</span>
                          <span>{proj.tasksDone}/{proj.tasksTotal} tasks</span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><GitBranch size={12} /> git repo</span>
                        </div>
                      </div>

                      <div style={{ flex: 1, minWidth: 160 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', marginBottom: 4, fontFamily: 'var(--font-mono)' }}>
                          <span style={{ color: 'var(--text-muted)' }}>Progress</span>
                          <span>{proj.progress}%</span>
                        </div>
                        <ProgressBar value={proj.progress} height={4} />
                      </div>

                      <Link to={`/projects/${proj.id}`} className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
                        Open Workspace →
                      </Link>
                    </div>
                  ))}

                  {(squad.projectList || []).length === 0 && (
                    <div className="empty-state" style={{ padding: 48 }}>
                      <Folder size={34} color="var(--text-muted)" style={{ margin: '0 auto 10px' }} />
                      <h4 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, marginBottom: 6 }}>No projects yet</h4>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginBottom: 16 }}>Create your first shared Kanban board and Git repository.</p>
                      {isMember && <button onClick={() => setShowNewProject(true)} className="btn btn-primary btn-sm">Launch First Project</button>}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TEAM & JOIN REQUESTS */}
            {activeTab === 'members' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                {isAdmin && (squad.pendingRequests || []).length > 0 && (
                  <div className="card" style={{ padding: 20 }}>
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1rem', marginBottom: 14 }}>
                      Pending Join Requests ({squad.pendingRequests.length})
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {squad.pendingRequests.map(req => (
                        <div key={req.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, padding: 12, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)' }}>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                              {req.userName} <span style={{ fontSize: '0.78rem', color: 'var(--primary)', fontWeight: 500 }}>· {req.roleWanted}</span>
                            </div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 2 }}>{req.pitch || 'Interested in contributing.'}</div>
                          </div>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button onClick={() => handleReviewRequest(req.id, 'approve')} className="btn btn-primary btn-sm"><Check size={13} /> Approve</button>
                            <button onClick={() => handleReviewRequest(req.id, 'reject')} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent)' }}><X size={13} /> Decline</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.05rem' }}>
                      Squad Roster ({squad.members.length}/{squad.maxMembers})
                    </h3>
                    {isMember && (
                      <button onClick={openInvite} className="btn btn-outline btn-sm"><Plus size={14} /> Add Member</button>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
                    {squad.members.map(member => (
                      <div key={member.id} className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }} onClick={() => navigate(member.id === user?.id ? '/profile' : `/profile/${member.id}`)}>
                          <Avatar user={member} size={42} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                              <h4 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '0.96rem', color: 'var(--text-primary)' }}>{member.name}</h4>
                              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>{member.role}</span>
                            </div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{member.title} · {member.university || 'Member'}</div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {(member.skills || []).slice(0, 3).map((skill, j) => (
                            <span key={j} className="skill-tag" style={{ fontSize: '0.7rem', padding: '2px 7px' }}>{skill}</span>
                          ))}
                        </div>

                        {isAdmin && member.id !== user?.id && (
                          <div style={{ display: 'flex', gap: 6, paddingTop: 10, borderTop: '1px solid var(--border-color)' }}>
                            <select
                              className="input"
                              style={{ height: 30, fontSize: '0.76rem', padding: '0 8px' }}
                              value={member.role}
                              onChange={e => handleUpdateMemberRole(member.id, e.target.value, member.title)}
                            >
                              <option value="member">Member</option>
                              <option value="co-admin">Co-Admin</option>
                              <option value="admin">Admin</option>
                            </select>
                            <button onClick={() => handleRemoveMember(member.id, member.name)} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent)', padding: '0 10px' }} title="Remove member">
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TEAM CHAT */}
            {activeTab === 'chat' && (
              <ChatTab squadId={squad.id} initialMessages={squad.messages} isMember={isMember} user={user} />
            )}

            {/* DOCS & FILES */}
            {activeTab === 'files' && (
              <div className="card" style={{ padding: 22 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.05rem' }}>Team Docs, Specs & Files</h3>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Upload project files, write Markdown specs, or share external Figma & deploy links.</p>
                  </div>
                  {isMember && (
                    <button onClick={() => setShowFileModal(true)} className="btn btn-primary btn-sm"><Plus size={14} /> Add File / Doc</button>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {(squad.files || []).length === 0 && (
                    <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 32, fontSize: '0.86rem' }}>No specs, uploaded files, or links shared yet.</p>
                  )}
                  {(squad.files || []).map(f => {
                    const isDownloadable = f.fileType === 'doc' || f.fileType === 'upload';
                    const targetHref = isDownloadable ? squadService.getFileDownloadUrl(squad.id, f.id) : f.url;
                    return (
                      <div key={f.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', background: 'var(--bg-primary)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', gap: 12, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <FileText size={16} color="var(--text-secondary)" />
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>{f.name}</div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                              {f.sizeLabel} {f.uploadedByName ? `· by ${f.uploadedByName}` : ''}
                            </div>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <a href={targetHref} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm" style={{ textDecoration: 'none' }}>
                            {isDownloadable ? <><Download size={13} /> Download</> : <>Open <ExternalLink size={12} /></>}
                          </a>
                          {isMember && (
                            <button onClick={() => handleDeleteFile(f.id)} className="btn btn-ghost btn-sm" style={{ color: 'var(--accent)' }}>
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {/* New Project Modal */}
        <Modal isOpen={showNewProject} onClose={() => setShowNewProject(false)} title="Launch Project & Git Repository">
          <form onSubmit={handleCreateProject} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label className="form-label">Project Name *</label>
              <input className="input" placeholder="e.g. Campus Event Hub" value={projName} onChange={e => setProjName(e.target.value)} required />
            </div>
            <div>
              <label className="form-label">Description</label>
              <textarea className="input" rows={3} placeholder="Architecture & goals..." value={projDesc} onChange={e => setProjDesc(e.target.value)} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label className="form-label">Repository Starter</label>
                <select className="input" value={projTemplate} onChange={e => setProjTemplate(e.target.value)}>
                  <option value="fullstack">Node / React Starter</option>
                  <option value="ai-python">Python FastAPI AI</option>
                  <option value="hackathon">Hackathon MVP + Pitch</option>
                  <option value="blank">Blank Repo</option>
                </select>
              </div>
              <div>
                <label className="form-label">Deadline</label>
                <input type="date" className="input" value={projDeadline} onChange={e => setProjDeadline(e.target.value)} />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => setShowNewProject(false)} className="btn btn-ghost">Cancel</button>
              <button type="submit" className="btn btn-primary">Create Project & Repo</button>
            </div>
          </form>
        </Modal>

        {/* Apply to Join Modal */}
        <Modal isOpen={showApplyModal} onClose={() => setShowApplyModal(false)} title={`Apply to ${squad?.name || 'Squad'}`}>
          <form onSubmit={handleApplySubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label className="form-label">Role You Want</label>
              <input className="input" placeholder="e.g. Frontend Lead, Backend Engineer" value={applyRole} onChange={e => setApplyRole(e.target.value)} required />
            </div>
            <div>
              <label className="form-label">Pitch / Availability</label>
              <textarea className="input" rows={3} placeholder="Share relevant experience or hackathon goals..." value={applyPitch} onChange={e => setApplyPitch(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => setShowApplyModal(false)} className="btn btn-ghost">Cancel</button>
              <button type="submit" className="btn btn-primary">Submit Request</button>
            </div>
          </form>
        </Modal>

        {/* Edit Squad Modal */}
        <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} title="Squad Settings">
          <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label className="form-label">Tagline</label>
              <input className="input" value={editTagline} onChange={e => setEditTagline(e.target.value)} required />
            </div>
            <div>
              <label className="form-label">Description</label>
              <textarea className="input" rows={3} value={editDesc} onChange={e => setEditDesc(e.target.value)} />
            </div>
            <div>
              <label className="form-label">Pinned Announcement (Shown to All Members)</label>
              <input className="input" placeholder="e.g. Sprint demo Thursday 8 PM · Clone main repo before kickoff" value={editAnnouncement} onChange={e => setEditAnnouncement(e.target.value)} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label className="form-label">Status</label>
                <select className="input" value={editStatus} onChange={e => setEditStatus(e.target.value)}>
                  <option value="recruiting">Recruiting</option>
                  <option value="active">Active</option>
                  <option value="full">Full</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', marginTop: 22, cursor: 'pointer' }}>
                <input type="checkbox" checked={editRequireApproval} onChange={e => setEditRequireApproval(e.target.checked)} />
                Require join approval
              </label>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => setShowEditModal(false)} className="btn btn-ghost">Cancel</button>
              <button type="submit" className="btn btn-primary">Save Settings</button>
            </div>
          </form>
        </Modal>

        {/* Invite Member Modal */}
        <Modal isOpen={showInviteModal} onClose={() => setShowInviteModal(false)} title="Add Community Member">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input className="input" placeholder="Search member by name..." value={inviteSearch} onChange={e => setInviteSearch(e.target.value)} />
            <div style={{ maxHeight: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {directoryUsers
                .filter(u => !squad?.members?.some(m => m.id === u.id))
                .filter(u => !inviteSearch || u.name.toLowerCase().includes(inviteSearch.toLowerCase()))
                .slice(0, 10)
                .map(u => (
                  <div key={u.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Avatar user={u} size={30} />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{u.name}</div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{u.university || 'Builder'}</div>
                      </div>
                    </div>
                    <button onClick={() => handleInviteUser(u)} className="btn btn-primary btn-sm">Add</button>
                  </div>
                ))}
            </div>
          </div>
        </Modal>

        {/* Add File / Doc / Upload Modal */}
        <Modal isOpen={showFileModal} onClose={() => setShowFileModal(false)} title="Add Team Doc or File">
          <form onSubmit={handleAddFile} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 4, background: 'var(--bg-tertiary)', padding: 3, borderRadius: 'var(--radius-sm)' }}>
              {[
                { id: 'link', label: 'External Link' },
                { id: 'doc', label: 'Markdown Spec' },
                { id: 'upload', label: 'Upload File' },
              ].map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFileMode(m.id)}
                  style={{
                    flex: 1, padding: '6px 10px', borderRadius: 5, border: 'none', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 500,
                    background: fileMode === m.id ? 'var(--bg-secondary)' : 'transparent',
                    color: fileMode === m.id ? 'var(--text-primary)' : 'var(--text-muted)',
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {fileMode === 'upload' && (
              <div>
                <label className="form-label">Select File (max 1.5 MB)</label>
                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 16, border: '1px dashed var(--border-color)', borderRadius: 'var(--radius-sm)', cursor: 'pointer', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  <Upload size={15} /> {fileName || 'Choose file from computer'}
                  <input type="file" style={{ display: 'none' }} onChange={handleFileInputSelect} />
                </label>
              </div>
            )}

            <div>
              <label className="form-label">Title *</label>
              <input className="input" placeholder={fileMode === 'doc' ? 'e.g. API Schema & Architecture' : 'e.g. Figma System'} value={fileName} onChange={e => setFileName(e.target.value)} required />
            </div>

            {fileMode === 'link' && (
              <div>
                <label className="form-label">URL *</label>
                <input type="url" className="input" placeholder="https://..." value={fileUrl} onChange={e => setFileUrl(e.target.value)} required />
              </div>
            )}

            {fileMode === 'doc' && (
              <div>
                <label className="form-label">Markdown / Spec Content *</label>
                <textarea className="input" rows={6} style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }} placeholder="# Overview&#10;Write shared setup instructions or API endpoints..." value={fileContent} onChange={e => setFileContent(e.target.value)} required />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => setShowFileModal(false)} className="btn btn-ghost">Cancel</button>
              <button type="submit" className="btn btn-primary">Save</button>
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
