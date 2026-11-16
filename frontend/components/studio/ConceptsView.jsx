"use client";

import OutfitImage from "@/components/studio/OutfitImage";
import Icon from "@/components/ui/Icon";
import { LogoMark } from "@/components/brand/Logo";
import { conceptTags, trimSummary, OCCASIONS } from "@/lib/ai/concepts";

function fmt(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// One concept per design: the AI outfit image next to the editable garment structure.
export default function ConceptsView({ project, ai, onChoose, onRegenerate, onEditBrief }) {
  const concept = ai.concept || project.concepts[0];
  const occ = (OCCASIONS.find((o) => o.id === project.occasion) || {}).label;
  const trims = concept ? trimSummary(concept.design) : [];
  const hasImage = !!ai.imageUrl && ai.state === "done";
  const pct = ai.live ? Math.round((ai.live.progress || 0) * 100) : 0;

  if (!concept) return null;

  return (
    <div className="cx">
      <section
        className="cx-stage"
        style={{ background: `color-mix(in srgb, ${project.fabric.avg || "#e6ddd2"} 10%, var(--bg-sub))` }}
        aria-live="polite"
      >
        {hasImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="cx-photo" src={ai.imageUrl} alt={`AI render of ${project.name}`} />
        ) : (
          <div className={`cx-draft ${ai.working ? "is-dim" : ""}`}>
            <OutfitImage fabric={project.fabric} alt="Your fabric" />
          </div>
        )}

        {hasImage ? (
          <span className="cx-badge">
            <Icon name="wand" size={13} /> AI render
          </span>
        ) : (
          <span className="cx-badge cx-badge-muted">Your fabric</span>
        )}

        {ai.working ? (
          <div className="cx-wait" role="status">
            <LogoMark size={52} animated />
            <b>{ai.live && ai.live.state === "queued" ? "Waiting for the AI studio" : "Stitching your outfit"}</b>
            <small>
              {ai.live && ai.live.state === "queued" && ai.live.queuePosition > 1 ? `${ai.live.queuePosition - 1} ahead of you · ` : ""}
              {ai.live ? `${fmt(ai.live.elapsed)} elapsed` : "Connecting"}
              {pct > 0 && ai.live.state === "running" ? `, ${pct}%` : ""}
            </small>
            <div className="gen-bar">
              <i style={{ width: `${ai.live && ai.live.state === "running" ? Math.max(6, pct) : 6}%` }} />
            </div>
            <p>This can take a few minutes. You can leave this page and come back; it keeps going.</p>
          </div>
        ) : null}
      </section>

      <aside className="cx-side">
        <p className="kicker">Step 3 of 5</p>
        <h1>{hasImage ? "Here is your outfit" : ai.working ? "Your outfit is being made" : "Your outfit"}</h1>
        <p className="cx-brief">
          {project.prompt ? <>“{project.prompt}”</> : "No description added, so this is a general design for your fabric."}
          {occ ? <span className="cn-occ">{occ}</span> : null}
        </p>

        {ai.state === "unavailable" || ai.state === "error" ? (
          <div className="cx-note" role="alert">
            <Icon name="info" size={16} />
            <div>
              <b>{ai.state === "unavailable" ? "AI image not available" : "The AI image failed"}</b>
              <p>{ai.error || "Something went wrong."} You can still customise the structure below.</p>
              <button className="btn btn-ghost btn-sm" onClick={() => ai.start({ seed: Date.now() % 100000 })}>
                <Icon name="refresh" size={15} /> Try AI again
              </button>
            </div>
          </div>
        ) : null}

        <div className="cn-tags">
          {conceptTags(concept.design).map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        <div className="cn-trims">
          {trims.length ? (
            trims.map((t) => (
              <span key={t.id} title={`${t.name} on the ${t.placement}`}>
                <i style={{ background: t.hex }} /> {t.name}
              </span>
            ))
          ) : (
            <span className="cn-plain">Clean, no embellishments</span>
          )}
        </div>

        <div className="cx-actions">
          <button className="btn btn-dark" onClick={() => onChoose(concept)}>
            Customise on canvas
          </button>
          <button className="btn btn-ghost" onClick={onRegenerate} disabled={ai.working}>
            <Icon name="refresh" size={16} /> Generate again
          </button>
          <button className="btn btn-quiet" onClick={onEditBrief} disabled={ai.working}>
            <Icon name="edit" size={16} /> Edit brief
          </button>
        </div>

        <p className="cx-foot">
          The canvas edits the garment structure. The AI render is a visual reference and may differ from the final stitched piece.
        </p>
      </aside>
    </div>
  );
}
