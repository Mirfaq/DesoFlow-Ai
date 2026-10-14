import argparse, json, csv, hashlib
from pathlib import Path
from collections import Counter
import numpy as np
import pandas as pd
from PIL import Image, ImageStat
from tqdm import tqdm
import torch
from transformers import pipeline

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT/"data/raw"; OUT = ROOT/"data/annotations"
LABELS = [
 "shalwar kameez", "kurta", "sari", "lehenga", "maxi dress", "embroidered dress",
 "formal wear", "bridal wear", "casual wear", "western clothing", "fabric swatch",
 "textile close-up", "printed fabric", "embroidered fabric", "traditional South Asian clothing"
]

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--limit",type=int,default=0,help="0 means all images")
    ap.add_argument("--caption-model",default="Salesforce/blip-image-captioning-base")
    ap.add_argument("--clip-model",default="openai/clip-vit-base-patch32")
    args=ap.parse_args()
    OUT.mkdir(parents=True,exist_ok=True)
    device=0 if torch.cuda.is_available() else -1
    print("Device:", "CUDA" if device==0 else "CPU")
    captioner=pipeline("image-to-text",model=args.caption_model,device=device)
    classifier=pipeline("zero-shot-image-classification",model=args.clip_model,device=device)
    paths=sorted([p for p in RAW.iterdir() if p.suffix.lower() in {".jpg",".jpeg",".png",".webp"}])
    if args.limit: paths=paths[:args.limit]
    jsonl=OUT/"annotations.jsonl"
    records=[]
    for p in tqdm(paths):
        try:
            im=Image.open(p).convert("RGB")
            cap=captioner(im, max_new_tokens=50)[0]["generated_text"]
            preds=classifier(im, candidate_labels=LABELS)
            top=preds[:5]
            arr=np.asarray(im.resize((256,256))).astype(np.float32)
            # Coarse dominant colour bins; not a fabric-identity metric.
            pix=arr.reshape(-1,3).astype(np.uint8)
            from PIL import Image as PILImage
            q=PILImage.fromarray(pix.reshape(256,256,3)).quantize(colors=5)
            palette=q.getpalette(); counts=Counter(q.getdata())
            colors=[]
            for idx,n in counts.most_common(5):
                rgb=palette[idx*3:idx*3+3]
                colors.append({"rgb":rgb,"fraction":round(n/(256*256),4)})
            record={
                "image":str(p.relative_to(ROOT)),
                "caption_draft":cap,
                "category_predictions":[{"label":x["label"],"score":round(float(x["score"]),4)} for x in top],
                "dominant_colors_rgb":colors,
                "width":im.width,"height":im.height,
                "annotation_status":"machine_generated_needs_review",
                "models":{"caption":args.caption_model,"classifier":args.clip_model}
            }
            records.append(record)
        except Exception as e:
            print("Failed",p,e)
    with jsonl.open("w",encoding="utf-8") as f:
        for r in records: f.write(json.dumps(r,ensure_ascii=False)+"\n")
    pd.DataFrame([{
        "image":r["image"],"caption_draft":r["caption_draft"],
        "top_category":r["category_predictions"][0]["label"] if r["category_predictions"] else "",
        "top_score":r["category_predictions"][0]["score"] if r["category_predictions"] else 0,
        "annotation_status":r["annotation_status"]
    } for r in records]).to_csv(OUT/"annotations.csv",index=False)
    print(f"Annotated {len(records)} images -> {jsonl}")

if __name__=="__main__": main()
