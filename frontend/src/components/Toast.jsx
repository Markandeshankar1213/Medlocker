import { CheckCircle2, XCircle, AlertCircle, X } from 'lucide-react';
import { useEffect } from 'react';

const Toast = ({ message, type = 'success', onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const icons = {
    success: CheckCircle2,
    error: XCircle,
    warning: AlertCircle
  };

  const gradients = {
    success: 'from-emerald-500/20 to-teal-500/20 border-emerald-500/30',
    error: 'from-red-500/20 to-pink-500/20 border-red-500/30',
    warning: 'from-amber-500/20 to-orange-500/20 border-amber-500/30'
  };

  const Icon = icons[type];

  return (
    <div className="toast-glass">
      <div className={`toast-glass-inner bg-gradient-to-r ${gradients[type]}`}>
        <Icon className="w-5 h-5 text-white flex-shrink-0" />
        <p className="text-sm font-medium text-white flex-1">{message}</p>
        <button onClick={onClose} className="text-white/60 hover:text-white">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default Toast;