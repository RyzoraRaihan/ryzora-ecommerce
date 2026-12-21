"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/admin", label: "Overview", icon: "◫", description: "Store performance", exact: true, group: "STORE" },
  { href: "/admin/orders", label: "Orders", icon: "▤", description: "Customer purchases", group: "STORE" },
  { href: "/admin/refunds", label: "Refunds", icon: "↶", description: "Refund reconciliation", group: "STORE" },
  { href: "/admin/products", label: "Products", icon: "▣", description: "Product catalogue", group: "CATALOGUE" },
  { href: "/admin/inventory", label: "Inventory", icon: "▦", description: "Stock control", group: "CATALOGUE" },
  { href: "/admin/categories", label: "Categories", icon: "▧", description: "Product organization", group: "CATALOGUE" },
  { href: "/admin/banners", label: "Hero banners", icon: "▱", description: "Storefront campaigns", group: "GROWTH" },
  { href: "/admin/coupons", label: "Coupons", icon: "%", description: "Discount campaigns", group: "GROWTH" },
  { href: "/admin/customers", label: "Customers", icon: "♙", description: "Buyer relationships", group: "GROWTH" },
  { href: "/admin/reports", label: "Analytics", icon: "▥", description: "Sales insights", group: "INSIGHTS" },
  { href: "/admin/financial-security", label: "Financial security", icon: "◇", description: "Payment risk monitoring", group: "INSIGHTS" },
  { href: "/admin/settings", label: "Settings", icon: "⚙", description: "Store configuration", group: "INSIGHTS" },
];

export default function AdminNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  const activeItem = items.find((item) => item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/"));
  const groups = ["STORE", "CATALOGUE", "GROWTH", "INSIGHTS"];

  return (
    <div className="admin-navigation">
      <button className="admin-mobile-menu" type="button" aria-label="Toggle admin navigation" aria-expanded={open} aria-controls="admin-navigation-menu" onClick={() => setOpen((value) => !value)}>
        <span className="admin-mobile-menu-icon">{open ? "×" : "☰"}</span>
        <span>{activeItem?.label || "Navigation"}</span>
        <span className="admin-mobile-menu-state">{open ? "Close" : "Menu"}</span>
      </button>
      <nav id="admin-navigation-menu" className={open ? "admin-nav-list is-open" : "admin-nav-list"} aria-label="Admin navigation">
        {groups.map((group) => {
          const groupItems = items.filter((item) => item.group === group);
          return (
            <div className="admin-nav-group" key={group}>
              <span className="admin-nav-group-label">{group}</span>
              {groupItems.map((item) => {
                const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link key={item.href} href={item.href} className={active ? "admin-nav-link active" : "admin-nav-link"} aria-current={active ? "page" : undefined} onClick={() => setOpen(false)}>
                    <span className="admin-nav-icon" aria-hidden="true">{item.icon}</span>
                    <span className="admin-nav-copy"><b>{item.label}</b><small>{item.description}</small></span>
                    {active && <span className="admin-nav-active-dot" aria-hidden="true" />}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>
      {open && <button className="admin-nav-backdrop" type="button" aria-label="Close admin navigation" onClick={() => setOpen(false)} />}
    </div>
  );
}
