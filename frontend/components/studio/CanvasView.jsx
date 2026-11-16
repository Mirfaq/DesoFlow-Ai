"use client";

import { useEffect, useRef, useState } from "react";
import OutfitImage from "@/components/studio/OutfitImage";
import { designChanges } from "@/lib/ai/designDiff";
import PartPanel, { PARTS, PART_PLACEMENT } from "@/components/studio/PartPanel";
import TrimPanel from "@/components/studio/TrimPanel";
import AiPanel from "@/components/studio/AiPanel";
import VersionsPanel from "@/components/studio/VersionsPanel";
import Icon from "@/components/ui/Icon";
import { NECKLINES, SLEEVES, LENGTHS, HEMS, SILHOUETTES, labelOf } from "@/lib/garment";
import { fabricName } from "@/lib/fabrics";
import { uid } from "@/lib/util";
import { useToast } from "@/components/ui/Toast";

const ZOOMS = [0.5, 0.65, 0.8, 1, 1.25, 1.5, 2];

export default function CanvasView({ project, ai, commit, undo, redo, canUndo, canRedo, restore, onNext, onStatus }) {
  const toast = useToast();
  const { design, fabric } = project;
  const [selected, setSelected] = useState(null);
  const [zoomI, setZoomI] = useState(3);
  const [leftTab, setLeftTab] = useState("elements");
  const [rightTab, setRightTab] = useState("style");
  const [placement, setPlacement] = useState("neckline");
  const [compareId, setCompareId] = useState(null);
  const [aiLog, setAiLog] = useState([]);
  const stageRef = useRef(null);

  const zoom = ZOOMS[zoomI];
  const zoomIn = () => setZoomI((i) => Math.min(ZOOMS.length - 1, i + 1));
  const zoomOut = () => setZoomI((i) => Math.max(0, i - 1));

  // keyboard shortcuts, like any editor
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if (e.key === "Escape") setSelected(null);
      else if (e.key === "+" || e.key === "=") zoomIn();
      else if (e.key === "-") zoomOut();
      else if (e.key === "0") setZoomI(3);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  // ctrl / cmd + wheel zooms the canvas
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      e.deltaY < 0 ? zoomIn() : zoomOut();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    if (onStatus) onStatus({ zoom: Math.round(zoom * 100), selected: selected ? PARTS.find((p) => p.id === selected)?.label : null });
  }, [zoom, selected]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (part) => {
    setSelected(part);
    if (part) {
      setRightTab("style");
      if (PART_PLACEMENT[part]) setPlacement(PART_PLACEMENT[part]);
    }
  };

  const addTrim = (item, pl) => {
    const trim = { id: uid(), itemId: item.id, placement: pl, color: item.color };
    commit({ ...design, trims: [...design.trims.filter((t) => t.placement !== pl), trim] }, `Added ${item.name.toLowerCase()}`);
    toast(`${item.name} added to the ${pl}`);
  };
  const removeTrim = (id) => {
    const t = design.trims.find((x) => x.id === id);
    commit({ ...design, trims: design.trims.filter((x) => x.id !== id) }, "Removed embellishment");
    if (t) toast("Embellishment removed", "info");
  };
  const recolor = (id, color) =>
    commit({ ...design, trims: design.trims.map((t) => (t.id === id ? { ...t, color } : t)) }, "Changed embellishment colour");

  const aiProps = {
    design,
    selected,
    log: aiLog,
    onLog: (m) => setAiLog((l) => [...l, m]),
    onApply: (d, label) => commit(d, label),
  };

  const values = {
    neckline: labelOf(NECKLINES, design.neckline),
    sleeves: labelOf(SLEEVES, design.sleeve),
    body: `${labelOf(LENGTHS, design.length)}, ${labelOf(SILHOUETTES, design.silhouette)}`,
    hem: labelOf(HEMS, design.hem),
    front: design.placket || design.trims.some((t) => t.placement === "front") ? "On" : "Off",
  };
  const trimCount = (part) => (PART_PLACEMENT[part] ? design.trims.filter((t) => t.placement === PART_PLACEMENT[part]).length : 0);
  const cmp = project.versions.find((v) => v.id === compareId);

  return (
    <div className="cv">
      {/* left panel */}
      <aside className="cv-left panel">
        <div className="tabs" role="tablist">
          <button
            role="tab"
            aria-selected={leftTab === "elements"}
            className={leftTab === "elements" ? "on" : ""}
            onClick={() => setLeftTab("elements")}
          >
            <Icon name="layers" size={16} /> Layers
          </button>
          <button
            role="tab"
            aria-selected={leftTab === "versions"}
            className={leftTab === "versions" ? "on" : ""}
            onClick={() => setLeftTab("versions")}
          >
            <Icon name="clock" size={16} /> Versions <small>{project.versions.length}</small>
          </button>
        </div>

        {leftTab === "elements" ? (
          <div className="cv-elems">
            {PARTS.map((p) => (
              <button
                key={p.id}
                className={`el ${selected === p.id ? "on" : ""}`}
                onClick={() => pick(p.id)}
                aria-pressed={selected === p.id}
              >
                <span className="el-ic">
                  <Icon name={p.icon} size={16} />
                </span>
                <span className="el-tx">
                  <b>{p.label}</b>
                  <small>{values[p.id]}</small>
                </span>
                {trimCount(p.id) ? <span className="el-n">{trimCount(p.id)}</span> : null}
              </button>
            ))}
            <div className="el-fabric">
              {fabric.src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="el-sw" src={fabric.src} alt="" />
              ) : (
                <span className="el-sw" style={{ background: fabric.avg || "var(--bg-inset)" }} />
              )}
              <span>
                <b>{fabricName(fabric)}</b>
                <small>Fabric, fixed for this design</small>
              </span>
            </div>
          </div>
        ) : (
          <VersionsPanel
            project={project}
            compareId={compareId}
            setCompareId={setCompareId}
            onRestore={(v) => {
              setCompareId(null);
              restore(v);
              toast("Version restored");
            }}
          />
        )}
      </aside>

      {/* canvas */}
      <section className="cv-stage" ref={stageRef} onClick={() => setSelected(null)}>
        <div className="cv-frame-label" onClick={(e) => e.stopPropagation()}>
          <Icon name="grid" size={13} /> Front view
        </div>
        <div className="cv-top-actions" onClick={(e) => e.stopPropagation()}>
          {cmp ? (
            <button className="btn btn-ghost btn-sm" onClick={() => setCompareId(null)}>
              <Icon name="close" size={15} /> Stop comparing
            </button>
          ) : null}
          <button
            className="btn btn-accent btn-sm"
            onClick={async () => {
              await ai.render();
              toast("Sent to the AI studio. Your edits are being rendered.");
            }}
            disabled={ai.working || !ai.changes.length}
            title="Apply every edit below to the AI render in one go"
          >
            <Icon name="wand" size={15} />
            {ai.working
              ? "AI is rendering…"
              : ai.changes.length
                ? `Render ${ai.changes.length} edit${ai.changes.length === 1 ? "" : "s"} with AI`
                : "AI render is up to date"}
          </button>
          <button className="btn btn-dark btn-sm" onClick={onNext}>
            Preview outfit
          </button>
        </div>

        {ai.changes.length ? (
          <div className="cv-pending" onClick={(e) => e.stopPropagation()}>
            <b>Not yet in the AI render</b>
            <ul>
              {ai.changes.slice(0, 6).map((c) => (
                <li key={c.key}>{c.label}</li>
              ))}
              {ai.changes.length > 6 ? <li>+{ai.changes.length - 6} more</li> : null}
            </ul>
            <small>Make all your edits first, then render once.</small>
          </div>
        ) : null}

        <div className="cv-canvas">
          {cmp ? (
            <div className="cv-diff" onClick={(e) => e.stopPropagation()}>
              <small>Compared with</small>
              <h3>{cmp.label}</h3>
              {designChanges(cmp.design, design).length ? (
                <ul>
                  {designChanges(cmp.design, design).map((c) => (
                    <li key={c.key}>{c.text}</li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No difference from the current design.</p>
              )}
            </div>
          ) : (
            <div className="cv-zoomer" style={{ "--z": zoom }}>
              <div className="cv-board" onClick={(e) => e.stopPropagation()}>
                <OutfitImage render={ai.imageUrl} fabric={fabric} alt={project.name} />
              </div>
            </div>
          )}
        </div>

        <div className="cv-dock" onClick={(e) => e.stopPropagation()} role="toolbar" aria-label="Canvas tools">
          <button className="icon-btn" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl+Z)">
            <Icon name="undo" size={18} />
          </button>
          <button className="icon-btn" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">
            <Icon name="redo" size={18} />
          </button>
          <span className="cv-sep" />
          <button className="icon-btn" onClick={zoomOut} disabled={zoomI === 0} aria-label="Zoom out" title="Zoom out (-)">
            <Icon name="zoomOut" size={18} />
          </button>
          <button className="cv-zoom" onClick={() => setZoomI(3)} title="Reset zoom (0)">
            {Math.round(zoom * 100)}%
          </button>
          <button className="icon-btn" onClick={zoomIn} disabled={zoomI === ZOOMS.length - 1} aria-label="Zoom in" title="Zoom in (+)">
            <Icon name="zoomIn" size={18} />
          </button>
        </div>

        {!selected && !cmp ? (
          <p className="cv-hint" onClick={(e) => e.stopPropagation()}>
            <Icon name="cursor" size={14} /> Click the neckline, sleeves, body or hem to edit it
          </p>
        ) : null}
      </section>

      {/* right panel */}
      <aside className="cv-right panel">
        <div className="tabs" role="tablist">
          {[
            { id: "style", label: "Style", icon: "edit" },
            { id: "trims", label: "Embellish", icon: "gem" },
            { id: "ai", label: "Ask", icon: "wand" },
          ].map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={rightTab === t.id}
              className={rightTab === t.id ? "on" : ""}
              onClick={() => setRightTab(t.id)}
            >
              <Icon name={t.icon} size={16} /> {t.label}
            </button>
          ))}
        </div>
        <div className="cv-panel" key={rightTab}>
          {rightTab === "style" ? (
            <PartPanel
              selected={selected}
              setSelected={pick}
              design={design}
              fabric={fabric}
              commit={commit}
              aiProps={aiProps}
              onAddTrim={(pl) => {
                setPlacement(pl);
                setRightTab("trims");
              }}
            />
          ) : null}
          {rightTab === "trims" ? (
            <TrimPanel
              design={design}
              placement={placement}
              setPlacement={setPlacement}
              onAdd={addTrim}
              onRemove={removeTrim}
              onRecolor={recolor}
            />
          ) : null}
          {rightTab === "ai" ? <AiPanel {...aiProps} /> : null}
        </div>
      </aside>
    </div>
  );
}
