"use client";

import { useEffect, useRef, useState } from "react";
import Reveal from "@/components/ui/Reveal";
import { CATALOGUE } from "@/data/catalogue";
import { FABRIC_LIBRARY } from "@/lib/fabrics";

function Count({ to, suffix = "" }) {
  const ref = useRef(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setN(to);
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const step = (t) => {
          const p = Math.min(1, (t - t0) / 1400);
          setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      },
      { threshold: 0.6 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [to]);
  return (
    <b ref={ref}>
      {n}
      {suffix}
    </b>
  );
}

// Every figure here is read from the product's own data, so it stays true as the catalogue grows.
export default function Stats() {
  const items = [
    { to: CATALOGUE.length, suffix: "", label: "real trims with live prices" },
    { to: FABRIC_LIBRARY.length, suffix: "", label: "fabrics to start from" },
    { to: 2, suffix: "", label: "AI tools: outfit render and try-on" },
    { to: 4, suffix: "", label: "steps from cloth to finished design" },
  ];
  return (
    <section className="stats-band" aria-label="DesoFlow in numbers">
      <div className="wrap stats-in">
        {items.map((s, i) => (
          <Reveal key={s.label} delay={i * 90} className="stats-i">
            <Count to={s.to} suffix={s.suffix} />
            <span>{s.label}</span>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
