"use client";

import { useEffect, useRef } from "react";
import Reveal from "@/components/ui/Reveal";
import { ringItems } from "@/content/site";

// A slim horizontal bar where names travel around an invisible ellipse:
// the ones in front are large and sharp, the ones passing behind shrink,
// fade and blur, so it reads as circular motion.
export default function PartnersRing() {
  const stage = useRef(null);
  const items = useRef([]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = el.clientWidth;
    let angle = 0;
    let last = performance.now();
    let raf = 0;
    let paused = false;
    let visible = true;

    const render = () => {
      const rx = Math.max(width * 0.5, 360);
      const ry = 7;
      const n = items.current.length;
      items.current.forEach((node, i) => {
        if (!node) return;
        const th = (i / n) * Math.PI * 2 + angle;
        const z = (Math.cos(th) + 1) / 2;
        const x = Math.sin(th) * rx;
        const y = -Math.cos(th) * ry;
        const s = 0.55 + 0.45 * z;
        node.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(3)})`;
        node.style.opacity = (0.1 + 0.9 * z * z).toFixed(3);
        node.style.filter = `blur(${((1 - z) * 2).toFixed(2)}px)`;
        node.style.zIndex = Math.round(z * 100);
      });
    };

    const tick = (now) => {
      const dt = now - last;
      last = now;
      if (!paused && visible && !reduce) {
        angle += dt * 0.00035;
        render();
      }
      raf = requestAnimationFrame(tick);
    };

    const ro = new ResizeObserver(() => {
      width = el.clientWidth;
      render();
    });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    const pause = () => (paused = true);
    const play = () => (paused = false);
    el.addEventListener("mouseenter", pause);
    el.addEventListener("mouseleave", play);

    render();
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      el.removeEventListener("mouseenter", pause);
      el.removeEventListener("mouseleave", play);
    };
  }, []);

  return (
    <section id="partners" className="partners">
      <div className="wrap">
        <Reveal>
          <div className="ring">
            <span className="ring-label">Designed for</span>
            <div className="ring-stage" ref={stage}>
              {ringItems.map((name, i) => (
                <span className="ring-item" key={name} ref={(node) => (items.current[i] = node)}>
                  {name}
                </span>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
