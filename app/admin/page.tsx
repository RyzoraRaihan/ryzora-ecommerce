import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";

export default async function AdminHome() {
  const supabase = await createClient();
  const [{ count: products }, { count: orders }, { data: recent }] = await Promise.all([
    supabase.from("products").select("*", { count: "exact", head: true }),
    supabase.from("orders").select("*", { count: "exact", head: true }),
    supabase.from("orders").select("id,order_number,status,total_amount,placed_at").order("placed_at", { ascending: false }).limit(6)
  ]);
  const recentOrderValue = (recent ?? []).reduce((sum, order) => sum + Number(order.total_amount || 0), 0);
  return <>
    <div className="admin-heading"><div><p className="eyebrow">RYZORA CONTROL CENTRE</p><h1>Dashboard</h1><p>Manage your store from one place.</p></div><Link className="button button-dark" href="/admin/products/new">+ Add product</Link></div>
    <div className="stats-grid"><div className="stat-card"><span>Total products</span><b>{products ?? 0}</b></div><div className="stat-card"><span>Total orders</span><b>{orders ?? 0}</b></div><div className="stat-card"><span>Value of latest 6 orders</span><b>{money(recentOrderValue)}</b></div></div>
    <div className="admin-panel"><div className="panel-head"><h2>Recent orders</h2><Link href="/admin/orders">View all ↗</Link></div><div className="table-wrap"><table><thead><tr><th>Order</th><th>Status</th><th>Amount</th><th>Date</th></tr></thead><tbody>{(recent ?? []).map((order) => <tr key={order.id}><td>{order.order_number}</td><td><span className="status">{order.status}</span></td><td>{money(order.total_amount)}</td><td>{new Date(order.placed_at).toLocaleDateString("en-BD")}</td></tr>)}</tbody></table>{!recent?.length && <p className="empty-state">Orders will appear here after customers checkout.</p>}</div></div>
  </>;
}
