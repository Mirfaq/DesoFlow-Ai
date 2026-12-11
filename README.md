<p align="center">
  <img src="docs/assets/banner.svg" alt="DesoFlow AI: See the stitched outfit before the cloth is cut" width="100%">
</p>

<p align="center">
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js_15-09090B?style=for-the-badge&logo=nextdotjs&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-18181B?style=for-the-badge&logo=supabase&logoColor=3ECF8E">
  <img alt="Cloudflare Workers AI" src="https://img.shields.io/badge/Cloudflare_AI-18181B?style=for-the-badge&logo=cloudflare&logoColor=F38020">
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white">
  <img alt="PyTorch" src="https://img.shields.io/badge/PyTorch-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white">
  <img alt="Hugging Face Diffusers" src="https://img.shields.io/badge/Diffusers-18181B?style=for-the-badge&logo=huggingface&logoColor=FFD21E">
  <img alt="Python 3.12" src="https://img.shields.io/badge/Python_3.12-3776AB?style=for-the-badge&logo=python&logoColor=white">
</p>

**DesoFlow AI** is an end-to-end fashion design studio and fabric-conditioned image generation platform for Pakistani unstitched apparel. Upload a photograph of your actual cloth, specify a silhouette and styling brief, and preview the stitched outfit while measuring how faithfully the original colour palette, print scale, and texture survive generation.

> **The core engineering challenge is not generating a pretty dress — it is keeping the customer's real print and colour recognisable.** DesoFlow keeps the real fabric in the loop and scores every output with perceptual and colorimetric fidelity metrics.

<p align="center">
  <img src="docs/assets/rq1_contact_sheet.png" alt="DesoFlow AI generation strategies comparison: Fabric tile and Strategies A, B, C, and D" width="100%">
  <br><sub>Measured pipeline output across all four generation strategies (A: Text-only, B: IP-Adapter, C: IP-Adapter + ControlNet, D: Hybrid real-fabric composite).</sub>
</p>

---

## What's inside

| | Capability | Details |
|---|---|---|
| <img src="docs/assets/icons/sparkles.svg" width="20"> | **Dual AI provider router** | Switch seamlessly between the custom Python diffusion backend (`desoflow/api.py`) and Cloudflare Workers AI (`FLUX.2 klein`) via `AI_PROVIDER` (`auto`, `local`, `cloudflare`) with automatic health-aware fallback. |
| <img src="docs/assets/icons/layers.svg" width="20"> | **Four-strategy diffusion pipeline** | Progressive conditioning benchmarks (A: prompt-only, B: IP-Adapter Plus, C: ControlNet Canny silhouette, D: hybrid shading + real fabric pixel compositing) built on Stable Diffusion 1.5. |
| <img src="docs/assets/icons/palette.svg" width="20"> | **CIELAB fabric analysis** | Extracts a seamless fabric tile, k-means palette in perceptually uniform CIELAB space, human-readable colour names, and print-busyness scores. |
| <img src="docs/assets/icons/activity.svg" width="20"> | **Fabric Fidelity Score (FFS)** | Quantitative evaluation combining $\Delta E_{00}$ colour delta, DINOv2 texture similarity, LPIPS perceptual distance, and garment-existence validity checks. |
| <img src="docs/assets/icons/scissors.svg" width="20"> | **Part-level editing & fallback** | Region masks (neckline, sleeves, bodice, hem) with print-consistency verification and an automated accept / retry / real-fabric fallback loop. |
| <img src="docs/assets/icons/git-branch.svg" width="20"> | **Design version tree** | Append-only SQLite version graph supporting branching design iterations, instant state restoration, and visual diffs. |
| <img src="docs/assets/icons/gem.svg" width="20"> | **Placement-aware trim recommender** | Ranks laces, borders, buttons, and piping by CIELAB colour harmony, print scale contrast, and garment style compatibility. |
| <img src="docs/assets/icons/sliders.svg" width="20"> | **Interactive Next.js 15 studio** | Full-stack workspace with Supabase auth and storage, garment preview, virtual try-on views, trim catalogue, and async job polling. |
| <img src="docs/assets/icons/database.svg" width="20"> | **Curated licensed dataset** | Resumable multi-source collector (Openverse, Cleveland Museum, Art Institute of Chicago, Wikimedia Commons) restricted to CC0, Public Domain, CC-BY, and CC-BY-SA with full provenance logs. |
| <img src="docs/assets/icons/cpu.svg" width="20"> | **Kaggle 2×T4 GPU runner** | Ready-to-run notebook (`notebooks/desoflow_kaggle.ipynb`) and resumable experiment scripts that auto-detect CUDA/CPU and log every seed, setting, and timing. |

