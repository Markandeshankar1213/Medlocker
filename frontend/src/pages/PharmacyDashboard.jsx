import { useState, useCallback } from 'react';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/LoadingSpinner';
import Toast from '../components/Toast';
import QRScannerModal from '../components/QRScannerModal';
import ChainVerifyModal from '../components/ChainVerifyModal';
import DosageVisual from '../components/DosageVisual';
import SpeakPrescriptionButton from '../components/SpeakPrescriptionButton';
import useRealtimeUpdates from '../hooks/useRealtimeUpdates';
import { getPatientDetails, lookupQR } from '../api/patient';
import { dispensePrescription } from '../api/pharmacy';
import { 
  Search, 
  ScanLine,
  Package, 
  CheckCircle, 
  Shield, 
  Clock, 
  AlertTriangle,
  Pill,
  Sparkles,
  Zap,
  ShoppingBag,
  ArrowRight,
  FileText
} from 'lucide-react';

const PharmacyDashboard = () => {
  const [searchInput, setSearchInput] = useState('');
  const [patientData, setPatientData] = useState(null);
  const [activePrescription, setActivePrescription] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dispensing, setDispensing] = useState(false);
  const [toast, setToast] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);

  const refreshPatientById = useCallback(async (id, showToast = false) => {
    if (!id) return;
    try {
      const details = await getPatientDetails(id);
      setPatientData(details);
      const undispensed = details.prescriptions?.find(p => !p.is_dispensed) || null;
      setActivePrescription(undispensed);
      if (showToast && undispensed) {
        setToast({ message: 'New prescription received for this patient!', type: 'success' });
      }
    } catch (error) {
      console.warn('Live pharmacy refresh failed:', error.response?.status);
    }
  }, []);

  // Real-time WebSocket updates (no page refresh needed)
  useRealtimeUpdates((event) => {
    if (!event?.type) return;
    const isCurrentPatient = patientData?.id && Number(patientData.id) === Number(event.patient_id);

    if (event.type === 'prescription_created') {
      if (isCurrentPatient) {
        refreshPatientById(patientData.id, true);
      } else {
        setToast({
          message: `New prescription available for Patient #${event.patient_id}`,
          type: 'warning'
        });
      }
    } else if (event.type === 'prescription_dispensed' && isCurrentPatient) {
      refreshPatientById(patientData.id, false);
    }
  });

  const handleSearch = async (overrideInput) => {
    const query = (typeof overrideInput === 'string' ? overrideInput : searchInput).trim();
    if (!query) return;
    if (typeof overrideInput === 'string') {
      setSearchInput(query);
    }
    setLoading(true);
    setPatientData(null);
    setActivePrescription(null);
    
    try {
      const { patient_id: patientId } = await lookupQR(query);

      const details = await getPatientDetails(patientId);
      setPatientData(details);
      
      const undispensed = details.prescriptions?.find(p => !p.is_dispensed);
      if (undispensed) {
        setActivePrescription(undispensed);
        setToast({ message: '✅ Active prescription found!', type: 'success' });
      } else {
        setToast({ message: '⚠️ No active prescriptions for this patient', type: 'warning' });
      }
    } catch (error) {
      setToast({ message: '❌ Patient not found', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleQRScanned = (decodedText) => {
    setScannerOpen(false);
    handleSearch(decodedText);
  };

  const handleDispense = async () => {
  if (!activePrescription) return;
  
  setDispensing(true);
  try {
    const result = await dispensePrescription({
      prescription_id: activePrescription.id,
      pharmacy_name: sessionStorage.getItem('user_name') || 'MedLocker Pharmacy'
    });
    
    setToast({
      message: '✅ Medicine dispensed & verified!',
      type: 'success'
    });
    
    setActivePrescription(null);
    await refreshPatientById(patientData?.id, false);   // refresh silently without blanking screen
  } catch (error) {
    setToast({
      message: error.response?.data?.detail || 'Failed to dispense',
      type: 'error'
    });
  } finally {
    setDispensing(false);
  }
};


  return (
    <div className="min-h-screen relative z-10">
      <Navbar />
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}
      <QRScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={handleQRScanned}
      />
      <ChainVerifyModal
        isOpen={verifyOpen}
        onClose={() => setVerifyOpen(false)}
        patientId={patientData?.id}
        patientName={patientData?.full_name}
      />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <div className="glass-gradient-border p-5 sm:p-8 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-teal-500/10 rounded-full blur-3xl"></div>
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-green-500/10 rounded-full blur-3xl"></div>
            
            <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <div className="icon-container-green">
                    <ShoppingBag className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div className="badge-glass-success">
                    <Zap className="w-3 h-3" />
                    Online
                  </div>
                </div>
                <h1 className="text-3xl font-bold text-slate-900">Pharmacy Dashboard</h1>
                <p className="text-slate-500 mt-1">Verify & dispense medicines securely</p>
              </div>
              <div className="flex gap-3">
                <div className="glass p-4 text-center min-w-[100px]">
                  <p className="text-2xl font-bold text-emerald-600">
                    {activePrescription ? '1' : '0'}
                  </p>
                  <p className="text-xs text-slate-500">Pending</p>
                </div>
                <div className="glass p-4 text-center min-w-[100px]">
                  <p className="text-2xl font-bold text-slate-900">
                    {patientData?.prescriptions?.filter(p => p.is_dispensed).length || 0}
                  </p>
                  <p className="text-xs text-slate-500">Completed</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="mb-8">
          <div className="glass-strong p-6">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-4 top-3.5 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Paste Patient QR Code to verify prescription..."
                  className="input-glass input-glass-icon text-lg"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="btn-glass px-5 py-4 text-base whitespace-nowrap flex-1 md:flex-initial border-teal-400/40 bg-teal-500/15 hover:bg-teal-500/25"
                >
                  <ScanLine className="w-5 h-5 text-teal-700" />
                  Scan QR
                </button>
                <button
                  onClick={() => handleSearch()}
                  disabled={loading}
                  className="btn-glass-success px-6 sm:px-8 py-4 text-base whitespace-nowrap flex-1 md:flex-initial"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/35 border-t-white rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <Search className="w-5 h-5" />
                      Verify Patient
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {loading && <LoadingSpinner message="Verifying prescription..." />}

        {patientData && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-[modalIn_0.5s_ease-out]">
            {/* Patient Info */}
            <div className="glass-gradient-border p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="icon-container-green">
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">Patient Verified</h3>
                <Sparkles className="w-4 h-4 text-emerald-600 ml-auto animate-pulse" />
              </div>
              
              <div className="space-y-4">
                <div className="glass p-5 rounded-2xl">
                  <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Patient Name</p>
                  <p className="text-2xl font-bold text-slate-900">{patientData.full_name}</p>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="glass p-4 rounded-2xl">
                    <p className="text-xs text-slate-500 mb-1">Blood Group</p>
                    <p className="font-bold text-slate-900 text-lg">{patientData.blood_group || 'N/A'}</p>
                  </div>
                  <div className="glass p-4 rounded-2xl">
                    <p className="text-xs text-slate-500 mb-1">Date of Birth</p>
                    <p className="font-bold text-slate-900 text-lg">{patientData.dob || 'N/A'}</p>
                  </div>
                </div>

                {patientData.allergies && (
                  <div className="glass p-4 rounded-2xl border border-red-200 bg-red-500/5">
                    <div className="flex items-center gap-2 text-red-600">
                      <AlertTriangle className="w-5 h-5" />
                      <span className="font-semibold">Allergies: {patientData.allergies}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Prescription Details */}
            <div className="glass-gradient-border p-6">
              <div className="flex items-center justify-between gap-3 mb-6">
                <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Package className="w-6 h-6 text-teal-600" />
                  Active Prescription
                </h3>
                <button
                  type="button"
                  onClick={() => setVerifyOpen(true)}
                  className="btn-glass py-1.5 px-3 text-xs border-emerald-200 bg-emerald-50 hover:bg-emerald-50 text-emerald-700"
                >
                  <Shield className="w-3.5 h-3.5" />
                  Verify Records
                </button>
              </div>

              {activePrescription ? (
                <div className="space-y-6">
                  <div className="glass-green p-5 rounded-2xl">
                    <p className="text-xs text-emerald-700 uppercase tracking-wider mb-1">Diagnosis</p>
                    <p className="text-xl font-bold text-slate-900">{activePrescription.diagnosis}</p>
                    <p className="text-sm text-emerald-700 mt-2">
                      Prescribed: {new Date(activePrescription.created_at).toLocaleDateString('en-US', {
                        year: 'numeric', month: 'long', day: 'numeric'
                      })}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-semibold text-slate-700 flex items-center gap-2">
                        <Pill className="w-4 h-4" />
                        Medicines to Dispense
                      </h4>
                      <SpeakPrescriptionButton
                        prescription={activePrescription}
                        onError={(msg) => setToast({ message: msg, type: 'warning' })}
                      />
                    </div>
                    {activePrescription.items?.map((item, idx) => (
                      <div key={idx} className="glass p-4 hover:bg-slate-100 transition-all space-y-2">
                        <div className="flex justify-between items-start gap-3">
                          <div>
                            <p className="font-bold text-slate-900 text-lg">{item.medicine}</p>
                            <p className="text-sm text-slate-500 mt-1">{item.dosage}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm text-slate-500">{item.duration}</p>
                            <p className="font-bold text-teal-600 text-lg mt-1">{item.quantity} units</p>
                          </div>
                        </div>
                        <DosageVisual dosage={item.dosage} />
                      </div>
                    ))}
                  </div>

                  <div className="glass p-3.5 rounded-2xl flex items-center gap-2 text-xs text-emerald-700">
                    <Shield className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>Digitally verified record — protected internally against tampering</span>
                  </div>

                  <button
                    onClick={handleDispense}
                    disabled={dispensing}
                    className="btn-glass-success w-full py-5 text-lg relative overflow-hidden group"
                  >
                    <span className="relative z-10 flex items-center justify-center gap-3">
                      {dispensing ? (
                        <div className="w-6 h-6 border-2 border-white/35 border-t-white rounded-full animate-spin"></div>
                      ) : (
                        <>
                          <CheckCircle className="w-6 h-6" />
                          Verify & Dispense Medicine
                          <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                        </>
                      )}
                    </span>
                    <div className="absolute inset-0 bg-gradient-to-r from-teal-500 to-green-500 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  </button>
                </div>
              ) : (
                <div className="text-center py-16">
                  <Clock className="w-20 h-20 text-slate-200 mx-auto mb-4" />
                  <p className="text-slate-400 text-lg font-medium">No Active Prescriptions</p>
                  <p className="text-slate-300 text-sm mt-2">
                    All prescriptions have been dispensed
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {!patientData && !loading && (
          <div className="text-center py-20">
            <div className="w-24 h-24 rounded-3xl bg-slate-50 border border-slate-200 flex items-center justify-center mx-auto mb-6">
              <Package className="w-10 h-10 text-slate-300" />
            </div>
            <h3 className="text-2xl font-bold text-slate-400 mb-2">Ready to Verify</h3>
            <p className="text-slate-300">Paste a QR code to verify and dispense medicines</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default PharmacyDashboard;