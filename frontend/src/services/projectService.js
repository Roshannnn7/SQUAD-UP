import api, { API_BASE_URL } from './api';

export const projectService = {
  getAll: async () => (await api.get('/projects')).data,
  getBySquad: async (squadId) => (await api.get(`/projects/squad/${squadId}`)).data,
  getById: async (id) => (await api.get(`/projects/${id}`)).data,
  create: async (data) => await api.post('/projects', data),
  update: async (id, data) => (await api.put(`/projects/${id}`, data)).data,
  remove: async (id) => await api.delete(`/projects/${id}`),
  addTask: async (projectId, data) => (await api.post(`/projects/${projectId}/tasks`, data)).data,
  updateTask: async (projectId, taskId, data) => (await api.put(`/projects/${projectId}/tasks/${taskId}`, data)).data,
  moveTask: async (projectId, taskId, toColumn) => await api.patch(`/projects/${projectId}/tasks/${taskId}/move`, { toColumn }),
  addTaskComment: async (projectId, taskId, body) => (await api.post(`/projects/${projectId}/tasks/${taskId}/comments`, { body })).data,
  deleteTask: async (projectId, taskId) => (await api.delete(`/projects/${projectId}/tasks/${taskId}`)).data,

  // Git Repository & Collaboration
  getRepo: async (projectId, branch) => {
    const q = branch ? `?branch=${encodeURIComponent(branch)}` : '';
    return (await api.get(`/projects/${projectId}/repo${q}`)).data;
  },
  updateRepoSettings: async (projectId, data) => (await api.put(`/projects/${projectId}/repo/settings`, data)).data,
  syncGitHub: async (projectId, githubUrl) => (await api.post(`/projects/${projectId}/repo/github-sync`, { githubUrl })).data,
  createBranch: async (projectId, data) => (await api.post(`/projects/${projectId}/repo/branches`, data)).data,
  commitFiles: async (projectId, data) => await api.post(`/projects/${projectId}/repo/commit`, data),
  getDiff: async (projectId, source, target) => (
    await api.get(`/projects/${projectId}/repo/diff?source=${encodeURIComponent(source)}&target=${encodeURIComponent(target)}`)
  ).data,
  createPullRequest: async (projectId, data) => await api.post(`/projects/${projectId}/repo/pull-requests`, data),
  commentPullRequest: async (projectId, prId, body, filePath = '') => (
    await api.post(`/projects/${projectId}/repo/pull-requests/${prId}/comments`, { body, filePath })
  ).data,
  approvePullRequest: async (projectId, prId) => (
    await api.patch(`/projects/${projectId}/repo/pull-requests/${prId}/approve`)
  ).data,
  mergePullRequest: async (projectId, prId) => await api.post(`/projects/${projectId}/repo/pull-requests/${prId}/merge`),
  getZipDownloadUrl: (projectId, branch = 'main') => `${API_BASE_URL}/projects/${projectId}/repo/download?branch=${encodeURIComponent(branch)}`,
};
