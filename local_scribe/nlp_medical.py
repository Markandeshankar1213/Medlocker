"""Bilingual (English + Hindi/Hinglish) medical terminology extraction and NegEx-style negation handling.

Runs 100% locally with zero network or cloud calls.
"""

from __future__ import annotations

import re
from typing import Dict, List

# Common clinical symptoms/conditions in English, Hinglish, and Devanagari Hindi
MEDICAL_TERMS: List[Dict[str, str]] = [
    {"term": "fever", "category": "symptom", "patterns": r"\b(fever|pyrexia|temp(?:erature)?|bukhar|bukhaar|taap)\b|बुखार|ताप"},
    {"term": "cough", "category": "symptom", "patterns": r"\b(cough(?:ing)?|khansi|khaansi|khasi)\b|खांसी|खाँसी"},
    {"term": "cold", "category": "symptom", "patterns": r"\b(cold|coryza|runny nose|zukam|zukaam|sardi|nazla)\b|जुकाम|सर्दी|नजला"},
    {"term": "headache", "category": "symptom", "patterns": r"\b(headache|migraine|sar dard|sir dard|sardard)\b|सिरदर्द|सिर दर्द|सर दर्द"},
    {"term": "chest pain", "category": "symptom", "patterns": r"\b(chest pain|chest tightness|seene mein dard|seene me dard|chhati mein dard)\b|सीने में दर्द|छाती में दर्द"},
    {"term": "shortness of breath", "category": "symptom", "patterns": r"\b(shortness of breath|breathless(?:ness)?|dyspnea|saans lene mein taklif|saans phoolna|saans fulna)\b|सांस फूलना|सांस लेने में तकलीफ"},
    {"term": "nausea", "category": "symptom", "patterns": r"\b(nausea|matli|ji michlana|jee michlana)\b|मतली|जी मिचलाना"},
    {"term": "vomiting", "category": "symptom", "patterns": r"\b(vomit(?:ing)?|emesis|ulti|ultee)\b|उल्टी|वमन"},
    {"term": "diarrhea", "category": "symptom", "patterns": r"\b(diarrh(?:ea|oea)|loose motions?|dast|pet kharab)\b|दस्त|लूज मोशन"},
    {"term": "abdominal pain", "category": "symptom", "patterns": r"\b(abdominal pain|stomach pain|stomach ache|pet dard|pet mein dard|pet me dard)\b|पेट दर्द|पेट में दर्द"},
    {"term": "body ache", "category": "symptom", "patterns": r"\b(body ache|body pain|myalgia|badan dard|shareer dard)\b|बदन दर्द|शरीर दर्द"},
    {"term": "fatigue", "category": "symptom", "patterns": r"\b(fatigue|weakness|tiredness|kamzori|thakan|thakaan)\b|कमजोरी|थकान"},
    {"term": "dizziness", "category": "symptom", "patterns": r"\b(dizz(?:y|iness)|vertigo|chakkar)\b|चक्कर"},
    {"term": "sore throat", "category": "symptom", "patterns": r"\b(sore throat|throat pain|gale mein dard|gale me dard|gala kharab|gale mein kharash)\b|गले में दर्द|गले में खराश|गला खराब"},
    {"term": "rash", "category": "symptom", "patterns": r"\b(rash(?:es)?|itching|khujli|daane|dane|allergy rash)\b|खुजली|दाने|चकत्ते"},
    {"term": "swelling", "category": "symptom", "patterns": r"\b(swelling|edema|oedema|sujan|soojan)\b|सूजन"},
    {"term": "joint pain", "category": "symptom", "patterns": r"\b(joint pain|arthralgia|ghutne mein dard|jodon mein dard|jodon ka dard)\b|जोड़ों में दर्द|घुटने में दर्द"},
    {"term": "hypertension", "category": "condition", "patterns": r"\b(hypertension|high bp|high blood pressure|bp high)\b|उच्च रक्तचाप|हाई बीपी"},
    {"term": "diabetes", "category": "condition", "patterns": r"\b(diabetes|sugar|high sugar|dm|diabetic)\b|मधुमेह|शुगर"},
    {"term": "asthma", "category": "condition", "patterns": r"\b(asthma|wheez(?:e|ing)|dama)\b|दमा|अस्थमा"},
    {"term": "infection", "category": "condition", "patterns": r"\b(infection|viral|bacterial|sankraman)\b|संक्रमण|इन्फेक्शन"},
    {"term": "acidity", "category": "condition", "patterns": r"\b(acidity|gas|gastritis|heartburn|jalan|seene mein jalan)\b|एसिडिटी|गैस|जलन"},
]

