import { useEffect, useState } from 'react';
import { Stethoscope, ShieldCheck } from 'lucide-react';

const SPLASH_SESSION_KEY = 'medlocker_splash_seen';
const SPLASH_DURATION_MS = 1650;
const SPLASH_EXIT_MS = 450;

/**
 * Stylish mobile-first launch splash screen (plays once per fresh app session).
 * Uses expanding sonar rings, glowing glass emblem, animated EKG line draw, and smooth zoom-out reveal.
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
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden select-none cursor-pointer transition-all duration-[450ms] ease-out ${
        exiting ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 25% 20%, rgba(59, 130, 246, 0.28) 0%, transparent 45%), radial-gradient(circle at 80% 78%, rgba(139, 92, 246, 0.28) 0%, transparent 48%), linear-gradient(160deg, #0b1120 0%, #1e1b4b 55%, #0f172a 100%)'
      }}
    >
      {/* Center Emblem */}
      <div className="relative flex items-center justify-center mb-8">
        {/* Expanding pulse rings */}
        <span className="splash-ring splash-ring-1" aria-hidden="true" />
        <span className="splash-ring splash-ring-2" aria-hidden="true" />

        {/* Ambient glow */}
        <div
          className="absolute w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-blue-500/30 blur-2xl animate-pulse"
          aria-hidden="true"
        />

        {/* Glass icon container with rotating gradient border */}
        <div className="splash-emblem relative w-24 h-24 sm:w-28 sm:h-28 rounded-[28px] p-[2px] shadow-2xl">
          <div className="w-full h-full rounded-[26px] bg-slate-950/75 backdrop-blur-xl flex items-center justify-center border border-white/10">
            <Stethoscope className="w-11 h-11 sm:w-12 sm:h-12 text-blue-300 drop-shadow-[0_0_14px_rgba(96,165,250,0.85)]" />
          </div>
        </div>
      </div>

      {/* Animated EKG Pulse Line */}
      <svg
        className="w-40 sm:w-48 h-8 mb-4 overflow-visible"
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
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.2" />
            <stop offset="45%" stopColor="#60a5fa" stopOpacity="1" />
            <stop offset="75%" stopColor="#a78bfa" stopOpacity="1" />
            <stop offset="100%" stopColor="#f472b6" stopOpacity="0.3" />
          </linearGradient>
        </defs>
      </svg>

      {/* Brand Wordmark */}
      <div className="text-center splash-fade-up">
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-white via-blue-100 to-purple-200 bg-clip-text text-transparent">
          MedLocker
        </h1>
        <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.28em] text-blue-200/70 mt-2">
          Secure Digital Health
        </p>
      </div>

      {/* Loading Sweep Bar */}
      <div className="w-36 sm:w-44 h-1 rounded-full bg-white/10 overflow-hidden mt-8 splash-fade-up-delay">
        <div className="h-full rounded-full bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-400 splash-progress" />
      </div>

      {/* Footer Trust Badge */}
      <div className="absolute bottom-8 sm:bottom-10 flex flex-col items-center gap-2 splash-fade-up-delay">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] text-white/65">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Verified • Protected</span>
        </div>
        <span className="text-[10px] text-white/30 tracking-wide">Tap anywhere to continue</span>
      </div>
    </div>
  );
};

export default SplashScreen;
