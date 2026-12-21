import Link from "next/link";
import { acknowledgeFinancialSecurityEvent, reviewFinancialSecurityEvent } from "@/actions/admin";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";
import styles from "./security.module.css";

type AuditEvent = {
  id: string; entity_type: "payment" | "refund"; entity_id: string; order_id: string;
  action: string; actor_id: string | null; actor_role: string | null;
  old_values: Record<string, unknown> | null; new_values: Record<string, unknown> | null; created_at: string;
};
type RefundRow = { id: string; order_id: string; amount: number | string; currency: string; status: string; created_at: string };
type PaymentRow = { id: string; order_id: string; amount: number | string; currency: string; status: string; provider: string; created_at: string };
type OrderRow = { id: string; order_number: string; currency: string; total_amount: number | string; status: string; payment_status: string };
type SecurityEvent = { id: string; event_type: string; order_id: string; refund_id: string | null; actor_id: string; error_code: string | null; created_at: string };
type EventReview = { event_id: string; status: "reviewed" | "ignored"; review_note: string; reviewed_by: string; reviewed_at: string; last_updated_by: string | null; created_by: string };
type EventAcknowledgement = { event_id: string; acknowledged_by: string; acknowledged_at: string };
type SecurityNotification = { id: string; event_id: string; event_type: string; order_id: string; refund_id: string | null; severity: "high" | "medium"; title: string; summary: string; created_at: string };

