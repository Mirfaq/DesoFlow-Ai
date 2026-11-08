"use client";

import { useId, useMemo } from "react";
import { garmentSvg } from "@/lib/garment";

// Renders a design as inline SVG. With `onPart` it becomes clickable:
// clicking a region reports "neckline" | "sleeves" | "body" | "hem" | "front".
export default function GarmentView({
  design,
  fabric,
  selected,
  hits = false,
  mannequin = false,
  detail = false,
  view,
  onPart,
  label,
  className = "",
  style,
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const html = useMemo(
    () => garmentSvg({ design, fabric, uid, selected, hits, mannequin, detail, view, label }),
    [design, fabric, uid, selected, hits, mannequin, detail, view, label]
  );

  const click = (e) => {
    if (!onPart) return;
    e.stopPropagation();
    const el = e.target.closest && e.target.closest("[data-part]");
    onPart(el ? el.getAttribute("data-part") : null);
  };

  return <div className={`gv ${className}`} style={style} onClick={click} dangerouslySetInnerHTML={{ __html: html }} />;
}
