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
  return <>
  <header className="header">
    <div className="store-topbar"><div className="container store-topbar-inner"><span className="topbar-item"><span className="topbar-icon" aria-hidden="true">🚚</span> Free delivery on orders of ৳1,000+</span><span className="topbar-item"><span className="topbar-icon" aria-hidden="true">💵</span> Cash on Delivery</span></div></div>
    <div className="container nav">
      <Link href="/" className="brand brand-logo-link" aria-label="RYZORA home">
        <img src="/ryzora-logo.png" alt="RYZORA — Smart Choice. Better Life." className="brand-logo" />
      </Link>
      <nav className="store-main-nav" aria-label="Main navigation"><Link href="/">Home</Link><Link href="/shop">Shop</Link><Link href="/#categories">Categories</Link><Link href="/#flash-sale">Offers</Link></nav><form className="store-search" action="/shop" method="get" role="search"><label className="sr-only" htmlFor="ryzora-store-search">Search products</label><input id="ryzora-store-search" type="search" name="q" placeholder="Search products..." /><button type="submit" aria-label="Search products">⌕</button></form>
      <div className="nav-actions" aria-label="Account and shopping links"><Link className={`nav-pill${accountLabel === "Admin Panel" ? " admin-panel-link" : ""}`} href={accountHref}>{accountLabel}</Link>{user&&<form action="/auth/signout" method="post" className="header-signout"><button type="submit">Sign out</button></form>}<Link className="nav-pill saved-nav-link" href="/wishlist" aria-label="Wishlist">♡ Wishlist</Link><Link className="nav-pill saved-nav-link" href="/compare" aria-label="Compare products">⇄ Compare</Link></div>
    </div>

    <div className="store-category-bar"><div className="container store-category-inner"><span className="store-category-label">EXPLORE RYZORA</span><Link href="/shop">All Products</Link><Link href="/#categories">Browse Categories</Link><Link href="/#featured">Latest Products</Link><Link href="/#flash-sale">Hot Deals</Link><span className="store-category-spacer"/><span className="store-category-note">Shop smart. Live better.</span></div></div>
  </header>
    <nav className="mobile-bottom-nav" aria-label="Bottom navigation">
      <Link href="/" className="mobile-bottom-nav-item" aria-label="Home"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg><span>Home</span></Link>
      <Link href="/track-order" className="mobile-bottom-nav-item" aria-label="Track Order"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M10.5 7v4l2.5 1.5"/></svg><span>Track Order</span></Link>
      <Link href="/cart" className="mobile-bottom-nav-item" aria-label="Cart"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 1.9-1.4L22 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg><span>Cart</span></Link>
      <Link href="/wishlist" className="mobile-bottom-nav-item" aria-label="Wishlist"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/></svg><span>Wishlist</span></Link>
      <Link href={accountHref} className="mobile-bottom-nav-item" aria-label="Account"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg><span>Account</span></Link>
    </nav>
  </>;
}
