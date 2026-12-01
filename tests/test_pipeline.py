"""Logic tests. Synthetic data here exists ONLY to test code paths - none of it is reported as a result."""
import io

import numpy as np
import pandas as pd
import pytest
from PIL import Image, ImageDraw

from desoflow import spec as sp
from desoflow.editing import edit_part, part_mask, print_consistency
from desoflow.generation import SILHOUETTES, hybrid_composite, silhouette_region
from desoflow.metrics import delta_e00, garment_mask, mean_lab
from desoflow.recommender import demo_catalogue, evaluate_agreement, harmony, recommend
from desoflow.study import holm, refit_ffs, strategy_tests, sus_scores
from desoflow.versioning import VersionStore


def stripe_tile(n=384):
    a = np.zeros((n, n, 3), np.uint8)
    for x in range(n):
        a[:, x] = (200, 60, 70) if (x // 24) % 2 else (30, 90, 160)
    return Image.fromarray(a)


# ---- spec
def test_parse_english_and_urdu():
    s = sp.parse_text("A-line kameez with gol gala, full sleeves and gold gota lace on the daman")
    assert (s.garment, s.neckline, s.sleeves) == ("a_line_kameez", "round_gol_gala", "full")
    assert s.border == "gota" or s.embellishment == "lace"
    assert sp.validate(s) == []


def test_parse_reports_defaults():
    assert "defaults used" in sp.parse_text("something nice").notes


def test_validate_rejects_bad_value():
    assert sp.validate({**sp.DesignSpec().to_dict(), "sleeves": "wings"})


# ---- versioning
def test_version_tree_never_overwrites():
    s = VersionStore()
    a = s.add({"sleeves": "short"})
    b = s.add({"sleeves": "full"}, parent_id=a, kind="edit")
    c = s.restore(a)
    assert s.get(a)["spec"]["sleeves"] == "short" and s.get(b)["spec"]["sleeves"] == "full"
    assert s.get(c)["parent_id"] == a and s.get(c)["kind"] == "restore"
    assert [v["id"] for v in s.history(b)] == [a, b]
    assert s.diff(a, b) == {"sleeves": {"from": "short", "to": "full"}}
    with pytest.raises(KeyError):
        s.add({}, parent_id="nope")


# ---- recommender
def test_recommender_returns_topk_and_variety():
    r = recommend(demo_catalogue(), [(30, 90, 160), (200, 60, 70)], 0.5, ["festive"], top_k=3)
    assert set(r) >= {"neckline", "hem"} and all(len(v) <= 3 for v in r.values())
    assert all(0 <= x["score"] <= 1 for v in r.values() for x in v)


def test_harmony_range_and_neutral():
    assert harmony((240, 240, 235), [(30, 90, 160)]) >= 0.7
    assert 0 <= harmony((200, 30, 30), [(30, 90, 160)]) <= 1


def test_agreement_metric():
    rows = [{"ranked_ids": ["a", "b", "c"], "reference_id": "a"}, {"ranked_ids": ["x", "y", "z"], "reference_id": "z"},
            {"ranked_ids": ["p", "q", "r"], "reference_id": "w"}]
    m = evaluate_agreement(rows)
    assert (m["top1"], m["top3"], m["n"]) == (1, 2, 3)


# ---- metrics / generation helpers
def test_delta_e_identity_and_mask():
    t = stripe_tile()
    assert delta_e00(mean_lab(t), mean_lab(t)) == pytest.approx(0, abs=1e-6)
    im = Image.new("RGB", (384, 512), "white")
    ImageDraw.Draw(im).rectangle((100, 100, 300, 400), fill=(10, 20, 200))
    m = garment_mask(im)
    assert 0.15 < m.mean() < 0.4 and m[250, 200]


def test_hybrid_uses_real_fabric_colours():
    t = stripe_tile()
    c = Image.new("RGB", (384, 512), (180, 180, 180))
    d = hybrid_composite(c, t, "straight_kameez")
    reg = silhouette_region("straight_kameez")
    assert delta_e00(mean_lab(t), mean_lab(d, reg)) < 8          # colours come from the tile
    assert np.asarray(d)[5, 5].tolist() == [255, 255, 255]        # background untouched


# ---- editing
@pytest.mark.parametrize("g", list(SILHOUETTES))
def test_part_masks_inside_garment(g):
    reg = silhouette_region(g, erode=1)
    for p in ("neckline", "sleeve_left", "sleeve_right", "daman"):
        m = part_mask(g, p)
        assert m.sum() > 300 and (m & ~reg).sum() == 0


def test_consistency_detects_wrong_part():
    t = stripe_tile()
    base = hybrid_composite(Image.new("RGB", (384, 512), (180, 180, 180)), t, "straight_kameez")
    reg = silhouette_region("straight_kameez", erode=6)
    pm = part_mask("straight_kameez", "daman")
    good = print_consistency(base, pm, reg)
    bad_img = np.asarray(base).copy()
    bad_img[pm] = (20, 200, 20)
    bad = print_consistency(Image.fromarray(bad_img), pm, reg)
    assert good["valid"] and bad["valid"] and bad["score"] < good["score"] - 0.2


def test_edit_falls_back_to_fabric_when_regeneration_is_inconsistent():
    t = stripe_tile()
    base = hybrid_composite(Image.new("RGB", (384, 512), (180, 180, 180)), t, "straight_kameez")
    junk = lambda b, m, s: Image.new("RGB", b.size, (20, 200, 20))
    r = edit_part(base, "straight_kameez", "daman", t, regenerate=junk, max_tries=2)
    assert r["final"] == "fabric_fallback" and [x["decision"] for x in r["trail"]] == ["retry", "retry", "fabric_fallback"]
    r2 = edit_part(base, "straight_kameez", "daman", t, regenerate=lambda b, m, s: b, max_tries=2)
    assert r2["final"] == "regenerated"


# ---- study statistics
def test_sus_known_value():
    best = {f"q{i}": (5 if i % 2 else 1) for i in range(1, 11)}
    worst = {f"q{i}": (1 if i % 2 else 5) for i in range(1, 11)}
    s = sus_scores(pd.DataFrame([best, worst]))
    assert s.tolist() == [100.0, 0.0]


def test_holm_monotone():
    h = holm({"a": 0.01, "b": 0.02, "c": 0.5})
    assert h["a"] == pytest.approx(0.03) and h["a"] <= h["b"] <= h["c"]


def test_strategy_tests_and_refit_run():
    rng = np.random.default_rng(0)
    rows = [{"participant": p, "fabric": f, "strategy": s, "rating": int(np.clip(round(2 + i + rng.normal(0, .6)), 1, 5))}
            for p in range(12) for f in range(2) for i, s in enumerate("ABCD")]
    res = strategy_tests(pd.DataFrame(rows))
    assert res["friedman_p"] < 0.05 and set(res["wilcoxon_p_holm"]) >= {"A-B", "C-D"}
    ffs = pd.DataFrame([{"fabric": f, "strategy": s, "dE00": 20 - 4 * i, "dino_sim": .3 + .15 * i, "lpips": .7 - .1 * i}
                        for f in range(2) for i, s in enumerate("ABCD")])
    ffs["fabric"] = ffs["fabric"].astype(str)
    rr = pd.DataFrame(rows)
    rr["fabric"] = rr["fabric"].astype(str)
    out = refit_ffs(ffs, rr)
    assert out["spearman_best"] >= out["spearman_report_weights"] - 1e-9


def test_strategy_tests_refuses_tiny_sample():
    assert "error" in strategy_tests(pd.DataFrame([{"participant": 1, "fabric": 1, "strategy": "A", "rating": 3}]))


# ---- API (no model needed)
def test_api_cheap_endpoints():
    from fastapi.testclient import TestClient
    from desoflow.api import app
    c = TestClient(app)
    assert c.get("/health").json()["ok"]
    r = c.post("/spec/parse", data={"text": "short kurta with v-neck and tassels"}).json()
    assert r["spec"]["garment"] == "short_kurta" and r["errors"] == []
    buf = io.BytesIO()
    stripe_tile().save(buf, "PNG")
    r = c.post("/fabric/analyse", files={"file": ("f.png", buf.getvalue(), "image/png")})
    assert r.status_code == 200 and r.json()["colour_phrase"]
    assert c.post("/fabric/analyse", files={"file": ("x.png", b"junk", "image/png")}).status_code == 400
    assert c.get("/versions/doesnotexist").status_code == 404
    assert c.post("/generate", files={"file": ("f.png", buf.getvalue(), "image/png")},
                  data={"strategy": "Z"}).status_code == 422


# ---------------- v2: quilting, fold-aware composite, fabric filter ----------------
def test_quilt_shape_and_range():
    from desoflow.texture import quilt
    rng = np.random.default_rng(0)
    t = (rng.random((128, 128, 3)) * 255).astype(np.uint8)
    q = quilt(t, 200, 150, block=48, overlap=12, seed=1)
    assert q.shape == (200, 150, 3) and q.min() >= 0 and q.max() <= 255


def test_fold_composite_keeps_background_white_and_uses_fabric_colour():
    from desoflow.texture import fold_composite
    mask = np.zeros((128, 96), bool)
    mask[20:110, 15:80] = True
    c = Image.fromarray(np.full((128, 96, 3), 200, np.uint8))
    tile = Image.fromarray(np.dstack([np.full((96, 96), v, np.uint8) for v in (180, 30, 40)]))
    out = np.asarray(fold_composite(c, tile, mask, motif_px=96))
    assert (out[0:5, 0:5] == 255).all()
    inside = out[40:90, 30:65].reshape(-1, 3).mean(0)
    assert inside[0] > inside[1] + 40  # stays red-dominant


def test_stationarity_flags_split_image():
    from desoflow.fabric_select import stationarity
    a = np.zeros((128, 128, 3), np.uint8)
    a[:, 64:] = (240, 240, 240)
    assert stationarity(Image.fromarray(a))["max_quad_dE00"] > 16
    assert stationarity(Image.fromarray(np.full((128, 128, 3), 120, np.uint8)))["max_quad_dE00"] < 1
