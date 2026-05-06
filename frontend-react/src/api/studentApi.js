import api from './axios';

// ── FEED & OPPORTUNITIES ──────────────────────────────────────────────────────────────

export const getFeed = (params = {}) => api.get('/opportunities/feed', { params });
export const getOpportunityById = (source, id) => api.get(`/opportunities/${source}/${id}`);

// ── APPLICATIONS ─────────────────────────────────────────────────────────────────────────

export const applyToOpportunity = (data) => api.post('/applications/', data);
export const getMyApplications = () => api.get('/applications/my');

// ── STUDENT PROFILE ───────────────────────────────────────────────────────────────────

export const getStudentProfile = () => api.get('/students/profile');
export const createStudentProfile = (data) => api.post('/students/profile', data);
export const patchStudentProfile = (data) => api.patch('/students/profile', data);
export const uploadStudentPicture = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post('/students/profile/picture', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};

// ── CV ─────────────────────────────────────────────────────────────────────────────────

export const uploadCV = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post('/cv/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};
export const getCV = () => api.get('/cv/');
export const deleteCV = () => api.delete('/cv/');

// ── SKILLS ─────────────────────────────────────────────────────────────────────────────

export const addSkill = (name) => api.post('/skills/', null, { params: { name } });
export const getSkills = () => api.get('/skills/');
export const deleteSkill = (id) => api.delete(`/skills/${id}`);

// ── EXPERIENCE ────────────────────────────────────────────────────────────────────────

export const addExperience = (data) => api.post('/experience/', data);
export const getExperiences = () => api.get('/experience/');
export const updateExperience = (id, data) => api.patch(`/experience/${id}`, data);
export const deleteExperience = (id) => api.delete(`/experience/${id}`);

// ── SEARCH ────────────────────────────────────────────────────────────────────────────

export const searchCompanies = (name, page = 1, limit = 10) => 
  api.get('/students/search/companies', { params: { name, page, limit } });
export const searchStudents = (name, page = 1, limit = 10) => 
  api.get('/students/search/students', { params: { name, page, limit } });

// ── LEARNING HUB ──────────────────────────────────────────────────────────────────────

export const getLearningFields   = ()       => api.get('/learning/fields');
export const getLearningChildren = (nodeId) => api.get(`/learning/nodes/${nodeId}/children`);
export const getRoadmap          = (nodeId) => api.get(`/learning/nodes/${nodeId}/roadmap`);
export const getFullRoad         = (nodeId) => api.get(`/learning/nodes/${nodeId}/full-road`);
export const enrollInPath        = (nodeId) => api.post(`/learning/enroll/${nodeId}`);
export const unenrollFromPath    = (nodeId) => api.delete(`/learning/enroll/${nodeId}`);
export const getMyPaths          = ()       => api.get('/learning/my-paths');
export const markStepComplete    = (stepId) => api.post(`/learning/steps/${stepId}/complete`);
export const unmarkStepComplete  = (stepId) => api.delete(`/learning/steps/${stepId}/complete`);

// ── PROFILE PICTURE ───────────────────────────────────────────────────────────

export const uploadProfilePicture = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post('/students/profile/picture', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};