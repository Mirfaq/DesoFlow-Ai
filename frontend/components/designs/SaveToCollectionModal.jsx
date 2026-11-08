"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import Icon from "@/components/ui/Icon";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";

export const TONES = ["#f5b2c3", "#0e2944", "#8ea3bd", "#e48aa3", "#264b76", "#fcdfe7"];

// Pick which collections a design belongs to (and create new ones on the fly).
export default function SaveToCollectionModal({ open, onClose, projectId }) {
  const { collections, collectionsOf, createCollection, setProjectCollections, getProject } = useStore();
  const toast = useToast();
  const [sel, setSel] = useState([]);
  const [name, setName] = useState("");

  useEffect(() => {
    if (open && projectId) setSel(collectionsOf(projectId).map((c) => c.id));
    if (open) setName("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, projectId]);

  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const addNew = async () => {
    const n = name.trim();
    if (!n) return;
    const id = await createCollection({ name: n, tone: collections.length % TONES.length });
    setSel((s) => [...s, id]);
    setName("");
  };

  const save = async () => {
    await setProjectCollections(projectId, sel);
    const p = getProject(projectId);
    toast(sel.length ? `Saved “${p ? p.name : "design"}” to ${sel.length} collection${sel.length > 1 ? "s" : ""}` : "Saved to My designs");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Save design"
      subtitle="Choose the collections this design belongs to."
      footer={
        <>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-accent btn-sm" onClick={save}>
            Save
          </button>
        </>
      }
    >
      {collections.length ? (
        <ul className="sv-list">
          {collections.map((c) => (
            <li key={c.id}>
              <button className={`sv-row ${sel.includes(c.id) ? "on" : ""}`} onClick={() => toggle(c.id)} aria-pressed={sel.includes(c.id)}>
                <span className="sv-tone" style={{ background: TONES[c.tone % TONES.length] }}>
                  <Icon name="folder" size={18} />
                </span>
                <span className="sv-name">
                  <b>{c.name}</b>
                  <small>
                    {c.designIds.length} design{c.designIds.length === 1 ? "" : "s"}
                  </small>
                </span>
                <span className="sv-check">
                  <Icon name="check" size={16} stroke={3} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">You have no collections yet. Create your first one below.</p>
      )}
      <div className="sv-new">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addNew())}
          placeholder="New collection name, e.g. Eid outfits"
          aria-label="New collection name"
        />
        <button className="btn btn-dark btn-sm" onClick={addNew} disabled={!name.trim()}>
          Create
        </button>
      </div>
    </Modal>
  );
}
