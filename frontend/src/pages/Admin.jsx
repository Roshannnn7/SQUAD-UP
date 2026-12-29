import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShieldCheck, RefreshCw, Menu, LayoutDashboard, Users, ShieldAlert, Bell, Layers } from 'lucide-react';
import Sidebar from '../components/layout/Sidebar';
import { Skeleton } from '../components/ui/index';
import { adminService } from '../services/adminService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import AdminOverviewTab from '../components/admin/AdminOverviewTab';
import AdminUsersTab from '../components/admin/AdminUsersTab';
import AdminReportsTab from '../components/admin/AdminReportsTab';
import AdminBroadcastTab from '../components/admin/AdminBroadcastTab';
import AdminContentTab from '../components/admin/AdminContentTab';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'reports', label: 'Reports', icon: ShieldAlert },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'content', label: 'Site Content', icon: Layers },
];

export default function Admin() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = TABS.some(t => t.id === searchParams.get('tab')) ? searchParams.get('tab') : 'overview';
  const [activeTab, setActiveTab] = useState(initialTab);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [content, setContent] = useState(null);

  const { user } = useAuth();
  const toast = useToast();

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [ov, usr, rep, cnt] = await Promise.all([
        adminService.getOverview(),
        adminService.getUsers(),
        adminService.getReports('all'),
        adminService.getContent(),
      ]);
      setOverview(ov);
      setUsers(usr || []);
      setReports(rep || []);
      setContent(cnt);
    } catch (err) {
      toast(err.message || 'Could not load admin dashboard.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId });
  };

  const handleUpdateUser = async (id, payload) => {
    try {
      await adminService.updateUser(id, payload);
      toast('User updated.', 'success');
      await loadAll(true);
    } catch (err) {
      toast(err.message || 'Failed to update user.', 'error');
    }
  };

  const handleDeleteUser = async (id) => {
    try {
      const res = await adminService.deleteUser(id);
      toast(res.message || 'User deleted.', 'info');
      await loadAll(true);
    } catch (err) {
      toast(err.message || 'Failed to delete user.', 'error');
    }
  };

  const handleModerateReport = async (id, payload) => {
    try {
      await adminService.moderateReport(id, payload);
      toast('Report updated.', 'success');
      await loadAll(true);
    } catch (err) {
      toast(err.message || 'Failed to moderate report.', 'error');
    }
  };

  const handleBroadcast = async (payload) => {
    try {
      const res = await adminService.broadcastNotification(payload);
      toast(res.message || 'Notification sent!', 'success');
      await loadAll(true);
    } catch (err) {
      toast(err.message || 'Failed to send notification.', 'error');
    }
  };

  const wrapContentAction = (fn, successMsg) => async (...args) => {
    try {
      await fn(...args);
      toast(successMsg, 'success');
      await loadAll(true);
    } catch (err) {
      toast(err.message || 'Action failed.', 'error');
    }
  };

  const openReportCount = reports.filter(r => r.status === 'open' || r.status === 'reviewing').length;

  return (
    <div className="dashboard-layout">
      <div className="hide-mobile"><Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} /></div>
      <div className="show-mobile"><Sidebar isOpen={sidebarMobileOpen} onToggle={() => setSidebarMobileOpen(o => !o)} isMobile /></div>

      <main className={`dashboard-main ${!sidebarOpen ? 'sidebar-collapsed' : ''}`} style={{ paddingBottom: 80 }}>
        <div className="show-mobile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <button onClick={() => setSidebarMobileOpen(true)} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 8, padding: 8, cursor: 'pointer', display: 'flex' }}>
            <Menu size={20} color="var(--text-primary)" />
          </button>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, color: 'var(--text-primary)' }}>Admin Console</span>
          <div style={{ width: 36 }} />
        </div>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, marginBottom: 24 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <ShieldCheck size={20} color="var(--primary)" />
              <h1 style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.65rem', color: 'var(--text-primary)' }}>
                Admin Control Center
              </h1>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Manage members, moderate reports, broadcast notifications, and control site content.
            </p>
          </div>
          <button onClick={() => loadAll(true)} disabled={refreshing} className="btn btn-outline btn-sm">
            <RefreshCw size={14} className={refreshing ? 'spin' : ''} /> {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 22, padding: 4, background: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', width: 'fit-content' }}>
          {TABS.map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '8px 14px',
                  borderRadius: 'var(--radius-md)',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  background: active ? 'var(--primary)' : 'transparent',
                  color: active ? '#fff' : 'var(--text-secondary)',
                }}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
                {tab.id === 'reports' && openReportCount > 0 && (
                  <span style={{
                    padding: '1px 6px',
                    borderRadius: 999,
                    fontSize: '0.7rem',
                    fontFamily: 'var(--font-mono)',
                    background: active ? 'rgba(255,255,255,0.22)' : 'var(--accent)',
                    color: '#fff',
                  }}>
                    {openReportCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {loading ? (
          <Skeleton height={360} borderRadius={14} />
        ) : (
          <>
            {activeTab === 'overview' && (
              <AdminOverviewTab overview={overview} onNavigateTab={handleTabChange} />
            )}
            {activeTab === 'users' && (
              <AdminUsersTab
                users={users}
                currentUserId={user?.id}
                onUpdateUser={handleUpdateUser}
                onDeleteUser={handleDeleteUser}
              />
            )}
            {activeTab === 'reports' && (
              <AdminReportsTab reports={reports} onModerateReport={handleModerateReport} />
            )}
            {activeTab === 'notifications' && (
              <AdminBroadcastTab users={users} onBroadcast={handleBroadcast} />
            )}
            {activeTab === 'content' && (
              <AdminContentTab
                content={content}
                onCreateHackathon={wrapContentAction(adminService.createHackathon, 'Hackathon published.')}
                onUpdateHackathonStatus={wrapContentAction(adminService.updateHackathonStatus, 'Hackathon status updated.')}
                onDeleteHackathon={wrapContentAction(adminService.deleteHackathon, 'Hackathon deleted.')}
                onDeleteSquad={wrapContentAction(adminService.deleteSquad, 'Squad deleted.')}
                onTogglePinThread={wrapContentAction(adminService.togglePinThread, 'Thread pin toggled.')}
                onDeleteThread={wrapContentAction(adminService.deleteThread, 'Thread deleted.')}
                onDeleteResource={wrapContentAction(adminService.deleteResource, 'Resource deleted.')}
                onToggleMentor={wrapContentAction(adminService.toggleMentorAvailability, 'Mentor updated.')}
                onDeleteMentor={wrapContentAction(adminService.deleteMentor, 'Mentor removed.')}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
