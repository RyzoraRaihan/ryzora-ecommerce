import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";
import styles from "./reports.module.css";

export default async function AdminReports(){
 const supabase=await createClient();
 const since=new Date();since.setDate(since.getDate()-6);since.setHours(0,0,0,0);
 const {data:orders,error}=await supabase.from("orders").select("id,status,total_amount,placed_at").gte("placed_at",since.toISOString()).order("placed_at",{ascending:true}).limit(5000);
 const rows=orders??[];
 const valid=rows.filter(o=>o.status!=="cancelled");
 const today=new Date();today.setHours(0,0,0,0);
 const todayRows=valid.filter(o=>new Date(o.placed_at)>=today);
 const weekRevenue=valid.reduce((s,o)=>s+Number(o.total_amount||0),0);
 const todayRevenue=todayRows.reduce((s,o)=>s+Number(o.total_amount||0),0);
 const days=Array.from({length:7},(_,i)=>{const d=new Date(since);d.setDate(since.getDate()+i);const key=d.toLocaleDateString("en-CA");const dayRows=valid.filter(o=>new Date(o.placed_at).toLocaleDateString("en-CA")===key);return {label:d.toLocaleDateString("en-BD",{weekday:"short",day:"numeric"}),revenue:dayRows.reduce((s,o)=>s+Number(o.total_amount||0),0),count:dayRows.length}});
 const max=Math.max(1,...days.map(d=>d.revenue));
 const statuses=["pending","confirmed","processing","shipped","delivered","cancelled"];
 return <div className={styles.reportsPage}><div className="admin-heading"><div><p className="eyebrow">STORE PERFORMANCE</p><h1>Sales analytics</h1><p>Last 7 days · excludes cancelled orders from revenue.</p></div></div>
 {error?<div className="admin-panel"><p className="empty-state">Reports could not be loaded. Check order permissions and try again.</p></div>:<>
 <div className="stats-grid"><div className="stat-card"><span>Today&apos;s revenue</span><b>{money(todayRevenue)}</b></div><div className="stat-card"><span>Today&apos;s orders</span><b>{todayRows.length}</b></div><div className="stat-card"><span>7-day revenue</span><b>{money(weekRevenue)}</b></div><div className="stat-card"><span>7-day orders</span><b>{valid.length}</b></div><div className="stat-card"><span>Average order value</span><b>{money(valid.length?weekRevenue/valid.length:0)}</b></div></div>
 <section className="admin-panel sales-chart-panel"><div className="panel-head"><h2>Daily revenue</h2><span>BDT</span></div><div className="sales-bars">{days.map((d,i)=><div className="sales-bar-column" key={i}><b>{money(d.revenue)}</b><div className="sales-bar-track"><div className="sales-bar-fill" style={{height:`${Math.max(3,d.revenue/max*100)}%`}}/></div><span>{d.label}</span><small>{d.count} orders</small></div>)}</div></section>
 <section className="admin-panel sales-status-panel"><div className="panel-head"><h2>Order status breakdown</h2><Link href="/admin/orders">Manage orders ↗</Link></div><div className="sales-status-grid">{statuses.map(s=>{const count=rows.filter(o=>o.status===s).length;return <div key={s}><span>{s}</span><b>{count}</b></div>})}</div></section>
 </>}
 </div>;
}
