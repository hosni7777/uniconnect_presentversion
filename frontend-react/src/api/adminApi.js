import api from './axios';

export const adminApi = {
  // Scraper
  triggerScrape: () => api.post('/admin/scrape/trigger'),
  stopScrape: () => api.post('/admin/scrape/stop'),

  // Companies
  getPendingCompanies: () => api.get('/admin/companies/pending'),
  approveCompany: (companyId) => api.patch(`/admin/companies/${companyId}/approve`),
  rejectCompany: (companyId) => api.patch(`/admin/companies/${companyId}/reject`),
  getAllCompanies: (page = 1, limit = 10, search = null, field = null, isApproved = null) =>
    api.get('/admin/companies', { params: { page, limit, search, field, is_approved: isApproved } }),
  getCompaniesCount: (search = null, field = null, isApproved = null) =>
    api.get('/admin/companies/count', { params: { search, field, is_approved: isApproved } }),
  createCompany: (data) => api.post('/admin/companies', data),
  updateCompany: (companyId, data) => api.patch(`/admin/companies/${companyId}`, data),
  deleteCompany: (companyId) => api.delete(`/admin/companies/${companyId}`),

  // Students
  getAllStudents: (page = 1, limit = 10, search = null, field = null) =>
    api.get('/admin/students', { params: { page, limit, search, field } }),
  getStudentsCount: (search = null, field = null) =>
    api.get('/admin/students/count', { params: { search, field } }),
  updateStudent: (studentId, data) => api.patch(`/admin/students/${studentId}`, data),
  deleteStudent: (studentId) => api.delete(`/admin/students/${studentId}`),

  // Users
  getAllUsers: (page = 1, limit = 10) => api.get('/admin/users', { params: { page, limit } }),
  deleteUser: (userId) => api.delete(`/admin/users/${userId}`),

  // Platform Opportunities
  getAllPlatformOpportunities: (page = 1, limit = 10) => api.get('/admin/platform-opportunities', { params: { page, limit } }),
  postPlatformOpportunity: (data) => api.post('/admin/platform-opportunities', data),
  deletePlatformOpportunity: (id) => api.delete(`/admin/platform-opportunities/${id}`),
  togglePlatformOpportunityStatus: (id, isOpen) => api.patch(`/admin/platform-opportunities/${id}/status`, null, { params: { is_open: isOpen } }),

  // Learning Hub — Skills Library
  getSkills: () => api.get('/admin/learning/skills'),
  createSkill: (data) => api.post('/admin/learning/skills', data),
  deleteSkill: (id) => api.delete(`/admin/learning/skills/${id}`),

  // Learning Hub — Nodes
  getNodes: () => api.get('/admin/learning/nodes'),
  createNode: (data) => api.post('/admin/learning/nodes', data),
  updateNode: (id, data) => api.patch(`/admin/learning/nodes/${id}`, data),
  deleteNode: (id) => api.delete(`/admin/learning/nodes/${id}`),

  // Learning Hub — Steps
  getStepsForNode: (nodeId) => api.get(`/admin/learning/steps/${nodeId}`),
  createStep: (data) => api.post('/admin/learning/steps', data),
  updateStep: (id, data) => api.patch(`/admin/learning/steps/${id}`, data),
  deleteStep: (id) => api.delete(`/admin/learning/steps/${id}`),

  // Learning Hub — Resources
  getResourcesForStep: (stepId) => api.get(`/admin/learning/resources/${stepId}`),
  createResource: (data) => api.post('/admin/learning/resources', data),
  deleteResource: (id) => api.delete(`/admin/learning/resources/${id}`),

  // Learning Hub — Node Resources (new system)
  getNodeResources:    (nodeId) => api.get(`/admin/learning/node-resources/${nodeId}`),
  createNodeResource:  (data)   => api.post('/admin/learning/node-resources', data),
  deleteNodeResource:  (id)     => api.delete(`/admin/learning/node-resources/${id}`),

  // Learning Hub — Install Defaults
  installDefaults: () => api.post('/admin/learning/install-defaults'),
  fixDb: () => api.post('/admin/learning/fix-db')
};

