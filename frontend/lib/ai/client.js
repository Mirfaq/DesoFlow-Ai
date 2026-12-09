// Browser-side client for the AI routes under /api/ai (outfit generation and virtual try-on).
import { toDataUrl } from "@/lib/image";
import { dataUrlToBlob } from "@/lib/supabase";
import { describeDesign } from "@/lib/garment";
import { trimSummary } from "@/lib/ai/concepts";

export async function aiHealth() {
  try {
    const res = await fetch("/api/ai/health", { cache: "no-store" });
    return await res.json();
  } catch (e) {
    return { configured: false, online: false };
  }
}

// ── prompt ──────────────────────────────────────────────────────────────────
// What kind of outfit the customer asked for, read from their own words.
const GARMENTS = [
  [
    /leh[ie]?n?ga|lehnga|lehenga/i,
    "a lehenga set: a fitted crop-top blouse (choli), a full flared floor-length lehenga skirt and a dupatta",
  ],
  [/sharara|gharara/i, "a sharara set: a kameez, wide flared sharara pants and a dupatta"],
  [/saree|sari/i, "a saree draped with a matching blouse"],
  [/gown|maxi|anarkali/i, "a long flowing gown-style outfit with a dupatta"],
  [/frock|dress/i, "a stitched frock-style dress"],
  [/kurti|kurta/i, "a kurti with matching trousers"],
];
const SUIT = "a three-piece suit (kameez, shalwar and dupatta)";

function garmentFor(prompt, hasReference) {
  const hit = GARMENTS.find(([re]) => re.test(prompt || ""));
  if (hit) return hit[1];
  return hasReference ? "the same type of outfit as shown in image 2 (same pieces and cut)" : SUIT;
}

export function buildOutfitPrompt({ design, fabric, prompt, occasion, hasReference = false }) {
  const rows = Object.fromEntries(describeDesign(design).map(([k, v]) => [k.toLowerCase(), String(v).toLowerCase()]));
  // Plain words only ("white lace on the hem"): catalogue product names make the model invent decoration.
  const trims = trimSummary(design).map((t) =>
    `a thin ${String(t.color || "").toLowerCase()} ${String(t.kind || "trim").toLowerCase()} edging on the ${t.placement}`.replace(
      /\s+/g,
      " "
    )
  );
  const garment = garmentFor(prompt, hasReference);
  return [
    "Image 1 is a flat photo of unstitched Pakistani fabric.",
    hasReference
      ? "Image 2 is an inspiration photo of the outfit the customer wants. Make the same kind of outfit with the same pieces, cut, silhouette, neckline, sleeves, length and the same layout of borders, laces and embellishments. Use ONLY the colour, print and motifs of image 1 for the cloth. Do NOT copy the colours or print of image 2, its model, its face, its pose or its background."
      : "",
    `Create a photorealistic full-length studio photograph of a Pakistani woman model wearing ${garment}, fully stitched and well fitted, made from exactly the fabric in image 1.`,
    "FABRIC RULES: keep the exact colour, shade, print, embroidery motifs and their placement from the fabric photo. Do not add, remove or change any embroidery, motifs, flowers, patches, sequins or gold work on the cloth. Do not add decoration to the dupatta that is not in the photo.",
    // The app fills in neckline, sleeves and length by default; with an inspiration photo those defaults must not override it.
    hasReference ? "" : `STYLE: ${rows.neckline} neckline, clearly visible as such; ${rows.sleeves} sleeves; ${rows.length} length kameez.`,
    hasReference
      ? "Reproduce the reference outfit's embellishments in tones that suit the fabric."
      : trims.length
        ? `The only extra trim allowed: ${trims.join("; ")}.`
        : "No extra trims, lace or borders beyond what the fabric photo already has.",
    occasion ? `Occasion: ${occasion}.` : "",
    prompt ? `Customer request: ${prompt}.` : "",
    "FRAMING: front view, standing pose, the entire body visible from head to toe including the shoes, with clear empty space above the head and below the feet, nothing cropped. Plain light grey seamless background, soft studio lighting, sharp focus, realistic fabric drape and stitching.",
  ]
    .filter(Boolean)
    .join(" ");
}

