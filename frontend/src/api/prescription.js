import apiClient from './client';

export const createPrescription = async (prescriptionData) => {
  const response = await apiClient.post('/prescriptions/', prescriptionData);
  return response.data;
};