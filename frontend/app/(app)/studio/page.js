"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Stepper from "@/components/studio/Stepper";
import GeneratingOverlay from "@/components/studio/GeneratingOverlay";
import OutfitImage from "@/components/studio/OutfitImage";
import Dropzone from "@/components/ui/Dropzone";
import Icon from "@/components/ui/Icon";
import { LogoMark } from "@/components/brand/Logo";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { useStore } from "@/lib/store";
import { uploadFile, dataUrlToBlob } from "@/lib/supabase";
import { friendlyError } from "@/lib/util";
import { useToast } from "@/components/ui/Toast";
import { FABRIC_LIBRARY, libraryFabric, libraryThumb, fabricName } from "@/lib/fabrics";
import { readImage } from "@/lib/image";
import { DEFAULT_DESIGN } from "@/lib/garment";
import { OCCASIONS, STYLE_IDEAS, GENERATION_STEPS, generateConcepts, delay } from "@/lib/ai/concepts";
import { submitOutfitJob } from "@/lib/ai/client";

export default function NewDesignPage() {
  const { createProject, updateProject, user } = useStore();
  const toast = useToast();
  const router = useRouter();

  const [step, setStep] = useState("fabric");
  const [fabric, setFabric] = useState(null);
  const [libId, setLibId] = useState(null);
  const [reading, setReading] = useState(false);
  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [occasion, setOccasion] = useState("festive");
  const [ref, setRef] = useState(null);
  const [gen, setGen] = useState(-1);

  const onFabricFile = async (file) => {
    if (file.size > 10 * 1024 * 1024) return toast("That photo is over 10 MB. Please pick a smaller one.", "error");
    setReading(true);
    try {
      const img = await readImage(file, 720);
      setFabric({ kind: "image", src: img.src, avg: img.avg, name: "Your fabric" });
      setLibId(null);
    } catch (e) {
      toast("Could not read that image. Try a JPG or PNG.", "error");
    }
    setReading(false);
  };

  const pickLibrary = (f) => {
    setFabric(libraryFabric(f));
    setLibId(f.id);
  };

  const onRefFile = async (file) => {
    try {
      const img = await readImage(file, 480, 0.7);
      setRef(img.src);
    } catch (e) {
      toast("Could not read that image.", "error");
    }
  };

  const generate = async () => {
    setGen(0);
    try {
      for (let i = 0; i < GENERATION_STEPS.length - 1; i++) {
        setGen(i);
        await delay(450);
      }
      const concepts = generateConcepts({ prompt, occasion, fabric, seed: 1 });

      // Hand the fabric to the AI backend. This only submits the job (a second or two);
      // the studio picks it up and shows progress while the image is generated.
      setGen(GENERATION_STEPS.length - 1);
      const job = await submitOutfitJob({ design: concepts[0].design, fabric, prompt, occasion, seed: 1, reference: ref });
      concepts[0] = { ...concepts[0], job };
      const id = await createProject({
        name: name.trim() || "Untitled design",
        fabric,
        prompt,
        occasion,
        refImage: ref,
        concepts,
        design: concepts[0].design,
        stage: "concepts",
        versions: [],
      });
      // keep the inspiration photo with the design so "Generate again" can use it too
      if (ref && user) {
        try {
          const refPath = `${user.id}/${id}/reference.jpg`;
          await uploadFile("references", refPath, dataUrlToBlob(ref), { contentType: "image/jpeg" });
          await updateProject(id, { concepts: [{ ...concepts[0], refPath }, ...concepts.slice(1)] });
        } catch (e) {
          console.warn("Reference photo not saved", e);
        }
      }
      router.push(`/studio/${id}`);
    } catch (e) {
      setGen(-1);
      toast(friendlyError(e, "Could not create the design. Please try again."), "error");
    }
  };

  const previewDesign = { ...DEFAULT_DESIGN, trims: [] };
  const previewFabric = fabric || { kind: "flat", color: "#d9dde5", avg: "#d9dde5" };
  const canNext = !!fabric;

  return (
    <div className="ws ws-new">
      <header className="tb">
        <div className="tb-left">
          <Link href="/dashboard" className="icon-btn" aria-label="Back to dashboard" title="Back to dashboard">
            <Icon name="left" />
          </Link>
          <span className="tb-mark" aria-hidden="true">
            <LogoMark size={26} />
          </span>
          <span className="tb-div" aria-hidden="true" />
          <span className="tb-name">New design</span>
        </div>
        <Stepper
          current={step}
          onGo={(s) => (s === "fabric" || (s === "inspiration" && canNext) ? setStep(s) : null)}
          locked={["concepts", "canvas", "preview"]}
        />
        <div className="tb-right">
          <ThemeToggle />
        </div>
      </header>

      <div className="nw">
        <section className="nw-panel panel" key={step}>
          <div className="nw-scroll">
            {step === "fabric" ? (
              <>
                <p className="kicker">Step 1 of 5</p>
                <h1>Choose your fabric</h1>
                <p className="nw-lead">
                  Upload a flat photo of your unstitched fabric in daylight, or start from the fabric library. The outfit is designed around
                  it.
                </p>

                <Dropzone
                  onFile={onFabricFile}
                  busy={reading}
                  preview={fabric && !libId ? fabric.src : null}
                  onClear={() => setFabric(null)}
                  title="Drop your fabric photo here"
                />

                <p className="lbl">Or pick from the fabric library</p>
                <div className="fabs" role="group" aria-label="Fabric library">
                  {FABRIC_LIBRARY.map((f) => (
                    <button
                      key={f.id}
                      className={`fabs-i ${libId === f.id ? "on" : ""}`}
                      onClick={() => pickLibrary(f)}
                      aria-label={f.name}
                      aria-pressed={libId === f.id}
                      title={f.name}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={libraryThumb(f)} alt="" loading="lazy" />
                    </button>
                  ))}
                </div>

                <div className="fld nw-name">
                  <label htmlFor="nm">Design name (optional)</label>
                  <div className="fld-box">
                    <input id="nm" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Eid suit" maxLength={40} />
                  </div>
                </div>
              </>
            ) : (
              <>
                <p className="kicker">Step 2 of 5</p>
                <h1>What do you have in mind?</h1>
                <p className="nw-lead">Describe the look in your own words, or pick an idea. A reference photo is optional.</p>

                <div className="fld">
                  <label htmlFor="pr">Inspiration</label>
                  <div className="fld-box fld-area">
                    <textarea
                      id="pr"
                      rows={4}
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      placeholder="e.g. Festive suit with a pearl neckline and golden tassels on the hem"
                      maxLength={280}
                    />
                  </div>
                  <small className="count">{prompt.length}/280</small>
                </div>

                <div className="ideas">
                  {STYLE_IDEAS.map((s) => (
                    <button key={s} onClick={() => setPrompt(s)}>
                      {s}
                    </button>
                  ))}
                </div>

                <p className="lbl">Occasion</p>
                <div className="seg seg-lg" role="radiogroup" aria-label="Occasion">
                  {OCCASIONS.map((o) => (
                    <button
                      key={o.id}
                      role="radio"
                      aria-checked={occasion === o.id}
                      className={occasion === o.id ? "on" : ""}
                      onClick={() => setOccasion(o.id)}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>

                <p className="lbl">Reference photo (optional)</p>
                <Dropzone
                  compact
                  onFile={onRefFile}
                  preview={ref}
                  onClear={() => setRef(null)}
                  title="Add a reference photo"
                  hint="From social media or a lookbook"
                />
              </>
            )}
          </div>

          <div className="nw-actions">
            {step === "fabric" ? (
              <>
                <span className="muted nw-hint">
                  {canNext ? fabricName(fabric) + " selected" : "Choose or upload a fabric to continue."}
                </span>
                <button className="btn btn-dark" disabled={!canNext} onClick={() => setStep("inspiration")}>
                  Continue
                </button>
              </>
            ) : (
              <>
                <button className="btn btn-ghost" onClick={() => setStep("fabric")}>
                  Back
                </button>
                <button className="btn btn-dark" onClick={generate}>
                  Generate outfit
                </button>
              </>
            )}
          </div>
        </section>

        <section className="nw-stage" aria-label="Live preview">
          <div className="cv-frame-label">
            <Icon name="grid" size={13} /> Preview
          </div>
          <div className="cv-board nw-board">
            <OutfitImage fabric={fabric} alt="Your fabric" />
          </div>
          <div className="nw-meta panel">
            {fabric && fabric.src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="nw-sw" src={fabric.src} alt="" />
            ) : (
              <span className="nw-sw" />
            )}
            <div>
              <b>{fabric ? fabricName(fabric) : "No fabric yet"}</b>
              <small>{fabric && fabric.avg ? `Main colour ${fabric.avg.toUpperCase()}` : "Upload to detect the main colour"}</small>
            </div>
          </div>
        </section>
      </div>

      {gen >= 0 ? <GeneratingOverlay steps={GENERATION_STEPS} index={gen} /> : null}
    </div>
  );
}