# Pre-negation triggers (English + Hinglish + Hindi) appearing BEFORE the clinical term
PRE_NEGATION_RE = re.compile(
    r"(?:"
    r"\b(?:no|not|denies|denied|without|absent|negative for|rules? out|ruled out|"
    r"free of|never had|no history of|no signs? of|does not have|doesn't have|"
    r"do not have|don't have|did not have|didn't have|no complaint(?:s)? of|"
    r"nahi|nahin|bina|koyi nahi|koi nahi)\b"
    r"|बिना|कोई\s+नहीं"
    r")",
    re.IGNORECASE,
)

# Post-negation triggers appearing AFTER the clinical term (crucial for Hindi SOV order!)
POST_NEGATION_RE = re.compile(
    r"(?:"
    r"\b(?:is absent|are absent|was absent|absent|not present|not seen|ruled out|"
    r"negative|nahi hai|nahin hai|nahi tha|nahin tha|nahi ho raha|nahi ho rahi|"
    r"nahi hue|nahi hui|nahi hua|nahi aayi|nahi aaya|bilkul nahi|nahi|nahin)\b"
    r"|नहीं\s+है|नहीं\s+था|नहीं\s+थी|नहीं\s+हो\s+रहा|नहीं\s+हो\s+रही|नहीं\s+हुआ|नहीं\s+हुई|नहीं\s+आया|नहीं\s+आयी|बिल्कुल\s+नहीं|नहीं"
    r")",
    re.IGNORECASE,
)

# Guard phrases that look like negation but do NOT negate a finding
PSEUDO_NEGATION_RE = re.compile(
    r"\b(?:no change|no improvement|not only|not just|no relief|no better|not improving)\b"
    r"|कोई\s+सुधार\s+नहीं|आराम\s+नहीं",
    re.IGNORECASE,
)

CLAUSE_SPLIT_RE = re.compile(
    r"[.;!।\n,]+|\b(?:but|however|although|except|only|just|lekin|par|magar|kintu|sirf|bas)\b|लेकिन|परंतु|मगर|सिर्फ|केवल|बस",
    re.IGNORECASE,
)
SENTENCE_SPLIT_RE = re.compile(r"(?<=[.?!।;\n])")

# Common medicine cues for offline fallback extraction
COMMON_MEDICINES_RE = re.compile(
    r"\b("
    r"paracetamol|dolo\s*650|acetaminophen|ibuprofen|combiflam|aspirin|"
    r"amoxicillin|azithromycin|augmentin|cefixime|ciprofloxacin|metronidazole|doxycycline|"
    r"cetirizine|levocetirizine|montelukast|allegra|fexofenadine|"
    r"pantoprazole|omeprazole|rabeprazole|esomeprazole|ranitidine|antacid|"
    r"metformin|glimepiride|amlodipine|telmisartan|losartan|atenolol|atorvastatin|"
    r"ors|ondansetron|domperidone|loperamide|ambroxol|dextromethorphan|benadryl|"
    r"vitamin\s*[a-z0-9]+|zinc|calcium|iron|folic acid|salbutamol|budesonide"
    r")\b",
    re.IGNORECASE,
)

DOSAGE_EXTRACT_RE = re.compile(
    r"(\b\d+(?:\s*-\s*\d+){2}\b|\b\d+\s*(?:mg|ml|mcg|g|tab(?:let)?s?|cap(?:sule)?s?)\b|\b(?:bd|bid|tds|tid|od|hs|sos)\b|(?:twice|thrice|once)\s+(?:a\s+)?day|subah\s+aur\s+raat|khane\s+ke\s+(?:baad|pehle))",
    re.IGNORECASE,
)

DURATION_EXTRACT_RE = re.compile(
    r"\b(\d+\s*(?:days?|din|weeks?|hafta|hafte|months?|mahine))\b",
    re.IGNORECASE,
)


def _split_clauses(text: str) -> List[str]:
    clauses: List[str] = []
    for sentence in SENTENCE_SPLIT_RE.split(text or ""):
        s = sentence.strip()
        if not s:
            continue
        # Interrogative questions (e.g. "Any fever?" / "Koi bukhar hai?") are inquiries, not affirmed findings
        if s.endswith("?"):
            continue
        for c in CLAUSE_SPLIT_RE.split(s):
            cleaned = c.strip()
            if cleaned:
                clauses.append(cleaned)
    return clauses


def _has_window_negation(clause: str, start: int, end: int) -> str | None:
    """Inspect pre- and post-windows around a matched clinical term inside a clause."""
    pre_window = clause[max(0, start - 38):start]
    post_window = clause[end:min(len(clause), end + 34)]

    # Skip pseudo-negations such as "no improvement in fever"
    if PSEUDO_NEGATION_RE.search(pre_window + clause[start:end] + post_window):
        return None

    pre_match = PRE_NEGATION_RE.search(pre_window)
    if pre_match:
        return pre_match.group(0).strip()

    post_match = POST_NEGATION_RE.search(post_window)
    if post_match:
        return post_match.group(0).strip()

    return None


