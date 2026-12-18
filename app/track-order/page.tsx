"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { money } from "@/lib/types";

type TrackedOrder = {
  order_number: string;
  status: string;
  payment_status: string;
  payment_method: string;
  total_amount: number;
  placed_at: string;
  updated_at: string;
};

const steps = [
  { key: "pending", label: "Order received", detail: "We have received your order." },
  { key: "confirmed", label: "Confirmed", detail: "Your order has been confirmed." },
  { key: "processing", label: "Preparing", detail: "Your items are being prepared." },
  { key: "shipped", label: "On the way", detail: "Your order has been dispatched." },
  { key: "delivered", label: "Delivered", detail: "Your order has been delivered." }
];

const labels: Record<string, string> = {
  pending: "Order received", confirmed: "Confirmed", processing: "Preparing",
  shipped: "On the way", delivered: "Delivered", cancelled: "Cancelled"
};

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function trackOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setOrder(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("track_order_by_phone", {
        p_order_number: orderNumber.trim().toUpperCase(),
        p_phone: phone.trim()
      });
      if (error) throw error;
      const match = Array.isArray(data) ? data[0] : null;
      if (!match) {
        setMessage("No matching order found. Please check your Order ID and phone number.");
      } else {
        setOrder(match as TrackedOrder);
      }
    } catch {
      setMessage("We could not check your order right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const currentStep = order ? steps.findIndex(step => step.key === order.status) : -1;

  return (
    <main className="container track-order-page">
      <section className="track-order-card">
        <p className="eyebrow">RYZORA ORDER CARE</p>
        <h1>Track your order</h1>
        <p className="muted">Enter the Order ID and the mobile number used at checkout to see your latest delivery status.</p>
        <form className="track-order-form" onSubmit={trackOrder}>
          <label>Order ID<input value={orderNumber} onChange={event => setOrderNumber(event.target.value)} placeholder="Example: RZ-260101123456-ABC123" required maxLength={40} /></label>
          <label>Phone number<input value={phone} onChange={event => setPhone(event.target.value)} placeholder="01XXXXXXXXX" inputMode="tel" required maxLength={20} /></label>
          <button className="button button-dark" type="submit" disabled={busy || !orderNumber.trim() || !phone.trim()}>{busy ? "Checking…" : "Track order"}</button>
        </form>
        {message && <p className="track-order-message" role="status">{message}</p>}
        {order && <section className="track-result" aria-live="polite">
          <div className="track-result-head"><div><span className="eyebrow">ORDER ID</span><h2>{order.order_number}</h2></div><span className={"order-status status-" + order.status}>{labels[order.status] ?? order.status}</span></div>
          {order.status === "cancelled" ? <div className="track-cancelled">This order has been cancelled. Please contact RYZORA support if you need help.</div> : <div className="track-timeline">
            {steps.map((step, index) => <div className={"track-step " + (currentStep >= index ? "is-complete" : "")} key={step.key}><span className="track-step-dot">{currentStep >= index ? "✓" : index + 1}</span><div><b>{step.label}</b><small>{step.detail}</small></div></div>)}
          </div>}
          <div className="track-result-meta"><div><span>Order total</span><b>{money(Number(order.total_amount))}</b></div><div><span>Payment</span><b>{order.payment_method === "COD" || order.payment_method === "cod" ? "Cash on Delivery" : order.payment_method} · {order.payment_status}</b></div><div><span>Last updated</span><b>{new Date(order.updated_at || order.placed_at).toLocaleString("en-BD", { dateStyle: "medium", timeStyle: "short" })}</b></div></div>
        </section>}
      </section>
    </main>
  );
}
