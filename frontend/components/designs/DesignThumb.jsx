"use client";

import { useSignedUrl } from "@/hooks/useConceptImage";

// The picture that stands for a design everywhere in the app (cards, lists, pickers).
// It is always a real image: the AI render when there is one, otherwise the fabric photo.
// A design with neither shows a flat fabric colour, never a drawn garment.
export default function DesignThumb({ project, className = "", eager = false }) {
  const c0 = project.concepts && project.concepts[0];
  const render = useSignedUrl(c0 && c0.imagePath, c0 && c0.image);
  const fabric = project.fabric || {};
  const src = render || fabric.src || null;
  const tint = fabric.avg || fabric.color || null;
  const style = { background: tint ? `color-mix(in srgb, ${tint} 22%, var(--bg-sub))` : "var(--bg-inset)" };

  return (
    <span className={`dth ${render ? "dth-render" : "dth-fabric"} ${className}`} style={style}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async" />
      ) : null}
    </span>
  );
}
