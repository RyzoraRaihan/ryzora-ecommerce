"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export function MobileBottomNav() {
  const pathname = usePathname();
  const [wishlistCount, setWishlistCount] = useState(0);

  useEffect(() => {
    const sync = () => {
      try {
        const items = JSON.parse(localStorage.getItem("ryzora-wishlist") || "[]");
        setWishlistCount(Array.isArray(items) ? items.length : 0);
      } catch {
        setWishlistCount(0);
      }
    };
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("ryzora-wishlist-updated", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("ryzora-wishlist-updated", sync);
    };
  }, []);

  const items = [
    { href: "/", label: "Home", icon: "⌂" },
    { href: "/track-order", label: "Track Order", icon: "⌕" },
    { href: "/cart", label: "Cart", icon: "▢" },
    { href: "/wishlist", label: "Wishlist", icon: "♡", count: wishlistCount },
    { href: "/account/orders", label: "Account", icon: "♙" },
  ];

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`mobile-bottom-nav-item${pathname === item.href ? " active" : ""}`}
          aria-current={pathname === item.href ? "page" : undefined}
        >
          <span className="mobile-bottom-nav-icon" aria-hidden="true">
            {item.icon}
            {"count" in item && typeof item.count === "number" && item.count > 0 && (
              <span className="mobile-bottom-nav-badge">
                {item.count > 99 ? "99+" : item.count}
              </span>
            )}
          </span>
          <span>{item.label}</span>
        </Link>
      ))}
    </nav>
  );
}
