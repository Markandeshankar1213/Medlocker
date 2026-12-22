import apiClient from './client';

export const createPrescription = async (prescriptionData) => {
  const response = await apiClient.post('/prescriptions/', prescriptionData);
  return response.data;
};

export const verifyPrescriptionChain = async (patientId) => {
  const response = await apiClient.get(`/prescriptions/verify/${patientId}`);
  return response.data;
};
