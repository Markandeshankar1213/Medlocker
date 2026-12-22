import { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  FileBadge2,
  Stethoscope,
  Pill,
  Building2,
  Mail,
  X,
  ExternalLink,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';
import Toast from './Toast';
import useRealtimeUpdates from '../hooks/useRealtimeUpdates';
import {
  getVerifications,
  getVerificationDetail,
  reviewVerification
} from '../api/admin';

const STATUS_BADGE = {
  pending: 'badge-glass-warning',
  approved: 'badge-glass-success',
  rejected: 'badge-glass-danger'
};

const AdminVerificationsPanel = ({ onPendingCountChange }) => {
  const [filter, setFilter] = useState('pending');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const [previewUser, setPreviewUser] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [actionBusyId, setActionBusyId] = useState(null);

  const fetchList = useCallback(async (statusFilter = filter) => {
    setLoading(true);
    try {
      const data = await getVerifications(statusFilter);
      setItems(data.items || []);
      onPendingCountChange?.(data.pending_count ?? 0);
    } catch {
      setToast({ message: 'Failed to load verification requests.', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [filter, onPendingCountChange]);

  useEffect(() => {
    fetchList(filter);
  }, [filter, fetchList]);

  useRealtimeUpdates((event) => {
    if (event?.type === 'verification_requested') {
      fetchList(filter);
      setToast({
        message: `New ${event.role} verification request from ${event.name}!`,
        type: 'warning'
      });
    } else if (event?.type === 'verification_updated') {
      fetchList(filter);
    }
  });

  const handleOpenPreview = async (item) => {
    setPreviewUser({ ...item, certificate_image: null });
    setLoadingDetail(true);
    try {
      const detail = await getVerificationDetail(item.id);
      setPreviewUser(detail);
    } catch {
      setToast({ message: 'Could not load certificate image.', type: 'error' });
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleApprove = async (user) => {
    setActionBusyId(user.id);
    try {
      await reviewVerification(user.id, { action: 'approve' });
      setToast({ message: `${user.name} (${user.role}) approved!`, type: 'success' });
      if (previewUser?.id === user.id) setPreviewUser(null);
      await fetchList(filter);
    } catch (error) {
      setToast({
        message: error.response?.data?.detail || 'Failed to approve account.',
        type: 'error'
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setActionBusyId(rejectTarget.id);
    try {
      await reviewVerification(rejectTarget.id, {
        action: 'reject',
        reason: rejectReason.trim() || 'Certificate could not be verified. Please re-upload a clear copy.'
      });
      setToast({ message: `${rejectTarget.name} rejected.`, type: 'warning' });
      if (previewUser?.id === rejectTarget.id) setPreviewUser(null);
      setRejectTarget(null);
      setRejectReason('');
      await fetchList(filter);
    } catch (error) {
      setToast({
        message: error.response?.data?.detail || 'Failed to reject account.',
        type: 'error'
      });
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'pending', label: 'Pending' },
            { id: 'approved', label: 'Approved' },
            { id: 'rejected', label: 'Rejected' },
            { id: 'all', label: 'All' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-semibold transition-all ${
                filter === tab.id
                  ? 'bg-[#0f62fe] text-white border border-[#0f62fe] shadow-sm'
                  : 'bg-slate-50 text-slate-500 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => fetchList(filter)}
          className="btn-glass py-2 px-3.5 text-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* List */}
      {loading ? (
        <div className="glass-strong p-12 flex flex-col items-center justify-center">
          <div className="w-10 h-10 rounded-full border-2 border-slate-200 border-t-blue-400 animate-spin" />
          <p className="text-sm text-slate-500 mt-3">Loading verification requests...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="glass-strong p-12 text-center">
          <ShieldCheck className="w-12 h-12 text-emerald-600/40 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-700">No {filter === 'all' ? '' : filter} requests</h3>
          <p className="text-xs text-slate-500 mt-1">
            New doctor &amp; pharmacy registrations will appear here in real time.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {items.map((item) => (
            <div key={item.id} className="glass-gradient-border p-5 sm:p-6 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`p-3 rounded-2xl flex-shrink-0 ${
                      item.role === 'doctor' ? 'icon-container-green' : 'icon-container-purple'
                    }`}
                  >
                    {item.role === 'doctor' ? (
                      <Stethoscope className="w-5 h-5 text-emerald-600" />
                    ) : (
                      <Pill className="w-5 h-5 text-purple-600" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-base sm:text-lg font-bold text-slate-900 truncate">{item.name}</h4>
                    <p className="text-xs text-slate-500 flex items-center gap-1 truncate">
                      <Mail className="w-3 h-3 flex-shrink-0" />
                      {item.email}
                    </p>
                  </div>
                </div>
                <span className={`${STATUS_BADGE[item.verification_status] || 'badge-glass'} capitalize flex-shrink-0`}>
                  {item.verification_status === 'pending' && <Clock className="w-3 h-3" />}
                  {item.verification_status === 'approved' && <CheckCircle2 className="w-3 h-3" />}
                  {item.verification_status === 'rejected' && <XCircle className="w-3 h-3" />}
                  {item.verification_status}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-200">
                  <p className="text-slate-500 mb-0.5 flex items-center gap-1">
                    <FileBadge2 className="w-3.5 h-3.5 text-blue-600" />
                    License / Reg. No.
                  </p>
                  <p className="font-mono font-semibold text-slate-900 break-all">
                    {item.license_number || 'Legacy Account'}
                  </p>
                </div>

                {item.role === 'doctor' && (item.specialization || item.hospital_name) && (
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-200">
                    <p className="text-slate-500 mb-0.5 flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 text-emerald-700" />
                      Practice
                    </p>
                    <p className="font-medium text-slate-900 truncate">
                      {[item.specialization, item.hospital_name].filter(Boolean).join(' • ')}
                    </p>
                  </div>
                )}
              </div>

              {item.rejection_reason && (
                <div className="text-xs px-3 py-2 rounded-xl bg-red-50 border border-red-400/25 text-red-800">
                  <strong>Reason:</strong> {item.rejection_reason}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1 mt-auto">
                {item.license_number && (
                  <button
                    type="button"
                    onClick={() => handleOpenPreview(item)}
                    className="btn-glass py-2 px-3.5 text-xs flex-1 sm:flex-initial"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View Certificate
                  </button>
                )}

                {item.verification_status !== 'approved' && (
                  <button
                    type="button"
                    disabled={actionBusyId === item.id}
                    onClick={() => handleApprove(item)}
                    className="btn-glass-success py-2 px-3.5 text-xs flex-1 sm:flex-initial"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve
                  </button>
                )}

                {item.verification_status !== 'rejected' && item.license_number && (
                  <button
                    type="button"
                    disabled={actionBusyId === item.id}
                    onClick={() => {
                      setRejectTarget(item);
                      setRejectReason('');
                    }}
                    className="btn-glass-danger py-2 px-3.5 text-xs flex-1 sm:flex-initial"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Certificate Preview Modal */}
      {previewUser && (
        <div className="modal-overlay-glass z-[60]" onClick={() => setPreviewUser(null)}>
          <div className="modal-glass max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{previewUser.name}</h3>
                <p className="text-xs text-slate-500 capitalize">
                  {previewUser.role} • License:{' '}
                  <span className="font-mono text-blue-600">{previewUser.license_number}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewUser(null)}
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden bg-slate-50 border border-slate-200 mb-4 min-h-[240px] flex items-center justify-center">
              {loadingDetail ? (
                <div className="w-10 h-10 rounded-full border-2 border-slate-200 border-t-blue-400 animate-spin" />
              ) : previewUser.certificate_image ? (
                <img
                  src={previewUser.certificate_image}
                  alt="Uploaded certificate"
                  className="w-full max-h-[60vh] object-contain"
                />
              ) : (
                <p className="text-sm text-slate-500">No certificate image attached.</p>
              )}
            </div>

            {previewUser.role === 'doctor' && (
              <a
                href="https://www.nmc.org.in/information-desk/indian-medical-register/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700 mb-4"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Cross-check on NMC Indian Medical Register
              </a>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              {previewUser.verification_status !== 'rejected' && (
                <button
                  type="button"
                  onClick={() => {
                    setRejectTarget(previewUser);
                    setRejectReason('');
                  }}
                  className="btn-glass-danger py-2 px-4 text-sm"
                >
                  <XCircle className="w-4 h-4" />
                  Reject
                </button>
              )}
              {previewUser.verification_status !== 'approved' && (
                <button
                  type="button"
                  disabled={actionBusyId === previewUser.id}
                  onClick={() => handleApprove(previewUser)}
                  className="btn-glass-success py-2 px-4 text-sm"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve Account
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="modal-overlay-glass z-[70]" onClick={() => setRejectTarget(null)}>
          <form
            className="modal-glass max-w-md space-y-4"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmReject}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Reject Verification</h3>
                <p className="text-xs text-slate-500">
                  {rejectTarget.name} ({rejectTarget.role})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5 ml-1">
                Reason (shown to user so they can resubmit)
              </label>
              <textarea
                className="textarea-glass text-sm"
                placeholder="e.g., Certificate image is blurry or license number does not match..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectTarget(null)} className="btn-glass py-2 px-4 text-sm">
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusyId === rejectTarget.id}
                className="btn-glass-danger py-2 px-4 text-sm"
              >
                Confirm Reject
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AdminVerificationsPanel;
