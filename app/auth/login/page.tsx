"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setBusy(false);
      setMessage(error.message);
      return;
    }
    const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id).maybeSingle();
    const requested = new URLSearchParams(window.location.search).get("next");
    const safeNext = requested && requested.startsWith("/") && !requested.startsWith("//") ? requested : "/account/orders";
    const isSuperAdmin = role?.role === "admin" && data.user.email?.trim().toLowerCase() === "raihan.khajatelecom@gmail.com";
    const destination = safeNext.startsWith("/admin") ? "/account/orders" : safeNext;
    window.location.href = isSuperAdmin ? "/admin" : destination;
  }

  return <main className="auth-wrap"><form className="auth-card" onSubmit={submit}>
    <p className="eyebrow">WELCOME BACK</p><h1>Sign in to RYZORA</h1>
    <label>Email<input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)}/></label>
    <label>Password<input type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)}/></label>
    <div className="auth-helper"><Link href="/auth/forgot-password">Forgot password?</Link></div>
    <button className="button button-dark" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    {message && <p className="form-error" role="alert">{message}</p>}
    <p className="muted">New to RYZORA? <Link href="/auth/signup">Create an account</Link></p>
  </form></main>;
}
