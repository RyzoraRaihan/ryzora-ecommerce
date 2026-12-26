"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const supabase = createClient();
    const redirectTo = `${window.location.origin}/auth/callback?next=%2Fauth%2Freset-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    setBusy(false);
    setMessage(error ? error.message : "If an account exists for this email, a password reset link has been sent.");
  }

  return <main className="auth-wrap"><form className="auth-card" onSubmit={submit}>
    <p className="eyebrow">ACCOUNT RECOVERY</p><h1>Reset your password</h1>
    <p className="muted">Enter your account email and we’ll send a secure reset link.</p>
    <label>Email<input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)}/></label>
    <button className="button button-dark" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
    {message && <p className="muted">{message}</p>}
    <p className="muted"><Link href="/auth/login">Back to sign in</Link></p>
  </form></main>;
}
