import json, random
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
src=ROOT/"data/annotations/annotations.jsonl"
out=ROOT/"data/splits"; out.mkdir(parents=True,exist_ok=True)
if not src.exists(): raise SystemExit("Run annotate_dataset.py first.")
rows=[json.loads(x) for x in src.read_text(encoding="utf-8").splitlines() if x.strip()]
random.Random(42).shuffle(rows)
n=len(rows); a=int(n*.70); b=int(n*.85)
for name,items in [("train",rows[:a]),("validation",rows[a:b]),("test",rows[b:])]:
    (out/f"{name}.jsonl").write_text("".join(json.dumps(x,ensure_ascii=False)+"\n" for x in items),encoding="utf-8")
print("Split sizes:",a,b-a,n-b)
print("These are evaluation manifests; no model training is implied.")
