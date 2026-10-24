"""Fabric analysis: tile extraction, CIELAB palette, colour names, texture statistics."""
from __future__ import annotations

import numpy as np
from PIL import Image
from skimage import color
from sklearn.cluster import KMeans

COLOUR_NAMES = {  # sRGB anchors -> plain colour words used in text-only prompts
    "black": (20, 20, 20), "white": (240, 240, 240), "grey": (128, 128, 128),
    "red": (190, 30, 40), "maroon": (110, 20, 40), "pink": (235, 130, 170),
    "orange": (230, 120, 30), "mustard yellow": (210, 170, 40), "yellow": (240, 220, 60),
    "olive green": (110, 120, 50), "green": (40, 140, 70), "emerald green": (10, 110, 80),
    "teal": (20, 120, 130), "sky blue": (120, 180, 230), "blue": (40, 80, 190),
    "navy blue": (20, 35, 90), "purple": (110, 50, 150), "lavender": (180, 160, 215),
    "brown": (110, 70, 40), "beige": (220, 200, 165), "cream": (245, 235, 205),
    "gold": (200, 160, 70), "peach": (245, 185, 150),
}
_NAME_LAB = {k: color.rgb2lab(np.array(v, dtype=np.float64).reshape(1, 1, 3) / 255).reshape(3)
             for k, v in COLOUR_NAMES.items()}


def colour_name(lab: np.ndarray) -> str:
    return min(_NAME_LAB, key=lambda k: float(np.linalg.norm(_NAME_LAB[k] - lab)))


def center_tile(im: Image.Image, size: int = 384, frac: float = 0.6) -> Image.Image:
    """Central square crop (frac of the short side), resized. Assumes the input is a fabric close-up."""
    w, h = im.size
    s = int(min(w, h) * frac)
    l, t = (w - s) // 2, (h - s) // 2
    return im.crop((l, t, l + s, t + s)).resize((size, size), Image.LANCZOS)


def palette_lab(im: Image.Image, k: int = 4, seed: int = 0):
    arr = np.asarray(im.convert("RGB").resize((96, 96)), dtype=np.float64) / 255
    lab = color.rgb2lab(arr).reshape(-1, 3)
    km = KMeans(n_clusters=k, n_init=4, random_state=seed).fit(lab)
    frac = np.bincount(km.labels_, minlength=k) / len(lab)
    order = np.argsort(-frac)
    return [(km.cluster_centers_[i], float(frac[i])) for i in order]


def describe(im: Image.Image) -> dict:
    pal = palette_lab(im)
    rgb = lambda lab: (np.clip(color.lab2rgb(lab.reshape(1, 1, 3)).reshape(3), 0, 1) * 255).astype(int).tolist()
    g = np.asarray(im.convert("L").resize((256, 256)), dtype=np.float64)
    import cv2
    edges = cv2.Canny(g.astype(np.uint8), 80, 160)
    arr = np.asarray(im.resize((128, 128)), dtype=np.float64)
    rg, yb = arr[..., 0] - arr[..., 1], 0.5 * (arr[..., 0] + arr[..., 1]) - arr[..., 2]
    colourful = float(np.sqrt(rg.std() ** 2 + yb.std() ** 2) + 0.3 * np.sqrt(rg.mean() ** 2 + yb.mean() ** 2))
    return {
        "palette": [{"lab": [round(float(x), 2) for x in c], "rgb": rgb(c), "name": colour_name(c),
                     "fraction": round(f, 3)} for c, f in pal],
        "print_busyness_edge_density": round(float((edges > 0).mean()), 4),
        "laplacian_var": round(float(cv2.Laplacian(g, cv2.CV_64F).var()), 1),
        "colourfulness": round(colourful, 2),
    }


def colour_phrase(desc: dict) -> str:
    names = []
    for p in desc["palette"]:
        if p["name"] not in names and p["fraction"] > 0.08:
            names.append(p["name"])
    names = names[:3]
    return names[0] if len(names) == 1 else ", ".join(names[:-1]) + " and " + names[-1]
