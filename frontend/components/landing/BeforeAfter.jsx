"use client";

import { useEffect, useRef, useState } from "react";
import Reveal from "@/components/ui/Reveal";
import { photo } from "@/data/media";

// Unstitched cloth on one side, the finished outfit on the other. Sweeps by itself, then follows the visitor.
export default function BeforeAfter() {
  const [pos, setPos] = useState(50);
  const [touched, setTouched] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (touched || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf;
    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.4 });
    if (box.current) io.observe(box.current);
    const t0 = performance.now();
    const loop = (t) => {
      if (visible) setPos(50 + Math.sin((t - t0) / 1700) * 34);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [touched]);

  const move = (clientX) => {
    const r = box.current.getBoundingClientRect();
    setTouched(true);
    setPos(Math.max(4, Math.min(96, ((clientX - r.left) / r.width) * 100)));
  };

  return (
    <section className="sec" id="ai">
      <div className="wrap ba-in">
        <Reveal className="ba-copy">
          <p className="kicker">AI stitching</p>
          <h2>Unstitched cloth in. Finished outfit out.</h2>
          <p>
            Photograph the fabric you already own. DesoFlow&apos;s AI keeps its colour and print and shows it made up as a tailored outfit,
            so you decide before a single cut.
          </p>
          <ul className="ba-points">
            <li>Your fabric, not a stock texture</li>
            <li>Edit the design, then render all your changes once</li>
            <li>Try the result on your own photo</li>
          </ul>
        </Reveal>
        <Reveal delay={120}>
          <div
            className="ba"
            ref={box}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              move(e.clientX);
            }}
            onPointerMove={(e) => e.buttons && move(e.clientX)}
            role="img"
            aria-label="Before and after: unstitched fabric and the finished outfit"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.modelPlum(1000)} alt="" draggable={false} />
            <div className="ba-before" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.swatchTable(1000)} alt="" draggable={false} />
            </div>
            <span className="ba-tag ba-t1">Unstitched fabric</span>
            <span className="ba-tag ba-t2">Finished outfit</span>
            <span className="ba-line" style={{ left: `${pos}%` }}>
              <i />
            </span>
          </div>
          <p className="ba-note">Illustrative photography. Your own renders come from your fabric.</p>
        </Reveal>
      </div>
    </section>
  );
}
