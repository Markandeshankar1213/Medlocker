/**
 * Helpers for low-literacy friendly prescription guidance:
 * - Visual morning / afternoon / night & meal-timing icons
 * - Free browser Web Speech API read-aloud in Hindi (hi-IN) or English (en-IN)
 */

export const DOSAGE_PRESETS = [
  { label: '1-0-1 After Food', value: '1-0-1 After Food', hint: '🌅 1  🌙 1' },
  { label: '1-1-1 After Food', value: '1-1-1 After Food', hint: '🌅 1  ☀️ 1  🌙 1' },
  { label: '0-0-1 Night', value: '0-0-1 After Food', hint: '🌙 1' },
  { label: '1-0-0 Before Food', value: '1-0-0 Before Food', hint: '🌅 1 (empty)' },
  { label: 'As Needed', value: 'As needed', hint: 'SOS' }
];

/**
 * Parse a doctor's dosage string into visual time-of-day slots and meal instruction.
 * Returns { slots: Array<{ key, icon, label, hiLabel, dose }>, meal: { icon, label, hiLabel } | null } or null.
 */
export const parseDosageSchedule = (dosageText) => {
  const raw = String(dosageText || '').trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();

  let morning = null;
  let afternoon = null;
  let night = null;

  // Match classic Indian Rx pattern like "1-0-1", "1 - 1 - 1", "0-0-1/2", "1-0-1/2"
  const tripleMatch = lower.match(/\b(\d+(?:\.\d+|\/\d+)?)\s*[-–/]\s*(\d+(?:\.\d+|\/\d+)?)\s*[-–/]\s*(\d+(?:\.\d+|\/\d+)?)\b/);
  if (tripleMatch && !tripleMatch[0].includes('mg') && !tripleMatch[0].includes('ml')) {
    const normalizeDose = (v) => (v === '0' ? 0 : v);
    morning = normalizeDose(tripleMatch[1]);
    afternoon = normalizeDose(tripleMatch[2]);
    night = normalizeDose(tripleMatch[3]);
  } else {
    if (/(morning|subah|\bam\b|breakfast|nashta)/i.test(lower)) morning = '1';
    if (/(afternoon|dopahar|lunch|noon)/i.test(lower)) afternoon = '1';
    if (/(night|raat|bedtime|\bhs\b|\bpm\b|dinner|sone)/i.test(lower)) night = '1';

    if (morning === null && afternoon === null && night === null) {
      if (/\b(tds|tid|thrice|3 times|three times)\b/i.test(lower)) {
        morning = '1';
        afternoon = '1';
        night = '1';
      } else if (/\b(bd|bid|twice|2 times|two times)\b/i.test(lower)) {
        morning = '1';
        afternoon = 0;
        night = '1';
      } else if (/\b(od|once daily|once a day|1 time)\b/i.test(lower)) {
        morning = '1';
        afternoon = 0;
        night = 0;
      }
    }
  }

  let meal = null;
  if (/(after food|after meal|after eating|khane ke baad|post meal|\bpc\b|with food|with meal)/i.test(lower)) {
    meal = { icon: '🍽️', label: 'After food', hiLabel: 'खाना खाने के बाद' };
  } else if (/(before food|before meal|empty stomach|khali pet|khane se pehle|\bac\b)/i.test(lower)) {
    meal = { icon: '⏰', label: 'Before food', hiLabel: 'खाना खाने से पहले' };
  }

  const hasTiming = morning !== null || afternoon !== null || night !== null;
  if (!hasTiming && !meal) return null;

  const slots = hasTiming
    ? [
        { key: 'morning', icon: '🌅', label: 'Morning', hiLabel: 'सुबह', dose: morning ?? 0 },
        { key: 'afternoon', icon: '☀️', label: 'Afternoon', hiLabel: 'दोपहर', dose: afternoon ?? 0 },
        { key: 'night', icon: '🌙', label: 'Night', hiLabel: 'रात', dose: night ?? 0 }
      ]
    : [];

  return { slots, meal };
};

/**
 * Convert a prescription into clear spoken instructions in Hindi or English.
 */
