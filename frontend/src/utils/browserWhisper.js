/**
 * In-Browser On-Device Whisper Speech-to-Text powered by @huggingface/transformers.
 * Runs 100% locally inside the user's browser (zero Python, zero server, zero cloud audio upload).
 * Model weights are downloaded once and cached automatically in browser Cache Storage for offline reuse.
 */

const MODEL_IDS = {
  tiny: 'Xenova/whisper-tiny',
  base: 'Xenova/whisper-base'
};

const pipelineCache = new Map();

/**
 * Decode any browser-supported audio Blob/File into a mono 16kHz Float32Array for Whisper.
 */
export const decodeAudioTo16kMono = async (audioBlob) => {
  const arrayBuffer = await audioBlob.arrayBuffer();
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Web Audio API is not supported in this browser.');
  }

  const decodeCtx = new AudioCtx();
  let audioBuffer;
  try {
    audioBuffer = await decodeCtx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    await decodeCtx.close().catch(() => {});
  }

  const durationSec = audioBuffer.duration || 0;
  const targetSampleRate = 16000;
  const offlineLen = Math.max(1, Math.ceil(durationSec * targetSampleRate));
  const offlineCtx = new OfflineAudioContext(1, offlineLen, targetSampleRate);
  const source = offlineCtx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(offlineCtx.destination);
  source.start(0);

  const rendered = await offlineCtx.startRendering();
  return {
    samples: rendered.getChannelData(0),
    durationSec: Number(durationSec.toFixed(2))
  };
};

const loadTranscriber = async (modelSize = 'tiny', onProgress) => {
  const size = modelSize === 'base' ? 'base' : 'tiny';
  if (pipelineCache.has(size)) {
    return pipelineCache.get(size);
  }

  const modelId = MODEL_IDS[size];
  const { pipeline, env } = await import('@huggingface/transformers');
  env.allowLocalModels = false;
  env.useBrowserCache = true;

  // Use WASM by default for universal reliability across Windows/Android/iOS/desktop browsers
  const transcriber = await pipeline('automatic-speech-recognition', modelId, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (info) => {
      if (info?.status === 'progress' && typeof info.progress === 'number') {
        onProgress?.({
          stage: 'loading-model',
          file: info.file || '',
          progress: Math.round(info.progress)
        });
      }
    }
  });

  pipelineCache.set(size, transcriber);
  return transcriber;
};

/**
 * Transcribe an audio Blob/File completely on-device inside the browser.
 */
export const transcribeInBrowser = async ({
  audioBlob,
  language = 'auto',
  modelSize = 'tiny',
  onProgress
}) => {
  const tLoadStart = performance.now();
  onProgress?.({ stage: 'decoding', progress: 0 });
  const { samples, durationSec } = await decodeAudioTo16kMono(audioBlob);

  onProgress?.({ stage: 'loading-model', progress: 0 });
  const transcriber = await loadTranscriber(modelSize, onProgress);
  const loadSec = (performance.now() - tLoadStart) / 1000;

  onProgress?.({ stage: 'transcribing', progress: 100 });
  const tInferStart = performance.now();

  const options = {
    chunk_length_s: 25,
    stride_length_s: 5,
    return_timestamps: true,
    task: 'transcribe'
  };
  if (language === 'en') options.language = 'english';
  else if (language === 'hi') options.language = 'hindi';

  const result = await transcriber(samples, options);
  const inferSec = (performance.now() - tInferStart) / 1000;
  const rtf = durationSec > 0 ? Number((inferSec / durationSec).toFixed(3)) : 0;

  const chunks = Array.isArray(result?.chunks) && result.chunks.length > 0
    ? result.chunks
        .filter((c) => c?.text && String(c.text).trim())
        .map((c) => ({
          start: Number((c.timestamp?.[0] ?? 0).toFixed(2)),
          end: Number((c.timestamp?.[1] ?? durationSec).toFixed(2)),
          text: String(c.text).trim()
        }))
    : String(result?.text || '').trim()
      ? [{ start: 0, end: durationSec, text: String(result.text).trim() }]
      : [];

  return {
    text: String(result?.text || '').trim(),
    segments: chunks,
    telemetry: {
      audio_duration_s: durationSec,
      model_size: `browser-${modelSize === 'base' ? 'base' : 'tiny'}`,
      device: 'browser (wasm q8)',
      model_load_s: Number(loadSec.toFixed(2)),
      stt_latency_s: Number(inferSec.toFixed(2)),
      rtf,
      peak_ram_mb:
        typeof performance !== 'undefined' && performance.memory?.usedJSHeapSize
          ? Number((performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1))
          : 0,
      cloud_exposure: false
    }
  };
};
