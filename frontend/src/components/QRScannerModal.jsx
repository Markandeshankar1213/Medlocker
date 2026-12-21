import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { X, Camera, ImagePlus, AlertCircle, Flashlight, ScanLine } from 'lucide-react';

const SCANNER_REGION_ID = 'medlocker-qr-reader';

/**
 * Payment-app-style live camera QR scanner modal.
 * - Opens rear camera by default on mobile devices.
 * - Automatically stops the camera and fires onScan(decodedText) on first match.
 * - Supports torch toggle (where hardware allows) and gallery image upload fallback.
 */
const QRScannerModal = ({ isOpen, onClose, onScan }) => {
  const scannerRef = useRef(null);
  const fileInputRef = useRef(null);
  const handledRef = useRef(false);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const [starting, setStarting] = useState(true);
  const [error, setError] = useState('');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    handledRef.current = false;
    setStarting(true);
    setError('');
    setTorchSupported(false);
    setTorchOn(false);

    const stopScanner = async () => {
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (!instance) return;
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
      } catch {
        // Ignore stop errors if already stopped
      }
      try {
        instance.clear();
      } catch {
        // Ignore clear errors
      }
    };

    const startScanner = async () => {
      try {
        const instance = new Html5Qrcode(SCANNER_REGION_ID);
        scannerRef.current = instance;

        await instance.start(
          { facingMode: 'environment' },
          {
            fps: 12,
            qrbox: (viewfinderWidth, viewfinderHeight) => {
              const size = Math.max(180, Math.min(260, Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.72)));
              return { width: size, height: size };
            },
            aspectRatio: 1.0,
          },
          async (decodedText) => {
            if (handledRef.current || cancelled) return;
            handledRef.current = true;
            if (navigator.vibrate) {
              try {
                navigator.vibrate(80);
              } catch {
                // Ignore vibrate errors
              }
            }
            await stopScanner();
            onScanRef.current?.(decodedText.trim());
          },
          () => {
            // Ignore per-frame "not found" errors during live scanning
          }
        );

        if (cancelled) {
          await stopScanner();
          return;
        }

        // Check whether rear camera exposes a torch toggle
        try {
          const capabilities = instance.getRunningTrackCameraCapabilities?.();
          if (capabilities?.torchFeature?.()?.isSupported?.()) {
            setTorchSupported(true);
          }
        } catch {
          // Torch not supported on this device/browser
        }
      } catch (err) {
        if (cancelled) return;
        const msg = String(err?.message || err || '');
        if (/permission|denied|notallowed/i.test(msg)) {
          setError('Camera permission denied. Please allow camera access in your browser settings or upload a QR image.');
        } else if (/notfound|no camera/i.test(msg)) {
          setError('No camera found on this device. You can upload a QR screenshot instead.');
        } else {
          setError('Could not start camera. Make sure you are on HTTPS and try again, or upload a QR image.');
        }
      } finally {
        if (!cancelled) setStarting(false);
      }
    };

    // Wait one tick so the target DOM container is mounted
    const timer = setTimeout(startScanner, 50);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      stopScanner();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleToggleTorch = async () => {
    const instance = scannerRef.current;
    if (!instance) return;
    try {
      const next = !torchOn;
      await instance.applyVideoConstraints({ advanced: [{ torch: next }] });
      setTorchOn(next);
    } catch {
      // Ignore unsupported constraint failure
    }
  };

  const handleUploadImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setError('');

    try {
      let instance = scannerRef.current;
      if (instance && instance.isScanning) {
        try {
          await instance.stop();
        } catch {
          // Ignore
        }
      }
      if (!instance) {
        instance = new Html5Qrcode(SCANNER_REGION_ID);
        scannerRef.current = instance;
      }
      const decoded = await instance.scanFile(file, true);
      if (decoded) {
        onScanRef.current?.(decoded.trim());
      }
    } catch {
      setError('No valid QR code found in that image. Please try a clearer photo.');
    }
  };

  return (
    <div className="modal-overlay-glass z-[70]" onClick={onClose}>
      <div
        className="glass-strong w-full max-w-md rounded-3xl overflow-hidden border border-white/20 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="icon-container-blue p-2.5">
              <ScanLine className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white leading-tight">Scan Patient QR</h3>
              <p className="text-xs text-white/50">Point camera at MedLocker QR code</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="p-2 rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Camera Viewfinder */}
        <div className="relative bg-slate-950 aspect-square w-full overflow-hidden">
          <div id={SCANNER_REGION_ID} className="w-full h-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover" />

          {/* Payment-style glowing scan frame overlay */}
          {!error && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative w-56 h-56 sm:w-64 sm:h-64">
                {/* Corner brackets */}
                <span className="absolute top-0 left-0 w-9 h-9 border-t-4 border-l-4 border-blue-400 rounded-tl-2xl" />
                <span className="absolute top-0 right-0 w-9 h-9 border-t-4 border-r-4 border-blue-400 rounded-tr-2xl" />
                <span className="absolute bottom-0 left-0 w-9 h-9 border-b-4 border-l-4 border-blue-400 rounded-bl-2xl" />
                <span className="absolute bottom-0 right-0 w-9 h-9 border-b-4 border-r-4 border-blue-400 rounded-br-2xl" />
                {/* Animated laser scan line */}
                {!starting && <div className="qr-scan-line" />}
              </div>
            </div>
          )}

          {/* Starting overlay */}
          {starting && !error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 gap-3">
              <div className="w-10 h-10 rounded-full border-2 border-white/20 border-t-blue-400 animate-spin" />
              <p className="text-xs text-white/60 flex items-center gap-1.5">
                <Camera className="w-4 h-4" />
                Starting camera...
              </p>
            </div>
          )}

          {/* Error state */}
          {error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/95 p-6 text-center gap-3">
              <div className="p-3 rounded-2xl bg-red-500/15 border border-red-500/30">
                <AlertCircle className="w-6 h-6 text-red-400" />
              </div>
              <p className="text-sm text-white/80 leading-relaxed">{error}</p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 flex items-center justify-between gap-2 bg-slate-900/60 border-t border-white/10">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleUploadImage}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-glass py-2.5 px-4 text-xs sm:text-sm flex-1"
          >
            <ImagePlus className="w-4 h-4" />
            Upload QR Image
          </button>

          {torchSupported && (
            <button
              type="button"
              onClick={handleToggleTorch}
              aria-label="Toggle flashlight"
              className={`btn-icon-glass py-2.5 px-3.5 ${
                torchOn ? 'bg-yellow-400/20 border-yellow-400/40 text-yellow-300' : ''
              }`}
            >
              <Flashlight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default QRScannerModal;
