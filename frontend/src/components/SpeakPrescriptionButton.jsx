import { useEffect, useState } from 'react';
import { Volume2, Square } from 'lucide-react';
import {
  buildPrescriptionSpeechText,
  isSpeechSupported,
  speakText,
  stopSpeaking
} from '../utils/dosageHelpers';

/**
 * Free browser-native Voice Read-Aloud button (Hindi / English) for prescriptions.
 * Helps patients who cannot read easily understand dosage & timing by listening.
 */
const SpeakPrescriptionButton = ({ prescription, onError, compact = false }) => {
  const [speakingLang, setSpeakingLang] = useState(null);

  useEffect(() => {
    return () => {
      if (speakingLang) stopSpeaking();
    };
  }, [speakingLang]);

  if (!isSpeechSupported()) return null;

  const handleSpeak = (lang) => {
    if (speakingLang === lang) {
      stopSpeaking();
      setSpeakingLang(null);
      return;
    }

    const text = buildPrescriptionSpeechText(prescription, lang);
    setSpeakingLang(lang);
    const started = speakText(text, lang, {
      onEnd: () => setSpeakingLang(null),
      onError: (msg) => {
        setSpeakingLang(null);
        onError?.(msg);
      }
    });
    if (!started) setSpeakingLang(null);
  };

  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={() => handleSpeak('hi')}
        title="Listen in Hindi (हिंदी में सुनें)"
        className={`btn-glass py-1.5 px-2.5 text-xs ${
          speakingLang === 'hi'
            ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
            : 'border-amber-200 bg-amber-50 hover:bg-amber-50 text-amber-800'
        }`}
      >
        {speakingLang === 'hi' ? (
          <Square className="w-3 h-3 fill-current" />
        ) : (
          <Volume2 className="w-3.5 h-3.5" />
        )}
        <span>{speakingLang === 'hi' ? 'Stop' : compact ? 'सुनें' : 'सुनें (HI)'}</span>
      </button>

      <button
        type="button"
        onClick={() => handleSpeak('en')}
        title="Listen in English"
        className={`btn-glass py-1.5 px-2 text-[11px] ${
          speakingLang === 'en'
            ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
            : 'text-slate-700'
        }`}
      >
        {speakingLang === 'en' ? (
          <Square className="w-3 h-3 fill-current" />
        ) : (
          'EN'
        )}
      </button>
    </div>
  );
};

export default SpeakPrescriptionButton;
