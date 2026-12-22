import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';   // still needed for navigation? Not used in this code, but leave it for potential future use
import Navbar from '../components/Navbar';
import QRDisplay from '../components/QRDisplay';
import LoadingSpinner from '../components/LoadingSpinner';
import Toast from '../components/Toast';
import ChainVerifyModal from '../components/ChainVerifyModal';
import useRealtimeUpdates from '../hooks/useRealtimeUpdates';
import { getMyPatientProfile, getPatientDetails, getPatientQR } from '../api/patient';
import { FileText, Calendar, Activity, AlertCircle, Clock, ShieldCheck } from 'lucide-react';

const PatientDashboard = () => {
  const navigate = useNavigate();
  const [patientData, setPatientData] = useState(null);
  const [qrData, setQRData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('history');
  const [patientId, setPatientId] = useState(null);
  const [toast, setToast] = useState(null);
  const [verifyOpen, setVerifyOpen] = useState(false);

  // Memoize the fetch function so it can be called from the event listener
  const fetchPatientData = useCallback(async () => {
    try {
      if (!patientId) {
        const myProfile = await getMyPatientProfile();
        setPatientId(myProfile.patient_id);
        const id = myProfile.patient_id;
        const [details, qr] = await Promise.all([
          getPatientDetails(id),
          getPatientQR(id)
        ]);
        setPatientData(details);
        setQRData(qr.qr_code);
      } else {
        const [details, qr] = await Promise.all([
          getPatientDetails(patientId),
          getPatientQR(patientId)
        ]);
        setPatientData(details);
        setQRData(qr.qr_code);
      }
    } catch (error) {
      // Silently ignore errors – do NOT redirect or clear token
      console.warn('Patient data fetch failed:', error.response?.status);
      // Optionally, if you want to show an error to the user, you can set a toast here,
      // but never navigate away or clear token.
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  // Initial data load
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

  if (loading) return <LoadingSpinner message="Loading your health records..." />;

  return (
    <div className="min-h-screen">
      <Navbar />
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}
      <ChainVerifyModal
        isOpen={verifyOpen}
        onClose={() => setVerifyOpen(false)}
        patientId={patientId}
        patientName={patientData?.full_name}
      />
      
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Welcome Section */}
        <div className="animate-slide-up mb-8">
          <div className="glass-card p-8">
            <h1 className="text-3xl font-bold gradient-text mb-2">
              Welcome, {patientData?.full_name || 'Patient'}
            </h1>
            <p className="text-gray-600">Your medical records are secured with blockchain technology</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - QR & Info */}
          <div className="space-y-6">
            <QRDisplay qrData={qrData || 'MEDLOCKER_PATIENT_1'} patientName={patientData?.full_name} />
            
            <div className="glass-card p-6">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">Personal Information</h3>
              <div className="space-y-3">
                <div className="flex items-center space-x-3 text-sm">
                  <Calendar className="w-4 h-4 text-primary-500" />
                  <span className="text-gray-600">DOB: {patientData?.dob || 'N/A'}</span>
                </div>
                <div className="flex items-center space-x-3 text-sm">
                  <Activity className="w-4 h-4 text-medical-teal" />
                  <span className="text-gray-600">Blood Group: {patientData?.blood_group || 'N/A'}</span>
                </div>
                <div className="flex items-center space-x-3 text-sm">
                  <AlertCircle className="w-4 h-4 text-yellow-500" />
                  <span className="text-gray-600">Allergies: {patientData?.allergies || 'None'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Medical History */}
          <div className="lg:col-span-2">
            <div className="glass-card p-6">
              {/* Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-6 border-b border-gray-200 pb-1">
                <div className="flex space-x-4">
                  <button
                    onClick={() => setActiveTab('history')}
                    className={`pb-3 px-4 text-sm font-medium transition-all duration-300 ${
                      activeTab === 'history'
                        ? 'text-primary-600 border-b-2 border-primary-600'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    Medical History
                  </button>
                  <button
                    onClick={() => setActiveTab('prescriptions')}
                    className={`pb-3 px-4 text-sm font-medium transition-all duration-300 ${
                      activeTab === 'prescriptions'
                        ? 'text-primary-600 border-b-2 border-primary-600'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    Active Prescriptions
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setVerifyOpen(true)}
                  className="mb-2 btn-glass py-1.5 px-3 text-xs border-emerald-400/35 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verify Chain
                </button>
              </div>

              {/* Content */}
              {activeTab === 'history' && (
                <div className="space-y-4">
                  {patientData?.prescriptions?.map((prescription, index) => (
                    <div key={index} className="bg-gray-50 rounded-xl p-4 hover:shadow-md transition-all duration-300">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h4 className="font-semibold text-gray-800">{prescription.diagnosis}</h4>
                          <p className="text-sm text-gray-500 mt-1">
                            Prescribed on: {new Date(prescription.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          prescription.is_dispensed
                            ? 'bg-green-100 text-green-700'
                            : 'bg-yellow-100 text-yellow-700'
                        }`}>
                          {prescription.is_dispensed ? 'Dispensed' : 'Active'}
                        </span>
                      </div>
                      
                      <div className="space-y-2">
                        {prescription.items?.map((item, idx) => (
                          <div key={idx} className="flex items-center justify-between bg-white rounded-lg p-3">
                            <span className="font-medium text-gray-700">{item.medicine}</span>
                            <div className="flex space-x-4 text-sm text-gray-500">
                              <span>{item.dosage}</span>
                              <span>{item.duration}</span>
                              <span>{item.quantity} units</span>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="mt-3 pt-3 border-t border-gray-200">
                        <div className="flex items-center space-x-2 text-xs text-gray-400">
                          <FileText className="w-3 h-3" />
                          <span className="font-mono">Hash: {prescription.current_hash?.substring(0, 20)}...</span>
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  {(!patientData?.prescriptions || patientData.prescriptions.length === 0) && (
                    <div className="text-center py-8 text-gray-500">
                      <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                      <p>No medical history found</p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'prescriptions' && (
                <div className="space-y-4">
                  {patientData?.prescriptions
                    ?.filter(p => !p.is_dispensed)
                    .map((prescription, index) => (
                      <div key={index} className="bg-blue-50 rounded-xl p-4 border border-blue-100">
                        <div className="flex items-center space-x-3 mb-3">
                          <Clock className="w-5 h-5 text-blue-600" />
                          <h4 className="font-semibold text-blue-900">{prescription.diagnosis}</h4>
                        </div>
                        <div className="space-y-2">
                          {prescription.items?.map((item, idx) => (
                            <div key={idx} className="bg-white rounded-lg p-3">
                              <div className="font-medium text-gray-800">{item.medicine}</div>
                              <div className="text-sm text-gray-500 mt-1">
                                {item.dosage} • {item.duration} • {item.quantity} units
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  
                  {patientData?.prescriptions?.filter(p => !p.is_dispensed).length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      <Activity className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                      <p>No active prescriptions</p>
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