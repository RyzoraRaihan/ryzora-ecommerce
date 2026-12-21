import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";
import styles from "./refunds.module.css";

type Search = { q?: string; status?: string; from?: string; to?: string };
const statuses = ["pending", "processed", "failed", "cancelled"];

export default async function RefundsAdmin({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().replace(/[^a-zA-Z0-9_\\-\\s]/g, " ").replace(/\\s+/g, " ").trim();
  const status = statuses.includes(params.status ?? "") ? params.status! : "all";
  const validDate = (value?: string) => !!value && /^\\d{4}-\\d{2}-\\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  const from = validDate(params.from) ? params.from! : "";
  const to = validDate(params.to) ? params.to! : "";
  const supabase = await createClient();

  let orderIds: string[] | null = null;
  if (q) {
    const { data: matchingOrders, error: orderSearchError } = await supabase
      .from("orders").select("id").ilike("order_number", `%${q}%`).limit(500);
    if (orderSearchError) {
      return <div className="admin-panel"><p className="empty-state" role="alert">Could not search orders: {orderSearchError.message}</p></div>;
    }
    orderIds = (matchingOrders ?? []).map((order) => order.id);
  }

  let query = supabase
    .from("refunds")
    .select("id,order_id,amount,currency,refund_method,provider_reference,reason,status,created_at,processed_at,failure_reason,failed_at")
    .order("created_at", { ascending: false })
    .limit(500);
  if (status !== "all") query = query.eq("status", status);
  if (from) query = query.gte("created_at", new Date(`${from}T00:00:00+06:00`).toISOString());
  if (to) {
    const end = new Date(`${to}T00:00:00+06:00`);
    end.setUTCDate(end.getUTCDate() + 1);
    query = query.lt("created_at", end.toISOString());
  }
  if (q) {
    const terms = [`provider_reference.ilike.%${q}%`, `reason.ilike.%${q}%`, `failure_reason.ilike.%${q}%`];
    if (orderIds?.length) terms.push(`order_id.in.(${orderIds.join(",")})`);
    query = query.or(terms.join(","));
  }

  const { data, error } = await query;
  const refunds = data ?? [];
  const orderIdsForRows = [...new Set(refunds.map((refund) => refund.order_id))];
  const { data: orders, error: ordersError } = orderIdsForRows.length
    ? await supabase.from("orders").select("id,order_number,shipping_address").in("id", orderIdsForRows)
    : { data: [], error: null };
  const orderMap = new Map((orders ?? []).map((order) => [order.id, order]));
  const totals = refunds.reduce((acc, refund) => {
    acc[refund.status] = (acc[refund.status] ?? 0) + 1;
    if (refund.status === "processed") acc.processedAmount += Number(refund.amount || 0);
    if (refund.status === "pending") acc.pendingAmount += Number(refund.amount || 0);
    return acc;
  }, { pending: 0, processed: 0, failed: 0, cancelled: 0, processedAmount: 0, pendingAmount: 0 } as Record<string, number>);

  return <>
    <div className="admin-heading">
      <div><p className="eyebrow">PAYMENT RECONCILIATION</p><h1>Refund management</h1><p>Search refund references, review outcomes and open the related order ledger.</p></div>
      <Link href="/admin" className="button button-light">← Dashboard</Link>
    </div>
    <div className="stats-grid admin-overview-grid">
      <div className="stat-card"><span>Pending in results</span><b>{totals.pending}</b><small>{money(totals.pendingAmount)} awaiting processing</small></div>
      <div className="stat-card"><span>Processed in results</span><b>{totals.processed}</b><small>{money(totals.processedAmount)} successfully refunded</small></div>
      <div className="stat-card"><span>Failed in results</span><b>{totals.failed}</b><small>Review failure reasons</small></div>
      <div className="stat-card"><span>Cancelled in results</span><b>{totals.cancelled}</b><small>Not included in refunded totals</small></div>
    </div>
    <section className="admin-panel">
      <form method="get" className={styles.filterForm}>
        <label>Search reference, reason or order number<input name="q" defaultValue={params.q ?? ""} placeholder="Provider reference / order number / reason"/></label>
        <label>Refund status<select name="status" defaultValue={status}><option value="all">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
        <label>From date<input type="date" name="from" defaultValue={from}/></label>
        <label>To date<input type="date" name="to" defaultValue={to} min={from || undefined}/></label>
        <button className="button button-dark" type="submit">Apply filters</button>
        <Link className="button button-light" href="/admin/refunds">Reset</Link>
      </form>
    </section>
    <section className={"admin-panel table-wrap " + styles.refundTable}>
      <div className="panel-head"><h2>Refund records ({refunds.length}{refunds.length === 500 ? "+" : ""})</h2><span>Newest first · Maximum 500 results</span></div>
      {error || ordersError ? <p className="empty-state" role="alert">Could not load refund records. Check Admin database permissions and refresh.</p> : <>
        <table><thead><tr><th>Order</th><th>Customer</th><th>Amount</th><th>Method / reference</th><th>Status</th><th>Created</th><th>Action</th></tr></thead>
          <tbody>{refunds.map((refund) => {
            const order = orderMap.get(refund.order_id);
            const address = order?.shipping_address as { recipient_name?: string; phone?: string } | null;
            return <tr key={refund.id}>
              <td><Link href={`/admin/orders/${refund.order_id}`}><b>{order?.order_number || "View order"}</b></Link></td>
              <td>{address?.recipient_name || "Customer"}<small>{address?.phone || "—"}</small></td>
              <td>{money(Number(refund.amount || 0))}</td>
              <td>{refund.refund_method.replaceAll("_", " ")}<small>{refund.provider_reference || "Reference not recorded"}</small></td>
              <td><span className="status">{refund.status}</span>{refund.failure_reason ? <small>{refund.failure_reason}</small> : null}</td>
              <td>{new Date(refund.created_at).toLocaleDateString("en-BD")}</td>
              <td><Link href={`/admin/orders/${refund.order_id}`}>Open ledger ↗</Link></td>
            </tr>;
          })}</tbody>
        </table>
        {!refunds.length && <p className="empty-state">No refunds match these filters.</p>}
      </>}
    </section>
  </>;
}
