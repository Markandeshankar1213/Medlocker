"""Local hardware & runtime telemetry helpers for Project 12 evaluation."""

from __future__ import annotations

import os
import platform
import subprocess
from typing import Dict

import psutil


def get_gpu_info() -> Dict[str, object]:
    """Query NVIDIA GPU metadata safely via nvidia-smi without requiring PyTorch."""
    try:
        out = subprocess.check_output(
            [
                "nvidia-smi",
                "--query-gpu=name,memory.total,memory.used,memory.free",
                "--format=csv,noheader,nounits",
            ],
            stderr=subprocess.DEVNULL,
            timeout=3,
            text=True,
        ).strip()
        if not out:
            return {"cuda_available": False}
        first = out.splitlines()[0]
        name, total, used, free = [p.strip() for p in first.split(",")]
        return {
            "cuda_available": True,
            "gpu_name": name,
            "vram_total_mb": int(float(total)),
            "vram_used_mb": int(float(used)),
            "vram_free_mb": int(float(free)),
        }
    except Exception:
        return {"cuda_available": False}


def get_process_ram_mb() -> float:
    proc = psutil.Process(os.getpid())
    return round(proc.memory_info().rss / (1024 * 1024), 1)


def get_system_snapshot() -> Dict[str, object]:
    vm = psutil.virtual_memory()
    return {
        "os": f"{platform.system()} {platform.release()}",
        "cpu_count": psutil.cpu_count(logical=True),
        "ram_total_gb": round(vm.total / (1024 ** 3), 1),
        "ram_available_gb": round(vm.available / (1024 ** 3), 1),
        "process_ram_mb": get_process_ram_mb(),
        "gpu": get_gpu_info(),
    }
