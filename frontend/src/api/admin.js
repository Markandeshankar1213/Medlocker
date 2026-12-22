import apiClient from './client';

export const getDiseaseStats = async () => {
  const response = await apiClient.get('/analytics/diseases');
  return response.data;
};

export const getGlobalSummary = async () => {
  const response = await apiClient.get('/analytics/summary');
  return response.data;
};

export const getVerifications = async (status = 'all') => {
  const response = await apiClient.get(`/auth/admin/verifications?status=${encodeURIComponent(status)}`);
  return response.data;
};

export const getVerificationDetail = async (userId) => {
  const response = await apiClient.get(`/auth/admin/verifications/${userId}`);
  return response.data;
};

export const reviewVerification = async (userId, payload) => {
  const response = await apiClient.patch(`/auth/admin/verifications/${userId}`, payload);
  return response.data;
};

export const getAuditLogs = async (group = 'all', limit = 100) => {
  const response = await apiClient.get(
    `/analytics/audit-logs?group=${encodeURIComponent(group)}&limit=${limit}`
  );
  return response.data;
};