export default async function FinancialSecurityPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const params = await searchParams;
  const validDate = (value?: string) => {
    if (!value || value.length !== 10 || value[4] !== "-" || value[7] !== "-") return "";
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value ? value : "";
  };
  const validFrom = validDate(params.from);
  const validTo = validDate(params.to);
  const fromDate = validFrom ? new Date(`${validFrom}T00:00:00.000Z`) : new Date(Date.now() - 7 * 86400000);
  const toDate = validTo ? new Date(`${validTo}T23:59:59.999Z`) : new Date();
  const fromIso = fromDate.toISOString();
  const toIso = toDate.toISOString();
  const now = Date.now();
  const dailyFromIso = new Date(now - 24 * 3600000).toISOString();
  const supabase = await createClient();
  const [auditResult, refundsResult, paymentsResult, securityEventsResult, notificationsResult, dailyEventsResult, dailyAuditResult, dailyFailedRefundsResult, allPendingRefundsResult] = await Promise.all([
    supabase.from("payment_refund_audit")
      .select("id,entity_type,entity_id,order_id,action,actor_id,actor_role,old_values,new_values,created_at")
      .gte("created_at", fromIso).lte("created_at", toIso)
      .order("created_at", { ascending: false }).limit(500),
    supabase.from("refunds")
      .select("id,order_id,amount,currency,status,created_at")
      .in("status", ["pending", "failed", "processed"])
      .gte("created_at", fromIso).lte("created_at", toIso)
      .order("created_at", { ascending: false }).limit(500),
    supabase.from("payments")
      .select("id,order_id,amount,currency,status,provider,created_at")
      .eq("status", "successful").gte("created_at", fromIso).lte("created_at", toIso)
      .order("created_at", { ascending: false }).limit(500),
    supabase.from("financial_security_events")
      .select("id,event_type,order_id,refund_id,actor_id,error_code,created_at")
      .gte("created_at", fromIso).lte("created_at", toIso)
      .order("created_at", { ascending: false }).limit(500),
    supabase.from("financial_security_notifications")
      .select("id,event_id,event_type,order_id,refund_id,severity,title,summary,created_at")
      .gte("created_at", fromIso).lte("created_at", toIso)
      .order("created_at", { ascending: false }).limit(50),
    supabase.from("financial_security_events")
      .select("id,event_type,order_id,refund_id,actor_id,error_code,created_at")
      .gte("created_at", dailyFromIso).order("created_at", { ascending: false }).limit(500),
    supabase.from("payment_refund_audit")
      .select("id,created_at").gte("created_at", dailyFromIso)
      .order("created_at", { ascending: false }).limit(500),
    supabase.from("refunds")
      .select("id,order_id,amount,currency,status,created_at").eq("status", "failed")
      .gte("created_at", dailyFromIso).order("created_at", { ascending: false }).limit(500),
    supabase.from("refunds")
      .select("id,order_id,amount,currency,status,created_at").eq("status", "pending")
      .order("created_at", { ascending: false }).limit(500),
  ]);
  const audit = (auditResult.data ?? []) as AuditEvent[];
  const refunds = (refundsResult.data ?? []) as RefundRow[];
  const payments = (paymentsResult.data ?? []) as PaymentRow[];
  const securityEvents = (securityEventsResult.data ?? []) as SecurityEvent[];
  const notifications = (notificationsResult.data ?? []) as SecurityNotification[];
  const dailySecurityEvents = (dailyEventsResult.data ?? []) as SecurityEvent[];
  const dailyAudit = dailyAuditResult.data ?? [];
  const dailyFailedRefunds = dailyFailedRefundsResult.data ?? [];
  const allPendingRefunds = (allPendingRefundsResult.data ?? []) as RefundRow[];
  const dailyAcknowledgementsResult = dailySecurityEvents.length
    ? await supabase.from("financial_security_event_acknowledgements").select("event_id").in("event_id", dailySecurityEvents.map((event) => event.id))
    : { data: [], error: null };
  const dailyAcknowledgedIds = new Set((dailyAcknowledgementsResult.data ?? []).map((row: { event_id: string }) => row.event_id));
  const dailyCriticalAwaiting = dailySecurityEvents.filter((event) => !dailyAcknowledgedIds.has(event.id) && now - new Date(event.created_at).getTime() >= 15 * 60000);
  const dailyAgedPending = allPendingRefunds.filter((refund) => now - new Date(refund.created_at).getTime() > 24 * 3600000);
  const reviewsResult = securityEvents.length
    ? await supabase.from("financial_security_event_reviews")
        .select("event_id,status,review_note,reviewed_by,reviewed_at,last_updated_by,created_by")
        .in("event_id", securityEvents.map((event) => event.id))
    : { data: [], error: null };
  const acknowledgementResult = securityEvents.length ? await supabase.from("financial_security_event_acknowledgements").select("event_id,acknowledged_by,acknowledged_at").in("event_id", securityEvents.map((event) => event.id)) : { data: [], error: null };
  const acknowledgements = (acknowledgementResult.data ?? []) as EventAcknowledgement[];
  const acknowledgementByEvent = new Map(acknowledgements.map((ack) => [ack.event_id, ack]));
  const eventReviews = (reviewsResult.data ?? []) as EventReview[];
  const reviewByEvent = new Map(eventReviews.map((review) => [review.event_id, review]));
  const unreviewedSecurityEvents = securityEvents.filter((event) => !reviewByEvent.has(event.id));
  const loadError = auditResult.error || refundsResult.error || paymentsResult.error || securityEventsResult.error || notificationsResult.error || dailyEventsResult.error || dailyAuditResult.error || dailyFailedRefundsResult.error || allPendingRefundsResult.error || dailyAcknowledgementsResult.error || reviewsResult.error || acknowledgementResult.error;
  const orderIds = [...new Set([...refunds.map((r) => r.order_id), ...payments.map((p) => p.order_id), ...audit.map((e) => e.order_id), ...securityEvents.map((e) => e.order_id)])];
  const orderBatches = await Promise.all(Array.from({ length: Math.ceil(orderIds.length / 100) }, (_, i) =>
    supabase.from("orders").select("id,order_number,currency,total_amount,status,payment_status")
      .in("id", orderIds.slice(i * 100, (i + 1) * 100))
  ));
  const orderError = orderBatches.find((batch) => batch.error)?.error;
  const orders = orderBatches.flatMap((batch) => (batch.data ?? []) as OrderRow[]);
  const orderById = new Map(orders.map((order) => [order.id, order]));
  const pending = refunds.filter((r) => r.status === "pending");
  const agedPending = pending.filter((r) => now - new Date(r.created_at).getTime() > 24 * 3600000);
  const failed = refunds.filter((r) => r.status === "failed");
  const paymentMismatch = payments.filter((p) => {
    const order = orderById.get(p.order_id);
    return order && (p.currency.trim() !== order.currency.trim() || Number(p.amount) > Number(order.total_amount) + 0.009);
  });
  const refundMismatch = refunds.filter((r) => {
    if (r.status !== "processed") return false;
    const order = orderById.get(r.order_id);
    return order && r.currency.trim() !== order.currency.trim();
  });
  const actorCounts = new Map<string, number>();
  for (const event of audit) {
    if (event.actor_id && now - new Date(event.created_at).getTime() <= 15 * 60000) {
      actorCounts.set(event.actor_id, (actorCounts.get(event.actor_id) ?? 0) + 1);
    }
  }
  const highActivityActors = [...actorCounts.entries()].filter(([, count]) => count >= 5);
  const entityCounts = new Map<string, number>();
  for (const event of audit) {
    if (now - new Date(event.created_at).getTime() <= 86400000) {
      const key = event.entity_type + ":" + event.entity_id;
      entityCounts.set(key, (entityCounts.get(key) ?? 0) + 1);
    }
  }
  const frequentChanges = [...entityCounts.entries()].filter(([, count]) => count >= 4);
  const recentSecurityEvents = securityEvents;
  const actorFailureCounts = new Map<string, number>();
  for (const event of securityEvents) {
    if (now - new Date(event.created_at).getTime() <= 15 * 60000) actorFailureCounts.set(event.actor_id, (actorFailureCounts.get(event.actor_id) ?? 0) + 1);
  }
  const repeatedFailureActors = [...actorFailureCounts.entries()].filter(([, count]) => count >= 3);
  const findings = agedPending.length + failed.length + paymentMismatch.length + refundMismatch.length + highActivityActors.length + frequentChanges.length + repeatedFailureActors.length + unreviewedSecurityEvents.length;
  const dataLimited = audit.length === 500 || refunds.length === 500 || payments.length === 500 || securityEvents.length === 500;
  const displayTime = (value: string) => new Date(value).toLocaleString("en-BD", { dateStyle: "medium", timeStyle: "short" });
  const severityFor = (event: SecurityEvent) => { const age = now - new Date(event.created_at).getTime(); if (!acknowledgementByEvent.has(event.id) && age >= 15 * 60000) return "CRITICAL"; return event.event_type === "payment_verification_failed" || event.event_type === "refund_processing_failed" ? "HIGH" : "MEDIUM"; };

  return <div className={styles.page}>
    <div className="admin-heading"><div><p className="eyebrow">RYZORA CONTROL CENTRE</p><h1>Financial security</h1><p>Read-only monitoring for payment and refund integrity.</p></div><Link className="button button-light" href="/admin">Back to dashboard</Link></div>
    {loadError || orderError ? <div className="admin-panel" role="alert"><p className="empty-state">Security monitoring data could not be fully loaded. No partial result is presented as complete. Check Admin database permissions and refresh.</p></div> : <>
      <form className={styles.dateFilter} method="get"><label>From <input type="date" name="from" defaultValue={validFrom || fromDate.toISOString().slice(0,10)} /></label><label>To <input type="date" name="to" defaultValue={validTo || toDate.toISOString().slice(0,10)} /></label><button type="submit">Apply date range</button><Link href="/admin/financial-security">Reset · 7 days</Link></form>
      <div className={styles.statusBanner}><span className={findings ? styles.warningDot : styles.okDot}/><div><b>{findings ? `${findings} monitoring signal(s) need review` : "No monitoring signals in the selected date range"}</b><small>Rules inspect recorded ledger data only. They do not detect failed database requests that were never logged.</small></div></div>
      <div className={styles.metrics}>
        <div><span>Audit events · selected range</span><b>{audit.length}</b></div>
        <div><span>Pending refunds · 24h+</span><b>{agedPending.length}</b></div>
        <div><span>Failed refunds · 7 days</span><b>{failed.length}</b></div>
        <div><span>Payment amount/currency flags</span><b>{paymentMismatch.length}</b></div>
        <div><span>Processed refund currency flags</span><b>{refundMismatch.length}</b></div>
        <div><span>High-activity actors · 15 min</span><b>{highActivityActors.length}</b></div>
        <div><span>Failed admin attempts · selected range</span><b>{recentSecurityEvents.length}</b></div>
        <div><span>Unreviewed failed attempts</span><b>{unreviewedSecurityEvents.length}</b></div>
        <div><span>Critical alerts awaiting acknowledgement (15m+)</span><b>{securityEvents.filter((event) => !acknowledgementByEvent.has(event.id) && now - new Date(event.created_at).getTime() >= 15 * 60000).length}</b></div>
      </div>
      <section className="admin-panel">
        <div className="panel-head"><div><p className="eyebrow">DAILY SECURITY REPORT</p><h2>Last 24 hours</h2></div><span>Rolling 24-hour snapshot</span></div>
        <div className={styles.dailyReport}>
          <div><span>New security alerts</span><b>{dailySecurityEvents.length}</b></div>
          <div><span>Critical · unacknowledged 15m+</span><b>{dailyCriticalAwaiting.length}</b></div>
          <div><span>Failed refunds</span><b>{dailyFailedRefunds.length}</b></div>
          <div><span>Payment/refund ledger activity</span><b>{dailyAudit.length}</b></div>
          <div><span>Pending refunds · older than 24h</span><b>{dailyAgedPending.length}</b></div>
        </div>
        {dailySecurityEvents.length === 500 || dailyAudit.length === 500 || dailyFailedRefunds.length === 500 || allPendingRefunds.length === 500 ? <p className={styles.note}>Daily report reached a 500-row query cap. Counts may be incomplete; inspect the underlying records before relying on this snapshot.</p> : <p className={styles.reportFootnote}>Generated from recorded database events and ledger rows. This is an on-demand report, not a scheduled email.</p>}
      </section>
      {dataLimited ? <p className={styles.note}>A query reached its 500-record display limit. Counts may be incomplete; review the underlying ledgers before treating this page as a full-period report.</p> : null}
      <section className="admin-panel">
        <div className="panel-head"><div><p className="eyebrow">REVIEW QUEUE</p><h2>Monitoring signals</h2></div><span>Evidence-based checks</span></div>
        <div className={styles.findings}>
          <article><div><b>Pending refunds older than 24 hours</b><span className={agedPending.length ? styles.flag : styles.clear}>{agedPending.length ? "HIGH · Review" : "Clear"}</span></div><p>Pending refund reservations that may need processing, failure recording, or cancellation.</p>
            {agedPending.length ? agedPending.slice(0, 10).map((r) => <Link key={r.id} href={`/admin/orders/${r.order_id}`}><span>Order {orderById.get(r.order_id)?.order_number || r.order_id.slice(0, 8)}</span><small>{money(Number(r.amount))} · {displayTime(r.created_at)}</small></Link>) : <small>No aged pending refunds found.</small>}
          </article>
          <article><div><b>Failed refund records · 7 days</b><span className={failed.length ? styles.flag : styles.clear}>{failed.length ? "HIGH · Review" : "Clear"}</span></div><p>Recorded failed outcomes; this does not include provider failures that were not entered into the ledger.</p>
            {failed.length ? failed.slice(0, 10).map((r) => <Link key={r.id} href={`/admin/orders/${r.order_id}`}><span>Order {orderById.get(r.order_id)?.order_number || r.order_id.slice(0, 8)}</span><small>{money(Number(r.amount))} · {displayTime(r.created_at)}</small></Link>) : <small>No failed refund records in the last seven days.</small>}
          </article>
          <article><div><b>Successful payment amount / currency mismatch</b><span className={paymentMismatch.length ? styles.flag : styles.clear}>{paymentMismatch.length ? "CRITICAL · Review" : "Clear"}</span></div><p>Successful ledger entries exceeding the order total or using a different currency.</p>
            {paymentMismatch.length ? paymentMismatch.slice(0, 10).map((p) => <Link key={p.id} href={`/admin/orders/${p.order_id}`}><span>Order {orderById.get(p.order_id)?.order_number || p.order_id.slice(0, 8)}</span><small>{money(Number(p.amount))} {p.currency} · {p.provider}</small></Link>) : <small>No mismatch found in the loaded successful payment records.</small>}
          </article>
          <article><div><b>Processed refund currency mismatch</b><span className={refundMismatch.length ? styles.flag : styles.clear}>{refundMismatch.length ? "CRITICAL · Review" : "Clear"}</span></div><p>Processed refund records whose currency differs from their parent order.</p>
            {refundMismatch.length ? refundMismatch.slice(0, 10).map((r) => <Link key={r.id} href={`/admin/orders/${r.order_id}`}><span>Order {orderById.get(r.order_id)?.order_number || r.order_id.slice(0, 8)}</span><small>{money(Number(r.amount))} {r.currency}</small></Link>) : <small>No processed refund currency mismatch found.</small>}
          </article>
          <article><div><b>High audit activity by one actor · 15 minutes</b><span className={highActivityActors.length ? styles.flag : styles.clear}>{highActivityActors.length ? "MEDIUM · Review" : "Clear"}</span></div><p>Five or more recorded payment/refund audit events by the same actor in a rolling 15-minute window.</p>
            {highActivityActors.length ? highActivityActors.map(([actor, count]) => <div className={styles.signalRow} key={actor}><span>Actor {actor}</span><small>{count} events</small></div>) : <small>No actor exceeded the activity threshold.</small>}
          </article>
          <article><div><b>Repeated changes to one ledger record · 24 hours</b><span className={frequentChanges.length ? styles.flag : styles.clear}>{frequentChanges.length ? "MEDIUM · Review" : "Clear"}</span></div><p>Four or more recorded changes to the same payment or refund entity in 24 hours.</p>
            {frequentChanges.length ? frequentChanges.map(([key, count]) => { const [kind, id] = key.split(":"); const event = audit.find((item) => item.entity_type === kind && item.entity_id === id); return <Link key={key} href={event ? `/admin/orders/${event.order_id}` : "/admin/orders"}><span>{kind} · {id.slice(0, 8)}</span><small>{count} events in 24 hours</small></Link>; }) : <small>No repeated ledger-record changes found.</small>}
          </article>
        </div>
      </section>
      <section id="security-notifications" className="admin-panel">
        <div className="panel-head"><div><p className="eyebrow">IN-APP NOTIFICATIONS</p><h2>Financial security alerts</h2></div><span>{notifications.length} · selected date range</span></div>
        {notifications.length ? <div className={styles.notificationList}>{notifications.map((notification) => {
          const ack = acknowledgementByEvent.get(notification.event_id);
          return <article key={notification.id}>
            <div className={styles.notificationTop}><b>{notification.title}</b><span className={notification.severity === "high" ? styles.highSeverity : styles.mediumSeverity}>{notification.severity.toUpperCase()}</span></div>
            <p>{notification.summary}</p>
            <div className={styles.notificationMeta}><time>{displayTime(notification.created_at)}</time><Link href={`/admin/orders/${notification.order_id}`}>Open order</Link>{ack ? <span className={styles.reviewed}>ACKNOWLEDGED</span> : <span className={styles.unreviewed}>ACTION REQUIRED</span>}</div>
          </article>;
        })}</div> : <p className="empty-state">No financial security notifications in the selected date range.</p>}
      </section>
      <section className="admin-panel">
        <div className="panel-head"><div><p className="eyebrow">FAILED ADMIN ATTEMPTS</p><h2>Rejected financial operations</h2></div><span>{securityEvents.length} events · selected date range</span></div>
        {repeatedFailureActors.length ? <p className={styles.note}>{repeatedFailureActors.length} admin actor(s) recorded 3 or more failed attempts in the last 15 minutes. Review the related orders.</p> : null}
        {securityEvents.length ? <div className={styles.reviewList}>{securityEvents.slice(0, 50).map((event) => { const review = reviewByEvent.get(event.id); return <article key={event.id}>
          <div className={styles.reviewHeading}><div><b>{event.event_type.replaceAll("_", " ")}</b><small>Actor {event.actor_id} · {event.error_code ? `Database code ${event.error_code}` : "Database rejected request"} · {displayTime(event.created_at)}</small></div><span className={severityFor(event) === "CRITICAL" ? styles.criticalSeverity : severityFor(event) === "HIGH" ? styles.highSeverity : styles.mediumSeverity}>{severityFor(event)}</span></div>
          <div className={styles.reviewMeta}><Link href={`/admin/orders/${event.order_id}`}>Open related order</Link>{review ? <span className={review.status === "reviewed" ? styles.reviewed : styles.ignored}>{review.status.toUpperCase()} · {displayTime(review.reviewed_at)}</span> : <span className={styles.unreviewed}>UNREVIEWED</span>}</div>
          {review ? <p className={styles.reviewNote}>{review.review_note}<small>Created by {review.created_by} · Last updated by {review.last_updated_by || review.reviewed_by} · Initially reviewed by {review.reviewed_by} · {displayTime(review.reviewed_at)}</small></p> : null}
          {now - new Date(event.created_at).getTime() >= 15 * 60000 && !acknowledgementByEvent.has(event.id) ? <p className={styles.escalation}>CRITICAL ESCALATION · Acknowledgement overdue by 15+ minutes</p> : null}
          <div className={styles.ackRow}>{acknowledgementByEvent.get(event.id) ? <span className={styles.reviewed}>ACKNOWLEDGED · {displayTime(acknowledgementByEvent.get(event.id)!.acknowledged_at)} · {acknowledgementByEvent.get(event.id)!.acknowledged_by}</span> : <form action={acknowledgeFinancialSecurityEvent}><input type="hidden" name="event_id" value={event.id}/><button type="submit">Acknowledge alert</button></form>}</div>
          <form action={reviewFinancialSecurityEvent} className={styles.reviewForm}><input type="hidden" name="event_id" value={event.id}/><select name="status" defaultValue={review?.status || "reviewed"}><option value="reviewed">Mark reviewed</option><option value="ignored">Ignore with reason</option></select><input name="review_note" required minLength={3} maxLength={2000} defaultValue={review?.review_note || ""} placeholder="Admin review note (required)"/><button type="submit">Save review</button></form>
        </article>; })}</div> : <p className="empty-state">No failed financial admin RPC attempts were recorded in this date range.</p>}
      </section>
<section className="admin-panel">
        <div className="panel-head"><div><p className="eyebrow">AUDIT LOG</p><h2>Latest financial events</h2></div><span>Last 7 days · latest 500</span></div>
        {audit.length ? <div className={styles.eventList}>{audit.slice(0, 30).map((event) => <Link key={event.id} href={`/admin/orders/${event.order_id}`}><div><b>{event.entity_type} · {event.action.toLowerCase()}</b><small>{event.actor_role || "system / service"} · {event.actor_id || "Actor unavailable"}</small></div><time>{displayTime(event.created_at)}</time></Link>)}</div> : <p className="empty-state">No payment or refund audit events have been recorded yet. New ledger writes are tracked automatically.</p>}
      </section>
    </>}
  </div>;
}
