"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import DesignCard from "@/components/designs/DesignCard";
import ConfirmModal from "@/components/ui/ConfirmModal";
import DesignThumb from "@/components/designs/DesignThumb";
import Modal from "@/components/ui/Modal";
import Icon from "@/components/ui/Icon";
import { TONES } from "@/components/designs/SaveToCollectionModal";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";

export default function CollectionDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const toast = useToast();
  const { getCollection, getProject, projects, updateCollection, deleteCollection, addToCollection, removeFromCollection } = useStore();
  const c = getCollection(id);
  const [name, setName] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [del, setDel] = useState(false);

  useEffect(() => {
    if (c) setName(c.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c && c.id]);

  if (!c) {
    return (
      <div className="pg">
        <div className="empty">
          <div className="empty-art">
            <Icon name="folder" size={34} />
          </div>
          <h3>Collection not found</h3>
          <p>It may have been deleted.</p>
          <div className="empty-actions">
            <Link href="/collections" className="btn btn-dark">
              Back to collections
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const items = c.designIds.map(getProject).filter(Boolean);
  const available = projects.filter((p) => !c.designIds.includes(p.id));
  const commitName = () => {
    const n = name.trim();
    if (n && n !== c.name) updateCollection(c.id, { name: n });
    else setName(c.name);
  };

  return (
    <div className="pg">
      <Link href="/collections" className="crumb">
        <Icon name="left" size={16} /> Collections
      </Link>
      <PageHeader
        title={
          <input
            className="title-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            aria-label="Collection name"
            style={{ "--tone": TONES[c.tone % TONES.length] }}
          />
        }
        subtitle={c.description || `${items.length} design${items.length === 1 ? "" : "s"}`}
        actions={
          <>
            <button className="btn btn-ghost" onClick={() => setAddOpen(true)}>
              <Icon name="plus" size={18} stroke={2.4} /> Add designs
            </button>
            <button className="btn btn-ghost btn-icon-danger" onClick={() => setDel(true)} aria-label="Delete collection">
              <Icon name="trash" size={18} />
            </button>
          </>
        }
      />

      {items.length ? (
        <div className="dgrid">
          {items.map((p, i) => (
            <DesignCard
              key={p.id}
              project={p}
              index={i}
              extraAction={{
                label: "Remove from collection",
                icon: "close",
                run: (pid) => {
                  removeFromCollection(c.id, pid);
                  toast("Removed from collection", "info");
                },
              }}
            />
          ))}
        </div>
      ) : (
        <div className="empty">
          <div className="empty-art">
            <Icon name="grid" size={34} />
          </div>
          <h3>This collection is empty</h3>
          <p>Add designs from your library, or save a design to it from the studio.</p>
          <div className="empty-actions">
            <button className="btn btn-accent" onClick={() => setAddOpen(true)} disabled={!available.length}>
              Add designs
            </button>
            {!available.length ? (
              <Link href="/studio" className="btn btn-ghost">
                Create a design first
              </Link>
            ) : null}
          </div>
        </div>
      )}

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add designs"
        subtitle={`Choose designs to add to “${c.name}”.`}
        size="lg"
      >
        {available.length ? (
          <div className="pick-grid">
            {available.map((p) => (
              <button
                key={p.id}
                className="pick"
                onClick={() => {
                  addToCollection(c.id, p.id);
                  toast(`Added “${p.name}”`);
                }}
              >
                <div className="pick-stage">
                  <DesignThumb project={p} />
                </div>
                <b>{p.name}</b>
                <span className="pick-add">
                  <Icon name="plus" size={14} stroke={2.6} /> Add
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="muted">All of your designs are already in this collection.</p>
        )}
      </Modal>

      <ConfirmModal
        open={del}
        onClose={() => setDel(false)}
        title="Delete this collection?"
        text="The designs inside are not deleted. They stay in My designs."
        onConfirm={() => {
          deleteCollection(c.id);
          toast("Collection deleted", "info");
          router.push("/collections");
        }}
      />
    </div>
  );
}
