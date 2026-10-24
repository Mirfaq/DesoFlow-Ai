"""Seamless texture synthesis (image quilting) and a fold-aware fabric composite (strategy D2).

D (report baseline) tiles the fabric flat -> visible seams and mirrored repeats.
D2 fixes the two measured weaknesses:
  * seams: the fabric is re-synthesised with Efros-Freeman image quilting (min-error boundary cuts),
    so the repeat structure of the *real* fabric is kept without hard tile edges;
  * folds: the texture coordinates are displaced along the gradient of the generated low-frequency
    luminance, so the print bends with the shading instead of lying flat. Shading and wrinkle
    detail from the generated render are multiplied back in.
This is still an approximation (no 3D proxy / TPS fit); its fidelity is measured, not assumed.
"""
from __future__ import annotations

import cv2
import numpy as np
from PIL import Image


def _min_cut(err: np.ndarray) -> np.ndarray:
    """err (h, w): returns bool mask, True where the NEW block is used (right of the vertical cut)."""
    h, w = err.shape
    E = err.astype(np.float64).copy()
    for i in range(1, h):
        for j in range(w):
            E[i, j] += E[i - 1, max(j - 1, 0):min(j + 2, w)].min()
    path = np.zeros(h, int)
    path[-1] = int(np.argmin(E[-1]))
    for i in range(h - 2, -1, -1):
        j = path[i + 1]
        lo, hi = max(j - 1, 0), min(j + 2, w)
        path[i] = lo + int(np.argmin(E[i, lo:hi]))
    mask = np.zeros((h, w), bool)
    for i in range(h):
        mask[i, path[i]:] = True
    return mask


def quilt(tile: np.ndarray, out_h: int, out_w: int, block: int = 64, overlap: int = 16,
          seed: int = 0, tol: float = 0.12) -> np.ndarray:
    """Image quilting. tile: HxWx3 uint8/float. Returns out_h x out_w x 3 float32 (0-255)."""
    rng = np.random.default_rng(seed)
    src = tile.astype(np.float32)
    H, W = src.shape[:2]
    if min(H, W) < block + 2:
        raise ValueError("tile smaller than block")
    step = block - overlap
    ny, nx = (out_h - overlap + step - 1) // step, (out_w - overlap + step - 1) // step
    out = np.zeros((ny * step + overlap, nx * step + overlap, 3), np.float32)
    for i in range(ny):
        for j in range(nx):
            y, x = i * step, j * step
            if i == 0 and j == 0:
                sy, sx = rng.integers(0, H - block), rng.integers(0, W - block)
                out[y:y + block, x:x + block] = src[sy:sy + block, sx:sx + block]
                continue
            templ = np.zeros((block, block, 3), np.float32)
            mask = np.zeros((block, block, 3), np.float32)
            if j > 0:
                templ[:, :overlap] = out[y:y + block, x:x + overlap]
                mask[:, :overlap] = 1
            if i > 0:
                templ[:overlap, :] = out[y:y + overlap, x:x + block]
                mask[:overlap, :] = 1
            ssd = cv2.matchTemplate(src, templ, cv2.TM_SQDIFF, mask=mask)
            ssd = np.maximum(ssd, 0)
            thr = ssd.min() * (1 + tol) + 1e-6
            ys, xs = np.nonzero(ssd <= thr)
            k = rng.integers(len(ys))
            blk = src[ys[k]:ys[k] + block, xs[k]:xs[k] + block].copy()
            new = np.ones((block, block), bool)
            if j > 0:
                e = ((out[y:y + block, x:x + overlap] - blk[:, :overlap]) ** 2).sum(-1)
                new[:, :overlap] &= _min_cut(e)
            if i > 0:
                e = ((out[y:y + overlap, x:x + block] - blk[:overlap, :]) ** 2).sum(-1)
                new[:overlap, :] &= _min_cut(e.T).T
            region = out[y:y + block, x:x + block]
            region[new] = blk[new]
            out[y:y + block, x:x + block] = region
    return out[:out_h, :out_w]


def fold_composite(c_img: Image.Image, tile: Image.Image, mask: np.ndarray, motif_px: int = 224,
                   flow_px: float = 10.0, wrinkle: float = 0.6, seed: int = 0) -> Image.Image:
    """Strategy D2. mask: HxW bool garment region (known silhouette). Background stays white."""
    Hh, Ww = mask.shape
    t = np.asarray(tile.resize((motif_px, motif_px), Image.LANCZOS), np.uint8)
    canvas = quilt(t, Hh + 40, Ww + 40, block=min(64, motif_px // 3), overlap=16, seed=seed)
    gen = np.asarray(c_img.convert("RGB").resize((Ww, Hh), Image.LANCZOS), np.float32)
    lum = cv2.cvtColor(gen.astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32) / 255.0
    low = cv2.GaussianBlur(lum, (0, 0), 7)
    gy, gx = np.gradient(low)
    mag = np.sqrt(gx ** 2 + gy ** 2) + 1e-6
    scale = flow_px / max(np.percentile(mag[mask], 95), 1e-3) if mask.any() else 0.0
    fx, fy = np.clip(gx * scale, -flow_px, flow_px), np.clip(gy * scale, -flow_px, flow_px)
    xx, yy = np.meshgrid(np.arange(Ww, dtype=np.float32), np.arange(Hh, dtype=np.float32))
    warped = cv2.remap(canvas, xx + 20 + fx.astype(np.float32), yy + 20 + fy.astype(np.float32),
                       cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    m = mask.astype(np.float32)
    ref = float(low[mask].mean()) if mask.any() else 1.0
    shade = np.clip(cv2.GaussianBlur(lum, (0, 0), 14) / max(ref, 1e-3), 0.7, 1.3)
    mid = np.clip(low / np.maximum(cv2.GaussianBlur(lum, (0, 0), 14), 1e-3), 0.8, 1.2)
    k = (shade * (1 + wrinkle * (mid - 1)))[..., None]
    garment = np.clip(warped * k, 0, 255)
    soft = cv2.GaussianBlur(cv2.erode(m, np.ones((5, 5), np.uint8)), (0, 0), 1.5)[..., None]
    out = garment * soft + 255.0 * (1 - soft)
    return Image.fromarray(out.astype(np.uint8))
