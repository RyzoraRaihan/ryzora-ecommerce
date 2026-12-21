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
    accountLabel = role?.role === "admin" ? "Admin Panel" : "My orders";
  }
  return <header className="header">
    <div className="store-topbar"><div className="container store-topbar-inner"><span className="topbar-item"><span className="topbar-icon" aria-hidden="true">🚚</span> Free delivery on orders of ৳1,000+</span><span className="topbar-item"><span className="topbar-icon" aria-hidden="true">💵</span> Cash on Delivery</span></div></div>
    <div className="container nav">
      <Link href="/" className="brand brand-logo-link" aria-label="RYZORA home">
        <img src="/ryzora-logo.png" alt="RYZORA — Smart Choice. Better Life." className="brand-logo" />
      </Link>
      <nav className="store-main-nav" aria-label="Main navigation"><Link href="/">Home</Link><Link href="/shop">Shop</Link><Link href="/#categories">Categories</Link><Link href="/#flash-sale">Offers</Link></nav><form className="store-search" action="/shop" method="get" role="search"><label className="sr-only" htmlFor="ryzora-store-search">Search products</label><input id="ryzora-store-search" type="search" name="q" placeholder="Search products..." /><button type="submit" aria-label="Search products">⌕</button></form>
      <div className="nav-actions" aria-label="Account and shopping links"><Link className={`nav-pill${accountLabel === "Admin Panel" ? " admin-panel-link" : ""}`} href={accountHref}>{accountLabel}</Link>{user&&<form action="/auth/signout" method="post" className="header-signout"><button type="submit">Sign out</button></form>}<Link className="nav-pill saved-nav-link" href="/wishlist" aria-label="Wishlist">♡ Wishlist</Link><Link className="nav-pill saved-nav-link" href="/compare" aria-label="Compare products">⇄ Compare</Link><Link className="cart-link" href="/cart">Cart <span>→</span></Link></div>
    </div>
    <nav className="mobile-store-nav" aria-label="Mobile navigation"><Link href="/" aria-label="Home">Home</Link><Link href="/shop">Shop</Link><Link href="/#categories">Categories</Link><Link href="/#flash-sale">Offers</Link><Link href="/track-order">Track Order</Link><Link href="/wishlist">Wishlist</Link><Link href="/compare">Compare</Link><Link href={accountHref}>{accountLabel}</Link><Link href="/cart">Cart</Link></nav>
    <div className="store-category-bar"><div className="container store-category-inner"><span className="store-category-label">EXPLORE RYZORA</span><Link href="/shop">All Products</Link><Link href="/#categories">Browse Categories</Link><Link href="/#featured">Latest Products</Link><Link href="/#flash-sale">Hot Deals</Link><span className="store-category-spacer"/><span className="store-category-note">Shop smart. Live better.</span></div></div>
  </header>;
}
