// ─────────────────────────────────────────────────────────────
// Design-structure layer.
// `parseIntent` turns a sentence ("deep V neck with pearls") into editable design
// parameters, and `generateConcepts` drafts the structure of ONE concept that the
// canvas can edit. The photoreal outfit image comes from the AI backend
// (see lib/aiClient.js and backend/), not from this file.
// ─────────────────────────────────────────────────────────────
import { CATALOGUE, VENDORS, getItem, colorHex, kindLabel } from "@/data/catalogue";
import { DEFAULT_DESIGN, NECKLINES, SLEEVES, LENGTHS, HEMS, SILHOUETTES, labelOf, placementAvailable, describeDesign } from "@/lib/garment";
import { rng, hashString, uid, luminance } from "@/lib/util";

export const delay = (ms) => new Promise((r) => setTimeout(r, ms));

export const OCCASIONS = [
  { id: "casual", label: "Casual" },
  { id: "festive", label: "Festive" },
  { id: "wedding", label: "Wedding" },
  { id: "formal", label: "Formal" },
];

export const GENERATION_STEPS = [
  "Reading your fabric",
  "Interpreting your inspiration",
  "Drafting the garment structure",
  "Matching embellishments",
  "Sending to the AI studio",
];

export const STYLE_IDEAS = [
  "Soft glam festive suit with a pearl neckline",
  "Minimal everyday kameez, round neck, short sleeves",
  "Wedding guest look with golden tassels on the hem",
  "V-neck with thread-work and buttons on the front",
];

export const EDIT_SUGGESTIONS = [
  "Make the neckline a deep V",
  "Add pearls on the neckline",
  "Three-quarter sleeves with lace cuffs",
  "Golden tassels on the hem",
  "Add buttons on the front",
  "A-line, knee length",
  "Remove all embellishments",
];

const KIND_WORDS = {
  lace: /\blaces?\b/,
  tassel: /tassel|latkan|latkay/,
  button: /button/,
  pearl: /pearl|moti\b/,
  sequin: /sequin|sitara|sparkl/,
  embroidery: /embroider|thread[\s-]?work|chikan|zardozi|\bkaam\b/,
  border: /border|\bgota\b|patti|kinari|zari band/,
};
const COLOR_WORDS = {
  gold: /gold|golden|sunehri/,
  silver: /silver|steel/,
  ivory: /ivory|white|cream|off[\s-]?white/,
  rose: /\brose\b|pink|magenta/,
  emerald: /emerald|green/,
  copper: /copper|bronze|rust/,
  black: /black|\bkala\b/,
};
const PLACE_WORDS = {
  neckline: /neck|\bgala\b|collar/,
  sleeves: /sleeve|cuff|bazu|aasteen/,
  hem: /\bhem|bottom|\bdaman\b|\bdaaman\b/,
  front: /front|placket|centre|center|chest|seena/,
  shoulders: /shoulder/,
};
const DEFAULT_PLACE = {
  lace: "neckline",
  tassel: "hem",
  button: "front",
  pearl: "neckline",
  sequin: "neckline",
  embroidery: "neckline",
  border: "hem",
};

function nearest(text, idx, table, maxDist = 42) {
  let best = null;
  let bestD = maxDist + 1;
  for (const [key, re] of Object.entries(table)) {
    const g = new RegExp(re.source, "g");
    let m;
    while ((m = g.exec(text))) {
      const dist = Math.abs(m.index - idx);
      if (dist < bestD) {
        bestD = dist;
        best = key;
      }
      if (m.index === g.lastIndex) g.lastIndex++;
    }
  }
  return best;
}

