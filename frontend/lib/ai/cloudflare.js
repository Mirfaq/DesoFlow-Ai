// Server-only: outfit generation and virtual try-on through Cloudflare Workers AI (FLUX.2 klein).
// Needs CF_ACCOUNT_ID and CF_API_TOKEN. The free plan has a daily allowance; there is no GPU on our side.
//
// Workers AI answers in a single request, so every call becomes a small in-memory job that the browser
// polls. Run this on a long-lived Node server (`next start`); a serverless host would lose the jobs.
import sharp from "sharp";

const MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
const JOB_TTL_MS = 30 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 180_000;

export const AI_UNAVAILABLE = "The AI studio is unavailable right now. Please try again in a few minutes.";
export const cfConfigured = () => Boolean(process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN);

// One shared map, even across hot reloads in development.
const jobs = (globalThis.__cfJobs ||= new Map());

/** Shrinks an upload to what the model accepts and reports the resulting size. */
async function prep(file, max = 768) {
  const { data, info } = await sharp(Buffer.from(await file.arrayBuffer()))
    .rotate()
    .resize({ width: max, height: max, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 90 })
    .toBuffer({ resolveWithObject: true });
  return { buf: data, width: info.width, height: info.height };
}

/** Output size with the same proportions as a photo (multiples of 16, longest side `max`), so nothing is cropped or stretched. */
function sizeLike({ width, height }, max = 1024) {
  const scale = max / Math.max(width, height);
  const snap = (n) => Math.max(256, Math.round((n * scale) / 16) * 16);
  return { width: snap(width), height: snap(height) };
}

function failure(status, raw) {
  console.warn("[ai] Cloudflare request failed", status, raw.slice(0, 400));
  if (status === 401 || status === 403)
    return new Error("Cloudflare rejected the token. Check CF_ACCOUNT_ID and CF_API_TOKEN in .env.local.");
  if (status === 429 || /neuron|quota|limit|capacity/i.test(raw))
    return new Error("The free daily AI limit is used up. It resets at 00:00 UTC (5 am Pakistan time). Try again then.");
  return new Error("The AI could not create this image. Try a different photo or generate again.");
}

async function run({ prompt, images, width, height, seed }) {
  const form = new FormData();
  form.set("prompt", prompt);
  images.forEach((img, i) => form.set(`input_image_${i}`, new Blob([img], { type: "image/jpeg" }), `image${i}.jpg`));
  form.set("width", String(width));
  form.set("height", String(height));
  if (Number(seed) > 0) form.set("seed", String(Number(seed)));

  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/ai/run/${MODEL}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.CF_API_TOKEN}` },
    body: form,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const data = await res.json().catch(() => ({}));
  const b64 = (data.result && data.result.image) || data.image;
  if (!res.ok || !b64) throw failure(res.status, JSON.stringify(data.errors || data));
  return Buffer.from(b64, "base64");
}

function start(work) {
  const now = Date.now();
  for (const [key, job] of jobs) if (now - job.at > JOB_TTL_MS) jobs.delete(key);

  const id = crypto.randomUUID();
  const job = { state: "running", progress: 0.3, at: now };
  jobs.set(id, job);
  work()
    .then((buf) => Object.assign(job, { state: "done", progress: 1, buf }))
    .catch((e) => Object.assign(job, { state: "error", error: e.message || "The AI request failed." }));
  return id;
}

/** Fabric photo (or an earlier render to edit) plus a prompt becomes a stitched-outfit image. */
export function cfEditStart(prompt, image, seed, reference = null) {
  return start(async () => {
    const images = await Promise.all([prep(image), ...(reference ? [prep(reference)] : [])]);
    return run({ prompt, images: images.map((i) => i.buf), width: 768, height: 1024, seed });
  });
}

/** Person photo plus a garment image becomes that person wearing the garment, at the photo's own proportions. */
export function cfTryOnStart(person, garment) {
  const prompt =
    "Image 1 is a photo of a person. Image 2 is a garment. Edit image 1 so the same person is wearing the garment from image 2, " +
    "keeping the garment's exact colour, print, embroidery and shape. Keep the person's face, hair, skin tone, pose, framing and the " +
    "background unchanged, and keep the whole body in frame exactly as in image 1. Photorealistic.";
  return start(async () => {
    const [p, g] = await Promise.all([prep(person), prep(garment)]);
    return run({ prompt, images: [p.buf, g.buf], ...sizeLike(p) });
  });
}

export function cfStatus(id) {
  const job = jobs.get(id);
  if (!job) return { status: 404, body: { error: "Job not found" } };
  return { status: 200, body: { id, state: job.state, progress: job.progress, ...(job.error ? { error: job.error } : {}) } };
}

export function cfImage(id) {
  const job = jobs.get(id);
  return job && job.state === "done" ? job.buf : null;
}
