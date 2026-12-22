import { useEffect, useState } from 'react';
import { Stethoscope, ShieldCheck } from 'lucide-react';

const SPLASH_SESSION_KEY = 'medlocker_splash_seen';
const SPLASH_DURATION_MS = 1600;
const SPLASH_EXIT_MS = 400;

/**
 * Clean Light Medical launch splash screen (plays once per fresh app session).
 * Matches the calm off-white / Medical Blue / Teal healthcare theme.
 * Tap anywhere to skip immediately; respects prefers-reduced-motion.
 */
const SplashScreen = () => {
  const [shouldRender, setShouldRender] = useState(() => {
    try {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return false;
      }
      return sessionStorage.getItem(SPLASH_SESSION_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [exiting, setExiting] = useState(false);

  const dismiss = () => {
    if (exiting) return;
    setExiting(true);
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    window.setTimeout(() => setShouldRender(false), SPLASH_EXIT_MS);
  };

  useEffect(() => {
    if (!shouldRender) return;
    const timer = window.setTimeout(() => {
      dismiss();
    }, SPLASH_DURATION_MS);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldRender]);

  if (!shouldRender) return null;

  return (
    <div
      onClick={dismiss}
      role="status"
      aria-label="Launching MedLocker"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden select-none cursor-pointer transition-all duration-[400ms] ease-out ${
        exiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 20% 18%, rgba(15, 98, 254, 0.08) 0%, transparent 45%), radial-gradient(circle at 82% 82%, rgba(13, 148, 136, 0.08) 0%, transparent 45%), #f4f7fa'
      }}
    >
      {/* Center Emblem */}
      <div className="relative flex items-center justify-center mb-7">
        <span className="splash-ring splash-ring-1" aria-hidden="true" />
        <span className="splash-ring splash-ring-2" aria-hidden="true" />

        <div className="splash-emblem relative w-24 h-24 sm:w-28 sm:h-28 rounded-[28px] shadow-[0_18px_40px_rgba(15,98,254,0.28)] flex items-center justify-center">
          <Stethoscope className="w-11 h-11 sm:w-12 sm:h-12 text-white" strokeWidth={2.2} />
        </div>
      </div>

      {/* Animated EKG Pulse Line */}
      <svg
        className="w-40 sm:w-48 h-8 mb-3 overflow-visible"
        viewBox="0 0 180 36"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M0 18 H48 L58 18 L66 6 L76 30 L86 4 L96 24 L104 18 H180"
          stroke="url(#splashEkgGrad)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="splash-ekg-path"
        />
        <defs>
          <linearGradient id="splashEkgGrad" x1="0" y1="0" x2="180" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0f62fe" stopOpacity="0.15" />
            <stop offset="45%" stopColor="#0f62fe" stopOpacity="1" />
            <stop offset="80%" stopColor="#0d9488" stopOpacity="1" />
            <stop offset="100%" stopColor="#0d9488" stopOpacity="0.2" />
          </linearGradient>
        </defs>
      </svg>

      {/* Brand Wordmark */}
      <div className="text-center splash-fade-up">
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900">
          Med<span className="text-[#0f62fe]">Locker</span>
        </h1>
        <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.26em] text-slate-500 mt-2">
          Trusted Digital Health
        </p>
      </div>

      {/* Loading Bar */}
      <div className="w-36 sm:w-44 h-1 rounded-full bg-slate-200 overflow-hidden mt-8 splash-fade-up-delay">
        <div className="h-full rounded-full bg-gradient-to-r from-[#0f62fe] to-[#0d9488] splash-progress" />
      </div>

      {/* Footer Trust Badge */}
      <div className="absolute bottom-8 sm:bottom-10 flex flex-col items-center gap-2 splash-fade-up-delay">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 shadow-sm text-[11px] font-medium text-slate-600">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>Verified • Protected</span>
        </div>
        <span className="text-[10px] text-slate-400 tracking-wide">Tap anywhere to continue</span>
      </div>
    </div>
  );
};

export default SplashScreen;
