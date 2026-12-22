import { useEffect, useRef, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { useNavigate } from 'react-router-dom';
import { googleAuth, getCurrentUser } from '../api/auth';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

/**
 * Smart Role Gate Google Sign-In button:
 * - Existing user -> logs straight into their dashboard (or /verification-pending).
 * - New user -> redirects to /register with a signed ticket so they pick a role
 *   (and upload license/certificate if Doctor or Pharmacy) before account creation.
 */
const GoogleAuthButton = ({ onError, onNewUser, label = 'continue_with' }) => {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const [buttonWidth, setButtonWidth] = useState(280);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 0) {
        // Google button supports 200px - 400px
        setButtonWidth(Math.max(200, Math.min(400, w)));
      }
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  if (!GOOGLE_CLIENT_ID) return null;

  const handleSuccess = async (credentialResponse) => {
    const credential = credentialResponse?.credential;
    if (!credential) {
      onError?.('Google sign-in did not return a credential.');
      return;
    }

    try {
      const data = await googleAuth(credential);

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
    }
  };

  return (
    <div className="space-y-4 w-full">
      <div className="flex items-center gap-3">
        <div className="flex-1 h-px bg-white/10" />
        <span className="text-xs text-white/40 uppercase tracking-wider">or</span>
        <div className="flex-1 h-px bg-white/10" />
      </div>

      <div ref={containerRef} className="w-full flex justify-center overflow-hidden rounded-2xl">
        <GoogleLogin
          onSuccess={handleSuccess}
          onError={() => onError?.('Google sign-in was cancelled or failed.')}
          theme="filled_black"
          shape="rectangular"
          size="large"
          text={label}
          width={String(buttonWidth)}
        />
      </div>
    </div>
  );
};

export default GoogleAuthButton;
