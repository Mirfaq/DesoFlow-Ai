"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Field from "@/components/ui/Field";
import { useStore } from "@/lib/store";

export default function LoginPage() {
  const { login } = useStore();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setAuthError("");
    const er = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) er.email = "Enter a valid email address.";
    if (password.length < 6) er.password = "Password must be at least 6 characters.";
    setErrors(er);
    if (Object.keys(er).length) return;

    setBusy(true);
    try {
      await login({ email: email.trim(), password });
      const next = new URLSearchParams(window.location.search).get("next");
      router.push(next && next.startsWith("/") ? next : "/dashboard");
    } catch (err) {
      setAuthError(err.message || "Could not sign in. Check your email and password.");
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className="au-title">Welcome back</h1>
      <p className="au-sub">Sign in to continue designing.</p>

      {authError ? (
        <p className="au-err" role="alert">
          {authError}
        </p>
      ) : null}

      <form onSubmit={submit} noValidate className="au-fields">
        <Field
          id="email"
          label="Email"
          type="email"
          placeholder="you@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          autoComplete="email"
        />
        <Field
          id="password"
          label="Password"
          type="password"
          placeholder="Your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          autoComplete="current-password"
        />
        <button className="btn btn-dark btn-lg au-submit" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <p className="au-switch">
        New to DesoFlow? <Link href="/signup">Create an account</Link>
      </p>
    </>
  );
}
