"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import GarmentView from "@/components/garment/GarmentView";
import Icon from "@/components/ui/Icon";
import { FABRIC_LIBRARY, libraryFabric, libraryThumb } from "@/lib/fabrics";
import { DEFAULT_DESIGN, NECKLINES, SLEEVES } from "@/lib/garment";

const TRIMS = [
  { id: "t1", itemId: "pearl-line", placement: "neckline", color: "ivory" },
  { id: "t2", itemId: "border-zari", placement: "hem", color: "gold" },
];

// A live, working miniature of the studio. It uses the same renderer as the product.
export default function Showcase() {
  const [fab, setFab] = useState(4);
  const [neck, setNeck] = useState("round");
  const [sleeve, setSleeve] = useState("full");
  const [touched, setTouched] = useState(false);
  const root = useRef(null);

  // Gentle auto-demo while the section is on screen, until the visitor takes over.
  useEffect(() => {
    if (touched || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.4 });
    if (root.current) io.observe(root.current);
    const necks = NECKLINES.map((n) => n.id);
    const sleeves = SLEEVES.map((s) => s.id);
    let tick = 0;
    const timer = setInterval(() => {
      if (!visible || document.hidden) return;
      tick++;
      setFab((f) => (f + 1) % FABRIC_LIBRARY.length);
      if (tick % 2 === 0) setNeck(necks[(tick / 2) % necks.length]);
      if (tick % 3 === 0) setSleeve(sleeves[(tick / 3) % sleeves.length]);
    }, 2600);
    return () => {
      clearInterval(timer);
      io.disconnect();
    };
  }, [touched]);

  const take = (fn) => (v) => {
    setTouched(true);
    fn(v);
  };
  const fabric = useMemo(() => libraryFabric(FABRIC_LIBRARY[fab]), [fab]);
  const design = useMemo(() => ({ ...DEFAULT_DESIGN, neckline: neck, sleeve, trims: TRIMS }), [neck, sleeve]);

  return (
    <section className="sec sec-tint" id="studio">
      <div className="wrap">
        <header className="sec-h sec-h-c">
          <p className="kicker">The studio</p>
          <h2>A design tool, not a mood board.</h2>
          <p className="sec-sub">This is the real canvas. It plays on its own; click anything to take over.</p>
        </header>

        <div className="appwin" ref={root}>
          <div className="appwin-bar">
            <span className="dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="appwin-title">Untitled design</span>
            <span className="appwin-chip">Canvas</span>
          </div>
          <div className="appwin-body">
            <aside className="appwin-side">
              <p className="lbl">Fabric</p>
              <div className="fab-grid">
                {FABRIC_LIBRARY.map((f, i) => (
                  <button
                    key={f.id}
                    className={fab === i ? "on" : ""}
                    onClick={() => take(setFab)(i)}
                    aria-label={f.name}
                    aria-pressed={fab === i}
                    title={f.name}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={libraryThumb(f)} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
              <p className="lbl">Neckline</p>
              <div className="chips chips-sm">
                {NECKLINES.map((n) => (
                  <button key={n.id} className={neck === n.id ? "on" : ""} onClick={() => take(setNeck)(n.id)}>
                    {n.label}
                  </button>
                ))}
              </div>
              <p className="lbl">Sleeves</p>
              <div className="chips chips-sm">
                {SLEEVES.map((n) => (
                  <button key={n.id} className={sleeve === n.id ? "on" : ""} onClick={() => take(setSleeve)(n.id)}>
                    {n.label}
                  </button>
                ))}
              </div>
            </aside>
            <div className="appwin-stage">
              <div className="appwin-art">
                <GarmentView design={design} fabric={fabric} mannequin view="0 0 400 620" />
              </div>
            </div>
            <aside className="appwin-spec">
              <p className="lbl">Specification</p>
              <dl>
                <div>
                  <dt>Fabric</dt>
                  <dd>{FABRIC_LIBRARY[fab].name}</dd>
                </div>
                <div>
                  <dt>Neckline</dt>
                  <dd>{NECKLINES.find((n) => n.id === neck).label}</dd>
                </div>
                <div>
                  <dt>Sleeves</dt>
                  <dd>{SLEEVES.find((n) => n.id === sleeve).label}</dd>
                </div>
                <div>
                  <dt>Neckline trim</dt>
                  <dd>Pearl beading line</dd>
                </div>
                <div>
                  <dt>Hem trim</dt>
                  <dd>Zari gota border</dd>
                </div>
              </dl>
              <p className="appwin-note">
                <Icon name="info" size={15} /> Visual preview only. It does not include measurements.
              </p>
            </aside>
          </div>
        </div>
      </div>
    </section>
  );
}
