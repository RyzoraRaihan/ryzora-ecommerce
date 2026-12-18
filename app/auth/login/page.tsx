"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
export default function LoginPage(){
 const [email,setEmail]=useState("");const [password,setPassword]=useState("");const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setMessage("");const supabase=createClient();const {error}=await supabase.auth.signInWithPassword({email,password});setBusy(false);if(error){setMessage(error.message);return;}window.location.href="/admin";}
 return <main className="auth-wrap"><form className="auth-card" onSubmit={submit}><p className="eyebrow">WELCOME BACK</p><h1>Sign in to RYZORA</h1><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="button button-dark" disabled={busy}>{busy?"Signing in…":"Sign in"}</button>{message&&<p className="form-error">{message}</p>}<p className="muted">New to RYZORA? <Link href="/auth/signup">Create an account</Link></p></form></main>;
}
