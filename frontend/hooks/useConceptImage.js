"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase, uploadFile } from "@/lib/supabase";
import { getJobImage, submitOutfitJob, submitEditJob, waitForJob } from "@/lib/ai/client";
import { designChanges } from "@/lib/ai/designDiff";

const ACTIVE = ["queued", "running"];

// The customer's inspiration photo, when they added one, as a short-lived link the AI request can read.
async function referenceUrl(concept) {
  if (!concept || !concept.refPath) return null;
  const { data } = await supabase.storage.from("references").createSignedUrl(concept.refPath, 600);
  return (data && data.signedUrl) || null;
}

// ── signed image links ───────────────────────────────────────────────────────
// A list of designs needs many private image links at once. They are cached and requested in ONE
// batch per tick, so a page of 20 thumbnails costs one request instead of 20.
const SIGN_SECONDS = 3600;
const signed = new Map(); // path -> { url, until }
let pending = null; // paths waiting for the next batch: path -> resolvers

const cachedUrl = (path) => {
  const hit = signed.get(path);
  return hit && hit.until > Date.now() + 60_000 ? hit.url : null;
};

async function flush(batch) {
  const paths = [...batch.keys()];
  let rows = [];
  try {
    const { data } = await supabase.storage.from("references").createSignedUrls(paths, SIGN_SECONDS);
    rows = data || [];
  } catch (e) {
    console.warn("Could not sign image links", e);
  }
  const byPath = new Map(rows.map((r) => [r.path, r.signedUrl]));
  for (const [path, resolvers] of batch) {
    const url = byPath.get(path) || null;
    if (url) signed.set(path, { url, until: Date.now() + SIGN_SECONDS * 1000 });
    resolvers.forEach((resolve) => resolve(url));
  }
}

function signedUrl(path) {
  const hit = cachedUrl(path);
  if (hit) return Promise.resolve(hit);
  if (!pending) {
    const batch = (pending = new Map());
    setTimeout(() => {
      pending = null;
      flush(batch);
    }, 0);
  }
  return new Promise((resolve) => {
    if (!pending.has(path)) pending.set(path, []);
    pending.get(path).push(resolve);
  });
}

// A usable link for a stored image path (the link saved with the design expires, so it is re-signed).
export function useSignedUrl(path, fallback = null) {
  const [url, setUrl] = useState(() => (path && cachedUrl(path)) || fallback);
  useEffect(() => {
    if (!path) return setUrl(fallback);
    let off = false;
    const hit = cachedUrl(path);
    if (hit) setUrl(hit);
    else
      signedUrl(path).then((next) => {
        if (!off && next) setUrl(next);
      });
    return () => {
      off = true;
    };
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
  return url;
}

/**
 * Owns the lifecycle of the AI outfit image for a project's concept:
 * start a job, poll it, store the finished PNG in Supabase, and expose a simple status.
 * The job id lives on the concept, so a reload or a new session resumes polling.
 */
export function useConceptImage({ project, user, updateProject }) {
  const concept = project && project.concepts && project.concepts[0];
  const job = concept && concept.job;
  const [live, setLive] = useState(null);
  const polling = useRef(null);
  const latest = useRef(project);
  const urlRef = useRef(null);
  latest.current = project;

  const patchConcept = useCallback(
    (patch) => {
      const p = latest.current;
      const c = p.concepts[0];
      return updateProject(p.id, { concepts: [{ ...c, ...patch }, ...p.concepts.slice(1)] });
    },
    [updateProject]
  );

  useEffect(() => {
    if (!job || !job.id || !ACTIVE.includes(job.state) || polling.current === job.id) return;
    polling.current = job.id;
    const ctl = new AbortController();
    (async () => {
      try {
        const final = await waitForJob(job.id, (j) => setLive(j), { signal: ctl.signal });
        if (final.state === "error") {
          await patchConcept({ job: { id: job.id, state: "error", error: final.error || "The AI could not finish this image." } });
          return;
        }
        const blob = await getJobImage(job.id);
        const path = `${user.id}/${latest.current.id}/concept-${job.id}.png`;
        const url = await uploadFile("references", path, blob, { contentType: "image/png" });
        const c = latest.current.concepts[0];
        const renders = [...(c.renders || []), { path, at: Date.now(), label: c.target ? "Edited render" : "First render" }].slice(-8);
        await patchConcept({
          image: url,
          imagePath: path,
          renders,
          rendered: c.target || c.design,
          target: null,
          job: { id: job.id, state: "done" },
        });
      } catch (e) {
        if (e.name !== "AbortError")
          await patchConcept({
            job: { id: job.id, state: "error", error: e.message || "Lost connection to the AI studio. Please try again." },
          });
      } finally {
        polling.current = null;
        setLive(null);
      }
    })();
    return () => {
      ctl.abort();
      polling.current = null;
    };
  }, [job && job.id, job && job.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = useCallback(
    async ({ prompt, occasion, seed } = {}) => {
      const p = latest.current;
      const job = await submitOutfitJob({
        design: p.concepts[0].design,
        fabric: p.fabric,
        prompt: prompt ?? p.prompt,
        occasion: occasion ?? p.occasion,
        seed: seed ?? p.seed,
        reference: await referenceUrl(p.concepts[0]),
      });
      setLive(null);
      await patchConcept({ job });
    },
    [patchConcept]
  );

  const imageUrl = useSignedUrl(concept && concept.imagePath, concept && concept.image);
  const state = job ? job.state : "none";

  // Everything changed on the canvas since the last AI render, in plain words.
  const changes = concept && project ? designChanges(concept.rendered || concept.design, project.design) : [];

  // Applies ALL pending canvas edits in a single AI job (edits the last render, or starts from the fabric if there is none).
  const render = useCallback(async () => {
    const p = latest.current;
    const c = p.concepts[0];
    const list = designChanges(c.rendered || c.design, p.design).map((x) => x.text);
    const src = urlRef.current || c.image;
    const job = src
      ? await submitEditJob({ imageSrc: src, changes: list, prompt: p.prompt, seed: Math.floor(Math.random() * 1e6) })
      : await submitOutfitJob({
          design: p.design,
          fabric: p.fabric,
          prompt: p.prompt,
          occasion: p.occasion,
          seed: Math.floor(Math.random() * 1e6),
          reference: await referenceUrl(c),
        });
    setLive(null);
    await patchConcept({ job, target: p.design });
  }, [patchConcept]);

  // A different take on the whole outfit, rebuilt from the fabric and the current design.
  const again = useCallback(async () => {
    const p = latest.current;
    const job = await submitOutfitJob({
      design: p.design,
      fabric: p.fabric,
      prompt: p.prompt,
      occasion: p.occasion,
      seed: Math.floor(Math.random() * 1e6),
      reference: await referenceUrl(p.concepts[0]),
    });
    setLive(null);
    await patchConcept({ job, target: p.design });
  }, [patchConcept]);

  urlRef.current = imageUrl;
  return {
    concept,
    imageUrl,
    state,
    live,
    error: job && job.error,
    working: ACTIVE.includes(state),
    changes,
    start,
    render,
    again,
  };
}
