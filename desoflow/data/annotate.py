"""Resumable machine annotation. Labels are DRAFTS (zero-shot CLIP, optional BLIP caption).

Fixes over the starter script:
  * transformers 5.x removed the 'image-to-text' pipeline -> BLIP is called directly.
  * resumable (skips images already in annotations.jsonl; flushes per image)
  * adds content-type (fabric close-up vs worn garment vs artwork ...), CIELAB palette,
    texture statistics and a relevance flag; CLIP prompts use a template.
"""
from __future__ import annotations

import argparse
import csv

import torch
from PIL import Image

from desoflow import fabric
from desoflow.common import ANN, RAW, append_jsonl, pick_device, read_jsonl, setup_logging

log = setup_logging("annotate")

CONTENT_TYPES = {
    "fabric_closeup": "a close-up photo of a printed or embroidered fabric textile swatch",
    "garment_worn": "a photo of a person wearing a traditional South Asian outfit",
    "garment_flat": "a photo of a garment laid flat or on a mannequin",
    "artwork": "a painting, drawing or illustration",
    "museum_object": "a museum photograph of a historic textile or costume",
    "other": "a photo unrelated to clothing or textiles",
}
GARMENTS = ["shalwar kameez", "kurta", "sari", "lehenga", "dupatta", "sherwani", "gharara",
            "frock", "western dress", "abaya", "jacket", "no garment"]
RELEVANT = {"fabric_closeup", "garment_worn", "garment_flat", "museum_object"}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--clip", default="openai/clip-vit-base-patch32")
    ap.add_argument("--captions", action="store_true", help="also run BLIP captioning (slow on CPU)")
    ap.add_argument("--blip", default="Salesforce/blip-image-captioning-base")
    a = ap.parse_args()
    from transformers import CLIPModel, CLIPProcessor
    dev = pick_device()
    clip = CLIPModel.from_pretrained(a.clip).to(dev).eval()
    proc = CLIPProcessor.from_pretrained(a.clip)
    blip = bproc = None
    if a.captions:
        from transformers import BlipForConditionalGeneration, BlipProcessor
        bproc = BlipProcessor.from_pretrained(a.blip)
        blip = BlipForConditionalGeneration.from_pretrained(a.blip).to(dev).eval()

    def text_emb(texts):
        t = proc(text=texts, return_tensors="pt", padding=True).to(dev)
        with torch.no_grad():
            e = clip.get_text_features(**t)
        e = e if torch.is_tensor(e) else e.pooler_output
        return e / e.norm(dim=-1, keepdim=True)

    ct_keys = list(CONTENT_TYPES)
    ct_emb = text_emb(list(CONTENT_TYPES.values()))
    g_emb = text_emb([f"a photo of {g}" for g in GARMENTS])

    meta = {}
    with open(ANN / "metadata.csv", newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            meta[r["filename"]] = r
    out = ANN / "annotations.jsonl"
    done = {r["filename"] for r in read_jsonl(out)}
    files = [n for n in sorted(meta) if n not in done and (RAW / n).exists()]
    if a.limit:
        files = files[:a.limit]
    log.info("%d to annotate (%d already done) on %s", len(files), len(done), dev)
    for n in files:
        im = Image.open(RAW / n).convert("RGB")
        px = proc(images=im, return_tensors="pt").to(dev)
        with torch.no_grad():
            ie = clip.get_image_features(**px)
        ie = ie if torch.is_tensor(ie) else ie.pooler_output
        ie = ie / ie.norm(dim=-1, keepdim=True)
        pc = (100 * ie @ ct_emb.T).softmax(-1)[0]
        pg = (100 * ie @ g_emb.T).softmax(-1)[0]
        ct = ct_keys[int(pc.argmax())]
        top = pg.topk(3)
        rec = {
            "filename": n, "image": f"data/raw/{n}",
            "content_type": ct, "content_type_scores": {k: round(float(v), 3) for k, v in zip(ct_keys, pc)},
            "relevant_draft": ct in RELEVANT,
            "garment_top3": [{"label": GARMENTS[int(i)], "score": round(float(s), 3)} for s, i in zip(top.values, top.indices)],
            **fabric.describe(im),
            "source": meta[n]["source"], "license": meta[n]["license"], "domain": meta[n]["domain"],
            "query": meta[n]["query"], "title": meta[n]["title"],
            "annotation_status": "machine_generated_needs_review",
            "models": {"clip": a.clip, "blip": a.blip if a.captions else None},
        }
        if blip is not None:
            inp = bproc(im, return_tensors="pt").to(dev)
            with torch.no_grad():
                ids = blip.generate(**inp, max_new_tokens=40)
            rec["caption_draft"] = bproc.decode(ids[0], skip_special_tokens=True)
        append_jsonl(out, rec)
    rows = read_jsonl(out)
    with open(ANN / "annotations.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["filename", "content_type", "relevant_draft", "top_garment", "top_garment_score",
                    "dominant_colour", "busyness", "source", "license", "caption_draft"])
        for r in rows:
            w.writerow([r["filename"], r["content_type"], r["relevant_draft"], r["garment_top3"][0]["label"],
                        r["garment_top3"][0]["score"], r["palette"][0]["name"],
                        r["print_busyness_edge_density"], r["source"], r["license"], r.get("caption_draft", "")])
    log.info("annotations: %d rows -> %s", len(rows), out)


if __name__ == "__main__":
    main()
