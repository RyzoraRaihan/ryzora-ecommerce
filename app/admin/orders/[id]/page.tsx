import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";
import { updateOrderStatus, updatePaymentStatus } from "@/actions/admin";
import PrintInvoiceButton from "./print-invoice-button";
import CustomerContactActions from "./customer-contact-actions";
import styles from "./order-detail.module.css";

const statuses=["pending","confirmed","processing","shipped","delivered","cancelled"];

export default async function AdminOrderDetail({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const supabase=await createClient();
  const {data:order,error}=await supabase.from("orders").select("id,order_number,status,payment_status,payment_method,payment_reference,subtotal,discount_amount,delivery_fee,total_amount,currency,shipping_address,customer_note,placed_at,updated_at,order_items(id,product_name,sku,unit_price,quantity,line_total)").eq("id",id).maybeSingle();
  if(error||!order) notFound();
  const { data: statusHistory, error: historyError } = await supabase
    .from("order_status_history")
    .select("id,from_status,to_status,changed_at,source")
    .eq("order_id", id)
    .order("changed_at", { ascending: true });
  const { data: itemCostRows, error: itemCostError } = await supabase
    .from("order_item_costs")
    .select("order_item_id,unit_cost")
    .eq("order_id", id);
  const orderItems = order.order_items ?? [];
  const costByItem = new Map((itemCostRows ?? []).map((row) => [row.order_item_id, Number(row.unit_cost)]));
  const hasCompleteCost = orderItems.length > 0 && !itemCostError && orderItems.every((item) => costByItem.has(item.id));
  const purchaseCost = hasCompleteCost
    ? orderItems.reduce((sum, item) => sum + (costByItem.get(item.id) ?? 0) * Number(item.quantity || 0), 0)
    : null;
  const netMerchandiseSales = Number(order.subtotal || 0) - Number(order.discount_amount || 0);
  const orderGrossProfit = purchaseCost === null ? null : netMerchandiseSales - purchaseCost;
  const profitMargin = orderGrossProfit === null || netMerchandiseSales <= 0
    ? null
    : (orderGrossProfit / netMerchandiseSales) * 100;
  const isProfitEligible = order.payment_status === "paid" && order.status !== "cancelled" && order.status !== "refunded";
  const address=order.shipping_address as {recipient_name?:string;phone?:string;street_address?:string;district?:string;upazila?:string;thana?:string;division?:string};
  return <div className="admin-order-detail">
    <div className="admin-heading"><div><div className={styles.invoiceBrand}>RYZORA<small>Smart Choice. Better Life.</small></div><p className="eyebrow">ORDER FULFILMENT · ORDER INVOICE</p><h1>{order.order_number}</h1><p>Placed {new Date(order.placed_at).toLocaleString("en-BD",{dateStyle:"medium",timeStyle:"short"})}</p></div><div className={styles.invoiceActions}><Link href="/admin/orders" className="button button-light">← All orders</Link><PrintInvoiceButton/></div></div>
    <section className={styles.fulfilmentProgress} aria-label="Fulfilment progress">
      <div className={styles.progressHeading}><h2>Fulfilment progress</h2><span>{order.status.replaceAll("_"," ")}</span></div>
      {order.status==="cancelled"||order.status==="refunded" ? <p className={styles.progressException}>This order is {order.status}. Standard fulfilment progress is not applicable.</p> : <ol className={styles.progressSteps}>{["pending","confirmed","processing","shipped","delivered"].map((step,index)=>{const current=["pending","confirmed","processing","shipped","delivered"].indexOf(order.status);return <li key={step} className={index<=current?styles.progressDone:styles.progressUpcoming}><span>{index<current?"✓":index+1}</span><b>{step}</b></li>;})}</ol>}
    </section>
    <div className={styles.invoiceMeta}><div><span>Order status</span><b>{order.status}</b></div><div><span>Payment status</span><b>{order.payment_status}</b></div><div><span>Payment method</span><b>{order.payment_method==="COD"?"Cash on Delivery":order.payment_method||"—"}</b></div></div>
    <p className={styles.invoiceNotice}><b>Invoice copy:</b> Use Print / Save PDF to create a customer-ready order summary. Payment and fulfilment status are shown as currently recorded in the order.</p>
    <section className={styles.activityPanel} aria-label="Order activity history">
      <div className={styles.activityHeading}><h2>Order activity</h2><span>{statusHistory?.length ? `${statusHistory.length} record(s)` : "No history yet"}</span></div>
      <ol className={styles.activityList}>
        <li><span className={styles.activityDot}/> <div><b>Order placed</b><time dateTime={order.placed_at}>{new Date(order.placed_at).toLocaleString("en-BD",{dateStyle:"medium",timeStyle:"short"})}</time></div></li>
        {statusHistory?.map((event) => <li key={event.id}>
          <span className={event.source === "migration_baseline" ? styles.activityDot : styles.activityDotCurrent}/>
          <div>
            <b>{event.source === "migration_baseline" ? "Status recorded (history baseline)" : "Status changed"}</b>
            <time dateTime={event.changed_at}>{new Date(event.changed_at).toLocaleString("en-BD",{dateStyle:"medium",timeStyle:"short"})}</time>
            <time>{event.from_status ? `${event.from_status} → ${event.to_status}` : event.to_status}</time>
          </div>
        </li>)}
      </ol>
      {historyError
        ? <p className={styles.activityNote}>Status history will appear after the order-history database migration is applied. Existing order records are unchanged.</p>
        : <p className={styles.activityNote}>New fulfilment status changes are recorded automatically. Baseline entries show the status when history tracking begins; older changes are not reconstructed.</p>}
    </section>
    <div className="admin-order-grid">
      <section className={"admin-panel order-detail-panel "+styles.invoiceTable}><h2>Order items</h2><div className="table-wrap"><table><thead><tr><th>Product</th><th>SKU</th><th>Unit price</th><th>Qty</th><th>Total</th></tr></thead><tbody>{(order.order_items??[]).map(item=><tr key={item.id}><td>{item.product_name}</td><td>{item.sku||"—"}</td><td>{money(item.unit_price)}</td><td>{item.quantity}</td><td>{money(item.line_total)}</td></tr>)}</tbody></table></div>
      <div className="order-price-breakdown"><div><span>Subtotal</span><b>{money(order.subtotal)}</b></div><div><span>Discount</span><b>− {money(order.discount_amount)}</b></div><div><span>Delivery fee</span><b>{money(order.delivery_fee)}</b></div><div className="order-grand-total"><span>Grand total</span><b>{money(order.total_amount)}</b></div></div><section className={styles.profitSummary} aria-label="Order gross profit summary"><div className={styles.profitSummaryHead}><div><span>PRIVATE FINANCIAL SUMMARY</span><h3>Purchase cost & gross profit</h3></div><small>Admin only</small></div><div className={styles.profitMetrics}><div><span>Purchase cost</span><b>{isProfitEligible && purchaseCost !== null ? money(purchaseCost) : "Not available"}</b></div><div className={styles.profitPrimary}><span>Gross profit</span><b>{isProfitEligible && orderGrossProfit !== null ? money(orderGrossProfit) : "Not available"}</b></div><div><span>Profit margin</span><b>{isProfitEligible && profitMargin !== null ? `${profitMargin.toFixed(1)}%` : "—"}</b></div></div><p>{itemCostError ? "Private cost records could not be loaded." : !isProfitEligible ? "Profit is calculated only for paid, non-cancelled orders." : purchaseCost === null ? "Profit is unavailable because one or more order items do not have a saved purchase-cost snapshot." : "Based on discounted product sales less saved purchase cost. Delivery fee is excluded."}</p></section></section>
      <aside className={"admin-panel order-detail-panel "+styles.customerPanel}><h2>Customer & delivery</h2><dl className="order-detail-list"><dt>Recipient</dt><dd>{address?.recipient_name||"—"}</dd><dt>Phone</dt><dd>{address?.phone||"—"}{address?.phone ? <CustomerContactActions phone={address.phone}/> : null}</dd><dt>Address</dt><dd>{[address?.street_address,address?.thana,address?.upazila,address?.district,address?.division].filter(Boolean).join(", ")||"—"}</dd><dt>Payment</dt><dd>{order.payment_method==="COD"?"Cash on Delivery":order.payment_method||"—"}</dd><dt>Transaction ID</dt><dd>{order.payment_reference||"—"}</dd><dt>Payment status</dt><dd>{order.payment_status}</dd><dt>Customer note</dt><dd>{order.customer_note||"No note"}</dd></dl>
      <h2 className="order-status-heading">Verify payment</h2><form action={updatePaymentStatus} className="order-detail-status-form"><input type="hidden" name="id" value={order.id}/><select name="payment_status" defaultValue={order.payment_status}><option value="unpaid">Unpaid</option><option value="pending">Pending verification</option><option value="paid">Paid / Verified</option><option value="failed">Failed</option><option value="partially_refunded" disabled>Partially refunded (refund workflow unavailable)</option><option value="refunded" disabled>Refunded (refund workflow unavailable)</option></select><button className="button button-dark">Save payment status</button></form><p className={styles.activityNote}>Refund status is locked until an actual refund amount and provider transaction can be recorded and reconciled. Do not mark an order refunded from this screen.</p><h2 className="order-status-heading">Fulfilment status</h2><form action={updateOrderStatus} className="order-detail-status-form"><input type="hidden" name="id" value={order.id}/><select name="status" defaultValue={order.status}>{statuses.map(s=><option key={s} value={s}>{s}</option>)}</select><button className="button button-dark">Update status</button></form>
      </aside>
    </div>
  </div>;
}
