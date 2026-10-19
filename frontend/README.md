# DesoFlow

A fashion design studio for unstitched fabric. Upload a fabric photo, get an AI outfit render, refine every detail on an editing canvas, try it on a photo, and buy the embellishments from real sellers.

Next.js 15 (App Router) · React 19 · Supabase (auth, database, storage) · Cloudflare Workers AI · plain CSS with design tokens.

## Getting started

Requires Node 18.18 or newer.

```bash
npm install
cp .env.example .env.local      # then fill in the values (see "Environment")
npm run dev                     # http://localhost:3000
```

Run **one** dev server per checkout. Two `next dev` processes in the same folder corrupt the `.next` cache.

| Script                                    | What it does                    |
| ----------------------------------------- | ------------------------------- |
| `npm run dev`                             | development server              |
| `npm run build` / `npm start`             | production build and server     |
| `npm run lint` / `npm run lint:fix`       | ESLint (`next/core-web-vitals`) |
| `npm run format` / `npm run format:check` | Prettier                        |

## Environment

All secrets live in `.env.local`, which is git-ignored. `.env.example` lists every variable.

| Variable                                   | Purpose                                                        |
| ------------------------------------------ | -------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`, `..._ANON_KEY` | Supabase project                                               |
| `CF_ACCOUNT_ID`, `CF_API_TOKEN`            | Cloudflare Workers AI (free daily allowance), server-side only |

Without the Cloudflare variables the AI features report "unavailable" and the rest of the app keeps working.

## One-time Supabase setup

Run `supabase/storage-and-newsletter.sql` in the Supabase SQL editor. It creates the storage buckets and their per-user access rules, and the table behind the footer newsletter form.

## Project structure

Imports use the `@/` alias (`jsconfig.json`), so a file can move without breaking its importers.

```
app/                     routes only
  (marketing)/           landing, privacy, terms
  (auth)/                login, signup
  (app)/                 dashboard, designs, studio, try-on, collections, catalogue, settings
  api/ai/                generate, try-on, job status and result, health (credentials stay on the server)
components/
  layout/                AppShell, AuthFrame, PageHeader, ThemeToggle
  designs/               DesignCard, DesignThumb, CollectionCard, SaveToCollectionModal
  studio/                the editor: canvas, concepts, preview, panels
  tryon/                 virtual try-on
  landing/               marketing sections
  onboarding/            first-run guide
  garment/               GarmentView
  brand/  ui/            logo and loader; Icon, Modal, Toast, Dropzone, ConfirmModal, Field
hooks/                   useConceptImage (outfit image job lifecycle, cached signed image links)
lib/
  ai/                    client (browser: prompts, jobs, polling), cloudflare (server),
                         concepts (brief -> garment design), designDiff (batched canvas edits)
  store.jsx              auth, projects and collections state
  supabase.js            Supabase client and storage helpers
  garment.js  fabrics.js  image.js  util.js
content/site.js          landing copy and navigation
data/                    trim catalogue (real products) and stock media references
styles/                  tokens.css (colours, radii), base.css, app.css, studio.css, marketing.css
supabase/                SQL to run once in the Supabase dashboard
```

## How AI works

The browser calls `/api/ai/*`; those routes call Cloudflare Workers AI (FLUX.2 klein) with the server-held token.

- **Outfit:** the fabric photo, an optional inspiration photo and a prompt built from the design become a portrait 3:4 full-body render.
- **Edits:** canvas changes are collected, then one request edits the previous render with all of them.
- **Try-on:** a person photo plus the outfit image become that person wearing it, at the photo's own proportions.

Workers AI answers in one request, so each call is kept as a short-lived in-memory job that the browser polls (`/api/ai/jobs/[id]`). Run the app on a long-lived Node server (`next start`), not on a serverless host, or in-flight jobs are lost. The free allowance resets daily at 00:00 UTC.

## Design system

- Navy `#0E2944` and pink `#F5B2C3` on white. Change colours in `styles/tokens.css` only; components read those variables.
- Dark mode is `html[data-theme="dark"]`, stored in `localStorage` (`desoflow.theme`), defaulting to the system setting and applied before first paint.
- The logo is `components/brand/Logo.jsx` and `app/icon.svg`.

## Conventions

- Run `npm run format` and `npm run lint` before committing.
- `.editorconfig` and `.gitattributes` keep line endings as LF.
- Never commit `.env.local`; `.gitignore` excludes every `.env*` file except `.env.example`.
- User-facing text must not mention providers, models or internal tooling. Technical detail goes to the server log.

## Data and content notes

- Photography is from Unsplash and stock footage from Mixkit (credited in the footer). Ids are in `data/media.js` and `lib/fabrics.js`.
- The embellishment catalogue (`data/catalogueItems.js`) is real product data from embroiderymaterial.com's public product feed: names, prices in INR, photos and product links. Refresh it by re-importing the feed; do not edit it by hand.
- AI renders and try-on results are visual references, not a fit or measurement check.
