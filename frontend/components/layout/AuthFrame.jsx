"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Logo from "@/components/brand/Logo";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { useStore } from "@/lib/store";
import { photo } from "@/data/media";

const points = [
  "Upload the fabric you already own",
  "Describe the look or add a reference photo",
  "Refine it on the canvas, then try it on",
];

// Sign in / sign up shell. If a session already exists the visitor is told so and
// chooses what to do, instead of being silently redirected past the page they asked for.
function SignedInNotice() {
  const { user, logout } = useStore();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <div className="au-done">
      <h1 className="au-title">You are already signed in</h1>
      <p className="au-sub">
        Signed in as <b>{user.email}</b>. Continue to your workspace, or sign out to use a different account.
      </p>
      <Link href="/dashboard" className="btn btn-dark btn-lg au-submit">
        Continue to dashboard
      </Link>
      <button
        className="btn btn-ghost btn-lg au-submit"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await logout();
          router.refresh();
          setBusy(false);
        }}
      >
        {busy ? "Signing out…" : "Sign out and switch account"}
      </button>
    </div>
  );
}

export default function AuthFrame({ children }) {
  const { ready, user } = useStore();

  return (
    <div className="au">
      <div className="au-form">
        <div className="au-top">
          <Logo href="/" />
          <ThemeToggle />
        </div>
        <div className="au-card">{ready && user ? <SignedInNotice /> : children}</div>
        <Link href="/" className="au-back">
          &larr; Back to home
        </Link>
      </div>

      <aside className="au-side" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo.modelWall(1100)} alt="" />
        <div className="au-shade" />
        <div className="au-side-in">
          <h2>Design it before you stitch it.</h2>
          <ul>
            {points.map((p, i) => (
              <li key={p}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {p}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
