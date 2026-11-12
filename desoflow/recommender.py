"""Placement-aware embellishment recommender (report Sec. 5.8, Eq. 5.2).

    S(e,p) = a*sim(e,d) + b*harmony(e,P) + g*scale(e,p,f) + d*style(e,s)

* sim     : cosine of embeddings when both sides have one, otherwise Jaccard of style tags
            (rule-based fallback, as the report allows for the first version).
* harmony : hue relation between trim colour and the fabric palette in CIE LCh.
* scale   : trim width vs placement, and busy prints prefer plainer/narrower trims.
* style   : overlap with the spec's style tags.

The catalogue is NOT bundled with real products: data/catalogue_schema.json documents the format and
`demo_catalogue()` returns clearly labelled synthetic entries used only by tests. Real accuracy
(Top-1 / Top-3) must be computed with `evaluate_agreement` on designer labels.
"""
from __future__ import annotations

import math
import time
from dataclasses import dataclass, field

import numpy as np
from skimage import color

PLACEMENT_WIDTH_MM = {"neckline": (5, 20), "sleeve_hem": (10, 35), "hem": (15, 60),
                      "side_slit": (5, 15), "dupatta_border": (20, 80)}


@dataclass
class Item:
    id: str
    name: str
    type: str                  # lace | button | patch | tassel
    rgb: tuple
    width_mm: float
    style_tags: list = field(default_factory=list)
    placements: list = field(default_factory=list)
    embedding: list | None = None
    synthetic: bool = False


def _lch(rgb):
    lab = color.rgb2lab(np.array(rgb, dtype=float).reshape(1, 1, 3) / 255).reshape(3)
    return lab[0], math.hypot(lab[1], lab[2]), math.degrees(math.atan2(lab[2], lab[1])) % 360


def harmony(item_rgb, palette_rgb: list[tuple]) -> float:
    """1.0 = best. Neutrals/metallics suit anything; otherwise analogous or complementary hue scores high."""
    L, C, h = _lch(item_rgb)
    if C < 12:                                  # near-neutral (white, black, grey, cream)
        return 0.8
    best = 0.0
    for p in palette_rgb:
        Lp, Cp, hp = _lch(p)
        if Cp < 12:
            best = max(best, 0.7)
            continue
        d = abs(h - hp)
        d = min(d, 360 - d)
        analog = max(0.0, 1 - d / 40) * 0.9
        compl = max(0.0, 1 - abs(d - 180) / 30) * 0.95
        mono = 0.85 if (d < 15 and abs(L - Lp) > 20) else 0.0   # same hue, clear lightness step
        best = max(best, analog, compl, mono)
    return float(best)


def scale_fit(item: Item, placement: str, busyness: float) -> float:
    lo, hi = PLACEMENT_WIDTH_MM[placement]
    w = item.width_mm
    width_fit = 1.0 if lo <= w <= hi else max(0.0, 1 - (min(abs(w - lo), abs(w - hi)) / hi))
    # busyness in [0,1]: busy print + wide/loud trim is penalised
    loud = min(1.0, w / hi) * (0.5 + 0.5 * (_lch(item.rgb)[1] / 80))
    return float(width_fit * (1 - 0.6 * busyness * loud))


def _cos(a, b):
    a, b = np.asarray(a, float), np.asarray(b, float)
    return float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-9))


def sim(item: Item, design_emb, design_tags) -> float:
    if item.embedding is not None and design_emb is not None:
        return max(0.0, _cos(item.embedding, design_emb))
    a, b = set(item.style_tags), set(design_tags)
    return len(a & b) / len(a | b) if (a | b) else 0.5


def style(item: Item, tags) -> float:
    a, b = set(item.style_tags), set(tags)
    return len(a & b) / max(1, len(b)) if b else 0.5


def recommend(catalogue: list[Item], palette_rgb, busyness: float, style_tags=(), design_emb=None,
              placements=None, top_k=3, weights=(0.25, 0.30, 0.25, 0.20), variety=0.15):
    """Returns {placement: [ {id, score, parts} ... ]} with MMR-style variety re-ranking by item type."""
    a, b, g, d = weights
    out = {}
    for p in (placements or list(PLACEMENT_WIDTH_MM)):
        scored = []
        for it in catalogue:
            if it.placements and p not in it.placements:
                continue
            parts = {"sim": sim(it, design_emb, style_tags), "harmony": harmony(it.rgb, palette_rgb),
                     "scale": scale_fit(it, p, busyness), "style": style(it, style_tags)}
            s = a * parts["sim"] + b * parts["harmony"] + g * parts["scale"] + d * parts["style"]
            scored.append({"id": it.id, "name": it.name, "type": it.type, "score": round(s, 4),
                           "parts": {k: round(v, 3) for k, v in parts.items()}})
        picked, pool = [], sorted(scored, key=lambda x: -x["score"])
        while pool and len(picked) < top_k:
            for c in pool:
                c["_adj"] = c["score"] - variety * sum(1 for q in picked if q["type"] == c["type"])
            best = max(pool, key=lambda x: x["_adj"])
            pool.remove(best)
            picked.append(best)
        for c in picked:
            c.pop("_adj", None)
        out[p] = picked
    return out


def evaluate_agreement(rows: list[dict]) -> dict:
    """rows: [{'ranked_ids': [...], 'reference_id': '...'}] -> Top-1 / Top-3 agreement with designer choice."""
    n = len(rows)
    if n == 0:
        return {"n": 0}
    t1 = sum(r["ranked_ids"][:1] == [r["reference_id"]] for r in rows)
    t3 = sum(r["reference_id"] in r["ranked_ids"][:3] for r in rows)
    return {"n": n, "top1": t1, "top1_rate": round(t1 / n, 4), "top3": t3, "top3_rate": round(t3 / n, 4)}


def time_recommend(catalogue, palette_rgb, busyness, runs=20, **kw) -> dict:
    ts = []
    for _ in range(runs):
        t = time.perf_counter()
        recommend(catalogue, palette_rgb, busyness, **kw)
        ts.append(time.perf_counter() - t)
    return {"runs": runs, "catalogue_size": len(catalogue), "mean_ms": round(1000 * float(np.mean(ts)), 2),
            "p95_ms": round(1000 * float(np.percentile(ts, 95)), 2)}


def demo_catalogue() -> list[Item]:
    """SYNTHETIC placeholders for tests/demos only - not real products and not a dataset (D6)."""
    mk = lambda i, n, t, rgb, w, tags, pl: Item(f"demo_{i}", f"[synthetic] {n}", t, rgb, w, tags, pl, synthetic=True)
    return [
        mk(1, "gold gota lace", "lace", (205, 165, 70), 30, ["festive", "bridal", "traditional"], ["hem", "sleeve_hem", "dupatta_border"]),
        mk(2, "white cotton lace", "lace", (240, 240, 235), 12, ["casual", "minimal"], ["hem", "sleeve_hem", "neckline"]),
        mk(3, "pearl button", "button", (235, 230, 220), 8, ["formal", "minimal"], ["neckline", "side_slit"]),
        mk(4, "red tassel", "tassel", (180, 30, 40), 25, ["festive", "traditional"], ["dupatta_border", "hem"]),
        mk(5, "navy patch", "patch", (25, 40, 90), 40, ["modern", "casual"], ["sleeve_hem", "hem"]),
        mk(6, "silver lace", "lace", (190, 195, 205), 18, ["formal", "modern"], ["neckline", "hem", "sleeve_hem"]),
    ]