---

## Architecture

DesoFlow AI separates the **web studio** from the **AI inference layer** through a unified `/api/ai/*` contract, allowing instant switching between self-hosted Python diffusion and serverless edge inference.

```mermaid
flowchart LR
    Browser(["Browser<br/>Next.js 15 Studio"]) -->|"FormData / REST"| NextAPI["Next.js API Routes<br/>/api/ai/generate · health · jobs"]
    NextAPI -->|"Supabase SSR"| Supa[("Supabase<br/>Auth · Postgres · Storage")]
    NextAPI -->|"provider = local | auto"| LocalAPI["FastAPI Backend<br/>desoflow/api.py"]
    NextAPI -->|"provider = cloudflare | fallback"| CF["Cloudflare Workers AI<br/>FLUX.2 klein"]
    LocalAPI --> Pipe["DesoFlow Pipeline<br/>SD 1.5 · IP-Adapter · ControlNet"]
    Pipe --> Metrics["Fidelity Scorer<br/>ΔE00 · DINOv2 · LPIPS · FFS"]
    LocalAPI --> VTree[("SQLite<br/>Design Version Tree")]
```

### Dual AI Routing Modes

Controlled via `AI_PROVIDER` in `frontend/.env.local` or per-request `provider` form field (`frontend/lib/ai/provider.js`):

| Mode | Behaviour | Best for |
|---|---|---|
| `auto` *(default)* | Checks local FastAPI `/health` (1.5 s timeout). Routes to `local` when online; falls back to `cloudflare` when unreachable or on error. | Seamless local + cloud development |
| `local` | Routes exclusively to `LOCAL_AI_URL` (`desoflow/api.py`). Falls back to Cloudflare only if `AI_FALLBACK_TO_CLOUDFLARE=true`. | Custom SD 1.5 / IP-Adapter / ControlNet & FFS scoring |
| `cloudflare` | Routes exclusively to Cloudflare Workers AI (`CF_ACCOUNT_ID` + `CF_API_TOKEN`). | Zero-GPU serverless production deployments |

---

## Repository layout

```text
DesoFlow-Ai/
├── frontend/                   # Next.js 15 + React 19 studio, Supabase auth, /api/ai/* router
│   ├── app/                    # App Router pages (landing, studio, try-on, auth, API routes)
│   ├── components/             # Studio workspace, garment preview, trim panels, UI primitives
│   └── lib/ai/                 # Dual-provider router (provider.js, local.js, cloudflare.js, client.js)
├── desoflow/                   # Python AI & vision package
│   ├── api.py                  # FastAPI server: spec parser, fabric analysis, async jobs, versions
│   ├── generation.py           # Strategies A / B / C / D (SD 1.5 + IP-Adapter Plus + ControlNet)
│   ├── fabric.py & texture.py  # CIELAB palette extraction, seamless tiling, texture quilting
│   ├── metrics.py              # ΔE00, DINOv2, LPIPS, and Fabric Fidelity Score (FFS)
│   ├── editing.py              # Part masks, print consistency, accept/retry/fallback loop
│   ├── versioning.py           # Append-only SQLite version tree
│   ├── recommender.py          # Placement-aware trim ranking
│   ├── data/                   # Resumable collector (collect.py) & CLIP annotator (annotate.py)
│   └── experiments/            # RQ1 benchmark runner & results generator
├── notebooks/                  # Kaggle 2×T4 GPU experiment & evaluation notebook
├── scripts/                    # CLI utilities for collection, annotation, splits, contact sheets
├── tests/                      # Unit tests for parsing, versioning, metrics, and editing
└── docs/                       # Dataset schema, experiment plan, benchmarks, known limitations
```

