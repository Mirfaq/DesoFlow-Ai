# Orchestrator Agent
Owns integration and acceptance. Do not create fake results.
1. Inspect GPU/VRAM, disk and Python environment.
2. Run collector, validate source metadata, then annotation.
3. Delegate separate tasks to the agents below; require commits/branch or isolated folders.
4. Resolve interfaces and run end-to-end tests.
5. Keep `data/annotations/metadata.csv`, JSONL, config snapshots and logs.
6. Final report must distinguish collected counts, machine labels, human-reviewed labels, inference results and measured metrics.
Acceptance: one command sequence reproduces data collection, annotation, split creation and baseline inference.
