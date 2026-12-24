import apiClient from './client';

/**
 * Optional Cloud Baseline summarization (text-only, explicit consent required).
 * Calls the authenticated MedLocker backend route — zero raw audio is ever uploaded.
 */
export const runCloudBaselineSummarize = async ({ segments, language, patientAllergies, cloudConsent }) => {
  const response = await apiClient.post('/scribe/cloud-summarize', {
    segments: (segments || []).map((s) => ({ speaker: s.speaker || 'Speaker', text: s.text || '' })),
    language: language || 'auto',
    patient_allergies: patientAllergies || '',
    cloud_consent: Boolean(cloudConsent)
  });
  return response.data;
};
