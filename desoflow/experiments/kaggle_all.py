"""One-command headless run for a 2x T4 machine (Kaggle 'Save & Run All').

  python -m desoflow.experiments.kaggle_all            # full run
  python -m desoflow.experiments.kaggle_all --quick    # tiny smoke run

Stages: collect -> annotate -> model prefetch -> RQ1 v2 (A-F, one shard per GPU) -> IP-scale sweep
-> metric controls -> part-editing experiment -> statistics -> blinded rating packet -> zip.
A failing stage is reported and the later stages still run. All printed numbers are measured here.
"""
from __future__ import annotations

import argparse
import json
import os
import random
import shutil
import subprocess
import sys
import time
import traceback
import zipfile

import numpy as np
import pandas as pd
from PIL import Image

from desoflow.common import ANN, DATA, OUTPUTS, ROOT, read_jsonl, write_json

STATUS: dict = {}


def run(args: list[str], gpu: int | None = None, log: str | None = None) -> subprocess.Popen:
    env = dict(os.environ)
    if gpu is not None:
        env["CUDA_VISIBLE_DEVICES"] = str(gpu)
    out = open(OUTPUTS / "logs" / log, "w") if log else None
    return subprocess.Popen([sys.executable, "-m", *args], env=env, cwd=ROOT, stdout=out,
                            stderr=subprocess.STDOUT if out else None)


def stage(name: str, fn):
    print(f"\n===== {name} =====", flush=True)
    t0 = time.time()
    try:
        fn()
        STATUS[name] = f"ok ({time.time() - t0:.0f}s)"
    except Exception:
        traceback.print_exc()
        STATUS[name] = "FAILED"
    print(f"----- {name}: {STATUS[name]}", flush=True)


def wait_all(procs, logs):
    codes = [p.wait() for p in procs]
    for lg, c in zip(logs, codes):
        tail = (OUTPUTS / "logs" / lg).read_text(errors="replace").splitlines()[-4:]
        print(lg, "exit", c, *[t[:200] for t in tail], sep="\n  ")
    if any(codes):
        raise RuntimeError(f"exit codes {codes}")


def merge(parts: list[str], dest: str):
    d = OUTPUTS / dest
    (d / "images").mkdir(parents=True, exist_ok=True)
    (d / "tiles").mkdir(exist_ok=True)
    with open(d / "results.jsonl", "w", encoding="utf-8") as fh:
        for p in parts:
            for r in read_jsonl(OUTPUTS / p / "results.jsonl"):
                fh.write(json.dumps(r) + "\n")
            for sub in ("images", "tiles"):
                for f in (OUTPUTS / p / sub).glob("*.png"):
                    shutil.copy(f, d / sub / f.name)
    run(["desoflow.experiments.run_rq1", "--out", dest, "--summary-only"]).wait()


def rq1(out: str, fabrics: int, seeds: list[str], steps: int, strategies: str, ip: float, gpus: int):
    procs, logs, parts = [], [], []
    for g in range(gpus):
        part = f"{out}_shard{g}"
        lg = f"{part}.log"
        procs.append(run(["desoflow.experiments.run_rq1", "--select", "v2", "--per-colour", "4",
                          "--fabrics", str(fabrics), "--seeds", *seeds, "--steps", str(steps),
                          "--strategies", strategies, "--ip-scale", str(ip), "--shard", f"{g}/{gpus}",
                          "--out", part], gpu=g, log=lg))
        logs.append(lg)
        parts.append(part)
    try:
        wait_all(procs, logs)
    finally:
        merge(parts, out)


def statistics():
    from desoflow.study import strategy_tests
    recs = read_jsonl(OUTPUTS / "rq1_v2" / "results.jsonl")
    df = pd.DataFrame([{"fabric": r["fabric"], "strategy": r["strategy"], **r["metrics"]} for r in recs])
    rng = np.random.default_rng(0)
    out = {"validity": {s: f"{int(g['valid'].sum())}/{len(g)}" for s, g in df.groupby("strategy")}, "by_strategy": {}}
    v = df[df["valid"]]
    per_fabric = v.groupby(["fabric", "strategy"])[["FFS", "dE00", "dino_sim", "lpips"]].mean().reset_index()
    for s, g in per_fabric.groupby("strategy"):
        out["by_strategy"][s] = {}
        for m in ["FFS", "dE00", "dino_sim", "lpips"]:
            x = g[m].to_numpy()
            boot = [rng.choice(x, len(x)).mean() for _ in range(5000)]
            out["by_strategy"][s][m] = {"mean": round(float(x.mean()), 3), "n_fabrics": len(x),
                                        "ci95": [round(float(np.percentile(boot, q)), 3) for q in (2.5, 97.5)]}
    # paired tests across fabrics (blocks = fabric). Constructed-with-real-pixels D/E are listed separately.
    t = per_fabric.assign(participant="all", rating=per_fabric["FFS"])
    out["friedman_all"] = strategy_tests(t)
    out["friedman_generative_ABCF"] = strategy_tests(t[t["strategy"].isin(list("ABCF"))])
    write_json(OUTPUTS / "statistics.json", out)
    print(json.dumps(out, indent=1))


