"""Strategies A-D from the FYP report (Table 8.1), on pretrained models only.

  A  prompt only          SD1.5, fabric described in words (IP-Adapter scale 0)
  B  fabric-conditioned   + IP-Adapter image prompt (fabric tile)
  C  fabric + shape       + ControlNet (canny of a garment silhouette outline)
  D  hybrid               C's shading/folds + the REAL fabric tile composited into the garment mask

Honest scope notes (also written to every result record):
  * Base model is SD1.5 (not SDXL): it runs on CPU / small GPUs. Report uses SDXL on a 24 GB GPU.
  * No Pakistani LoRA (none trained here). Garment vocabulary comes from the prompt only.
  * D uses a flat tile + generated-shading composite, NOT the thin-plate-spline warp of the report.
"""
from __future__ import annotations

import gc
import time

import cv2
import numpy as np
import torch
from PIL import Image, ImageDraw, ImageFilter

W, H = 384, 512
SD = "stable-diffusion-v1-5/stable-diffusion-v1-5"
CN = "lllyasviel/control_v11p_sd15_canny"

# (name, polygon in a 384x512 canvas) - hand-drawn silhouettes standing in for the report's templates
_SLEEVES_TOP = [(110, 60), (60, 100), (40, 190), (85, 205), (112, 140)]
_SLEEVES_TOP_R = [(272, 140), (299, 205), (344, 190), (324, 100), (274, 60)]
_NECK = [(235, 60), (192, 90), (149, 60)]
SILHOUETTES = {
    "straight_kameez": _SLEEVES_TOP + [(112, 440), (272, 440)] + _SLEEVES_TOP_R + _NECK,
    "a_line_kameez": _SLEEVES_TOP + [(70, 450), (314, 450)] + _SLEEVES_TOP_R + _NECK,
    "short_kurta": _SLEEVES_TOP + [(112, 310), (272, 310)] + _SLEEVES_TOP_R + _NECK,
}
GARMENT_PROMPT = {
    "straight_kameez": "a long straight kameez with short sleeves and a round neckline",
    "a_line_kameez": "an A-line flared kameez with short sleeves and a round neckline",
    "short_kurta": "a short kurta with short sleeves and a round neckline",
}


def silhouette(name: str):
    poly = SILHOUETTES[name]
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).polygon(poly, fill=255)
    edge = Image.new("L", (W, H), 0)
    ImageDraw.Draw(edge).line(poly + [poly[0]], fill=255, width=3)
    return mask, edge.convert("RGB")


def silhouette_region(name: str, erode: int = 10):
    """Boolean garment region from the KNOWN silhouette (used to score C and D)."""
    m, _ = silhouette(name)
    return cv2.erode((np.asarray(m) > 127).astype(np.uint8), np.ones((erode, erode), np.uint8)).astype(bool)


def build_prompt(garment: str, colours: str | None) -> str:
    base = f"{GARMENT_PROMPT[garment]}, front view, flat lay product photo on a plain white background"
    if colours:
        base = f"{GARMENT_PROMPT[garment]} made of {colours} printed fabric, front view, flat lay product photo on a plain white background"
    return base + ", high quality, sharp focus"


NEG = "person, face, hands, mannequin, text, watermark, blurry, deformed, multiple garments, shadow"


