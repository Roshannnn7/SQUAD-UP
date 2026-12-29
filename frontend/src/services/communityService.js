import api from './api';

export const communityService = {
  getPublicOverview: async () => (await api.get('/public/overview')).data,
  subscribeNewsletter: async (email) => await api.post('/public/subscribe', { email }),

  getHackathons: async () => (await api.get('/hackathons')).data,
  getHackathonById: async (id) => (await api.get(`/hackathons/${id}`)).data,
  createHackathon: async (data) => (await api.post('/hackathons', data)).data,
  registerHackathon: async (id, data) => await api.post(`/hackathons/${id}/register`, data),
  unregisterHackathon: async (id) => await api.delete(`/hackathons/${id}/register`),
  teamUpHackathon: async (id, data) => (await api.post(`/hackathons/${id}/team-up`, data)).data,
  launchHackathonWorkspace: async (id, data) => (await api.post(`/hackathons/${id}/workspace`, data)).data,
  submitHackathonProject: async (id, data) => await api.post(`/hackathons/${id}/submissions`, data),
  upvoteHackathonSubmission: async (hackId, submId) => (await api.patch(`/hackathons/${hackId}/submissions/${submId}/upvote`)).data,

  getResources: async (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return (await api.get(`/resources${q ? `?${q}` : ''}`)).data;
  },
  submitResource: async (data) => await api.post('/resources', data),
  upvoteResource: async (id) => (await api.patch(`/resources/${id}/upvote`)).data,
  bookmarkResource: async (id) => (await api.patch(`/resources/${id}/bookmark`)).data,

  getSchedule: async () => (await api.get('/schedule')).data,
  addScheduleEvent: async (data) => (await api.post('/schedule', data)).data,
  deleteScheduleEvent: async (id) => await api.delete(`/schedule/${id}`),

  getNotifications: async () => await api.get('/notifications'),
  markNotificationRead: async (id) => await api.patch(`/notifications/${id}/read`),
  markAllNotificationsRead: async () => await api.patch('/notifications/read-all'),
  deleteNotification: async (id) => await api.delete(`/notifications/${id}`),
};
