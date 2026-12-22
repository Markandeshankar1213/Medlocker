import { QRCodeSVG } from 'qrcode.react';
import { Copy, Check, Sparkles, CreditCard } from 'lucide-react';
import { useState } from 'react';

const QRDisplay = ({ qrData, patientName, onPrintCard }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!qrData) return;
    await navigator.clipboard.writeText(qrData);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="glass-gradient-border p-8 text-center relative overflow-hidden group">
      {/* Glow Effect */}
      <div className="absolute -inset-1 bg-gradient-to-r from-blue-500/20 to-purple-500/20 blur-xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
      
      {/* Verified Badge */}
      <div className="relative inline-flex items-center gap-2 px-4 py-2 rounded-full bg-green-500/10 border border-green-500/30 mb-6">
        <Sparkles className="w-4 h-4 text-emerald-600" />
        <span className="text-xs font-semibold text-emerald-600 uppercase tracking-wider">
          Verified Health Pass
        </span>
      </div>

      {/* QR Code */}
      <div className="relative bg-white p-6 rounded-2xl inline-block shadow-2xl min-w-[228px] min-h-[228px]">
        {qrData ? (
          <QRCodeSVG
            value={qrData}
            size={180}
            level="H"
            includeMargin={true}
            className="mx-auto"
          />
        ) : (
          <div className="w-[180px] h-[180px] flex items-center justify-center">
            <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-blue-500 animate-spin" />
          </div>
        )}
      </div>
      
      <h3 className="text-xl font-bold text-slate-900 mt-6">{patientName}</h3>
      <p className="text-sm text-slate-500 mt-1 font-mono">
        {qrData ? `ID: ${qrData.substring(0, 14)}…` : 'Generating secure ID...'}
      </p>
      
      {/* Copy Button */}
      <div className="mt-6 flex items-center gap-2 max-w-xs mx-auto">
        <input
          type="text"
          value={qrData || ''}
          readOnly
          placeholder="Loading..."
          className="flex-1 px-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-600 text-xs text-center font-mono"
        />
        <button
          type="button"
          onClick={handleCopy}
          disabled={!qrData}
          className={`p-3 rounded-2xl transition-all duration-300 ${
            copied 
              ? 'bg-green-500/20 border border-green-500/30 text-emerald-600'
              : 'btn-icon-glass'
          }`}
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
        </button>
      </div>

      {onPrintCard && (
        <button
          type="button"
          onClick={onPrintCard}
          disabled={!qrData}
          className="btn-glass-primary w-full max-w-xs mx-auto mt-3 py-2.5 px-4 text-sm disabled:opacity-50"
        >
          <CreditCard className="w-4 h-4" />
          Print Health Card
        </button>
      )}
    </div>
  );
};

export default QRDisplay;