import apiClient from './client';

export const getPatientDetails = async (patientId) => {
  const response = await apiClient.get(`/patients/${patientId}`);
  return response.data;
};

export const getPatientQR = async (patientId) => {
  const response = await apiClient.get(`/patients/qr/${patientId}`);
  return response.data;
};

export const createPatientProfile = async (patientData) => {
  const response = await apiClient.post('/patients', patientData);
  return response.data;
};

export const getPatientSummary = async (patientId) => {
  const response = await apiClient.get(`/patients/${patientId}/summary`);
  return response.data;
};
export const getMyPatientProfile = async () => {
  const response = await apiClient.get('/patients/me');
  return response.data;
};
export const updatePatientProfile = async (data) => {
  const response = await apiClient.patch('/patients/me', data);
  return response.data;
};
export const lookupQR = async (qrString) => {
  const response = await apiClient.post('/patients/qr/lookup', { qr_string: qrString });
  return response.data;
};
export const createWalkInPatient = async (patientData) => {
  const response = await apiClient.post('/patients/walk-in', patientData);
  return response.data;
};