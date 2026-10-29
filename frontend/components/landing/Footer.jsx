"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Logo from "@/components/brand/Logo";
import { footerColumns, socials } from "@/content/site";
import { photoCredit } from "@/data/media";
import { supabase } from "@/lib/supabase";

const word = "DesoFlow".split("");

export default function Footer() {
  const wordRef = useRef(null);
  const [wordIn, setWordIn] = useState(false);
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle"); // idle | error | busy | done | failed

  useEffect(() => {
    const el = wordRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setWordIn(true);
          io.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return setState("error");
    setState("busy");
    // Needs the `subscribers` table from supabase/schema.sql. A duplicate email counts as success.
    const { error } = await supabase.from("subscribers").insert({ email: value });
    setState(!error || error.code === "23505" ? "done" : "failed");
  };

  return (
    <footer className="footer">
      <div className="wrap">
        <div className="ft-top">
          <div className="ft-brand">
            <Logo href="/" light />
            <p className="ft-tag">AI-assisted fashion design for unstitched fabric. Visualise it, refine it, preview it, then stitch it.</p>

            <form className="ft-news" onSubmit={submit} noValidate>
              <label htmlFor="ft-email" className="ft-news-h">
                Get product updates
              </label>
              <div className={`ft-field ${state === "error" || state === "failed" ? "err" : ""}`}>
                <input
                  id="ft-email"
                  type="email"
                  placeholder="you@email.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (state !== "idle") setState("idle");
                  }}
                  aria-invalid={state === "error"}
                />
                <button type="submit" className="btn btn-accent btn-sm" disabled={state === "busy"}>
                  {state === "busy" ? "Saving…" : "Notify me"}
                </button>
              </div>
              <p className="ft-news-msg" aria-live="polite">
                {state === "done"
                  ? "Thank you. You are on the list."
                  : state === "error"
                    ? "Please enter a valid email address."
                    : state === "failed"
                      ? "Could not save that right now. Please try again later."
                      : "No spam. Only launch news."}
              </p>
            </form>

            {socials.length ? (
              <div className="ft-social">
                {socials.map((s) => (
                  <a key={s.name} href={s.href} className="ft-pill" target="_blank" rel="noopener noreferrer">
                    {s.name}
                    <span aria-hidden="true">↗</span>
                  </a>
                ))}
              </div>
            ) : null}
          </div>

          <nav className="ft-cols" aria-label="Footer">
            {footerColumns.map((c) => (
              <div className="ft-col" key={c.h}>
                <h4>{c.h}</h4>
                <ul>
                  {c.links.map(([label, href]) => (
                    <li key={label}>
                      <Link href={href}>{label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="ft-mid">
          <span />
          <button className="to-top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label="Back to top">
            Back to top <span aria-hidden="true">↑</span>
          </button>
        </div>

        <div className={`ft-word ${wordIn ? "in" : ""}`} ref={wordRef} aria-hidden="true">
          {word.map((ch, i) => (
            <span key={i} style={{ "--i": i }}>
              {ch}
            </span>
          ))}
        </div>

        <div className="ft-bottom">
          <p>© {new Date().getFullYear()} DesoFlow. All rights reserved.</p>
          <p>
            AI renders and try-on previews are approximate and do not guarantee the exact appearance or fit of the final garment.{" "}
            {photoCredit}.
          </p>
        </div>
      </div>
    </footer>
  );
}
