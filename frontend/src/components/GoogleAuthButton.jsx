import { useState } from 'react';
import { useGoogleLogin } from '@react-oauth/google';
import { useNavigate } from 'react-router-dom';
import { googleAuth, getCurrentUser } from '../api/auth';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

const GoogleIcon = () => (
  <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

const LABEL_MAP = {
  continue_with: 'Continue with Google',
  signup_with: 'Sign up with Google',
  signin_with: 'Sign in with Google'
};

/**
 * Smart Role Gate Google Sign-In button styled to match MedLocker's rounded-2xl dark glass inputs.
 * - Existing user -> logs straight into their dashboard (or /verification-pending).
 * - New user -> redirects to /register with a signed ticket so they pick a role
 *   (and upload license/certificate if Doctor or Pharmacy) before account creation.
 */
const GoogleAuthButtonInner = ({ onError, onNewUser, label = 'continue_with' }) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const handleTokenResponse = async (tokenResponse) => {
    const accessToken = tokenResponse?.access_token;
    if (!accessToken) {
      onError?.('Google sign-in did not return a valid session.');
      return;
    }

    setLoading(true);
    try {
      const data = await googleAuth({ access_token: accessToken });

      if (data.status === 'login') {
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
        navigate(needsReview ? '/verification-pending' : `/${data.role}`);
        return;
      }

      if (data.status === 'new_user') {
        if (onNewUser) {
          onNewUser(data);
        } else {
          navigate('/register', { state: { googleSignup: data } });
        }
      }
    } catch (error) {
      onError?.(error.response?.data?.detail || 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const triggerLogin = useGoogleLogin({
    scope: 'openid email profile',
    onSuccess: handleTokenResponse,
    onError: () => onError?.('Google sign-in was cancelled or failed.')
  });

  const buttonText = LABEL_MAP[label] || 'Continue with Google';

  return (
    <div className="space-y-4 w-full">
      <div className="flex items-center gap-3">
        <div className="flex-1 h-px bg-slate-200" />
        <span className="text-xs text-slate-500 uppercase tracking-wider">or</span>
        <div className="flex-1 h-px bg-slate-200" />
      </div>

      <button
        type="button"
        onClick={() => triggerLogin()}
        disabled={loading}
        className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-50 active:scale-[0.99] border border-slate-300 hover:border-slate-400 text-slate-800 font-semibold text-sm sm:text-base flex items-center justify-center gap-3 transition-all shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {loading ? (
          <div className="w-5 h-5 border-2 border-slate-300 border-t-[#0f62fe] rounded-full animate-spin" />
        ) : (
          <>
            <GoogleIcon />
            <span>{buttonText}</span>
          </>
        )}
      </button>
    </div>
  );
};

const GoogleAuthButton = (props) => {
  // Guard before calling useGoogleLogin so local dev without VITE_GOOGLE_CLIENT_ID never crashes.
  if (!GOOGLE_CLIENT_ID) return null;
  return <GoogleAuthButtonInner {...props} />;
};

export default GoogleAuthButton;
