import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";
import { updateOrderStatus, updatePaymentStatus } from "@/actions/admin";
import OrderPrintActions from "@/components/order-print-actions";

const statuses=["pending","confirmed","processing","shipped","delivered","cancelled"];

export default async function AdminOrderDetail({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const supabase=await createClient();
  const {data:order,error}=await supabase.from("orders").select("id,order_number,status,payment_status,payment_method,payment_reference,subtotal,discount_amount,delivery_fee,total_amount,currency,shipping_address,customer_note,placed_at,order_items(id,product_name,sku,unit_price,quantity,line_total)").eq("id",id).maybeSingle();
  if(error||!order) notFound();
  const address=order.shipping_address as {recipient_name?:string;phone?:string;street_address?:string;district?:string;upazila?:string;thana?:string;division?:string};
  const fullAddress=[address?.street_address,address?.thana,address?.upazila,address?.district,address?.division].filter(Boolean).join(", ");
  return <div className="admin-order-detail">
    <div className="admin-heading"><div><p className="eyebrow">ORDER FULFILMENT</p><h1>{order.order_number}</h1><p>Placed {new Date(order.placed_at).toLocaleString("en-BD",{dateStyle:"medium",timeStyle:"short"})}</p></div><Link href="/admin/orders" className="button button-light">← All orders</Link></div>
    <OrderPrintActions orderNumber={order.order_number} placedAt={order.placed_at} recipient={address?.recipient_name||"Customer"} phone={address?.phone||""} address={fullAddress} payment={order.payment_method==="COD"?"Cash on Delivery":order.payment_method||"—"} items={(order.order_items??[]).map(item=>({product_name:item.product_name,sku:item.sku,unit_price:Number(item.unit_price),quantity:item.quantity,line_total:Number(item.line_total)}))} subtotal={Number(order.subtotal)} discount={Number(order.discount_amount)} delivery={Number(order.delivery_fee)} total={Number(order.total_amount)} />
    <div className="admin-order-grid">
      <section className="admin-panel order-detail-panel"><h2>Items ordered</h2><div className="table-wrap"><table><thead><tr><th>Product</th><th>SKU</th><th>Unit price</th><th>Qty</th><th>Total</th></tr></thead><tbody>{(order.order_items??[]).map(item=><tr key={item.id}><td>{item.product_name}</td><td>{item.sku||"—"}</td><td>{money(item.unit_price)}</td><td>{item.quantity}</td><td>{money(item.line_total)}</td></tr>)}</tbody></table></div>
      <div className="order-price-breakdown"><div><span>Subtotal</span><b>{money(order.subtotal)}</b></div><div><span>Discount</span><b>− {money(order.discount_amount)}</b></div><div><span>Delivery fee</span><b>{money(order.delivery_fee)}</b></div><div className="order-grand-total"><span>Grand total</span><b>{money(order.total_amount)}</b></div></div></section>
      <aside className="admin-panel order-detail-panel"><h2>Customer & delivery</h2><dl className="order-detail-list"><dt>Recipient</dt><dd>{address?.recipient_name||"—"}</dd><dt>Phone</dt><dd>{address?.phone||"—"}</dd><dt>Address</dt><dd>{[address?.street_address,address?.thana,address?.upazila,address?.district,address?.division].filter(Boolean).join(", ")||"—"}</dd><dt>Payment</dt><dd>{order.payment_method==="COD"?"Cash on Delivery":order.payment_method||"—"}</dd><dt>Transaction ID</dt><dd>{order.payment_reference||"—"}</dd><dt>Payment status</dt><dd>{order.payment_status}</dd><dt>Customer note</dt><dd>{order.customer_note||"No note"}</dd></dl>
      <h2 className="order-status-heading">Verify payment</h2><form action={updatePaymentStatus} className="order-detail-status-form"><input type="hidden" name="id" value={order.id}/><select name="payment_status" defaultValue={order.payment_status}><option value="pending">Pending verification</option><option value="paid">Paid / Verified</option><option value="failed">Failed</option><option value="refunded">Refunded</option></select><button className="button button-dark">Save payment status</button></form><h2 className="order-status-heading">Fulfilment status</h2><form action={updateOrderStatus} className="order-detail-status-form"><input type="hidden" name="id" value={order.id}/><select name="status" defaultValue={order.status}>{statuses.map(s=><option key={s} value={s}>{s}</option>)}</select><button className="button button-dark">Update status</button></form>
      </aside>
    </div>
  </div>;
}
