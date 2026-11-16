"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import ConfirmModal from "@/components/ui/ConfirmModal";
import Field from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import { downloadBlob } from "@/lib/image";

export default function SettingsPage() {
  const { user, updateUser, projects, collections, clearAll, logout } = useStore();
  const toast = useToast();
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [err, setErr] = useState({});
  const [clear, setClear] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    const er = {};
    if (name.trim().length < 2) er.name = "Please enter your name.";
    setErr(er);
    if (Object.keys(er).length) return;
    await updateUser({ name: name.trim() });
    toast("Profile updated");
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), projects, collections }, null, 2)], {
      type: "application/json",
    });
    downloadBlob(blob, "desoflow-backup.json");
    toast("Backup downloaded");
  };

  return (
    <div className="pg pg-narrow">
      <PageHeader eyebrow="Account" title="Settings" subtitle="Your profile, appearance and data." />

      <section className="card-s">
        <h2>Profile</h2>
        <form onSubmit={save} noValidate className="au-fields">
          <Field id="s-name" label="Full name" value={name} onChange={(e) => setName(e.target.value)} error={err.name} />
          <Field id="s-email" label="Email" type="email" value={user.email} readOnly hint="Your sign-in email cannot be changed here." />
          <div>
            <button className="btn btn-dark btn-sm">Save changes</button>
          </div>
        </form>
      </section>

      <section className="card-s">
        <h2>Appearance and guide</h2>
        <div className="set-row">
          <div>
            <b>Theme</b>
            <p className="muted">Switch between light and dark mode.</p>
          </div>
          <ThemeToggle />
        </div>
        <div className="set-row">
          <div>
            <b>Getting started guide</b>
            <p className="muted">Replay the walkthrough of how DesoFlow works.</p>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => window.dispatchEvent(new Event("desoflow:tour"))}>
            <Icon name="help" size={16} /> Open guide
          </button>
        </div>
      </section>

      <section className="card-s">
        <h2>Your data</h2>
        <p className="muted">
          You have <b>{projects.length}</b> design{projects.length === 1 ? "" : "s"} and <b>{collections.length}</b> collection
          {collections.length === 1 ? "" : "s"} stored in your account.
        </p>
        <div className="row-actions">
          <button className="btn btn-ghost btn-sm" onClick={exportData}>
            <Icon name="download" size={16} /> Download backup
          </button>
          <button className="btn btn-ghost btn-sm btn-icon-danger" onClick={() => setClear(true)}>
            <Icon name="trash" size={16} /> Delete all designs
          </button>
        </div>
      </section>

      <section className="card-s">
        <h2>About DesoFlow</h2>
        <ul className="plain">
          <li>DesoFlow is a design visualisation tool. It does not replace professional tailoring or provide stitching measurements.</li>
          <li>The try-on is an approximate preview and does not guarantee the exact appearance or fit of the final garment.</li>
          <li>Photos used in try-on stay in your browser and are never uploaded.</li>
        </ul>
      </section>

      <section className="card-s">
        <h2>Session</h2>
        <button
          className="btn btn-dark btn-sm"
          onClick={async () => {
            await logout();
            router.push("/");
          }}
        >
          <Icon name="logout" size={16} /> Sign out
        </button>
      </section>

      <ConfirmModal
        open={clear}
        onClose={() => setClear(false)}
        title="Delete all designs and collections?"
        text="Everything in your account will be removed. Download a backup first if you want to keep it."
        confirmLabel="Delete everything"
        onConfirm={() => {
          clearAll();
          toast("All designs deleted", "info");
        }}
      />
    </div>
  );
}
