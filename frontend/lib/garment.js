// ─────────────────────────────────────────────────────────────
// Garment renderer. Turns a `design` object into an SVG string.
// It is a pure function (no React, no DOM), so the same output is used
// for thumbnails, the editable canvas, the try-on overlay and PNG export.
//
// design = {
//   neckline: "round" | "vneck" | "boat" | "square",
//   sleeve:   "sleeveless" | "short" | "three_quarter" | "full",
//   length:   "short" | "knee" | "long",
//   hem:      "straight" | "curved" | "slits",
//   silhouette: "straight" | "aline",
//   placket:  boolean,
//   trims:    [{ id, itemId, placement, color }]
// }
// ─────────────────────────────────────────────────────────────
import { getItem, colorHex } from "@/data/catalogue";
import { fabricPattern } from "@/lib/fabrics";
import { luminance } from "@/lib/util";

export const NECKLINES = [
  { id: "round", label: "Round" },
  { id: "vneck", label: "V-neck" },
  { id: "boat", label: "Boat" },
  { id: "square", label: "Square" },
];
export const SLEEVES = [
  { id: "sleeveless", label: "Sleeveless" },
  { id: "short", label: "Short" },
  { id: "three_quarter", label: "Three-quarter" },
  { id: "full", label: "Full" },
];
export const LENGTHS = [
  { id: "short", label: "Short", y: 392 },
  { id: "knee", label: "Knee", y: 476 },
  { id: "long", label: "Long", y: 560 },
];
export const HEMS = [
  { id: "straight", label: "Straight" },
  { id: "curved", label: "Curved" },
  { id: "slits", label: "Side slits" },
];
export const SILHOUETTES = [
  { id: "straight", label: "Straight" },
  { id: "aline", label: "A-line" },
];

export const DEFAULT_DESIGN = {
  neckline: "round",
  sleeve: "full",
  length: "knee",
  hem: "straight",
  silhouette: "straight",
  placket: false,
  trims: [],
};

export const labelOf = (list, id) => (list.find((x) => x.id === id) || {}).label || id;

// ───────── geometry helpers ─────────
const r1 = (n) => Math.round(n * 10) / 10;

function quad(p0, c, p1, n = 10) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = (1 - t) * (1 - t);
    const b = 2 * t * (1 - t);
    const c2 = t * t;
    out.push([a * p0[0] + b * c[0] + c2 * p1[0], a * p0[1] + b * c[1] + c2 * p1[1]]);
  }
  return out;
}
function line(p0, p1, n = 8) {
  const out = [];
  for (let i = 0; i <= n; i++) out.push([p0[0] + ((p1[0] - p0[0]) * i) / n, p0[1] + ((p1[1] - p0[1]) * i) / n]);
  return out;
}
const chain = (...segs) => segs.reduce((acc, s) => acc.concat(acc.length ? s.slice(1) : s), []);
const mirror = (pts) => pts.map(([x, y]) => [400 - x, y]);
const pathOf = (pts) => pts.map(([x, y], i) => `${i ? "L" : "M"}${r1(x)} ${r1(y)}`).join("");

// `count` points evenly spaced along a polyline (by length)
export function along(pts, count) {
  const segs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    segs.push(l);
    total += l;
  }
  if (count <= 1) return [pointAt(pts, segs, total / 2)];
  const out = [];
  for (let i = 0; i < count; i++) out.push(pointAt(pts, segs, (total * i) / (count - 1)));
  return out;
}
function pointAt(pts, segs, dist) {
  let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    if (acc + segs[i] >= dist || i === segs.length - 1) {
      const t = segs[i] ? Math.min(1, Math.max(0, (dist - acc) / segs[i])) : 0;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
    }
    acc += segs[i];
  }
  return pts[0];
}
function lengthOf(pts) {
  let t = 0;
  for (let i = 1; i < pts.length; i++) t += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return t;
}
const spaced = (pts, step) => along(pts, Math.max(2, Math.round(lengthOf(pts) / step) + 1));
const interior = (pts, n) => along(pts, n + 2).slice(1, -1);

// colour helpers
function mixHex(hex, to, a) {
  const h = hex.replace("#", "");
  const n = parseInt(h, 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (to - v) * a));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}
