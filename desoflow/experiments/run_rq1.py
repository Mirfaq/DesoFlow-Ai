"""RQ1 experiment: strategies A/B/C/D on the same fabrics, garments and seeds. Resumable.

Output (all measured, nothing hand-entered):
  outputs/rq1/results.jsonl   one record per image (settings, seed, timing, metrics)
  outputs/rq1/images/*.png    generated images; outputs/rq1/tiles/*.png the input fabric tiles
  outputs/rq1/summary.json / summary.md   means per strategy and per garment
"""
from __future__ import annotations

import argparse
import json
import time

import numpy as np
from PIL import Image

from desoflow import fabric
from desoflow.common import ANN, OUTPUTS, RAW, append_jsonl, hardware_report, pick_device, read_jsonl, setup_logging, write_json
from desoflow.generation import SILHOUETTES, Generator, hybrid_composite, silhouette_region
from desoflow.metrics import Scorer
from desoflow.texture import fold_composite
from desoflow.fabric_select import select_fabrics

log = setup_logging("rq1")
OUT = OUTPUTS / "rq1"
STRATS = "ABCD"


def pick_fabrics(k: int):
    """Fabric close-ups chosen by the CLIP content-type draft label, spread across dominant colours."""
    rows = [r for r in read_jsonl(ANN / "annotations.jsonl") if r["content_type"] == "fabric_closeup"]
    rows.sort(key=lambda r: -r["content_type_scores"]["fabric_closeup"])
    chosen, seen = [], set()
    for r in rows:  # greedy: at most 2 per dominant colour name for diversity
        c = r["palette"][0]["name"]
        if sum(1 for x in chosen if x["palette"][0]["name"] == c) >= 2:
            continue
        chosen.append(r)
        if len(chosen) == k:
            break
    return chosen


