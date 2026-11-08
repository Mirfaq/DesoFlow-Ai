// Fabric helpers.
// A design's fabric is always a photo: { kind: "image", src, avg, name }.
// Photos either come from the user's upload or from the fabric library below.
import { unsplash } from "@/data/media";

// Library of real fabric photographs, so a design can be started without uploading anything.
export const FABRIC_LIBRARY = [
  { id: "linen-sand", name: "Linen, sand", avg: "#d2bb86", photo: "1764437835706-ba9d63250bd2" },
  { id: "linen-blush", name: "Linen, blush", avg: "#e3b39d", photo: "1764437835714-322ab28f0770" },
  { id: "linen-sage", name: "Linen, sage", avg: "#b9cf8b", photo: "1764437835866-73c7d0961c46" },
  { id: "linen-sky", name: "Linen, sky", avg: "#a9c7e8", photo: "1764437835979-03002314f2b7" },
  { id: "satin-rose", name: "Satin, rose", avg: "#e8a9bd", photo: "1617055407123-3d7130c1f940" },
  { id: "satin-crimson", name: "Satin, crimson", avg: "#8a1424", photo: "1518893063132-36e46dbe2428" },
  { id: "silk-ivory", name: "Silk, ivory", avg: "#e9e6df", photo: "1606259458027-54d2a728b6ab" },
  { id: "satin-cream", name: "Satin, cream", avg: "#ddd5c6", photo: "1606259457945-67dc66271ee6" },
  { id: "lace-blush", name: "Lace, blush", avg: "#ecd2d4", photo: "1769420290265-6359445daaa4" },
];

export const libraryFabric = (f) => ({
  kind: "image",
  name: f.name,
  avg: f.avg,
  url: unsplash(f.photo, 600),
  src: unsplash(f.photo, 600),
});

export const libraryThumb = (f) => unsplash(f.photo, 240);

// What gets saved to the database: no base64, only a remote URL when the photo is hosted.
export function slimFabric(f) {
  if (!f) return { kind: "flat", color: "#e6ddd2", avg: "#e6ddd2" };
  if (f.kind !== "image") return f;
  const out = { kind: "image", avg: f.avg };
  if (f.name) out.name = f.name;
  if (f.url) out.url = f.url;
  return out;
}

export function fabricName(f) {
  if (!f) return "Fabric";
  return f.name || "Your fabric";
}

const FALLBACK = "#e6ddd2";

// returns an SVG <pattern id="..."> string
export function fabricPattern(fabric, id) {
  if (fabric && fabric.kind === "image" && fabric.src) {
    return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="420" height="640"><image href="${fabric.src}" x="0" y="0" width="420" height="640" preserveAspectRatio="xMidYMid slice"/></pattern>`;
  }
  const color = (fabric && (fabric.color || fabric.avg)) || FALLBACK;
  return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="10" height="10"><rect width="10" height="10" fill="${color}"/></pattern>`;
}
