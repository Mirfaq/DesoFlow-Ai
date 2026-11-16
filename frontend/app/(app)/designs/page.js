"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/layout/PageHeader";
import DesignCard from "@/components/designs/DesignCard";
import SaveToCollectionModal from "@/components/designs/SaveToCollectionModal";
import ConfirmModal from "@/components/ui/ConfirmModal";
import Icon from "@/components/ui/Icon";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "saved", label: "Saved" },
  { id: "draft", label: "Drafts" },
];

export default function DesignsPage() {
  const { projects, deleteProject } = useStore();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("recent");
  const [collect, setCollect] = useState(null);
  const [del, setDel] = useState(null);

  const list = useMemo(() => {
    let l = projects.filter((p) => (filter === "saved" ? p.saved : filter === "draft" ? !p.saved : true));
    if (q.trim()) l = l.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
    return [...l].sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : b.updatedAt - a.updatedAt));
  }, [projects, q, filter, sort]);

  const count = (id) => projects.filter((p) => (id === "saved" ? p.saved : id === "draft" ? !p.saved : true)).length;

  return (
    <div className="pg">
      <PageHeader
        eyebrow="Library"
        title="My designs"
        subtitle="Every design you have created, with its full version history."
        actions={
          <Link href="/studio" className="btn btn-accent">
            New design
          </Link>
        }
      />

      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search designs" aria-label="Search designs" />
        </label>
        <div className="seg" role="tablist" aria-label="Filter">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              className={filter === f.id ? "on" : ""}
              onClick={() => setFilter(f.id)}
            >
              {f.label} <small>{count(f.id)}</small>
            </button>
          ))}
        </div>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort designs">
          <option value="recent">Recently edited</option>
          <option value="name">Name A to Z</option>
        </select>
      </div>

      {list.length ? (
        <div className="dgrid">
          {list.map((p, i) => (
            <DesignCard key={p.id} project={p} index={i} onCollect={setCollect} onDelete={setDel} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <div className="empty-art" aria-hidden="true">
            <Icon name="grid" size={34} />
          </div>
          <h3>{projects.length ? "No designs match" : "Nothing here yet"}</h3>
          <p>{projects.length ? "Try a different search or filter." : "Designs you create in the studio will appear here."}</p>
          {!projects.length ? (
            <div className="empty-actions">
              <Link href="/studio" className="btn btn-accent">
                Start a design
              </Link>
            </div>
          ) : null}
        </div>
      )}

      <SaveToCollectionModal open={!!collect} projectId={collect} onClose={() => setCollect(null)} />
      <ConfirmModal
        open={!!del}
        onClose={() => setDel(null)}
        title="Delete this design?"
        text="This removes the design and its version history. This cannot be undone."
        onConfirm={() => {
          deleteProject(del);
          toast("Design deleted", "info");
        }}
      />
    </div>
  );
}
