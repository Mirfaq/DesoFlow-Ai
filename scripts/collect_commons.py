import argparse, csv, hashlib, json, time
from pathlib import Path
from urllib.parse import urlencode
import requests
from PIL import Image
from io import BytesIO

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
ANN = ROOT / "data" / "annotations"
CFG = json.loads((ROOT / "config" / "collection.json").read_text())
API = "https://commons.wikimedia.org/w/api.php"
HEADERS = {"User-Agent": "DesoFlowAcademicResearch/1.0 (dataset collection; contact: project maintainer)"}

def sha(data): return hashlib.sha256(data).hexdigest()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--target", type=int, default=500)
    ap.add_argument("--per-query", type=int, default=0)
    args = ap.parse_args()
    RAW.mkdir(parents=True, exist_ok=True); ANN.mkdir(parents=True, exist_ok=True)
    csv_path = ANN / "metadata.csv"
    seen = set()
    if csv_path.exists():
        with csv_path.open(newline="", encoding="utf-8") as f:
            seen = {r["sha256"] for r in csv.DictReader(f) if r.get("sha256")}
    write_header = not csv_path.exists()
    queries = CFG["queries"]
    per_query = args.per_query or CFG["max_per_query"]
    count = len(seen)
    with csv_path.open("a", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["filename","sha256","title","description","source_page","download_url","author","license","license_url","query","width","height"])
        if write_header: w.writeheader()
        for query in queries:
            if count >= args.target: break
            params = {
                "action":"query","format":"json","generator":"search",
                "gsrsearch":query,"gsrnamespace":6,"gsrlimit":min(50, per_query),
                "prop":"imageinfo","iiprop":"url|extmetadata","iiurlwidth":1600
            }
            fetched = 0
            while params and count < args.target and fetched < per_query:
                try:
                    r = requests.get(API, params=params, headers=HEADERS, timeout=40); r.raise_for_status()
                    payload = r.json()
                except Exception as e:
                    print("API error:", e); break
                pages = payload.get("query", {}).get("pages", {})
                for page in pages.values():
                    if count >= args.target or fetched >= per_query: break
                    fetched += 1
                    info = (page.get("imageinfo") or [{}])[0]
                    meta = info.get("extmetadata") or {}
                    def val(k): return str((meta.get(k) or {}).get("value","")).replace("\n"," ").strip()
                    license_name, license_url = val("LicenseShortName"), val("LicenseUrl")
                    lic = license_name.lower()
                    if not any(x in lic for x in CFG["allowed_license_keywords"]): continue
                    if any(x in lic for x in CFG["blocked_license_keywords"]): continue
                    url = info.get("thumburl") or info.get("url")
                    if not url: continue
                    try:
                        img_r = requests.get(url, headers=HEADERS, timeout=60); img_r.raise_for_status()
                        data = img_r.content; digest = sha(data)
                        if digest in seen: continue
                        im = Image.open(BytesIO(data)).convert("RGB")
                        if im.width < CFG["min_width"] or im.height < CFG["min_height"]: continue
                        ext = ".jpg"
                        name = digest[:20] + ext
                        (RAW / name).write_bytes(data)
                        seen.add(digest); count += 1
                        w.writerow({
                            "filename":name,"sha256":digest,"title":page.get("title",""),
                            "description":val("ImageDescription")[:1000],
                            "source_page":info.get("descriptionurl",""),
                            "download_url":info.get("url",""),"author":val("Artist")[:500],
                            "license":license_name,"license_url":license_url,
                            "query":query,"width":im.width,"height":im.height
                        })
                        f.flush()
                        print(f"[{count}/{args.target}] {name} | {license_name} | {query}")
                    except Exception as e:
                        print("Skip image:", e)
                cont = payload.get("continue")
                if cont:
                    params.update(cont); time.sleep(1.2)
                else: params = None
            time.sleep(1.2)
    print(f"Finished: {count} unique images. Metadata: {csv_path}")

if __name__ == "__main__": main()
