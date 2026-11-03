import argparse, json, time
from pathlib import Path
from PIL import Image
import torch
from transformers import pipeline
ROOT=Path(__file__).resolve().parents[1]
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--limit",type=int,default=20)
    ap.add_argument("--model",default="Salesforce/blip-image-captioning-base")
    args=ap.parse_args()
    src=ROOT/"data/annotations/annotations.jsonl"
    if not src.exists(): raise SystemExit("Run annotation first.")
    rows=[json.loads(x) for x in src.read_text(encoding="utf-8").splitlines() if x.strip()][:args.limit]
    device=0 if torch.cuda.is_available() else -1
    pipe=pipeline("image-to-text",model=args.model,device=device)
    out=ROOT/"outputs"; out.mkdir(exist_ok=True)
    results=[]
    for row in rows:
        p=ROOT/row["image"]
        pred=pipe(Image.open(p).convert("RGB"),max_new_tokens=50)[0]["generated_text"]
        results.append({"image":row["image"],"baseline_caption":pred,"reference_caption":row["caption_draft"]})
    payload={"model":args.model,"device":"cuda" if device==0 else "cpu","count":len(results),
             "note":"Captioning smoke-test only; not a design-generation or fabric-fidelity result.",
             "results":results}
    (out/"baseline_results.json").write_text(json.dumps(payload,indent=2,ensure_ascii=False),encoding="utf-8")
    print("Saved outputs/baseline_results.json")
if __name__=="__main__": main()
