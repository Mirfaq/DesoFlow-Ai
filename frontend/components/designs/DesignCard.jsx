"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DesignThumb from "@/components/designs/DesignThumb";
import Icon from "@/components/ui/Icon";
import { timeAgo } from "@/lib/util";
import { labelOf, NECKLINES } from "@/lib/garment";
import { OCCASIONS } from "@/lib/ai/concepts";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";

// A design tile with a quick-actions menu. `extraAction` lets a page add its own
// item (e.g. "Remove from collection").
export default function DesignCard({ project, index = 0, onCollect, onDelete, extraAction }) {
  const { duplicateProject } = useStore();
  const toast = useToast();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e) => ref.current && !ref.current.contains(e.target) && setMenu(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  const occ = (OCCASIONS.find((o) => o.id === project.occasion) || {}).label;

  return (
    <article className="dc" style={{ "--i": index }} ref={ref}>
      <Link href={`/studio/${project.id}`} className="dc-link" aria-label={`Open ${project.name}`}>
        <div className="dc-stage">
          <DesignThumb project={project} />
          <span className="dc-open">
            Open in studio <Icon name="arrow" size={16} />
          </span>
          {project.saved ? (
            <span className="dc-badge">
              <Icon name="bookmark" size={13} stroke={2.4} /> Saved
            </span>
          ) : (
            <span className="dc-badge dc-draft">Draft</span>
          )}
        </div>
        <div className="dc-info">
          <h3>{project.name}</h3>
          <p>
            {labelOf(NECKLINES, project.design.neckline)} neck
            {project.design.trims.length
              ? `, ${project.design.trims.length} embellishment${project.design.trims.length > 1 ? "s" : ""}`
              : ""}
          </p>
          <small>
            {occ ? `${occ}, ` : ""}
            {timeAgo(project.updatedAt)}
          </small>
        </div>
      </Link>

      <button className="dc-more icon-btn" onClick={() => setMenu((v) => !v)} aria-label="Design actions" aria-expanded={menu}>
        <Icon name="more" stroke={3} />
      </button>
      {menu ? (
        <div className="menu" role="menu">
          <button role="menuitem" onClick={() => router.push(`/studio/${project.id}`)}>
            <Icon name="edit" size={16} /> Open
          </button>
          <button role="menuitem" onClick={() => router.push(`/tryon?d=${project.id}`)}>
            <Icon name="camera" size={16} /> Try on
          </button>
          {onCollect ? (
            <button
              role="menuitem"
              onClick={() => {
                setMenu(false);
                onCollect(project.id);
              }}
            >
              <Icon name="folder" size={16} /> Add to collection
            </button>
          ) : null}
          <button
            role="menuitem"
            onClick={async () => {
              setMenu(false);
              await duplicateProject(project.id);
              toast("Design duplicated");
            }}
          >
            <Icon name="copy" size={16} /> Duplicate
          </button>
          {extraAction ? (
            <button
              role="menuitem"
              onClick={() => {
                setMenu(false);
                extraAction.run(project.id);
              }}
            >
              <Icon name={extraAction.icon || "close"} size={16} /> {extraAction.label}
            </button>
          ) : null}
          {onDelete ? (
            <button
              role="menuitem"
              className="menu-danger"
              onClick={() => {
                setMenu(false);
                onDelete(project.id);
              }}
            >
              <Icon name="trash" size={16} /> Delete
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
