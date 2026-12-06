import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';   // still needed for navigation? Not used in this code, but leave it for potential future use
import Navbar from '../components/Navbar';
import QRDisplay from '../components/QRDisplay';
import LoadingSpinner from '../components/LoadingSpinner';
import { getMyPatientProfile, getPatientDetails, getPatientQR, updatePatientProfile } from '../api/patient';
import { FileText, Calendar, Activity, AlertCircle, Clock } from 'lucide-react';

const PatientDashboard = () => {
  const navigate = useNavigate();
  const [patientData, setPatientData] = useState(null);
  const [qrData, setQRData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('history');
  const [patientId, setPatientId] = useState(null);
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({
    full_name: '',
    dob: '',
    gender: '',
    blood_group: '',
    allergies: '',
    emergency_contact: ''
  });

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

  // Listen for cross‑tab updates
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === 'lastPrescriptionUpdate') {
        setLoading(true);
        fetchPatientData();
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [fetchPatientData]);

  // Edit profile functions
  const startEditing = () => {
    setFormData({
      full_name: patientData?.full_name || '',
      dob: patientData?.dob || '',
      gender: patientData?.gender || '',
      blood_group: patientData?.blood_group || '',
      allergies: patientData?.allergies || '',
      emergency_contact: patientData?.emergency_contact || ''
    });
    setEditing(true);
  };

  const handleSaveProfile = async () => {
    try {
      await updatePatientProfile(formData);
      // Refresh patient data
      fetchPatientData();
      setEditing(false);
      alert('Profile updated successfully!');
    } catch (error) {
      console.error('Failed to update profile', error);
      alert('Failed to update profile');
    }
  };

  if (loading) return <LoadingSpinner message="Loading your health records..." />;

  return (
    <div className="min-h-screen">
      <Navbar />
      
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

        {/* Edit Profile Button */}
        <div className="mb-6">
          <button
            onClick={startEditing}
            className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg text-sm font-medium shadow-lg relative z-50"
          >
            Edit Profile
          </button>
        </div>

        {/* Edit Profile Modal */}
        {editing && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-gray-900 border border-gray-700 rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
              <h2 className="text-xl font-bold text-white mb-4">Edit Profile</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Full Name</label>
                  <input
                    type="text"
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white"
                    value={formData.full_name}
                    onChange={(e) => setFormData({...formData, full_name: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Date of Birth</label>
                  <input
                    type="date"
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white"
                    value={formData.dob}
                    onChange={(e) => setFormData({...formData, dob: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Gender</label>
                  <select
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white"
                    value={formData.gender}
                    onChange={(e) => setFormData({...formData, gender: e.target.value})}
                  >
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Blood Group</label>
                  <input
                    type="text"
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white"
                    value={formData.blood_group}
                    onChange={(e) => setFormData({...formData, blood_group: e.target.value})}
                    placeholder="e.g., O+"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Allergies</label>
                  <input
                    type="text"
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white"
                    value={formData.allergies}
                    onChange={(e) => setFormData({...formData, allergies: e.target.value})}
                    placeholder="e.g., Penicillin"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Emergency Contact</label>
                  <input
                    type="text"
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white"
                    value={formData.emergency_contact}
                    onChange={(e) => setFormData({...formData, emergency_contact: e.target.value})}
                    placeholder="Phone number"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button onClick={() => setEditing(false)} className="px-4 py-2 bg-gray-700 text-white rounded-lg">
                  Cancel
                </button>
                <button onClick={handleSaveProfile} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        )}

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
              <div className="flex space-x-4 mb-6 border-b border-gray-200">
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