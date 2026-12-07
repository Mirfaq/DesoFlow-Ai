"""Backend API (FastAPI). Run:  uvicorn desoflow.api:app --port 8000

Cheap endpoints answer immediately. Generation is slow (minutes on CPU), so it runs as a background job
whose status is polled - the same pattern the report describes for GPU work.
Every generation stores its settings, seed and timing in the version's meta.
"""
from __future__ import annotations

import io
import threading
import time
import uuid
from pathlib import Path

from fastapi import BackgroundTasks, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from PIL import Image

from desoflow import fabric, spec as specmod
from desoflow.common import OUTPUTS, hardware_report
from desoflow.recommender import demo_catalogue, recommend
from desoflow.versioning import VersionStore

STORE_DIR = OUTPUTS / "api"
STORE_DIR.mkdir(parents=True, exist_ok=True)
store = VersionStore(STORE_DIR / "versions.db")
jobs: dict[str, dict] = {}
_gen = {"obj": None}
_lock = threading.Lock()   # one generation at a time: protects RAM/VRAM

app = FastAPI(title="DesoFlow API", version="0.1")


@app.get("/health")
def health():
    return {"ok": True, "hardware": hardware_report()}


@app.post("/spec/parse")
def parse_spec(text: str = Form(...)):
    s = specmod.parse_text(text)
    return {"spec": s.to_dict(), "errors": specmod.validate(s), "prompt": specmod.to_prompt(s)}


@app.post("/fabric/analyse")
async def analyse(file: UploadFile = File(...)):
    try:
        im = Image.open(io.BytesIO(await file.read())).convert("RGB")
    except Exception:
        raise HTTPException(400, "not a readable image")
    d = fabric.describe(fabric.center_tile(im))
    return {"descriptor": d, "colour_phrase": fabric.colour_phrase(d)}


@app.post("/recommend")
async def recommend_trims(file: UploadFile = File(...), style_tags: str = Form(""), top_k: int = Form(3)):
    im = Image.open(io.BytesIO(await file.read())).convert("RGB")
    d = fabric.describe(fabric.center_tile(im))
    pal = [tuple(p["rgb"]) for p in d["palette"]]
    busy = min(1.0, d["print_busyness_edge_density"] / 0.15)
    tags = [t for t in style_tags.split(",") if t]
    return {"note": "demo catalogue is synthetic; load a real catalogue for real use",
            "recommendations": recommend(demo_catalogue(), pal, busy, tags, top_k=top_k)}


def _run_job(job_id: str, fabric_path: Path, garment: str, strategy: str, seed: int, steps: int, parent: str | None):
    jobs[job_id]["status"] = "running"
    try:
        with _lock:
            from desoflow.common import pick_device
            from desoflow.generation import Generator, hybrid_composite
            if _gen["obj"] is None or _gen["obj"].steps != steps:
                _gen["obj"] = Generator(device=pick_device(), steps=steps)
            g = _gen["obj"]
            tile = fabric.center_tile(Image.open(fabric_path).convert("RGB"))
            colours = fabric.colour_phrase(fabric.describe(tile))
            if strategy == "D":
                c_img, info = g.run("C", garment, tile, colours, seed)
                img = hybrid_composite(c_img, tile, garment)
                info["strategy"] = "D"
            else:
                img, info = g.run(strategy, garment, tile, colours, seed)
            g.free()
        out = STORE_DIR / f"{job_id}.png"
        img.save(out)
        sp = specmod.DesignSpec(garment=garment).to_dict()
        vid = store.add(sp, str(out), parent_id=parent, strategy=strategy, meta=info)
        jobs[job_id].update(status="done", version_id=vid, info=info)
    except Exception as e:  # surfaced to the user, never swallowed
        jobs[job_id].update(status="failed", error=f"{type(e).__name__}: {e}")


def _infer_garment(prompt: str | None, garment: str) -> str:
    if garment != "straight_kameez" or not prompt:
        return garment
    low = prompt.lower()
    if "a-line" in low or "a_line" in low or "anarkali" in low or "frock" in low:
        return "a_line_kameez"
    if "kurta" in low or "kurti" in low:
        return "short_kurta"
    return garment


@app.post("/generate")
async def generate(bg: BackgroundTasks, file: UploadFile = File(...), garment: str = Form("straight_kameez"),
                   strategy: str = Form("C"), seed: int = Form(0), steps: int = Form(12),
                   parent_version: str | None = Form(None), prompt: str | None = Form(None)):
    garment = _infer_garment(prompt, garment)
    if strategy not in "ABCD" or len(strategy) != 1:
        raise HTTPException(422, "strategy must be A, B, C or D")
    if garment not in ("straight_kameez", "a_line_kameez", "short_kurta"):
        raise HTTPException(422, "garment not supported by the silhouette templates")
    if parent_version and store.get(parent_version) is None:
        raise HTTPException(404, "parent_version not found")
    job_id = uuid.uuid4().hex[:10]
    p = STORE_DIR / f"{job_id}_fabric.png"
    Image.open(io.BytesIO(await file.read())).convert("RGB").save(p)
    jobs[job_id] = {"status": "queued", "created": time.time()}
    bg.add_task(_run_job, job_id, p, garment, strategy, seed, steps, parent_version)
    return {"job_id": job_id}


@app.get("/jobs/{job_id}")
def job(job_id: str):
    if job_id not in jobs:
        raise HTTPException(404, "unknown job")
    return jobs[job_id]


@app.get("/jobs/{job_id}/image")
def job_image(job_id: str):
    if job_id not in jobs or jobs[job_id].get("status") != "done":
        raise HTTPException(404, "result not ready")
    out = STORE_DIR / f"{job_id}.png"
    if not out.exists():
        raise HTTPException(404, "image file missing")
    return FileResponse(out, media_type="image/png")


@app.get("/versions/{vid}")
def version(vid: str):
    v = store.get(vid)
    if v is None:
        raise HTTPException(404, "unknown version")
    return v


@app.get("/versions/{vid}/history")
def history(vid: str):
    if store.get(vid) is None:
        raise HTTPException(404, "unknown version")
    return store.history(vid)


@app.post("/versions/{vid}/restore")
def restore(vid: str):
    try:
        return {"version_id": store.restore(vid)}
    except KeyError:
        raise HTTPException(404, "unknown version")


@app.get("/versions/{a}/diff/{b}")
def diff(a: str, b: str):
    if store.get(a) is None or store.get(b) is None:
        raise HTTPException(404, "unknown version")
    return store.diff(a, b)


@app.get("/versions/{vid}/image")
def image(vid: str):
    v = store.get(vid)
    if v is None or not v["image_path"] or not Path(v["image_path"]).exists():
        raise HTTPException(404, "no image")
    return FileResponse(v["image_path"])
