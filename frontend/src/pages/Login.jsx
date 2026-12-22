import { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { loginUser, getCurrentUser } from '../api/auth';
import {
  Stethoscope,
  Mail,
  Lock,
  LogIn,
  Shield,
  ArrowRight,
  ArrowLeft,
  UserPlus
} from 'lucide-react';
import Toast from '../components/Toast';
import GoogleAuthButton from '../components/GoogleAuthButton';

const VALID_ROLES = ['patient', 'doctor', 'pharmacy'];

const Login = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role');
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    role: VALID_ROLES.includes(initialRole) ? initialRole : 'patient'
  });
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      // 1. Authenticate and get token
      const data = await loginUser(formData.email, formData.password);

      // 2. Store basic session data
      sessionStorage.setItem('access_token', data.access_token);
      sessionStorage.setItem('role', data.role);
      sessionStorage.setItem('user_id', data.user_id);
      sessionStorage.setItem('verification_status', data.verification_status || 'approved');

      // 3. Fetch user profile to get real name & email
      const user = await getCurrentUser();
      sessionStorage.setItem('user_name', user.name);
      sessionStorage.setItem('user_email', user.email);
      sessionStorage.setItem('user_role', user.role);

      // 4. Route unverified doctors/pharmacies to PendingVerification screen
      const needsReview =
        (data.role === 'doctor' || data.role === 'pharmacy') &&
        (data.verification_status || 'approved') !== 'approved';
      navigate(needsReview ? '/verification-pending' : `/${data.role}`);
    } catch (error) {
      setToast({
        message: error.response?.data?.detail || 'Invalid credentials',
        type: 'error'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative z-10">
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}

      <div className="w-full max-w-md">
        {/* Back to Home */}
        <Link to="/" className="inline-flex items-center gap-2 text-white/50 hover:text-white mb-6 group">
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          <span className="text-sm">Back to Home</span>
        </Link>

        {/* Clean Standalone Login Card */}
        <div className="glass-gradient-border">
          <div className="p-8">
            {/* Header */}
            <div className="text-center mb-8">
              <div className="icon-container-blue w-14 h-14 mx-auto mb-4">
                <Stethoscope className="w-7 h-7 text-blue-400" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-1.5">Sign in to MedLocker</h2>
              <p className="text-sm text-white/50">Enter your credentials to open your dashboard</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Role Selector */}
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2.5 ml-1">
                  Account Role
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: 'patient', label: 'Patient' },
                    { value: 'doctor', label: 'Doctor' },
                    { value: 'pharmacy', label: 'Pharm' }
                  ].map(({ value, label }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setFormData({ ...formData, role: value })}
                      className={`py-2.5 px-2 rounded-2xl text-xs sm:text-sm font-medium transition-all duration-300 ${
                        formData.role === value
                          ? 'bg-gradient-to-br from-blue-500 to-purple-600 text-white shadow-lg shadow-purple-500/30'
                          : 'bg-white/5 text-white/55 hover:bg-white/10 border border-white/10'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2 ml-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-3.5 w-5 h-5 text-white/30" />
                  <input
                    type="email"
                    required
                    className="input-glass input-glass-icon"
                    placeholder="Enter your email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2 ml-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-4 top-3.5 w-5 h-5 text-white/30" />
                  <input
                    type="password"
                    required
                    className="input-glass input-glass-icon"
                    placeholder="Enter your password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  />
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="btn-glass-primary w-full py-3.5 text-base group relative overflow-hidden"
              >
                <span className="relative z-10 flex items-center justify-center gap-2">
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <LogIn className="w-5 h-5" />
                      Sign In
                      <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </span>
                <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-purple-600 opacity-0 group-hover:opacity-100 transition-opacity"></div>
              </button>
            </form>

            {/* Google Sign-In */}
            <div className="mt-5">
              <GoogleAuthButton
                onError={(msg) => setToast({ message: msg, type: 'error' })}
              />
            </div>

            {/* Register Link */}
            <div className="mt-7 pt-6 border-t border-white/10 text-center">
              <p className="text-white/45 text-sm">
                New to MedLocker?{' '}
                <Link to="/register" className="text-blue-400 hover:text-blue-300 font-semibold inline-flex items-center gap-1">
                  Create Account
                  <UserPlus className="w-4 h-4" />
                </Link>
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-white/25 text-xs mt-5 flex items-center justify-center gap-1.5">
          <Shield className="w-3.5 h-3.5" />
          Protected with JWT authentication &amp; role-based access
        </p>
      </div>
    </div>
  );
};

export default Login;
