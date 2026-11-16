"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Dropzone from "@/components/ui/Dropzone";
import Icon from "@/components/ui/Icon";
import PageHeader from "@/components/layout/PageHeader";
import DesignThumb from "@/components/designs/DesignThumb";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import { readImage } from "@/lib/image";
import { aiHealth, startTryOnJob, waitForJob, getJobImage } from "@/lib/ai/client";
import { useSignedUrl } from "@/hooks/useConceptImage";

export default function TryOnStudio() {
  const { projects } = useStore();
  const toast = useToast();
  const [id, setId] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [health, setHealth] = useState(null);
  const [job, setJob] = useState(null);
  const [result, setResult] = useState(null);
  const [showResult, setShowResult] = useState(true);

  // A try-on needs the finished outfit image, so only designs that have one are offered.
  const usable = projects.filter((p) => p.concepts && p.concepts[0] && (p.concepts[0].imagePath || p.concepts[0].image));
  const project = usable.find((p) => p.id === id);
  const concept = project && project.concepts[0];
  const garmentUrl = useSignedUrl(concept && concept.imagePath, concept && concept.image);

  useEffect(() => {
    if (id || !usable.length) return;
    const q = new URLSearchParams(window.location.search).get("d");
    setId(usable.find((p) => p.id === q) ? q : usable[0].id);
  }, [usable.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    aiHealth().then(setHealth);
  }, []);
  useEffect(() => {
    setResult(null);
    setJob(null);
  }, [id, photo]);
  useEffect(() => () => result && URL.revokeObjectURL(result), [result]);

  const recheck = async () => {
    setHealth(null);
    setHealth(await aiHealth());
  };

  const onFile = async (file) => {
    setBusy(true);
    try {
      setPhoto(await readImage(file, 1000));
    } catch (e) {
      toast("That image could not be read", "error");
    }
    setBusy(false);
  };

  const run = async () => {
    setJob({ state: "queued", progress: 0 });
    try {
      const jobId = await startTryOnJob({ person: photo.src, garment: garmentUrl });
      const final = await waitForJob(jobId, (j) => setJob(j));
      if (final.state === "error") throw new Error(final.error || "The try-on could not be finished.");
      setResult(URL.createObjectURL(await getJobImage(jobId)));
      setShowResult(true);
      setJob({ state: "done" });
    } catch (e) {
      setJob({ state: "error", error: e.message });
      toast(e.message || "The try-on failed", "error");
    }
  };

  const working = job && (job.state === "queued" || job.state === "running");
  const ready = !!(health && health.online && photo && project && garmentUrl);

  if (!usable.length) {
    return (
      <div className="pg">
        <PageHeader eyebrow="Try on" title="Virtual try-on" subtitle="See a finished design on your own photo." />
        <div className="empty">
          <div className="empty-art">
            <Icon name="camera" size={34} />
          </div>
          <h3>Finish an outfit first</h3>
          <p>Try-on uses the outfit image from one of your designs. Create a design and generate its outfit, then come back.</p>
          <div className="empty-actions">
            <Link href="/studio" className="btn btn-accent">
              New design
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pg tp-page">
      <PageHeader
        eyebrow="Try on"
        title="Virtual try-on"
        subtitle="See a finished design on your own photo. The result is an approximate preview, not a fit check."
      />
      <div className="vt">
        <div className="vt-stage-wrap">
          <div className={`vt-stage ${photo ? "has" : ""}`}>
            {photo && result && showResult ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="vt-photo" src={result} alt="Try-on result" draggable={false} />
                <span className="vt-tag vt-t2">Try-on</span>
              </>
            ) : photo ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="vt-photo" src={photo.src} alt="Your photo" draggable={false} />
                {result ? <span className="vt-tag vt-t1">Original</span> : null}
              </>
            ) : (
              <div className="vt-empty">
                <Icon name="camera" size={30} />
                <p>Upload a photo to start</p>
              </div>
            )}
          </div>
          {working ? (
            <p className="vt-help" role="status">
              Fitting the outfit{job.queuePosition > 1 ? `, ${job.queuePosition - 1} ahead` : ""}
              {job.progress ? `, ${Math.round(job.progress * 100)}%` : ""}. This can take a minute.
            </p>
          ) : null}
          {job && job.state === "error" ? (
            <p className="vt-help" role="alert">
              {job.error}
            </p>
          ) : null}
        </div>

        <aside className="vt-side">
          <h2 className="vt-h">Design</h2>
          <div className="vt-pick">
            {usable.map((p) => (
              <button key={p.id} className={p.id === id ? "on" : ""} onClick={() => setId(p.id)} aria-pressed={p.id === id}>
                <DesignThumb project={p} />
                <span>{p.name}</span>
              </button>
            ))}
          </div>

          <h2 className="vt-h">Your photo</h2>
          <Dropzone
            compact
            busy={busy}
            onFile={onFile}
            preview={photo ? photo.src : null}
            onClear={() => setPhoto(null)}
            title="Upload a full-length photo"
            hint="Front facing, plain background works best"
          />

          <div className="vt-ai">
            {!health ? (
              <p className="muted">Checking availability…</p>
            ) : !health.online ? (
              <>
                <p className="muted">Try-on is temporarily unavailable.</p>
                <button className="btn btn-ghost btn-sm" onClick={recheck}>
                  <Icon name="refresh" size={15} /> Check again
                </button>
              </>
            ) : !photo ? (
              <p className="muted">Upload your photo to continue.</p>
            ) : null}
            <button className="btn btn-dark" disabled={!ready || working} onClick={run}>
              <Icon name="camera" size={16} /> {working ? "Fitting…" : result ? "Generate again" : "Generate try-on"}
            </button>
            {result ? (
              <div className="vt-row">
                <button className="btn btn-ghost btn-sm" onClick={() => setShowResult((s) => !s)}>
                  {showResult ? "Show original" : "Show result"}
                </button>
                <a className="btn btn-ghost btn-sm" href={result} download="desoflow-try-on.png">
                  <Icon name="download" size={15} /> Download
                </a>
              </div>
            ) : null}
          </div>

          <p className="pv-note">
            <Icon name="info" size={16} /> Your photo is sent securely to generate the preview and is not stored by DesoFlow.
          </p>
        </aside>
      </div>
    </div>
  );
}
