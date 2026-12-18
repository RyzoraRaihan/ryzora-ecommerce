import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export async function Header() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  let accountHref = "/auth/login";
  let accountLabel = "Login";
  if (user) {
    const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
    accountHref = role?.role === "admin" ? "/admin" : "/account/orders";
    accountLabel = role?.role === "admin" ? "Admin" : "My orders";
  }
  return <header className="header"><div className="container nav">
    <Link href="/" className="brand brand-logo-link" aria-label="RYZORA home">
      <img src="/ryzora-logo.svg" alt="RYZORA — Smart Choice. Better Life." className="brand-logo" />
    </Link>
    <nav><Link href="/">Shop</Link><Link href="/#categories">Categories</Link><Link href="/#featured">Featured</Link></nav>
    <div className="nav-actions"><Link className="nav-pill" href="/track-order">Track Order</Link><Link className="nav-pill" href={accountHref}>{accountLabel}</Link>{user&&<Link className="nav-pill" href="/auth/signout">Sign out</Link>}<Link className="cart-link" href="/cart">Cart <span>→</span></Link></div>
  </div></header>;
}
