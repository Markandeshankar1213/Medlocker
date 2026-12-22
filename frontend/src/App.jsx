import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import Login from './pages/Login';
import Register from './pages/Register';
import Landing from './pages/Landing';
import PatientDashboard from './pages/PatientDashboard';
import DoctorDashboard from './pages/DoctorDashboard';
import PharmacyDashboard from './pages/PharmacyDashboard';
import AdminDashboard from './pages/AdminDashboard';
import PendingVerification from './pages/PendingVerification';
import AppUpdatePrompt from './components/AppUpdatePrompt';
import SplashScreen from './components/SplashScreen';

function ProtectedRoute({ children, allowedRole, requireApproved = true }) {
  const token = sessionStorage.getItem('access_token');
  const role = sessionStorage.getItem('role');
  const verificationStatus = sessionStorage.getItem('verification_status') || 'approved';

  if (!token) return <Navigate to="/login" replace />;
  if (allowedRole && role !== allowedRole) return <Navigate to="/login" replace />;

  if (
    requireApproved &&
    (role === 'doctor' || role === 'pharmacy') &&
    verificationStatus !== 'approved'
  ) {
    return <Navigate to="/verification-pending" replace />;
  }
  
  return children;
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

function App() {
  const routes = (
    <BrowserRouter>
      <SplashScreen />
      <AppUpdatePrompt />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verification-pending" element={
          <ProtectedRoute requireApproved={false}>
            <PendingVerification />
          </ProtectedRoute>
        } />
        
        <Route path="/patient" element={
          <ProtectedRoute allowedRole="patient">
            <PatientDashboard />
          </ProtectedRoute>
        } />
        
        <Route path="/doctor" element={
          <ProtectedRoute allowedRole="doctor">
            <DoctorDashboard />
          </ProtectedRoute>
        } />
        
        <Route path="/pharmacy" element={
          <ProtectedRoute allowedRole="pharmacy">
            <PharmacyDashboard />
          </ProtectedRoute>
        } />
        
        <Route path="/admin" element={
          <ProtectedRoute allowedRole="admin">
            <AdminDashboard />
          </ProtectedRoute>
        } />
        
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );

  if (!GOOGLE_CLIENT_ID) return routes;
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      {routes}
    </GoogleOAuthProvider>
  );
}

export default App;