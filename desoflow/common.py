"""Shared helpers: paths, hardware detection, JSONL IO, logging."""
from __future__ import annotations

import json
import logging
import os
import platform
import shutil
import sys
import time
from pathlib import Path
from typing import Iterable, Iterator

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
RAW = DATA / "raw"
PROCESSED = DATA / "processed"
ANN = DATA / "annotations"
SPLITS = DATA / "splits"
OUTPUTS = ROOT / "outputs"
CONFIG = ROOT / "config"
MODELS_CACHE = ROOT / "models_cache"

USER_AGENT = "DesoFlowAcademicResearch/1.0 (university FYP dataset bootstrap; polite rate limits)"


def setup_logging(name: str = "desoflow", level: int = logging.INFO) -> logging.Logger:
    logging.basicConfig(level=level, format="%(asctime)s %(levelname)s %(name)s: %(message)s",
                        datefmt="%H:%M:%S")
    return logging.getLogger(name)


def read_jsonl(path: Path) -> list[dict]:
    if not Path(path).exists():
        return []
    out = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                try:
                    out.append(json.loads(line))
                except json.JSONDecodeError:
                    pass  # tolerate a truncated last line after a crash
    return out


def append_jsonl(path: Path, record: dict) -> None:
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with open(path, "a", encoding="utf-8") as f:
        f.write(json.dumps(record, ensure_ascii=False) + "\n")


def write_json(path: Path, obj) -> None:
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(json.dumps(obj, indent=2, ensure_ascii=False, default=str), encoding="utf-8")


def hardware_report() -> dict:
    """Measured hardware facts. Never guesses: reports what torch/OS actually expose."""
    info: dict = {
        "python": sys.version.split()[0],
        "platform": platform.platform(),
        "cpu": platform.processor(),
        "cpu_threads": os.cpu_count(),
        "disk_free_gb": round(shutil.disk_usage(ROOT).free / 1024 ** 3, 1),
    }
    try:
        import psutil  # optional
        info["ram_gb"] = round(psutil.virtual_memory().total / 1024 ** 3, 1)
    except Exception:
        pass
    try:
        import torch
        info["torch"] = torch.__version__
        info["cuda_available"] = bool(torch.cuda.is_available())
        info["cuda_version"] = getattr(torch.version, "cuda", None)
        if torch.cuda.is_available():
            info["gpus"] = [{
                "name": torch.cuda.get_device_name(i),
                "vram_gb": round(torch.cuda.get_device_properties(i).total_memory / 1024 ** 3, 2),
            } for i in range(torch.cuda.device_count())]
    except Exception as e:  # pragma: no cover
        info["torch_error"] = str(e)
    return info


def pick_device() -> str:
    """cuda if available, else cpu. (No MPS/DirectML path is claimed as tested.)"""
    import torch
    return "cuda" if torch.cuda.is_available() else "cpu"


class Timer:
    def __enter__(self):
        self.t0 = time.perf_counter()
        return self

    def __exit__(self, *a):
        self.seconds = round(time.perf_counter() - self.t0, 2)


def iter_images(folder: Path) -> Iterator[Path]:
    for p in sorted(Path(folder).iterdir()):
        if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
            yield p
