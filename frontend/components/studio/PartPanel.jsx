"use client";

import AiPanel from "@/components/studio/AiPanel";
import Icon from "@/components/ui/Icon";
import { NECKLINES, SLEEVES, LENGTHS, HEMS, SILHOUETTES, labelOf } from "@/lib/garment";
import { getItem, PLACEMENT_LABELS } from "@/data/catalogue";

export const PARTS = [
  { id: "neckline", label: "Neckline", icon: "cursor" },
  { id: "sleeves", label: "Sleeves", icon: "layers" },
  { id: "body", label: "Length and fit", icon: "fabric" },
  { id: "hem", label: "Hem", icon: "flag" },
  { id: "front", label: "Front placket", icon: "tag" },
];
export const PART_PLACEMENT = { neckline: "neckline", sleeves: "sleeves", hem: "hem", front: "front" };

function Options({ options, value, onPick }) {
  return (
    <div className="opts-grid">
      {options.map((o) => (
        <button key={o.id} className={`optc ${value === o.id ? "on" : ""}`} onClick={() => onPick(o.id)} aria-pressed={value === o.id}>
          <b>{o.label}</b>
        </button>
      ))}
    </div>
  );
}

// Right-hand "Style" tab: options for whichever part is selected.
export default function PartPanel({ selected, setSelected, design, fabric, commit, onAddTrim, aiProps }) {
  if (!selected) {
    return (
      <div className="pp">
        <div className="pp-empty">
          <span className="pp-empty-ic">
            <Icon name="cursor" size={22} />
          </span>
          <h3>Select a part to edit</h3>
          <p>Choose the neckline, sleeves, length, hem or front below.</p>
        </div>
        <div className="pp-list">
          {PARTS.map((p) => (
            <button key={p.id} onClick={() => setSelected(p.id)}>
              <Icon name={p.icon} size={18} /> {p.label} <Icon name="right" size={16} className="pp-go" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  const part = PARTS.find((p) => p.id === selected);
  const placement = PART_PLACEMENT[selected];
  const trim = placement ? design.trims.find((t) => t.placement === placement) : null;
  const item = trim ? getItem(trim.itemId) : null;

  return (
    <div className="pp" key={selected}>
      <div className="pp-head">
        <h3>{part.label}</h3>
        <button className="icon-btn" onClick={() => setSelected(null)} aria-label="Deselect" title="Deselect">
          <Icon name="close" size={17} />
        </button>
      </div>

      {selected === "neckline" ? (
        <Options
          options={NECKLINES}
          value={design.neckline}
          onPick={(v) => commit({ ...design, neckline: v }, `Neckline: ${labelOf(NECKLINES, v)}`)}
        />
      ) : null}

      {selected === "sleeves" ? (
        <Options
          options={SLEEVES}
          value={design.sleeve}
          onPick={(v) => commit({ ...design, sleeve: v }, `Sleeves: ${labelOf(SLEEVES, v)}`)}
        />
      ) : null}

      {selected === "body" ? (
        <>
          <p className="lbl">Length</p>
          <Options
            options={LENGTHS}
            value={design.length}
            onPick={(v) => commit({ ...design, length: v }, `Length: ${labelOf(LENGTHS, v)}`)}
          />
          <p className="lbl">Silhouette</p>
          <Options
            options={SILHOUETTES}
            value={design.silhouette}
            onPick={(v) => commit({ ...design, silhouette: v }, `Silhouette: ${labelOf(SILHOUETTES, v)}`)}
          />
        </>
      ) : null}

      {selected === "hem" ? (
        <Options options={HEMS} value={design.hem} onPick={(v) => commit({ ...design, hem: v }, `Hem: ${labelOf(HEMS, v)}`)} />
      ) : null}

      {selected === "front" ? (
        <label className="switch">
          <input
            type="checkbox"
            checked={design.placket || design.trims.some((t) => t.placement === "front")}
            disabled={design.trims.some((t) => t.placement === "front")}
            onChange={(e) =>
              commit({ ...design, placket: e.target.checked }, e.target.checked ? "Added front placket" : "Removed front placket")
            }
          />
          <span className="switch-ui" aria-hidden="true" />
          <span>
            <b>Front placket</b>
            <small>A centre-front opening line. Buttons or laces turn it on automatically.</small>
          </span>
        </label>
      ) : null}

      {placement ? (
        <div className="pp-trim">
          <p className="lbl">Embellishment on this part</p>
          {item ? (
            <div className="pp-chip">
              <span className="pp-dot" />
              <span>
                <b>{item.name}</b>
                <small>{PLACEMENT_LABELS[placement]}</small>
              </span>
              <button
                className="icon-btn"
                onClick={() =>
                  commit({ ...design, trims: design.trims.filter((t) => t.id !== trim.id) }, `Removed ${item.name.toLowerCase()}`)
                }
                aria-label="Remove"
              >
                <Icon name="trash" size={16} />
              </button>
            </div>
          ) : (
            <p className="muted">None yet.</p>
          )}
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => onAddTrim(placement)}
            disabled={selected === "sleeves" && design.sleeve === "sleeveless"}
          >
            <Icon name="plus" size={16} stroke={2.4} /> {item ? "Change" : "Add"} embellishment
          </button>
          {selected === "sleeves" && design.sleeve === "sleeveless" ? (
            <small className="fld-hint">Choose sleeves first to add cuff trims.</small>
          ) : null}
        </div>
      ) : null}

      <div className="pp-ai">
        <p className="lbl">Or describe the change</p>
        <AiPanel compact {...aiProps} />
      </div>
    </div>
  );
}
