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

  const styles = {
    success: {
      box: 'border-emerald-200 bg-white',
      icon: 'text-emerald-600'
    },
    error: {
      box: 'border-red-200 bg-white',
      icon: 'text-red-600'
    },
    warning: {
      box: 'border-amber-200 bg-white',
      icon: 'text-amber-600'
    }
  };

  const Icon = icons[type] || CheckCircle2;
  const activeStyle = styles[type] || styles.success;

  return (
    <div className="toast-glass">
      <div className={`toast-glass-inner ${activeStyle.box}`}>
        <Icon className={`w-5 h-5 flex-shrink-0 ${activeStyle.icon}`} />
        <p className="text-sm font-medium text-slate-900 flex-1">{message}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close notification"
          className="text-slate-400 hover:text-slate-700"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default Toast;
