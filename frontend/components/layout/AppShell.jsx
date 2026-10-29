"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Logo, { LogoMark } from "@/components/brand/Logo";
import BrandLoader from "@/components/brand/BrandLoader";
import ThemeToggle from "@/components/layout/ThemeToggle";
import OnboardingGuide from "@/components/onboarding/OnboardingGuide";
import Icon from "@/components/ui/Icon";
import { useStore } from "@/lib/store";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: "home" },
  { href: "/designs", label: "My designs", icon: "grid", count: "designs" },
  { href: "/collections", label: "Collections", icon: "folder", count: "collections" },
  { href: "/catalogue", label: "Catalogue", icon: "gem" },
  { href: "/tryon", label: "Try on", icon: "camera" },
];

const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("") || "D";

export default function AppShell({ children }) {
  const { ready, user, logout, projects, collections, completeOnboarding } = useStore();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false); // mobile drawer
  const [slim, setSlim] = useState(false);
  const [menu, setMenu] = useState(false);
  const [tour, setTour] = useState(false);
  const foot = useRef(null);

  useEffect(() => {
    if (ready && !user) router.replace(`/login?next=${encodeURIComponent(path)}`);
  }, [ready, user, router, path]);

  useEffect(() => {
    setOpen(false);
    setMenu(false);
  }, [path]);

  useEffect(() => {
    try {
      setSlim(localStorage.getItem("desoflow.sb") === "slim");
    } catch (e) {}
  }, []);

  // first sign-in: open the guide once. The flag lives on the account and in this browser.
  useEffect(() => {
    if (!ready || !user || user.onboarded) return;
    let seen = false;
    try {
      seen = localStorage.getItem(`desoflow.tour.${user.id}`) === "1";
    } catch (e) {}
    if (!seen) setTour(true);
  }, [ready, user]);

  useEffect(() => {
    const open = () => setTour(true);
    window.addEventListener("desoflow:tour", open);
    return () => window.removeEventListener("desoflow:tour", open);
  }, []);

  const closeTour = () => {
    setTour(false);
    if (user) {
      try {
        localStorage.setItem(`desoflow.tour.${user.id}`, "1");
      } catch (e) {}
      if (!user.onboarded) completeOnboarding();
    }
  };

  useEffect(() => {
    if (!menu) return;
    const close = (e) => foot.current && !foot.current.contains(e.target) && setMenu(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  const toggle = () =>
    setSlim((v) => {
      try {
        localStorage.setItem("desoflow.sb", v ? "full" : "slim");
      } catch (e) {}
      return !v;
    });

  if (!ready || !user) return <BrandLoader label={ready ? "Redirecting to sign in" : "Loading your studio"} />;

  const inStudio = path === "/studio" || path.startsWith("/studio/");
  if (inStudio) {
    return (
      <>
        {children}
        <OnboardingGuide open={tour} onClose={closeTour} />
      </>
    );
  }

  const active = (href) => path === href || path.startsWith(href + "/");
  const counts = { designs: projects.length, collections: collections.length };

  return (
    <div className={`shell ${slim ? "shell-slim" : ""} ${open ? "shell-open" : ""}`}>
      <aside className="sb" aria-label="Sidebar">
        <div className="sb-top">
          {slim ? (
            <Link href="/dashboard" className="logo" aria-label="DesoFlow home">
              <LogoMark size={32} />
            </Link>
          ) : (
            <Logo href="/dashboard" />
          )}
          <button
            className="icon-btn sb-toggle"
            onClick={toggle}
            aria-label={slim ? "Expand sidebar" : "Collapse sidebar"}
            title={slim ? "Expand sidebar" : "Collapse sidebar"}
          >
            <Icon name="sidebar" size={18} />
          </button>
          <button className="icon-btn sb-close" onClick={() => setOpen(false)} aria-label="Close menu">
            <Icon name="close" />
          </button>
        </div>

        <Link href="/studio" className="btn btn-dark sb-new" title="New design">
          <Icon name="plus" size={18} stroke={2.4} />
          <span className="sb-label">New design</span>
        </Link>

        <nav className="sb-nav" aria-label="App">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`sb-link ${active(n.href) ? "on" : ""}`}
              title={n.label}
              aria-current={active(n.href) ? "page" : undefined}
            >
              <Icon name={n.icon} size={19} />
              <span className="sb-label">{n.label}</span>
              {n.count && counts[n.count] ? <em className="sb-count sb-label">{counts[n.count]}</em> : null}
            </Link>
          ))}
        </nav>

        <div className="sb-foot" ref={foot}>
          <div className="sb-tools">
            <button className="sb-tool" onClick={() => setTour(true)} title="Open the getting started guide">
              <Icon name="help" size={18} />
              <span className="sb-label">Help and guide</span>
            </button>
            <ThemeToggle />
          </div>
          {menu ? (
            <div className="sb-menu" role="menu">
              <Link href="/settings" role="menuitem">
                <Icon name="settings" size={17} /> Settings
              </Link>
              <button
                role="menuitem"
                className="sb-menu-out"
                onClick={async () => {
                  await logout();
                  router.push("/");
                }}
              >
                <Icon name="logout" size={17} /> Sign out
              </button>
            </div>
          ) : null}
          <button className={`sb-user ${menu ? "open" : ""}`} onClick={() => setMenu((v) => !v)} aria-haspopup="menu" aria-expanded={menu}>
            <span className="sb-av">{initials(user.name)}</span>
            <span className="sb-who sb-label">
              <b>{user.name}</b>
              <small>{user.email}</small>
            </span>
            <Icon name="more" size={18} className="sb-more sb-label" />
          </button>
        </div>
      </aside>

      <div className="sb-scrim" onClick={() => setOpen(false)} />

      <div className="shell-main">
        <div className="mbar">
          <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Open menu">
            <Icon name="menu" />
          </button>
          <Logo href="/dashboard" size={28} />
          <ThemeToggle />
        </div>
        {children}
      </div>

      <OnboardingGuide open={tour} onClose={closeTour} />
    </div>
  );
}
