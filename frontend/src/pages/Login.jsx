import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { loginUser, getCurrentUser } from '../api/auth';
import { 
  Stethoscope, 
  Mail, 
  Lock, 
  LogIn,
  Shield,
  Sparkles,
  ArrowRight,
  UserPlus
} from 'lucide-react';
import Toast from '../components/Toast';

const Login = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    role: 'patient'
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

      // 3. Fetch user profile to get real name & email (stores cross-tab friendly)
      const user = await getCurrentUser();
      sessionStorage.setItem('user_name', user.name);
      sessionStorage.setItem('user_email', user.email);
      sessionStorage.setItem('user_role', user.role);   // redundant but safe

      // 4. Redirect to the correct dashboard
      navigate(`/${data.role}`);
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
    <div className="min-h-screen flex relative z-10">
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}

      {/* Left Panel */}
      <div className="hidden lg:flex lg:w-[45%] relative overflow-hidden">
        {/* Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-blue-600/90 via-purple-600/90 to-pink-600/90"></div>
        
        {/* Animated Shapes */}
        <div className="absolute inset-0">
          <div className="absolute top-20 left-10 w-72 h-72 bg-white/10 rounded-full blur-3xl animate-float"></div>
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-purple-300/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }}></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-pink-300/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '4s' }}></div>
        </div>

        {/* Content */}
        <div className="relative z-10 flex flex-col justify-between p-12 w-full">
          {/* Logo */}
          <div>
            <div className="flex items-center gap-3 mb-16">
              <div className="w-14 h-14 bg-white/20 backdrop-blur-xl rounded-2xl flex items-center justify-center border border-white/30">
                <Stethoscope className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white">MedLocker</h1>
                <p className="text-sm text-white/60">Healthcare Platform</p>
              </div>
            </div>

            {/* Hero Text */}
            <div className="max-w-md">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 mb-8">
                <Sparkles className="w-4 h-4 text-yellow-300" />
                <span className="text-sm text-white/90">Powered by Blockchain & AI</span>
              </div>
              
              <h2 className="text-5xl font-bold text-white leading-tight mb-6">
                Your Health,{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-yellow-200 to-pink-200">
                  Secured
                </span>
              </h2>
              <p className="text-lg text-white/70 leading-relaxed">
                Experience tamper-proof medical records with enterprise-grade blockchain security.
              </p>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4">
            {[
              { icon: Shield, value: '100%', label: 'Secure' },
              { icon: Sparkles, value: '50K+', label: 'Records' },
              { icon: Stethoscope, value: '24/7', label: 'Support' }
            ].map((stat, index) => (
              <div key={index} className="glass-strong p-4 text-center">
                <stat.icon className="w-5 h-5 text-white/60 mx-auto mb-2" />
                <p className="text-xl font-bold text-white">{stat.value}</p>
                <p className="text-xs text-white/50">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Panel - Login Form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          {/* Mobile Logo */}
          <div className="lg:hidden text-center mb-12">
            <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Stethoscope className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white">MedLocker</h1>
          </div>

          {/* Form Card */}
          <div className="glass-gradient-border">
            <div className="p-8">
              <div className="mb-8">
                <h2 className="text-3xl font-bold text-white mb-2">Welcome Back</h2>
                <p className="text-white/50">Sign in to continue to your dashboard</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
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
                      onChange={(e) => setFormData({...formData, email: e.target.value})}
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
                      onChange={(e) => setFormData({...formData, password: e.target.value})}
                    />
                  </div>
                </div>

                {/* Role Selector */}
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-3 ml-1">
                    I am a
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { value: 'patient', label: 'Patient' },
                      { value: 'doctor', label: 'Doctor' },
                      { value: 'pharmacy', label: 'Pharm' },
                      { value: 'admin', label: 'Admin' }
                    ].map(({ value, label }) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setFormData({...formData, role: value})}
                        className={`p-3 rounded-2xl text-sm font-medium transition-all duration-300 ${
                          formData.role === value
                            ? 'bg-gradient-to-br from-blue-500 to-purple-600 text-white shadow-lg shadow-purple-500/30'
                            : 'bg-white/5 text-white/50 hover:bg-white/10 border border-white/10'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-glass-primary w-full py-4 text-base group relative overflow-hidden"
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

              {/* Register Link */}
              <div className="mt-8 text-center">
                <p className="text-white/40 text-sm">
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
          <p className="text-center text-white/20 text-xs mt-6">
            Secured with 256-bit encryption • HIPAA Compliant
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;