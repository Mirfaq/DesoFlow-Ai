"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Field from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import { useStore } from "@/lib/store";

export default function SignupPage() {
  const { signup } = useStore();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [sent, setSent] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setAuthError("");
    const er = {};
    if (form.name.trim().length < 2) er.name = "Please enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) er.email = "Enter a valid email address.";
    if (form.password.length < 6) er.password = "Use at least 6 characters.";
    setErrors(er);
    if (Object.keys(er).length) return;

    setBusy(true);
    try {
      const data = await signup({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      // When email confirmation is switched on in Supabase there is no session yet.
      if (data && data.session) router.push("/dashboard");
      else {
        setSent(true);
        setBusy(false);
      }
    } catch (err) {
      setAuthError(err.message || "Could not create your account. Try a different email.");
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="au-done">
        <span className="au-done-ic">
          <Icon name="check" size={26} stroke={2.4} />
        </span>
        <h1 className="au-title">Check your inbox</h1>
        <p className="au-sub">
          We sent a confirmation link to <b>{form.email.trim()}</b>. Open it to activate your account, then sign in.
        </p>
        <Link href="/login" className="btn btn-dark btn-lg au-submit">
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="au-title">Create your account</h1>
      <p className="au-sub">Start designing with your own fabric in a minute.</p>

      {authError ? (
        <p className="au-err" role="alert">
          {authError}
        </p>
      ) : null}

      <form onSubmit={submit} noValidate className="au-fields">
        <Field
          id="name"
          label="Full name"
          placeholder="Your name"
          value={form.name}
          onChange={set("name")}
          error={errors.name}
          autoComplete="name"
        />
        <Field
          id="email"
          label="Email"
          type="email"
          placeholder="you@email.com"
          value={form.email}
          onChange={set("email")}
          error={errors.email}
          autoComplete="email"
        />
        <Field
          id="password"
          label="Password"
          type="password"
          placeholder="At least 6 characters"
          value={form.password}
          onChange={set("password")}
          error={errors.password}
          autoComplete="new-password"
        />
        <button className="btn btn-dark btn-lg au-submit" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>

      <p className="au-switch">
        Already have an account? <Link href="/login">Sign in</Link>
      </p>
    </>
  );
}
