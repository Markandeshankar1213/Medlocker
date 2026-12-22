import { useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, Printer, AlertTriangle, CheckCircle2, Phone, Calendar, CreditCard } from 'lucide-react';
import { printHealthCard } from '../utils/printHealthCard';

/**
 * Interactive preview modal for a patient's wallet-sized MedLocker Health Card (Front + Back).
 * Prints offline with the exact vector QR SVG rendered inside the modal.
 */
const HealthCardModal = ({ isOpen, onClose, patient, qrCode, loading = false, onPopupBlocked }) => {
  const qrContainerRef = useRef(null);

  if (!isOpen) return null;

  const fullName = patient?.full_name || 'Patient';
  const bloodGroup = patient?.blood_group || 'N/A';
  const dob = patient?.dob || 'N/A';
  const gender = patient?.gender || 'N/A';
  const allergies = (patient?.allergies || '').trim();
  const hasAllergies = Boolean(allergies && allergies.toLowerCase() !== 'none');
  const emergency = patient?.emergency_contact || 'Not provided';

  const handlePrint = () => {
    const svgEl = qrContainerRef.current?.querySelector('svg');
    const svgMarkup = svgEl ? svgEl.outerHTML : '';
    const ok = printHealthCard(patient, svgMarkup, qrCode);
    if (!ok) {
      onPopupBlocked?.();
    }
  };

  return (
    <div className="modal-overlay-glass z-[70]" onClick={onClose}>
      <div className="modal-glass max-w-2xl" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-600 flex-shrink-0">
              <CreditCard className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-tight">
                Printable Health Card
              </h2>
              <p className="text-xs text-slate-500">
                Wallet-size QR card — works even without a mobile phone
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close health card preview"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading || !qrCode ? (
          <div className="py-14 flex flex-col items-center justify-center gap-3">
            <div className="w-10 h-10 rounded-full border-2 border-slate-200 border-t-[#0f62fe] animate-spin" />
            <p className="text-sm text-slate-500">Preparing your Health Card...</p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Live Preview: Front & Back */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Front Side */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2 text-center">
                  Front Side
                </p>
                <div className="rounded-2xl overflow-hidden shadow-xl border border-white/15 bg-slate-50 text-slate-900 aspect-[1.586/1] flex flex-col">
                  <div className="bg-gradient-to-br from-blue-900 via-blue-600 to-indigo-600 px-4 py-2.5 flex items-center justify-between text-white">
                    <div>
                      <p className="font-extrabold text-sm leading-none">MedLocker</p>
                      <p className="text-[9px] uppercase tracking-widest opacity-80 mt-0.5">
                        Digital Health Card
                      </p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-white/20 border border-white/30 text-[11px] font-bold">
                      🩸 {bloodGroup}
                    </span>
                  </div>

                  <div className="flex-1 p-3.5 flex flex-col justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 text-white font-extrabold text-lg flex items-center justify-center flex-shrink-0">
                        {fullName.charAt(0).toUpperCase() || 'P'}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 text-sm leading-tight truncate">
                          {fullName}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1 capitalize">
                          <Calendar className="w-3 h-3" />
                          {dob} • {gender}
                        </p>
                      </div>
                    </div>

                    <div
                      className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold flex items-center gap-1.5 border ${
                        hasAllergies
                          ? 'bg-red-100 text-red-800 border-red-300'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      }`}
                    >
                      {hasAllergies ? (
                        <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                      )}
                      <span className="truncate">
                        {hasAllergies ? `Allergy: ${allergies}` : 'Allergies: None reported'}
                      </span>
                    </div>

                    <div className="pt-1.5 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-600">
                      <span className="flex items-center gap-1 truncate">
                        <Phone className="w-3 h-3 flex-shrink-0" />
                        {emergency}
                      </span>
                      <span className="font-semibold text-slate-400">Pass</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Back Side */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2 text-center">
                  Back Side
                </p>
                <div className="rounded-2xl overflow-hidden shadow-xl border border-white/15 bg-gradient-to-b from-slate-900 to-slate-800 text-white aspect-[1.586/1] p-4 flex items-center gap-3.5">
                  <div
                    ref={qrContainerRef}
                    className="bg-white p-2 rounded-xl flex items-center justify-center w-[42%] aspect-square flex-shrink-0"
                  >
                    <QRCodeSVG
                      value={qrCode}
                      size={132}
                      level="H"
                      includeMargin={false}
                      style={{ width: '100%', height: '100%' }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-blue-300 mb-1">
                      Scan For Records
                    </p>
                    <p className="text-[11px] font-semibold text-white leading-snug mb-1.5">
                      डॉक्टर या मेडिकल स्टोर को यह कार्ड दिखाएं।
                    </p>
                    <p className="text-[10px] text-white/60 leading-snug">
                      No smartphone needed — works at any MedLocker clinic or pharmacy.
                    </p>
                    <p className="text-[9px] text-white/35 font-mono mt-2 pt-2 border-t border-white/10 truncate">
                      ID: {qrCode.slice(0, 12)}…
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 text-center">
              Print at <strong className="text-slate-900">100% scale</strong>, cut along the dashed border, and keep in a wallet or laminate like an ID card.
            </div>

            {/* Actions */}
            <div className="flex flex-col-reverse sm:flex-row gap-3 justify-end">
              <button type="button" onClick={onClose} className="btn-glass py-2.5 px-5 text-sm">
                Close
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="btn-glass-primary py-2.5 px-5 text-sm"
              >
                <Printer className="w-4 h-4" />
                Print / Save PDF
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default HealthCardModal;
