import api, { API_BASE_URL } from './api';

export const squadService = {
  getAll: async (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return (await api.get(`/squads${q ? `?${q}` : ''}`)).data;
  },
  getById: async (id) => (await api.get(`/squads/${id}`)).data,
  getByInviteCode: async (code) => (await api.get(`/squads/invite/${encodeURIComponent(code)}`)).data,
  joinByInviteCode: async (code) => await api.post(`/squads/invite/${encodeURIComponent(code)}/join`),
  create: async (data) => await api.post('/squads', data),
  update: async (id, data) => (await api.put(`/squads/${id}`, data)).data,
  delete: async (id) => await api.delete(`/squads/${id}`),
  join: async (id) => await api.post(`/squads/${id}/join`),
  leave: async (id) => await api.post(`/squads/${id}/leave`),
  apply: async (id, data) => (await api.post(`/squads/${id}/apply`, data)).data,
  reviewRequest: async (id, reqId, decision) => await api.post(`/squads/${id}/requests/${reqId}/review`, { decision }),
  updateMember: async (id, memberId, data) => await api.patch(`/squads/${id}/members/${memberId}`, data),
  removeMember: async (id, memberId) => await api.delete(`/squads/${id}/members/${memberId}`),
  invite: async (id, payload) => (await api.post(`/squads/${id}/invite`, payload)).data,
  postStandup: async (id, data) => await api.post(`/squads/${id}/standups`, data),
  getMessages: async (id) => (await api.get(`/squads/${id}/messages`)).data,
  sendMessage: async (id, text) => (await api.post(`/squads/${id}/messages`, { text })).data,
  addFile: async (id, fileData) => (await api.post(`/squads/${id}/files`, fileData)).data,
  deleteFile: async (id, fileId) => await api.delete(`/squads/${id}/files/${fileId}`),
  getFileDownloadUrl: (squadId, fileId) => `${API_BASE_URL}/squads/${squadId}/files/${fileId}/download`,
};