def editing_experiment(n: int):
    """Inpaint three garment parts on D2 outputs; record accept / retry / fabric-fallback decisions."""
    from desoflow.editing import edit_part, inpaint_part
    recs = [r for r in read_jsonl(OUTPUTS / "rq1_v2" / "results.jsonl") if r["strategy"] == "E" and r["seed"] == 0][:n]
    d = OUTPUTS / "editing"
    d.mkdir(exist_ok=True)
    rows = []
    for r in recs:
        base = Image.open(OUTPUTS / "rq1_v2" / r["image"]).convert("RGB")
        tile = Image.open(OUTPUTS / "rq1_v2" / "tiles" / f"{r['fabric'][:-4]}.png").convert("RGB")
        prompt = f"{r['fabric_palette']} printed fabric, same pattern, garment detail, flat lay"
        for part in ("neckline", "sleeve_left", "daman"):
            t0 = time.perf_counter()
            res = edit_part(base, r["garment"], part, tile,
                            regenerate=lambda b, m, s: inpaint_part(b, m, s, prompt=prompt, steps=25))
            res["image"].save(d / f"{r['fabric'][:8]}_{part}.png")
            rows.append({"fabric": r["fabric"], "part": part, "final": res["final"], "tries": len(res["trail"]),
                         "seconds": round(time.perf_counter() - t0, 1), "trail": res["trail"]})
    scores = [a["consistency"]["score"] for x in rows for a in x["trail"]
              if a["decision"] != "fabric_fallback" and a["consistency"].get("valid")]
    summ = {"edits": len(rows), "accepted_regenerated": sum(x["final"] == "regenerated" for x in rows),
            "fabric_fallback": sum(x["final"] == "fabric_fallback" for x in rows),
            "inpaint_attempts_scored": len(scores),
            "mean_consistency_of_attempts": round(float(np.mean(scores)), 3) if scores else None,
            "threshold": 0.75, "mean_seconds_per_edit": round(float(np.mean([x["seconds"] for x in rows])), 1) if rows else None}
    write_json(d / "editing.json", {"summary": summ, "rows": rows})
    print(json.dumps(summ, indent=1))


def rating_packet(n_fabrics: int = 10):
    """Blinded, randomised HTML sheet for human raters. The key is stored separately; ratings are NOT generated."""
    recs = [r for r in read_jsonl(OUTPUTS / "rq1_v2" / "results.jsonl") if r["seed"] == 0]
    fabs = sorted({r["fabric"] for r in recs})
    rng = random.Random(42)
    rng.shuffle(fabs)
    d = OUTPUTS / "rating_packet"
    (d / "img").mkdir(parents=True, exist_ok=True)
    key, html = {}, ["<!doctype html><meta charset=utf-8><title>Fabric fidelity rating</title>",
                     "<style>body{font-family:sans-serif;margin:24px}img{width:200px;border:1px solid #ccc}"
                     "figure{display:inline-block;margin:6px;text-align:center}</style>",
                     "<h1>How faithfully does each garment show the reference fabric?</h1>",
                     "<p>Rate each option 1 (not at all) to 5 (exactly). Write ratings in ratings_template.csv.</p>"]
    rows = []
    for i, f in enumerate(fabs[:n_fabrics], 1):
        opts = [r for r in recs if r["fabric"] == f]
        rng.shuffle(opts)
        Image.open(OUTPUTS / "rq1_v2" / "tiles" / f"{f[:-4]}.png").convert("RGB").save(d / "img" / f"f{i}_ref.jpg", quality=90)
        html.append(f"<h2>Fabric {i}</h2><figure><img src='img/f{i}_ref.jpg'><figcaption>REFERENCE</figcaption></figure>")
        for j, r in enumerate(opts):
            code = f"f{i}_{chr(97 + j)}"
            Image.open(OUTPUTS / "rq1_v2" / r["image"]).convert("RGB").save(d / "img" / f"{code}.jpg", quality=90)
            html.append(f"<figure><img src='img/{code}.jpg'><figcaption>{code}</figcaption></figure>")
            key[code] = {"fabric": f, "strategy": r["strategy"]}
            rows.append({"participant": "", "code": code, "rating": ""})
    (d / "index.html").write_text("\n".join(html), encoding="utf-8")
    pd.DataFrame(rows).to_csv(d / "ratings_template.csv", index=False)
    write_json(OUTPUTS / "rating_key.json", key)
    print(f"packet: {len(key)} images over {min(n_fabrics, len(fabs))} fabrics")


