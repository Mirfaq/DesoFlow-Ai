"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/ui/Icon";
import { EDIT_SUGGESTIONS, editDesign, delay } from "@/lib/ai/concepts";

const PART_LABEL = { neckline: "Neckline", sleeves: "Sleeves", body: "Body", hem: "Hem", front: "Front" };

// Natural-language editing. `compact` is the small version shown inside the Style tab.
export default function AiPanel({ design, selected, onApply, log = [], onLog, compact = false }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef(null);

  useEffect(() => {
    if (end.current) end.current.scrollTop = end.current.scrollHeight;
  }, [log.length, busy]);

  const run = async (value) => {
    const t = (value ?? text).trim();
    if (!t || busy) return;
    setBusy(true);
    setText("");
    await delay(650);
    const res = editDesign(design, t, selected);
    if (res.changed) onApply(res.design, t.length > 44 ? t.slice(0, 42) + "…" : t);
    onLog({ id: Math.random(), text: t, message: res.message, changed: res.changed });
    setBusy(false);
  };

  const last = log[log.length - 1];
  const chips = compact ? EDIT_SUGGESTIONS.slice(0, 3) : EDIT_SUGGESTIONS;

  return (
    <div className={`ai ${compact ? "ai-compact" : ""}`}>
      {!compact ? (
        <div className="ai-head">
          <span className="ai-ic">
            <Icon name="wand" size={18} />
          </span>
          <div>
            <b>Ask DesoFlow</b>
            <small>Describe a change in plain words{selected ? ` for the ${PART_LABEL[selected].toLowerCase()}` : ""}.</small>
          </div>
        </div>
      ) : null}

      {!compact ? (
        <div className="ai-log" ref={end}>
          {log.length === 0 && !busy ? <p className="muted">Try one of the suggestions below, or type your own.</p> : null}
          {log.map((m) => (
            <div key={m.id} className="ai-msg">
              <p className="ai-you">{m.text}</p>
              <p className={`ai-bot ${m.changed ? "" : "ai-no"}`}>
                <Icon name={m.changed ? "check" : "info"} size={15} stroke={2.6} /> {m.message}
              </p>
            </div>
          ))}
          {busy ? (
            <div className="ai-typing" aria-label="Working">
              <i />
              <i />
              <i />
            </div>
          ) : null}
        </div>
      ) : last ? (
        <p className={`ai-last ${last.changed ? "" : "ai-no"}`} key={last.id}>
          <Icon name={last.changed ? "check" : "info"} size={15} stroke={2.6} /> {last.message}
        </p>
      ) : null}

      <div className="ai-chips">
        {chips.map((s) => (
          <button key={s} onClick={() => run(s)} disabled={busy}>
            {s}
          </button>
        ))}
      </div>

      <form
        className="ai-form"
        onSubmit={(e) => {
          e.preventDefault();
          run();
        }}
      >
        {selected ? <span className="ai-ctx">{PART_LABEL[selected]}</span> : null}
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={selected ? `Change the ${PART_LABEL[selected].toLowerCase()}…` : "Describe a change…"}
          aria-label="Describe a change"
          disabled={busy}
        />
        <button className="ai-send" disabled={!text.trim() || busy} aria-label="Apply change">
          <Icon name="arrow" size={18} stroke={2.4} />
        </button>
      </form>
    </div>
  );
}
