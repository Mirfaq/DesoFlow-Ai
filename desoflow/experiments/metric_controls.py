"""Metric validity controls for the FFS components (no generation involved, cheap, CPU ok).

Question: do dE00 / DINOv2 / LPIPS / FFS actually *separate* "same fabric" from "different fabric"?
If they do not, FFS differences between strategies would be meaningless.

  positive control : reference tile (centre crop)  vs  a DIFFERENT crop of the same photograph
  negative control : reference tile                vs  a crop of a DIFFERENT fabric (all ordered pairs)
Reports mean +- std of each metric for both classes and the ROC-AUC of each metric as a classifier
(1.0 = perfect separation, 0.5 = useless). Everything is computed from the collected data.
"""
from __future__ import annotations

import argparse
import itertools

import numpy as np
from PIL import Image
from sklearn.metrics import roc_auc_score

from desoflow import fabric
from desoflow.common import OUTPUTS, RAW, pick_device, setup_logging, write_json
from desoflow.fabric_select import select_fabrics
from desoflow.metrics import Scorer

log = setup_logging("controls")


def other_crop(im: Image.Image, size=384) -> Image.Image:
    """Crop from the image's outer region (disjoint from the central 60% tile used as reference)."""
    w, h = im.size
    s = min(w, h)
    c = min(int(s * 0.38), min(w, h))
    # top-left corner block, falls outside the centre 60% crop for any reasonable image
    return im.crop((0, 0, c, c)).resize((size, size), Image.LANCZOS)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fabrics", type=int, default=30)
    a = ap.parse_args()
    fabs, _ = select_fabrics(a.fabrics, per_colour=4)
    log.info("%d fabrics", len(fabs))
    dev = pick_device()
    sc = Scorer(device=dev)
    ims = [Image.open(RAW / f["filename"]).convert("RGB") for f in fabs]
    tiles = [fabric.center_tile(i) for i in ims]
    crops = [other_crop(i) for i in ims]
    full = np.ones((384, 384), bool)
    pos, neg = [], []
    for i, j in itertools.product(range(len(fabs)), repeat=2):
        m = sc.score(crops[j], tiles[i], mask=full, seed=0)
        if not m.get("valid"):
            continue
        (pos if i == j else neg).append(m)
    keys = ["dE00", "dino_sim", "lpips", "FFS"]
    out = {"n_fabrics": len(fabs), "n_pos": len(pos), "n_neg": len(neg), "metrics": {}}
    for k in keys:
        p, n = [m[k] for m in pos], [m[k] for m in neg]
        # lower-is-better metrics are negated so AUC reads 'higher = more similar'
        sign = -1 if k in ("dE00", "lpips") else 1
        y = [1] * len(p) + [0] * len(n)
        out["metrics"][k] = {"pos_mean": round(float(np.mean(p)), 3), "pos_std": round(float(np.std(p)), 3),
                             "neg_mean": round(float(np.mean(n)), 3), "neg_std": round(float(np.std(n)), 3),
                             "auc": round(float(roc_auc_score(y, sign * np.array(p + n))), 3)}
    write_json(OUTPUTS / "metric_controls.json", out)
    lines = ["| metric | same fabric (mean±sd) | different fabric (mean±sd) | ROC-AUC |", "|---|---|---|---|"]
    for k, v in out["metrics"].items():
        lines.append(f"| {k} | {v['pos_mean']} ± {v['pos_std']} | {v['neg_mean']} ± {v['neg_std']} | {v['auc']} |")
    (OUTPUTS / "metric_controls.md").write_text(f"n_pos={len(pos)}, n_neg={len(neg)}\n\n" + "\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
