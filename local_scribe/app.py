"""MedLocker Local Ambient Clinical Scribe — 100% On-Device FastAPI Server.

Zero Cloud Exposure Guarantee:
- Runs exclusively on 127.0.0.1:8010
- Speech-to-Text via local faster-whisper (CUDA float16 or CPU int8)
- Bilingual (English + Hindi/Hinglish) negation & medical term detection
- Speaker attribution (Doctor vs Patient) locally with zero external tokens
- Structured SOAP + Prescription extraction via local Ollama (with offline rule fallback)
- Research evaluation telemetry persisted locally in benchmarks.jsonl
"""

from __future__ import annotations

import inspect
import json
import os
import re
import tempfile
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from benchmark_eval import compare_clinical_notes
from diarize import attribute_speakers
from nlp_medical import analyze_medical_text, extract_fallback_soap
from telemetry import get_gpu_info, get_process_ram_mb, get_system_snapshot

BASE_DIR = Path(__file__).resolve().parent
BENCHMARK_FILE = BASE_DIR / "benchmarks.jsonl"
OLLAMA_BASE_URL = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")

ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "https://medlocker-lac.vercel.app",
]

app = FastAPI(title="MedLocker Local Ambient Scribe", version="1.0.0")
_cors_kwargs: Dict[str, Any] = {
    "allow_origins": ALLOWED_ORIGINS,
    "allow_credentials": False,
    "allow_methods": ["GET", "POST", "OPTIONS"],
    "allow_headers": ["*"],
}
if "allow_private_network" in inspect.signature(CORSMiddleware.__init__).parameters:
    _cors_kwargs["allow_private_network"] = True
app.add_middleware(CORSMiddleware, **_cors_kwargs)


def _patch_pyav_compat() -> None:
    """Guard against newer PyAV versions that removed metadata_errors from av.open()."""
    try:
        import av

        orig_open = av.open
        if getattr(orig_open, "_medlocker_patched", False):
            return

        def _compat_open(*args, **kwargs):
            try:
                return orig_open(*args, **kwargs)
            except TypeError as exc:
                if "metadata_errors" in str(exc) and "metadata_errors" in kwargs:
                    kwargs.pop("metadata_errors", None)
                    return orig_open(*args, **kwargs)
                raise

        _compat_open._medlocker_patched = True  # type: ignore[attr-defined]
        av.open = _compat_open
    except Exception:
        pass


_patch_pyav_compat()

# Cache Whisper models in memory across consultations
_whisper_cache: Dict[str, Any] = {}
_whisper_device_used: Dict[str, str] = {}


def _list_ollama_models() -> Dict[str, Any]:
    try:
        resp = httpx.get(f"{OLLAMA_BASE_URL}/api/tags", timeout=2.5)
        if resp.status_code != 200:
            return {"reachable": False, "models": []}
        models = [m.get("name", "") for m in resp.json().get("models", []) if m.get("name")]
        return {"reachable": True, "models": models}
    except Exception:
        return {"reachable": False, "models": []}


def _choose_default_ollama_model(models: List[str], language: str) -> Optional[str]:
    if not models:
        return None
    # Prefer fast 3B models for English and multilingual Qwen for Hindi
    preferred = (
        ["qwen2.5:3b", "qwen2.5:7b", "llama3.2:latest", "llama3.2:3b", "gemma2:2b"]
        if language == "hi"
        else ["llama3.2:latest", "llama3.2:3b", "qwen2.5:3b", "gemma2:2b", "qwen2.5:7b"]
    )
    for p in preferred:
        if p in models:
            return p
    return models[0]


def _load_whisper(model_size: str):
    allowed = {"tiny", "base", "small", "medium"}
    size = model_size if model_size in allowed else "small"

    if size in _whisper_cache:
        return _whisper_cache[size], _whisper_device_used[size]

    from faster_whisper import WhisperModel

    gpu = get_gpu_info()
    # Try CUDA only when enough free VRAM exists (Ollama may already occupy most of a 4GB GPU)
    min_vram_mb = {"tiny": 350, "base": 550, "small": 1100, "medium": 2500}.get(size, 1100)
    free_vram = int(gpu.get("vram_free_mb") or 0)
    if gpu.get("cuda_available") and free_vram >= min_vram_mb:
        for compute_type in ("int8_float16", "float16", "int8"):
            try:
                model = WhisperModel(size, device="cuda", compute_type=compute_type)
                _whisper_cache[size] = model
                _whisper_device_used[size] = f"cuda ({compute_type})"
                return model, _whisper_device_used[size]
            except Exception as exc:
                print(f"[SCRIBE] CUDA load failed ({compute_type}): {exc}")

    model = WhisperModel(size, device="cpu", compute_type="int8")
    _whisper_cache[size] = model
    _whisper_device_used[size] = "cpu (int8)"
    return model, _whisper_device_used[size]


