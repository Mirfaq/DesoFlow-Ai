"use client";

import { useEffect, useMemo, useState } from "react";
import { LogoMark } from "@/components/brand/Logo";
import TrimSwatch from "@/components/studio/TrimSwatch";
import Icon from "@/components/ui/Icon";
import { FABRIC_LIBRARY, libraryThumb } from "@/lib/fabrics";
import { CATALOGUE } from "@/data/catalogue";

/* small illustrations of each step */
function Welcome() {
  return (
    <div className="ob-art ob-welcome">
      <LogoMark size={96} animated />
      <p>Five steps from fabric to finished design.</p>
    </div>
  );
}

function Upload() {
  return (
    <div className="ob-art">
      <div className="ob-drop">
        <Icon name="upload" size={26} />
        <b>Drop your fabric photo</b>
        <small>or choose from the fabric library</small>
      </div>
      <div className="ob-fabs">
        {[0, 4, 6, 8].map((i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={libraryThumb(FABRIC_LIBRARY[i])} alt="" />
        ))}
      </div>
    </div>
  );
}

function Describe() {
  return (
    <div className="ob-art">
      <div className="ob-prompt">
        <small>Inspiration</small>
        <p>Deep V neckline with pearls, three-quarter sleeves, gold border on the hem</p>
        <div className="ob-tags">
          <span>Festive</span>
          <span>Reference photo added</span>
        </div>
      </div>
    </div>
  );
}

function Concepts() {
  const cards = [
    ["Concept A", "V-neck", "Three-quarter sleeves"],
    ["Concept B", "Boat neck", "A-line"],
    ["Concept C", "Round neck", "Short sleeves"],
  ];
  return (
    <div className="ob-art ob-row">
      {cards.map(([t, a, b], i) => (
        <div key={t} className={`ob-card ${i === 0 ? "on" : ""}`}>
          <small>{t}</small>
          <b>{a}</b>
          <span>{b}</span>
        </div>
      ))}
    </div>
  );
}

function Canvas() {
  return (
    <div className="ob-art ob-canvas">
      <div className="ob-rail">
        {["Neckline", "Sleeves", "Length and fit", "Hem"].map((l, i) => (
          <span key={l} className={i === 0 ? "on" : ""}>
            {l}
          </span>
        ))}
      </div>
      <div className="ob-board">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={libraryThumb(FABRIC_LIBRARY[4])} alt="" />
      </div>
      <div className="ob-rail ob-rail-r">
        <small>Style</small>
        {["Round", "V-neck", "Boat", "Square"].map((l, i) => (
          <span key={l} className={i === 1 ? "on" : ""}>
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}

function Trims() {
  const items = ["pearl", "border", "tassel", "lace"].map((k) => CATALOGUE.find((c) => c.kind === k));
  return (
    <div className="ob-art ob-grid">
      {items.map((it) => (
        <div key={it.id} className="ob-trim">
          <TrimSwatch item={it} className="tsw-sm" />
          <b>{it.name}</b>
        </div>
      ))}
    </div>
  );
}

function Finish() {
  return (
    <div className="ob-art ob-finish">
      <div className="ob-board ob-board-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={libraryThumb(FABRIC_LIBRARY[4])} alt="" />
      </div>
      <ul>
        <li>
          <Icon name="camera" size={18} /> Try it on your own photo
        </li>
        <li>
          <Icon name="download" size={18} /> Download the design image
        </li>
        <li>
          <Icon name="copy" size={18} /> Copy a brief for your tailor
        </li>
        <li>
          <Icon name="folder" size={18} /> Save to a collection
        </li>
      </ul>
    </div>
  );
}

const STEPS = [
  {
    art: Welcome,
    kicker: "Welcome",
    title: "Welcome to DesoFlow",
    text: "DesoFlow is a design studio for unstitched fabric. This short guide shows how a design goes from a photo of your cloth to something you can hand to your tailor.",
  },
  {
    art: Upload,
    kicker: "Step 1",
    title: "Start with your fabric",
    text: "Click New design, then upload a flat photo of your unstitched fabric in daylight. No fabric to hand? Pick one from the fabric library. Every design is rendered with this cloth.",
  },
  {
    art: Describe,
    kicker: "Step 2",
    title: "Describe what you want",
    text: "Write the outfit in your own words, choose an occasion and optionally add a reference photo. A sentence is enough: neckline, sleeves, embellishments.",
  },
  {
    art: Concepts,
    kicker: "Step 3",
    title: "Compare concepts",
    text: "DesoFlow drafts four concepts from your brief. Pick the direction you like best, or regenerate for new ideas. Nothing is final yet.",
  },
  {
    art: Canvas,
    kicker: "Step 4",
    title: "Refine it on the canvas",
    text: "Click a part of the garment, the neckline, sleeves, body or hem, and change it from the panel on the right. Undo, zoom and compare against earlier versions at any time.",
  },
  {
    art: Trims,
    kicker: "Step 5",
    title: "Add embellishments",
    text: "Browse laces, tassels, pearls and borders from the catalogue and place them where you want. Each item is a real product with a price and a link to buy it.",
  },
  {
    art: Finish,
    kicker: "Finish",
    title: "Preview, save and share",
    text: "Review the final design, try it over your own photo, save it to a collection and copy a design brief for your tailor. You can reopen this guide any time from Help in the sidebar.",
  },
];

export default function OnboardingGuide({ open, onClose }) {
  const [i, setI] = useState(0);
  const last = i === STEPS.length - 1;
  const Step = STEPS[i];
  const Art = useMemo(() => Step.art, [Step]);

  useEffect(() => {
    if (open) setI(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose(false);
      if (e.key === "ArrowRight") setI((v) => Math.min(STEPS.length - 1, v + 1));
      if (e.key === "ArrowLeft") setI((v) => Math.max(0, v - 1));
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-label="Getting started guide">
      <div className="ob">
        <div className="ob-left" key={i}>
          <Art />
        </div>
        <div className="ob-right">
          <button className="icon-btn ob-x" onClick={() => onClose(false)} aria-label="Close guide">
            <Icon name="close" />
          </button>
          <div className="ob-copy" key={`c${i}`}>
            <p className="kicker">{Step.kicker}</p>
            <h2>{Step.title}</h2>
            <p>{Step.text}</p>
          </div>
          <div className="ob-foot">
            <div className="ob-dots" role="tablist" aria-label="Guide progress">
              {STEPS.map((s, n) => (
                <button
                  key={s.title}
                  role="tab"
                  aria-selected={n === i}
                  aria-label={`Step ${n + 1}`}
                  className={n === i ? "on" : n < i ? "done" : ""}
                  onClick={() => setI(n)}
                />
              ))}
            </div>
            <div className="ob-btns">
              {i === 0 ? (
                <button className="btn btn-quiet btn-sm" onClick={() => onClose(true)}>
                  Skip
                </button>
              ) : (
                <button className="btn btn-ghost btn-sm" onClick={() => setI(i - 1)}>
                  Back
                </button>
              )}
              {last ? (
                <button className="btn btn-dark btn-sm" onClick={() => onClose(true)}>
                  Start designing
                </button>
              ) : (
                <button className="btn btn-dark btn-sm" onClick={() => setI(i + 1)}>
                  Next
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
