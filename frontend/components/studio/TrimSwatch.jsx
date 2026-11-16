"use client";

import { useId, useMemo } from "react";
import { trimSwatchSvg } from "@/lib/garment";

// Preview of an embellishment on a small piece of cloth.
export default function TrimSwatch({ item, color, className = "" }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const html = useMemo(() => trimSwatchSvg({ item, color, uid }), [item, color, uid]);
  return <div className={`tsw ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
