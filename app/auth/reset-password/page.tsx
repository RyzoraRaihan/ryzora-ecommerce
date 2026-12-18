"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    setMessage(error ? error.message : "Your password has been updated. You can now sign in.");
  }

  return <main className="auth-wrap"><form className="auth-card" onSubmit={submit}>
    <p className="eyebrow">SECURE YOUR ACCOUNT</p><h1>Choose a new password</h1>
    <label>New password<input type="password" minLength={8} required autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)}/></label>
    <button className="button button-dark" disabled={busy}>{busy ? "Updating…" : "Update password"}</button>
    {message && <p className="muted">{message}</p>}
    <p className="muted"><Link href="/auth/login">Back to sign in</Link></p>
  </form></main>;
}
