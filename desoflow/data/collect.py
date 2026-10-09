"""Autonomous, resumable, licence-aware image collection.

Sources (all public APIs, no login, no scraping of HTML, no CAPTCHA bypass):
  openverse  - CC-licensed images aggregated from Flickr, Wikimedia, museums ...
  cleveland  - Cleveland Museum of Art Open Access (CC0)
  artic      - Art Institute of Chicago (public-domain works)
  commons    - Wikimedia Commons (skipped automatically if unreachable)

Every kept image gets a row in data/annotations/metadata.csv with source, author,
URL and licence. Every rejected candidate is logged with a reason in
data/annotations/rejected.jsonl so nothing silently disappears.
Re-running continues where it stopped (metadata.csv + collect_state.json).
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import re
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import imagehash
import numpy as np
import requests
from PIL import Image

from desoflow.common import (ANN, CONFIG, RAW, USER_AGENT, append_jsonl, read_jsonl,
                             setup_logging, write_json)
import json

log = setup_logging("collect")
HEADERS = {"User-Agent": USER_AGENT}
META_FIELDS = ["filename", "sha256", "phash", "source", "source_id", "title", "description",
               "page_url", "image_url", "author", "license", "license_url", "query", "domain",
               "width", "height", "orig_width", "orig_height", "laplacian_var", "collected_at"]


def strip_html(s: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", s or "")).strip()


# ----------------------------------------------------------------------------- sources
def _get(session: requests.Session, url: str, **kw):
    for attempt in range(3):
        try:
            r = session.get(url, headers=HEADERS, timeout=40, **kw)
            if r.status_code == 429:
                time.sleep(5 * (attempt + 1))
                continue
            r.raise_for_status()
            return r
        except requests.RequestException as e:
            if attempt == 2:
                raise
            time.sleep(2 * (attempt + 1))
    raise RuntimeError("unreachable")


def src_openverse(session, q, limit, cfg):
    page = 1
    got = 0
    while got < limit:
        r = _get(session, "https://api.openverse.org/v1/images/", params={
            "q": q, "page_size": 20, "page": page, "license": ",".join(cfg["allowed_licenses"]),
            "mature": "false"})
        results = r.json().get("results", [])
        if not results:
            return
        for it in results:
            got += 1
            lic = it.get("license", "")
            yield dict(source="openverse:" + str(it.get("provider")), source_id=it["id"],
                       title=it.get("title") or "", description=" ".join(t["name"] for t in it.get("tags") or [] if not t.get("unstable__provider")),
                       page_url=it.get("foreign_landing_url") or "", image_url=it.get("url"),
                       author=it.get("creator") or "", license=lic,
                       license_url=it.get("license_url") or "")
        page += 1
        time.sleep(cfg["request_delay_s"])


def src_cleveland(session, q, limit, cfg):
    skip = 0
    got = 0
    while got < limit:
        r = _get(session, "https://openaccess-api.clevelandart.org/api/artworks/", params={
            "q": q, "has_image": 1, "cc0": 1, "limit": 20, "skip": skip})
        data = r.json().get("data", [])
        if not data:
            return
        for a in data:
            got += 1
            web = (a.get("images") or {}).get("web") or {}
            if not web.get("url"):
                continue
            creators = ", ".join(c.get("description", "") for c in a.get("creators") or [])
            yield dict(source="cleveland", source_id=str(a["id"]), title=a.get("title") or "",
                       description=strip_html(a.get("description") or a.get("technique") or ""),
                       page_url=a.get("url") or "", image_url=web["url"],
                       author=creators,
                       license="cc0", license_url="https://creativecommons.org/publicdomain/zero/1.0/")
        skip += 20
        time.sleep(cfg["request_delay_s"])


def src_artic(session, q, limit, cfg):
    page = 1
    got = 0
    while got < limit:
        r = _get(session, "https://api.artic.edu/api/v1/artworks/search", params={
            "q": q, "limit": 20, "page": page,
            "fields": "id,title,image_id,is_public_domain,artist_display,short_description,medium_display",
            "query[term][is_public_domain]": "true"})
        data = r.json().get("data", [])
        if not data:
            return
        for a in data:
            got += 1
            if not a.get("image_id") or not a.get("is_public_domain"):
                continue
            yield dict(source="artic", source_id=str(a["id"]), title=a.get("title") or "",
                       description=strip_html(a.get("short_description") or a.get("medium_display") or ""),
                       page_url=f"https://www.artic.edu/artworks/{a['id']}",
                       image_url=f"https://www.artic.edu/iiif/2/{a['image_id']}/full/843,/0/default.jpg",
                       author=a.get("artist_display") or "", license="cc0",
                       license_url="https://creativecommons.org/publicdomain/zero/1.0/")
        page += 1
        time.sleep(cfg["request_delay_s"])


COMMONS_API = "https://commons.wikimedia.org/w/api.php"


def commons_reachable(session) -> bool:
    try:
        session.get(COMMONS_API, params={"action": "query", "format": "json", "meta": "siteinfo"},
                    headers=HEADERS, timeout=15).raise_for_status()
        return True
    except Exception:
        return False


def src_commons(session, q, limit, cfg):
    params = {"action": "query", "format": "json", "generator": "search", "gsrsearch": q,
              "gsrnamespace": 6, "gsrlimit": 30, "prop": "imageinfo",
              "iiprop": "url|extmetadata|mime", "iiurlwidth": 1600}
    got = 0
    while got < limit:
        payload = _get(session, COMMONS_API, params=params).json()
        for page in (payload.get("query", {}).get("pages") or {}).values():
            got += 1
            info = (page.get("imageinfo") or [{}])[0]
            if not str(info.get("mime", "")).startswith("image/") or "svg" in info.get("mime", ""):
                continue
            meta = info.get("extmetadata") or {}
            val = lambda k: strip_html(str((meta.get(k) or {}).get("value", "")))
            lic = val("LicenseShortName").lower().replace(" ", "-")
            norm = ("cc0" if "cc0" in lic else "pdm" if "public-domain" in lic or lic == "pd" else
                    "by-sa" if lic.startswith("cc-by-sa") else "by" if lic.startswith("cc-by") else lic)
            yield dict(source="commons", source_id=str(page.get("pageid")), title=page.get("title", ""),
                       description=val("ImageDescription")[:600], page_url=info.get("descriptionurl", ""),
                       image_url=info.get("thumburl") or info.get("url"), author=val("Artist")[:300],
                       license=norm, license_url=val("LicenseUrl"))
        if "continue" not in payload:
            return
        params.update(payload["continue"])
        time.sleep(cfg["request_delay_s"])


SOURCES = {"openverse": src_openverse, "cleveland": src_cleveland, "artic": src_artic,
           "commons": src_commons}


# ----------------------------------------------------------------------------- quality
def quality_check(im: Image.Image, cfg) -> tuple[bool, str, float]:
    w, h = im.size
    if min(w, h) < cfg["min_side"]:
        return False, f"too_small_{w}x{h}", 0.0
    if max(w, h) / min(w, h) > cfg["max_aspect_ratio"]:
        return False, "extreme_aspect_ratio", 0.0
    g = np.asarray(im.convert("L").resize((512, int(512 * h / w)) if w >= h else (int(512 * w / h), 512)))
    lap = float(cv2.Laplacian(g, cv2.CV_64F).var())
    if lap < cfg["min_laplacian_var"]:
        return False, f"blurry_or_flat_lapvar_{lap:.1f}", lap
    if g.std() < 8:
        return False, "near_uniform_image", lap
    return True, "ok", lap


def download(session, url):
    r = _get(session, url)
    return r.content


# ----------------------------------------------------------------------------- main
def load_existing():
    rows = []
    p = ANN / "metadata.csv"
    if p.exists():
        txt = p.read_text(encoding="utf-8")
        if txt and not txt.startswith("filename,"):  # header lost after a killed run: repair
            txt = ",".join(META_FIELDS) + chr(10) + txt
            p.write_text(txt, encoding="utf-8")
        with p.open(newline="", encoding="utf-8") as f:
            rows = list(csv.DictReader(f))
    return rows


def run(target: int, sources: list[str] | None, per_query: int | None):
    cfg = json.loads((CONFIG / "collection.json").read_text(encoding="utf-8"))
    RAW.mkdir(parents=True, exist_ok=True)
    ANN.mkdir(parents=True, exist_ok=True)
    session = requests.Session()
    rows = load_existing()
    seen_sha = {r["sha256"] for r in rows}
    seen_ids = {(r["source"], r["source_id"]) for r in rows}
    seen_rej = {(r["source"], r["source_id"]) for r in read_jsonl(ANN / "rejected.jsonl")}
    hashes = [imagehash.hex_to_hash(r["phash"]) for r in rows if r.get("phash")]
    state_path = ANN / "collect_state.json"
    state = json.loads(state_path.read_text()) if state_path.exists() else {"done": {}}
    srcs = sources or cfg["sources"]
    live = []
    for s in srcs:
        if s == "commons" and not commons_reachable(session):
            log.warning("Wikimedia Commons unreachable from this network - skipping source")
            continue
        live.append(s)
    per_query = per_query or cfg["per_query_per_source"]
    new_file = not (ANN / "metadata.csv").exists() or (ANN / "metadata.csv").stat().st_size == 0
    count = len(rows)
    stats = {"kept": 0, "rejected": {}}
    pool = ThreadPoolExecutor(max_workers=6)
    f = (ANN / "metadata.csv").open("a", newline="", encoding="utf-8")
    w = csv.DictWriter(f, fieldnames=META_FIELDS)
    if new_file:
        w.writeheader()

    def reject(c, reason):
        k = re.sub(r"_[\d.]+x?[\d.]*$", "", reason)
        stats["rejected"][k] = stats["rejected"].get(k, 0) + 1
        append_jsonl(ANN / "rejected.jsonl", {"source": c["source"], "source_id": c["source_id"],
                                              "image_url": c.get("image_url"), "reason": reason})

    try:
        # query-outer / source-inner so an early stop still gives domain diversity
        for qd in cfg["queries"]:
            for src in live:
                if count >= target:
                    break
                key = f"{src}|{qd['q']}"
                if state["done"].get(key):
                    continue
                log.info("source=%s query=%r", src, qd["q"])
                try:
                    cands = []
                    for c in SOURCES[src](session, qd["q"], per_query, cfg):
                        if count + len(cands) >= target + 40:
                            break
                        cands.append(c)
                except Exception as e:
                    log.warning("source %s failed on %r: %s", src, qd["q"], e)
                    continue
                todo = []
                for c in cands:
                    ident = (c["source"], c["source_id"])
                    if ident in seen_ids or ident in seen_rej:
                        continue
                    seen_ids.add(ident)
                    if c["license"] not in cfg["allowed_licenses"]:
                        reject(c, f"license_{c['license']}")
                        continue
                    if not c.get("image_url"):
                        reject(c, "no_image_url")
                        continue
                    todo.append(c)
                results = list(pool.map(lambda c: _safe_dl(session, c), todo))
                for c, data in zip(todo, results):
                    if count >= target:
                        break
                    if isinstance(data, str):
                        reject(c, "download_failed")
                        continue
                    digest = hashlib.sha256(data).hexdigest()
                    if digest in seen_sha:
                        reject(c, "duplicate_sha")
                        continue
                    try:
                        im = Image.open(io.BytesIO(data))
                        im.load()
                        im = im.convert("RGB")
                    except Exception:
                        reject(c, "corrupt")
                        continue
                    ok, why, lap = quality_check(im, cfg)
                    if not ok:
                        reject(c, why)
                        continue
                    ph = imagehash.phash(im)
                    if any(ph - h <= cfg["phash_hamming_dup"] for h in hashes):
                        reject(c, "duplicate_phash")
                        continue
                    ow, oh = im.size
                    m = cfg["max_side_saved"]
                    if max(ow, oh) > m:
                        s = m / max(ow, oh)
                        im = im.resize((round(ow * s), round(oh * s)), Image.LANCZOS)
                    name = digest[:16] + ".jpg"
                    im.save(RAW / name, quality=93)
                    seen_sha.add(digest)
                    hashes.append(ph)
                    count += 1
                    stats["kept"] += 1
                    w.writerow({**{k: "" for k in META_FIELDS}, "filename": name, "sha256": digest,
                                "phash": str(ph), "source": c["source"], "source_id": c["source_id"],
                                "title": c["title"][:300], "description": c["description"][:600],
                                "page_url": c["page_url"], "image_url": c["image_url"],
                                "author": (c["author"] or "")[:300], "license": c["license"],
                                "license_url": c["license_url"], "query": qd["q"], "domain": qd["domain"],
                                "width": im.width, "height": im.height, "orig_width": ow,
                                "orig_height": oh, "laplacian_var": round(lap, 1),
                                "collected_at": time.strftime("%Y-%m-%dT%H:%M:%S")})
                    f.flush()
                state["done"][key] = True
                write_json(state_path, state)
                log.info("total kept so far: %d / %d", count, target)
            if count >= target:
                break
    finally:
        f.close()
        pool.shutdown()
    summary = {"total_images": count, "this_run": stats, "sources_live": live}
    write_json(ANN / "collection_summary.json", summary)
    log.info("Done: %s", summary)
    return summary


def _safe_dl(session, c):
    try:
        return download(session, c["image_url"])
    except Exception as e:
        return str(e)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--target", type=int, default=300, help="total unique images wanted (includes existing)")
    ap.add_argument("--sources", nargs="*", help="subset of: openverse cleveland artic commons")
    ap.add_argument("--per-query", type=int, default=None)
    a = ap.parse_args()
    run(a.target, a.sources, a.per_query)


if __name__ == "__main__":
    main()
