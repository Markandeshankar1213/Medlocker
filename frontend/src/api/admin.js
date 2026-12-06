import apiClient from './client';

export const getDiseaseStats = async () => {
  const response = await apiClient.get('/analytics/diseases');
  return response.data;
};

export const getGlobalSummary = async () => {
  const response = await apiClient.get('/analytics/summary');
  return response.data;
};