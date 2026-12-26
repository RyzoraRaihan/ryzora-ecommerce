import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";
import { updateOrderStatus } from "@/actions/admin";
import styles from "./orders.module.css";
import ExportOrdersButton from "./export-orders-button";
import BulkOrderActions from "./bulk-order-actions";

const statuses = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
type Search = { q?: string; status?: string; payment?: string; from?: string; to?: string; bulkError?: string };

export default async function OrdersAdmin({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().replace(/[,%()]/g, " ");
  const status = params.status ?? "all";
  const payment = params.payment ?? "all";
  const isValidDate = (value?: string) => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(value).toISOString().slice(0, 10) === value;
  const from = isValidDate(params.from) ? params.from! : "";
  const to = isValidDate(params.to) ? params.to! : "";
  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select("id,order_number,status,payment_status,payment_method,total_amount,placed_at,shipping_address")
    .order("placed_at", { ascending: false })
    .limit(500);
  if (q) query = query.or(`order_number.ilike.%${q}%,shipping_address->>phone.ilike.%${q}%,shipping_address->>recipient_name.ilike.%${q}%`);
  if (statuses.includes(status)) query = query.eq("status", status);
  if (["paid", "unpaid", "pending", "failed", "partially_refunded", "refunded"].includes(payment)) query = query.eq("payment_status", payment);
  // Date inputs are interpreted in Bangladesh local time (UTC+6); use an exclusive next-day bound.
  if (from) query = query.gte("placed_at", new Date(`${from}T00:00:00+06:00`).toISOString());
  if (to) {
    const end = new Date(`${to}T00:00:00+06:00`);
    end.setUTCDate(end.getUTCDate() + 1);
    query = query.lt("placed_at", end.toISOString());
  }
  const { data, error } = await query;
  const orderRows = data ?? [];
  const totalValue = orderRows.reduce((sum, order) => sum + Number(order.total_amount || 0), 0);
  const pendingCount = orderRows.filter((order) => ["pending", "confirmed", "processing"].includes(order.status)).length;
  const paidCount = orderRows.filter((order) => order.payment_status === "paid").length;
  const unpaidCount = orderRows.filter((order) => order.payment_status === "unpaid").length;
  const paymentPendingCount = orderRows.filter((order) => order.payment_status === "pending").length;
  const failedCount = orderRows.filter((order) => order.payment_status === "failed").length;
  const partiallyRefundedCount = orderRows.filter((order) => order.payment_status === "partially_refunded").length;
  const refundedCount = orderRows.filter((order) => order.payment_status === "refunded").length;

  return (
    <>
      <div className="admin-heading">
        <div><p className="eyebrow">FULFILMENT</p><h1>Orders</h1><p>Search customers and order numbers, filter by fulfilment status, and update orders.</p></div>
      </div>
      <div className={styles.orderStats}><div><span>Orders in results</span><b>{orderRows.length}</b></div><div><span>Pending fulfilment</span><b>{pendingCount}</b></div><div><span>Paid orders</span><b>{paidCount}</b></div><div><span>Unpaid</span><b>{unpaidCount}</b></div><div><span>Payment pending</span><b>{paymentPendingCount}</b></div><div><span>Failed payments</span><b>{failedCount}</b></div><div><span>Partially refunded</span><b>{partiallyRefundedCount}</b></div><div><span>Refunded</span><b>{refundedCount}</b></div><div><span>Gross order value</span><b>{money(totalValue)}</b></div></div>
      <div className={styles.exportBar}><div><b>Order data export</b><span>Download the currently filtered results ({orderRows.length} orders) as a spreadsheet-ready CSV.</span></div><ExportOrdersButton orders={orderRows.map(o=>{const a=o.shipping_address as {recipient_name?:string;phone?:string}|null;return {order_number:o.order_number,placed_at:new Date(o.placed_at).toLocaleString("en-BD"),recipient:a?.recipient_name||"Customer",phone:a?.phone||"",payment_method:o.payment_method||"",payment_status:o.payment_status||"",total_amount:Number(o.total_amount||0),status:o.status};})}/></div>
      <div className={"admin-panel "+styles.orderFilters}>
        <form method="get" className={styles.filterForm}>
          <label>Search orders<input name="q" defaultValue={params.q ?? ""} placeholder="Order number, customer or phone" /></label>
          <label>Fulfilment status<select name="status" defaultValue={status}><option value="all">All statuses</option>{statuses.map(s => <option key={s} value={s}>{s}</option>)}</select></label>
          <label>Payment status<select name="payment" defaultValue={payment}><option value="all">All payments</option><option value="paid">Paid</option><option value="unpaid">Unpaid</option><option value="pending">Payment pending</option><option value="failed">Failed</option><option value="partially_refunded">Partially refunded</option><option value="refunded">Refunded</option></select></label>
          <label>From date<input type="date" name="from" defaultValue={from} /></label>
          <label>To date<input type="date" name="to" defaultValue={to} min={from || undefined} /></label>
          <button className="button button-dark" type="submit">Apply filters</button>
          <Link className={styles.resetLink} href="/admin/orders">Reset</Link>
        </form>
      </div>
      {params.bulkError && <p className="empty-state" role="alert">{params.bulkError.slice(0,300)}</p>}
      <div className={styles.bulkOrder}><BulkOrderActions orders={orderRows.map(o=>{const a=o.shipping_address as {recipient_name?:string}|null;return {id:o.id,order_number:o.order_number,recipient:a?.recipient_name||"Customer",status:o.status};})}/></div>
      <div className={"admin-panel table-wrap "+styles.orderTable}>
        {error ? <p className="empty-state" role="alert">Could not load orders: {error.message}</p> : <>
          <div className={"panel-head "+styles.resultsHead}><h2>Order list ({orderRows.length}{orderRows.length === 500 ? "+" : ""})</h2><span>Newest orders first · Maximum 500 results</span></div>
          <table><thead><tr><th>Order</th><th>Customer</th><th>Payment</th><th>Total</th><th>Status</th><th>Update</th></tr></thead>
            <tbody>{orderRows.map(o => {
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
