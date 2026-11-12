"""Part-level editing + print-consistency check (report Sec. 5.7, FYP-II).

Pipeline for one edit:  part mask -> regenerate part (inpainting) -> blend -> print-consistency check
                        -> accept, or retry, or apply the real fabric texture directly.

Implemented and tested WITHOUT any model: mask templates, consistency score, accept/retry/fallback decision,
direct-fabric fallback, seam-free blending. `inpaint_part` uses a diffusers inpainting pipeline loaded lazily;
its weights are not downloaded in this repo's default setup, so it is exercised only when they are present.

print_consistency compares an edited part with the rest of the garment on three signals
(colour distance, motif scale, edge density) -> score in [0,1] (1 = same print statistics).
It is a statistic of print similarity, not a proof of visual quality.
"""
from __future__ import annotations

import cv2
import numpy as np
from PIL import Image
from skimage import color

from desoflow.generation import H, W, silhouette, silhouette_region
from desoflow.metrics import delta_e00, mean_lab

PARTS = ["neckline", "sleeve_left", "sleeve_right", "daman", "full_body"]


def part_mask(garment: str, part: str) -> np.ndarray:
    """Boolean mask of an editable part, derived from the garment silhouette template."""
    g = silhouette_region(garment, erode=1)
    ys, xs = np.nonzero(g)
    y0, y1 = ys.min(), ys.max()
    yy, xx = np.mgrid[0:H, 0:W]
    if part == "neckline":
        m = ((xx - 192) ** 2 / 55 ** 2 + (yy - 62) ** 2 / 48 ** 2) <= 1
    elif part == "sleeve_left":
        m = (xx < 112) & (yy < 215)
    elif part == "sleeve_right":
        m = (xx > 272) & (yy < 215)
    elif part == "daman":
        m = yy > (y1 - 55)
    elif part == "full_body":
        m = np.ones_like(g)
    else:
        raise ValueError(f"unknown part {part!r}; choose from {PARTS}")
    return m & g


def _motif_scale(gray: np.ndarray, mask: np.ndarray) -> float:
    """Dominant spatial period (pixels) from the autocorrelation of mask-weighted, mean-removed texture."""
    g = gray.astype(np.float32)
    g = np.where(mask, g - g[mask].mean(), 0)
    f = np.fft.fft2(g)
    ac = np.fft.ifft2(np.abs(f) ** 2).real
    ac /= ac.flat[0] + 1e-9
    row = ac[0, 2:min(120, g.shape[1] // 2)]
    return float(np.argmax(row) + 2)


def print_stats(img: Image.Image, mask: np.ndarray) -> dict:
    a = np.asarray(img.convert("RGB"))
    gray = cv2.cvtColor(a, cv2.COLOR_RGB2GRAY)
    edges = cv2.Canny(gray, 70, 150)
    return {"lab": mean_lab(img, mask), "scale": _motif_scale(gray, mask),
            "edge_density": float((edges > 0)[mask].mean()) if mask.any() else 0.0}


def print_consistency(img: Image.Image, part: np.ndarray, garment_region: np.ndarray) -> dict:
    rest = garment_region & ~part
    if part.sum() < 200 or rest.sum() < 200:
        return {"valid": False, "reason": "part or remainder too small"}
    sp, sr = print_stats(img, part), print_stats(img, rest)
    de = delta_e00(sp["lab"], sr["lab"])
    s_col = max(0.0, 1 - de / 25.0)
    s_scale = min(sp["scale"], sr["scale"]) / max(sp["scale"], sr["scale"])
    ed = (sp["edge_density"], sr["edge_density"])
    s_edge = min(ed) / max(max(ed), 1e-6) if max(ed) > 1e-4 else 1.0
    score = 0.5 * s_col + 0.25 * s_scale + 0.25 * s_edge
    return {"valid": True, "score": round(float(score), 4), "dE00": round(de, 3), "scale_part": sp["scale"],
            "scale_rest": sr["scale"], "edge_part": round(ed[0], 4), "edge_rest": round(ed[1], 4)}


def blend(base: Image.Image, patch: Image.Image, mask: np.ndarray, feather: float = 2.0) -> Image.Image:
    m = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), feather)[..., None]
    out = np.asarray(patch.convert("RGB"), np.float32) * m + np.asarray(base.convert("RGB"), np.float32) * (1 - m)
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))


def fabric_texture_patch(base: Image.Image, tile: Image.Image, garment: str, motif_px: int = 160) -> Image.Image:
    """Same real-fabric composite as strategy D, usable as the fallback fill for any part."""
    from desoflow.generation import hybrid_composite
    return hybrid_composite(base, tile, garment, motif_px)


def edit_part(base: Image.Image, garment: str, part: str, tile: Image.Image, regenerate=None,
              threshold: float = 0.75, max_tries: int = 2, seed: int = 0) -> dict:
    """regenerate(base, mask, seed) -> candidate image (e.g. inpaint_part). If None, fabric texture is used.

    Returns the final image and an audit trail of every attempt (decision = accept | retry | fabric_fallback).
    """
    region = silhouette_region(garment, erode=6)
    pm = part_mask(garment, part)
    trail, img = [], base
    if regenerate is not None:
        for t in range(max_tries):
            cand = blend(base, regenerate(base, pm, seed + t), pm)
            c = print_consistency(cand, pm, region)
            ok = c.get("valid") and c["score"] >= threshold
            trail.append({"try": t, "seed": seed + t, "consistency": c, "decision": "accept" if ok else "retry"})
            if ok:
                return {"image": cand, "trail": trail, "final": "regenerated"}
    fb = blend(base, fabric_texture_patch(base, tile, garment), pm)
    trail.append({"try": len(trail), "consistency": print_consistency(fb, pm, region), "decision": "fabric_fallback"})
    return {"image": fb, "trail": trail, "final": "fabric_fallback"}


_INPAINT = {}


def inpaint_part(base: Image.Image, mask: np.ndarray, seed: int, prompt: str = "", steps: int = 12,
                 model: str = "stable-diffusion-v1-5/stable-diffusion-inpainting") -> Image.Image:
    """Diffusers inpainting of the masked part. Requires the inpainting weights (not bundled)."""
    import torch
    from diffusers import StableDiffusionInpaintPipeline
    if "p" not in _INPAINT:
        dev = "cuda" if torch.cuda.is_available() else "cpu"
        dt = torch.float16 if dev == "cuda" else torch.float32
        _INPAINT["p"] = StableDiffusionInpaintPipeline.from_pretrained(model, torch_dtype=dt, safety_checker=None).to(dev)
        _INPAINT["p"].set_progress_bar_config(disable=True)
    m = Image.fromarray((mask * 255).astype(np.uint8))
    g = torch.Generator("cpu").manual_seed(seed)
    return _INPAINT["p"](prompt=prompt, image=base.convert("RGB"), mask_image=m, num_inference_steps=steps,
                         generator=g, width=base.width, height=base.height).images[0]
