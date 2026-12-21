"use client";

import { useState } from "react";
import { bulkUpdateOrderStatus } from "@/actions/admin";

type OrderOption={id:string;order_number:string;recipient:string;status:string};
const statuses=["pending","confirmed","processing","shipped","delivered","cancelled"];

export default function BulkOrderActions({orders}:{orders:OrderOption[]}){
 const [selected,setSelected]=useState<string[]>([]);
 const [status,setStatus]=useState("processing");
 const allSelected=orders.length>0&&selected.length===orders.length;
 function toggleAll(){setSelected(allSelected?[]:orders.map(o=>o.id));}
 function toggle(id:string){setSelected(current=>current.includes(id)?current.filter(x=>x!==id):[...current,id]);}
 return <section className="admin-panel bulk-order-panel">
  <div className="bulk-order-head"><div><p className="eyebrow">BATCH OPERATIONS</p><h2>Bulk order update</h2><p>Select orders below and apply one fulfilment status to all selected orders.</p></div><span className="bulk-selected-count">{selected.length} selected</span></div>
  <div className="bulk-order-list"><label className="bulk-select-all"><input type="checkbox" checked={allSelected} onChange={toggleAll}/> Select all {orders.length} filtered orders</label>
   {orders.map(order=><label className="bulk-order-item" key={order.id}><input type="checkbox" checked={selected.includes(order.id)} onChange={()=>toggle(order.id)}/><span><b>{order.order_number}</b><small>{order.recipient} · Current: {order.status}</small></span></label>)}
   {!orders.length&&<p className="empty-state">No orders available for bulk update.</p>}
  </div>
  <form action={bulkUpdateOrderStatus} className="bulk-order-form">
   {selected.map(id=><input key={id} type="hidden" name="ids" value={id}/>)}
   <label>New fulfilment status<select name="status" value={status} onChange={e=>setStatus(e.target.value)}>{statuses.map(s=><option key={s} value={s}>{s}</option>)}</select></label>
   <button className="button button-dark" type="submit" disabled={!selected.length}>Update {selected.length||""} selected orders</button>
  </form>
  <p className="bulk-order-note">This updates fulfilment status only. Payment status is not changed.</p>
 </section>;
}
