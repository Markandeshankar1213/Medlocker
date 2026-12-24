import { useCallback, useEffect, useRef, useState } from 'react';
import {
  X,
  Mic,
  Square,
  Upload,
  ShieldCheck,
  WifiOff,
  RefreshCw,
  FileText,
  Sparkles,
  AlertTriangle,
  Star,
  Cpu,
  BarChart3,
  CheckCircle2,
  UserRound,
  Stethoscope
} from 'lucide-react';
import {
  getScribeHealth,
  runScribePipeline,
  regenerateSoapNote,
  logScribeBenchmark,
  getScribeBenchmarkSummary,
  getScribeBenchmarkLogs
} from '../api/scribe';

const formatDuration = (sec) => {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
};

const AmbientScribeModal = ({ isOpen, onClose, patient, onApplyNote }) => {
  const [activeTab, setActiveTab] = useState('record'); // record | review | benchmarks
  const [health, setHealth] = useState(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  // Privacy & config
  const [consentGiven, setConsentGiven] = useState(false);
  const [language, setLanguage] = useState('auto'); // auto | en | hi
  const [modelSize, setModelSize] = useState('small');
  const [llmModel, setLlmModel] = useState('');

  // Recording / processing
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');

  // Results
  const [segments, setSegments] = useState([]);
  const [affirmedTerms, setAffirmedTerms] = useState([]);
  const [negatedTerms, setNegatedTerms] = useState([]);
  const [soapNote, setSoapNote] = useState(null);
  const [telemetry, setTelemetry] = useState(null);
  const [rating, setRating] = useState(0);
  const [benchmarkSaved, setBenchmarkSaved] = useState(false);
  const [originalDraftText, setOriginalDraftText] = useState('');

  // Research benchmark history
  const [benchSummary, setBenchSummary] = useState(null);
  const [benchLogs, setBenchLogs] = useState([]);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const fileInputRef = useRef(null);

  const checkEngine = useCallback(async () => {
    setCheckingHealth(true);
    try {
      const data = await getScribeHealth();
      setHealth(data);
      const rec = language === 'hi' ? data.recommended_llm_hi : data.recommended_llm_en;
      if (rec && !llmModel) {
        setLlmModel(rec);
      }
    } catch {
      setHealth(null);
    } finally {
      setCheckingHealth(false);
    }
  }, [language, llmModel]);

  const loadBenchmarks = useCallback(async () => {
    try {
      const [sum, logs] = await Promise.all([
        getScribeBenchmarkSummary(),
        getScribeBenchmarkLogs(20)
      ]);
      setBenchSummary(sum);
      setBenchLogs(logs.items || []);
    } catch {
      // Engine offline
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    checkEngine();
  }, [isOpen, checkEngine]);

  useEffect(() => {
    if (isOpen && activeTab === 'benchmarks' && health) {
      loadBenchmarks();
    }
  }, [isOpen, activeTab, health, loadBenchmarks]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  if (!isOpen) return null;

  const isOnline = Boolean(health?.status === 'ok');

  const processAudioBlob = async (blob, filename) => {
    setProcessing(true);
    setError('');
    setWarning('');
    setBenchmarkSaved(false);
    try {
      const result = await runScribePipeline({
        audioBlob: blob,
        filename,
        language,
        modelSize,
        llmModel,
        patientAllergies: patient?.allergies || ''
      });
      setSegments(result.segments || []);
      setAffirmedTerms(result.affirmed_terms || []);
      setNegatedTerms(result.negated_terms || []);
      setSoapNote(result.soap_note || null);
      setTelemetry(result.telemetry || null);
      setOriginalDraftText(JSON.stringify(result.soap_note || {}));
      if (result.warning) setWarning(result.warning);
      setActiveTab('review');
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          'Local Scribe processing failed. Check that local_scribe/start_scribe.ps1 is running.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const startRecording = async () => {
    if (!consentGiven) {
      setError('Please confirm patient consent before recording.');
      return;
    }
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size > 0) {
          processAudioBlob(blob, 'consultation.webm');
        }
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecordSeconds(0);
      setRecording(true);
      timerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError('Microphone permission denied or unavailable. You can also upload an audio file.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!consentGiven) {
      setError('Please confirm patient consent before uploading consultation audio.');
      return;
    }
    processAudioBlob(file, file.name);
  };

  const toggleSpeaker = (idx) => {
    setSegments((prev) =>
      prev.map((seg, i) =>
        i === idx ? { ...seg, speaker: seg.speaker === 'Doctor' ? 'Patient' : 'Doctor' } : seg
      )
    );
  };

  const updateSegmentText = (idx, text) => {
    setSegments((prev) => prev.map((seg, i) => (i === idx ? { ...seg, text } : seg)));
  };

  const handleRegenerateSoap = async () => {
    if (!segments.length) return;
    setRegenerating(true);
    setError('');
    setWarning('');
    try {
      const res = await regenerateSoapNote({
        segments,
        language,
        llmModel,
        patientAllergies: patient?.allergies || ''
      });
      setSoapNote(res.soap_note);
      setAffirmedTerms(res.affirmed_terms || []);
      setNegatedTerms(res.negated_terms || []);
      if (res.warning) setWarning(res.warning);
      setTelemetry((prev) => ({
        ...(prev || {}),
        llm_latency_s: res.llm_latency_s,
        peak_ram_mb: Math.max(prev?.peak_ram_mb || 0, res.peak_ram_mb || 0),
        generation_engine: res.soap_note?.generation_engine
      }));
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to regenerate SOAP note locally.');
    } finally {
      setRegenerating(false);
    }
  };

  const handleSaveBenchmark = async () => {
    if (!telemetry) return;
    const editedText = JSON.stringify(soapNote || {});
    const roughDiff = Math.abs(editedText.length - originalDraftText.length);
    try {
      await logScribeBenchmark({
        model_size: telemetry.model_size || modelSize,
        llm_model: telemetry.generation_engine || llmModel || 'offline-rule-fallback',
        language,
        device: telemetry.device || 'cpu',
        audio_duration_s: Number(telemetry.audio_duration_s || 0),
        stt_latency_s: Number(telemetry.stt_latency_s || 0),
        llm_latency_s: Number(telemetry.llm_latency_s || 0),
        rtf: Number(telemetry.rtf || 0),
        peak_ram_mb: Number(telemetry.peak_ram_mb || 0),
        negations_detected: negatedTerms.length,
        clinician_rating: rating || null,
        edit_distance_chars: roughDiff,
        notes: ''
      });
      setBenchmarkSaved(true);
    } catch {
      setError('Could not save benchmark locally.');
    }
  };

  const handleApplyToRx = () => {
    if (!soapNote) return;
    onApplyNote?.({
      diagnosis: soapNote.diagnosis || '',
      medicines: (soapNote.medicines || []).map((m) => ({
        medicine: m.medicine || '',
        dosage: m.dosage || '1-0-1 After Food',
        duration: m.duration || '5 days',
        quantity: m.quantity || '10 tabs'
      })),
      negatedFindings: soapNote.negated_findings || [],
      soapNote
    });
    onClose?.();
  };

  const availableOllamaModels = health?.ollama?.models || [];
  const gpuLabel = health?.system?.gpu?.cuda_available
    ? `${health.system.gpu.gpu_name} (${Math.round(health.system.gpu.vram_total_mb / 1024)}GB VRAM)`
    : `CPU (${health?.system?.cpu_count || '?'} threads)`;

  return (
    <div className="modal-overlay-glass z-[70]" onClick={onClose}>
      <div
        className="modal-glass max-w-4xl p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3 min-w-0">
            <div className="icon-container-blue flex-shrink-0">
              <Mic className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                  Ambient Clinical Scribe
                </h2>
                <span className="badge-glass-success text-[11px]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  On-Device • Zero Cloud
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                {patient?.full_name ? `Consultation with ${patient.full_name} • ` : ''}
                Audio &amp; text never leave this computer
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close ambient scribe"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Engine Status Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          {isOnline ? (
            <div className="flex flex-wrap items-center gap-3 text-slate-700">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Local Engine Connected
              </span>
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Cpu className="w-3.5 h-3.5" />
                {gpuLabel}
              </span>
              <span className="text-slate-500">
                RAM: {health?.system?.ram_total_gb} GB
              </span>
              <span className={health?.ollama?.reachable ? 'text-blue-700 font-medium' : 'text-amber-700'}>
                {health?.ollama?.reachable
                  ? `Local LLM: ${availableOllamaModels.length} model(s)`
                  : 'Ollama offline (rule fallback ready)'}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-amber-800">
              <WifiOff className="w-4 h-4 flex-shrink-0 text-amber-600" />
              <span>
                Local engine offline. Run{' '}
                <code className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-mono text-[11px]">
                  local_scribe\start_scribe.ps1
                </code>{' '}
                to enable offline speech processing.
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={checkEngine}
            disabled={checkingHealth}
            className="btn-glass py-1 px-2.5 text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 mt-4">
          {[
            { id: 'record', label: '1. Record Audio', icon: Mic },
            { id: 'review', label: '2. Transcript & SOAP', icon: FileText },
            { id: 'benchmarks', label: '3. Research Metrics', icon: BarChart3 }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#0f62fe] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {warning && (
          <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 text-amber-600" />
            <span>{warning}</span>
          </div>
        )}

        {/* TAB 1: RECORD / UPLOAD */}
        {activeTab === 'record' && (
          <div className="mt-5 space-y-5">
            {/* Language & Model Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Consultation Language
                </label>
                <select
                  className="select-glass py-2.5 text-sm"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  <option value="auto">Auto (Hindi / English / Hinglish)</option>
                  <option value="en">English</option>
                  <option value="hi">Hindi (हिन्दी)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  On-Device Speech Model
                </label>
                <select
                  className="select-glass py-2.5 text-sm"
                  value={modelSize}
                  onChange={(e) => setModelSize(e.target.value)}
                >
                  <option value="tiny">Tiny (fastest, lowest RAM)</option>
                  <option value="base">Base (balanced fast)</option>
                  <option value="small">Small (recommended HI + EN)</option>
                  <option value="medium">Medium (highest accuracy)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Local Summary Model
                </label>
                <select
                  className="select-glass py-2.5 text-sm"
                  value={llmModel}
                  onChange={(e) => setLlmModel(e.target.value)}
                >
                  <option value="">Auto (Best local model)</option>
                  {availableOllamaModels.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Patient Consent Checkbox */}
            <label className="flex items-start gap-3 p-4 rounded-xl bg-blue-50 border border-blue-200 cursor-pointer">
              <input
                type="checkbox"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0f62fe]"
              />
              <span className="text-xs sm:text-sm text-slate-800 leading-snug">
                <strong>Patient Consent Confirmed:</strong> I have informed the patient that this consultation will be transcribed and summarized <strong>locally on this device only</strong> — no audio or text is uploaded to the cloud.
              </span>
            </label>

            {/* Recorder Box */}
            <div className="p-6 sm:p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-4">
              {processing ? (
                <div className="py-6 space-y-3">
                  <div className="w-12 h-12 rounded-full border-3 border-slate-200 border-t-[#0f62fe] animate-spin mx-auto" />
                  <p className="font-semibold text-slate-900">
                    Processing on-device ({modelSize})...
                  </p>
                  <p className="text-xs text-slate-500">
                    Transcribing • Attributing speakers • Checking negations • Generating SOAP note
                  </p>
                </div>
              ) : (
                <>
                  <div
                    className={`w-16 h-16 rounded-full mx-auto flex items-center justify-center transition-all ${
                      recording
                        ? 'bg-red-100 text-red-600 ring-8 ring-red-50 animate-pulse'
                        : 'bg-blue-50 text-[#0f62fe] border border-blue-200'
                    }`}
                  >
                    <Mic className="w-8 h-8" />
                  </div>

                  {recording ? (
                    <div className="space-y-3">
                      <p className="text-2xl font-mono font-bold text-red-600">
                        {formatDuration(recordSeconds)}
                      </p>
                      <p className="text-xs text-slate-500">
                        Listening locally... Speak naturally in Hindi, English, or Hinglish.
                      </p>
                      <button
                        type="button"
                        onClick={stopRecording}
                        className="btn-glass-danger px-6 py-3"
                      >
                        <Square className="w-4 h-4 fill-current" />
                        Stop &amp; Summarize Locally
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                      <button
                        type="button"
                        disabled={!isOnline}
                        onClick={startRecording}
                        className="btn-glass-primary px-6 py-3 w-full sm:w-auto"
                      >
                        <Mic className="w-4 h-4" />
                        Start Live Recording
                      </button>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="audio/*,.wav,.mp3,.m4a,.webm,.ogg"
                        className="hidden"
                        onChange={handleFileUpload}
                      />
                      <button
                        type="button"
                        disabled={!isOnline}
                        onClick={() => fileInputRef.current?.click()}
                        className="btn-glass px-5 py-3 w-full sm:w-auto"
                      >
                        <Upload className="w-4 h-4" />
                        Upload Audio File
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: TRANSCRIPT & SOAP */}
        {activeTab === 'review' && (
          <div className="mt-5 space-y-5">
            {!soapNote && segments.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <FileText className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                <p className="text-sm">Record or upload a consultation audio first.</p>
              </div>
            ) : (
              <>
                {/* Telemetry Strip */}
                {telemetry && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="text-sm font-bold text-slate-900">{telemetry.rtf ?? '—'}x</p>
                      <p className="text-[11px] text-slate-500">RTF (Lower = Faster)</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="text-sm font-bold text-slate-900">
                        {telemetry.stt_latency_s ?? '—'}s / {telemetry.llm_latency_s ?? '—'}s
                      </p>
                      <p className="text-[11px] text-slate-500">STT / LLM Time</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="text-sm font-bold text-slate-900">{telemetry.peak_ram_mb ?? '—'} MB</p>
                      <p className="text-[11px] text-slate-500">Process RAM</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="text-xs font-bold text-emerald-700 truncate">
                        {telemetry.device || 'cpu'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {telemetry.generation_engine || 'local'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Negation & Affirmed Term Badges */}
                {(negatedTerms.length > 0 || affirmedTerms.length > 0) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 mb-1.5">
                        Detected Symptoms / Conditions
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {affirmedTerms.length ? (
                          affirmedTerms.map((t) => (
                            <span
                              key={t.term}
                              className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-xs font-medium text-emerald-800 capitalize"
                            >
                              {t.term}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-slate-500">None</span>
                        )}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800 mb-1.5">
                        Negated / Ruled Out (Safety Guard)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {negatedTerms.length ? (
                          negatedTerms.map((t) => (
                            <span
                              key={t.term}
                              title={`Evidence: "${t.evidence}"`}
                              className="px-2 py-0.5 rounded-full bg-white border border-amber-300 text-xs font-semibold text-amber-800 capitalize"
                            >
                              ✕ {t.term}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-slate-500">No negations detected</span>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Split View: Transcript + SOAP */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Transcript */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">
                        Speaker-Tagged Transcript
                      </h3>
                      <button
                        type="button"
                        onClick={handleRegenerateSoap}
                        disabled={regenerating}
                        className="btn-glass py-1 px-2.5 text-xs"
                      >
                        <Sparkles className={`w-3.5 h-3.5 ${regenerating ? 'animate-pulse' : ''}`} />
                        {regenerating ? 'Updating...' : 'Re-run SOAP'}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Click Doctor/Patient badge to flip speaker attribution or edit text before re-running.
                    </p>
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {segments.map((seg, idx) => (
                        <div
                          key={seg.id || idx}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => toggleSpeaker(idx)}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                seg.speaker === 'Doctor'
                                  ? 'bg-blue-50 border-blue-200 text-blue-700'
                                  : 'bg-teal-50 border-teal-200 text-teal-700'
                              }`}
                            >
                              {seg.speaker === 'Doctor' ? (
                                <Stethoscope className="w-3 h-3" />
                              ) : (
                                <UserRound className="w-3 h-3" />
                              )}
                              {seg.speaker}
                            </button>
                            <span className="text-[10px] font-mono text-slate-400">
                              {seg.start}s – {seg.end}s
                            </span>
                          </div>
                          <textarea
                            rows={2}
                            value={seg.text}
                            onChange={(e) => updateSegmentText(idx, e.target.value)}
                            className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg p-2 outline-none focus:border-[#0f62fe]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* SOAP Note */}
                  {soapNote && (
                    <div className="space-y-2.5">
                      <h3 className="text-sm font-bold text-slate-900">
                        Draft SOAP Note (Editable)
                      </h3>
                      {[
                        { key: 'subjective', label: 'S — Subjective' },
                        { key: 'objective', label: 'O — Objective' },
                        { key: 'assessment', label: 'A — Assessment' },
                        { key: 'plan', label: 'P — Plan' }
                      ].map((sec) => (
                        <div key={sec.key}>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {sec.label}
                          </label>
                          <textarea
                            rows={2}
                            value={soapNote[sec.key] || ''}
                            onChange={(e) =>
                              setSoapNote((prev) => ({ ...prev, [sec.key]: e.target.value }))
                            }
                            className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-xl p-2 outline-none focus:border-[#0f62fe]"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Extracted Rx Summary */}
                {soapNote && (
                  <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                          Ready to Auto-Fill Prescription
                        </p>
                        <p className="text-sm font-bold text-slate-900">
                          Diagnosis: {soapNote.diagnosis || '—'}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-slate-600">
                        {(soapNote.medicines || []).length} medicine(s) extracted
                      </span>
                    </div>
                    {(soapNote.medicines || []).length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {soapNote.medicines.map((m, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-xs text-slate-800"
                          >
                            <strong>{m.medicine}</strong> • {m.dosage} • {m.duration}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Clinician Rating + Actions */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-600">Rate draft:</span>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          className="p-0.5"
                          aria-label={`Rate ${star} stars`}
                        >
                          <Star
                            className={`w-4 h-4 ${
                              star <= rating
                                ? 'text-amber-500 fill-amber-400'
                                : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveBenchmark}
                      disabled={benchmarkSaved || !telemetry}
                      className="btn-glass py-1 px-2.5 text-xs ml-1"
                    >
                      {benchmarkSaved ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          Logged
                        </>
                      ) : (
                        'Log Benchmark'
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleApplyToRx}
                    disabled={!soapNote}
                    className="btn-glass-primary py-2.5 px-5 text-sm"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Auto-Fill Prescription Form
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: RESEARCH BENCHMARKS */}
        {activeTab === 'benchmarks' && (
          <div className="mt-5 space-y-4">
            {!isOnline ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                Connect the local scribe engine to view saved offline benchmark logs.
              </p>
            ) : !benchSummary || benchSummary.total_runs === 0 ? (
              <div className="py-10 text-center text-slate-400">
                <BarChart3 className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                <p className="text-sm">No benchmark runs logged yet.</p>
                <p className="text-xs mt-1">Process a consultation and click “Log Benchmark”.</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xl font-bold text-slate-900">{benchSummary.total_runs}</p>
                    <p className="text-[11px] text-slate-500">Total Runs</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xl font-bold text-[#0f62fe]">{benchSummary.avg_rtf ?? '—'}x</p>
                    <p className="text-[11px] text-slate-500">Avg RTF</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xl font-bold text-slate-900">
                      {benchSummary.avg_peak_ram_mb ?? '—'} MB
                    </p>
                    <p className="text-[11px] text-slate-500">Avg RAM</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xl font-bold text-amber-600">
                      {benchSummary.avg_clinician_rating ?? '—'}
                    </p>
                    <p className="text-[11px] text-slate-500">Avg Usability (1-5)</p>
                  </div>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2">Whisper</th>
                        <th className="px-3 py-2">LLM</th>
                        <th className="px-3 py-2">Lang</th>
                        <th className="px-3 py-2">Device</th>
                        <th className="px-3 py-2">RTF</th>
                        <th className="px-3 py-2">Negations</th>
                        <th className="px-3 py-2">Rating</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {benchLogs.map((log, i) => (
                        <tr key={i} className="text-slate-700">
                          <td className="px-3 py-2 font-medium">{log.model_size}</td>
                          <td className="px-3 py-2 truncate max-w-[140px]">{log.llm_model}</td>
                          <td className="px-3 py-2 uppercase">{log.language}</td>
                          <td className="px-3 py-2">{log.device}</td>
                          <td className="px-3 py-2">{log.rtf}x</td>
                          <td className="px-3 py-2">{log.negations_detected}</td>
                          <td className="px-3 py-2">{log.clinician_rating || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AmbientScribeModal;
