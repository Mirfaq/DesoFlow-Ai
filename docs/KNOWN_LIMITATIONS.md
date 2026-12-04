# Known limitations — read before claiming completion

1. Wikimedia Commons is a seed source. It may not provide enough relevant Pakistani fashion imagery or balanced categories.
2. A public license label is recorded from source metadata; verify each source and license obligations before redistribution or publication.
3. BLIP/CLIP outputs are weak labels. Human review is required for report-quality ground truth.
4. Dominant RGB colours are not fabric-fidelity measurements.
5. The included baseline is a captioning smoke test, not image generation.
6. FabricDiffusion normalizes texture/print patches; it is not a complete Eastern fashion design generator.
7. Full generation integration depends on the actual GPU VRAM and tested compatible checkpoints.
8. Dataset collection and model weights require internet and disk space; this ZIP does not embed external datasets or multi-GB model weights.
