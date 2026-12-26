import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";
import { updateOrderStatus, updatePaymentStatus, createRefund, processRefund, setRefundOutcome, reconcileLegacyCodPayment } from "@/actions/admin";
import PrintInvoiceButton from "./print-invoice-button";
import CustomerContactActions from "./customer-contact-actions";
import styles from "./order-detail.module.css";

const statuses=["pending","confirmed","processing","shipped","delivered","cancelled"];
const allowedNextStatuses: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export default async function AdminOrderDetail({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const supabase=await createClient();
  const {data:order,error}=await supabase.from("orders").select("id,order_number,status,payment_status,payment_method,payment_reference,subtotal,discount_amount,delivery_fee,total_amount,currency,shipping_address,customer_note,placed_at,updated_at,order_items(id,product_name,sku,unit_price,quantity,line_total)").eq("id",id).maybeSingle();
  if(error||!order) notFound();
  const { data: refunds, error: refundsError } = await supabase
    .from("refunds")
    .select("id,payment_id,amount,currency,refund_method,provider_reference,reason,notes,status,created_at,processed_at,failure_reason,failed_at")
    .eq("order_id", id)
    .order("created_at", { ascending: false });
  const { data: paymentRows, error: paymentsError } = await supabase
    .from("payments")
    .select("id,provider,provider_transaction_id,amount,currency,status,paid_at,created_at")
    .eq("order_id", id)
    .order("created_at", { ascending: false });

  const { data: statusHistory, error: historyError } = await supabase
    .from("order_status_history")
    .select("id,from_status,to_status,changed_at,source")
    .eq("order_id", id)
    .order("changed_at", { ascending: true });
  const { data: paymentRefundAudit, error: paymentRefundAuditError } = await supabase
    .from("payment_refund_audit")
    .select("id,entity_type,entity_id,action,actor_id,actor_role,old_values,new_values,created_at")
    .eq("order_id", id)
    .order("created_at", { ascending: false })
    .limit(100);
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
  const processedRefundTotal = (refunds ?? [])
    .filter((refund) => refund.status === "processed")
    .reduce((sum, refund) => sum + Number(refund.amount || 0), 0);
  const canReconcileLegacyCod = !paymentsError && (paymentRows ?? []).length === 0 &&
    order.payment_status === "paid" && order.status === "delivered" &&
    ["cod", "cash on delivery"].includes(String(order.payment_method || "").toLowerCase());
  const successfulPaymentRows = (paymentRows ?? []).filter((payment) => payment.status === "successful");
  const successfulPaymentTotal = successfulPaymentRows.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const paymentCurrencyMismatch = (paymentRows ?? []).some((payment) => payment.currency !== order.currency);
  const paymentById = new Map((paymentRows ?? []).map((payment) => [payment.id, payment]));

  const pendingRefundReserved = (refunds ?? [])
    .filter((refund) => refund.status === "pending")
    .reduce((sum, refund) => sum + Number(refund.amount || 0), 0);
  const remainingRefundable = Math.max(Number(order.total_amount || 0) - processedRefundTotal - pendingRefundReserved, 0);
  const canCreateRefund = !refundsError &&
    ["paid", "partially_refunded"].includes(order.payment_status) &&
    remainingRefundable > 0;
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
      <aside className={"admin-panel order-detail-panel "+styles.customerPanel}><h2>Customer & delivery</h2><dl className="order-detail-list"><dt>Recipient</dt><dd>{address?.recipient_name||"—"}</dd><dt>Phone</dt><dd>{address?.phone||"—"}{address?.phone ? <CustomerContactActions phone={address.phone}/> : null}</dd><dt>Address</dt><dd>{[address?.street_address,address?.thana,address?.upazila,address?.district,address?.division].filter(Boolean).join(", ")||"—"}</dd><dt>Payment</dt><dd>{order.payment_method==="COD"?"Cash on Delivery":order.payment_method||"—"}</dd><dt>Customer-submitted transaction ID</dt><dd>{order.payment_reference||"—"}</dd><dt>Payment status</dt><dd>{order.payment_status}</dd><dt>Customer note</dt><dd>{order.customer_note||"No note"}</dd></dl>
      <h2 className="order-status-heading">Verify payment</h2><form action={updatePaymentStatus} className="order-detail-status-form"><input type="hidden" name="id" value={order.id}/><select name="payment_status" defaultValue={order.payment_status}><option value="unpaid">Unpaid</option><option value="pending">Pending verification</option><option value="paid">Paid / Verified</option><option value="failed">Failed</option><option value="partially_refunded" disabled>Partially refunded (managed by Refund Ledger)</option><option value="refunded" disabled>Refunded (managed by Refund Ledger)</option></select><button className="button button-dark">Save payment status</button></form><p className={styles.activityNote}>A customer-submitted transaction ID is only a claim, not proof of payment. Confirm it in the provider account before selecting Paid / Verified. Use the Refund Ledger below for actual refund transactions.</p>
      <section className={styles.refundPanel} aria-label="Payment transaction ledger">
        <div className={styles.refundHeader}><div><span>CAPTURED PAYMENT RECONCILIATION</span><h2>Payment ledger</h2></div><small>{paymentRows?.length ?? 0} record(s)</small></div>
        {paymentsError ? <p className={styles.activityNote}>Payment transaction records could not be loaded. Refresh or check Admin database permissions.</p> : paymentRows?.length ? <>
          <div className={styles.refundTotals}>
            <div><span>Successful payments</span><b>{money(successfulPaymentTotal)}</b></div>
            <div><span>Order total</span><b>{money(Number(order.total_amount || 0))}</b></div>
            <div><span>Difference</span><b>{money(Number(order.total_amount || 0) - successfulPaymentTotal)}</b></div>
          </div>
          {paymentCurrencyMismatch ? <p className={styles.activityNote}>Warning: one or more payment currencies do not match the order currency ({order.currency}).</p> : null}
          <ol className={styles.refundList}>{paymentRows.map((payment) => <li key={payment.id}>
            <div className={styles.refundRecordTop}><b>{money(Number(payment.amount || 0))} · {(payment.provider || "Unknown provider").replaceAll("_"," ")}</b><span className={payment.status === "successful" ? styles.refundProcessed : payment.status === "failed" ? styles.refundFailed : styles.refundPending}>{payment.status}</span></div>
            {payment.provider_transaction_id ? <small>Payment transaction: {payment.provider_transaction_id}</small> : null}
            <small>Currency: {payment.currency}</small>
            {payment.paid_at ? <time>Paid {new Date(payment.paid_at).toLocaleString("en-BD",{dateStyle:"medium",timeStyle:"short"})}</time> : null}
          </li>)}</ol>
          {successfulPaymentTotal < Number(order.total_amount || 0) ? <p className={styles.activityNote}>Recorded successful payments are below the order total. Refund eligibility currently remains order-level; reconcile the captured amount before processing any external refund.</p> : null}
        </> : <>
          <p className={styles.activityNote}>No payment transaction rows are recorded for this order. The current paid status is order-level verification, not a captured-payment ledger entry.</p>
          {canReconcileLegacyCod ? <form action={reconcileLegacyCodPayment} className={styles.refundCreateForm}>
            <input type="hidden" name="order_id" value={order.id}/>
            <h3>Legacy COD reconciliation</h3>
            <p>This does not change the order status. Confirm only if the COD cash was actually collected. The action records an admin-attested historical payment.</p>
            <label className={styles.activityNote}><input type="checkbox" name="confirm_cash_received" required/> I confirm the full COD amount was received for this delivered order.</label>
            <label>Admin reconciliation note<textarea name="admin_note" required minLength={5} maxLength={1000} rows={3} placeholder="Describe the basis for confirming the historical cash collection."/></label>
            <button className="button button-dark">Confirm & reconcile legacy payment</button>
          </form> : null}
        </>}
      </section>
      <section className={styles.refundPanel} aria-label="Refund ledger">
        <div className={styles.refundHeader}><div><span>PAYMENT RECONCILIATION</span><h2>Refund ledger</h2></div><small>{refunds?.length ?? 0} record(s)</small></div>
        <div className={styles.refundTotals}>
          <div><span>Processed refunds</span><b>{money(processedRefundTotal)}</b></div>
          <div><span>Pending reserved</span><b>{money(pendingRefundReserved)}</b></div>
          <div><span>Available to request</span><b>{money(remainingRefundable)}</b></div>
        </div>
        {refundsError ? <p className={styles.activityNote}>Refund records could not be loaded. Refresh or check the database migration.</p> : null}
        {refunds?.length ? <ol className={styles.refundList}>{refunds.map((refund) => <li key={refund.id}>
          <div className={styles.refundRecordTop}><b>{money(refund.amount)} · {refund.refund_method.replaceAll("_"," ")}</b><span className={refund.status === "processed" ? styles.refundProcessed : refund.status === "failed" ? styles.refundFailed : refund.status === "cancelled" ? styles.refundCancelled : styles.refundPending}>{refund.status}</span></div>
          <p>{refund.reason}</p>
          <time>{new Date(refund.created_at).toLocaleString("en-BD",{dateStyle:"medium",timeStyle:"short"})}</time>
          {refund.payment_id ? <small>Linked payment: {paymentById.get(refund.payment_id)?.provider_transaction_id || refund.payment_id}</small> : <small>Payment link: not recorded · Order-level refund</small>}
          {refund.provider_reference ? <small>Transaction: {refund.provider_reference}</small> : null}
          {refund.processed_at ? <small>Verified: {new Date(refund.processed_at).toLocaleString("en-BD",{dateStyle:"medium",timeStyle:"short"})}</small> : null}
          {refund.notes ? <small>Note: {refund.notes}</small> : null}
          {refund.failure_reason ? <small>Failure reason: {refund.failure_reason}</small> : null}
          {refund.failed_at ? <small>Failed: {new Date(refund.failed_at).toLocaleString("en-BD",{dateStyle:"medium",timeStyle:"short"})}</small> : null}
          {refund.status === "pending" ? <>
            <form action={processRefund} className={styles.refundProcessForm}>
              <input type="hidden" name="refund_id" value={refund.id}/><input type="hidden" name="order_id" value={order.id}/>
              <label>Actual refund transaction reference<input name="provider_reference" required minLength={4} maxLength={128} placeholder="Enter provider reference"/></label>
              <button className="button button-dark">Verify & process refund</button>
            </form>
            <form action={setRefundOutcome} className={styles.refundProcessForm}>
              <input type="hidden" name="refund_id" value={refund.id}/><input type="hidden" name="order_id" value={order.id}/><input type="hidden" name="outcome" value="failed"/>
              <label>Failure reason (required)<textarea name="failure_reason" required minLength={3} maxLength={1000} rows={2} placeholder="Why did the refund attempt fail?"/></label>
              <button className="button button-light">Mark refund failed</button>
            </form>
            <form action={setRefundOutcome} className={styles.refundProcessForm}>
              <input type="hidden" name="refund_id" value={refund.id}/><input type="hidden" name="order_id" value={order.id}/><input type="hidden" name="outcome" value="cancelled"/>
              <button className="button button-light">Cancel pending refund</button>
            </form>
          </> : null}
        </li>)}</ol> : <p className={styles.activityNote}>No refund records have been created for this order.</p>}
        {canCreateRefund ? <form action={createRefund} className={styles.refundCreateForm}>
          <input type="hidden" name="order_id" value={order.id}/>
          <h3>Record a refund request</h3>
          <p>This creates a pending record only. It does not change payment status until the actual transaction reference is verified.</p>
          <label>Refund amount (৳)<input name="amount" type="number" min="0.01" max={remainingRefundable.toFixed(2)} step="0.01" required/></label>
          <label>Refund method<select name="refund_method" required defaultValue=""><option value="" disabled>Select method</option><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="rocket">Rocket</option><option value="bank_transfer">Bank transfer</option><option value="cash">Cash</option><option value="card">Card</option><option value="other">Other</option></select></label>
          <label>Reason<input name="reason" required minLength={3} maxLength={500} placeholder="Reason for refund"/></label>
          <label>Internal note (optional)<textarea name="notes" maxLength={2000} rows={2}/></label>
          <button className="button button-dark">Create pending refund</button>
        </form> : <p className={styles.activityNote}>New refunds can be recorded only while the order has a refundable paid balance.</p>}
      </section>
      <section className={styles.refundPanel} aria-label="Payment and refund audit trail">
        <div className={styles.refundHeader}><div><span>IMMUTABLE DATABASE HISTORY</span><h2>Payment & refund audit trail</h2></div><small>{paymentRefundAudit?.length ?? 0} event(s)</small></div>
        {paymentRefundAuditError ? <p className={styles.activityNote}>Audit history could not be loaded. Check that the payment/refund audit migration is applied and Admin read access is available.</p> : paymentRefundAudit?.length ? <ol className={styles.refundList}>{paymentRefundAudit.map((event) => <li key={event.id}>
          <div className={styles.refundRecordTop}><b>{event.entity_type === "payment" ? "Payment" : "Refund"} · {event.action.toLowerCase()}</b><span className={styles.refundPending}>{event.actor_role || "system / service"}</span></div>
          <time>{new Date(event.created_at).toLocaleString("en-BD",{dateStyle:"medium",timeStyle:"short"})}</time>
          <small>Actor ID: {event.actor_id || "Not available (service / system context)"}</small>
          <details><summary>View recorded change</summary>
            {event.old_values ? <><small>Before</small><pre>{JSON.stringify(event.old_values,null,2)}</pre></> : null}
            {event.new_values ? <><small>After</small><pre>{JSON.stringify(event.new_values,null,2)}</pre></> : null}
          </details>
        </li>)}</ol> : <p className={styles.activityNote}>No payment or refund changes have been recorded for this order yet. New ledger changes are captured automatically.</p>}
        {paymentRefundAudit?.length === 100 ? <p className={styles.activityNote}>Showing the latest 100 audit events for this order.</p> : null}
      </section>
      <h2 className="order-status-heading">Fulfilment status</h2><form action={updateOrderStatus} className="order-detail-status-form"><input type="hidden" name="id" value={order.id}/><select name="status" defaultValue={order.status}>{statuses.filter((status) => status === order.status || allowedNextStatuses[order.status]?.includes(status)).map((status)=><option key={status} value={status}>{status}</option>)}</select><button className="button button-dark">Update status</button></form>
      </aside>
    </div>
  </div>;
}
