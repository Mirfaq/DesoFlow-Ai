"use client";

import { useEffect, useState } from "react";
import Reveal from "@/components/ui/Reveal";
import { photo } from "@/data/media";
import { occasions } from "@/content/site";

// Four occasions, one image each, crossfading. Advances on its own until the visitor chooses.
export default function Occasions() {
  const [i, setI] = useState(1);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (touched || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((v) => (v + 1) % occasions.length), 4200);
    return () => clearInterval(t);
  }, [touched]);

  const cur = occasions[i];
  return (
    <section className="sec" id="occasions">
      <div className="wrap">
        <Reveal as="header" className="sec-h">
          <p className="kicker">For every occasion</p>
          <h2>One fabric, a different outfit for each moment.</h2>
        </Reveal>
        <Reveal className="occ">
          <div className="occ-stage">
            {occasions.map((o, k) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={o.id} src={photo[o.photo](1100)} alt="" className={k === i ? "on" : ""} loading="lazy" />
            ))}
            <div className="occ-cap" key={cur.id}>
              <b>{cur.label}</b>
              <p>{cur.line}</p>
            </div>
          </div>
          <div className="occ-tabs" role="tablist" aria-label="Occasion">
            {occasions.map((o, k) => (
              <button
                key={o.id}
                role="tab"
                aria-selected={k === i}
                className={k === i ? "on" : ""}
                onClick={() => {
                  setTouched(true);
                  setI(k);
                }}
              >
                <span>{String(k + 1).padStart(2, "0")}</span>
                {o.label}
              </button>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
