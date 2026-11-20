from pathlib import Path
from PIL import Image, ImageDraw
import json, math
ROOT=Path(__file__).resolve().parents[1]
src=ROOT/"data/annotations/annotations.jsonl"
if not src.exists(): raise SystemExit("Run annotation first.")
rows=[json.loads(x) for x in src.read_text(encoding="utf-8").splitlines() if x.strip()][:100]
thumb_w,thumb_h=180,230
cols=5; rows_n=math.ceil(len(rows)/cols)
sheet=Image.new("RGB",(cols*thumb_w,rows_n*thumb_h),"white")
d=ImageDraw.Draw(sheet)
for i,r in enumerate(rows):
    im=Image.open(ROOT/r["image"]).convert("RGB"); im.thumbnail((thumb_w-10,thumb_h-55))
    x=(i%cols)*thumb_w+5; y=(i//cols)*thumb_h+5
    sheet.paste(im,(x,y))
    label=(r.get("category_predictions") or [{"label":"unknown"}])[0]["label"][:26]
    d.text((x,y+thumb_h-48),label,fill="black")
sheet.save(ROOT/"outputs/contact_sheet.jpg")
print("Saved outputs/contact_sheet.jpg")