---

## The AI Pipeline & Model Architecture

```mermaid
flowchart LR
    A["Public Licensed APIs<br/>CC0 · CC-BY · CC-BY-SA"] --> B["collect.py<br/>dedup · quality · licence log"]
    B --> C["annotate.py<br/>CLIP labels · CIELAB · texture"]
    C --> D["Fabric Tile + Palette"]
    D --> E1["A · Text only"]
    D --> E2["B · + IP-Adapter Plus"]
    D --> E3["C · + ControlNet Canny"]
    E3 --> E4["D · Real fabric composited<br/>onto C's shading"]
    E1 & E2 & E3 & E4 --> F["metrics.py<br/>ΔE00 · DINOv2 · LPIPS · FFS"]
```

### Generation Strategies

| | Strategy | Conditioning | Design Trade-off |
|:-:|---|---|---|
| **A** | **Prompt only** | Text description of fabric & cut | High prompt adherence, loses exact print/colour |
| **B** | **Fabric-conditioned** | Text + fabric tile via IP-Adapter Plus | Captures palette & texture, can lose garment silhouette |
| **C** | **Fabric + shape** | IP-Adapter Plus + ControlNet Canny silhouette | Preserves garment structure, softens fine motifs |
| **D** | **Hybrid composite** | C's shading + real fabric pixels warped/composited | Exact motif & colour preservation by construction |

### Fabric Fidelity Score (FFS)

$$
\mathrm{FFS}=100\Big[w_c\big(1-\min(\tfrac{\Delta E_{00}}{25},1)\big)+w_s\,S_D+w_p\,(1-\mathrm{LPIPS})\Big],\quad (w_c,w_s,w_p)=(0.40,0.35,0.25)
$$

* **$\Delta E_{00}$** compares the mean CIELAB colour of the input fabric against the generated garment region.
* **$S_D$ (DINOv2)** and **LPIPS** measure texture and perceptual similarity between the fabric tile and sampled garment patches.
* **Validity gating:** Outputs where no distinct garment exists (e.g., fabric fills the entire frame) are flagged `invalid` rather than scored.

### Pretrained Models Used

| Model | Role | Licence |
|---|---|---|
| Stable Diffusion 1.5 | Base latent diffusion generator | CreativeML OpenRAIL-M |
| IP-Adapter Plus (SD 1.5) | Visual fabric reference conditioning | Apache-2.0 |
| ControlNet v1.1 Canny | Garment silhouette & edge conditioning | CreativeML OpenRAIL-M |
| DINOv2-small | Self-supervised texture similarity | Apache-2.0 |
| CLIP ViT-B/32 | Zero-shot draft annotation & prompt alignment | MIT |
| LPIPS (AlexNet) | Perceptual patch distance | BSD-2 |

### Measured Benchmarks

Recorded from `outputs/rq1/results.jsonl` across 6 fabrics × 2 seeds × 4 strategies = **48 images** (12 steps, 384×512, IP-Adapter scale 0.5; CPU baseline on Intel Core Ultra 7 155U):

| Strategy | Valid | Invalid | ΔE00 ↓ | DINOv2 ↑ | LPIPS ↓ | FFS ↑ | CLIP-prompt ↑ |
|---|---:|---:|---|---|---|---|---|
| **A** | 10 | 2 | 23.25 ± 11.90 | 0.13 ± 0.09 | 0.73 ± 0.08 | 20.33 ± 11.64 | 0.30 ± 0.03 |
| **B** | 7 | 5 | 18.36 ± 4.96 | 0.31 ± 0.08 | 0.66 ± 0.07 | 30.19 ± 5.66 | 0.18 ± 0.03 |
| **C** | 12 | 0 | 25.96 ± 15.06 | 0.24 ± 0.09 | 0.78 ± 0.09 | 22.36 ± 13.21 | 0.23 ± 0.03 |
| **D** | 12 | 0 | 2.90 ± 2.17 | 0.76 ± 0.09 | 0.54 ± 0.02 | 73.54 ± 3.47 | — |