export function parseIntent(raw, ctx = {}) {
  const original =
    " " +
    String(raw || "")
      .toLowerCase()
      .replace(/[^a-z0-9/\-\s]/g, " ") +
    " ";
  let rest = original;
  const take = (re) => {
    if (re.test(rest)) {
      rest = rest.replace(re, " ");
      return true;
    }
    return false;
  };
  const patch = {};

  // sleeves first, so "short sleeves" is not read as "short length"
  if (take(/sleeve ?less|no sleeves?|without sleeves?/)) patch.sleeve = "sleeveless";
  else if (take(/(short|half|cap) sleeves?/)) patch.sleeve = "short";
  else if (take(/(three[\s-]?quarter|3\/4|elbow)( length)?( sleeves?)?/)) patch.sleeve = "three_quarter";
  else if (take(/(full|long) sleeves?/)) patch.sleeve = "full";

  // hem before neckline so "round hem" is not read as a round neck
  if (take(/(curved|round|high[\s-]?low)\s+hem|hem\s+(curved|round)/)) patch.hem = "curved";
  else if (take(/slits?/)) patch.hem = "slits";
  else if (take(/straight hem/)) patch.hem = "straight";

  if (take(/v[\s-]?neck(line)?|deep v|\bv shape/)) patch.neckline = "vneck";
  else if (take(/boat[\s-]?neck(line)?|bateau|\bboat\b/)) patch.neckline = "boat";
  else if (take(/square[\s-]?neck(line)?|\bsquare\b/)) patch.neckline = "square";
  else if (take(/round[\s-]?neck(line)?|crew|circular|\bround\b/)) patch.neckline = "round";

  if (take(/knee[\s-]?length|\bknee\b|mid[\s-]?length/)) patch.length = "knee";
  else if (take(/floor|ankle|extra long|long length|longer|long (kameez|kurta|shirt)|lamba/)) patch.length = "long";
  else if (take(/short(er)? (length|kameez|kurta|shirt)|\bcrop(ped)?\b|\bmini\b|shorter|short kurti/)) patch.length = "short";

  if (ctx.selected === "body" && !patch.length) {
    if (/\bshort\b/.test(rest)) patch.length = "short";
    else if (/\blong\b/.test(rest)) patch.length = "long";
  }
  if (ctx.selected === "sleeves" && !patch.sleeve) {
    if (/\bshort\b/.test(rest)) patch.sleeve = "short";
    else if (/\blong\b|\bfull\b/.test(rest)) patch.sleeve = "full";
  }

  if (take(/a[\s-]?line|flar(e|ed)|umbrella|anarkali/)) patch.silhouette = "aline";
  else if (take(/straight (fit|cut|silhouette)|fitted|slim fit/)) patch.silhouette = "straight";

  if (/placket|front opening/.test(original)) patch.placket = true;

  // trims
  const removeWord =
    /(remove|without|delete|take off|hatao|hata do|no more)/.test(original) ||
    /(^|\s)no\s+(lace|tassel|button|pearl|sequin|embroider|border)/.test(original);
  const clearAll = /(remove (all|everything)|no embellish|plain|clean look|strip)/.test(original);
  const mentioned = [];
  for (const [kind, re] of Object.entries(KIND_WORDS)) {
    const m = original.match(re);
    if (m) mentioned.push({ kind, idx: m.index });
  }
  const add = [];
  const remove = [];
  mentioned.forEach(({ kind, idx }) => {
    const placement = nearest(original, idx, PLACE_WORDS);
    if (removeWord) {
      remove.push({ kind, placement });
      return;
    }
    const color = nearest(original, idx, COLOR_WORDS, 26);
    const fallback = ["neckline", "sleeves", "hem", "front"].includes(ctx.selected) ? ctx.selected : null;
    add.push({ kind, placement: placement || fallback || DEFAULT_PLACE[kind], color });
  });

  return { patch, add, remove, clearAll };
}

function pickItem(kind, placement, color, design) {
  const pool = CATALOGUE.filter((c) => c.kind === kind && c.placements.includes(placement));
  if (!pool.length) return null;
  const byColor = color ? pool.find((c) => c.color === color) : null;
  const item = byColor || pool[0];
  return { item, color: color || item.color };
}

