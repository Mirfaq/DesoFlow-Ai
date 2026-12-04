# Evaluation Agent
Create reproducible paired experiments. At minimum compare:
A: text-only pretrained generation
B: text + reference image conditioning
C: B + sketch/structure control (when sketch input exists)
D: C + explicit fabric texture normalization/mapping
Use a small held-out evaluation set and fixed prompts/seeds. Measure:
- CLIP/DINO similarity for semantic/reference alignment (not fabric identity by itself)
- ΔE00 on aligned fabric-only regions for colour difference
- LPIPS/DISTS for perceptual comparison where spatial alignment is valid
- human ratings for fabric fidelity, design fidelity, garment coherence and prompt adherence
Do not invent scores. Report sample count, mean/std, model/version, GPU, seeds and failure cases.
