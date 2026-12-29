import api from './api';

export const mentorService = {
  getAll: async (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return (await api.get(`/mentors${q ? `?${q}` : ''}`)).data;
  },
  getById: async (id) => (await api.get(`/mentors/${id}`)).data,
  getMySessions: async () => (await api.get('/mentors/sessions/me')).data,
  bookSession: async (mentorId, sessionData) => await api.post(`/mentors/${mentorId}/book`, sessionData),
  updateSession: async (sessionId, data) => (await api.patch(`/mentors/sessions/${sessionId}`, data)).data,
  applyAsMentor: async (data) => await api.post('/mentors/apply', data),
};
