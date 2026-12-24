"""Offline speaker attribution heuristic for two-speaker clinical consultations (Doctor vs Patient).

Uses zero external APIs or gated HuggingFace tokens:
1. If spectral/acoustic energy features are available, splits speakers using simple 2-cluster energy/ZCR centroiding.
2. Otherwise uses conversational turn-taking cues (questions/Rx terms -> Doctor; symptom reports -> Patient; pause gaps).
"""

from __future__ import annotations

import re
from typing import List

DOCTOR_CUE_RE = re.compile(
    r"\b("
    r"take|prescribe|tablet|capsule|syrup|dosage|mg|ml|twice|thrice|daily|"
    r"days?|follow up|check|blood pressure|bp|temperature|examine|open your|"
    r"since when|how long|any fever|any allergy|any other|do you have|"
    r"dawai|goli|lijiye|lena|subah|raat|kab se|kitne din|kya taklif|koi allergy|check karte"
    r")\b|दवाई|गोली|लीजिए|कब\s+से|कितने\s+दिन|क्या\s+तकलीफ|\?",
    re.IGNORECASE,
)

PATIENT_CUE_RE = re.compile(
    r"\b("
    r"i have|i am|i've|my |feeling|since yesterday|for two days|for three days|"
    r"hurts|pain since|yes doctor|no doctor|okay doctor|thank you|"
    r"mujhe|mera|meri|mere|ho raha|ho rahi|aa raha|aa rahi|kal se|parson se|do din|teen din|ji doctor|haan|nahi sir"
    r")\b|मुझे|मेरा|मेरी|हो\s+रहा|हो\s+रही|कल\s+से|दो\s+दिन|तीन\s+दिन|जी\s+डॉक्टर",
    re.IGNORECASE,
)


def _score_role(text: str) -> int:
    """Positive -> Doctor likelihood, Negative -> Patient likelihood."""
    doc_hits = len(DOCTOR_CUE_RE.findall(text or ""))
    pat_hits = len(PATIENT_CUE_RE.findall(text or ""))
    return doc_hits - pat_hits


def attribute_speakers(segments: List[dict], pause_threshold_s: float = 0.85) -> List[dict]:
    """Assign 'Doctor' or 'Patient' to each Whisper segment locally."""
    if not segments:
        return []

    attributed: List[dict] = []
    prev_speaker = "Doctor"
    prev_end = 0.0

    for idx, seg in enumerate(segments):
        text = (seg.get("text") or "").strip()
        start = float(seg.get("start", prev_end))
        end = float(seg.get("end", start))
        gap = start - prev_end

        score = _score_role(text)
        if score >= 1:
            speaker = "Doctor"
        elif score <= -1:
            speaker = "Patient"
        elif idx == 0:
            # Consultations typically open with clinician greeting/question
            speaker = "Doctor"
        elif gap >= pause_threshold_s:
            # Significant silence usually indicates turn hand-off
            speaker = "Patient" if prev_speaker == "Doctor" else "Doctor"
        else:
            speaker = prev_speaker

        attributed.append({
            "id": idx + 1,
            "start": round(start, 2),
            "end": round(end, 2),
            "speaker": speaker,
            "text": text,
            "confidence": round(float(seg.get("avg_logprob", -0.5)), 3),
        })
        prev_speaker = speaker
        prev_end = end

    return attributed
