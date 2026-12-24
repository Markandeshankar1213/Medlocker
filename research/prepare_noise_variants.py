"""Generate realistic noisy clinic audio variants (.wav) using pure Python stdlib.

Creates two standardized test variants per clean recording for robustness evaluation:
  - moderate noise (~15 dB SNR, typical AC/fan OPD room)
  - heavy noise    (~5 dB SNR, busy crowded clinic)

Usage:
    python research/prepare_noise_variants.py --input clean_audio.wav --outdir research/audio_noisy
"""

from __future__ import annotations

import argparse
import math
import random
import struct
import wave
from pathlib import Path


def _add_noise(samples: list[int], snr_db: float, seed: int) -> list[int]:
    if not samples:
        return []
    rng = random.Random(seed)
    signal_power = sum(s * s for s in samples) / len(samples)
    if signal_power <= 0:
        return list(samples)
    noise_power = signal_power / (10.0 ** (snr_db / 10.0))
    noise_std = math.sqrt(noise_power)

    # Mild low-pass smoothing to mimic realistic ambient fan/room rumble
    prev_n = 0.0
    out: list[int] = []
    for s in samples:
        white = rng.gauss(0.0, noise_std)
        ambient = 0.65 * prev_n + 0.35 * white
        prev_n = ambient
        mixed = int(round(s + ambient))
        out.append(max(-32768, min(32767, mixed)))
    return out


def process_wav(wav_path: Path, out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    with wave.open(str(wav_path), "rb") as w:
        params = w.getparams()
        if params.sampwidth != 2:
            raise ValueError(f"{wav_path.name}: Only 16-bit PCM WAV files are supported.")
        raw = w.readframes(params.nframes)
        samples = list(struct.unpack(f"<{len(raw)//2}h", raw))

    for label, snr_db, seed in [("moderate_15db", 15.0, 101), ("heavy_5db", 5.0, 202)]:
        noisy = _add_noise(samples, snr_db, seed)
        out_path = out_dir / f"{wav_path.stem}_{label}.wav"
        with wave.open(str(out_path), "wb") as wo:
            wo.setparams(params)
            wo.writeframes(struct.pack(f"<{len(noisy)}h", *noisy))
        print(f"Created: {out_path}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Create clinic noise robustness WAV variants.")
    parser.add_argument("--input", required=True, help="Clean 16-bit PCM .wav file or folder")
    parser.add_argument("--outdir", default="research/audio_noisy", help="Output folder")
    args = parser.parse_args()

    inp = Path(args.input)
    out = Path(args.outdir)
    files = sorted(inp.glob("*.wav")) if inp.is_dir() else [inp]
    if not files:
        raise SystemExit(f"No .wav files found at {inp}")

    for f in files:
        process_wav(f, out)


if __name__ == "__main__":
    main()
