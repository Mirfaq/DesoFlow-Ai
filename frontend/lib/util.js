export const uid = (n = 8) =>
  Math.random()
    .toString(36)
    .slice(2, 2 + n);

export function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// small deterministic random generator
export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function timeAgo(ts) {
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} day${d > 1 ? "s" : ""} ago`;
  return new Date(ts).toLocaleDateString();
}

export const hexToRgb = (hex) => {
  const h = hex.replace("#", "");
  const n = parseInt(
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h,
    16
  );
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export const luminance = (hex) => {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Turns technical errors (database, network, AI limits) into something a person can act on.
export function friendlyError(e, fallback = "Something went wrong. Please try again.") {
  const m = String((e && e.message) || e || "");
  if (/row-level security|violates row/i.test(m)) return "Your session could not save this. Please sign out, sign in again and retry.";
  if (/Failed to fetch|NetworkError|network request failed/i.test(m)) return "No connection. Check your internet and try again.";
  if (/JWT|not signed in|refresh token/i.test(m)) return "Your session expired. Please sign in again.";
  if (/bucket not found/i.test(m)) return "Image storage is not set up yet. Run the storage SQL in Supabase first.";
  return m && m.length < 160 ? m : fallback;
}
