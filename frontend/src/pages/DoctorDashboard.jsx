import { useState, useCallback, useMemo } from 'react';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/LoadingSpinner';
import Toast from '../components/Toast';
import QRScannerModal from '../components/QRScannerModal';
import ChainVerifyModal from '../components/ChainVerifyModal';
import HealthCardModal from '../components/HealthCardModal';
import WalkInPatientModal from '../components/WalkInPatientModal';
import AmbientScribeModal from '../components/AmbientScribeModal';
import DosageVisual from '../components/DosageVisual';
import useRealtimeUpdates from '../hooks/useRealtimeUpdates';
import { getPatientDetails, getPatientQR, getPatientSummary, lookupQR } from '../api/patient';
import { createPrescription } from '../api/prescription';
import { findAllergyConflicts } from '../utils/allergyCheck';
import { DOSAGE_PRESETS } from '../utils/dosageHelpers';
import { 
  Search, 
  ScanLine,
  User, 
  FileText, 
  Plus, 
  Trash2, 
  Save, 
  Brain, 
  Shield, 
  Clock, 
  AlertCircle,
  Stethoscope,
  Sparkles,
  ChevronRight,
  Pill,
  Calendar,
  Activity,
  Heart,
  Zap,
  CreditCard,
  UserPlus,
  Mic
} from 'lucide-react';

