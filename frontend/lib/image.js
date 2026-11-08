// Browser-only helpers for photos and exports.

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// Reads a File, shrinks it (so it fits in localStorage) and finds its average colour.
export async function readImage(file, max = 720, quality = 0.82) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * k));
    const h = Math.max(1, Math.round(img.height * k));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    c.getContext("2d").drawImage(img, 0, 0, w, h);
    const src = c.toDataURL("image/jpeg", quality);

    const s = document.createElement("canvas");
    s.width = s.height = 12;
    const sx = s.getContext("2d");
    sx.drawImage(img, 0, 0, 12, 12);
    const data = sx.getImageData(0, 0, 12, 12).data;
    let r = 0,
      g = 0,
      b = 0,
      n = 0;
    for (let i = 0; i < data.length; i += 4) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      n++;
    }
    const hex = "#" + [r / n, g / n, b / n].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
    return { src, avg: hex, width: w, height: h };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Turns a remote image URL into a data URL so it can be drawn into an exported PNG.
export async function toDataUrl(src) {
  if (!src || src.startsWith("data:")) return src;
  const res = await fetch(src, { mode: "cors" });
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

export function downloadBlob(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function svgToPngBlob(svg, width = 800, height = 1240, bg = "#ffffff") {
  const sized = svg.replace("<svg ", `<svg width="${width}" height="${height}" `);
  const img = await loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(sized));
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d");
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, 0, 0, width, height);
  return new Promise((res) => c.toBlob(res, "image/png"));
}

export const slug = (s) =>
  String(s || "design")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "design";
