import api from './api';

export const adminService = {
  getAdminStatus: async () => await api.get('/auth/admin-status'),
  setupAdmin: async (payload) => await api.post('/auth/admin-setup', payload),

  submitReport: async (payload) => await api.post('/reports', payload),

  getOverview: async () => (await api.get('/admin/overview')).data,
  getUsers: async (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return (await api.get(`/admin/users${q ? `?${q}` : ''}`)).data;
  },
  updateUser: async (id, payload) => (await api.patch(`/admin/users/${id}`, payload)).data,
  deleteUser: async (id) => await api.delete(`/admin/users/${id}`),

  getReports: async (status = 'all') => (await api.get(`/admin/reports?status=${encodeURIComponent(status)}`)).data,
  moderateReport: async (id, payload) => (await api.patch(`/admin/reports/${id}`, payload)).data,

  broadcastNotification: async (payload) => await api.post('/admin/notifications/broadcast', payload),

  getContent: async () => (await api.get('/admin/content')).data,
  deleteSquad: async (id) => await api.delete(`/admin/squads/${id}`),
  togglePinThread: async (id) => await api.patch(`/admin/forum/${id}/pin`),
  deleteThread: async (id) => await api.delete(`/admin/forum/${id}`),
  deleteResource: async (id) => await api.delete(`/admin/resources/${id}`),
  createHackathon: async (payload) => (await api.post('/admin/hackathons', payload)).data,
  updateHackathonStatus: async (id, status) => (await api.patch(`/admin/hackathons/${id}`, { status })).data,
  deleteHackathon: async (id) => await api.delete(`/admin/hackathons/${id}`),
  toggleMentorAvailability: async (id, isAvailable) => (await api.patch(`/admin/mentors/${id}`, { isAvailable })).data,
  deleteMentor: async (id) => await api.delete(`/admin/mentors/${id}`),
};