// Prompt for editing an existing AI render with several canvas changes at once.
export function buildEditPrompt({ changes, prompt }) {
  return [
    "Edit this fashion photograph of a stitched Pakistani outfit.",
    "Keep the same model, pose, camera angle, lighting and plain background. Keep the whole body in frame from head to toe. Keep the fabric colour, print and texture exactly the same.",
    "Make only these changes to the garment:",
    changes.map((c, i) => `${i + 1}. ${c}.`).join(" "),
    prompt ? `Overall style intent: ${prompt}.` : "",
    "The result must look like a real, sharp studio photograph of the finished, well-tailored outfit.",
  ]
    .filter(Boolean)
    .join(" ");
}

// ── helpers ─────────────────────────────────────────────────────────────────
export async function srcToBlob(src) {
  if (!src) throw new Error("No image to send");
  const data = src.startsWith("data:") ? src : await toDataUrl(src);
  return dataUrlToBlob(data);
}

async function postForm(url, form) {
  const res = await fetch(url, { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "The AI request failed.");
  return data.jobId;
}

const NO_FABRIC =
  "This design has no saved fabric photo (it was not uploaded when the design was created). Create a new design and upload the fabric photo again.";

export async function startOutfitJob({ design, fabric, prompt, occasion, seed = 0, reference = null, provider = null }) {
  if (!fabric || !fabric.src) throw new Error(NO_FABRIC);
  const form = new FormData();
  form.set("prompt", buildOutfitPrompt({ design, fabric, prompt, occasion, hasReference: !!reference }));
  if (reference) form.set("reference", await srcToBlob(reference), "reference.jpg");
  if (provider) form.set("provider", provider);
  form.set("seed", String(seed));
  form.set("fabric", await srcToBlob(fabric.src), "fabric.jpg");
  return postForm("/api/ai/generate", form);
}

// Edits an existing render: the previous image goes in, with every pending canvas change in one prompt.
export async function startEditJob({ imageSrc, changes, prompt, seed = 0, provider = null }) {
  const form = new FormData();
  form.set("prompt", buildEditPrompt({ changes, prompt }));
  if (provider) form.set("provider", provider);
  form.set("seed", String(seed));
  form.set("fabric", await srcToBlob(imageSrc), "render.png");
  return postForm("/api/ai/generate", form);
}

// Starts a job and returns its record. Never throws: a failure is stored on the concept as an error state.
async function guarded(run) {
  try {
    return { id: await run(), state: "queued" };
  } catch (e) {
    return { state: "error", error: e.message || "Could not start the AI job." };
  }
}

export const submitOutfitJob = (args) => guarded(() => startOutfitJob(args));
export const submitEditJob = (args) => guarded(() => startEditJob(args));

// `garment` is an image URL; `garmentBlob` is used instead when the garment image was drawn locally.
export async function startTryOnJob({ person, garment, garmentBlob, clothType = "overall" }) {
  const form = new FormData();
  form.set("clothType", clothType);
  form.set("person", await srcToBlob(person), "person.jpg");
  form.set("garment", garmentBlob || (await srcToBlob(garment)), "garment.png");
  return postForm("/api/ai/tryon", form);
}

export async function getJob(id) {
  const res = await fetch(`/api/ai/jobs/${id}`, { cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (res.status === 404) return { state: "error", error: "The AI session was restarted. Please generate again." };
  if (!res.ok) throw new Error(data.error || "Could not reach the AI studio.");
  return data;
}

export async function getJobImage(id) {
  const res = await fetch(`/api/ai/jobs/${id}/image`, { cache: "no-store" });
  if (!res.ok) throw new Error("Could not download the result.");
  return res.blob();
}

// Polls until the job finishes. Resolves with the final job; rejects only on repeated network failure.
export async function waitForJob(id, onUpdate, { signal, every = 3000 } = {}) {
  let failures = 0;
  for (;;) {
    if (signal && signal.aborted) throw new DOMException("Aborted", "AbortError");
    try {
      const job = await getJob(id);
      failures = 0;
      if (onUpdate) onUpdate(job);
      if (job.state === "done" || job.state === "error") return job;
    } catch (e) {
      if (++failures >= 5) throw e;
    }
    await new Promise((r) => setTimeout(r, every));
  }
}
