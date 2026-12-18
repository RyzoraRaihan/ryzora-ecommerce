import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";

export default async function AdminCustomers() {
 const supabase=await createClient();
 const [{data:profiles,error:pError},{data:orders,error:oError}]=await Promise.all([
  supabase.from("profiles").select("id,full_name,phone,created_at").order("created_at",{ascending:false}).limit(500),
  supabase.from("orders").select("id,user_id,order_number,status,total_amount,placed_at").order("placed_at",{ascending:false}).limit(2000)
 ]);
 const orderRows=orders??[];
 const customerRows=(profiles??[]).map(p=>{
  const own=orderRows.filter(o=>o.user_id===p.id);
  return {...p,orderCount:own.length,totalSpent:own.reduce((sum,o)=>sum+Number(o.total_amount||0),0),lastOrder:own[0]??null};
 }).sort((a,b)=>b.totalSpent-a.totalSpent);
 const totalCustomers=customerRows.length;
 const repeat=customerRows.filter(c=>c.orderCount>1).length;
 const active=customerRows.filter(c=>c.orderCount>0).length;
 return <>
  <div className="admin-heading"><div><p className="eyebrow">CUSTOMER RELATIONSHIPS</p><h1>Customers</h1><p>Registered customer profiles and their order activity.</p></div></div>
  <div className="stats-grid customer-stats"><div className="stat-card"><span>Registered customers</span><b>{totalCustomers}</b></div><div className="stat-card"><span>Customers with orders</span><b>{active}</b></div><div className="stat-card"><span>Repeat customers</span><b>{repeat}</b></div></div>
  {(pError||oError)?<div className="admin-panel"><p className="empty-state">Customer data could not be loaded. Please check database access.</p></div>:
  <div className="admin-panel table-wrap"><table><thead><tr><th>Customer</th><th>Phone</th><th>Joined</th><th>Orders</th><th>Total spent</th><th>Last order</th></tr></thead><tbody>
   {customerRows.map(c=><tr key={c.id}><td><b>{c.full_name||"Unnamed customer"}</b><small>{c.id.slice(0,8)}…</small></td><td>{c.phone||"—"}</td><td>{new Date(c.created_at).toLocaleDateString("en-BD")}</td><td>{c.orderCount}</td><td><b>{money(c.totalSpent)}</b></td><td>{c.lastOrder?c.lastOrder.order_number:"—"}</td></tr>)}
  </tbody></table>{!customerRows.length&&<p className="empty-state">Customer profiles will appear after registration.</p>}</div>}
 </>;
}
