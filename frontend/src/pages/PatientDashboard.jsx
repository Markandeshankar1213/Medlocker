import { useState, useEffect, useCallback } from 'react';
import Navbar from '../components/Navbar';
import QRDisplay from '../components/QRDisplay';
import LoadingSpinner from '../components/LoadingSpinner';
import Toast from '../components/Toast';
import ChainVerifyModal from '../components/ChainVerifyModal';
import HealthCardModal from '../components/HealthCardModal';
import DosageVisual from '../components/DosageVisual';
import SpeakPrescriptionButton from '../components/SpeakPrescriptionButton';
import useRealtimeUpdates from '../hooks/useRealtimeUpdates';
import { getMyPatientProfile, getPatientDetails, getPatientQR } from '../api/patient';
import { printPrescription } from '../utils/printPrescription';
import {
  FileText,
  Calendar,
  Activity,
  AlertCircle,
  Clock,
  ShieldCheck,
  Printer,
  Phone,
  User,
  Pill,
  Shield
} from 'lucide-react';

const PatientDashboard = () => {
  const [patientData, setPatientData] = useState(null);
  const [qrData, setQRData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('history');
  const [patientId, setPatientId] = useState(null);
  const [toast, setToast] = useState(null);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [healthCardOpen, setHealthCardOpen] = useState(false);

  const fetchPatientData = useCallback(async () => {
    try {
      const id = patientId || (await getMyPatientProfile()).patient_id;
      if (!patientId) setPatientId(id);

      const [details, qr] = await Promise.all([
        getPatientDetails(id),
        getPatientQR(id)
      ]);
      setPatientData(details);
      setQRData(qr.qr_code);
    } catch (error) {
      console.warn('Patient data fetch failed:', error.response?.status);
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    fetchPatientData();
  }, [fetchPatientData]);

  // Refresh when profile is updated from the Navbar Settings modal
  useEffect(() => {
    const handleProfileUpdate = () => {
      if (patientId) {
        getPatientDetails(patientId)
          .then((details) => setPatientData(details))
          .catch(() => {});
      } else {
        fetchPatientData();
      }
    };
    window.addEventListener('medlocker:profile-updated', handleProfileUpdate);
    return () => window.removeEventListener('medlocker:profile-updated', handleProfileUpdate);
  }, [patientId, fetchPatientData]);

  // Real-time WebSocket updates (no page refresh needed)
  const refreshPatientSilently = useCallback(async (id) => {
    try {
      const details = await getPatientDetails(id);
      setPatientData(details);
    } catch (error) {
      console.warn('Live refresh failed:', error.response?.status);
    }
  }, []);

  useRealtimeUpdates((event) => {
    if (!patientId || Number(event?.patient_id) !== Number(patientId)) return;
    if (event.type === 'prescription_created') {
      refreshPatientSilently(patientId);
      setToast({ message: 'New prescription added by your doctor!', type: 'success' });
    } else if (event.type === 'prescription_dispensed') {
      refreshPatientSilently(patientId);
      setToast({ message: 'Your prescription has been dispensed!', type: 'success' });
    }
  });

  const handlePrint = (prescription) => {
    const opened = printPrescription(prescription, patientData);
    if (!opened) {
      setToast({ message: 'Please allow pop-ups to print or save as PDF.', type: 'warning' });
    }
  };

  if (loading) return <LoadingSpinner message="Loading your health records..." />;

  const prescriptions = patientData?.prescriptions || [];
  const activePrescriptions = prescriptions.filter((p) => !p.is_dispensed);

  const renderPrescriptionCard = (prescription) => (
    <div
      key={prescription.id}
      className="glass p-4 sm:p-5 space-y-3 hover:bg-slate-100 transition-all"
    >
      <div className="flex flex-wrap justify-between items-start gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Pill className="w-4 h-4 text-blue-600 flex-shrink-0" />
            <h4 className="font-bold text-slate-900 text-base sm:text-lg truncate">
              {prescription.diagnosis}
            </h4>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {prescription.created_at
              ? new Date(prescription.created_at).toLocaleDateString('en-IN', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })
              : 'Date unavailable'}
            {prescription.doctor_name ? ` • ${prescription.doctor_name}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`badge-glass text-xs ${
              prescription.is_dispensed ? 'badge-glass-success' : 'badge-glass-warning'
            }`}
          >
            {prescription.is_dispensed ? 'Dispensed' : 'Active'}
          </span>
          <SpeakPrescriptionButton
            prescription={prescription}
            compact
            onError={(msg) => setToast({ message: msg, type: 'warning' })}
          />
          <button
            type="button"
            onClick={() => handlePrint(prescription)}
            title="Print / Save as PDF"
            className="btn-glass py-1.5 px-3 text-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Print / PDF</span>
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {prescription.items?.map((item, idx) => (
          <div
            key={item.id || idx}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm space-y-1.5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <span className="font-semibold text-slate-900">{item.medicine}</span>
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500">
                <span>{item.dosage || 'As prescribed'}</span>
                {item.duration && <span>• {item.duration}</span>}
                {item.quantity && <span className="text-teal-700 font-medium">• {item.quantity} units</span>}
              </div>
            </div>
            <DosageVisual dosage={item.dosage} />
          </div>
        ))}
      </div>

      <div className="pt-2.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <div className="flex items-center gap-1.5 text-emerald-700 min-w-0">
          <Shield className="w-3 h-3 text-emerald-600 flex-shrink-0" />
          <span className="truncate">Digitally Verified Record</span>
        </div>
        {prescription.doctor_license_number && (
          <span className="font-mono text-slate-500">
            Lic: {prescription.doctor_license_number}
          </span>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen relative z-10">
      <Navbar />
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}
      <ChainVerifyModal
        isOpen={verifyOpen}
        onClose={() => setVerifyOpen(false)}
        patientId={patientId}
        patientName={patientData?.full_name}
      />
      <HealthCardModal
        isOpen={healthCardOpen}
        onClose={() => setHealthCardOpen(false)}
        patient={patientData}
        qrCode={qrData}
        onPopupBlocked={() =>
          setToast({
            message: 'Please allow pop-ups to print your Health Card.',
            type: 'warning'
          })
        }
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Header Card */}
        <div className="mb-6 sm:mb-8">
          <div className="glass-gradient-border p-5 sm:p-8 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-teal-50/60 rounded-full blur-3xl pointer-events-none" />

            <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <div className="icon-container-blue">
                    <User className="w-6 h-6 text-blue-600" />
                  </div>
                  <div className="badge-glass-success">
                    <ShieldCheck className="w-3 h-3" />
                    Secured Records
                  </div>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
                  Welcome, {patientData?.full_name || 'Patient'}
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Your tamper-evident health records &amp; digital prescriptions
                </p>
              </div>

              <div className="flex gap-3">
                <div className="glass p-3.5 sm:p-4 text-center min-w-[96px]">
                  <p className="text-2xl font-bold text-slate-900">{prescriptions.length}</p>
                  <p className="text-xs text-slate-500">Total Rx</p>
                </div>
                <div className="glass p-3.5 sm:p-4 text-center min-w-[96px]">
                  <p className="text-2xl font-bold text-amber-700">{activePrescriptions.length}</p>
                  <p className="text-xs text-slate-500">Active</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
          {/* Left Column - QR & Info */}
          <div className="space-y-6">
            <QRDisplay
              qrData={qrData}
              patientName={patientData?.full_name}
              onPrintCard={() => setHealthCardOpen(true)}
            />

            <div className="glass-gradient-border p-5 sm:p-6">
              <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Activity className="w-5 h-5 text-blue-600" />
                Personal Information
              </h3>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-3 bg-slate-50 rounded-xl p-3 border border-slate-200">
                  <Calendar className="w-4 h-4 text-blue-600 flex-shrink-0" />
                  <span className="text-slate-500">DOB:</span>
                  <span className="text-slate-900 font-medium ml-auto">{patientData?.dob || 'Not set'}</span>
                </div>
                <div className="flex items-center gap-3 bg-slate-50 rounded-xl p-3 border border-slate-200">
                  <User className="w-4 h-4 text-purple-600 flex-shrink-0" />
                  <span className="text-slate-500">Gender:</span>
                  <span className="text-slate-900 font-medium ml-auto">{patientData?.gender || 'Not set'}</span>
                </div>
                <div className="flex items-center gap-3 bg-slate-50 rounded-xl p-3 border border-slate-200">
                  <Activity className="w-4 h-4 text-teal-600 flex-shrink-0" />
                  <span className="text-slate-500">Blood Group:</span>
                  <span className="text-slate-900 font-medium ml-auto">{patientData?.blood_group || 'Not set'}</span>
                </div>
                <div className="flex items-center gap-3 bg-slate-50 rounded-xl p-3 border border-slate-200">
                  <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <span className="text-slate-500">Allergies:</span>
                  <span className="text-slate-900 font-medium ml-auto truncate max-w-[55%]">
                    {patientData?.allergies || 'None'}
                  </span>
                </div>
                <div className="flex items-center gap-3 bg-slate-50 rounded-xl p-3 border border-slate-200">
                  <Phone className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span className="text-slate-500">Emergency:</span>
                  <span className="text-slate-900 font-medium ml-auto truncate max-w-[55%]">
                    {patientData?.emergency_contact || 'Not set'}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 mt-4 text-center">
                Update anytime from top-right Profile → Settings
              </p>
            </div>
          </div>

          {/* Right Column - Medical History */}
          <div className="lg:col-span-2">
            <div className="glass-strong p-5 sm:p-6">
              {/* Tabs + Verify Chain */}
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-200">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-semibold transition-all ${
                      activeTab === 'history'
                        ? 'bg-[#0f62fe] text-white border border-[#0f62fe] shadow-sm'
                        : 'bg-slate-50 text-slate-500 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    Medical History
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('prescriptions')}
                    className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-semibold transition-all ${
                      activeTab === 'prescriptions'
                        ? 'bg-[#0f62fe] text-white border border-[#0f62fe] shadow-sm'
                        : 'bg-slate-50 text-slate-500 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    Active ({activePrescriptions.length})
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setVerifyOpen(true)}
                  className="btn-glass py-2 px-3.5 text-xs border-emerald-200 bg-emerald-50 hover:bg-emerald-50 text-emerald-700"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verify Records
                </button>
              </div>

              {/* Content */}
              {activeTab === 'history' && (
                <div className="space-y-4">
                  {prescriptions.map(renderPrescriptionCard)}

                  {prescriptions.length === 0 && (
                    <div className="text-center py-14 text-slate-400">
                      <FileText className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                      <p className="font-medium">No medical history found</p>
                      <p className="text-xs text-slate-400 mt-1">
                        Share your QR code with a verified doctor to receive digital prescriptions.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'prescriptions' && (
                <div className="space-y-4">
                  {activePrescriptions.map(renderPrescriptionCard)}

                  {activePrescriptions.length === 0 && (
                    <div className="text-center py-14 text-slate-400">
                      <Clock className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                      <p className="font-medium">No active prescriptions</p>
                      <p className="text-xs text-slate-400 mt-1">
                        All prescriptions have been dispensed.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PatientDashboard;
