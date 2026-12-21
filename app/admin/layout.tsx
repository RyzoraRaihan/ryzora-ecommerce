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
  const { count: unreadNotificationCount, error: notificationCountError } = await supabase
    .from("financial_security_unread_notifications").select("id", { count: "exact", head: true });

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand-row">
          <Link className="brand" href="/admin">RYZORA<span>.</span></Link>
          <span className="admin-live-label"><i /> ADMIN</span>
        </div>
        <div className="admin-workspace-label"><span className="admin-workspace-mark">R</span><span><b>Store workspace</b><small>Commerce management</small></span></div>
        <p className="eyebrow admin-nav-eyebrow">MANAGEMENT</p>
        <AdminNav />
        <div className="admin-sidebar-bottom">
          <Link className="admin-store-link" href="/">View storefront <span>↗</span></Link>
          <div className="admin-account">
            <span className="admin-avatar">{(user.email?.[0] || "A").toUpperCase()}</span>
            <span className="admin-account-copy"><b>Administrator</b><small>{user.email || "Admin account"}</small></span>
          </div>
          <form action="/auth/signout" method="post"><button type="submit" className="admin-signout">Sign out <span>↗</span></button></form>
        </div>
      </aside>
      <section className="admin-main">
        <header className="admin-topbar">
          <div className="admin-breadcrumb"><span>RYZORA</span><i>/</i><b>Operations workspace</b></div>
          <div className="admin-topbar-actions">
            <span className="admin-secure-label"><i /> Secure admin session</span>
            <Link className="admin-notification-bell" href="/admin/financial-security#security-notifications" aria-label={notificationCountError ? "Security notifications count unavailable" : `${unreadNotificationCount || 0} unacknowledged security notifications`} title="Financial security notifications">
              <span aria-hidden="true">♧</span>
              {notificationCountError ? <b>!</b> : unreadNotificationCount ? <b>{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</b> : null}
            </Link>
            <Link className="admin-topbar-store" href="/">View store <span>↗</span></Link>
            <span className="admin-topbar-avatar">{(user.email?.[0] || "A").toUpperCase()}</span>
          </div>
        </header>
        <main className="admin-content">{children}</main>
      </section>
    </div>
  );
}
