import { useState, useEffect, useRef } from 'react';
import { RefreshCw, Sparkles, X } from 'lucide-react';

const CHECK_INTERVAL_MS = 2 * 60 * 1000; // Check every 2 minutes
const CURRENT_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';

/**
 * Displays a live "Update Available" banner whenever a newer build is deployed
 * (detected via both Service Worker update events and /version.json polling).
 */
const AppUpdatePrompt = () => {
  const [updateReady, setUpdateReady] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const waitingWorkerRef = useRef(null);

  useEffect(() => {
    if (!import.meta.env.PROD) return;

    let isMounted = true;
    let registration = null;

    const showUpdate = (worker = null) => {
      if (!isMounted) return;
      if (worker) waitingWorkerRef.current = worker;
      setDismissed(false);
      setUpdateReady(true);
    };

    const checkVersionJson = async () => {
      try {
        const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.version && data.version !== CURRENT_VERSION) {
          if (registration) {
            registration.update().catch(() => {});
          }
          showUpdate();
        }
      } catch {
        // Ignore offline / network hiccups
      }
    };

    const handleControllerChange = () => {
      if (!isMounted) return;
      window.location.reload();
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          if (!isMounted) return;
          registration = reg;

          // Already waiting from an earlier visit
          if (reg.waiting && navigator.serviceWorker.controller) {
            showUpdate(reg.waiting);
          }

          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                showUpdate(newWorker);
              }
            });
          });
        })
        .catch(() => {
          // Version polling below still handles updates cleanly
        });
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkVersionJson();
      }
    };

    const handleFocus = () => checkVersionJson();

    const intervalId = setInterval(checkVersionJson, CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);

    // Quick initial check shortly after load
    const initialTimer = setTimeout(checkVersionJson, 5000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
      clearTimeout(initialTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      }
    };
  }, []);

  const handleUpdateNow = async () => {
    setUpdating(true);
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
    } catch {
      // Proceed to reload even if cache cleanup fails
    }

    if (waitingWorkerRef.current) {
      waitingWorkerRef.current.postMessage({ type: 'SKIP_WAITING' });
      // Fallback reload if controllerchange does not fire within 1.5s
      setTimeout(() => window.location.reload(), 1500);
      return;
    }

    window.location.reload();
  };

  if (!updateReady || dismissed) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-[60] pb-[env(safe-area-inset-bottom)]">
      <div className="glass-strong border border-blue-400/40 shadow-2xl p-4 sm:px-5 sm:py-3.5 rounded-2xl flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 sm:min-w-[420px] max-w-lg mx-auto">
        <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
          <div className="p-2 rounded-xl bg-blue-500/20 border border-blue-400/30 flex-shrink-0">
            <Sparkles className="w-4 h-4 text-blue-300" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white leading-tight">
              New Update Available
            </p>
            <p className="text-xs text-white/60 mt-0.5">
              A fresh version of MedLocker is ready to install.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss update prompt"
            className="sm:hidden p-1 text-white/45 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 sm:flex-shrink-0">
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="btn-glass py-2 px-3.5 text-xs flex-1 sm:flex-initial"
          >
            Later
          </button>
          <button
            type="button"
            onClick={handleUpdateNow}
            disabled={updating}
            className="btn-glass-primary py-2 px-4 text-xs flex-1 sm:flex-initial whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${updating ? 'animate-spin' : ''}`} />
            {updating ? 'Updating...' : 'Update Now'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AppUpdatePrompt;
