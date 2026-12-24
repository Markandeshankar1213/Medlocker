/**
 * 100% Client-Side Bilingual (English + Hindi + Hinglish) Clinical NLP & Evaluation.
 * Runs completely inside the browser — zero network requests, zero cloud exposure.
 * Mirrors local_scribe/nlp_medical.py, diarize.py, and benchmark_eval.py.
 */

const MEDICAL_TERMS = [
  { term: 'fever', category: 'symptom', re: /\b(fever|pyrexia|temp(?:erature)?|bukhar|bukhaar|taap)\b|बुखार|ताप/i },
  { term: 'cough', category: 'symptom', re: /\b(cough(?:ing)?|khansi|khaansi|khasi)\b|खांसी|खाँसी/i },
  { term: 'cold', category: 'symptom', re: /\b(cold|coryza|runny nose|zukam|zukaam|sardi|nazla)\b|जुकाम|सर्दी|नजला/i },
  { term: 'headache', category: 'symptom', re: /\b(headache|migraine|sar dard|sir dard|sardard)\b|सिरदर्द|सिर दर्द|सर दर्द/i },
  { term: 'chest pain', category: 'symptom', re: /\b(chest pain|chest tightness|seene mein dard|seene me dard|chhati mein dard)\b|सीने में दर्द|छाती में दर्द/i },
  { term: 'shortness of breath', category: 'symptom', re: /\b(shortness of breath|breathless(?:ness)?|dyspnea|saans lene mein taklif|saans phoolna|saans fulna)\b|सांस फूलना|सांस लेने में तकलीफ/i },
  { term: 'nausea', category: 'symptom', re: /\b(nausea|matli|ji michlana|jee michlana)\b|मतली|जी मिचलाना/i },
  { term: 'vomiting', category: 'symptom', re: /\b(vomit(?:ing)?|emesis|ulti|ultee)\b|उल्टी|वमन/i },
  { term: 'diarrhea', category: 'symptom', re: /\b(diarrh(?:ea|oea)|loose motions?|dast|pet kharab)\b|दस्त|लूज मोशन/i },
  { term: 'abdominal pain', category: 'symptom', re: /\b(abdominal pain|stomach pain|stomach ache|pet dard|pet mein dard|pet me dard)\b|पेट दर्द|पेट में दर्द/i },
  { term: 'body ache', category: 'symptom', re: /\b(body ache|body pain|myalgia|badan dard|shareer dard)\b|बदन दर्द|शरीर दर्द/i },
  { term: 'fatigue', category: 'symptom', re: /\b(fatigue|weakness|tiredness|kamzori|thakan|thakaan)\b|कमजोरी|थकान/i },
  { term: 'dizziness', category: 'symptom', re: /\b(dizz(?:y|iness)|vertigo|chakkar)\b|चक्कर/i },
  { term: 'sore throat', category: 'symptom', re: /\b(sore throat|throat pain|gale mein dard|gale me dard|gala kharab|gale mein kharash)\b|गले में दर्द|गले में खराश|गला खराब/i },
  { term: 'rash', category: 'symptom', re: /\b(rash(?:es)?|itching|khujli|daane|dane|allergy rash)\b|खुजली|दाने|चकत्ते/i },
  { term: 'swelling', category: 'symptom', re: /\b(swelling|edema|oedema|sujan|soojan)\b|सूजन/i },
  { term: 'joint pain', category: 'symptom', re: /\b(joint pain|arthralgia|ghutne mein dard|jodon mein dard|jodon ka dard)\b|जोड़ों में दर्द|घुटने में दर्द/i },
  { term: 'hypertension', category: 'condition', re: /\b(hypertension|high bp|high blood pressure|bp high)\b|उच्च रक्तचाप|हाई बीपी/i },
  { term: 'diabetes', category: 'condition', re: /\b(diabetes|sugar|high sugar|dm|diabetic)\b|मधुमेह|शुगर/i },
  { term: 'asthma', category: 'condition', re: /\b(asthma|wheez(?:e|ing)|dama)\b|दमा|अस्थमा/i },
  { term: 'infection', category: 'condition', re: /\b(infection|viral|bacterial|sankraman)\b|संक्रमण|इन्फेक्शन/i },
  { term: 'acidity', category: 'condition', re: /\b(acidity|gas|gastritis|heartburn|jalan|seene mein jalan)\b|एसिडिटी|गैस|जलन/i }
];

