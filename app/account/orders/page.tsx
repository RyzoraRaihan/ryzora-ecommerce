import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";

const statusLabel: Record<string,string> = {
  pending: "Order received", confirmed: "Confirmed", processing: "Preparing",
  shipped: "On the way", delivered: "Delivered", cancelled: "Cancelled"
};

export default async function CustomerOrdersPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login?next=/account/orders");

  const { data: orders, error } = await supabase
    .from("orders")
    .select("id,order_number,status,payment_status,payment_method,subtotal,delivery_fee,total_amount,placed_at,shipping_address,order_items(id,product_name,sku,unit_price,quantity,line_total)")
    .eq("user_id", user.id)
    .order("placed_at", { ascending: false })
    .limit(50);

  return <main className="container customer-orders">
    <div className="orders-heading"><div><p className="eyebrow">YOUR RYZORA ACCOUNT</p><h1>My orders</h1><p>Track your purchases and review order details.</p></div><Link className="button button-dark" href="/">Continue shopping</Link></div>
    {error ? <div className="orders-empty"><h2>Orders could not be loaded</h2><p>Please refresh the page or contact RYZORA support.</p></div> :
      !orders?.length ? <div className="orders-empty"><h2>No orders yet</h2><p>Your orders and their latest fulfilment status will appear here.</p><Link href="/">Explore the collection →</Link></div> :
      <div className="customer-order-list">{orders.map(order => {
        const address = order.shipping_address as {recipient_name?:string;phone?:string;street_address?:string;division?:string;district?:string;upazila?:string;thana?:string};
        return <article className="customer-order-card" key={order.id}>
          <div className="customer-order-top"><div><span className="eyebrow">ORDER</span><h2>{order.order_number}</h2><p>{new Date(order.placed_at).toLocaleString("en-BD",{dateStyle:"medium",timeStyle:"short"})}</p></div><span className={"order-status status-"+order.status}>{statusLabel[order.status] ?? order.status}</span></div>
          <div className="customer-order-items">{(order.order_items ?? []).map(item => <div className="customer-order-item" key={item.id}><span>{item.product_name} <small>× {item.quantity}</small></span><b>{money(item.line_total)}</b></div>)}</div>
          <div className="customer-order-bottom"><div><span>Payment</span><b>{order.payment_method === "cod" ? "Cash on Delivery" : order.payment_method ?? "—"} · {order.payment_status}</b></div><div><span>Delivery to</span><b>{address?.recipient_name ?? "—"} · {address?.phone ?? ""}</b><small>{[address?.street_address,address?.thana,address?.upazila,address?.district,address?.division].filter(Boolean).join(", ")}</small></div><div className="customer-order-total"><span>Order total</span><b>{money(order.total_amount)}</b></div></div>
        </article>;
      })}</div>
    }
  </main>;
}
