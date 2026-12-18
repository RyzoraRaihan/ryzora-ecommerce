import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
export async function Header() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  let accountHref = "/auth/login";
  let accountLabel = "Login";
  if (user) {
    const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
    accountHref = role?.role === "admin" ? "/admin" : "/auth/signout";
    accountLabel = role?.role === "admin" ? "Admin" : "Sign out";
  }
  return <header className="header"><div className="container nav">
    <Link href="/" className="brand brand-logo-link" aria-label="RYZORA home"><img src="/ryzora-logo.png" alt="RYZORA" className="brand-logo" /></Link>
    <nav><Link href="/">Shop</Link><Link href="/#categories">Categories</Link><Link href="/#featured">Featured</Link></nav>
    <div className="nav-actions"><Link className="nav-pill" href={accountHref}>{accountLabel}</Link><Link className="cart-link" href="/checkout">Cart <span>→</span></Link></div>
  </div></header>;
}
