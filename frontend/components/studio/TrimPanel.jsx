"use client";

import { useState } from "react";
import Link from "next/link";
import TrimSwatch from "@/components/studio/TrimSwatch";
import Icon from "@/components/ui/Icon";
import { CATALOGUE, TRIM_KINDS, TRIM_COLORS, PLACEMENT_LABELS, getItem, kindLabel, itemImage } from "@/data/catalogue";
import { placementAvailable } from "@/lib/garment";

// Browse the catalogue and put embellishments on the design.
export default function TrimPanel({ design, placement, setPlacement, onAdd, onRemove, onRecolor }) {
  const [kind, setKind] = useState("all");
  const current = design.trims.find((t) => t.placement === placement);
  const currentItem = current ? getItem(current.itemId) : null;
  const list = CATALOGUE.filter((c) => c.placements.includes(placement) && (kind === "all" || c.kind === kind));

  return (
    <div className="tp">
      <p className="lbl">Where</p>
      <div className="chips chips-sm" role="tablist" aria-label="Placement">
        {Object.entries(PLACEMENT_LABELS).map(([id, label]) => {
          const ok = placementAvailable(design, id);
          const has = design.trims.some((t) => t.placement === id);
          return (
            <button
              key={id}
              role="tab"
              aria-selected={placement === id}
              disabled={!ok}
              className={`${placement === id ? "on" : ""} ${has ? "has" : ""}`}
              onClick={() => setPlacement(id)}
              title={ok ? "" : "This design has no sleeves"}
            >
              {label}
              {has ? <i aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>

      {current && currentItem ? (
        <div className="tp-cur">
          <TrimSwatch item={currentItem} color={current.color} className="tsw-sm" />
          <div className="tp-cur-in">
            <b>{currentItem.name}</b>
            <small>
              {PLACEMENT_LABELS[placement]}, {kindLabel(currentItem.kind)}
            </small>
            <div className="dotsrow dotsrow-sm">
              {TRIM_COLORS.map((c) => (
                <button
                  key={c.id}
                  className={current.color === c.id ? "on" : ""}
                  style={{ background: c.hex }}
                  onClick={() => onRecolor(current.id, c.id)}
                  aria-label={c.label}
                  aria-pressed={current.color === c.id}
                  title={c.label}
                />
              ))}
            </div>
          </div>
          <button className="icon-btn" onClick={() => onRemove(current.id)} aria-label="Remove embellishment" title="Remove">
            <Icon name="trash" size={17} />
          </button>
        </div>
      ) : (
        <p className="muted tp-empty">Nothing on the {PLACEMENT_LABELS[placement].toLowerCase()} yet. Pick one below.</p>
      )}

      <p className="lbl">Catalogue</p>
      <div className="chips chips-sm" role="tablist" aria-label="Type">
        {[{ id: "all", label: "All" }, ...TRIM_KINDS].map((k) => (
          <button key={k.id} role="tab" aria-selected={kind === k.id} className={kind === k.id ? "on" : ""} onClick={() => setKind(k.id)}>
            {k.label}
          </button>
        ))}
      </div>

      <div className="tp-grid">
        {list.map((it) => {
          const on = current && current.itemId === it.id;
          return (
            <button key={it.id} className={`tp-item ${on ? "on" : ""}`} onClick={() => onAdd(it, placement)} aria-pressed={!!on}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="tp-img" src={itemImage(it, 240)} alt="" loading="lazy" />
              <b>{it.name}</b>
              <small>
                {kindLabel(it.kind)}, ₹{it.price}
              </small>
              {on ? (
                <span className="tp-on">
                  <Icon name="check" size={13} stroke={3} />
                </span>
              ) : null}
            </button>
          );
        })}
        {!list.length ? <p className="muted">No items for this combination.</p> : null}
      </div>
      <Link href="/catalogue" className="link-arrow2 tp-more">
        Open the full catalogue <Icon name="arrow" size={16} />
      </Link>
    </div>
  );
}
