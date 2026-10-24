"""Automatic selection of *usable* fabric references from the annotated pool.

Pilot lesson: a CLIP 'fabric close-up' label alone admitted a hand-held cloth and a bokeh photo, and strategy D
then copied the hand onto the garment. This module adds cheap, explainable checks (no extra models):

  skin     : fraction of skin-coloured pixels (YCrCb rule) must be small
  sharp    : Laplacian variance of the central tile (rejects bokeh / out-of-focus)
  uniform  : stationarity - four sub-patches of the tile must have similar colour (dE00) and edge density,
             otherwise the crop is not a single textile surface
  clip     : fabric-close-up CLIP score from the annotation pass

Every rejection records its reason so selection is auditable.
"""
from __future__ import annotations

import cv2
import numpy as np
from PIL import Image

from desoflow import fabric
from desoflow.common import ANN, RAW, read_jsonl
from desoflow.metrics import delta_e00, mean_lab


def skin_fraction(im: Image.Image) -> float:
    ycc = cv2.cvtColor(np.asarray(im.convert("RGB")), cv2.COLOR_RGB2YCrCb)
    cr, cb = ycc[..., 1], ycc[..., 2]
    return float(((cr > 135) & (cr < 175) & (cb > 85) & (cb < 128)).mean())


def stationarity(tile: Image.Image) -> dict:
    a = np.asarray(tile.convert("RGB"))
    h, w = a.shape[:2]
    quads = [a[:h // 2, :w // 2], a[:h // 2, w // 2:], a[h // 2:, :w // 2], a[h // 2:, w // 2:]]
    labs = [mean_lab(Image.fromarray(q)) for q in quads]
    de = max(delta_e00(labs[i], labs[j]) for i in range(4) for j in range(i + 1, 4))
    ed = [float((cv2.Canny(cv2.cvtColor(q, cv2.COLOR_RGB2GRAY), 70, 150) > 0).mean()) for q in quads]
    return {"max_quad_dE00": round(de, 2), "edge_ratio": round(min(ed) / max(max(ed), 1e-4), 3)}


def assess(filename: str, clip_score: float, min_clip=0.05, max_skin=1.1, min_sharp=60.0,
           max_quad_de=16.0, min_edge_ratio=0.40) -> dict:
    im = Image.open(RAW / filename).convert("RGB")
    tile = fabric.center_tile(im)
    sk = skin_fraction(tile)
    g = cv2.cvtColor(np.asarray(tile), cv2.COLOR_RGB2GRAY)
    sharp = float(cv2.Laplacian(g, cv2.CV_64F).var())
    st = stationarity(tile)
    reasons = []
    if clip_score < min_clip:
        reasons.append(f"clip<{min_clip}")
    if sk > max_skin:
        reasons.append(f"skin {sk:.3f}")
    if sharp < min_sharp:
        reasons.append(f"blurry {sharp:.0f}")
    if st["max_quad_dE00"] > max_quad_de:
        reasons.append(f"non-uniform dE {st['max_quad_dE00']}")
    if st["edge_ratio"] < min_edge_ratio:
        reasons.append(f"edge-ratio {st['edge_ratio']}")
    return {"filename": filename, "ok": not reasons, "reasons": reasons, "skin": round(sk, 4),
            "sharp": round(sharp, 1), "clip": round(clip_score, 3), **st}


def select_fabrics(k: int, per_colour: int = 2, **kw):
    """Return (chosen annotation rows, audit list of every assessed candidate)."""
    rows = read_jsonl(ANN / "annotations.jsonl")
    cand = [r for r in rows if r["content_type"] in ("fabric_closeup", "museum_object") or r["domain"] == "fabric"]
    cand.sort(key=lambda r: -r["content_type_scores"]["fabric_closeup"])
    chosen, audit = [], []
    for r in cand:
        a = assess(r["filename"], r["content_type_scores"]["fabric_closeup"], **kw)
        audit.append(a)
        if not a["ok"]:
            continue
        c = r["palette"][0]["name"]
        if sum(1 for x in chosen if x["palette"][0]["name"] == c) >= per_colour:
            continue
        chosen.append(r)
        if len(chosen) == k:
            break
    return chosen, audit