def analyze_medical_text(text: str) -> Dict[str, List[dict]]:
    """Return affirmed and negated clinical mentions from English, Hindi, or Hinglish text."""
    affirmed: List[dict] = []
    negated: List[dict] = []
    seen_affirmed = set()
    seen_negated = set()

    for clause in _split_clauses(text):
        for entry in MEDICAL_TERMS:
            match = re.search(entry["patterns"], clause, re.IGNORECASE)
            if not match:
                continue

            trigger = _has_window_negation(clause, match.start(), match.end())
            item = {
                "term": entry["term"],
                "surface": match.group(0),
                "category": entry["category"],
                "evidence": clause[:140],
            }
            if trigger:
                item["negation_trigger"] = trigger
                if entry["term"] not in seen_negated:
                    seen_negated.add(entry["term"])
                    negated.append(item)
            else:
                if entry["term"] not in seen_affirmed:
                    seen_affirmed.add(entry["term"])
                    affirmed.append(item)

    # Remove from affirmed if explicitly negated later in the same short conversation only when unambiguous
    # (Keep both if a speaker explicitly revised it, so clinician sees the nuance.)
    return {
        "affirmed_terms": affirmed,
        "negated_terms": negated,
    }


def extract_fallback_soap(
    segments: List[dict],
    patient_allergies: str = "",
) -> dict:
    """Deterministic zero-cloud fallback SOAP generator if local Ollama is unreachable."""
    full_text = " ".join(s.get("text", "") for s in segments if s.get("text"))
    nlp = analyze_medical_text(full_text)

    patient_lines = [s.get("text", "").strip() for s in segments if s.get("speaker") == "Patient" and s.get("text")]
    doctor_lines = [s.get("text", "").strip() for s in segments if s.get("speaker") == "Doctor" and s.get("text")]

    affirmed_names = [t["term"] for t in nlp["affirmed_terms"]]
    negated_names = [t["term"] for t in nlp["negated_terms"]]

    # Extract medicine mentions from doctor lines (or full transcript if unattributed)
    med_source = " . ".join(doctor_lines) if doctor_lines else full_text
    medicines: List[dict] = []
    seen_meds = set()
    for match in COMMON_MEDICINES_RE.finditer(med_source):
        med_name = match.group(1).strip().title()
        key = med_name.lower()
        if key in seen_meds:
            continue
        seen_meds.add(key)

        ctx = med_source[max(0, match.start() - 10):min(len(med_source), match.end() + 70)]
        dosage_m = DOSAGE_EXTRACT_RE.search(ctx)
        dur_m = DURATION_EXTRACT_RE.search(ctx)
        medicines.append({
            "medicine": med_name,
            "dosage": dosage_m.group(1).strip() if dosage_m else "1-0-1 After Food",
            "duration": dur_m.group(1).strip() if dur_m else "5 days",
            "quantity": "10 tabs",
        })

    diagnosis = (
        ", ".join(t.title() for t in affirmed_names[:3])
        if affirmed_names
        else "Clinical Evaluation Required"
    )

    subjective_parts = []
    if patient_lines:
        subjective_parts.append(" ".join(patient_lines)[:400])
    elif affirmed_names:
        subjective_parts.append(f"Patient reports {', '.join(affirmed_names)}.")
    if negated_names:
        subjective_parts.append(f"Denies / absent: {', '.join(negated_names)}.")
    if patient_allergies:
        subjective_parts.append(f"Documented allergies: {patient_allergies}.")

    objective_text = (
        "Vitals / examination as discussed during consultation; clinician to verify before signing."
    )
    assessment_text = diagnosis + (
        f" (ruled out: {', '.join(negated_names)})" if negated_names else ""
    )
    if medicines:
        med_summary = "; ".join(f"{m['medicine']} ({m['dosage']}, {m['duration']})" for m in medicines)
        plan_text = f"Advised {med_summary}. Follow up if symptoms persist or worsen."
    else:
        plan_text = "Supportive care and clinical review as discussed. Update medicines before saving."

    return {
        "subjective": " ".join(subjective_parts) or "Consultation transcript recorded locally.",
        "objective": objective_text,
        "assessment": assessment_text,
        "plan": plan_text,
        "diagnosis": diagnosis,
        "medicines": medicines,
        "negated_findings": negated_names,
        "affirmed_findings": affirmed_names,
        "generation_engine": "offline-rule-fallback",
    }
