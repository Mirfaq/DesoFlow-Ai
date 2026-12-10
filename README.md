<div align="center">

# 🧵 DesoFlow

### *See the stitched outfit before the cloth is cut.*

**AI-assisted design visualisation for Pakistani unstitched fashion — built on pretrained diffusion models, with the real fabric kept in the loop.**

<br>

![Python](https://img.shields.io/badge/python-3.12-3776AB?logo=python&logoColor=white)
![PyTorch](https://img.shields.io/badge/PyTorch-2.x-EE4C2C?logo=pytorch&logoColor=white)
![Diffusers](https://img.shields.io/badge/🤗_diffusers-SD1.5_·_IP--Adapter_·_ControlNet-FFD21E)
![Status](https://img.shields.io/badge/status-FYP--I_pipeline_working-2ea44f)
![No training](https://img.shields.io/badge/foundation_model_training-none-blue)
![Licence data](https://img.shields.io/badge/data-CC0_·_CC--BY_·_CC--BY--SA_only-orange)

<sub>Final Year Project · FAST-NUCES Lahore · Supervisor: Mr. Razi Uddin</sub>

</div>

---

## ✨ The idea

Unstitched fabric is a one-way decision: once the cloth is cut, there is no undo. Customers choose from photos taken on *other* fabrics and a designer's reading of a verbal brief.

**DesoFlow** takes a photo of *your* fabric and a style request, and shows how that cloth could look once stitched — while measuring how faithfully the colour and print survived.

> 🎯 **The hard part is not generating a pretty dress. It is keeping the customer's actual print and colour recognisable.**
> That is what this repository tries to measure, honestly.

---

## 🧭 What is in this repository

```mermaid
flowchart LR
    A[🌐 Public licensed<br/>image APIs] --> B[collect.py<br/>dedup · quality · licence log]
    B --> C[annotate.py<br/>CLIP draft labels · palette · texture]
    C --> D[Fabric tile<br/>+ CIELAB palette]
    D --> E1[A · text only]
    D --> E2[B · + IP-Adapter]
    D --> E3[C · + ControlNet shape]
    E3 --> E4[D · real fabric composited<br/>onto C's shading]
    E1 & E2 & E3 & E4 --> F[metrics.py<br/>ΔE00 · DINOv2 · LPIPS · FFS]
    F --> G[(results.jsonl<br/>every setting, seed, timing)]
```

| Stage | Module | What it does |
|---|---|---|
| 🔎 Collect | `desoflow/data/collect.py` | Resumable multi-source collector (Openverse, Cleveland Museum, Art Institute of Chicago, Wikimedia Commons when reachable). Keeps **source · author · URL · licence** for every image and logs every rejection with a reason. |
| 🏷️ Annotate | `desoflow/data/annotate.py` | Zero-shot CLIP content type + garment guess, CIELAB palette, texture stats. Labels are **drafts**, flagged `machine_generated_needs_review`. |
| 🎨 Fabric analysis | `desoflow/fabric.py` | Fabric tile, k-means palette in CIELAB, colour names, print-busyness. |
| 🖼️ Generate | `desoflow/generation.py` | Four strategies A/B/C/D on pretrained SD1.5 + IP-Adapter Plus + ControlNet (canny). |
| 📏 Measure | `desoflow/metrics.py` | ΔE00, DINOv2 similarity, LPIPS and the report's Fabric Fidelity Score — with validity checks. |
| 🧪 Experiment | `desoflow/experiments/run_rq1.py` | Resumable runner. Same fabrics, garments and seeds for every strategy. |
| ✂️ Edit | `desoflow/editing.py` | Part masks, print-consistency score, accept / retry / real-fabric fallback. |
| 🗂️ Versions | `desoflow/versioning.py` | Append-only design version tree: history, restore, diff. |
| 💎 Recommend | `desoflow/recommender.py` | Placement-aware trim ranking (colour harmony, scale, style). Synthetic demo catalogue only. |
| 📊 Study | `desoflow/study.py` | SUS, Friedman + Wilcoxon (Holm), confidence change, FFS re-fit from ratings. |
| 🌐 API | `desoflow/api.py` | FastAPI: parse spec, analyse fabric, recommend, async generation jobs, versions. |

---

## 🧪 The four strategies

| | Strategy | What it adds |
|:-:|---|---|
| **A** | Prompt only | The fabric is described in words |
| **B** | Fabric-conditioned | + fabric tile through IP-Adapter |
| **C** | Fabric + shape | + ControlNet garment silhouette |
| **D** | Hybrid | C's shading + the *real* fabric pixels composited into the garment |

---

## 📐 Fabric Fidelity Score

$$
\mathrm{FFS}=100\Big[w_c\big(1-\min(\tfrac{\Delta E_{00}}{25},1)\big)+w_s\,S_D+w_p\,(1-\mathrm{LPIPS})\Big],\quad (w_c,w_s,w_p)=(0.40,0.35,0.25)
$$

⚠️ **Read before quoting any FFS number**

- The weights are copied from the project report and **were not re-fitted** here.
- ΔE00 compares *mean* colour of the fabric against *mean* colour of the garment region.
- DINOv2 / LPIPS compare the fabric tile with random garment patches. They are **not pixel-aligned**, so they measure texture similarity, not exact motif reproduction.
- Strategy **D copies the fabric pixels**, so it scores high on these metrics largely *by construction*. That is a property of the method, not proof of realism.
- Outputs where no distinct garment exists (fabric fills the frame) are marked **invalid** instead of being scored.

---

## 🔬 What has actually been measured

Nothing in this section is hand-entered. Every number comes from `outputs/rq1/results.jsonl`, written one record per image.

**Hardware used:** Intel Core Ultra 7 155U, 32 GB RAM, **no NVIDIA GPU** — everything ran on CPU.

| Setting | Value |
|---|---|
| Base model | Stable Diffusion 1.5 (fp16 weights, run in fp32 on CPU) |
| Reference conditioning | IP-Adapter Plus (scale 0.5) |
| Structure conditioning | ControlNet v1.1 canny, hand-drawn silhouettes |
| Steps / size | 12 steps · 384×512 |
| Measured generation time | **≈ 3.5 – 5.5 min per image** on CPU |

#### RQ1 pilot — 6 fabrics × 2 seeds × 4 strategies = 48 images (all measured)

| Strategy | n valid | invalid | ΔE00 ↓ | DINOv2 ↑ | LPIPS ↓ | FFS ↑ | CLIP-prompt ↑ |
|---|---|---|---|---|---|---|---|
| A | 10 | 2 | 23.25 ± 11.90 | 0.13 ± 0.09 | 0.73 ± 0.08 | 20.33 ± 11.64 | 0.30 ± 0.03 |
| B | 7 | 5 | 18.36 ± 4.96 | 0.31 ± 0.08 | 0.66 ± 0.07 | 30.19 ± 5.66 | 0.18 ± 0.03 |
| C | 12 | 0 | 25.96 ± 15.06 | 0.24 ± 0.09 | 0.78 ± 0.09 | 22.36 ± 13.21 | 0.23 ± 0.03 |
| D | 12 | 0 | 2.90 ± 2.17 | 0.76 ± 0.09 | 0.54 ± 0.02 | 73.54 ± 3.47 | – |

<p align="center"><img src="https://github.com/Mirfaq/DesoFlow-Ai/blob/feature/ai-pipeline/docs/assets/rq1_contact_sheet.png?raw=true" width="720" alt="RQ1 contact sheet: fabric tile and strategies A-D"></p>

**What this does and does not show**

- **D scores highest largely by construction** — it pastes the real fabric pixels, so colour/texture metrics favour it. It shows D is *faithful*, not that it looks *realistic*.
- **A, B and C did not show the ordering the report hypothesised.** On this CPU pilot, C ≈ A on FFS, and B often returned fabric filling the whole frame instead of a garment (visible in the sheet; B's "valid" count overstates success).
- The automatic fabric picker admitted a hand-held cloth and a bokeh photo; D copied those onto the garment. Curated fabric photos are required before any real fidelity claim.
- 6 fabrics and 2 seeds: differences are descriptive, **no significance is claimed**.

Full tables, per-garment breakdown, timings and limits: [`docs/FYP1_EXPERIMENTAL_RESULTS.md`](https://github.com/Mirfaq/DesoFlow-Ai/blob/feature/ai-pipeline/docs/FYP1_EXPERIMENTAL_RESULTS.md).

### Honest scope vs. the project report

| Report | This repository |
|---|---|
| SDXL on a 24 GB GPU | SD1.5 on CPU |
| Pakistani LoRA adapter | **None** (not trained) |
| 6 garment categories | 3 hand-drawn silhouettes |
| 30 fabrics × 4 × 3 seeds = 360 images | pilot: 6 fabrics × 2 seeds × 4 = 48 images |
| Thin-plate-spline texture warp | flat tiling + generated shading |
| User study, SUS, recommender accuracy | **not run** — needs real participants / designer labels |

---

## 🚀 Quick start

```bash
git clone https://github.com/Mirfaq/DesoFlow-Ai && cd DesoFlow-Ai
pip install -r requirements.txt

# 1 · collect licensed images (resumable)
python -m desoflow.data.collect --target 260

# 2 · draft annotations (CLIP; add --captions for BLIP)
python -m desoflow.data.annotate

# 3 · run the RQ1 comparison (resumable; GPU is used automatically if present)
python -m desoflow.experiments.run_rq1 --fabrics 6 --seeds 0 1
python -m desoflow.experiments.make_results_doc

# 4 · backend + tests
uvicorn desoflow.api:app --port 8000
python -m pytest tests -q
```

Everything is resumable: stop it any time and re-run the same command.

---

## ⚖️ Data, licences and ethics

- Only images under **CC0, public-domain mark, CC-BY and CC-BY-SA** are kept. NC and ND are excluded because the pipeline produces derived images.
- Every kept image records its source, author, URL and licence in `data/annotations/metadata.csv`.
- Every rejected candidate is logged in `rejected.jsonl` with the reason.
- No login walls, CAPTCHAs or social-media scraping.
- The collector is a **seed set**, not a representative Pakistani fashion dataset. Coverage gaps are reported, not hidden.
- Image files are not committed to the repository.

### Models used (all pretrained, no training)

| Model | Role | Licence |
|---|---|---|
| Stable Diffusion 1.5 | base generator | CreativeML OpenRAIL-M |
| IP-Adapter Plus (SD1.5) | fabric reference conditioning | Apache-2.0 |
| ControlNet v1.1 canny | silhouette conditioning | CreativeML OpenRAIL-M |
| DINOv2-small | texture similarity | Apache-2.0 |
| CLIP ViT-B/32 | draft labels, prompt similarity | MIT |
| LPIPS (AlexNet) | perceptual distance | BSD-2 |

---

## 🏗️ Repository Layout & Dual AI Generation

```text
DesoFlow-Ai/
├── frontend/          # Next.js 15 studio, Supabase auth/storage, /api/ai/* router
├── desoflow/          # Python AI pipeline (FastAPI backend, generation, metrics, editing)
├── scripts/           # CLI runners for collection, annotation, splits, contact sheets
├── notebooks/         # Kaggle 2xT4 experiment runner
├── tests/             # Python pipeline unit tests
└── docs/              # Schema, experiment plan, measured FYP-I results
```

The frontend supports **two switchable image generation backends** via `AI_PROVIDER` in `frontend/.env.local` (or per-request `provider` form field):
- **`local`** — routes to the custom Python FastAPI pipeline (`uvicorn desoflow.api:app --port 8000` via `LOCAL_AI_URL`).
- **`cloudflare`** — routes to Cloudflare Workers AI (`CF_ACCOUNT_ID` + `CF_API_TOKEN`).
- **`auto`** *(default)* — uses the local Python backend when online, and automatically falls back to Cloudflare Workers AI if `AI_FALLBACK_TO_CLOUDFLARE=true`.

---

## 🗺️ Roadmap (FYP-II)

- [x] Part masks + print-consistency check + accept / retry / fabric-fallback loop (inpainting weights not bundled)
- [ ] Print-consistency check and accept / retry loop
- [x] Version tree (SQLite, append-only) with restore and diff
- [x] Placement-aware recommender (rule-based; **accuracy needs designer labels and a real catalogue**)
- [ ] Fold-aware texture warp
- [ ] SDXL + Pakistani LoRA on a GPU
- [x] Study analysis code (SUS, Friedman + Wilcoxon/Holm, FFS re-fit) — **needs real participants; none run**

---

## 👥 Team

**Jabeen Zahra** · **Mirfaq Javaid** · **Fatima Ijaz** — BS Software Engineering, FAST-NUCES Lahore
Supervisor: **Mr. Razi Uddin**

<div align="center"><sub>Built on open-source models. Measured, not claimed.</sub></div>
