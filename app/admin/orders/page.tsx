import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";
import { updateOrderStatus } from "@/actions/admin";

const statuses = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

export default async function OrdersAdmin() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("id,order_number,status,payment_status,payment_method,total_amount,placed_at,shipping_address")
    .order("placed_at", { ascending: false })
    .limit(100);

  return (
    <>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">FULFILMENT</p>
          <h1>Orders</h1>
          <p>Review orders and update fulfilment status.</p>
        </div>
      </div>
      <div className="admin-panel table-wrap">
        {error ? (
          <p className="empty-state" role="alert">
            Could not load orders: {error.message}
          </p>
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Payment</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Update</th>
                </tr>
              </thead>
              <tbody>
                {(data ?? []).map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/admin/orders/${o.id}`}>
                        <b>{o.order_number}</b>
                      </Link>
                      <small>{new Date(o.placed_at).toLocaleString("en-BD")}</small>
                    </td>
                    <td>
                      {(o.shipping_address as any)?.recipient_name}
                      <small>{(o.shipping_address as any)?.phone}</small>
                    </td>
                    <td>
                      {o.payment_method ?? "—"}
                      <small>{o.payment_status}</small>
                    </td>
                    <td>{money(o.total_amount)}</td>
                    <td><span className="status">{o.status}</span></td>
                    <td>
                      <form action={updateOrderStatus} className="status-form">
                        <input type="hidden" name="id" value={o.id} />
                        <select name="status" defaultValue={o.status}>
                          {statuses.map((status) => (
                            <option key={status} value={status}>{status}</option>
                          ))}
                        </select>
                        <button className="mini-button">Save</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data?.length && <p className="empty-state">No orders yet.</p>}
          </>
        )}
      </div>
    </>
  );
}
