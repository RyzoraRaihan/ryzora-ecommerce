"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/admin", label: "Overview", exact: true },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/inventory", label: "Inventory" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/reports", label: "Analytics" },
  { href: "/admin/coupons", label: "Coupons" },
];

export default function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="admin-navigation" aria-label="Admin navigation">
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
        return <Link key={item.href} href={item.href} className={active ? "admin-nav-link is-active" : "admin-nav-link"} aria-current={active ? "page" : undefined}>{item.label}</Link>;
      })}
    </nav>
  );
}
