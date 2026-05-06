import api from './axios';

export const getCompanyProfile    = ()         => api.get('/company/profile');
export const createCompanyProfile = (data)     => api.post('/company/profile', data);
export const patchCompanyProfile  = (data)     => api.patch('/company/profile', data);
export const uploadCompanyPicture = (file) => {
  const form = new FormData(); form.append('file', file);
  return api.post('/company/profile/picture', form, { headers: { 'Content-Type': 'multipart/form-data' } });
};

export const getMyOpportunities      = (page = 1)    => api.get('/company/opportunities', { params: { page, limit: 20 } });
export const createOpportunity       = (data)         => api.post('/company/opportunities', data);
export const updateOpportunity       = (id, data)     => api.patch(`/company/opportunities/${id}`, data);
export const deleteOpportunity       = (id)           => api.delete(`/company/opportunities/${id}`);
export const toggleOpportunityStatus = (id, is_open)  => api.patch(`/company/opportunities/${id}/status`, null, { params: { is_open } });

export const getApplicants           = (oppId, page=1) => api.get(`/company/opportunities/${oppId}/applicants`, { params: { page } });
export const updateApplicationStatus = (appId, status) => api.patch(`/company/applications/${appId}/status`, null, { params: { status } });

export const searchStudents          = (name, page=1) => api.get('/company/search/students', { params: { name, page } });
export const searchCompanies         = (name, page=1) => api.get('/company/search/companies', { params: { name, page } });
export const getStudentById          = (id) => api.get(`/company/students/${id}`);
export const getCompanyById          = (id)           => api.get(`/company/${id}`);
export const getCompanyOpportunitiesById = (companyId, page=1, limit=50) => api.get(`/company/${companyId}/opportunities`, { params: { page, limit } });
