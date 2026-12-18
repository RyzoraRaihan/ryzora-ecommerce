"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
export default function SignupPage(){
 const [name,setName]=useState("");const [email,setEmail]=useState("");const [password,setPassword]=useState("");const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);const supabase=createClient();const {error}=await supabase.auth.signUp({email,password,options:{data:{full_name:name}}});setBusy(false);setMessage(error?error.message:"Account created. Check your email to confirm your address, then sign in.");}
 return <main className="auth-wrap"><form className="auth-card" onSubmit={submit}><p className="eyebrow">JOIN RYZORA</p><h1>Create account</h1><label>Full name<input required value={name} onChange={e=>setName(e.target.value)}/></label><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="button button-dark" disabled={busy}>{busy?"Creating…":"Create account"}</button>{message&&<p className="muted">{message}</p>}<p className="muted">Already registered? <Link href="/auth/login">Sign in</Link></p></form></main>;
}