export const buildPrescriptionSpeechText = (prescription, lang = 'hi') => {
  const items = prescription?.items || [];
  const isHindi = lang === 'hi';

  if (items.length === 0) {
    return isHindi
      ? 'इस पर्ची में अभी कोई दवाई दर्ज नहीं है।'
      : 'No medicines are listed on this prescription yet.';
  }

  const parts = [];
  if (isHindi) {
    parts.push('मेडलॉकर दवाई निर्देश।');
    items.forEach((item, idx) => {
      const schedule = parseDosageSchedule(item.dosage);
      const medName = item.medicine || `दवाई ${idx + 1}`;
      let line = `दवाई नंबर ${idx + 1}: ${medName}। `;
      if (schedule?.slots?.length) {
        const active = schedule.slots
          .filter((s) => s.dose && s.dose !== 0)
          .map((s) => `${s.hiLabel} ${s.dose === '1' ? 'एक' : s.dose}`);
        if (active.length > 0) {
          line += `यह दवाई ${active.join(', ')} लेनी है। `;
        }
      } else if (item.dosage) {
        line += `खुराक: ${item.dosage}। `;
      }
      if (schedule?.meal) {
        line += `${schedule.meal.hiLabel}। `;
      }
      if (item.duration) {
        line += `${item.duration} तक लें।`;
      }
      parts.push(line);
    });
  } else {
    parts.push('MedLocker medicine instructions.');
    items.forEach((item, idx) => {
      const schedule = parseDosageSchedule(item.dosage);
      const medName = item.medicine || `Medicine ${idx + 1}`;
      let line = `Medicine ${idx + 1}: ${medName}. `;
      if (schedule?.slots?.length) {
        const active = schedule.slots
          .filter((s) => s.dose && s.dose !== 0)
          .map((s) => `${s.dose} in the ${s.label.toLowerCase()}`);
        if (active.length > 0) {
          line += `Take ${active.join(', ')}. `;
        }
      } else if (item.dosage) {
        line += `Dosage: ${item.dosage}. `;
      }
      if (schedule?.meal) {
        line += `${schedule.meal.label}. `;
      }
      if (item.duration) {
        line += `Continue for ${item.duration}.`;
      }
      parts.push(line);
    });
  }

  return parts.join(' ');
};

export const isSpeechSupported = () =>
  typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

export const stopSpeaking = () => {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
};

export const speakText = (text, lang = 'hi', { onEnd, onError } = {}) => {
  if (!isSpeechSupported()) {
    onError?.('Voice read-aloud is not supported in this browser.');
    return false;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const targetLang = lang === 'hi' ? 'hi-IN' : 'en-IN';
  utterance.lang = targetLang;
  utterance.rate = 0.9; // slightly slower for clarity
  utterance.pitch = 1.0;

  const voices = window.speechSynthesis.getVoices?.() || [];
  const match =
    voices.find((v) => v.lang?.toLowerCase() === targetLang.toLowerCase()) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith(lang === 'hi' ? 'hi' : 'en-in')) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith(lang === 'hi' ? 'hi' : 'en'));
  if (match) utterance.voice = match;

  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
  return true;
};

/**
 * Render an HTML snippet for the printed PDF Schedule column (zero raw user HTML unescaped).
 */
export const renderDosageScheduleHtml = (dosageText) => {
  const schedule = parseDosageSchedule(dosageText);
  if (!schedule) return '<span style="color:#94a3b8;font-size:11px;">As prescribed</span>';

  const slotHtml = (schedule.slots || [])
    .map((s) => {
      const active = s.dose && s.dose !== 0;
      const bg = active ? '#dbeafe' : '#f1f5f9';
      const color = active ? '#1e3a8a' : '#94a3b8';
      const border = active ? '#93c5fd' : '#e2e8f0';
      return `<span style="display:inline-flex;align-items:center;gap:2px;padding:2px 6px;border-radius:999px;font-size:10.5px;font-weight:${active ? 700 : 500};background:${bg};color:${color};border:1px solid ${border};margin-right:3px;margin-bottom:2px;">${s.icon} ${s.hiLabel} ${active ? s.dose : '0'}</span>`;
    })
    .join('');

  const mealHtml = schedule.meal
    ? `<div style="margin-top:3px;font-size:10px;color:#334155;font-weight:600;">${schedule.meal.icon} ${schedule.meal.hiLabel} (${schedule.meal.label})</div>`
    : '';

  return `${slotHtml}${mealHtml}`;
};
