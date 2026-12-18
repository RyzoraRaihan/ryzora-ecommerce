import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminNav from "@/components/admin-nav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (role?.role !== "admin") redirect("/");

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand-row">
          <Link className="brand" href="/admin">RYZORA<span>.</span></Link>
          <span className="admin-live-label"><i /> ADMIN</span>
        </div>
        <p className="eyebrow">WORKSPACE</p>
        <AdminNav />
        <div className="admin-sidebar-bottom">
          <Link className="admin-store-link" href="/">View storefront <span>↗</span></Link>
          <div className="admin-account">
            <span className="admin-avatar">{(user.email?.[0] || "A").toUpperCase()}</span>
            <span className="admin-account-copy"><b>Administrator</b><small>{user.email || "Admin account"}</small></span>
          </div>
          <form action="/auth/signout" method="post"><button type="submit" className="admin-signout">Sign out</button></form>
        </div>
      </aside>
      <section className="admin-main">
        <header className="admin-topbar">
          <div><span>RYZORA</span><b> / Admin workspace</b></div>
          <span className="admin-topbar-account">Signed in as {user.email}</span>
        </header>
        <main className="admin-content">{children}</main>
      </section>
    </div>
  );
}
