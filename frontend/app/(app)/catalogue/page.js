"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import DesignThumb from "@/components/designs/DesignThumb";
import Modal from "@/components/ui/Modal";
import Icon from "@/components/ui/Icon";
import { CATALOGUE, TRIM_KINDS, PLACEMENT_LABELS, kindLabel, sourceUrl, itemImage } from "@/data/catalogue";
import { placementAvailable } from "@/lib/garment";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import { uid } from "@/lib/util";

export default function CataloguePage() {
  const { projects, updateProject } = useStore();
  const toast = useToast();
  const router = useRouter();
  const [kind, setKind] = useState("all");
  const [q, setQ] = useState("");
  const [use, setUse] = useState(null); // item being added
  const [target, setTarget] = useState(null);
  const [placement, setPlacement] = useState(null);

  const list = useMemo(
    () =>
      CATALOGUE.filter((c) => (kind === "all" ? true : c.kind === kind)).filter(
        (c) => !q.trim() || (c.name + " " + kindLabel(c.kind) + " " + c.note).toLowerCase().includes(q.trim().toLowerCase())
      ),
    [kind, q]
  );

  const colorOf = (it) => it.color;
  const target0 = use ? projects.find((p) => p.id === target) : null;
  const places = use && target0 ? use.placements.filter((p) => placementAvailable(target0.design, p)) : [];

  const openUse = (it) => {
    setUse(it);
    const first = projects[0] ? projects[0].id : null;
    setTarget(first);
    setPlacement(null);
  };

  const apply = () => {
    if (!use || !target0 || !places.length) return;
    const pl = places.includes(placement) ? placement : places[0];
    const trim = { id: uid(), itemId: use.id, placement: pl, color: colorOf(use) };
    updateProject(target0.id, (p) => {
      const design = { ...p.design, trims: [...p.design.trims.filter((t) => t.placement !== pl), trim] };
      return {
        design,
        stage: "canvas",
        versions: [...p.versions.slice(-29), { id: uid(), label: `Added ${use.name.toLowerCase()}`, design, at: Date.now() }],
      };
    });
    toast(`Added to “${target0.name}”`);
    setUse(null);
    router.push(`/studio/${target0.id}`);
  };

  return (
    <div className="pg">
      <PageHeader
        eyebrow="Library"
        title="Embellishment catalogue"
        subtitle={`${CATALOGUE.length} real trims from Embroidery Material, with live prices. Add any of them to a design, then buy it from the seller.`}
      />

      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search embellishments" aria-label="Search embellishments" />
        </label>
      </div>
      <div className="chips" role="tablist" aria-label="Type">
        {[{ id: "all", label: "All" }, ...TRIM_KINDS].map((k) => (
          <button key={k.id} role="tab" aria-selected={kind === k.id} className={kind === k.id ? "on" : ""} onClick={() => setKind(k.id)}>
            {k.label}
          </button>
        ))}
      </div>

      {list.length ? (
        <div className="catgrid">
          {list.map((it, i) => (
            <article className="cat" key={it.id} style={{ "--i": i }}>
              <div className="cat-photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={itemImage(it, 520)} alt={it.name} loading="lazy" />
              </div>
              <div className="cat-body">
                <div className="cat-top">
                  <span className="kind">{kindLabel(it.kind)}</span>
                </div>
                <h3>{it.name}</h3>
                <p className="cat-price">
                  <b>₹{it.price}</b> <span>{it.unit}</span>
                </p>
                <div className="cat-foot">
                  <button className="btn btn-dark btn-sm" onClick={() => openUse(it)}>
                    <Icon name="plus" size={16} stroke={2.4} /> Use in a design
                  </button>
                  <a
                    href={sourceUrl(it)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-ghost btn-sm"
                    title="Open this product on Embroidery Material"
                  >
                    Buy <Icon name="external" size={15} />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty">
          <div className="empty-art">
            <Icon name="search" size={34} />
          </div>
          <h3>Nothing matches</h3>
          <p>Try another search or type.</p>
        </div>
      )}

      <Modal
        open={!!use}
        onClose={() => setUse(null)}
        title={use ? `Use “${use.name}”` : ""}
        subtitle="Pick a design and where it should go."
        size="lg"
        footer={
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => setUse(null)}>
              Cancel
            </button>
            <button className="btn btn-accent btn-sm" onClick={apply} disabled={!target0 || !places.length}>
              Add and open canvas
            </button>
          </>
        }
      >
        {projects.length ? (
          <>
            <p className="lbl">Design</p>
            <div className="pick-grid pick-sm">
              {projects.map((p) => (
                <button
                  key={p.id}
                  className={`pick ${target === p.id ? "on" : ""}`}
                  onClick={() => setTarget(p.id)}
                  aria-pressed={target === p.id}
                >
                  <div className="pick-stage">
                    <DesignThumb project={p} />
                  </div>
                  <b>{p.name}</b>
                </button>
              ))}
            </div>
            <p className="lbl">Placement</p>
            <div className="chips">
              {use &&
                use.placements.map((p) => {
                  const ok = target0 ? placementAvailable(target0.design, p) : false;
                  return (
                    <button
                      key={p}
                      disabled={!ok}
                      className={(placement || places[0]) === p ? "on" : ""}
                      onClick={() => setPlacement(p)}
                      title={ok ? "" : "Not available on this design"}
                    >
                      {PLACEMENT_LABELS[p]}
                    </button>
                  );
                })}
            </div>
            {target0 && !places.length ? <p className="muted">This item cannot be placed on the selected design.</p> : null}
          </>
        ) : (
          <div className="empty empty-sm">
            <h3>You need a design first</h3>
            <p>Create a design, then come back to add embellishments.</p>
            <Link href="/studio" className="btn btn-accent">
              Start a design
            </Link>
          </div>
        )}
      </Modal>
    </div>
  );
}