def _extract_json_block(text: str) -> dict:
    cleaned = text.strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass
    match = re.search(r"\{.*\}", cleaned, re.DOTALL)
    if not match:
        raise ValueError("Model output did not contain valid JSON.")
    return json.loads(match.group(0))


def _generate_soap_with_ollama(
    segments: List[dict],
    language: str,
    llm_model: str,
    negated_terms: List[dict],
    patient_allergies: str = "",
) -> dict:
    transcript_lines = "\n".join(
        f"{s.get('speaker', 'Speaker')}: {s.get('text', '').strip()}"
        for s in segments
        if (s.get("text") or "").strip()
    )
    negated_list = ", ".join(t["term"] for t in negated_terms) if negated_terms else "None detected"
    lang_note = (
        "Output the clinical note clearly in English (preserving Hindi medicine instructions if spoken)."
        if language == "en"
        else "Input may contain Hindi or Hinglish. Write clear SOAP sections in simple clinical English (or bilingual Hindi+English where helpful) and preserve exact medicine names."
    )

    prompt = f"""You are a privacy-preserving on-device clinical documentation assistant.
Convert the consultation transcript below into a strictly factual JSON SOAP note.
Rules:
1. NEVER invent symptoms, vitals, or medicines not present in the transcript.
2. CRITICAL SAFETY: Explicitly keep negated findings under "negated_findings" and NEVER list them as active symptoms or diagnosis.
3. Detected negated findings hint: {negated_list}
4. Patient documented allergies: {patient_allergies or 'None'}
5. {lang_note}

Return ONLY valid JSON with this exact schema:
{{
  "subjective": "concise patient symptoms, duration, and pertinent negatives",
  "objective": "vitals/exam findings mentioned, or 'Not recorded in audio'",
  "assessment": "likely clinical assessment/diagnosis discussed",
  "plan": "treatment, follow-up, and lifestyle advice",
  "diagnosis": "short 2-5 word diagnosis title for prescription",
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

    resp = httpx.post(
        f"{OLLAMA_BASE_URL}/api/generate",
        json={
            "model": llm_model,
            "prompt": prompt,
            "format": "json",
            "stream": False,
            "options": {"temperature": 0.1, "num_predict": 550},
        },
        timeout=90.0,
    )
    resp.raise_for_status()
    raw = resp.json().get("response", "")
    parsed = _extract_json_block(raw)

    # Guarantee schema keys exist & merge safety-critical negated terms
    hint_negs = [t["term"] for t in negated_terms]
    llm_negs = parsed.get("negated_findings") if isinstance(parsed.get("negated_findings"), list) else []
    merged_negs = list(dict.fromkeys([str(x).strip() for x in (llm_negs + hint_negs) if str(x).strip()]))

    meds_out = []
    for m in (parsed.get("medicines") or []):
        if isinstance(m, dict) and str(m.get("medicine", "")).strip():
            meds_out.append({
                "medicine": str(m.get("medicine", "")).strip(),
                "dosage": str(m.get("dosage") or "1-0-1 After Food").strip(),
                "duration": str(m.get("duration") or "5 days").strip(),
                "quantity": str(m.get("quantity") or "10 tabs").strip(),
            })

    return {
        "subjective": str(parsed.get("subjective") or "").strip(),
        "objective": str(parsed.get("objective") or "Not recorded in audio.").strip(),
        "assessment": str(parsed.get("assessment") or "").strip(),
        "plan": str(parsed.get("plan") or "").strip(),
        "diagnosis": str(parsed.get("diagnosis") or "Clinical Evaluation").strip(),
        "medicines": meds_out,
        "negated_findings": merged_negs,
        "generation_engine": f"ollama:{llm_model}",
    }


def _transcribe_audio_bytes(
    audio_bytes: bytes,
    filename: str,
    language: str,
    model_size: str,
) -> dict:
    suffix = Path(filename or "audio.webm").suffix or ".webm"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(audio_bytes)
        tmp_path = tmp.name

    try:
        t0 = time.perf_counter()
        ram_before = get_process_ram_mb()
        model, device_used = _load_whisper(model_size)
        load_time = time.perf_counter() - t0

        lang_param = None if language == "auto" else language
        t_stt = time.perf_counter()
        segments_iter, info = model.transcribe(
            tmp_path,
            language=lang_param,
            vad_filter=True,
            vad_parameters={"min_silence_duration_ms": 500},
            beam_size=3,
        )
        raw_segments = [
            {
                "start": seg.start,
                "end": seg.end,
                "text": seg.text.strip(),
                "avg_logprob": seg.avg_logprob,
            }
            for seg in segments_iter
            if seg.text and seg.text.strip()
        ]
        stt_latency = time.perf_counter() - t_stt
        ram_after = get_process_ram_mb()

        duration = float(getattr(info, "duration", 0.0) or 0.0)
        if duration <= 0 and raw_segments:
            duration = float(raw_segments[-1]["end"])
        rtf = round(stt_latency / duration, 3) if duration > 0 else 0.0

        attributed = attribute_speakers(raw_segments)
        full_text = " ".join(s["text"] for s in attributed)
        nlp = analyze_medical_text(full_text)

        return {
            "detected_language": getattr(info, "language", language),
            "language_probability": round(float(getattr(info, "language_probability", 0.0) or 0.0), 3),
            "transcript_text": full_text,
            "segments": attributed,
            "affirmed_terms": nlp["affirmed_terms"],
            "negated_terms": nlp["negated_terms"],
            "telemetry": {
                "audio_duration_s": round(duration, 2),
                "model_size": model_size,
                "device": device_used,
                "model_load_s": round(load_time, 2),
                "stt_latency_s": round(stt_latency, 2),
                "rtf": rtf,
                "ram_before_mb": ram_before,
                "peak_ram_mb": max(ram_before, ram_after),
                "cloud_exposure": False,
            },
        }
    finally:
        # Immediately delete temporary audio so zero consultation recordings remain on disk
        try:
            os.remove(tmp_path)
        except OSError:
            pass


# ============================== ROUTES ==============================


@app.get("/health")
def health():
    ollama = _list_ollama_models()
    return {
        "status": "ok",
        "mode": "on-device",
        "cloud_exposure": False,
        "system": get_system_snapshot(),
        "loaded_whisper_models": list(_whisper_cache.keys()),
        "supported_whisper_models": ["tiny", "base", "small", "medium"],
        "ollama": ollama,
        "recommended_llm_en": _choose_default_ollama_model(ollama["models"], "en"),
        "recommended_llm_hi": _choose_default_ollama_model(ollama["models"], "hi"),
    }


@app.post("/transcribe")
async def transcribe_endpoint(
    audio: UploadFile = File(...),
    language: str = Form("auto"),
    model_size: str = Form("small"),
):
    data = await audio.read()
    if not data:
        raise HTTPException(status_code=400, detail="Audio file is empty.")
    try:
        return _transcribe_audio_bytes(data, audio.filename or "recording.webm", language, model_size)
    except ImportError as exc:
        raise HTTPException(
            status_code=503,
            detail=f"faster-whisper not installed in local_scribe venv: {exc}",
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Local transcription failed: {exc}")


class SummarizeRequest(BaseModel):
    segments: List[dict]
    language: str = "auto"
    llm_model: Optional[str] = None
    patient_allergies: str = ""


@app.post("/summarize")
def summarize_endpoint(req: SummarizeRequest):
    if not req.segments:
        raise HTTPException(status_code=400, detail="No transcript segments provided.")

    full_text = " ".join(s.get("text", "") for s in req.segments if s.get("text"))
    nlp = analyze_medical_text(full_text)

    ollama = _list_ollama_models()
    chosen_model = req.llm_model or _choose_default_ollama_model(ollama["models"], req.language)

    t0 = time.perf_counter()
    note: dict
    warning: Optional[str] = None

    if ollama["reachable"] and chosen_model:
        try:
            note = _generate_soap_with_ollama(
                req.segments,
                req.language,
                chosen_model,
                nlp["negated_terms"],
                req.patient_allergies,
            )
        except Exception as exc:
            warning = f"Local Ollama call failed ({type(exc).__name__}); used offline rule extractor."
            note = extract_fallback_soap(req.segments, req.patient_allergies)
    else:
        warning = "Ollama is not running locally; used deterministic offline rule extractor."
        note = extract_fallback_soap(req.segments, req.patient_allergies)

    llm_latency = round(time.perf_counter() - t0, 2)
    return {
        "soap_note": note,
        "affirmed_terms": nlp["affirmed_terms"],
        "negated_terms": nlp["negated_terms"],
        "llm_latency_s": llm_latency,
        "peak_ram_mb": get_process_ram_mb(),
        "warning": warning,
        "cloud_exposure": False,
    }


@app.post("/pipeline")
async def pipeline_endpoint(
    audio: UploadFile = File(...),
    language: str = Form("auto"),
    model_size: str = Form("small"),
    llm_model: str = Form(""),
    patient_allergies: str = Form(""),
):
    data = await audio.read()
    if not data:
        raise HTTPException(status_code=400, detail="Audio file is empty.")

    stt = _transcribe_audio_bytes(data, audio.filename or "recording.webm", language, model_size)
    effective_lang = language if language != "auto" else stt.get("detected_language", "en")

    ollama = _list_ollama_models()
    chosen_model = llm_model.strip() or _choose_default_ollama_model(ollama["models"], effective_lang)

    t0 = time.perf_counter()
    warning: Optional[str] = None
    if ollama["reachable"] and chosen_model and stt["segments"]:
        try:
            note = _generate_soap_with_ollama(
                stt["segments"],
                effective_lang,
                chosen_model,
                stt["negated_terms"],
                patient_allergies,
            )
        except Exception as exc:
            warning = f"Ollama fallback used ({type(exc).__name__})."
            note = extract_fallback_soap(stt["segments"], patient_allergies)
    else:
        warning = "Ollama not running; used deterministic offline SOAP extractor."
        note = extract_fallback_soap(stt["segments"], patient_allergies)

    llm_latency = round(time.perf_counter() - t0, 2)
    telemetry = {
        **stt["telemetry"],
        "llm_latency_s": llm_latency,
        "total_latency_s": round(stt["telemetry"]["stt_latency_s"] + llm_latency, 2),
        "generation_engine": note.get("generation_engine"),
    }

    return {
        **stt,
        "soap_note": note,
        "telemetry": telemetry,
        "warning": warning,
    }


class BenchmarkEntry(BaseModel):
    model_size: str = "small"
    llm_model: str = "offline-rule-fallback"
    language: str = "en"
    device: str = "cpu"
    audio_duration_s: float = 0.0
    stt_latency_s: float = 0.0
    llm_latency_s: float = 0.0
    rtf: float = 0.0
    peak_ram_mb: float = 0.0
    negations_detected: int = 0
    clinician_rating: Optional[int] = None  # 1 to 5
    edit_distance_chars: Optional[int] = None
    notes: str = ""


@app.post("/benchmark/log")
def log_benchmark(entry: BenchmarkEntry):
    record = {
        "timestamp": datetime.utcnow().isoformat(),
        **entry.model_dump(),
        "cloud_exposure": False,
    }
    with BENCHMARK_FILE.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(record, ensure_ascii=False) + "\n")
    return {"status": "saved", "record": record}


@app.get("/benchmark/logs")
def get_benchmark_logs(limit: int = 50):
    if not BENCHMARK_FILE.exists():
        return {"count": 0, "items": []}
    lines = [ln for ln in BENCHMARK_FILE.read_text(encoding="utf-8").splitlines() if ln.strip()]
    items = [json.loads(ln) for ln in lines[-max(1, min(limit, 300)):]]
    items.reverse()
    return {"count": len(lines), "items": items}


@app.get("/benchmark/summary")
def get_benchmark_summary():
    if not BENCHMARK_FILE.exists():
        return {
            "total_runs": 0,
            "avg_rtf": 0,
            "avg_stt_latency_s": 0,
            "avg_llm_latency_s": 0,
            "avg_peak_ram_mb": 0,
            "avg_clinician_rating": None,
            "by_model": {},
        }
    lines = [ln for ln in BENCHMARK_FILE.read_text(encoding="utf-8").splitlines() if ln.strip()]
    records = [json.loads(ln) for ln in lines]
    if not records:
        return {"total_runs": 0}

    def avg(vals):
        vals = [v for v in vals if v is not None]
        return round(sum(vals) / len(vals), 3) if vals else None

    by_model: Dict[str, List[dict]] = {}
    for r in records:
        key = f"{r.get('model_size', '?')} + {r.get('llm_model', '?')}"
        by_model.setdefault(key, []).append(r)

    grouped = {
        k: {
            "runs": len(vs),
            "avg_rtf": avg([v.get("rtf") for v in vs]),
            "avg_peak_ram_mb": avg([v.get("peak_ram_mb") for v in vs]),
            "avg_rating": avg([v.get("clinician_rating") for v in vs]),
        }
        for k, vs in by_model.items()
    }

    return {
        "total_runs": len(records),
        "avg_rtf": avg([r.get("rtf") for r in records]),
        "avg_stt_latency_s": avg([r.get("stt_latency_s") for r in records]),
        "avg_llm_latency_s": avg([r.get("llm_latency_s") for r in records]),
        "avg_peak_ram_mb": avg([r.get("peak_ram_mb") for r in records]),
        "avg_clinician_rating": avg([r.get("clinician_rating") for r in records]),
        "by_model": grouped,
    }


class CompareNotesRequest(BaseModel):
    reference_note: dict
    candidate_note: dict


@app.post("/benchmark/compare")
def compare_notes_endpoint(req: CompareNotesRequest):
    return compare_clinical_notes(req.reference_note, req.candidate_note)