class Generator:
    def __init__(self, device="cpu", steps=12, guidance=6.0, ip_scale=0.5, cn_scale=1.0):
        from diffusers import (ControlNetModel, DPMSolverMultistepScheduler, StableDiffusionControlNetPipeline,
                               StableDiffusionPipeline)
        from transformers import CLIPVisionModelWithProjection
        self.dev, self.steps, self.guidance, self.ip_scale, self.cn_scale = device, steps, guidance, ip_scale, cn_scale
        dt = torch.float16 if device == "cuda" else torch.float32
        enc = CLIPVisionModelWithProjection.from_pretrained("h94/IP-Adapter", subfolder="models/image_encoder",
                                                            torch_dtype=dt)
        cn = ControlNetModel.from_pretrained(CN, torch_dtype=dt, variant="fp16")
        self.pipe_c = StableDiffusionControlNetPipeline.from_pretrained(
            SD, controlnet=cn, image_encoder=enc, torch_dtype=dt, safety_checker=None,
            requires_safety_checker=False, variant="fp16")  # fp16 weights on disk, upcast to fp32 on CPU
        self.pipe_c.scheduler = DPMSolverMultistepScheduler.from_config(self.pipe_c.scheduler.config)
        self.pipe_c.load_ip_adapter("h94/IP-Adapter", subfolder="models", weight_name="ip-adapter-plus_sd15.safetensors")
        comps = {k: v for k, v in self.pipe_c.components.items() if k != "controlnet"}
        self.pipe_t = StableDiffusionPipeline(**comps, requires_safety_checker=False)
        for p in (self.pipe_c, self.pipe_t):
            p.set_progress_bar_config(disable=True)
            p.to(device)
        self.versions = self._versions()

    @staticmethod
    def _versions():
        import diffusers, transformers
        return {"torch": torch.__version__, "diffusers": diffusers.__version__,
                "transformers": transformers.__version__, "base": SD, "controlnet": CN,
                "ip_adapter": "h94/IP-Adapter ip-adapter-plus_sd15"}

    def _gen(self, strategy, prompt, tile, edge, seed):
        g = torch.Generator("cpu").manual_seed(seed)
        common = dict(prompt=prompt, negative_prompt=NEG, num_inference_steps=self.steps,
                      guidance_scale=self.guidance, generator=g, ip_adapter_image=tile)
        if strategy == "A":
            self.pipe_c.set_ip_adapter_scale(0.0)
            return self.pipe_t(width=W, height=H, **common).images[0]
        if strategy == "B":
            self.pipe_c.set_ip_adapter_scale(self.ip_scale)
            return self.pipe_t(width=W, height=H, **common).images[0]
        self.pipe_c.set_ip_adapter_scale(self.ip_scale)
        return self.pipe_c(image=edge, controlnet_conditioning_scale=self.cn_scale, **common).images[0]

    def run(self, strategy, garment, tile, colours, seed):
        """strategy in A,B,C,D. Returns (image, info). D re-uses a C render passed via run_D."""
        mask, edge = silhouette(garment)
        prompt = build_prompt(garment, colours if strategy == "A" else None)
        t0 = time.perf_counter()
        img = self._gen(strategy, prompt, tile.resize((224, 224)), edge, seed)
        return img, {"strategy": strategy, "prompt": prompt, "seed": seed, "steps": self.steps,
                     "guidance": self.guidance, "ip_scale": 0.0 if strategy == "A" else self.ip_scale,
                     "controlnet_scale": self.cn_scale if strategy == "C" else None,
                     "gen_seconds": round(time.perf_counter() - t0, 1), "size": [W, H]}

    def harmonise(self, img, tile, garment, colours, seed, strength=0.35):
        """Strategy F: low-strength img2img over the fabric composite (D2) so light/folds look photographic.

        The background outside the known silhouette is reset to white afterwards.
        """
        from diffusers import StableDiffusionImg2ImgPipeline
        if not hasattr(self, "pipe_i"):
            self.pipe_i = StableDiffusionImg2ImgPipeline(**self.pipe_t.components, requires_safety_checker=False)
            self.pipe_i.set_progress_bar_config(disable=True)
        prompt = build_prompt(garment, colours)
        self.pipe_c.set_ip_adapter_scale(self.ip_scale)
        t0 = time.perf_counter()
        out = self.pipe_i(prompt=prompt, negative_prompt=NEG, image=img, strength=strength,
                          num_inference_steps=self.steps, guidance_scale=self.guidance,
                          generator=torch.Generator("cpu").manual_seed(seed),
                          ip_adapter_image=tile.resize((224, 224))).images[0]
        mask, _ = silhouette(garment)
        soft = np.asarray(mask.filter(ImageFilter.GaussianBlur(1.2)), np.float32)[..., None] / 255
        arr = np.asarray(out.resize((W, H)), np.float32) * soft + 255 * (1 - soft)
        return Image.fromarray(arr.astype(np.uint8)), {
            "strategy": "F", "prompt": prompt, "seed": seed, "steps": self.steps, "strength": strength,
            "ip_scale": self.ip_scale, "gen_seconds": round(time.perf_counter() - t0, 1),
            "uses": "D2 composite + img2img harmonisation"}

    def free(self):
        gc.collect()
        if self.dev == "cuda":
            torch.cuda.empty_cache()


def hybrid_composite(c_img: Image.Image, tile: Image.Image, garment: str, motif_px: int = 160) -> Image.Image:
    """Strategy D: real fabric pixels * generated low-frequency shading, inside the garment silhouette.

    Simplified stand-in for the report's TPS warp: flat tiling, no per-fold warping.
    """
    mask_img, _ = silhouette(garment)
    m = np.asarray(mask_img, dtype=np.float32) / 255
    k = np.ones((7, 7), np.uint8)
    m_in = cv2.erode((m > 0.5).astype(np.uint8), k).astype(np.float32)
    t = np.asarray(tile.resize((motif_px, motif_px), Image.LANCZOS), dtype=np.float32)
    reps = (H // motif_px + 1, W // motif_px + 1, 1)
    tiled = np.tile(t, reps)[:H, :W]
    gen = np.asarray(c_img.convert("RGB"), dtype=np.float32)
    lum = cv2.cvtColor(gen.astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
    low = cv2.GaussianBlur(lum, (0, 0), 14)
    ref = float(low[m_in > 0.5].mean()) if (m_in > 0.5).any() else 1.0
    shade = np.clip(low / max(ref, 1.0), 0.65, 1.35)[..., None]
    garment_px = np.clip(tiled * shade, 0, 255)
    soft = cv2.GaussianBlur(m_in, (0, 0), 1.5)[..., None]
    bg = np.full_like(gen, 255.0)
    out = garment_px * soft + bg * (1 - soft)
    return Image.fromarray(out.astype(np.uint8))
