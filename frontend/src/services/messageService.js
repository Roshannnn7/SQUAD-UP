import api from './api';

export const messageService = {
  getConversations: async () => (await api.get('/messages/conversations')).data,
  startConversation: async (recipientId) => (await api.post('/messages/conversations', { recipientId })).data,
  getMessages: async (convId) => (await api.get(`/messages/conversations/${convId}`)).data,
  sendMessage: async (convId, text) => (await api.post(`/messages/conversations/${convId}`, { text })).data,
};
