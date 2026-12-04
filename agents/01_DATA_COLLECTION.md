# Data Collection Agent
Implement and improve `scripts/collect_commons.py`.
- Search broad South Asian/Eastern clothing, textile, embroidery, print and garment-detail terms.
- Use official Commons API, respect rate limits and record title, author, license, source URL and retrieval date.
- Keep only explicitly identified CC/public-domain licences from the configured allowlist.
- Deduplicate exact and perceptual duplicates; add a review report of query/category coverage.
- Never bypass login, CAPTCHA, robots/access restrictions or hotlink protection.
- Do not represent Commons as a comprehensive Pakistani fashion dataset.
