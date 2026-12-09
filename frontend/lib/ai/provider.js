// Unified 2-way AI provider router:
//   - "local": custom DesoFlow Python pipeline (desoflow/api.py)
//   - "cloudflare": Cloudflare Workers AI external API (FLUX.2 klein)
//   - "auto": prefer local when online, otherwise fall back to Cloudflare
import { AI_UNAVAILABLE, cfConfigured, cfEditStart, cfImage, cfStatus } from "@/lib/ai/cloudflare";
import { localConfigured, localGenerateStart, localHealth, localImage, localStatus } from "@/lib/ai/local";

const VALID = new Set(["auto", "local", "cloudflare"]);

export function resolveConfiguredMode(requested) {
  const req = String(requested || "").toLowerCase().trim();
  if (VALID.has(req)) return req;
  const envMode = String(process.env.AI_PROVIDER || "auto").toLowerCase().trim();
  return VALID.has(envMode) ? envMode : "auto";
}

function allowFallback() {
  const raw = String(process.env.AI_FALLBACK_TO_CLOUDFLARE ?? "true").toLowerCase().trim();
  return raw !== "false" && raw !== "0" && raw !== "no";
}

export async function providerHealth() {
  const mode = resolveConfiguredMode();
  const cfOn = cfConfigured();
  const local = await localHealth();

  let activeProvider = null;
  if (mode === "local") {
    if (local.online) activeProvider = "local";
    else if (allowFallback() && cfOn) activeProvider = "cloudflare";
  } else if (mode === "cloudflare") {
    if (cfOn) activeProvider = "cloudflare";
  } else {
    activeProvider = local.online ? "local" : cfOn ? "cloudflare" : null;
  }

  return {
    configured: Boolean(local.configured || cfOn),
    online: Boolean(activeProvider),
    mode,
    activeProvider,
    providers: {
      local: { configured: local.configured, online: local.online },
      cloudflare: { configured: cfOn, online: cfOn },
    },
  };
}

export async function providerGenerateStart({ prompt, fabric, seed, reference = null, provider = null }) {
  const mode = resolveConfiguredMode(provider);
  const cfOn = cfConfigured();
  const localOn = localConfigured();

  const tryLocal = async () => {
    const id = await localGenerateStart(prompt, fabric, seed);
    return { jobId: `py:${id}`, provider: "local" };
  };

  const tryCloudflare = () => {
    const id = cfEditStart(prompt, fabric, seed, reference);
    return { jobId: `cf:${id}`, provider: "cloudflare" };
  };

  if (mode === "cloudflare") {
    if (!cfOn) throw Object.assign(new Error(AI_UNAVAILABLE), { status: 503 });
    return tryCloudflare();
  }

  if (mode === "local") {
    if (!localOn) {
      if (allowFallback() && cfOn) return tryCloudflare();
      throw Object.assign(new Error(AI_UNAVAILABLE), { status: 503 });
    }
    try {
      return await tryLocal();
    } catch (err) {
      if (allowFallback() && cfOn) {
        console.warn("[ai] Local backend failed, falling back to Cloudflare:", err.message);
        return tryCloudflare();
      }
      throw err;
    }
  }

  // "auto": try local if configured and reachable, otherwise Cloudflare
  if (localOn) {
    const health = await localHealth(1500);
    if (health.online) {
      try {
        return await tryLocal();
      } catch (err) {
        if (cfOn) {
          console.warn("[ai] Local backend failed in auto mode, falling back to Cloudflare:", err.message);
          return tryCloudflare();
        }
        throw err;
      }
    }
  }

  if (cfOn) return tryCloudflare();
  throw Object.assign(new Error(AI_UNAVAILABLE), { status: 503 });
}

function splitId(namespacedId) {
  const id = String(namespacedId || "");
  if (id.startsWith("py:")) return { provider: "local", rawId: id.slice(3) };
  if (id.startsWith("cf:")) return { provider: "cloudflare", rawId: id.slice(3) };
  return { provider: "cloudflare", rawId: id };
}

export async function providerJobStatus(namespacedId) {
  const { provider, rawId } = splitId(namespacedId);
  if (provider === "local") return localStatus(rawId);
  const res = cfStatus(rawId);
  if (res.status === 200 && res.body) {
    res.body.id = namespacedId;
  }
  return res;
}

export async function providerJobImage(namespacedId) {
  const { provider, rawId } = splitId(namespacedId);
  if (provider === "local") return localImage(rawId);
  return cfImage(rawId);
}
