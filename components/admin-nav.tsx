"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/admin", label: "Overview", description: "Dashboard and business summary", exact: true },
  { href: "/admin/orders", label: "Orders", description: "View and manage customer orders" },
  { href: "/admin/products", label: "Products", description: "Add, edit and manage products" },
  { href: "/admin/inventory", label: "Inventory", description: "Monitor stock and availability" },
  { href: "/admin/categories", label: "Categories", description: "Organize product categories" },
  { href: "/admin/banners", label: "Hero banners", description: "Manage up to five homepage banners" },
  { href: "/admin/customers", label: "Customers", description: "View registered and guest buyers" },
  { href: "/admin/reports", label: "Analytics", description: "Sales reports and performance" },
  { href: "/admin/coupons", label: "Coupons", description: "Create and manage promotions" },
  { href: "/admin/settings", label: "Settings", description: "Delivery charges and store settings" },
];

export default function AdminNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const activeItem = items.find((item) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/")
  );

  return (
    <div style={{ position: "relative", width: "100%" }}>
      <button
        type="button"
        aria-label="Open admin menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          width: "100%", minHeight: 44, padding: "9px 12px",
          border: "1px solid #e8e8e8", borderRadius: 8, background: open ? "#fff1e8" : "#fff",
          color: "#f07836", cursor: "pointer", fontSize: 12, fontWeight: 800,
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <span style={{ fontSize: 22, lineHeight: 1 }}>⋮</span>
          <span>Menu</span>
          {activeItem && <span style={{ color: "#777777", fontWeight: 500 }}>· {activeItem.label}</span>}
        </span>
        <span style={{ fontSize: 10, color: "#777777" }}>{open ? "Close" : "All options"}</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Admin options"
          style={{
            position: "absolute", zIndex: 60, top: "calc(100% + 8px)", left: 0,
            width: "min(100%, 320px)", minWidth: 250, padding: 7,
            background: "#fff", border: "1px solid #e8e8e8", borderRadius: 10,
            boxShadow: "0 16px 40px rgba(0, 0, 0, .12)",
          }}
        >
          <div style={{ padding: "9px 10px 10px", borderBottom: "1px solid #edf0f4", marginBottom: 5 }}>
            <strong style={{ display: "block", color: "#171717", fontSize: 12 }}>Admin menu</strong>
            <span style={{ color: "#777777", fontSize: 10 }}>All management options in one place</span>
          </div>
          {items.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                role="menuitem"
                aria-current={active ? "page" : undefined}
                onClick={() => setOpen(false)}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  gap: 10, padding: "10px", margin: "2px 0", borderRadius: 7,
                  background: active ? "#fff1e8" : "#fff",
                  color: active ? "#f07836" : "#444444",
                  textDecoration: "none",
                }}
              >
                <span style={{ display: "grid", gap: 3 }}>
                  <strong style={{ fontSize: 11 }}>{item.label}</strong>
                  <small style={{ color: "#777777", fontSize: 9 }}>{item.description}</small>
                </span>
                {active && <span aria-hidden="true" style={{ color: "#f07836", fontSize: 15 }}>✓</span>}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
