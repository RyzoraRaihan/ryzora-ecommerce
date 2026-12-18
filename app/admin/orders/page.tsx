import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";
import { updateOrderStatus } from "@/actions/admin";

const statuses = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
type Search = { q?: string; status?: string };

export default async function OrdersAdmin({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().replace(/[,%()]/g, " ");
  const status = params.status ?? "all";
  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select("id,order_number,status,payment_status,payment_method,total_amount,placed_at,shipping_address")
    .order("placed_at", { ascending: false })
    .limit(500);
  if (q) query = query.or(`order_number.ilike.%${q}%,shipping_address->>phone.ilike.%${q}%,shipping_address->>recipient_name.ilike.%${q}%`);
  if (statuses.includes(status)) query = query.eq("status", status);
  const { data, error } = await query;

  return (
    <>
      <div className="admin-heading">
        <div><p className="eyebrow">FULFILMENT</p><h1>Orders</h1><p>Search customers and order numbers, filter by fulfilment status, and update orders.</p></div>
      </div>
      <div className="admin-panel" style={{ padding: 16, marginBottom: 16 }}>
        <form method="get" className="form-row" style={{ alignItems: "end" }}>
          <label style={{ flex: 2 }}>Search orders<input name="q" defaultValue={params.q ?? ""} placeholder="Order number, customer or phone" /></label>
          <label style={{ flex: 1 }}>Status<select name="status" defaultValue={status}><option value="all">All statuses</option>{statuses.map(s => <option key={s} value={s}>{s}</option>)}</select></label>
          <button className="button button-dark" type="submit">Search</button>
          <Link href="/admin/orders">Reset</Link>
        </form>
      </div>
      <div className="admin-panel table-wrap">
        {error ? <p className="empty-state" role="alert">Could not load orders: {error.message}</p> : <>
          <div className="panel-head"><h2>Orders ({data?.length ?? 0}{(data?.length ?? 0) === 500 ? "+" : ""})</h2></div>
          <table><thead><tr><th>Order</th><th>Customer</th><th>Payment</th><th>Total</th><th>Status</th><th>Update</th></tr></thead>
            <tbody>{(data ?? []).map(o => {
              const address = o.shipping_address as {recipient_name?: string; phone?: string; email?: string} | null;
              return <tr key={o.id}>
                <td><Link href={`/admin/orders/${o.id}`}><b>{o.order_number}</b></Link><small>{new Date(o.placed_at).toLocaleString("en-BD")}</small></td>
                <td>{address?.recipient_name || "Customer"}<small>{address?.phone || "—"}{address?.email ? ` · ${address.email}` : ""}</small></td>
                <td>{o.payment_method ?? "—"}<small>{o.payment_status}</small></td>
                <td>{money(o.total_amount)}</td><td><span className="status">{o.status}</span></td>
                <td><form action={updateOrderStatus} className="status-form"><input type="hidden" name="id" value={o.id}/><select name="status" defaultValue={o.status}>{statuses.map(s=><option key={s} value={s}>{s}</option>)}</select><button className="mini-button">Save</button></form></td>
              </tr>;
            })}</tbody>
          </table>
          {!data?.length && <p className="empty-state">No matching orders found.</p>}
        </>}
      </div>
    </>
  );
}
