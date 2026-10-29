"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Logo from "@/components/brand/Logo";
import ThemeToggle from "@/components/layout/ThemeToggle";
import Icon from "@/components/ui/Icon";
import { navLinks, routes } from "@/content/site";
import { useStore } from "@/lib/store";

export default function Navbar() {
  const { user, ready } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className={`nv ${scrolled ? "nv-scrolled" : ""} ${open ? "nv-open" : ""}`}>
      <div className="wrap nv-in">
        <Logo href="/" />
        <nav className="nv-links" aria-label="Primary">
          {navLinks.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)}>
              {l.label}
            </a>
          ))}
        </nav>
        <div className="nv-actions">
          <ThemeToggle />
          {ready && user ? (
            <Link href="/dashboard" className="btn btn-dark btn-sm">
              Open studio
            </Link>
          ) : (
            <>
              <Link href={routes.signIn} className="btn btn-quiet btn-sm nv-signin">
                Sign in
              </Link>
              <Link href={routes.signUp} className="btn btn-dark btn-sm">
                Get started
              </Link>
            </>
          )}
          <button
            className="icon-btn nv-burger"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            <Icon name={open ? "close" : "menu"} />
          </button>
        </div>
      </div>
      <div className="nv-sheet">
        {navLinks.map((l) => (
          <a key={l.href} href={l.href} onClick={() => setOpen(false)}>
            {l.label}
          </a>
        ))}
        {!user ? (
          <Link href={routes.signIn} onClick={() => setOpen(false)}>
            Sign in
          </Link>
        ) : null}
      </div>
    </header>
  );
}
