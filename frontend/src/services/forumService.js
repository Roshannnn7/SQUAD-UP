import api from './api';

export const forumService = {
  getAll: async (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return await api.get(`/forum${q ? `?${q}` : ''}`);
  },
  getById: async (id) => (await api.get(`/forum/${id}`)).data,
  create: async (data) => await api.post('/forum', data),
  reply: async (threadId, body) => await api.post(`/forum/${threadId}/reply`, { body }),
  upvoteThread: async (threadId) => (await api.patch(`/forum/${threadId}/upvote`)).data,
  upvoteReply: async (threadId, replyId) => (await api.patch(`/forum/${threadId}/replies/${replyId}/upvote`)).data,
  acceptReply: async (threadId, replyId) => await api.patch(`/forum/${threadId}/replies/${replyId}/accept`),
  deleteThread: async (threadId) => await api.delete(`/forum/${threadId}`),
};
