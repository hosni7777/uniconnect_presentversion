import api from './axios';

export const getMe              = ()                          => api.get('/auth/me');
export const resendVerification = ()                          => api.post('/auth/resend-verification');
export const changePassword     = (current_password, new_password) =>
  api.post('/auth/change-password', { current_password, new_password });
export const forgotPassword     = (email)                     =>
  api.post('/auth/forgot-password', { email });
export const resetPassword      = (token, new_password)       =>
  api.post('/auth/reset-password', { token, new_password });
