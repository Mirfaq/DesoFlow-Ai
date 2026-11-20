# FYP-1 experiment plan (pretrained-only)

## Stage 0 — environment
Record `nvidia-smi`, Python, PyTorch, CUDA, GPU VRAM and free disk. Pick a checkpoint only after VRAM is known.

## Stage 1 — data bootstrap
Collect 100 images as smoke test, inspect contact sheet, then scale to 500–2000. Record source/licence metadata. Machine annotate; manually inspect a stratified sample and correct errors.

## Stage 2 — baseline
Run text-only generation on a fixed prompt set. Save seeds and all configs.

## Stage 3 — conditioning ablation
Compare text-only, reference-conditioned, reference + structure, and reference + structure + fabric normalization. Same prompts/seeds where possible.

## Stage 4 — evaluation
Use matched input/output fabric regions only for ΔE00. Use CLIP/DINO for semantic alignment, LPIPS/DISTS only when spatial alignment makes sense, plus blinded human ratings. Include failures.

## Stage 5 — reporting
Report measured values only from saved outputs. Include dataset composition and source limitations. This starter pack's caption smoke test is not the core design-generation experiment.
