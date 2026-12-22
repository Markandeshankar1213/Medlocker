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