def bundle():
    """Small zip (JPEG copies) for download plus tables, provenance and licences."""
    z = ROOT.parent / "desoflow_results.zip"
    tmp = OUTPUTS / "_jpg"
    tmp.mkdir(exist_ok=True)
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as zf:
        for p in OUTPUTS.rglob("*"):
            if not p.is_file() or "_shard" in str(p) or "_jpg" in str(p):
                continue
            arc = str(p.relative_to(ROOT))
            if p.suffix == ".png":
                j = tmp / "x.jpg"
                Image.open(p).convert("RGB").save(j, quality=88)
                zf.write(j, arc[:-4] + ".jpg")
            else:
                zf.write(p, arc)
        for p in [DATA / "metadata.csv", ANN / "annotations.jsonl"]:
            if p.exists():
                zf.write(p, str(p.relative_to(ROOT)))
    print(z, round(z.stat().st_size / 1e6, 1), "MB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--quick", action="store_true")
    ap.add_argument("--target", type=int, default=700)
    a = ap.parse_args()
    import torch
    gpus = max(torch.cuda.device_count(), 1)
    (OUTPUTS / "logs").mkdir(parents=True, exist_ok=True)
    fabrics, seeds, steps = (2, ["0"], 8) if a.quick else (30, ["0", "1", "2"], 30)
    target = 40 if a.quick else a.target
    print("gpus", gpus, "fabrics", fabrics, "seeds", seeds, "steps", steps)

    def collect():
        if run(["desoflow.data.collect", "--target", str(target), "--sources", "openverse", "cleveland", "artic"],
               log="collect.log").wait():
            raise RuntimeError("collect failed")
        if run(["desoflow.data.annotate"], log="annotate.log").wait():
            raise RuntimeError("annotate failed")
        rows = read_jsonl(ANN / "annotations.jsonl")
        print("annotated", len(rows), pd.Series([r["content_type"] for r in rows]).value_counts().to_dict())

    def prefetch():
        code = ("from desoflow.generation import Generator; from desoflow.metrics import Scorer;"
                "Generator(device='cpu'); Scorer(device='cpu')")
        if subprocess.run([sys.executable, "-c", code], cwd=ROOT).returncode:
            raise RuntimeError("model download failed")

    def sweep():
        for ip in (0.3, 0.7):
            name = f"sweep_ip{int(ip * 10)}"
            rq1(name, fabrics, seeds, steps, "BC", ip, gpus)
            print((OUTPUTS / name / "summary.md").read_text())

    def main_run():
        rq1("rq1_v2", fabrics, seeds, steps, "ABCDEF", 0.5, gpus)
        print((OUTPUTS / "rq1_v2" / "summary.md").read_text())
        for g in range(gpus):
            p = OUTPUTS / f"rq1_v2_shard{g}" / "vram.json"
            if p.exists():
                print(p.read_text())

    def controls():
        if run(["desoflow.experiments.metric_controls", "--fabrics", str(max(fabrics, 6))], gpu=0).wait():
            raise RuntimeError("controls failed")

    stage("collect_annotate", collect)
    stage("prefetch_models", prefetch)
    stage("rq1_v2", main_run)
    stage("ip_sweep", sweep)
    stage("metric_controls", controls)
    stage("editing", lambda: editing_experiment(2 if a.quick else 10))
    stage("statistics", statistics)
    stage("rating_packet", rating_packet)
    stage("bundle", bundle)
    write_json(OUTPUTS / "run_status.json", STATUS)
    print("\nSTATUS", json.dumps(STATUS, indent=1))


if __name__ == "__main__":
    main()