const lighten = (hex, a) => mixHex(hex, 255, a);
const darken = (hex, a) => mixHex(hex, 0, a);

// ───────── garment shape tables ─────────
const NECK = {
  round: {
    NL: [168, 100],
    NR: [232, 100],
    bottom: 148,
    rev: "Q232 148 200 148 Q168 148 168 100",
    pts: chain(quad([168, 100], [168, 148], [200, 148]), quad([200, 148], [232, 148], [232, 100])),
  },
  vneck: {
    NL: [168, 100],
    NR: [232, 100],
    bottom: 178,
    rev: "L200 178 L168 100",
    pts: chain(line([168, 100], [200, 178], 10), line([200, 178], [232, 100], 10)),
  },
  square: {
    NL: [168, 100],
    NR: [232, 100],
    bottom: 150,
    rev: "L232 150 L168 150 L168 100",
    pts: chain(line([168, 100], [168, 150], 6), line([168, 150], [232, 150], 8), line([232, 150], [232, 100], 6)),
  },
  boat: {
    NL: [146, 106],
    NR: [254, 106],
    bottom: 120,
    rev: "Q200 134 146 106",
    pts: quad([146, 106], [200, 134], [254, 106], 16),
  },
};
const SLEEVE_END = { short: 172, three_quarter: 332, full: 442 };

function sleeveGeo(kind) {
  const E = SLEEVE_END[kind];
  if (!E) return null;
  return { E, ox: 122 - 26 - (E - 118) * 0.12, w: kind === "short" ? 44 : 38 };
}
function sleevePath(g, side) {
  const X = (x) => r1(side === 1 ? x : 400 - x);
  const inner = Math.min(g.E - 8, 216);
  return `M${X(122)} 112 Q${X((122 + g.ox) / 2 - 7)} ${r1((112 + g.E) / 2)} ${X(g.ox)} ${g.E} L${X(g.ox + g.w)} ${g.E} L${X(136)} ${inner} Z`;
}
function armPath(side) {
  const X = (x) => (side === 1 ? x : 400 - x);
  return `M${X(128)} 116 L${X(78)} 388 Q${X(76)} 408 ${X(90)} 410 Q${X(103)} 410 ${X(105)} 396 L${X(136)} 232 Z`;
}

function frame(d) {
  const hemY = (LENGTHS.find((l) => l.id === d.length) || LENGTHS[1]).y;
  const hl = d.silhouette === "aline" ? 100 : 128;
  const sideX = (y) => 132 + (hl - 132) * ((y - 224) / (hemY - 224));
  return { hemY, hl, hr: 400 - hl, sideX };
}

function bodyPath(d, F) {
  const n = NECK[d.neckline] || NECK.round;
  const bottom = d.hem === "curved" ? `Q200 ${F.hemY + 26} ${F.hr} ${F.hemY}` : `L${F.hr} ${F.hemY}`;
  return `M${n.NL[0]} ${n.NL[1]} L122 118 Q120 182 132 224 L${F.hl} ${F.hemY} ${bottom} L268 224 Q280 182 278 118 L${n.NR[0]} ${n.NR[1]} ${n.rev} Z`;
}

// where trims can sit; each placement is a list of polylines
export function anchors(d) {
  const F = frame(d);
  const n = NECK[d.neckline] || NECK.round;
  const A = {};
  A.neckline = [n.pts.map(([x, y]) => [x, y + 6])];
  const g = sleeveGeo(d.sleeve);
  if (g) {
    const y = g.E - 9;
    const left = line([g.ox + 4, y], [g.ox + g.w - 4, y], 8);
    A.sleeves = [left, mirror(left)];
  }
  const y0 = F.hemY - 12;
  const xl = F.sideX(y0) + 7;
  const xr = 400 - xl;
  const hem = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    hem.push([xl + (xr - xl) * t, d.hem === "curved" ? y0 + 52 * t * (1 - t) : y0]);
  }
  A.hem = [hem];
  A.front = [line([200, n.bottom + 16], [200, Math.min(F.hemY - 70, 400)], 14)];
  A.shoulders = [line([n.NL[0] + 6, n.NL[1] + 8], [130, 124], 6), line([n.NR[0] - 6, n.NR[1] + 8], [270, 124], 6)];
  return A;
}
export const placementAvailable = (d, placement) => !!anchors(d)[placement];

