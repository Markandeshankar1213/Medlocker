import { useState, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { registerUser, completeGoogleSignup, getCurrentUser } from '../api/auth';
import { ALLOWED_IMAGE_TYPES, resizeImageToDataUrl } from '../utils/imageUtils';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  UserPlus,
  ArrowLeft,
  ArrowRight,
  Shield,
  CheckCircle2,
  Stethoscope,
  FileBadge2,
  Upload,
  Trash2,
  Building2,
  Clock
} from 'lucide-react';
import Toast from '../components/Toast';
import GoogleAuthButton from '../components/GoogleAuthButton';

const Register = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const fileInputRef = useRef(null);

  const [googleSignup, setGoogleSignup] = useState(location.state?.googleSignup || null);

  const [formData, setFormData] = useState({
    name: location.state?.googleSignup?.name || '',
    email: location.state?.googleSignup?.email || '',
    password: '',
    role: 'patient',
    license_number: '',
    specialization: '',
    hospital_name: '',
    certificate_image: ''
  });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [toast, setToast] = useState(null);
  const [step, setStep] = useState(location.state?.googleSignup ? 2 : 1);

  const requiresVerification = formData.role === 'doctor' || formData.role === 'pharmacy';
  const totalSteps = requiresVerification ? 3 : 2;

  const handleNextFromStep1 = () => {
    if (!formData.name.trim() || !formData.email.trim() || !formData.password) {
      setToast({ message: 'Please fill name, email, and password.', type: 'error' });
      return;
    }
    if (formData.password.length < 6) {
      setToast({ message: 'Password must be at least 6 characters.', type: 'error' });
      return;
    }
    setStep(2);
  };

  const handleCertificateSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setToast({ message: 'Please upload a JPG, PNG, or WebP image.', type: 'error' });
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setToast({ message: 'Image must be smaller than 8 MB.', type: 'error' });
      return;
    }

    try {
      const compressed = await resizeImageToDataUrl(file, 1024, 0.78);
      if (compressed.length > 700_000) {
        // Compress slightly tighter for dense photos
        const smaller = await resizeImageToDataUrl(file, 850, 0.65);
        setFormData((prev) => ({ ...prev, certificate_image: smaller }));
      } else {
        setFormData((prev) => ({ ...prev, certificate_image: compressed }));
      }
    } catch {
      setToast({ message: 'Failed to process certificate image.', type: 'error' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (step === 1) {
      handleNextFromStep1();
      return;
    }
    if (step === 2 && requiresVerification) {
      setStep(3);
      return;
    }

    if (requiresVerification) {
      if (formData.license_number.trim().length < 4) {
        setToast({ message: 'Please enter a valid license/certificate number.', type: 'error' });
        return;
      }
      if (!formData.certificate_image) {
        setToast({ message: 'Please upload your degree or license certificate image.', type: 'error' });
        return;
      }
    }

    setLoading(true);
    try {
      // Google Smart Role Gate completion (no password needed; account created after role + license check)
      if (googleSignup) {
        const gPayload = {
          signup_ticket: googleSignup.signup_ticket,
          role: formData.role
        };
        if (requiresVerification) {
          gPayload.license_number = formData.license_number.trim();
          gPayload.certificate_image = formData.certificate_image;
          if (formData.role === 'doctor') {
            gPayload.specialization = formData.specialization.trim();
            gPayload.hospital_name = formData.hospital_name.trim();
          }
        }

        const data = await completeGoogleSignup(gPayload);
        sessionStorage.setItem('access_token', data.access_token);
        sessionStorage.setItem('role', data.role);
        sessionStorage.setItem('user_id', data.user_id);
        sessionStorage.setItem('verification_status', data.verification_status || 'approved');

        const user = await getCurrentUser();
        sessionStorage.setItem('user_name', user.name);
        sessionStorage.setItem('user_email', user.email);
        sessionStorage.setItem('user_role', user.role);

        const needsReview =
          (data.role === 'doctor' || data.role === 'pharmacy') &&
          (data.verification_status || 'approved') !== 'approved';
        setToast({
          message: needsReview
            ? 'Submitted for admin verification!'
            : 'Account created! Opening your dashboard...',
          type: 'success'
        });
        setTimeout(() => navigate(needsReview ? '/verification-pending' : `/${data.role}`), 900);
        return;
      }

      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password,
        role: formData.role
      };
      if (requiresVerification) {
        payload.license_number = formData.license_number.trim();
        payload.certificate_image = formData.certificate_image;
        if (formData.role === 'doctor') {
          payload.specialization = formData.specialization.trim();
          payload.hospital_name = formData.hospital_name.trim();
        }
      }

      const res = await registerUser(payload);
      const isPending = res?.verification_status === 'pending';
      setToast({
        message: isPending
          ? 'Submitted for admin verification! Redirecting to login...'
          : 'Account created! Redirecting to login...',
        type: 'success'
      });
      setTimeout(() => navigate('/login'), 2200);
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
        <Link to="/login" className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-900 mb-4 group">
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          <span className="text-sm">Back to Login</span>
        </Link>

        <div className="glass-gradient-border">
          <div className="p-5 sm:p-7">
            {/* Header */}
            <div className="text-center mb-5">
              <div className="icon-container-blue w-12 h-12 mx-auto mb-3">
                <Stethoscope className="w-6 h-6 text-blue-600" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mb-1">Join MedLocker</h2>
              <p className="text-sm text-slate-500">
                {step === 3
                  ? `Upload ${formData.role === 'doctor' ? 'medical' : 'pharmacy'} verification proof`
                  : 'Create your secure healthcare account'}
              </p>
            </div>

            {/* Verified Google identity banner during Role Gate completion */}
            {googleSignup && (
              <div className="mb-6 p-3 rounded-2xl bg-emerald-50 border border-emerald-400/25 flex items-center gap-3">
                {googleSignup.picture ? (
                  <img
                    src={googleSignup.picture}
                    alt={googleSignup.name}
                    className="w-10 h-10 rounded-full object-cover border border-slate-200 flex-shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center flex-shrink-0">
                    <User className="w-5 h-5 text-emerald-700" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 truncate">{googleSignup.name}</p>
                  <p className="text-xs text-emerald-800/80 truncate">{googleSignup.email} • Verified by Google</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGoogleSignup(null);
                    setStep(1);
                    setFormData((prev) => ({ ...prev, name: '', email: '' }));
                  }}
                  className="text-xs text-slate-500 hover:text-slate-900 px-2 py-1"
                >
                  Change
                </button>
              </div>
            )}

            {/* Progress */}
            <div className="flex items-center justify-center gap-3 mb-5">
              {Array.from({ length: totalSteps }, (_, i) => i + 1).map((s) => (
                <div key={s} className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-500 ${
                      step >= s
                        ? 'bg-gradient-to-br from-[#0f62fe] to-[#0d9488] text-white shadow-md shadow-blue-500/20'
                        : 'bg-slate-50 text-slate-400 border border-slate-200'
                    }`}
                  >
                    {step > s ? <CheckCircle2 className="w-5 h-5" /> : s}
                  </div>
                  {s < totalSteps && (
                    <div
                      className={`w-10 h-0.5 rounded-full transition-all duration-500 ${
                        step > s ? 'bg-[#0f62fe]' : 'bg-slate-100'
                      }`}
                    />
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {step === 1 && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2 ml-1">Full Name</label>
                    <div className="relative">
                      <User className="absolute left-4 top-3.5 w-5 h-5 text-slate-400" />
                      <input
                        type="text"
                        required
                        className="input-glass input-glass-icon"
                        placeholder="Please enter your name"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5 ml-1">Email Address</label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-3.5 w-5 h-5 text-slate-400" />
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

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5 ml-1">Password</label>
                    <div className="relative">
                      <Lock className="absolute left-4 top-3.5 w-5 h-5 text-slate-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        className="input-glass input-glass-icon pr-11"
                        placeholder="Min. 6 characters"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-700 transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5 ml-1">Must be at least 6 characters</p>
                  </div>

                  <button
                    key="step1-continue"
                    type="button"
                    onClick={handleNextFromStep1}
                    className="btn-glass-primary w-full py-3 text-base group"
                  >
                    <span className="flex items-center justify-center gap-2">
                      Continue
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </button>

                  <GoogleAuthButton
                    label="signup_with"
                    onError={(msg) => setToast({ message: msg, type: 'error' })}
                    onNewUser={(data) => {
                      setGoogleSignup(data);
                      setFormData((prev) => ({
                        ...prev,
                        name: data.name || '',
                        email: data.email || ''
                      }));
                      setStep(2);
                    }}
                  />
                </>
              )}

              {step === 2 && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-3 ml-1">Select Your Role</label>
                    <div className="space-y-3">
                      {[
                        { value: 'patient', label: 'Patient', desc: 'Instant access to your medical records', icon: '👤', color: 'blue' },
                        { value: 'doctor', label: 'Doctor', desc: 'Requires degree & license verification', icon: '👨‍⚕️', color: 'green' },
                        { value: 'pharmacy', label: 'Pharmacy', desc: 'Requires drug license verification', icon: '💊', color: 'purple' }
                      ].map(({ value, label, desc, icon, color }) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setFormData({ ...formData, role: value })}
                          className={`w-full p-4 rounded-2xl text-left flex items-center gap-4 transition-all duration-300 ${
                            formData.role === value
                              ? `glass-${color} border-2 border-slate-300`
                              : 'bg-slate-50 border-2 border-transparent hover:bg-slate-100'
                          }`}
                        >
                          <span className="text-2xl">{icon}</span>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-slate-900">{label}</p>
                            <p className="text-xs sm:text-sm text-slate-500">{desc}</p>
                          </div>
                          {formData.role === value && (
                            <CheckCircle2 className="w-5 h-5 text-blue-600 flex-shrink-0" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    {!googleSignup && (
                      <button type="button" onClick={() => setStep(1)} className="btn-glass flex-1 py-3.5">
                        Back
                      </button>
                    )}
                    {requiresVerification ? (
                      <button
                        key="step2-verify"
                        type="button"
                        onClick={() => setStep(3)}
                        className="btn-glass-primary flex-1 py-3.5"
                      >
                        <FileBadge2 className="w-4 h-4" />
                        Verify Identity
                      </button>
                    ) : (
                      <button
                        key="step2-create"
                        type="submit"
                        disabled={loading}
                        className="btn-glass-primary flex-1 py-3.5"
                      >
                        {loading ? (
                          <div className="w-5 h-5 border-2 border-white/35 border-t-white rounded-full animate-spin mx-auto" />
                        ) : (
                          <>
                            <UserPlus className="w-5 h-5" />
                            Create Account
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </>
              )}

              {step === 3 && requiresVerification && (
                <>
                  <div className="px-4 py-3 rounded-2xl bg-amber-50 border border-amber-400/25 flex items-start gap-2.5 text-xs text-amber-800/90">
                    <Clock className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-700" />
                    <span>
                      Admin will verify your certificate &amp; number before unlocking{' '}
                      {formData.role === 'doctor' ? 'prescription writing' : 'medicine dispensing'}.
                    </span>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2 ml-1">
                      {formData.role === 'doctor'
                        ? 'Medical License / Registration No. *'
                        : 'Drug License Number *'}
                    </label>
                    <div className="relative">
                      <FileBadge2 className="absolute left-4 top-3.5 w-5 h-5 text-slate-400" />
                      <input
                        type="text"
                        required
                        className="input-glass input-glass-icon"
                        placeholder={
                          formData.role === 'doctor'
                            ? 'e.g., NMC-2024-12345'
                            : 'e.g., DL-20B-67890'
                        }
                        value={formData.license_number}
                        onChange={(e) => setFormData({ ...formData, license_number: e.target.value })}
                      />
                    </div>
                  </div>

                  {formData.role === 'doctor' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1.5 ml-1">
                          Specialization
                        </label>
                        <input
                          type="text"
                          className="input-glass py-2.5 text-sm"
                          placeholder="e.g., Cardiologist"
                          value={formData.specialization}
                          onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1.5 ml-1">
                          Hospital / Clinic
                        </label>
                        <div className="relative">
                          <Building2 className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                          <input
                            type="text"
                            className="input-glass py-2.5 pl-10 text-sm"
                            placeholder="e.g., City Hospital"
                            value={formData.hospital_name}
                            onChange={(e) => setFormData({ ...formData, hospital_name: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Certificate Upload */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2 ml-1">
                      {formData.role === 'doctor'
                        ? 'Degree / Registration Certificate *'
                        : 'Drug License Certificate *'}
                    </label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={handleCertificateSelect}
                    />

                    {formData.certificate_image ? (
                      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-white/60">
                        <img
                          src={formData.certificate_image}
                          alt="Certificate preview"
                          className="w-full max-h-52 object-contain bg-slate-50"
                        />
                        <div className="p-2.5 flex items-center justify-between gap-2 bg-white border-t border-slate-200">
                          <span className="text-xs text-emerald-700 inline-flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Certificate attached
                          </span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="btn-glass py-1.5 px-3 text-xs"
                            >
                              Change
                            </button>
                            <button
                              type="button"
                              onClick={() => setFormData((prev) => ({ ...prev, certificate_image: '' }))}
                              className="btn-glass-danger py-1.5 px-2.5 text-xs"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full p-6 rounded-2xl border-2 border-dashed border-slate-200 hover:border-blue-400/50 bg-slate-50 hover:bg-slate-100 transition-all flex flex-col items-center justify-center gap-2 text-center"
                      >
                        <Upload className="w-7 h-7 text-blue-600" />
                        <span className="text-sm font-medium text-slate-900">
                          Click to upload certificate image
                        </span>
                        <span className="text-xs text-slate-500">
                          Clear JPG, PNG, or WebP (max 8 MB)
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button type="button" onClick={() => setStep(2)} className="btn-glass flex-1 py-3.5">
                      Back
                    </button>
                    <button
                      key="step3-submit"
                      type="submit"
                      disabled={loading}
                      className="btn-glass-primary flex-1 py-3.5"
                    >
                      {loading ? (
                        <div className="w-5 h-5 border-2 border-white/35 border-t-white rounded-full animate-spin mx-auto" />
                      ) : (
                        <>
                          <Shield className="w-4 h-4" />
                          Submit for Review
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>

        <p className="text-center text-slate-500 text-xs mt-4 flex items-center justify-center gap-2">
          <Shield className="w-3 h-3" />
          Protected with admin verification &amp; encrypted security
        </p>
      </div>
    </div>
  );
};

export default Register;
