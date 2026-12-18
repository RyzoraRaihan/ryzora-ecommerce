import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
export default async function AdminLayout({children}:{children:React.ReactNode}){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/auth/login");
 const {data:role}=await supabase.from("user_roles").select("role").eq("user_id",user.id).maybeSingle();
 if(role?.role!=="admin")redirect("/");
 return <div className="admin-shell"><aside className="admin-sidebar"><Link className="brand" href="/admin">RYZORA<span>.</span></Link><p className="eyebrow">ADMIN WORKSPACE</p><Link href="/admin">Overview</Link><Link href="/admin/products">Products</Link><Link href="/admin/inventory">Inventory</Link><Link href="/admin/categories">Categories</Link><Link href="/admin/orders">Orders</Link><Link href="/admin/customers">Customers</Link><Link href="/admin/reports">Sales analytics</Link><Link href="/admin/coupons">Coupons & discounts</Link><Link href="/">View storefront ↗</Link><form action="/auth/signout" method="post"><button type="submit" className="admin-signout">Sign out</button></form></aside><section className="admin-main">{children}</section></div>;
}