export function applyIntent(design, intent) {
  const next = { ...DEFAULT_DESIGN, ...design, trims: [...(design.trims || [])] };
  const notes = [];

  const label = {
    neckline: (v) => `neckline to ${labelOf(NECKLINES, v)}`,
    sleeve: (v) => `sleeves to ${labelOf(SLEEVES, v).toLowerCase()}`,
    length: (v) => `length to ${labelOf(LENGTHS, v).toLowerCase()}`,
    hem: (v) => `hem to ${labelOf(HEMS, v).toLowerCase()}`,
    silhouette: (v) => `silhouette to ${labelOf(SILHOUETTES, v)}`,
    placket: () => "front placket added",
  };
  Object.entries(intent.patch).forEach(([k, v]) => {
    if (next[k] !== v) {
      next[k] = v;
      notes.push(k === "placket" ? "Added a front placket" : `Changed ${label[k](v)}`);
    }
  });

  if (intent.clearAll && next.trims.length) {
    next.trims = [];
    notes.push("Removed all embellishments");
  }
  intent.remove.forEach(({ kind, placement }) => {
    const before = next.trims.length;
    next.trims = next.trims.filter((t) => {
      const it = getItem(t.itemId);
      return !(it && it.kind === kind && (!placement || t.placement === placement));
    });
    if (next.trims.length < before) notes.push(`Removed ${kindLabel(kind).toLowerCase()}${placement ? ` from the ${placement}` : ""}`);
  });
  intent.add.forEach(({ kind, placement, color }) => {
    if (!placementAvailable(next, placement)) {
      notes.push(`Could not add ${kind} on ${placement} (not available on this design)`);
      return;
    }
    const pick = pickItem(kind, placement, color, next);
    if (!pick) {
      notes.push(`No ${kind} in the catalogue fits the ${placement}`);
      return;
    }
    // one embellishment per placement, so the new one replaces whatever was there
    next.trims = next.trims.filter((t) => t.placement !== placement);
    next.trims.push({ id: uid(), itemId: pick.item.id, placement, color: pick.color });
    notes.push(`Added ${pick.item.name.toLowerCase()} on the ${placement}`);
  });

  return { design: next, notes, changed: notes.some((n) => !n.startsWith("Could not") && !n.startsWith("No ")) };
}

export function editDesign(design, text, selected) {
  const intent = parseIntent(text, { selected });
  const res = applyIntent(design, intent);
  if (!res.notes.length) {
    return {
      design,
      changed: false,
      message: "I could not turn that into a change yet. Try “deep V neckline”, “add pearls on the neckline” or “three-quarter sleeves”.",
    };
  }
  return { design: res.design, changed: res.changed, message: res.notes.join(". ") + "." };
}

// ───────── concept generation ─────────
const COMBOS = {
  casual: [[], ["embroidery"], ["lace"], ["button"]],
  festive: [
    ["pearl", "border"],
    ["embroidery", "tassel"],
    ["sequin", "lace"],
    ["border", "tassel"],
  ],
  wedding: [
    ["embroidery", "pearl", "tassel"],
    ["border", "sequin", "tassel"],
    ["embroidery", "pearl", "border"],
    ["sequin", "tassel", "lace"],
  ],
  formal: [["border"], ["button"], ["lace"], ["embroidery"]],
};

export function autoTrimColor(fabric) {
  const l = luminance((fabric && fabric.avg) || "#888888");
  return l < 0.35 ? "gold" : l < 0.62 ? "ivory" : "copper";
}

