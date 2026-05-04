import api from './axios';

export const getMe = () => api.get('/auth/me');
export const changePassword = (current_password, new_password) => 
  api.post(`/auth/change-password?current_password=${encodeURIComponent(current_password)}&new_password=${encodeURIComponent(new_password)}`);
export const resendVerification = () => api.post('/auth/resend-verification');
