"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import CollectionCard from "@/components/designs/CollectionCard";
import Modal from "@/components/ui/Modal";
import Icon from "@/components/ui/Icon";
import { TONES } from "@/components/designs/SaveToCollectionModal";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";

export default function CollectionsPage() {
  const { collections, createCollection } = useStore();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [tone, setTone] = useState(0);

  const create = async () => {
    if (!name.trim()) return;
    const id = await createCollection({ name: name.trim(), description: desc.trim(), tone });
    toast("Collection created");
    setOpen(false);
    setName("");
    setDesc("");
    router.push(`/collections/${id}`);
  };

  return (
    <div className="pg">
      <PageHeader
        eyebrow="Library"
        title="Collections"
        subtitle="Group your saved designs by occasion, event or mood."
        actions={
          <button className="btn btn-accent" onClick={() => setOpen(true)}>
            <Icon name="plus" size={18} stroke={2.4} /> New collection
          </button>
        }
      />

      {collections.length ? (
        <div className="cgrid">
          {collections.map((c, i) => (
            <CollectionCard key={c.id} collection={c} index={i} />
          ))}
          <button className="cc cc-new" onClick={() => setOpen(true)} style={{ "--i": collections.length }}>
            <span className="cc-new-ic">
              <Icon name="plus" size={26} />
            </span>
            <b>New collection</b>
          </button>
        </div>
      ) : (
        <div className="empty">
          <div className="empty-art" aria-hidden="true">
            <Icon name="folder" size={34} />
          </div>
          <h3>No collections yet</h3>
          <p>Create one, then save designs into it from the studio or your library.</p>
          <div className="empty-actions">
            <button className="btn btn-accent" onClick={() => setOpen(true)}>
              Create a collection
            </button>
          </div>
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New collection"
        subtitle="Give it a name you will recognise later."
        footer={
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button className="btn btn-accent btn-sm" onClick={create} disabled={!name.trim()}>
              Create collection
            </button>
          </>
        }
      >
        <div className="fld">
          <label htmlFor="col-name">Name</label>
          <div className="fld-box">
            <input
              id="col-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Eid outfits"
              onKeyDown={(e) => e.key === "Enter" && create()}
            />
          </div>
        </div>
        <div className="fld">
          <label htmlFor="col-desc">Description (optional)</label>
          <div className="fld-box">
            <input id="col-desc" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What is this collection for?" />
          </div>
        </div>
        <div className="fld">
          <label>Colour</label>
          <div className="tones">
            {TONES.map((t, i) => (
              <button
                key={t}
                className={tone === i ? "on" : ""}
                style={{ background: t }}
                onClick={() => setTone(i)}
                aria-label={`Colour ${i + 1}`}
                aria-pressed={tone === i}
              />
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}
