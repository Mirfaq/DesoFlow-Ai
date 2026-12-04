# Generation Agent
Build a pretrained-only generation branch; do not train a foundation model.
- Start with a pretrained diffusion checkpoint that fits available VRAM.
- Add text + reference image conditioning (IP-Adapter or equivalent) and optional sketch/edge control.
- Keep generation and fabric-preservation as separate modules.
- FabricDiffusion is an optional texture/print normalization component. Its official repo exposes inference scripts and pretrained texture/print checkpoints: https://github.com/humansensinglab/fabric-diffusion
- Save prompt, model revision, seed, scheduler, steps, guidance, input references and output paths for every run.
- Do not claim a model works until it has been run on the university GPU.
