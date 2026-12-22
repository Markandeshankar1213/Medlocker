import { useState, useEffect, useCallback } from 'react';
import {
  X,
  ShieldCheck,
  ShieldAlert,
  Link2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  FileText
} from 'lucide-react';
import { verifyPrescriptionChain } from '../api/prescription';

const shortHash = (hash) => {
  if (!hash) return '—';
  if (hash === 'GENESIS') return 'GENESIS';
  return hash.length > 20 ? `${hash.slice(0, 12)}…${hash.slice(-6)}` : hash;
};

/**
 * Interactive cryptographic SHA-256 hash-chain verifier modal.
 * Recomputes every link in a patient's prescription history on the backend.
 */
const ChainVerifyModal = ({ isOpen, onClose, patientId, patientName }) => {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runVerify = useCallback(async () => {
    if (!patientId) return;
    setLoading(true);
    setError('');
    try {
      const data = await verifyPrescriptionChain(patientId);
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to verify hash chain.');
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    if (isOpen && patientId) {
      runVerify();
    }
  }, [isOpen, patientId, runVerify]);

  if (!isOpen) return null;

  const isValid = result?.chain_valid;

  return (
    <div className="modal-overlay-glass z-[70]" onClick={onClose}>
      <div className="modal-glass max-w-2xl" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`p-3 rounded-2xl border flex-shrink-0 ${
                error || (result && !isValid)
                  ? 'bg-red-500/15 border-red-400/30 text-red-400'
                  : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-400'
              }`}
            >
              {error || (result && !isValid) ? (
                <ShieldAlert className="w-6 h-6" />
              ) : (
                <ShieldCheck className="w-6 h-6" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-white leading-tight">
                Hash-Chain Integrity Check
              </h2>
              <p className="text-xs text-white/50 truncate">
                {patientName || result?.patient_name || `Patient #${patientId}`} • SHA-256 Verification
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close integrity checker"
            className="p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {loading ? (
          <div className="py-14 flex flex-col items-center justify-center gap-3">
            <div className="w-11 h-11 rounded-full border-2 border-white/20 border-t-blue-400 animate-spin" />
            <p className="text-sm text-white/55">Recomputing SHA-256 hashes...</p>
          </div>
        ) : error ? (
          <div className="p-5 rounded-2xl bg-red-500/10 border border-red-400/30 text-sm text-red-200 text-center">
            {error}
          </div>
        ) : result ? (
          <div className="space-y-5">
            {/* Verdict Banner */}
            <div
              className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                isValid
                  ? 'bg-emerald-500/10 border-emerald-400/30'
                  : 'bg-red-500/10 border-red-400/30'
              }`}
            >
              <div className="flex items-center gap-3">
                {isValid ? (
                  <CheckCircle2 className="w-7 h-7 text-emerald-400 flex-shrink-0" />
                ) : (
                  <AlertTriangle className="w-7 h-7 text-red-400 flex-shrink-0" />
                )}
                <div>
                  <p className={`font-bold text-base ${isValid ? 'text-emerald-300' : 'text-red-300'}`}>
                    {isValid ? 'Chain Verified — Zero Tampering' : 'Tampering Detected!'}
                  </p>
                  <p className="text-xs text-white/60 mt-0.5">
                    {result.total_prescriptions === 0
                      ? 'No prescriptions recorded yet.'
                      : isValid
                        ? `All ${result.total_prescriptions} prescription block(s) match their SHA-256 signatures.`
                        : `${result.broken_count} of ${result.total_prescriptions} block(s) failed integrity verification.`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={runVerify}
                className="btn-glass py-2 px-3.5 text-xs self-start sm:self-center flex-shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Re-verify
              </button>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
                <p className="text-lg font-bold text-white">{result.total_prescriptions}</p>
                <p className="text-[11px] text-white/45">Total Blocks</p>
              </div>
              <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
                <p className="text-lg font-bold text-emerald-400">
                  {result.total_prescriptions - result.broken_count}
                </p>
                <p className="text-[11px] text-white/45">Valid</p>
              </div>
              <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
                <p className={`text-lg font-bold ${result.broken_count > 0 ? 'text-red-400' : 'text-white/40'}`}>
                  {result.broken_count}
                </p>
                <p className="text-[11px] text-white/45">Broken</p>
              </div>
            </div>

            {/* Linked Blocks Timeline */}
            {result.blocks.length === 0 ? (
              <div className="py-8 text-center text-white/40">
                <FileText className="w-10 h-10 mx-auto mb-2 text-white/15" />
                <p className="text-sm">No prescriptions in this chain yet.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[42vh] overflow-y-auto pr-1">
                {result.blocks.map((block, index) => (
                  <div key={block.id}>
                    {index > 0 && (
                      <div className="flex justify-center py-0.5">
                        <Link2
                          className={`w-4 h-4 rotate-90 ${
                            block.valid ? 'text-emerald-400/70' : 'text-red-400'
                          }`}
                        />
                      </div>
                    )}
                    <div
                      className={`p-3.5 rounded-2xl border ${
                        block.valid
                          ? 'bg-white/5 border-white/10'
                          : 'bg-red-500/10 border-red-400/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            Block #{index + 1} (Rx #{block.id}) — {block.diagnosis}
                          </p>
                          <p className="text-[11px] text-white/40">
                            {block.created_at
                              ? new Date(block.created_at).toLocaleString()
                              : 'Date unavailable'}
                          </p>
                        </div>
                        <span
                          className={`badge-glass text-[10px] flex-shrink-0 ${
                            block.valid ? 'badge-glass-success' : 'badge-glass-danger'
                          }`}
                        >
                          {block.valid ? 'VALID' : 'TAMPERED'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-mono">
                        <div className="bg-slate-950/50 rounded-xl px-2.5 py-1.5 text-white/55 truncate">
                          <span className="text-white/30">prev: </span>
                          {shortHash(block.previous_hash)}
                        </div>
                        <div className="bg-slate-950/50 rounded-xl px-2.5 py-1.5 text-blue-200/80 truncate">
                          <span className="text-white/30">hash: </span>
                          {shortHash(block.current_hash)}
                        </div>
                      </div>

                      {!block.valid && block.error && (
                        <p className="mt-2 text-xs text-red-300 flex items-start gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                          <span>{block.error}</span>
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default ChainVerifyModal;
