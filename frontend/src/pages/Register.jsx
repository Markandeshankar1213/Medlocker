import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { registerUser } from '../api/auth';
import { 
  Mail, 
  Lock, 
  User, 
  UserPlus,
  ArrowLeft,
  Shield,
  Sparkles,
  CheckCircle2,
  Stethoscope
} from 'lucide-react';
import Toast from '../components/Toast';

const Register = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'patient'
  });
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [step, setStep] = useState(1);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await registerUser(formData);
      setToast({
        message: '🎉 Account created! Redirecting...',
        type: 'success'
      });
      setTimeout(() => navigate('/'), 2000);
    } catch (error) {
      setToast({
        message: error.response?.data?.detail || 'Registration failed',
        type: 'error'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative z-10">
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}

      <div className="w-full max-w-lg">
        {/* Back */}
        <Link to="/" className="inline-flex items-center gap-2 text-white/50 hover:text-white mb-8 group">
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          <span className="text-sm">Back to Login</span>
        </Link>

        <div className="glass-gradient-border">
          <div className="p-8">
            {/* Header */}
            <div className="text-center mb-8">
              <div className="icon-container-blue w-16 h-16 mx-auto mb-4">
                <Stethoscope className="w-8 h-8 text-blue-400" />
              </div>
              <h2 className="text-3xl font-bold text-white mb-2">Join MedLocker</h2>
              <p className="text-white/50">Create your secure healthcare account</p>
            </div>

            {/* Progress */}
            <div className="flex items-center justify-center gap-3 mb-8">
              {[1, 2].map((s) => (
                <div key={s} className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-500 ${
                    step >= s 
                      ? 'bg-gradient-to-br from-blue-500 to-purple-600 text-white shadow-lg shadow-purple-500/30'
                      : 'bg-white/5 text-white/30 border border-white/10'
                  }`}>
                    {step > s ? <CheckCircle2 className="w-5 h-5" /> : s}
                  </div>
                  {s < 2 && (
                    <div className={`w-10 h-0.5 rounded-full transition-all duration-500 ${
                      step >= 2 ? 'bg-gradient-to-r from-blue-500 to-purple-600' : 'bg-white/10'
                    }`}></div>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {step === 1 && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-2 ml-1">Full Name</label>
                    <div className="relative">
                      <User className="absolute left-4 top-3.5 w-5 h-5 text-white/30" />
                      <input type="text" required className="input-glass input-glass-icon" 
                        placeholder="Please enter your name"
                        value={formData.name}
                        onChange={(e) => setFormData({...formData, name: e.target.value})}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-2 ml-1">Email</label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-3.5 w-5 h-5 text-white/30" />
                      <input type="email" required className="input-glass input-glass-icon"
                        placeholder="Please enter your email"
                        value={formData.email}
                        onChange={(e) => setFormData({...formData, email: e.target.value})}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-2 ml-1">Password</label>
                    <div className="relative">
                      <Lock className="absolute left-4 top-3.5 w-5 h-5 text-white/30" />
                      <input type="password" required className="input-glass input-glass-icon"
                        placeholder="Min. 8 characters"
                        value={formData.password}
                        onChange={(e) => setFormData({...formData, password: e.target.value})}
                      />
                    </div>
                    <p className="text-xs text-white/30 mt-2 ml-1">Must be at least 8 characters</p>
                  </div>

                  <button type="button" onClick={() => setStep(2)}
                    className="btn-glass-primary w-full py-4 text-base group">
                    <span className="flex items-center justify-center gap-2">
                      Continue
                      <Sparkles className="w-4 h-4" />
                    </span>
                  </button>
                </>
              )}

              {step === 2 && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-3 ml-1">Select Your Role</label>
                    <div className="space-y-3">
                      {[
                        { value: 'patient', label: 'Patient', desc: 'Access medical records', icon: '👤', color: 'blue' },
                        { value: 'doctor', label: 'Doctor', desc: 'Manage prescriptions', icon: '👨‍⚕️', color: 'green' },
                        { value: 'pharmacy', label: 'Pharmacy', desc: 'Verify medicines', icon: '💊', color: 'purple' },
                        { value: 'admin', label: 'Admin', desc: 'System analytics', icon: '📊', color: 'pink' }
                      ].map(({ value, label, desc, icon, color }) => (
                        <button key={value} type="button"
                          onClick={() => setFormData({...formData, role: value})}
                          className={`w-full p-4 rounded-2xl text-left flex items-center gap-4 transition-all duration-300 ${
                            formData.role === value
                              ? `glass-${color} border-2 border-white/30`
                              : 'bg-white/5 border-2 border-transparent hover:bg-white/10'
                          }`}
                        >
                          <span className="text-2xl">{icon}</span>
                          <div className="flex-1">
                            <p className="font-semibold text-white">{label}</p>
                            <p className="text-sm text-white/50">{desc}</p>
                          </div>
                          {formData.role === value && (
                            <CheckCircle2 className="w-5 h-5 text-blue-400" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button type="button" onClick={() => setStep(1)}
                      className="btn-glass flex-1 py-4">
                      Back
                    </button>
                    <button type="submit" disabled={loading}
                      className="btn-glass-primary flex-1 py-4">
                      {loading ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mx-auto"></div>
                      ) : (
                        <span className="flex items-center justify-center gap-2">
                          <UserPlus className="w-5 h-5" />
                          Create Account
                        </span>
                      )}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>

        <p className="text-center text-white/20 text-xs mt-6 flex items-center justify-center gap-2">
          <Shield className="w-3 h-3" />
          Protected with enterprise-grade encryption
        </p>
      </div>
    </div>
  );
};

export default Register;