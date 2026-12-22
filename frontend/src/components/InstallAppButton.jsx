import { useState, useEffect } from 'react';
import { Download, Smartphone, Share, PlusSquare, X } from 'lucide-react';

const isStandaloneMode = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  window.navigator.standalone === true;

const isIOSDevice = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;

/**
 * Reusable PWA "Install App" button.
 * - On Android/Chrome/Edge: triggers native install prompt when available.
 * - On iOS Safari (or browsers without prompt event): shows crisp Add to Home Screen steps.
 * - Automatically hides once the app is already installed and opened standalone.
 */
const InstallAppButton = ({ variant = 'button', className = '', onTriggered }) => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installed, setInstalled] = useState(() => isStandaloneMode());
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setShowGuide(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (installed) return null;

  const handleClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setInstalled(true);
      }
      setDeferredPrompt(null);
      onTriggered?.();
      return;
    }
    setShowGuide(true);
  };

  const ios = isIOSDevice();

  return (
    <>
      {variant === 'menu-item' ? (
        <button
          type="button"
          onClick={handleClick}
          className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm text-blue-600 hover:bg-blue-50 rounded-xl transition-all ${className}`}
        >
          <Download className="w-4 h-4" />
          Install App
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className={className || 'btn-glass py-2 px-3.5 text-sm'}
        >
          <Download className="w-4 h-4" />
          <span>Install App</span>
        </button>
      )}

      {showGuide && (
        <div className="modal-overlay-glass" onClick={() => setShowGuide(false)}>
          <div className="modal-glass max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="icon-container-blue">
                  <Smartphone className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Install MedLocker</h3>
                  <p className="text-xs text-slate-500">Use like a native mobile app</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {ios ? (
              <ol className="space-y-3 text-sm text-slate-700 mb-5">
                <li className="flex items-start gap-2.5">
                  <Share className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                  <span>Safari mein neeche <strong>Share</strong> icon tap karo.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <PlusSquare className="w-4 h-4 text-purple-600 mt-0.5 flex-shrink-0" />
                  <span><strong>&ldquo;Add to Home Screen&rdquo;</strong> select karo.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Download className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <span>Top-right <strong>Add</strong> tap karo — app home screen par aa jayega!</span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-slate-700 mb-5">
                <li className="flex items-start gap-2.5">
                  <Smartphone className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                  <span>Browser menu (<strong>&#8942;</strong>) open karo (Chrome / Edge).</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Download className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <span><strong>&ldquo;Install app&rdquo;</strong> ya <strong>&ldquo;Add to Home screen&rdquo;</strong> tap karo.</span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="btn-glass-primary w-full py-2.5 text-sm"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default InstallAppButton;
