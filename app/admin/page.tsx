import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";
import styles from "./dashboard.module.css";

export default async function AdminHome() {
  const supabase = await createClient();
  const since = new Date();
  since.setDate(since.getDate() - 30);

  const [
    { count: products, error: productsError },
    { count: orders, error: ordersError },
    { data: recent, error: recentError },
    { data: monthOrders, error: monthError },
    { data: stockRows, error: stockError },
    { data: refundData, error: refundError },
  ] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("orders").select("id", { count: "exact", head: true }),
    supabase.from("orders").select("id,order_number,status,total_amount,placed_at,shipping_address").order("placed_at", { ascending: false }).limit(8),
    supabase.from("orders").select("id,status,payment_status,total_amount,subtotal,discount_amount,placed_at").gte("placed_at", since.toISOString()).order("placed_at", { ascending: true }).limit(1000),
    supabase.from("products").select("id,stock_quantity,is_active"),
    supabase.from("refunds").select("id,order_id,amount,status,created_at").order("created_at", { ascending: false }).limit(1000),
  ]);

  let loadError: { message: string } | null | undefined = productsError || ordersError || recentError || monthError || stockError || refundError;
  type DashboardOrder = { id: string; status: string; payment_status: string; total_amount: number | null; subtotal: number | null; discount_amount: number | null; placed_at: string };
  let monthRows = (monthOrders ?? []) as unknown as DashboardOrder[];
  let paginationError = false;
  // Fetch in pages so stores with more than 1,000 recent orders are not silently truncated.
  if (!monthError && monthRows.length === 1000) {
    for (let offset = 1000; ; offset += 1000) {
      const { data: page, error: pageError } = await supabase
        .from("orders")
        .select("id,status,payment_status,total_amount,subtotal,discount_amount,placed_at")
        .gte("placed_at", since.toISOString())
        .order("placed_at", { ascending: true })
        .range(offset, offset + 999);
      if (pageError) { paginationError = true; break; }
      const rows = (page ?? []) as unknown as DashboardOrder[];
      monthRows = monthRows.concat(rows);
      if (rows.length < 1000) break;
    }
  }
  if (paginationError) loadError = new Error("Could not load all recent orders.");
  type DashboardRefund = { id: string; order_id: string; amount: number | string; status: string; created_at: string };
  let refundRows = (refundData ?? []) as unknown as DashboardRefund[];
  let refundPaginationError = false;
  if (!refundError && refundRows.length === 1000) {
    for (let offset = 1000; ; offset += 1000) {
      const { data: page, error: pageError } = await supabase
        .from("refunds").select("id,order_id,amount,status,created_at")
        .order("created_at", { ascending: false }).range(offset, offset + 999);
      if (pageError) { refundPaginationError = true; break; }
      const rows = (page ?? []) as unknown as DashboardRefund[];
      refundRows = refundRows.concat(rows);
      if (rows.length < 1000) break;
    }
  }
  if (refundPaginationError) loadError = new Error("Could not load all refund records.");
  const latestRefunds = refundRows.slice(0, 6);
  const latestRefundOrderIds = [...new Set(latestRefunds.map((refund) => refund.order_id))];
  const { data: refundOrders, error: refundOrdersError } = latestRefundOrderIds.length
    ? await supabase.from("orders").select("id,order_number").in("id", latestRefundOrderIds)
    : { data: [], error: null };
  if (refundOrdersError) loadError = refundOrdersError;
  const refundOrderNumbers = new Map((refundOrders ?? []).map((order) => [order.id, order.order_number]));
  const paidRows = monthRows.filter((order) =>
    ["paid", "partially_refunded", "refunded"].includes(order.payment_status) && order.status !== "cancelled"
  );
  const processedRefundByOrder = new Map<string, number>();
  for (const refund of refundRows) {
    if (refund.status !== "processed") continue;
    processedRefundByOrder.set(
      refund.order_id,
      (processedRefundByOrder.get(refund.order_id) ?? 0) + Number(refund.amount || 0)
    );
  }
  const netRevenueForOrder = (order: DashboardOrder) =>
    order.payment_status === "refunded"
      ? 0
      : Math.max(Number(order.total_amount || 0) - (processedRefundByOrder.get(order.id) ?? 0), 0);
  const paidOrderIds = paidRows.map((order) => order.id);
  const idBatches = Array.from({ length: Math.ceil(paidOrderIds.length / 100) }, (_, index) => paidOrderIds.slice(index * 100, (index + 1) * 100));
  const [itemBatches, costBatches, paymentBatches] = await Promise.all([
    Promise.all(idBatches.map((ids) => supabase.from("order_items").select("id,order_id,quantity").in("order_id", ids))),
    Promise.all(idBatches.map((ids) => supabase.from("order_item_costs").select("order_item_id,order_id,unit_cost").in("order_id", ids))),
    Promise.all(idBatches.map((ids) => supabase.from("payments").select("order_id,amount,currency,status").in("order_id", ids))),
  ]);
  const itemQueryError = itemBatches.find((batch) => batch.error)?.error;
  const costQueryError = costBatches.find((batch) => batch.error)?.error;
  const paymentQueryError = paymentBatches.find((batch) => batch.error)?.error;
  if (itemQueryError || costQueryError || paymentQueryError) loadError = itemQueryError || costQueryError || paymentQueryError;
  const orderItems = itemBatches.flatMap((batch) => batch.data ?? []);
  const itemCosts = costBatches.flatMap((batch) => batch.data ?? []);
  const paymentRows = paymentBatches.flatMap((batch) => batch.data ?? []);
  const successfulPaymentOrderIds = new Set(paymentRows.filter((payment) =>
    payment.status === "successful"
  ).map((payment) => payment.order_id));
  const paidOrdersWithoutPaymentLedger = paidRows.filter((order) =>
    !successfulPaymentOrderIds.has(order.id)
  ).length;
  const costByItem = new Map(itemCosts.map((cost) => [cost.order_item_id, Number(cost.unit_cost)]));
  const itemsByOrder = new Map<string, typeof orderItems>();
  for (const item of orderItems) {
    const existing = itemsByOrder.get(item.order_id) ?? [];
    existing.push(item);
    itemsByOrder.set(item.order_id, existing);
  }
  const fullyCostedPaidRows = paidRows.filter((order) => {
    const items = itemsByOrder.get(order.id) ?? [];
    return items.length > 0 && items.every((item) => costByItem.has(item.id));
  });
  const grossProfit = fullyCostedPaidRows.reduce((sum, order) => {
    const items = itemsByOrder.get(order.id) ?? [];
    const cost = items.reduce((itemSum, item) => itemSum + (costByItem.get(item.id) ?? 0) * Number(item.quantity || 0), 0);
    return sum + (Number(order.subtotal || 0) - Number(order.discount_amount || 0) - cost);
  }, 0);
  const monthOrderValue = paidRows.reduce((sum, order) => sum + netRevenueForOrder(order), 0);
  const pendingOrders = monthRows.filter((order) =>
    ["pending", "confirmed", "processing"].includes(order.status)
  ).length;
  const activeStock = (stockRows ?? []).filter((product) => product.is_active);
  const lowStock = activeStock.filter((product) => Number(product.stock_quantity || 0) > 0 && Number(product.stock_quantity || 0) <= 5).length;
  const outOfStock = activeStock.filter((product) => Number(product.stock_quantity || 0) <= 0).length;
  const trend = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() - (6 - index));
    const next = new Date(day); next.setDate(next.getDate() + 1);
    const value = paidRows.filter((order) => new Date(order.placed_at) >= day && new Date(order.placed_at) < next).reduce((sum, order) => sum + netRevenueForOrder(order), 0);
    return { label: day.toLocaleDateString("en-BD", { weekday: "short" }), value };
  });
  const maxTrend = Math.max(...trend.map((day) => day.value), 1);
  const averageOrderValue = paidRows.length ? monthOrderValue / paidRows.length : 0;
  const pendingRefunds = refundRows.filter((refund) => refund.status === "pending");
  const failedRefunds = refundRows.filter((refund) => refund.status === "failed");
  const processedRefunds = refundRows.filter((refund) => refund.status === "processed");
  const processedRefundTotal = processedRefunds.reduce((sum, refund) => sum + Number(refund.amount || 0), 0);

  return (
    <div className={styles.dashboardPage}>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">RYZORA CONTROL CENTRE</p>
          <h1>Dashboard</h1>
          <p>Store overview and daily operations.</p>
        </div>
        <Link className="button button-dark" href="/admin/products/new">+ Add product</Link>
      </div>

      {loadError ? (
        <div className="admin-panel" role="alert">
          <p className="empty-state">Some dashboard data could not be loaded. Refresh the page; if it continues, check the Admin database permissions.</p>
        </div>
      ) : (
        <>
          <div className="stats-grid admin-overview-grid">
            <div className="stat-card"><span>Total products</span><b>{products ?? 0}</b><small><Link href="/admin/products">Manage catalogue ↗</Link></small></div>
            <div className="stat-card"><span>All-time orders</span><b>{orders ?? 0}</b><small><Link href="/admin/orders">View orders ↗</Link></small></div>
            <div className="stat-card"><span>30-day net paid revenue</span><b>{money(monthOrderValue)}</b><small>Paid, partial & refunded orders · Processed refunds deducted</small></div>
            <div className="stat-card"><span>30-day gross profit before refunds (fully costed orders)</span><b>{fullyCostedPaidRows.length ? money(grossProfit) : "Not enough data"}</b><small>Calculated for {fullyCostedPaidRows.length} of {paidRows.length} paid orders with complete cost records</small></div>
            <div className="stat-card"><span>Pending fulfilment</span><b>{pendingOrders}</b><small><Link href="/admin/orders">Review queue ↗</Link></small></div>
            <div className="stat-card"><span>Low stock</span><b>{lowStock}</b><small><Link href="/admin/inventory">Stock at 1–5 units ↗</Link></small></div>
            <div className="stat-card"><span>Out of stock</span><b>{outOfStock}</b><small><Link href="/admin/inventory">Review inventory ↗</Link></small></div>
            <div className="stat-card"><span>Pending refunds</span><b>{pendingRefunds.length}</b><small><Link href="/admin/refunds">Review refunds ↗</Link></small></div>
            <div className="stat-card"><span>Failed refunds</span><b>{failedRefunds.length}</b><small><Link href="/admin/refunds?status=failed">Review failures ↗</Link></small></div>
            <div className="stat-card"><span>Total refunded</span><b>{money(processedRefundTotal)}</b><small>{processedRefunds.length} successfully processed refunds · all time</small></div>
            <div className="stat-card"><span>Paid orders without payment ledger</span><b>{paidOrdersWithoutPaymentLedger}</b><small>Last 30 days · Review captured payment records</small></div>
          </div>

          <section className={"admin-panel "+styles.performancePanel}>
            <div className="panel-head"><div><p className="eyebrow">LAST 7 DAYS</p><h2>Net paid revenue performance</h2></div><span className={styles.performanceTotal}>{money(trend.reduce((sum, day) => sum + day.value, 0))}</span></div>
            <div className={styles.revenueChart} role="img" aria-label="Daily net paid revenue for the last seven days">{trend.map((day) => <div className={styles.chartColumn} key={day.label}><b>{day.value ? money(day.value) : "—"}</b><div className={styles.chartTrack}><span style={{height:`${Math.max(day.value ? 8 : 2, day.value/maxTrend*100)}%`}}/></div><small>{day.label}</small></div>)}</div>
            <div className={styles.performanceFoot}><span>Average net revenue per paid order (30 days)</span><b>{money(averageOrderValue)}</b></div>
          </section>

          <section className="admin-panel admin-quick-actions">
            <div className="panel-head"><div><p className="eyebrow">SHORTCUTS</p><h2>Quick actions</h2></div><span>Common store tasks</span></div>
            <div className="admin-shortcut-grid">
              <Link href="/admin/products/new"><b>+ Add product</b><small>Create a new catalogue item</small></Link>
              <Link href="/admin/orders"><b>Manage orders ↗</b><small>Review and update fulfilment</small></Link>
              <Link href="/admin/inventory"><b>Check inventory ↗</b><small>Review low and unavailable stock</small></Link>
              <Link href="/admin/coupons"><b>Create promotion ↗</b><small>Set up a discount code</small></Link>
            </div>
          </section>

          <div className="admin-panel">
            <div className="panel-head">
              <div><p className="eyebrow">REFUND ACTIVITY</p><h2>Latest refunds</h2></div>
              <Link href="/admin/refunds">Manage refunds ↗</Link>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Order</th><th>Refund amount</th><th>Status</th><th>Created</th><th>Action</th></tr></thead>
                <tbody>
                  {latestRefunds.map((refund) => (
                    <tr key={refund.id}>
                      <td><Link href={`/admin/orders/${refund.order_id}`}><b>{refundOrderNumbers.get(refund.order_id) || "View order"}</b></Link></td>
                      <td>{money(Number(refund.amount || 0))}</td>
                      <td><span className="status">{refund.status}</span></td>
                      <td>{new Date(refund.created_at).toLocaleDateString("en-BD")}</td>
                      <td><Link href={`/admin/orders/${refund.order_id}`}>Open refund ↗</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!latestRefunds.length && <p className="empty-state">No refund activity yet.</p>}
            </div>
          </div>

          <div className="admin-panel">
            <div className="panel-head">
              <div><p className="eyebrow">LATEST ACTIVITY</p><h2>Recent orders</h2></div>
              <Link href="/admin/orders">View all orders ↗</Link>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>Amount</th><th>Date</th></tr></thead>
                <tbody>
                  {(recent ?? []).map((order) => {
                    const address = order.shipping_address as { recipient_name?: string; phone?: string } | null;
                    return (
                      <tr key={order.id}>
                        <td><Link href={`/admin/orders/${order.id}`}><b>{order.order_number}</b></Link></td>
                        <td>{address?.recipient_name || "Guest"}<small>{address?.phone || "—"}</small></td>
                        <td><span className="status">{order.status}</span></td>
                        <td>{money(order.total_amount)}</td>
                        <td>{new Date(order.placed_at).toLocaleDateString("en-BD")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!recent?.length && <p className="empty-state">Orders will appear here after customers checkout.</p>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
