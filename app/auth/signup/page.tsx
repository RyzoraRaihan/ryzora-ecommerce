"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";

export default function SignupPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const supabase = createClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
    const redirectTo = new URL("/auth/callback?next=/account/orders", siteUrl).toString();
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name },
        emailRedirectTo: redirectTo,
      },
    });
    setBusy(false);
    setMessage(error ? error.message : "Account created. Check your email to confirm your address, then sign in.");
  }

  return (
    <main className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <p className="eyebrow">JOIN RYZORA</p>
        <h1>Create account</h1>
        <label>Full name<input autoComplete="name" required value={name} onChange={event => setName(event.target.value)} /></label>
        <label>Email<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} /></label>
        <label>Password<input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={event => setPassword(event.target.value)} /></label>
        <button className="button button-dark" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
        {message && <p className="muted" role="status">{message}</p>}
        <p className="muted">Already registered? <Link href="/auth/login">Sign in</Link></p>
      </form>
    </main>
  );
}
