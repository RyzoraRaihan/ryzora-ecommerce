import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";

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
  ] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("orders").select("id", { count: "exact", head: true }),
    supabase.from("orders").select("id,order_number,status,total_amount,placed_at,shipping_address").order("placed_at", { ascending: false }).limit(8),
    supabase.from("orders").select("status,total_amount").gte("placed_at", since.toISOString()).limit(5000),
    supabase.from("products").select("id,stock_quantity,is_active"),
  ]);

  const loadError = productsError || ordersError || recentError || monthError || stockError;
  const monthRows = monthOrders ?? [];
  const monthOrderValue = monthRows
    .filter((order) => order.status !== "cancelled")
    .reduce((sum, order) => sum + Number(order.total_amount || 0), 0);
  const pendingOrders = monthRows.filter((order) =>
    ["pending", "confirmed", "processing"].includes(order.status)
  ).length;
  const activeStock = (stockRows ?? []).filter((product) => product.is_active);
  const lowStock = activeStock.filter((product) => Number(product.stock_quantity || 0) > 0 && Number(product.stock_quantity || 0) <= 5).length;
  const outOfStock = activeStock.filter((product) => Number(product.stock_quantity || 0) <= 0).length;

  return (
    <>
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
            <div className="stat-card"><span>30-day order value</span><b>{money(monthOrderValue)}</b><small>Excludes cancelled orders</small></div>
            <div className="stat-card"><span>Pending fulfilment</span><b>{pendingOrders}</b><small><Link href="/admin/orders">Review queue ↗</Link></small></div>
            <div className="stat-card"><span>Low stock</span><b>{lowStock}</b><small><Link href="/admin/inventory">Stock at 1–5 units ↗</Link></small></div>
            <div className="stat-card"><span>Out of stock</span><b>{outOfStock}</b><small><Link href="/admin/inventory">Review inventory ↗</Link></small></div>
          </div>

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
    </>
  );
}
