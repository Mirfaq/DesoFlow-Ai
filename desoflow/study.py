"""User-study analysis (report Sec. 5.11.2). Works on CSVs produced by participants; no data is bundled.

Inputs
  sus.csv      participant, q1..q10               (1-5 Likert)
  ratings.csv  participant, fabric, strategy, rating   (e.g. 1-5, strategy in A,B,C,D)
  confidence.csv participant, before, after        (1-5)
  tasks.csv    participant, task, completed         (0/1)
  ffs.csv      fabric, strategy, FFS, dE00, dino_sim, lpips   (from results.jsonl)

Outputs: SUS, Friedman + Wilcoxon (Holm-corrected) + Kendall's W, confidence change with Wilcoxon,
task-completion table, and an FFS re-fit that searches the weights maximising Spearman correlation
with mean human ratings (reports the correlation honestly, including when it is poor).
"""
from __future__ import annotations

import itertools

import numpy as np
import pandas as pd
from scipy import stats


def sus_scores(df: pd.DataFrame) -> pd.Series:
    q = df[[f"q{i}" for i in range(1, 11)]].astype(float)
    odd = sum(q[f"q{i}"] - 1 for i in (1, 3, 5, 7, 9))
    even = sum(5 - q[f"q{i}"] for i in (2, 4, 6, 8, 10))
    return (odd + even) * 2.5


def holm(pvals: dict) -> dict:
    items = sorted(pvals.items(), key=lambda kv: kv[1])
    m, out, running = len(items), {}, 0.0
    for i, (k, p) in enumerate(items):
        running = max(running, min(1.0, (m - i) * p))
        out[k] = running
    return out


def strategy_tests(ratings: pd.DataFrame) -> dict:
    """Friedman across strategies (blocks = participant x fabric) + pairwise Wilcoxon, Holm-corrected."""
    r = ratings.copy()
    r["block"] = r["participant"].astype(str) + "|" + r["fabric"].astype(str)
    wide = r.pivot_table(index="block", columns="strategy", values="rating", aggfunc="mean").dropna()
    cols = list(wide.columns)
    if len(wide) < 5 or len(cols) < 3:
        return {"error": f"need >=5 complete blocks and >=3 strategies (have {len(wide)}, {len(cols)})"}
    chi, p = stats.friedmanchisquare(*[wide[c] for c in cols])
    n, k = wide.shape
    w = chi / (n * (k - 1))
    pairs = {}
    for a, b in itertools.combinations(cols, 2):
        d = wide[a] - wide[b]
        pairs[f"{a}-{b}"] = 1.0 if np.allclose(d, 0) else float(stats.wilcoxon(wide[a], wide[b]).pvalue)
    adj = holm(pairs)
    return {"n_blocks": n, "strategies": cols, "mean_rating": wide.mean().round(3).to_dict(),
            "friedman_chi2": round(float(chi), 3), "friedman_p": float(p), "kendalls_W": round(float(w), 3),
            "wilcoxon_p_raw": {k_: round(v, 5) for k_, v in pairs.items()},
            "wilcoxon_p_holm": {k_: round(v, 5) for k_, v in adj.items()}}


def confidence_change(df: pd.DataFrame) -> dict:
    d = df["after"] - df["before"]
    res = {"n": len(df), "before_mean": round(df["before"].mean(), 3), "after_mean": round(df["after"].mean(), 3),
           "mean_change": round(float(d.mean()), 3)}
    if len(df) >= 5 and not np.allclose(d, 0):
        res["wilcoxon_p"] = float(stats.wilcoxon(df["before"], df["after"]).pvalue)
    return res


def task_completion(df: pd.DataFrame) -> pd.DataFrame:
    g = df.groupby("task")["completed"].agg(["sum", "count"])
    g["rate"] = (g["sum"] / g["count"]).round(4)
    return g


def refit_ffs(ffs: pd.DataFrame, ratings: pd.DataFrame, step: float = 0.05, de_max: float = 25.0) -> dict:
    """Grid-search (wc, ws, wp) on the simplex maximising Spearman(FFS, mean human rating per fabric x strategy)."""
    hr = ratings.groupby(["fabric", "strategy"])["rating"].mean().rename("human").reset_index()
    d = ffs.merge(hr, on=["fabric", "strategy"]).dropna()
    if len(d) < 8:
        return {"error": f"need >=8 matched (fabric,strategy) pairs, have {len(d)}"}
    comp = np.c_[1 - np.minimum(d["dE00"] / de_max, 1), d["dino_sim"], 1 - d["lpips"]]
    best = (-2, None)
    grid = np.arange(0, 1 + 1e-9, step)
    for wc in grid:
        for ws in grid:
            wp = 1 - wc - ws
            if wp < -1e-9:
                continue
            rho = stats.spearmanr(comp @ np.array([wc, ws, max(wp, 0)]), d["human"]).statistic
            if np.isfinite(rho) and rho > best[0]:
                best = (rho, (round(wc, 2), round(ws, 2), round(max(wp, 0), 2)))
    rep = stats.spearmanr(comp @ np.array([0.40, 0.35, 0.25]), d["human"]).statistic
    return {"n_pairs": len(d), "report_weights": (0.40, 0.35, 0.25), "spearman_report_weights": round(float(rep), 4),
            "best_weights": best[1], "spearman_best": round(float(best[0]), 4),
            "caveat": "best weights are fitted on the same data; with small n they overfit - cross-validate before claiming."}
