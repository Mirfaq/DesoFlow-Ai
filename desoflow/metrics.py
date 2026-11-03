"""Fabric-fidelity metrics (report Eq. 5.1) with explicit validity caveats.

Garment region = pixels that differ from the (plain) background, largest component, eroded.
That is valid for flat-lay / plain-background renders (our prompts ask for that). It would NOT be
valid for cluttered photos - there a segmentation model is required.

Caveats written into every result file:
  * dE00 compares the MEAN colour of the fabric tile with the MEAN colour of the garment region
    (so a multicolour print averaged out is compared against its own average - fair, but blind to layout).
  * DINOv2 / LPIPS compare the fabric tile with random garment patches. They are NOT pixel-aligned,
    so they measure texture/print *similarity*, not exact motif reproduction.
  * Weights (0.40/0.35/0.25, dE_max=25) are copied from the FYP report; they were NOT re-fitted here.
"""
from __future__ import annotations

import cv2
import numpy as np
import torch
from PIL import Image
from skimage import color

W_C, W_S, W_P, DE_MAX = 0.40, 0.35, 0.25, 25.0


def garment_mask(im: Image.Image, thresh: float = 14.0, erode: int = 8) -> np.ndarray:
    lab = color.rgb2lab(np.asarray(im.convert("RGB"), dtype=np.float64) / 255)
    b = np.concatenate([lab[:6].reshape(-1, 3), lab[-6:].reshape(-1, 3),
                        lab[:, :6].reshape(-1, 3), lab[:, -6:].reshape(-1, 3)])
    bg = np.median(b, axis=0)
    d = np.linalg.norm(lab - bg, axis=-1)
    m = (d > thresh).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lbl, st, _ = cv2.connectedComponentsWithStats(m)
    if n <= 1:
        return np.zeros(m.shape, bool)
    k = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    m = (lbl == k).astype(np.uint8)
    m = cv2.erode(m, np.ones((erode, erode), np.uint8))
    return m.astype(bool)


def mean_lab(im: Image.Image, mask: np.ndarray | None = None) -> np.ndarray:
    lab = color.rgb2lab(np.asarray(im.convert("RGB"), dtype=np.float64) / 255)
    return lab[mask].mean(0) if mask is not None else lab.reshape(-1, 3).mean(0)


def delta_e00(lab1: np.ndarray, lab2: np.ndarray) -> float:
    return float(color.deltaE_ciede2000(lab1.reshape(1, 1, 3), lab2.reshape(1, 1, 3))[0, 0])


def sample_patches(im: Image.Image, mask: np.ndarray, n: int = 8, size: int = 96, seed: int = 0,
                   min_cover: float = 0.9):
    rng = np.random.default_rng(seed)
    H, W = mask.shape
    ys, xs = np.nonzero(mask)
    out, tries = [], 0
    while len(out) < n and tries < 400 and len(ys):
        tries += 1
        i = rng.integers(len(ys))
        y0, x0 = int(ys[i]) - size // 2, int(xs[i]) - size // 2
        if y0 < 0 or x0 < 0 or y0 + size > H or x0 + size > W:
            continue
        if mask[y0:y0 + size, x0:x0 + size].mean() >= min_cover:
            out.append(im.crop((x0, y0, x0 + size, y0 + size)))
    return out


class Scorer:
    def __init__(self, device="cpu", dino="facebook/dinov2-small", clip="openai/clip-vit-base-patch32"):
        from transformers import AutoImageProcessor, AutoModel, CLIPModel, CLIPProcessor
        import lpips
        self.dev = device
        self.dp = AutoImageProcessor.from_pretrained(dino)
        self.dm = AutoModel.from_pretrained(dino).to(device).eval()
        self.cp = CLIPProcessor.from_pretrained(clip)
        self.cm = CLIPModel.from_pretrained(clip).to(device).eval()
        self.lp = lpips.LPIPS(net="alex", verbose=False).to(device).eval()

    @torch.no_grad()
    def dino_emb(self, ims):
        x = self.dp(images=ims, return_tensors="pt").to(self.dev)
        e = self.dm(**x).last_hidden_state[:, 0]
        return e / e.norm(dim=-1, keepdim=True)

    @torch.no_grad()
    def clip_text_score(self, im, text):
        x = self.cp(text=[text], images=im, return_tensors="pt", padding=True, truncation=True).to(self.dev)
        ie = self.cm.get_image_features(pixel_values=x["pixel_values"])
        te = self.cm.get_text_features(input_ids=x["input_ids"], attention_mask=x["attention_mask"])
        ie = ie if torch.is_tensor(ie) else ie.pooler_output
        te = te if torch.is_tensor(te) else te.pooler_output
        return float(torch.nn.functional.cosine_similarity(ie, te).item())

    @torch.no_grad()
    def lpips_tile_patches(self, tile, patches, size=96):
        t = lambda im: (torch.from_numpy(np.asarray(im.convert("RGB").resize((size, size)), dtype=np.float32))
                        .permute(2, 0, 1)[None] / 127.5 - 1).to(self.dev)
        a = t(tile)
        return float(np.mean([self.lp(a, t(p)).item() for p in patches]))

    def score(self, out_img: Image.Image, fabric_tile: Image.Image, prompt: str | None = None,
              mask: np.ndarray | None = None, seed: int = 0) -> dict:
        auto = mask is None
        mask = garment_mask(out_img) if auto else mask
        cover = float(mask.mean())
        if auto and cover > 0.85:
            return {"valid": False, "mask_cover": round(cover, 4),
                    "reason": "no distinct garment: foreground fills the frame (fabric texture everywhere)"}
        if cover < 0.04:
            return {"valid": False, "reason": f"garment region too small ({cover:.3f})", "mask_cover": cover}
        patches = sample_patches(out_img, mask, seed=seed)
        if len(patches) < 3:
            return {"valid": False, "reason": "fewer than 3 valid garment patches", "mask_cover": cover}
        de = delta_e00(mean_lab(fabric_tile), mean_lab(out_img, mask))
        te = self.dino_emb([fabric_tile])
        pe = self.dino_emb(patches)
        sd = float((te @ pe.T).mean().item())
        lp = self.lpips_tile_patches(fabric_tile, patches)
        ffs = 100 * (W_C * (1 - min(de / DE_MAX, 1)) + W_S * sd + W_P * (1 - lp))
        r = {"valid": True, "mask_cover": round(cover, 4), "n_patches": len(patches),
             "dE00": round(de, 3), "dino_sim": round(sd, 4), "lpips": round(lp, 4), "FFS": round(ffs, 3)}
        if prompt:
            r["clip_prompt_sim"] = round(self.clip_text_score(out_img, prompt), 4)
        return r
