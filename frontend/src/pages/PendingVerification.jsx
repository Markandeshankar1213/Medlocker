import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  XCircle,
  CheckCircle2,
  FileBadge2,
  Upload,
  RefreshCw,
  LogOut,
  Shield,
  Trash2,
  Building2
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Toast from '../components/Toast';
import useRealtimeUpdates from '../hooks/useRealtimeUpdates';
import { getCurrentUser, resubmitVerification } from '../api/auth';
import { ALLOWED_IMAGE_TYPES, resizeImageToDataUrl } from '../utils/imageUtils';

const PendingVerification = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const role = sessionStorage.getItem('role') || 'doctor';
  const userId = Number(sessionStorage.getItem('user_id'));

  const [statusInfo, setStatusInfo] = useState({
    verification_status: sessionStorage.getItem('verification_status') || 'pending',
    license_number: '',
    rejection_reason: '',
    specialization: '',
    hospital_name: ''
  });
  const [form, setForm] = useState({
    license_number: '',
    specialization: '',
    hospital_name: '',
    certificate_image: ''
  });
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);

  const syncStatus = useCallback(async (showFeedback = false) => {
    setChecking(true);
    try {
      const user = await getCurrentUser();
      const vStatus = user.verification_status || 'approved';
      sessionStorage.setItem('verification_status', vStatus);
      setStatusInfo({
        verification_status: vStatus,
        license_number: user.license_number || '',
        rejection_reason: user.rejection_reason || '',
        specialization: user.specialization || '',
        hospital_name: user.hospital_name || ''
      });
      setForm((prev) => ({
        ...prev,
        license_number: prev.license_number || user.license_number || '',
        specialization: prev.specialization || user.specialization || '',
        hospital_name: prev.hospital_name || user.hospital_name || ''
      }));

      if (vStatus === 'approved') {
        setToast({ message: 'Account verified! Opening your dashboard...', type: 'success' });
        setTimeout(() => navigate(`/${user.role}`, { replace: true }), 900);
      } else if (showFeedback) {
        setToast({
          message:
            vStatus === 'rejected'
              ? 'Verification was rejected. Please re-upload valid documents.'
              : 'Still under admin review. Please check back shortly.',
          type: 'warning'
        });
      }
    } catch {
      if (showFeedback) {
        setToast({ message: 'Could not refresh status.', type: 'error' });
      }
    } finally {
      setChecking(false);
    }
  }, [navigate]);

  useEffect(() => {
    syncStatus(false);
  }, [syncStatus]);

  // Real-time auto-unlock when Admin approves or rejects!
  useRealtimeUpdates((event) => {
    if (event?.type !== 'verification_updated') return;
    if (Number(event.user_id) !== userId) return;

    sessionStorage.setItem('verification_status', event.verification_status);
    if (event.verification_status === 'approved') {
      setStatusInfo((prev) => ({ ...prev, verification_status: 'approved', rejection_reason: '' }));
      setToast({ message: 'Your account has been approved! Redirecting...', type: 'success' });
      setTimeout(() => navigate(`/${role}`, { replace: true }), 900);
    } else if (event.verification_status === 'rejected') {
      setStatusInfo((prev) => ({
        ...prev,
        verification_status: 'rejected',
        rejection_reason: event.rejection_reason || ''
      }));
      setToast({ message: 'Verification rejected. Please check the reason and resubmit.', type: 'error' });
    }
  });

  const handleCertificateSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setToast({ message: 'Please upload a JPG, PNG, or WebP image.', type: 'error' });
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setToast({ message: 'Image must be smaller than 8 MB.', type: 'error' });
      return;
    }

    try {
      const compressed = await resizeImageToDataUrl(file, 1024, 0.78);
      const finalImg = compressed.length > 700_000
        ? await resizeImageToDataUrl(file, 850, 0.65)
        : compressed;
      setForm((prev) => ({ ...prev, certificate_image: finalImg }));
    } catch {
      setToast({ message: 'Failed to process certificate image.', type: 'error' });
    }
  };

  const handleResubmit = async (e) => {
    e.preventDefault();
    if (form.license_number.trim().length < 4) {
      setToast({ message: 'Enter a valid license/certificate number.', type: 'error' });
      return;
    }
    if (!form.certificate_image) {
      setToast({ message: 'Please upload a clear certificate image.', type: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      await resubmitVerification({
        license_number: form.license_number.trim(),
        certificate_image: form.certificate_image,
        specialization: role === 'doctor' ? form.specialization.trim() : undefined,
        hospital_name: role === 'doctor' ? form.hospital_name.trim() : undefined
      });
      sessionStorage.setItem('verification_status', 'pending');
      setStatusInfo((prev) => ({
        ...prev,
        verification_status: 'pending',
        rejection_reason: '',
        license_number: form.license_number.trim()
      }));
      setForm((prev) => ({ ...prev, certificate_image: '' }));
      setToast({ message: 'Resubmitted for admin verification!', type: 'success' });
    } catch (error) {
      setToast({
        message: error.response?.data?.detail || 'Failed to resubmit verification.',
        type: 'error'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.clear();
    navigate('/login');
  };

  const isRejected = statusInfo.verification_status === 'rejected';

  return (
    <div className="min-h-screen relative z-10">
      <Navbar />
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}

      <div className="max-w-xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div className="glass-gradient-border p-6 sm:p-8">
          <div className="text-center mb-6">
            <div
              className={`w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center border ${
                isRejected
                  ? 'bg-red-500/15 border-red-400/30 text-red-400'
                  : 'bg-amber-500/15 border-amber-400/30 text-amber-300'
              }`}
            >
              {isRejected ? <XCircle className="w-8 h-8" /> : <Clock className="w-8 h-8" />}
            </div>

            <span className={`badge-glass text-xs mb-3 capitalize ${isRejected ? 'badge-glass-danger' : 'badge-glass-warning'}`}>
              {role} • {isRejected ? 'Verification Rejected' : 'Pending Verification'}
            </span>

            <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">
              {isRejected ? 'Action Required' : 'Verification Under Review'}
            </h1>
            <p className="text-sm text-white/60 leading-relaxed">
              {isRejected
                ? 'Your verification proof could not be approved. Please fix the issue below and resubmit.'
                : 'Our admin is verifying your certificate and license number. Your dashboard will unlock automatically once approved.'}
            </p>
          </div>

          {statusInfo.license_number && (
            <div className="glass p-4 mb-5 flex items-center gap-3">
              <FileBadge2 className="w-5 h-5 text-blue-400 flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-xs text-white/45">Submitted License / Reg. No.</p>
                <p className="text-sm font-mono font-semibold text-white truncate">
                  {statusInfo.license_number}
                </p>
              </div>
            </div>
          )}

          {isRejected && statusInfo.rejection_reason && (
            <div className="mb-5 p-4 rounded-2xl bg-red-500/10 border border-red-400/30 text-sm text-red-200">
              <p className="text-xs uppercase tracking-wider text-red-300/80 mb-1 font-semibold">
                Admin Note
              </p>
              <p>{statusInfo.rejection_reason}</p>
            </div>
          )}

          {isRejected ? (
            <form onSubmit={handleResubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-white/60 mb-1.5 ml-1">
                  {role === 'doctor' ? 'Medical License / Registration No. *' : 'Drug License Number *'}
                </label>
                <input
                  type="text"
                  required
                  className="input-glass py-2.5 text-sm"
                  value={form.license_number}
                  onChange={(e) => setForm({ ...form, license_number: e.target.value })}
                />
              </div>

              {role === 'doctor' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-white/60 mb-1.5 ml-1">
                      Specialization
                    </label>
                    <input
                      type="text"
                      className="input-glass py-2.5 text-sm"
                      value={form.specialization}
                      onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-white/60 mb-1.5 ml-1">
                      Hospital / Clinic
                    </label>
                    <div className="relative">
                      <Building2 className="absolute left-3.5 top-3 w-4 h-4 text-white/30" />
                      <input
                        type="text"
                        className="input-glass py-2.5 pl-10 text-sm"
                        value={form.hospital_name}
                        onChange={(e) => setForm({ ...form, hospital_name: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-white/60 mb-1.5 ml-1">
                  Upload New Certificate Image *
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleCertificateSelect}
                />
                {form.certificate_image ? (
                  <div className="rounded-2xl overflow-hidden border border-white/20 bg-slate-950/60">
                    <img
                      src={form.certificate_image}
                      alt="New certificate preview"
                      className="w-full max-h-48 object-contain"
                    />
                    <div className="p-2.5 flex items-center justify-between bg-slate-900/90 border-t border-white/10">
                      <span className="text-xs text-emerald-300 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Ready to submit
                      </span>
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, certificate_image: '' }))}
                        className="btn-glass-danger py-1 px-2.5 text-xs"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full p-5 rounded-2xl border-2 border-dashed border-white/20 hover:border-blue-400/50 bg-white/5 hover:bg-white/10 transition-all flex flex-col items-center gap-2"
                  >
                    <Upload className="w-6 h-6 text-blue-300" />
                    <span className="text-sm text-white">Choose clear JPG, PNG, or WebP</span>
                  </button>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={handleLogout} className="btn-glass flex-1 py-3 text-sm">
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
                <button type="submit" disabled={submitting} className="btn-glass-primary flex-1 py-3 text-sm">
                  <Shield className="w-4 h-4" />
                  {submitting ? 'Submitting...' : 'Resubmit'}
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => syncStatus(true)}
                disabled={checking}
                className="btn-glass-primary flex-1 py-3 text-sm"
              >
                <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
                {checking ? 'Checking...' : 'Check Status'}
              </button>
              <button type="button" onClick={handleLogout} className="btn-glass flex-1 py-3 text-sm">
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PendingVerification;
