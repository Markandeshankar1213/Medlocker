import apiClient from './client';

export const dispensePrescription = async (dispenseData) => {
  const response = await apiClient.post('/dispense', dispenseData);
  return response.data;
};