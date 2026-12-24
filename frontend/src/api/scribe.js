import axios from 'axios';
import apiClient from './client';

// Strictly local-only client — NEVER sends audio or transcripts to any cloud API or attaches auth tokens.
const LOCAL_SCRIBE_URL = (import.meta.env.VITE_LOCAL_SCRIBE_URL || 'http://127.0.0.1:8010').replace(/\/$/, '');

const localClient = axios.create({
  baseURL: LOCAL_SCRIBE_URL,
  timeout: 180000
});

export const getLocalScribeUrl = () => LOCAL_SCRIBE_URL;

export const getScribeHealth = async () => {
  const response = await localClient.get('/health', { timeout: 4000 });
  return response.data;
};

export const runScribePipeline = async ({ audioBlob, filename, language, modelSize, llmModel, patientAllergies }) => {
  const formData = new FormData();
  formData.append('audio', audioBlob, filename || 'consultation.webm');
  formData.append('language', language || 'auto');
  formData.append('model_size', modelSize || 'small');
  formData.append('llm_model', llmModel || '');
  formData.append('patient_allergies', patientAllergies || '');

  const response = await localClient.post('/pipeline', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
  return response.data;
};

export const regenerateSoapNote = async ({ segments, language, llmModel, patientAllergies }) => {
  const response = await localClient.post('/summarize', {
    segments,
    language: language || 'auto',
    llm_model: llmModel || null,
    patient_allergies: patientAllergies || ''
  });
  return response.data;
};

/**
 * Optional Cloud Baseline summarization (text-only, explicit consent required).
 * Calls the authenticated MedLocker backend route using zero raw audio upload.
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

export const logScribeBenchmark = async (entry) => {
  const response = await localClient.post('/benchmark/log', entry);
  return response.data;
};

export const getScribeBenchmarkSummary = async () => {
  const response = await localClient.get('/benchmark/summary');
  return response.data;
};

export const getScribeBenchmarkLogs = async (limit = 25) => {
  const response = await localClient.get(`/benchmark/logs?limit=${limit}`);
  return response.data;
};
