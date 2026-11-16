"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Stepper from "@/components/studio/Stepper";
import ConceptsView from "@/components/studio/ConceptsView";
import CanvasView from "@/components/studio/CanvasView";
import PreviewView from "@/components/studio/PreviewView";
import GeneratingOverlay from "@/components/studio/GeneratingOverlay";
import SaveToCollectionModal from "@/components/designs/SaveToCollectionModal";
import Modal from "@/components/ui/Modal";
import { LogoMark } from "@/components/brand/Logo";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { fabricName } from "@/lib/fabrics";
import Icon from "@/components/ui/Icon";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import { OCCASIONS, GENERATION_STEPS, generateConcepts, delay } from "@/lib/ai/concepts";
import { submitOutfitJob } from "@/lib/ai/client";
import { useConceptImage } from "@/hooks/useConceptImage";
import { timeAgo, uid } from "@/lib/util";

export default function StudioWorkspace({ id }) {
  const { getProject, updateProject, user } = useStore();
  const toast = useToast();
  const project = getProject(id);
  const ai = useConceptImage({ project, user, updateProject });

  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const [busy, setBusy] = useState(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [briefOpen, setBriefOpen] = useState(false);
  const [brief, setBrief] = useState({ prompt: "", occasion: "festive" });
  const [name, setName] = useState("");
  const [, tick] = useState(0);
  const [status, setStatus] = useState({ zoom: 100, selected: null });

  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (project) setName(project.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project && project.id]);

  if (!project) {
    return (
      <div className="pg">
        <div className="empty">
          <div className="empty-art">
            <Icon name="grid" size={34} />
          </div>
          <h3>Design not found</h3>
          <p>It may have been deleted, or it belongs to a different account.</p>
          <div className="empty-actions">
            <Link href="/studio" className="btn btn-accent">
              Start a new design
            </Link>
            <Link href="/designs" className="btn btn-ghost">
              My designs
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const hasDesign = project.versions.length > 0;
  const stage = hasDesign ? project.stage : "concepts";
  const setStage = (s) => updateProject(id, { stage: s });

  const commit = (design, label) => {
    setPast((p) => [...p.slice(-40), project.design]);
    setFuture([]);
    updateProject(id, (p) => ({ design, versions: [...p.versions.slice(-29), { id: uid(), label, design, at: Date.now() }] }));
  };
  const undo = () => {
    if (!past.length) return;
    const prev = past[past.length - 1];
    setPast(past.slice(0, -1));
    setFuture((f) => [project.design, ...f]);
    updateProject(id, { design: prev });
  };
  const redo = () => {
    if (!future.length) return;
    const next = future[0];
    setFuture(future.slice(1));
    setPast((p) => [...p, project.design]);
    updateProject(id, { design: next });
  };
  const restore = (v) => commit(v.design, `Restored “${v.label}”`);

  const choose = (c) => {
    updateProject(id, {
      design: c.design,
      stage: "canvas",
      versions: [{ id: uid(), label: `Started from ${c.name}`, design: c.design, at: Date.now() }],
    });
    setPast([]);
    setFuture([]);
  };

  const regenerate = async (patch = {}) => {
    const steps = GENERATION_STEPS.slice(1);
    for (let i = 0; i < steps.length - 1; i++) {
      setBusy({ steps, index: i });
      await delay(450);
    }
    setBusy({ steps, index: steps.length - 1 });
    const prompt = patch.prompt ?? project.prompt;
    const occasion = patch.occasion ?? project.occasion;
    const seed = project.seed + 1;
    const concepts = generateConcepts({ prompt, occasion, fabric: project.fabric, seed });
    const job = await submitOutfitJob({ design: concepts[0].design, fabric: project.fabric, prompt, occasion, seed });
    concepts[0] = { ...concepts[0], job };
    await updateProject(id, { concepts, seed, prompt, occasion, stage: "concepts" });
    setBusy(null);
    toast("New outfit requested");
  };

  const go = (s) => {
    if (s === "fabric") return toast("The fabric is fixed for a design. Start a new design to use a different one.", "info");
    if (s === "inspiration") {
      setBrief({ prompt: project.prompt, occasion: project.occasion });
      return setBriefOpen(true);
    }
    setStage(s);
  };

  const commitName = () => {
    const n = name.trim();
    if (n && n !== project.name) updateProject(id, { name: n });
    else setName(project.name);
  };

  return (
    <div className="ws">
      <header className="tb">
        <div className="tb-left">
          <Link href="/dashboard" className="icon-btn" aria-label="Back to dashboard" title="Back to dashboard">
            <Icon name="left" />
          </Link>
          <span className="tb-mark" aria-hidden="true">
            <LogoMark size={26} />
          </span>
          <span className="tb-div" aria-hidden="true" />
          <div className="tb-title">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              aria-label="Design name"
              maxLength={40}
            />
          </div>
        </div>

        <Stepper current={stage} onGo={go} locked={hasDesign ? [] : ["canvas", "preview"]} />

        <div className="tb-right">
          <ThemeToggle />
          {hasDesign ? (
            <Link href={`/tryon?d=${id}`} className="btn btn-ghost btn-sm">
              <Icon name="camera" size={16} /> Try on
            </Link>
          ) : null}
          <button className="btn btn-dark btn-sm" onClick={() => setSaveOpen(true)} disabled={!hasDesign}>
            <Icon name="bookmark" size={16} /> {project.saved ? "Saved" : "Save"}
          </button>
        </div>
      </header>

      <div className="ws-body" key={stage} data-stage={stage}>
        {stage === "concepts" ? (
          <ConceptsView
            project={project}
            ai={ai}
            onChoose={choose}
            onRegenerate={() => regenerate()}
            onEditBrief={() => go("inspiration")}
          />
        ) : null}
        {stage === "canvas" ? (
          <CanvasView
            project={project}
            ai={ai}
            commit={commit}
            undo={undo}
            redo={redo}
            canUndo={past.length > 0}
            canRedo={future.length > 0}
            restore={restore}
            onNext={() => setStage("preview")}
            onStatus={setStatus}
          />
        ) : null}
        {stage === "preview" ? (
          <PreviewView project={project} ai={ai} commit={commit} onSave={() => setSaveOpen(true)} onBack={() => setStage("canvas")} />
        ) : null}
      </div>

      <footer className="sbar">
        <span className="sbar-ok">
          <i aria-hidden="true" /> Autosaved {timeAgo(project.updatedAt)}
        </span>
        <span>Fabric: {fabricName(project.fabric)}</span>
        {stage === "canvas" ? (
          <>
            <span>{status.selected ? `Selected: ${status.selected}` : "Nothing selected"}</span>
            <span className="sbar-r">Zoom {status.zoom}%</span>
          </>
        ) : (
          <span className="sbar-r">
            {project.versions.length} version{project.versions.length === 1 ? "" : "s"}
          </span>
        )}
      </footer>

      <SaveToCollectionModal open={saveOpen} projectId={id} onClose={() => setSaveOpen(false)} />

      <Modal
        open={briefOpen}
        onClose={() => setBriefOpen(false)}
        title="Edit your brief"
        subtitle="Change the inspiration and DesoFlow will generate a new outfit. Your canvas design is not touched."
        footer={
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => setBriefOpen(false)}>
              Cancel
            </button>
            <button
              className="btn btn-accent btn-sm"
              onClick={() => {
                setBriefOpen(false);
                regenerate(brief);
              }}
            >
              Generate new outfit
            </button>
          </>
        }
      >
        <div className="fld">
          <label htmlFor="brief-p">Inspiration</label>
          <div className="fld-box fld-area">
            <textarea
              id="brief-p"
              rows={4}
              value={brief.prompt}
              onChange={(e) => setBrief((b) => ({ ...b, prompt: e.target.value }))}
              maxLength={280}
            />
          </div>
        </div>
        <p className="lbl">Occasion</p>
        <div className="seg seg-lg">
          {OCCASIONS.map((o) => (
            <button key={o.id} className={brief.occasion === o.id ? "on" : ""} onClick={() => setBrief((b) => ({ ...b, occasion: o.id }))}>
              {o.label}
            </button>
          ))}
        </div>
      </Modal>

      {busy ? <GeneratingOverlay steps={busy.steps} index={busy.index} title="Preparing a new outfit" /> : null}
    </div>
  );
}
