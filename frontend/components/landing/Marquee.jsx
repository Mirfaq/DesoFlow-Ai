import { FABRIC_LIBRARY, libraryThumb } from "@/lib/fabrics";

// Slow, continuous strip of the fabric library. Pure CSS, paused for reduced-motion users.
export default function Marquee() {
  const items = [...FABRIC_LIBRARY, ...FABRIC_LIBRARY];
  return (
    <section className="mq" aria-label="Fabrics you can start from">
      <div className="mq-track">
        {items.map((f, i) => (
          <figure key={`${f.id}-${i}`} aria-hidden={i >= FABRIC_LIBRARY.length ? true : undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={libraryThumb(f)} alt="" loading="lazy" />
            <figcaption>{f.name}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
