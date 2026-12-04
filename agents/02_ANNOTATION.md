# Annotation Agent
Improve the zero-shot annotation pipeline.
Required fields: image path, caption, garment category, garment attributes where inferable, fabric/print/embroidery descriptors, dominant colours, confidence, model IDs, review status.
Use pretrained BLIP/CLIP as weak-label draft generators. Add GroundingDINO + SAM masks only as an optional component after checking install compatibility. Preserve uncertainty: never hallucinate sleeve/neckline/embellishment labels when not visible. Export COCO-like boxes/masks only when actual masks exist.
