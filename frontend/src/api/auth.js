import apiClient from './client';

export const loginUser = async (email, password) => {
  const response = await apiClient.post('/auth/login', { email, password });
  return response.data;
};

export const registerUser = async (userData) => {
  const response = await apiClient.post('/auth/register', userData);
  return response.data;
};
export const getCurrentUser = async () => {
  const response = await apiClient.get('/auth/me');
  return response.data;
};

export const updateMyProfile = async (profileData) => {
  const response = await apiClient.patch('/auth/me', profileData);
  return response.data;
};

export const resubmitVerification = async (payload) => {
  const response = await apiClient.post('/auth/verification/resubmit', payload);
  return response.data;
};

export const googleAuth = async (payload) => {
  const body = typeof payload === 'string' ? { credential: payload } : payload;
  const response = await apiClient.post('/auth/google', body);
  return response.data;
};

export const completeGoogleSignup = async (payload) => {
  const response = await apiClient.post('/auth/google/complete', payload);
  return response.data;
};
