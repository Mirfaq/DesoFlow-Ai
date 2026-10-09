# Dataset schema

`metadata.csv` records provenance:
- filename, sha256, title, description, source_page, download_url, author, license, license_url, query, width, height.

`annotations.jsonl` records model-generated draft labels:
- image, caption_draft, category_predictions [{label, score}], dominant_colors_rgb [{rgb, fraction}], width, height, annotation_status, models.

Future annotation additions should include `fabric_type`, `print_type`, `motif`, `embroidery`, `sleeve`, `neckline`, `garment_length`, `occlusion`, `mask_path`, `bbox`, and per-field confidence. Use `unknown`/`not_visible`; never infer absent detail.