const PRE_NEG_RE =
  /(?:\b(?:no|not|denies|denied|without|absent|negative for|rules? out|ruled out|free of|never had|no history of|no signs? of|does not have|doesn't have|do not have|don't have|did not have|didn't have|no complaint(?:s)? of|nahi|nahin|bina|koyi nahi|koi nahi)\b|बिना|कोई\s+नहीं)/i;

const POST_NEG_RE =
  /(?:\b(?:is absent|are absent|was absent|absent|not present|not seen|ruled out|negative|nahi hai|nahin hai|nahi tha|nahin tha|nahi ho raha|nahi ho rahi|nahi hue|nahi hui|nahi hua|nahi aayi|nahi aaya|bilkul nahi|nahi|nahin)\b|नहीं\s+है|नहीं\s+था|नहीं\s+थी|नहीं\s+हो\s+रहा|नहीं\s+हो\s+रही|नहीं\s+हुआ|नहीं\s+हुई|नहीं\s+आया|नहीं\s+आयी|बिल्कुल\s+नहीं|नहीं)/i;

const PSEUDO_NEG_RE =
  /\b(?:no change|no improvement|not only|not just|no relief|no better|not improving)\b|कोई\s+सुधार\s+नहीं|आराम\s+नहीं/i;

const SENTENCE_SPLIT_RE = /(?<=[.?!।;\n])/;
const CLAUSE_SPLIT_RE =
  /[.;!।\n,]+|\b(?:but|however|although|except|only|just|lekin|par|magar|kintu|sirf|bas)\b|लेकिन|परंतु|मगर|सिर्फ|केवल|बस/i;

const DOCTOR_CUE_RE =
  /\b(?:take|prescribe|tablet|capsule|syrup|dosage|mg|ml|twice|thrice|daily|days?|follow up|check|blood pressure|bp|temperature|examine|open your|since when|how long|any fever|any allergy|any other|do you have|dawai|goli|lijiye|lena|subah|raat|kab se|kitne din|kya taklif|koi allergy|check karte)\b|दवाई|गोली|लीजिए|कब\s+से|कितने\s+दिन|क्या\s+तकलीफ|\?/gi;

const PATIENT_CUE_RE =
  /\b(?:i have|i am|i've|my |feeling|since yesterday|for two days|for three days|hurts|pain since|yes doctor|no doctor|okay doctor|thank you|mujhe|mera|meri|mere|ho raha|ho rahi|aa raha|aa rahi|kal se|parson se|do din|teen din|ji doctor|haan|nahi sir)\b|मुझे|मेरा|मेरी|हो\s+रहा|हो\s+रही|कल\s+से|दो\s+दिन|तीन\s+दिन|जी\s+डॉक्टर/gi;

const COMMON_MEDS_RE =
  /\b(paracetamol|dolo\s*650|acetaminophen|ibuprofen|combiflam|aspirin|amoxicillin|azithromycin|augmentin|cefixime|ciprofloxacin|metronidazole|doxycycline|cetirizine|levocetirizine|montelukast|allegra|fexofenadine|pantoprazole|omeprazole|rabeprazole|esomeprazole|ranitidine|antacid|metformin|glimepiride|amlodipine|telmisartan|losartan|atenolol|atorvastatin|ors|ondansetron|domperidone|loperamide|ambroxol|dextromethorphan|benadryl|vitamin\s*[a-z0-9]+|zinc|calcium|iron|folic acid|salbutamol|budesonide)\b/gi;

const DOSAGE_RE =
  /(\b\d+(?:\s*-\s*\d+){2}\b|\b\d+\s*(?:mg|ml|mcg|g|tab(?:let)?s?|cap(?:sule)?s?)\b|\b(?:bd|bid|tds|tid|od|hs|sos)\b|(?:twice|thrice|once)\s+(?:a\s+)?day|subah\s+aur\s+raat|khane\s+ke\s+(?:baad|pehle))/i;

const DURATION_RE = /\b(\d+\s*(?:days?|din|weeks?|hafta|hafte|months?|mahine))\b/i;

const splitClauses = (text) => {
  const clauses = [];
  for (const sentence of String(text || '').split(SENTENCE_SPLIT_RE)) {
    const s = sentence.trim();
    if (!s || s.endsWith('?')) continue;
    for (const c of s.split(CLAUSE_SPLIT_RE)) {
      const cleaned = c.trim();
      if (cleaned) clauses.push(cleaned);
    }
  }
  return clauses;
};

const findWindowNegation = (clause, start, end) => {
  const pre = clause.slice(Math.max(0, start - 38), start);
  const post = clause.slice(end, Math.min(clause.length, end + 34));
  const full = pre + clause.slice(start, end) + post;
  if (PSEUDO_NEG_RE.test(full)) return null;

  const preMatch = pre.match(PRE_NEG_RE);
  if (preMatch) return preMatch[0].trim();

  const postMatch = post.match(POST_NEG_RE);
  if (postMatch) return postMatch[0].trim();

  return null;
};

export const analyzeMedicalTextLocal = (text) => {
  const affirmed = [];
  const negated = [];
  const seenAff = new Set();
  const seenNeg = new Set();

  for (const clause of splitClauses(text)) {
    for (const entry of MEDICAL_TERMS) {
      const match = clause.match(entry.re);
      if (!match || match.index === undefined) continue;

      const trigger = findWindowNegation(clause, match.index, match.index + match[0].length);
      const item = {
        term: entry.term,
        surface: match[0],
        category: entry.category,
        evidence: clause.slice(0, 140)
      };

      if (trigger) {
        item.negation_trigger = trigger;
        if (!seenNeg.has(entry.term)) {
          seenNeg.add(entry.term);
          negated.push(item);
        }
      } else if (!seenAff.has(entry.term)) {
        seenAff.add(entry.term);
        affirmed.push(item);
      }
    }
  }

  return { affirmed_terms: affirmed, negated_terms: negated };
};

export const attributeSpeakersLocal = (segments, pauseThresholdSec = 0.85) => {
  if (!Array.isArray(segments) || segments.length === 0) return [];
  let prevSpeaker = 'Doctor';
  let prevEnd = 0;

  return segments.map((seg, idx) => {
    const text = String(seg.text || '').trim();
    const start = Number.isFinite(seg.start) ? seg.start : prevEnd;
    const end = Number.isFinite(seg.end) ? seg.end : start;
    const gap = start - prevEnd;

    const docHits = (text.match(DOCTOR_CUE_RE) || []).length;
    const patHits = (text.match(PATIENT_CUE_RE) || []).length;
    const score = docHits - patHits;

    let speaker;
    if (score >= 1) speaker = 'Doctor';
    else if (score <= -1) speaker = 'Patient';
    else if (idx === 0) speaker = 'Doctor';
    else if (gap >= pauseThresholdSec) speaker = prevSpeaker === 'Doctor' ? 'Patient' : 'Doctor';
    else speaker = prevSpeaker;

    prevSpeaker = speaker;
    prevEnd = end;

    return {
      id: idx + 1,
      start: Number(start.toFixed(2)),
      end: Number(end.toFixed(2)),
      speaker,
      text
    };
  });
};

const titleCase = (str) =>
  String(str || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');

export const buildOfflineSoapLocal = (segments, patientAllergies = '') => {
  const fullText = (segments || []).map((s) => s.text || '').join(' ');
  const nlp = analyzeMedicalTextLocal(fullText);

  const patientLines = (segments || [])
    .filter((s) => s.speaker === 'Patient' && s.text)
    .map((s) => s.text.trim());
  const doctorLines = (segments || [])
    .filter((s) => s.speaker === 'Doctor' && s.text)
    .map((s) => s.text.trim());

  const affirmedNames = nlp.affirmed_terms.map((t) => t.term);
  const negatedNames = nlp.negated_terms.map((t) => t.term);

  const medSource = doctorLines.length ? doctorLines.join(' . ') : fullText;
  const medicines = [];
  const seenMeds = new Set();
  for (const match of medSource.matchAll(COMMON_MEDS_RE)) {
    const medName = titleCase(match[1].trim());
    const key = medName.toLowerCase();
    if (seenMeds.has(key)) continue;
    seenMeds.add(key);

    const idx = match.index || 0;
    const ctx = medSource.slice(Math.max(0, idx - 10), Math.min(medSource.length, idx + match[0].length + 70));
    const dosageM = ctx.match(DOSAGE_RE);
    const durM = ctx.match(DURATION_RE);

    medicines.push({
      medicine: medName,
      dosage: dosageM ? dosageM[1].trim() : '1-0-1 After Food',
      duration: durM ? durM[1].trim() : '5 days',
      quantity: '10 tabs'
    });
  }

  const diagnosis = affirmedNames.length
    ? affirmedNames.slice(0, 3).map(titleCase).join(', ')
    : 'Clinical Evaluation Required';

  const subjParts = [];
  if (patientLines.length) subjParts.push(patientLines.join(' ').slice(0, 400));
  else if (affirmedNames.length) subjParts.push(`Patient reports ${affirmedNames.join(', ')}.`);
  if (negatedNames.length) subjParts.push(`Denies / absent: ${negatedNames.join(', ')}.`);
  if (patientAllergies) subjParts.push(`Documented allergies: ${patientAllergies}.`);

  const planText = medicines.length
    ? `Advised ${medicines.map((m) => `${m.medicine} (${m.dosage}, ${m.duration})`).join('; ')}. Follow up if symptoms persist.`
    : 'Supportive care and clinical review as discussed. Update medicines before saving.';

  return {
    soap_note: {
      subjective: subjParts.join(' ') || 'Consultation recorded on-device.',
      objective: 'Vitals / exam findings as discussed; clinician to verify before signing.',
      assessment: diagnosis + (negatedNames.length ? ` (ruled out: ${negatedNames.join(', ')})` : ''),
      plan: planText,
      diagnosis,
      medicines,
      negated_findings: negatedNames,
      affirmed_findings: affirmedNames,
      generation_engine: 'browser-on-device'
    },
    affirmed_terms: nlp.affirmed_terms,
    negated_terms: nlp.negated_terms
  };
};

const normalizeWords = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/[^\w\s\u0900-\u097F]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

const levenshtein = (a, b) => {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i += 1) {
    const curr = [i];
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = curr;
  }
  return prev[n];
};

export const compareSoapNotesLocal = (cloudRef, onDeviceCand) => {
  const sections = ['subjective', 'objective', 'assessment', 'plan'];
  const joinNote = (note) =>
    [...sections, 'diagnosis']
      .map((k) => String(note?.[k] || '').trim())
      .filter(Boolean)
      .join('. ');

  const refText = joinNote(cloudRef);
  const candText = joinNote(onDeviceCand);
  const refNlp = analyzeMedicalTextLocal(refText);
  const candNlp = analyzeMedicalTextLocal(candText);

  const refTerms = new Set(refNlp.affirmed_terms.map((t) => t.term));
  const candTerms = new Set(candNlp.affirmed_terms.map((t) => t.term));
  const shared = [...refTerms].filter((t) => candTerms.has(t));
  const tp = shared.length;
  const precision = candTerms.size ? tp / candTerms.size : refTerms.size === 0 ? 1 : 0;
  const recall = refTerms.size ? tp / refTerms.size : 1;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  const refNeg = new Set([
    ...refNlp.negated_terms.map((t) => t.term),
    ...(cloudRef?.negated_findings || []).map((x) => String(x).toLowerCase())
  ]);
  const candNeg = new Set([
    ...candNlp.negated_terms.map((t) => t.term),
    ...(onDeviceCand?.negated_findings || []).map((x) => String(x).toLowerCase())
  ]);
  const negMatches = [...refNeg].filter((t) => candNeg.has(t)).length;
  const negPreserved = refNeg.size ? negMatches / refNeg.size : 1;
  const safetyFlips = [...refNeg].filter((t) => candTerms.has(t));

  const completeness =
    sections.filter((s) => String(onDeviceCand?.[s] || '').trim()).length / sections.length;

  const refWords = normalizeWords(refText);
  const candWords = normalizeWords(candText);
  const wordDist = levenshtein(refWords, candWords);

  return {
    term_f1: Number(f1.toFixed(3)),
    term_precision: Number(precision.toFixed(3)),
    term_recall: Number(recall.toFixed(3)),
    negation_preservation: Number(negPreserved.toFixed(3)),
    negation_flips_safety_errors: safetyFlips,
    soap_completeness: Number(completeness.toFixed(3)),
    word_edit_distance: wordDist,
    shared_terms: shared.sort(),
    missed_terms: [...refTerms].filter((t) => !candTerms.has(t)).sort(),
    extra_terms: [...candTerms].filter((t) => !refTerms.has(t)).sort()
  };
};