def summarize():
    recs = [r for r in read_jsonl(OUT / "results.jsonl") if r.get("metrics", {}).get("valid")]
    allr = read_jsonl(OUT / "results.jsonl")
    keys = ["dE00", "dino_sim", "lpips", "FFS", "clip_prompt_sim"]
    s = {"n_total_records": len(allr), "n_valid": len(recs),
         "n_invalid": len(allr) - len(recs), "by_strategy": {}, "by_garment_strategy_D": {}}
    for st in sorted({r["strategy"] for r in allr}):
        rs = [r for r in recs if r["strategy"] == st]
        s["by_strategy"][st] = {"n": len(rs), **{k: (round(float(np.mean([r["metrics"][k] for r in rs if k in r["metrics"]])), 3)
                                                      if any(k in r["metrics"] for r in rs) else None) for k in keys},
                                **{k + "_std": (round(float(np.std([r["metrics"][k] for r in rs if k in r["metrics"]])), 3)
                                                if any(k in r["metrics"] for r in rs) else None) for k in ["FFS"]}}
        s["by_strategy"][st]["gen_seconds_mean"] = round(float(np.mean([r["gen_seconds"] for r in rs])), 1) if rs else None
    for g in SILHOUETTES:
        rs = [r for r in recs if r["strategy"] == "D" and r["garment"] == g and r["strategy"] == "D"]
        s["by_garment_strategy_D"][g] = {"n": len(rs), "FFS": round(float(np.mean([r["metrics"]["FFS"] for r in rs])), 2) if rs else None}
    write_json(OUT / "summary.json", s)
    lines = ["| Strategy | n | dE00 (lower better) | DINOv2 sim | LPIPS (lower better) | FFS (0-100) | FFS std | CLIP prompt sim | mean gen s |",
             "|---|---|---|---|---|---|---|---|---|"]
    for st, v in s["by_strategy"].items():
        lines.append(f"| {st} | {v['n']} | {v['dE00']} | {v['dino_sim']} | {v['lpips']} | {v['FFS']} | {v['FFS_std']} | {v['clip_prompt_sim']} | {v['gen_seconds_mean']} |")
    (OUT / "summary.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    return s


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fabrics", type=int, default=6)
    ap.add_argument("--seeds", type=int, nargs="+", default=[0, 1])
    ap.add_argument("--steps", type=int, default=20)
    ap.add_argument("--summary-only", action="store_true")
    ap.add_argument("--select", choices=["v1", "v2"], default="v1", help="v2 = auditable fabric filter")
    ap.add_argument("--d2", action="store_true", help="also run D2 (quilted + fold-aware composite)")
    ap.add_argument("--shard", default="0/1", help="i/n: process fabrics where index %% n == i")
    ap.add_argument("--out", default="rq1")
    ap.add_argument("--ip-scale", type=float, default=0.5)
    ap.add_argument("--strategies", default=None, help="subset of ABCDEF (E = D2, F = D2 + harmonise)")
    ap.add_argument("--per-colour", type=int, default=2)
    a = ap.parse_args()
    global OUT, STRATS
    OUT = OUTPUTS / a.out
    STRATS = a.strategies or ("ABCD" + ("E" if a.d2 else ""))
    si, sn = map(int, a.shard.split("/"))
    (OUT / "images").mkdir(parents=True, exist_ok=True)
    (OUT / "tiles").mkdir(parents=True, exist_ok=True)
    if a.summary_only:
        summarize()
        return
    dev = pick_device()
    if a.select == "v2":
        fabs, audit = select_fabrics(a.fabrics, per_colour=a.per_colour)
        write_json(OUT / "fabric_selection_audit.json", audit)
    else:
        fabs = pick_fabrics(a.fabrics)
    fabs = [f for i, f in enumerate(fabs) if i % sn == si]
    if len(fabs) < a.fabrics:
        log.warning("only %d fabric close-ups available (wanted %d)", len(fabs), a.fabrics)
    garments = list(SILHOUETTES)
    done = {(r["fabric"], r["garment"], r["strategy"], r["seed"]) for r in read_jsonl(OUT / "results.jsonl")}
    write_json(OUT / "run_config.json", {"hardware": hardware_report(), "fabrics": [f["filename"] for f in fabs],
                                         "seeds": a.seeds, "steps": a.steps, "ip_scale": a.ip_scale, "select": a.select, "shard": a.shard, "garments": garments,
                                         "started": time.strftime("%Y-%m-%dT%H:%M:%S")})
    gen = Generator(device=dev, steps=a.steps, ip_scale=a.ip_scale)
    scorer = Scorer(device=dev)
    log.info("models loaded on %s", dev)
    for fi, f in enumerate(fabs):
        im = Image.open(RAW / f["filename"]).convert("RGB")
        tile = fabric.center_tile(im)
        tile.save(OUT / "tiles" / f"{f['filename'][:-4]}.png")
        colours = fabric.colour_phrase(f)
        garment = garments[fi % len(garments)]  # same garment for all strategies of one fabric
        for seed in a.seeds:
            c_img = e_img = None
            for st in STRATS:
                key = (f["filename"], garment, st, seed)
                if key in done:
                    continue
                if st == "F":
                    if e_img is None:
                        e_img = Image.open(OUT / "images" / f"{f['filename'][:-4]}_{garment}_E_s{seed}.png")
                    img, info = gen.harmonise(e_img.convert("RGB"), tile, garment, colours, seed)
                elif st in ("D", "E"):
                    if c_img is None:  # C render not in memory (resume): regenerate deterministically
                        c_img = Image.open(OUT / "images" / f"{f['filename'][:-4]}_{garment}_C_s{seed}.png")
                    t0 = time.perf_counter()
                    if st == "D":
                        img = hybrid_composite(c_img, tile, garment)
                    else:
                        img = fold_composite(c_img, tile, silhouette_region(garment), seed=seed)
                    info = {"strategy": st, "prompt": "(composite of C render + real fabric tile)", "seed": seed,
                            "gen_seconds": round(time.perf_counter() - t0, 2), "uses": "C render + real fabric pixels"}
                else:
                    img, info = gen.run(st, garment, tile, colours, seed)
                    if st == "C":
                        c_img = img
                if st == "E":
                    e_img = img
                name = f"{f['filename'][:-4]}_{garment}_{st}_s{seed}.png"
                img.save(OUT / "images" / name)
                region = silhouette_region(garment) if st in ("C", "D", "E", "F") else None  # A/B: auto bg-difference mask
                m = scorer.score(img, tile, prompt=info["prompt"] if st not in ("D", "E") else None, mask=region, seed=seed)
                m["region"] = "known silhouette" if region is not None else "background-difference"
                rec = {"fabric": f["filename"], "fabric_source": f["source"], "fabric_license": f["license"],
                       "fabric_palette": colours, "garment": garment, "strategy": st, "seed": seed,
                       "image": f"images/{name}", "metrics": m, **{k: v for k, v in info.items() if k not in ("strategy", "seed")},
                       "device": dev, "versions": gen.versions,
                       "scope_notes": "SD1.5 (not SDXL); no Pakistani LoRA; D = flat tile composite (no TPS warp); region = bg-difference mask"}
                append_jsonl(OUT / "results.jsonl", rec)
                log.info("%s %s %s s%d  gen=%ss  %s", f["filename"][:8], garment, st, seed, info["gen_seconds"],
                         {k: m.get(k) for k in ("valid", "dE00", "dino_sim", "lpips", "FFS")})
    if dev == "cuda":
        import torch
        write_json(OUT / "vram.json", {"peak_allocated_GB": round(torch.cuda.max_memory_allocated() / 2**30, 2),
                                       "gpu": torch.cuda.get_device_name(0), "strategies": STRATS})
    summarize()


if __name__ == "__main__":
    main()
