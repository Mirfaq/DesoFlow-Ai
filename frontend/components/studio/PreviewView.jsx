"use client";

import { useState } from "react";
import Link from "next/link";
import OutfitImage from "@/components/studio/OutfitImage";
import Icon from "@/components/ui/Icon";
import { describeDesign } from "@/lib/garment";
import { fabricName } from "@/lib/fabrics";
import { OCCASIONS, trimSummary, tailorBrief } from "@/lib/ai/concepts";
import { PLACEMENT_LABELS } from "@/data/catalogue";
import { downloadBlob, slug } from "@/lib/image";
import { useToast } from "@/components/ui/Toast";

export default function PreviewView({ project, ai, onSave, onBack }) {
  const toast = useToast();
  const { design, fabric } = project;
  const hasShot = !!ai.imageUrl && ai.state === "done";
  const spec = describeDesign(design);
  const trims = trimSummary(design);
  const occ = (OCCASIONS.find((o) => o.id === project.occasion) || {}).label;

  const png = async () => {
    if (!hasShot) return toast("Generate the outfit image first", "info");
    try {
      downloadBlob(await (await fetch(ai.imageUrl)).blob(), `${slug(project.name)}.png`);
      toast("Image downloaded");
    } catch (e) {
      toast("Could not download the image", "error");
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(tailorBrief(project));
      toast("Tailor brief copied");
    } catch (e) {
      toast("Copy is blocked by the browser", "error");
    }
  };

  return (
    <div className="pv">
      <div className="pv-main">
        <div className="pv-stage">
          {ai.changes.length && !ai.working ? (
            <div className="pv-pending">
              <span>
                <b>
                  {ai.changes.length} edit{ai.changes.length === 1 ? "" : "s"}
                </b>{" "}
                {ai.changes.length === 1 ? "is" : "are"} not in this image yet.
              </span>
              <button className="btn btn-accent btn-sm" onClick={ai.render}>
                <Icon name="wand" size={15} /> Render with AI
              </button>
            </div>
          ) : null}
          {hasShot ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="pv-photo" src={ai.imageUrl} alt={`AI render of ${project.name}`} />
          ) : (
            <div className="cv-board pv-board">
              <OutfitImage fabric={fabric} alt="Your fabric" />
            </div>
          )}
          {ai.working ? <span className="pv-status">AI is rendering your latest edits…</span> : null}
          <div className="pv-tools">
            <button className="btn btn-light btn-sm" onClick={png}>
              <Icon name="download" size={16} /> Download image
            </button>
            <button className="btn btn-light btn-sm" onClick={copy}>
              <Icon name="copy" size={16} /> Copy tailor brief
            </button>
          </div>
        </div>

        <aside className="pv-side">
          <p className="kicker">Step 5 of 5</p>
          <h1>{project.name}</h1>
          {project.prompt ? <p className="pv-quote">“{project.prompt}”</p> : null}

          <div className="pv-actions">
            <button className="btn btn-dark" onClick={onSave}>
              {project.saved ? "Manage saved design" : "Save design"}
            </button>
            <Link href={`/tryon?d=${project.id}`} className="btn btn-ghost">
              <Icon name="camera" size={18} /> Try it on
            </Link>
            <button className="btn btn-quiet" onClick={onBack}>
              Back to canvas
            </button>
          </div>

          <h2 className="pv-h">Design</h2>
          <dl className="pv-spec">
            {spec.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
            <div>
              <dt>Fabric</dt>
              <dd>{fabricName(fabric)}</dd>
            </div>
          </dl>

          <h2 className="pv-h">Embellishments</h2>
          {trims.length ? (
            <ul className="pv-trims">
              {trims.map((t) => (
                <li key={t.id}>
                  <i style={{ background: t.hex }} />
                  <span>
                    <b>{t.name}</b>
                    <small>{PLACEMENT_LABELS[t.placement]}</small>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">None. A clean look.</p>
          )}
          <p className="pv-note">
            <Icon name="info" size={16} /> A visual preview only. It does not include measurements or guarantee the final fit.
          </p>
        </aside>
      </div>

      <section className="pv-var">
        <div className="pv-var-head">
          <div>
            <h2>Not quite right?</h2>
            <p className="muted">
              Generate another take of the whole outfit from your fabric and the current design. Your canvas edits stay as they are.
            </p>
          </div>
          <button className="btn btn-dark" onClick={ai.again} disabled={ai.working}>
            <Icon name="refresh" size={17} className={ai.working ? "spin" : ""} /> {ai.working ? "Rendering…" : "Generate another take"}
          </button>
        </div>
      </section>
    </div>
  );
}
