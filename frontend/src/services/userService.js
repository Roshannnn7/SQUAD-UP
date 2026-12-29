import api from './api';

export const userService = {
  getMe: async () => (await api.get('/auth/me')).data,
  getDashboard: async () => (await api.get('/users/me/dashboard')).data,
  getMyBadges: async () => (await api.get('/users/me/badges')).data,
  getMyAnalytics: async () => (await api.get('/users/me/analytics')).data,
  updateProfile: async (data) => (await api.put('/users/me', data)).data,
  getLeaderboard: async (timeFrame = 'all') => await api.get(`/users/leaderboard?timeFrame=${timeFrame}`),
  getDirectory: async (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return (await api.get(`/users/directory${q ? `?${q}` : ''}`)).data;
  },
  getUserById: async (id) => (await api.get(`/users/${id}`)).data,
};
