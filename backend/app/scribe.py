"""Optional Cloud Baseline SOAP Summarization Endpoint for MedLocker Hybrid Scribe.

Privacy & Safety Design:
- Opt-in only: requires explicit `cloud_consent: true` from an approved doctor.
- Stateless: never writes consultation transcripts or notes to MongoDB or server logs.
- Lightweight: accepts transcript text only (zero raw audio uploaded to Render).
- Generic engine labels: never leaks internal AI provider names to clients.
"""

from __future__ import annotations

import json
import re
import time
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.ai import generate_text, is_valid_ai_summary
from app.auth import get_current_user, is_user_approved

router = APIRouter(prefix="/scribe", tags=["Scribe"])


class TranscriptSegmentIn(BaseModel):
    speaker: Optional[str] = "Speaker"
    text: str


class CloudSummarizeRequest(BaseModel):
    segments: List[TranscriptSegmentIn]
    language: str = "auto"
    patient_allergies: Optional[str] = ""
    cloud_consent: bool = False


def _extract_json_block(text: str) -> dict:
    cleaned = (text or "").strip()
    # Strip markdown fences if model wraps JSON
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", cleaned, flags=re.IGNORECASE).strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass
    match = re.search(r"\{.*\}", cleaned, re.DOTALL)
    if not match:
        raise ValueError("Response did not contain JSON.")
    return json.loads(match.group(0))


@router.post("/cloud-summarize")
def cloud_summarize_transcript(
    data: CloudSummarizeRequest,
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] != "doctor":
        raise HTTPException(status_code=403, detail="Only doctors can use clinical summarization.")
    if not is_user_approved(current_user):
        raise HTTPException(
            status_code=403,
            detail="Your doctor account is pending admin verification.",
        )
    if not data.cloud_consent:
        raise HTTPException(
            status_code=400,
            detail="Explicit patient consent is required for Cloud Mode.",
        )
    valid_segments = [s for s in data.segments if (s.text or "").strip()]
    if not valid_segments:
        raise HTTPException(status_code=400, detail="Transcript is empty.")

    # Guard against oversized payloads on free-tier hosting
    transcript_lines = "\n".join(
        f"{(s.speaker or 'Speaker').strip()}: {s.text.strip()}"
        for s in valid_segments
    )[:12000]

    lang_note = (
        "Write clear clinical English SOAP sections and preserve medicine names."
        if data.language == "en"
        else "Input may include Hindi, Hinglish, or English. Write clear SOAP sections in simple clinical English (or bilingual where helpful) and preserve exact medicine names."
    )

    prompt = f"""You are a clinical documentation assistant. Convert this consultation transcript into a strictly factual JSON SOAP note.
Rules:
1. NEVER invent symptoms, vitals, or medicines not present in the transcript.
2. CRITICAL SAFETY: Put explicitly denied or absent symptoms under "negated_findings" and NEVER list them as active symptoms or diagnosis.
3. Patient documented allergies: {(data.patient_allergies or '').strip() or 'None'}
4. {lang_note}

Return ONLY raw JSON (no markdown) matching this exact schema:
{{
  "subjective": "concise symptoms, duration, and pertinent negatives",
  "objective": "vitals/exam findings mentioned, or 'Not recorded in audio'",
  "assessment": "likely clinical assessment/diagnosis discussed",
  "plan": "treatment, follow-up, and advice",
  "diagnosis": "short 2-5 word diagnosis title",
  "medicines": [
    {{
      "medicine": "medicine name",
      "dosage": "e.g. 1-0-1 After Food",
      "duration": "e.g. 5 days",
      "quantity": "e.g. 10 tabs"
    }}
  ],
  "negated_findings": ["symptoms explicitly denied or absent"]
}}

Transcript:
{transcript_lines}
"""

    t0 = time.perf_counter()
    raw = generate_text(prompt)
    latency_s = round(time.perf_counter() - t0, 2)

    if not is_valid_ai_summary(raw):
        raise HTTPException(
            status_code=503,
            detail="Cloud summarization service is temporarily unavailable. Use On-Device mode instead.",
        )

    try:
        parsed = _extract_json_block(raw)
    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Cloud service returned an invalid structured note. Please retry or use On-Device mode.",
        )

    meds_out = []
    for m in parsed.get("medicines") or []:
        if isinstance(m, dict) and str(m.get("medicine", "")).strip():
            meds_out.append({
                "medicine": str(m.get("medicine", "")).strip(),
                "dosage": str(m.get("dosage") or "1-0-1 After Food").strip(),
                "duration": str(m.get("duration") or "5 days").strip(),
                "quantity": str(m.get("quantity") or "10 tabs").strip(),
            })

    negs_out = []
    for n in parsed.get("negated_findings") or []:
        cleaned = str(n).strip()
        if cleaned and cleaned not in negs_out:
            negs_out.append(cleaned)

    return {
        "soap_note": {
            "subjective": str(parsed.get("subjective") or "").strip(),
            "objective": str(parsed.get("objective") or "Not recorded in audio.").strip(),
            "assessment": str(parsed.get("assessment") or "").strip(),
            "plan": str(parsed.get("plan") or "").strip(),
            "diagnosis": str(parsed.get("diagnosis") or "Clinical Evaluation").strip(),
            "medicines": meds_out,
            "negated_findings": negs_out,
            "generation_engine": "cloud-baseline",
        },
        "llm_latency_s": latency_s,
        "cloud_exposure": True,
    }
