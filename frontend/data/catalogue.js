// ─────────────────────────────────────────────────────────────
// Embellishment catalogue.
// Every item is a real product from a live online seller (embroiderymaterial.com), with its
// own photo, price and product page. The list lives in data/catalogueItems.js and was built
// from the seller's public product feed. `kind` and `color` drive how the trim is drawn on
// the canvas and described to the AI; `placements` is where it can sit on a kameez.
// ─────────────────────────────────────────────────────────────
import { REAL_ITEMS } from "@/data/catalogueItems";

export const VENDORS = {
  embroiderymaterial: { name: "Embroidery Material", url: "https://embroiderymaterial.com" },
};

export const TRIM_KINDS = [
  { id: "lace", label: "Laces" },
  { id: "border", label: "Borders" },
  { id: "tassel", label: "Tassels & fringe" },
  { id: "button", label: "Buttons" },
  { id: "pearl", label: "Pearls" },
  { id: "sequin", label: "Sequins" },
  { id: "embroidery", label: "Appliqué" },
];

export const TRIM_COLORS = [
  { id: "gold", label: "Gold", hex: "#c9a24b" },
  { id: "silver", label: "Silver", hex: "#b9bec8" },
  { id: "ivory", label: "Ivory", hex: "#f4ecdd" },
  { id: "rose", label: "Rose", hex: "#e5446d" },
  { id: "emerald", label: "Emerald", hex: "#1f8a70" },
  { id: "copper", label: "Copper", hex: "#b8703f" },
  { id: "black", label: "Black", hex: "#1c1822" },
];

export const PLACEMENT_LABELS = {
  neckline: "Neckline",
  sleeves: "Sleeve cuffs",
  hem: "Hem",
  front: "Front centre",
  shoulders: "Shoulders",
};

export const CATALOGUE = REAL_ITEMS.map((i) => ({
  ...i,
  url: `${VENDORS.embroiderymaterial.url}/products/${i.handle}`,
  note: `₹${i.price} · ${i.unit}`,
}));

// Designs saved before the catalogue went live reference these ids. They are kept so old
// designs still draw correctly, but they are not offered for new designs.
const LEGACY = {
  "lace-scallop": ["lace", "ivory", "Scalloped cotton lace"],
  "lace-gold": ["lace", "gold", "Gold net lace"],
  "lace-black": ["lace", "black", "Black chantilly lace"],
  "tassel-silk": ["tassel", "rose", "Silk thread tassels"],
  "tassel-gold": ["tassel", "gold", "Golden zari tassels"],
  "tassel-pearl": ["tassel", "ivory", "Ivory latkan tassels"],
  "button-pearl": ["button", "ivory", "Pearl buttons"],
  "button-gold": ["button", "gold", "Antique gold buttons"],
  "button-black": ["button", "black", "Matte black buttons"],
  "pearl-line": ["pearl", "ivory", "Pearl beading line"],
  "pearl-silver": ["pearl", "silver", "Silver bead line"],
  "sequin-gold": ["sequin", "gold", "Gold sequin band"],
  "sequin-rose": ["sequin", "rose", "Rose sitara scatter"],
  "emb-thread": ["embroidery", "gold", "Thread-work vine"],
  "emb-floral": ["embroidery", "ivory", "Floral chikankari motif"],
  "emb-emerald": ["embroidery", "emerald", "Emerald silk thread"],
  "border-zari": ["border", "gold", "Zari gota border"],
  "border-velvet": ["border", "black", "Velvet patti"],
  "border-copper": ["border", "copper", "Copper kinari"],
};
const ALL_PLACES = ["neckline", "sleeves", "hem", "front", "shoulders"];

export const getItem = (id) => {
  const hit = CATALOGUE.find((c) => c.id === id);
  if (hit) return hit;
  const l = LEGACY[id];
  return l
    ? { id, kind: l[0], color: l[1], name: l[2], vendor: "embroiderymaterial", placements: ALL_PLACES, note: "", legacy: true }
    : null;
};

export const sourceUrl = (item) => item.url || `${VENDORS.embroiderymaterial.url}/search?q=${encodeURIComponent(item.name)}`;
// The seller's CDN resizes on request.
export const itemImage = (item, w = 480) => (item.image ? `${item.image}${item.image.includes("?") ? "&" : "?"}width=${w}` : null);
export const colorHex = (id) => (TRIM_COLORS.find((c) => c.id === id) || TRIM_COLORS[0]).hex;
export const kindLabel = (id) => (TRIM_KINDS.find((k) => k.id === id) || {}).label || id;
