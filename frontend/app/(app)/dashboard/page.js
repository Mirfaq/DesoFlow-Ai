"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/layout/PageHeader";
import DesignCard from "@/components/designs/DesignCard";
import DesignThumb from "@/components/designs/DesignThumb";
import CollectionCard from "@/components/designs/CollectionCard";
import SaveToCollectionModal from "@/components/designs/SaveToCollectionModal";
import ConfirmModal from "@/components/ui/ConfirmModal";
import Icon from "@/components/ui/Icon";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import { OCCASIONS } from "@/lib/ai/concepts";
import { timeAgo } from "@/lib/util";

const STAGE = { concepts: "Outfit", canvas: "Canvas", preview: "Preview" };

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

const rendering = (p) => {
  const j = p.concepts && p.concepts[0] && p.concepts[0].job;
  return !!j && (j.state === "queued" || j.state === "running");
};

export default function DashboardPage() {
  const { user, projects, collections, deleteProject } = useStore();
  const toast = useToast();
  const [collect, setCollect] = useState(null);
  const [del, setDel] = useState(null);

  const first = (user.name || "there").split(" ")[0];
  const recent = useMemo(() => [...projects].sort((a, b) => b.updatedAt - a.updatedAt), [projects]);
  const latest = recent[0];
  const saved = projects.filter((p) => p.saved).length;
  const occ = latest && (OCCASIONS.find((o) => o.id === latest.occasion) || {}).label;

  return (
    <div className="pg">
      <PageHeader
        title={`${greeting()}, ${first}`}
        actions={
          <>
            <Link href="/tryon" className="btn btn-ghost">
              <Icon name="camera" size={17} /> Try on
            </Link>
            <Link href="/studio" className="btn btn-dark">
              <Icon name="plus" size={17} stroke={2.4} /> New design
            </Link>
          </>
        }
      />

      {!latest ? (
        <div className="empty">
          <div className="empty-art" aria-hidden="true">
            <Icon name="grid" size={34} />
          </div>
          <h3>Your first design is one photo away</h3>
          <p>Upload a photo of your unstitched fabric and describe the outfit. See it stitched, refine it on the canvas, then try it on.</p>
          <div className="empty-actions">
            <Link href="/studio" className="btn btn-accent">
              Start a design
            </Link>
          </div>
        </div>
      ) : (
        <>
          <section className="hx-continue" aria-label="Continue designing">
            <Link href={`/studio/${latest.id}`} className="hx-cover" aria-label={`Open ${latest.name}`}>
              <DesignThumb project={latest} eager />
            </Link>
            <div className="hx-info">
              <p className="hx-label">Continue where you left off</p>
              <h2>{latest.name}</h2>
              {latest.prompt ? <p className="hx-quote">{latest.prompt}</p> : null}
              <ul className="hx-meta">
                <li>{STAGE[latest.stage] || "Outfit"}</li>
                {occ ? <li>{occ}</li> : null}
                <li>Edited {timeAgo(latest.updatedAt)}</li>
                {rendering(latest) ? <li className="on">Rendering</li> : null}
              </ul>
              <div className="hx-act">
                <Link href={`/studio/${latest.id}`} className="btn btn-dark">
                  Open in studio
                </Link>
                <Link href={`/tryon?d=${latest.id}`} className="btn btn-ghost">
                  <Icon name="camera" size={17} /> Try on
                </Link>
              </div>
              <dl className="hx-stats">
                <div>
                  <dt>Designs</dt>
                  <dd>{projects.length}</dd>
                </div>
                <div>
                  <dt>Saved</dt>
                  <dd>{saved}</dd>
                </div>
                <div>
                  <dt>Collections</dt>
                  <dd>{collections.length}</dd>
                </div>
              </dl>
            </div>
          </section>

          {recent.length > 1 ? (
            <section className="hx-sec">
              <div className="hx-head">
                <h2>Recent designs</h2>
                <Link href="/designs" className="link-arrow2">
                  View all {projects.length} <Icon name="arrow" size={15} />
                </Link>
              </div>
              <div className="dgrid">
                {recent.slice(1, 9).map((p, i) => (
                  <DesignCard key={p.id} project={p} index={i} onCollect={setCollect} onDelete={setDel} />
                ))}
              </div>
            </section>
          ) : null}

          {collections.length ? (
            <section className="hx-sec">
              <div className="hx-head">
                <h2>Collections</h2>
                <Link href="/collections" className="link-arrow2">
                  Manage <Icon name="arrow" size={15} />
                </Link>
              </div>
              <div className="cgrid">
                {collections.slice(0, 4).map((c, i) => (
                  <CollectionCard key={c.id} collection={c} index={i} />
                ))}
              </div>
            </section>
          ) : null}
        </>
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
