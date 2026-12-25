import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminNav from "@/components/admin-nav";
import { Bell, ShieldCheck } from "lucide-react";
export default async function AdminLayout({children}:{children:React.ReactNode}){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/login");
 const {data:role}=await supabase.from("user_roles").select("role").eq("user_id",user.id).maybeSingle();if(role?.role!=="admin")redirect("/");
 const initial=(user.email?.[0]||"A").toUpperCase();
 return <div className="admin-app">
  <aside className="admin-sidebar">
   <Link className="admin-brand" href="/admin" aria-label="RYZORA Admin home"><span className="admin-brand-mark">R</span><span className="admin-brand-name">RYZORA<small>ADMIN CONSOLE</small></span></Link>
   <div className="admin-workspace"><span className="admin-workspace-dot"/><span>Store workspace</span><b>LIVE</b></div>
   <AdminNav/>
   <div className="admin-sidebar-bottom">
    <div className="admin-security"><ShieldCheck size={17}/><span><b>Protected workspace</b><small>Admin access verified</small></span></div>
    <div className="admin-account"><span className="admin-avatar">{initial}</span><span className="admin-account-copy"><b>Administrator</b><small>{user.email||"Admin account"}</small></span></div>
    <form action="/auth/signout" method="post"><button type="submit" className="admin-signout">Sign out <span>↗</span></button></form>
   </div>
  </aside>
  <section className="admin-main">
   <header className="admin-topbar"><div className="admin-topbar-title"><span className="admin-topbar-kicker">RYZORA</span><span className="admin-topbar-separator">/</span><b>Admin dashboard</b></div>
    <div className="admin-topbar-actions"><span className="admin-topbar-status"><i/> All systems operational</span><span className="admin-topbar-bell" aria-label="Notifications"><Bell size={19}/></span>
     <span className="admin-topbar-user"><span className="admin-avatar">{initial}</span><span><b>Administrator</b><small>{user.email}</small></span></span>
    </div>
   </header>
   <main className="admin-content">{children}</main><footer className="admin-footer"><span>RYZORA Admin Console</span><span>Secure store management</span></footer>
  </section>
 </div>;
}