// ───────── trim drawing ─────────
const COUNT = {
  tassel: { neckline: 3, sleeves: 3, hem: 7, shoulders: 2, front: 3 },
  button: { neckline: 3, sleeves: 2, hem: 5, shoulders: 2, front: 5 },
};

export function drawTrim(kind, hex, pts, placement) {
  const vertical = placement === "front";
  const [ox, oy] = vertical ? [4.5, 0] : [0, 4.5];
  const d = pathOf(pts);
  let s = "";
  switch (kind) {
    case "lace": {
      s += `<path d="${d}" fill="none" stroke="${hex}" stroke-width="3" stroke-linecap="round"/>`;
      spaced(pts, 7).forEach(([x, y]) => (s += `<circle cx="${r1(x + ox)}" cy="${r1(y + oy)}" r="3.4" fill="${hex}"/>`));
      s += `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1"/>`;
      break;
    }
    case "pearl": {
      spaced(pts, 9).forEach(([x, y]) => {
        s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="3.7" fill="${hex}" stroke="rgba(23,19,28,.35)" stroke-width=".8"/><circle cx="${r1(x - 1.1)}" cy="${r1(y - 1.1)}" r="1.1" fill="#fff" opacity=".9"/>`;
      });
      break;
    }
    case "sequin": {
      spaced(pts, 6).forEach(([x, y], i) => {
        s += `<circle cx="${r1(x)}" cy="${r1(y + (i % 2 ? 1.6 : -1.6))}" r="2.3" fill="${i % 3 === 0 ? lighten(hex, 0.55) : hex}"/>`;
      });
      break;
    }
    case "embroidery": {
      const l2 = lighten(hex, 0.45);
      s += `<path d="${d}" fill="none" stroke="${hex}" stroke-width="3" stroke-dasharray="9 5" stroke-linecap="round"/>`;
      spaced(pts, 19).forEach(([x, y]) => {
        s += `<circle cx="${r1(x + ox)}" cy="${r1(y + oy)}" r="3.4" fill="${l2}" stroke="${hex}" stroke-width="1.2"/><circle cx="${r1(x + ox)}" cy="${r1(y + oy)}" r="1.1" fill="${hex}"/>`;
      });
      break;
    }
    case "border": {
      s += `<path d="${d}" fill="none" stroke="${hex}" stroke-width="11" stroke-linecap="butt" stroke-linejoin="round"/>`;
      s += `<path d="${d}" fill="none" stroke="${darken(hex, 0.25)}" stroke-width="1.2" stroke-dasharray="2 4" stroke-opacity=".8"/>`;
      s += `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1" transform="translate(${vertical ? 3.6 : 0} ${vertical ? 0 : -3.6})"/>`;
      break;
    }
    case "button": {
      const n = COUNT.button[placement] || 3;
      interior(pts, n).forEach(([x, y]) => {
        s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="5.6" fill="${hex}" stroke="${darken(hex, 0.45)}" stroke-width="1"/><circle cx="${r1(x)}" cy="${r1(y)}" r="3.3" fill="none" stroke="${darken(hex, 0.3)}" stroke-width=".9"/><circle cx="${r1(x - 1)}" cy="${r1(y)}" r=".9" fill="${darken(hex, 0.6)}"/><circle cx="${r1(x + 1)}" cy="${r1(y)}" r=".9" fill="${darken(hex, 0.6)}"/>`;
      });
      break;
    }
    case "tassel": {
      const n = COUNT.tassel[placement] || 3;
      const len = placement === "hem" ? 30 : 22;
      const dy = placement === "hem" ? 9 : 0;
      const light = lighten(hex, 0.4);
      interior(pts, n).forEach(([x, y0]) => {
        const y = y0 + dy;
        s += `<line x1="${r1(x)}" y1="${r1(y)}" x2="${r1(x)}" y2="${r1(y + 8)}" stroke="${hex}" stroke-width="1.6"/>`;
        s += `<circle cx="${r1(x)}" cy="${r1(y + 9)}" r="2.8" fill="${hex}" stroke="${darken(hex, 0.35)}" stroke-width=".7"/>`;
        s += `<path d="M${r1(x - 1.8)} ${r1(y + 11)}L${r1(x - 5.4)} ${r1(y + len)}L${r1(x + 5.4)} ${r1(y + len)}L${r1(x + 1.8)} ${r1(y + 11)}Z" fill="${hex}" stroke="${darken(hex, 0.3)}" stroke-width=".6"/>`;
        s += `<path d="M${r1(x - 2)} ${r1(y + 14)}V${r1(y + len - 1)}M${r1(x + 2)} ${r1(y + 14)}V${r1(y + len - 1)}M${r1(x)} ${r1(y + 13)}V${r1(y + len)}" stroke="${light}" stroke-width=".8" opacity=".8"/>`;
      });
      break;
    }
    default:
      break;
  }
  return s;
}

// ───────── main renderer ─────────
export function garmentSvg(o = {}) {
  const d = { ...DEFAULT_DESIGN, ...(o.design || {}) };
  const uid = o.uid || "g";
  const fid = `fab-${uid}`;
  const view = o.view || "0 0 400 620";
  const F = frame(d);
  const n = NECK[d.neckline] || NECK.round;
  const g = sleeveGeo(d.sleeve);
  const A = anchors(d);
  const body = bodyPath(d, F);
  const skin = `url(#frm-${uid})`;
  const skinShade = "#aeb4bf";
  const detail = !!(o.detail || o.hits);
  const fab = o.fabric || { kind: "flat", color: "#e6ddd2" };
  const sel = o.selected;
  const stroke = `stroke="rgba(23,19,28,.3)" stroke-width="1.2" stroke-linejoin="round"`;
  let s = "";

  s += `<defs>${fabricPattern(fab, fid)}${shadingDefs(uid, detail)}</defs>`;

  if (o.mannequin !== false) {
    // trousers, arms, neck and chest sit behind the garment
    s += `<ellipse cx="200" cy="606" rx="92" ry="9" fill="rgba(14,41,68,.14)"/>`;
    s += `<g fill="#c3c9d3"><path d="M148 300L141 602L194 602L199 300Z"/><path d="M252 300L259 602L206 602L201 300Z"/></g>`;
    s += `<g fill="${skin}"><path d="${armPath(1)}"/><path d="${armPath(-1)}"/><ellipse cx="88" cy="416" rx="13" ry="18"/><ellipse cx="312" cy="416" rx="13" ry="18"/>`;
    s += `<path d="M184 66h32v48q0 8 8 10l30 10-100 0 30-10q8-2 8-10Z"/><path d="M134 108Q200 92 266 108L272 244H128Z"/>`;
    s += `<ellipse cx="200" cy="40" rx="26" ry="32"/></g>`;
    s += `<path d="M184 96Q200 112 216 96V108Q200 122 184 108Z" fill="${skinShade}" opacity=".6"/>`;
  }

  // sleeves (behind the body)
  if (g) {
    [1, -1].forEach((side) => {
      s += `<path class="part" d="${sleevePath(g, side)}" fill="url(#${fid})" ${stroke}/>`;
      s += `<path d="${sleevePath(g, side)}" fill="rgba(14,41,68,.08)"/>`;
      s += `<path d="${sleevePath(g, side)}" fill="url(#shd-${uid})" pointer-events="none"/>`;
      const X = (x) => r1(side === 1 ? x : 400 - x);
      const y = g.E - 9;
      s += `<path d="M${X(g.ox + 1)} ${y}L${X(g.ox + g.w - 1)} ${y}" stroke="rgba(23,19,28,.35)" stroke-width="1" stroke-dasharray="3 3" fill="none"/>`;
    });
  }

  // body
  s += `<path class="part" d="${body}" fill="url(#${fid})" ${stroke}/>`;
  s += `<path d="${body}" fill="url(#shd-${uid})" pointer-events="none"/>`;
  if (detail) {
    s += foldLines(F, d, uid);
    s += `<clipPath id="bc-${uid}"><path d="${body}"/></clipPath><rect x="100" y="90" width="200" height="${F.hemY + 40}" clip-path="url(#bc-${uid})" filter="url(#wv-${uid})" opacity=".5" pointer-events="none"/>`;
  }
  // details: darts, hem stitching, neckline stitching
  s += `<path d="M170 240Q164 274 171 306M230 240Q236 274 229 306" fill="none" stroke="rgba(23,19,28,.12)" stroke-width="1.2"/>`;
  const sy = F.hemY - 9;
  const sxl = F.sideX(sy) + 1;
  const stitch =
    d.hem === "curved" ? `M${r1(sxl)} ${sy}Q200 ${sy + 26} ${r1(400 - sxl)} ${sy}` : `M${r1(sxl)} ${sy}L${r1(400 - sxl)} ${sy}`;
  s += `<path d="${stitch}" fill="none" stroke="rgba(23,19,28,.35)" stroke-width="1" stroke-dasharray="3 3"/>`;
  s += `<path d="${pathOf(n.pts.map(([x, y]) => [x, y + 4]))}" fill="none" stroke="rgba(23,19,28,.3)" stroke-width="1" stroke-dasharray="3 3"/>`;
  if (d.hem === "slits") {
    const yb = F.hemY;
    const yt = yb - 78;
    s += `<path d="M${r1(F.sideX(yt))} ${yt}L${F.hl} ${yb}M${r1(400 - F.sideX(yt))} ${yt}L${F.hr} ${yb}" stroke="rgba(23,19,28,.55)" stroke-width="1.6" fill="none"/>`;
  }
  const hasFrontTrim = d.trims.some((t) => t.placement === "front");
  if (d.placket || hasFrontTrim) {
    const [, y1] = A.front[0][0];
    const y2 = A.front[0][A.front[0].length - 1][1];
    s += `<path d="M200 ${y1 - 14}V${y2 + 6}" stroke="rgba(23,19,28,.4)" stroke-width="1.2" fill="none"/>`;
  }

  // trims
  d.trims.forEach((t) => {
    const item = getItem(t.itemId);
    const lines = A[t.placement];
    if (!item || !lines) return;
    const hex = colorHex(t.color || item.color);
    s += `<g class="trim" data-trim="${t.id}">`;
    lines.forEach((pts) => (s += drawTrim(item.kind, hex, pts, t.placement)));
    s += `</g>`;
  });

  // selection overlay
  const ov = (inner) => `<g class="selo" fill="none">${inner}</g>`;
  if (sel === "neckline") s += ov(`<path d="${pathOf(n.pts)}"/>`);
  if (sel === "sleeves" && g) s += ov(`<path d="${sleevePath(g, 1)}"/><path d="${sleevePath(g, -1)}"/>`);
  if (sel === "body") s += ov(`<path d="${body}"/>`);
  if (sel === "hem") s += ov(`<path d="${pathOf(A.hem[0].map(([x, y]) => [x, y + 10]))}"/>`);
  if (sel === "front") s += ov(`<path d="${pathOf(A.front[0])}"/>`);

  // hit areas (only on the interactive canvas)
  if (o.hits) {
    if (g) {
      s += `<path data-part="sleeves" class="hit hit-fill" d="${sleevePath(g, 1)}" fill="transparent"/>`;
      s += `<path data-part="sleeves" class="hit hit-fill" d="${sleevePath(g, -1)}" fill="transparent"/>`;
    } else {
      s += `<path data-part="sleeves" class="hit hit-fill" d="M104 112L132 112L134 220L112 190Z M296 112L268 112L266 220L288 190Z" fill="transparent"/>`;
    }
    s += `<path data-part="body" class="hit hit-fill" d="${body}" fill="transparent"/>`;
    s += `<path data-part="neckline" class="hit hit-stroke" d="${pathOf(n.pts)}" fill="none" stroke="transparent" stroke-width="22" stroke-linecap="round"/>`;
    s += `<path data-part="hem" class="hit hit-stroke" d="${pathOf(A.hem[0].map(([x, y]) => [x, y + 8]))}" fill="none" stroke="transparent" stroke-width="30"/>`;
    s += `<path data-part="front" class="hit hit-stroke" d="${pathOf(A.front[0])}" fill="none" stroke="transparent" stroke-width="22" stroke-linecap="round"/>`;
  }

  const aria =
    o.label ||
    `Kameez: ${labelOf(NECKLINES, d.neckline)} neckline, ${labelOf(SLEEVES, d.sleeve)} sleeves, ${labelOf(LENGTHS, d.length)} length`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" class="garment-svg" role="img" aria-label="${aria}">${s}</svg>`;
}

// Lighting and cloth detail. Gradients give the garment volume; the weave filter is only
// used on the large canvas and previews so thumbnails stay light.
function shadingDefs(uid, detail) {
  let s = `<linearGradient id="frm-${uid}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#cfd4dc"/><stop offset=".45" stop-color="#eef0f3"/><stop offset="1" stop-color="#c4cad4"/></linearGradient>`;
  s += `<linearGradient id="shd-${uid}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#0e2944" stop-opacity=".24"/><stop offset=".16" stop-color="#0e2944" stop-opacity=".05"/><stop offset=".4" stop-color="#fff" stop-opacity=".2"/><stop offset=".62" stop-color="#fff" stop-opacity=".02"/><stop offset=".86" stop-color="#0e2944" stop-opacity=".1"/><stop offset="1" stop-color="#0e2944" stop-opacity=".3"/></linearGradient>`;
  if (detail) {
    s += `<filter id="wv-${uid}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.6 1.9" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0.05  0 0 0 0 0.16  0 0 0 0 0.27  0 0 0 .55 -.18"/></filter>`;
  }
  return s;
}

// soft vertical drape folds that follow the silhouette
function foldLines(F, d, uid) {
  const y0 = 236;
  const y1 = F.hemY - 14;
  const spread = d.silhouette === "aline" ? 1 : 0.55;
  let s = `<g fill="none" stroke-linecap="round" pointer-events="none">`;
  [-1, 1].forEach((side) => {
    [30, 62].forEach((dx, k) => {
      const xt = 200 + side * dx * 0.7;
      const xb = 200 + side * (dx + 22 * spread * (k + 1));
      s += `<path d="M${r1(xt)} ${y0} C${r1(xt + side * 3)} ${r1(y0 + (y1 - y0) * 0.4)} ${r1(xb - side * 4)} ${r1(y0 + (y1 - y0) * 0.75)} ${r1(xb)} ${y1}" stroke="rgba(14,41,68,.09)" stroke-width="5"/>`;
      s += `<path d="M${r1(xt + side * 5)} ${y0} C${r1(xt + side * 8)} ${r1(y0 + (y1 - y0) * 0.4)} ${r1(xb + side * 1)} ${r1(y0 + (y1 - y0) * 0.75)} ${r1(xb + side * 6)} ${y1}" stroke="rgba(255,255,255,.14)" stroke-width="3"/>`;
    });
  });
  s += `</g>`;
  return s;
}

// Small preview of a catalogue trim on a swatch of cloth
export function trimSwatchSvg({ item, color, uid = "sw" }) {
  const hex = colorHex(color || item.color);
  const lum = luminance(hex);
  const fabric = { kind: "flat", color: lum > 0.55 ? "#2a3a52" : lum < 0.2 ? "#e9e4da" : "#cfd6e2" };
  const fid = `sw-${uid}`;
  const pts = quad([16, 84], [120, 58], [224, 84], 24);
  const body = drawTrim(item.kind, hex, pts, "hem");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 150" class="swatch-svg" role="img" aria-label="${item.name} preview"><defs>${fabricPattern(fabric, fid)}</defs><rect width="240" height="150" fill="url(#${fid})"/>${body}</svg>`;
}

export function describeDesign(d) {
  const rows = [
    ["Neckline", labelOf(NECKLINES, d.neckline)],
    ["Sleeves", labelOf(SLEEVES, d.sleeve)],
    ["Length", labelOf(LENGTHS, d.length)],
    ["Silhouette", labelOf(SILHOUETTES, d.silhouette)],
    ["Hem", labelOf(HEMS, d.hem)],
  ];
  if (d.placket) rows.push(["Front placket", "Yes"]);
  return rows;
}
