// Server-only client for the local DesoFlow Python AI pipeline (FastAPI in desoflow/api.py).
const baseUrl = () => (process.env.LOCAL_AI_URL || "").replace(/\/+$/, "");

export const localConfigured = () => Boolean(baseUrl());

export async function localHealth(timeoutMs = 2500) {
  const url = baseUrl();
  if (!url) return { configured: false, online: false };
  try {
    const res = await fetch(`${url}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { configured: true, online: false };
    const data = await res.json().catch(() => ({}));
    return { configured: true, online: Boolean(data.ok), hardware: data.hardware || null };
  } catch {
    return { configured: true, online: false };
  }
}

export async function localGenerateStart(prompt, fabric, seed = 0) {
  const url = baseUrl();
  if (!url) throw new Error("LOCAL_AI_URL is not configured.");

  const form = new FormData();
  const buf = Buffer.from(await fabric.arrayBuffer());
  form.set("file", new Blob([buf], { type: fabric.type || "image/png" }), fabric.name || "fabric.png");
  form.set("prompt", prompt || "");
  form.set("strategy", process.env.LOCAL_AI_STRATEGY || "D");
  form.set("steps", String(Number(process.env.LOCAL_AI_STEPS || 12)));
  form.set("seed", String(Number(seed) || 0));

  const res = await fetch(`${url}/generate`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.job_id) {
    throw new Error(data.detail || data.error || "Local AI backend failed to start generation.");
  }
  return data.job_id;
}

export async function localStatus(jobId) {
  const url = baseUrl();
  if (!url) return { status: 503, body: { error: "Local AI backend is not configured." } };
  try {
    const res = await fetch(`${url}/jobs/${encodeURIComponent(jobId)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 404) return { status: 404, body: { error: "Job not found" } };
    if (!res.ok) return { status: res.status, body: { error: data.detail || "Local AI status check failed." } };

    const raw = data.status || "queued";
    const state = raw === "failed" ? "error" : raw;
    const progress = state === "done" ? 1 : state === "running" ? 0.5 : 0.15;
    return {
      status: 200,
      body: {
        id: `py:${jobId}`,
        state,
        progress,
        ...(data.error ? { error: data.error } : {}),
      },
    };
  } catch (e) {
    return { status: 502, body: { error: e.message || "Could not reach local AI backend." } };
  }
}

export async function localImage(jobId) {
  const url = baseUrl();
  if (!url) return null;
  try {
    const res = await fetch(`${url}/jobs/${encodeURIComponent(jobId)}/image`, {
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
}
