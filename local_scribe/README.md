# MedLocker Local Ambient Scribe (Project 12)

100% **On-Device Privacy-Preserving Ambient Clinical Documentation** module that runs locally alongside MedLocker without sending any patient audio or consultation text to the cloud.

## Why Separate from `backend/`?
- Keeps the deployed Render backend lightweight (free tier safe) while allowing GPU-accelerated speech understanding (`faster-whisper`) and local LLM SOAP generation (`Ollama`) on your laptop (`16 GB RAM` + `RTX 3050 4 GB VRAM`).

## Quick Start (Windows)

```powershell
cd local_scribe
.\start_scribe.ps1
```

This starts the local-only engine at **`http://127.0.0.1:8010`** and automatically connects to the **Ambient Scribe (Offline)** button inside MedLocker's **Doctor Dashboard**.

## Recommended Local Models (for 4 GB VRAM / 16 GB RAM)
- **Speech-to-Text (`faster-whisper`):**
  - `small` *(Recommended default — great for English & Hindi/Hinglish)*
  - `base` / `tiny` *(Faster; ideal for comparing compression vs accuracy)*
  - `medium` *(Higher accuracy; slower on 4 GB VRAM)*
- **Local LLM (`Ollama`):**
  - `llama3.2:latest` (`2.0 GB`) — fast, fits fully in 4 GB VRAM (great for English)
  - `qwen2.5:7b` (`4.7 GB`) — strong Hindi/English multilingual SOAP generation
  - Optional: `ollama pull qwen2.5:3b` for ultra-fast Hindi + English fully inside VRAM

## Airplane Mode / Offline Privacy Guarantee
1. Temporary audio files are deleted immediately after transcription (`finally: os.remove(tmp_path)`).
2. No API keys, cloud endpoints, or external tokens are used.
3. Research benchmark logs (`benchmarks.jsonl`) stay strictly on your local disk.

## CLI Benchmark Evaluation (On-Device vs Cloud/Gold Note)
```powershell
.\venv\Scripts\python.exe benchmark_eval.py --reference cloud_note.json --candidate local_note.json
```
Outputs **WER**, **Word Edit Distance**, **Medical Term Precision/Recall/F1**, **Negation Preservation**, **Negation Flips (Safety Errors)**, and **SOAP Completeness**.