const DoctorDashboard = () => {
  const [searchInput, setSearchInput] = useState('');
  const [patientData, setPatientData] = useState(null);
  const [aiSummary, setAISummary] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [currentPatientId, setCurrentPatientId] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [scribeOpen, setScribeOpen] = useState(false);
  const [healthCardOpen, setHealthCardOpen] = useState(false);
  const [patientQRCode, setPatientQRCode] = useState('');
  const [qrLoading, setQrLoading] = useState(false);

  const handleWalkInCreated = (created) => {
    setWalkInOpen(false);
    setCurrentPatientId(created.patient_id);
    setPatientData({
      id: created.patient_id,
      full_name: created.full_name,
      dob: created.dob,
      gender: created.gender,
      blood_group: created.blood_group,
      allergies: created.allergies,
      emergency_contact: created.emergency_contact,
      prescriptions: []
    });
    setAISummary('');
    setSearchInput(created.qr_code || '');
    setPatientQRCode(created.qr_code || '');
    setQrLoading(false);
    setHealthCardOpen(true);
    setToast({
      message: `✅ Walk-in patient "${created.full_name}" registered! Health Card ready.`,
      type: 'success'
    });
  };

  const openHealthCard = async () => {
    if (!currentPatientId) return;
    setHealthCardOpen(true);
    setQrLoading(true);
    try {
      const res = await getPatientQR(currentPatientId);
      setPatientQRCode(res.qr_code || '');
    } catch {
      setPatientQRCode('');
      setToast({ message: 'Failed to load patient Health Card QR.', type: 'error' });
    } finally {
      setQrLoading(false);
    }
  };
  
  const [diagnosis, setDiagnosis] = useState('');
  const [medicines, setMedicines] = useState([
    { medicine: '', dosage: '', duration: '', quantity: '' }
  ]);

  const allergyConflicts = useMemo(
    () => findAllergyConflicts(patientData?.allergies, medicines),
    [patientData?.allergies, medicines]
  );
  const conflictIndexes = useMemo(
    () => new Set(allergyConflicts.map((c) => c.index)),
    [allergyConflicts]
  );

  const refreshPatientSilently = useCallback(async (id) => {
    try {
      const details = await getPatientDetails(id);
      setPatientData(details);
    } catch (error) {
      console.warn('Live doctor refresh failed:', error.response?.status);
    }
  }, []);

  // Real-time WebSocket updates when pharmacy dispenses or another session updates
  useRealtimeUpdates((event) => {
    if (!currentPatientId || Number(event?.patient_id) !== Number(currentPatientId)) return;
    if (event.type === 'prescription_dispensed') {
      refreshPatientSilently(currentPatientId);
      setToast({ message: 'Prescription dispensed by pharmacy!', type: 'success' });
    } else if (event.type === 'prescription_created') {
      refreshPatientSilently(currentPatientId);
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
  setAISummary('');
  setCurrentPatientId(null);

  try {
    // Step 1: Use the backend to validate QR and get the correct patient ID
    const { patient_id } = await lookupQR(query);
    setCurrentPatientId(patient_id);

    // Step 2: Fetch full patient details and AI summary
    const [details, summary] = await Promise.all([
      getPatientDetails(patient_id),
      getPatientSummary(patient_id)
    ]);

    setPatientData(details);
    setAISummary(summary.summary);
    setToast({ message: '✅ Patient found successfully!', type: 'success' });
  } catch (error) {
    setToast({ message: '❌ Patient not found. Check the QR code.', type: 'error' });
  } finally {
    setLoading(false);
  }
};

  const handleQRScanned = (decodedText) => {
    setScannerOpen(false);
    handleSearch(decodedText);
  };

  const addMedicine = () => {
    setMedicines([...medicines, { medicine: '', dosage: '', duration: '', quantity: '' }]);
  };

  const removeMedicine = (index) => {
    setMedicines(medicines.filter((_, i) => i !== index));
  };

  const updateMedicine = (index, field, value) => {
    const updated = [...medicines];
    updated[index][field] = value;
    setMedicines(updated);
  };

  const handleApplyScribeNote = ({ diagnosis: nextDiagnosis, medicines: nextMeds, negatedFindings }) => {
    if (nextDiagnosis) {
      setDiagnosis(nextDiagnosis);
    }
    if (Array.isArray(nextMeds) && nextMeds.length > 0) {
      setMedicines(nextMeds);
    }
    const negNote =
      negatedFindings?.length > 0
        ? ` • ${negatedFindings.length} ruled-out symptom(s) kept out`
        : '';
    setToast({
      message: `On-device note applied to prescription${negNote}. Please review before saving.`,
      type: 'success'
    });
  };

  const handleSavePrescription = async () => {
    if (!currentPatientId) {
      setToast({ message: 'No patient selected. Please search first.', type: 'error' });
      return;
    }
    if (!diagnosis.trim()) {
      setToast({ message: 'Please enter diagnosis', type: 'error' });
      return;
    }
    if (medicines.some(m => !m.medicine.trim())) {
      setToast({ message: 'Please fill all medicine names', type: 'error' });
      return;
    }

    if (allergyConflicts.length > 0) {
      const summary = allergyConflicts
        .map((c) => `• ${c.medicine}: ${c.reason}`)
        .join('\n');
      const proceed = window.confirm(
        `ALLERGY CONFLICT WARNING!\n\n${summary}\n\nAre you sure you want to prescribe anyway?`
      );
      if (!proceed) return;
    }

    setSaving(true);
    try {
      const prescriptionData = {
        patient_id: currentPatientId,
        diagnosis,
        items: medicines.map(m => ({
          medicine: m.medicine,
          dosage: m.dosage || 'As needed',
          duration: m.duration || 'As prescribed',
          quantity: m.quantity || '1'
        }))
      };

      const result = await createPrescription(prescriptionData);

      // Build new prescription object for local state update
      const newPrescription = {
        id: result.id,
        diagnosis: diagnosis,
        integrity_sealed: true,
        is_dispensed: false,
        created_at: new Date().toISOString(),
        items: medicines.map(m => ({
          medicine: m.medicine,
          dosage: m.dosage || 'As needed',
          duration: m.duration || 'As prescribed',
          quantity: m.quantity || '1'
        }))
      };

      setPatientData(prev => ({
        ...prev,
        prescriptions: [newPrescription, ...(prev?.prescriptions || [])]
      }));

      setToast({
        message: '✅ Prescription saved & verified!',
        type: 'success'
      });

      // Clear form
      setDiagnosis('');
      setMedicines([{ medicine: '', dosage: '', duration: '', quantity: '' }]);

      // Notify other tabs (patient, pharmacy) of the update
      sessionStorage.setItem('lastPrescriptionUpdate', Date.now().toString());
    } catch (error) {
      setToast({ message: 'Failed to save prescription', type: 'error' });
    } finally {
      setSaving(false);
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
        patientId={currentPatientId}
        patientName={patientData?.full_name}
      />
      <HealthCardModal
        isOpen={healthCardOpen}
        onClose={() => setHealthCardOpen(false)}
        patient={patientData}
        qrCode={patientQRCode}
        loading={qrLoading}
        onPopupBlocked={() =>
          setToast({
            message: 'Please allow pop-ups to print the Health Card.',
            type: 'warning'
          })
        }
      />
      <WalkInPatientModal
        isOpen={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        onCreated={handleWalkInCreated}
      />
      <AmbientScribeModal
        isOpen={scribeOpen}
        onClose={() => setScribeOpen(false)}
        patient={patientData}
        onApplyNote={handleApplyScribeNote}
      />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <div className="glass-gradient-border p-5 sm:p-8 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50 rounded-full blur-3xl"></div>
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-teal-50/60 rounded-full blur-3xl"></div>
            
            <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <div className="icon-container-blue">
                    <Stethoscope className="w-6 h-6 text-blue-600" />
                  </div>
                  <div className="badge-glass-success">
                    <Zap className="w-3 h-3" />
                    Active
                  </div>
                </div>
                <h1 className="text-3xl font-bold text-slate-900">Doctor Dashboard</h1>
                <p className="text-slate-500 mt-1">Secure digital prescription management</p>
              </div>
              <div className="flex gap-3">
                <div className="glass p-4 text-center min-w-[100px]">
                  <p className="text-2xl font-bold text-slate-900">
                    {patientData?.prescriptions?.length || 0}
                  </p>
                  <p className="text-xs text-slate-500">Patients Today</p>
                </div>
                <div className="glass p-4 text-center min-w-[100px]">
                  <p className="text-2xl font-bold text-emerald-600">
                    {patientData?.prescriptions?.filter(p => p.is_dispensed).length || 0}
                  </p>
                  <p className="text-xs text-slate-500">Dispensed</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="mb-8">
          <div className="glass-strong p-6">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-4 top-3.5 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Paste Patient QR Code or ID here..."
                  className="input-glass input-glass-icon text-lg"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                />
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setScribeOpen(true)}
                  className="btn-glass px-4 py-4 text-sm sm:text-base whitespace-nowrap flex-1 md:flex-initial border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-800"
                >
                  <Mic className="w-5 h-5 text-teal-700" />
                  Ambient Scribe
                </button>
                <button
                  type="button"
                  onClick={() => setWalkInOpen(true)}
                  className="btn-glass px-4 py-4 text-sm sm:text-base whitespace-nowrap flex-1 md:flex-initial border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800"
                >
                  <UserPlus className="w-5 h-5 text-emerald-700" />
                  Walk-in Patient
                </button>
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="btn-glass px-5 py-4 text-sm sm:text-base whitespace-nowrap flex-1 md:flex-initial border-blue-300 bg-blue-50 hover:bg-blue-100"
                >
                  <ScanLine className="w-5 h-5 text-blue-600" />
                  Scan QR
                </button>
                <button
                  onClick={() => handleSearch()}
                  disabled={loading}
                  className="btn-glass-primary px-6 sm:px-8 py-4 text-sm sm:text-base whitespace-nowrap flex-1 md:flex-initial"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <Search className="w-5 h-5" />
                      Search Patient
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {loading && <LoadingSpinner message="Fetching patient records..." />}

        {patientData && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-[modalIn_0.5s_ease-out]">
            {/* Left Column */}
            <div className="space-y-6">
              {/* Patient Info */}
              <div className="glass-gradient-border p-6">
                <div className="flex items-start gap-4 mb-6">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#0f62fe] to-[#0d9488] flex items-center justify-center text-2xl font-bold text-white">
                    {patientData.full_name?.charAt(0) || 'P'}
                  </div>
                  <div className="flex-1">
                    <h3 className="text-2xl font-bold text-slate-900">{patientData.full_name}</h3>
                    <div className="flex flex-wrap gap-2 mt-2">
                      <span className="badge-glass-primary text-xs">
                        🩸 {patientData.blood_group || 'N/A'}
                      </span>
                      <span className="badge-glass text-xs">
                        📅 {patientData.dob || 'N/A'}
                      </span>
                      <span className="badge-glass text-xs capitalize">
                        ⚥ {patientData.gender || 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>

                {patientData.allergies && (
                  <div className="glass-danger p-4 rounded-2xl mb-4 border border-red-200">
                    <div className="flex items-center gap-2 text-red-600">
                      <AlertCircle className="w-5 h-5" />
                      <span className="font-semibold">Allergies: {patientData.allergies}</span>
                    </div>
                  </div>
                )}

                <div className="glass p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Emergency Contact</p>
                    <p className="text-slate-900 font-semibold">{patientData.emergency_contact || 'Not provided'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={openHealthCard}
                    className="btn-glass py-2 px-3.5 text-xs border-blue-200 bg-blue-50 hover:bg-blue-50 text-blue-700 self-start sm:self-center flex-shrink-0"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    Print Health Card
                  </button>
                </div>
              </div>

              {/* AI Summary */}
              {aiSummary && (
                <div className="glass-purple p-6 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-teal-50/60 rounded-full blur-2xl"></div>
                  <div className="relative">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="icon-container-purple">
                        <Brain className="w-5 h-5 text-purple-600" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-slate-900">AI Health Summary</h3>
                        <p className="text-xs text-teal-700">Smart Clinical Summary</p>
                      </div>
                      <Sparkles className="w-4 h-4 text-purple-600 ml-auto animate-pulse" />
                    </div>
                    <p className="text-slate-700 leading-relaxed">{aiSummary}</p>
                  </div>
                </div>
              )}

              {/* Medical History */}
              <div className="glass-strong p-6">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-blue-600" />
                    Medical History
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
                
                {patientData.prescriptions?.length > 0 ? (
                  <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
                    {patientData.prescriptions.map((prescription, index) => (
                      <div key={index} className="glass p-4 hover:bg-slate-100 transition-all cursor-pointer group">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <Pill className="w-4 h-4 text-blue-600" />
                              <h4 className="font-semibold text-slate-900">{prescription.diagnosis}</h4>
                            </div>
                            <p className="text-xs text-slate-400 mt-1">
                              {new Date(prescription.created_at).toLocaleDateString('en-US', {
                                year: 'numeric', month: 'long', day: 'numeric'
                              })}
                            </p>
                          </div>
                          <span className={`badge-glass text-xs ${
                            prescription.is_dispensed ? 'badge-glass-success' : 'badge-glass-warning'
                          }`}>
                            {prescription.is_dispensed ? 'Dispensed' : 'Active'}
                          </span>
                        </div>
                        
                        <div className="space-y-1.5">
                          {prescription.items?.map((item, idx) => (
                            <div key={idx} className="flex items-center justify-between bg-slate-50 rounded-xl p-2.5 text-sm">
                              <span className="text-slate-800">{item.medicine}</span>
                              <span className="text-slate-400 text-xs">{item.dosage} • {item.duration}</span>
                            </div>
                          ))}
                        </div>

                        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2">
                          <Shield className="w-3 h-3 text-emerald-600" />
                          <span className="text-xs text-emerald-700">
                            Digitally Verified Record
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <FileText className="w-12 h-12 text-slate-200 mx-auto mb-3" />
                    <p className="text-slate-400">No previous prescriptions</p>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column - Prescription Form */}
            <div className="space-y-6">
                  <div className="glass-gradient-border p-5 sm:p-6 lg:sticky lg:top-24">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                  <div className="flex items-center gap-3">
                    <div className="icon-container-green">
                      <FileText className="w-5 h-5 text-emerald-600" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-slate-900">New Prescription</h3>
                      <p className="text-xs text-slate-500">Fill details to issue a verified prescription</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScribeOpen(true)}
                    className="btn-glass py-1.5 px-3 text-xs border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-800"
                  >
                    <Mic className="w-3.5 h-3.5 text-teal-700" />
                    Record Offline
                  </button>
                </div>

                {/* Diagnosis */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-slate-700 mb-2 ml-1">
                    Diagnosis <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    className="textarea-glass"
                    placeholder="Enter diagnosis and clinical notes..."
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                  />
                </div>

                {/* Medicines */}
                <div className="mb-6">
                  <div className="flex justify-between items-center mb-3">
                    <label className="text-sm font-medium text-slate-700 ml-1">
                      Medicines <span className="text-red-600">*</span>
                    </label>
                    <button
                      onClick={addMedicine}
                      className="btn-glass text-xs py-2 px-4"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Medicine
                    </button>
                  </div>

                  <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2">
                    {medicines.map((med, index) => {
                      const hasConflict = conflictIndexes.has(index);
                      return (
                      <div
                        key={index}
                        className={`glass p-4 ${hasConflict ? 'border border-red-400 bg-red-50' : ''}`}
                      >
                        <div className="flex justify-between items-center mb-3">
                          <span className={`text-xs font-semibold flex items-center gap-1.5 ${hasConflict ? 'text-red-700' : 'text-slate-600'}`}>
                            {hasConflict && <AlertCircle className="w-3.5 h-3.5 text-red-600" />}
                            Medicine #{index + 1}{hasConflict ? ' — Allergy Warning' : ''}
                          </span>
                          {medicines.length > 1 && (
                            <button
                              onClick={() => removeMedicine(index)}
                              className="text-red-600 hover:text-red-700 p-1"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            placeholder="Medicine name*"
                            className="input-glass text-sm"
                            value={med.medicine}
                            onChange={(e) => updateMedicine(index, 'medicine', e.target.value)}
                          />
                          <input
                            type="text"
                            placeholder="Dosage (e.g. 1-0-1 After Food)"
                            className="input-glass text-sm"
                            value={med.dosage}
                            onChange={(e) => updateMedicine(index, 'dosage', e.target.value)}
                          />
                          <input
                            type="text"
                            placeholder="Duration (5 days)"
                            className="input-glass text-sm"
                            value={med.duration}
                            onChange={(e) => updateMedicine(index, 'duration', e.target.value)}
                          />
                          <input
                            type="text"
                            placeholder="Quantity (10 tabs)"
                            className="input-glass text-sm"
                            value={med.quantity}
                            onChange={(e) => updateMedicine(index, 'quantity', e.target.value)}
                          />
                        </div>

                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {DOSAGE_PRESETS.map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => updateMedicine(index, 'dosage', preset.value)}
                              className="px-2 py-0.5 rounded-full text-[10.5px] bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-slate-600 hover:text-blue-700 transition-colors"
                            >
                              {preset.hint} • {preset.label}
                            </button>
                          ))}
                        </div>
                        <DosageVisual dosage={med.dosage} className="mt-2" />
                      </div>
                      );
                    })}
                  </div>
                </div>

                {/* Live Allergy Conflict Alert Banner */}
                {allergyConflicts.length > 0 && (
                  <div className="mb-5 p-4 rounded-2xl bg-red-50 border border-red-300 text-red-800 space-y-1.5">
                    <p className="text-sm font-bold flex items-center gap-2 text-red-700">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      Allergy Conflict Detected!
                    </p>
                    {allergyConflicts.map((c) => (
                      <p key={`${c.index}-${c.allergy}`} className="text-xs leading-snug">
                        • <strong>{c.medicine}</strong>: {c.reason}
                      </p>
                    ))}
                  </div>
                )}

                {/* Save Button */}
                <button
                  onClick={handleSavePrescription}
                  disabled={saving}
                  className="btn-glass-primary w-full py-5 text-lg relative overflow-hidden group"
                >
                  <span className="relative z-10 flex items-center justify-center gap-3">
                    {saving ? (
                      <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    ) : (
                      <>
                        <Save className="w-5 h-5" />
                        Save Prescription
                        <Shield className="w-5 h-5" />
                      </>
                    )}
                  </span>
                </button>

                <p className="text-center text-xs text-slate-400 mt-4 flex items-center justify-center gap-2">
                  <Shield className="w-3 h-3" />
                  Protected internally with tamper-evident verification
                </p>
              </div>
            </div>
          </div>
        )}

        {!patientData && !loading && (
          <div className="text-center py-20">
            <div className="w-24 h-24 rounded-3xl bg-slate-50 border border-slate-200 flex items-center justify-center mx-auto mb-6">
              <Search className="w-10 h-10 text-slate-300" />
            </div>
            <h3 className="text-2xl font-bold text-slate-400 mb-2">No Patient Selected</h3>
            <p className="text-slate-300">Paste a QR code or enter patient ID to begin</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default DoctorDashboard;