// `kinds` are catalogue kinds ("pearl", "border", ...). A real product of that kind is picked
// for each, rotating with `i` so regenerated outfits do not always use the same item.
function placeItems(kinds, design, fabric, i) {
  const used = new Set();
  const col = autoTrimColor(fabric);
  const out = [];
  kinds.forEach((kind, k) => {
    const pool = CATALOGUE.filter((c) => c.kind === kind);
    if (!pool.length) return;
    const item = pool[(i * 3 + k * 5 + hashString(kind)) % pool.length];
    const options = item.placements.filter((p) => !used.has(p) && placementAvailable(design, p));
    const pref = DEFAULT_PLACE[item.kind];
    const placement = options.includes(pref) ? pref : options[0];
    if (!placement) return;
    used.add(placement);
    out.push({ id: uid(), itemId: item.id, placement, color: item.color });
  });
  return out;
}
export function generateConcepts({ prompt = "", occasion = "festive", fabric, seed = 1 }) {
  const rand = rng(hashString(prompt + occasion) + seed * 7919);
  const intent = parseIntent(prompt);
  const locked = intent.patch;
  const necks = NECKLINES.map((n) => n.id);
  const sleeves = ["full", "three_quarter", "short", "sleeveless"];
  const n0 = Math.floor(rand() * 4);
  const s0 = Math.floor(rand() * 4);
  const combos = COMBOS[occasion] || COMBOS.festive;
  const c0 = Math.floor(rand() * 4);

  // One concept per request: the image model produces a single outfit at a time.
  // `seed` rotates the starting point so "Regenerate" gives a different structure.
  const start = (seed - 1 + 4) % 4;
  return [start].map((i) => {
    const d = { ...DEFAULT_DESIGN, trims: [] };
    d.neckline = locked.neckline || necks[(n0 + i) % 4];
    d.sleeve = locked.sleeve || sleeves[(s0 + i * 3) % 4];
    d.length = locked.length || (i % 2 ? "long" : "knee");
    d.silhouette = locked.silhouette || (i === 1 || i === 3 ? "aline" : "straight");
    d.hem = locked.hem || (i === 2 ? "curved" : i === 3 ? "slits" : "straight");
    d.placket = !!locked.placket;
    d.trims = placeItems(combos[(c0 + i) % 4], d, fabric, i);
    // anything the prompt asked for is applied on top of every concept
    const withPrompt = applyIntent(d, { patch: {}, add: intent.add, remove: [], clearAll: false });
    return { id: uid(), name: "Your concept", design: withPrompt.design, image: null, imagePath: null, job: null };
  });
}

export function generateVariations(design, fabric, seed = 1) {
  const rand = rng(hashString(JSON.stringify(design.trims.map((t) => t.itemId))) + seed * 104729);
  return [0, 1, 2].map((v) => {
    const trims = design.trims.map((t, idx) => {
      const cur = getItem(t.itemId);
      if (!cur) return t;
      const pool = CATALOGUE.filter((c) => c.kind === cur.kind && c.placements.includes(t.placement));
      const item = pool.length ? pool[(pool.findIndex((c) => c.id === cur.id) + v + 1 + Math.floor(rand() * 2)) % pool.length] : cur;
      return { id: uid(), itemId: item.id, placement: t.placement, color: v === 1 && idx === 0 ? autoTrimColor(fabric) : item.color };
    });
    let d = { ...design, trims };
    if (v === 2 && trims.length < 3) {
      const extra = placeItems([["pearl", "tassel", "sequin"][Math.floor(rand() * 3)]], d, fabric, 0).filter(
        (x) => !trims.some((t) => t.placement === x.placement)
      );
      d = { ...d, trims: [...trims, ...extra] };
    }
    return { id: uid(), name: `Variation ${v + 1}`, design: d };
  });
}

export function conceptTags(design) {
  return [labelOf(NECKLINES, design.neckline), labelOf(SLEEVES, design.sleeve) + " sleeves", labelOf(LENGTHS, design.length)];
}

export function trimSummary(design) {
  return (design.trims || [])
    .map((t) => {
      const it = getItem(t.itemId);
      return it
        ? { id: t.id, name: it.name, kind: it.kind, placement: t.placement, color: t.color, hex: colorHex(t.color), vendor: it.vendor }
        : null;
    })
    .filter(Boolean);
}

export function tailorBrief(project, vendorName = (v) => (VENDORS[v] ? VENDORS[v].name : v)) {
  const d = project.design;
  const lines = [`DesoFlow design brief: ${project.name}`, ""];
  describeDesign(d).forEach(([k, v]) => lines.push(`${k}: ${v}`));
  const trims = trimSummary(d);
  lines.push("", trims.length ? "Embellishments:" : "Embellishments: none");
  trims.forEach((t) => lines.push(`- ${t.name} (${t.color}) on the ${t.placement}, source: ${vendorName(t.vendor)}`));
  lines.push("", "Note: this is a visual preview. It does not include measurements and the final garment may differ.");
  return lines.join("\n");
}