<details>
<summary><strong>Scope notes & GPU experiment runner</strong></summary>

* Strategy **D** copies real fabric pixels onto generated shading, so its high FFS reflects pixel preservation by construction rather than photorealistic draping.
* For faster GPU runs (CUDA T4/A10G), open `notebooks/desoflow_kaggle.ipynb` on Kaggle (2×T4) or run `python -m desoflow.experiments.run_rq1` on any CUDA machine — the pipeline auto-selects GPU fp16 when available.
* Full per-garment tables, timings, and limitations are documented in [`docs/FYP1_EXPERIMENTAL_RESULTS.md`](docs/FYP1_EXPERIMENTAL_RESULTS.md) and [`docs/KNOWN_LIMITATIONS.md`](docs/KNOWN_LIMITATIONS.md).

</details>

---

## Quick Start

### 1. Python AI Backend

```bash
git clone https://github.com/Mirfaq/DesoFlow-Ai.git
cd DesoFlow-Ai
pip install -r requirements.txt

# Start the FastAPI inference & versioning server
uvicorn desoflow.api:app --host 0.0.0.0 --port 8000

# Run unit tests
python -m pytest tests -q
```

### 2. Next.js Studio Frontend

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Configure `frontend/.env.local` to choose your active AI backend:

```env
# "auto" (prefer local Python backend, fallback to Cloudflare) | "local" | "cloudflare"
AI_PROVIDER=auto
LOCAL_AI_URL=http://127.0.0.1:8000
AI_FALLBACK_TO_CLOUDFLARE=true

# Cloudflare Workers AI (serverless fallback / cloud mode)
CF_ACCOUNT_ID=your_cloudflare_account_id
CF_API_TOKEN=your_cloudflare_api_token

# Supabase (auth, database, storage)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

<details>
<summary><strong>Data collection & benchmark CLI commands</strong></summary>

```bash
# 1. Collect licensed fabric/garment images (resumable)
python -m desoflow.data.collect --target 260

# 2. Generate draft CLIP annotations & CIELAB palettes
python -m desoflow.data.annotate

# 3. Run the 4-strategy comparison (auto-detects GPU/CPU)
python -m desoflow.experiments.run_rq1 --fabrics 6 --seeds 0 1
python -m desoflow.experiments.make_results_doc
```

</details>

---

## Deployment

| Layer | Recommended Platform | Why |
|---|---|---|
| **Frontend & API Router** | **Vercel** | Native Next.js 15 App Router support, zero-config `/api/ai/*` routes, instant previews. Set Root Directory to `frontend`. |
| **Auth, DB & Storage** | **Supabase** | Already wired via `@supabase/ssr` and `frontend/supabase/` schema. |
| **Serverless AI Inference** | **Cloudflare Workers AI** | Zero GPU maintenance — set `AI_PROVIDER=cloudflare` on Vercel for instant live demos. |
| **Custom Diffusion Backend** | **Hugging Face Spaces (T4 GPU) / Modal / RunPod** | Hosts `desoflow/api.py` (SD 1.5 + IP-Adapter + ControlNet requires ~4–8 GB VRAM for fast inference). Point `LOCAL_AI_URL` to the deployed FastAPI URL. |

---

## Data, Licences & Ethics

* **Strict open-licence filtering:** Only **CC0, Public Domain Mark, CC-BY, and CC-BY-SA** assets are retained. NC/ND licences are excluded.
* **Full provenance:** Every kept image logs source, author, URL, and licence in `data/annotations/metadata.csv`; rejected candidates are logged with reasons in `rejected.jsonl`.
* **No scraped or private data:** Collected exclusively via official public APIs without bypassing auth walls. Raw image binaries are excluded from version control.

---

## Contributors

**Jabeen Zahra** · **Mirfaq Javaid** · **Fatima Ijaz**
