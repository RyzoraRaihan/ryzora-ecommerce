"use client";

import { useEffect, useState } from "react";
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

function OrderResult({ order }: { order: TrackedOrder }) {
  const currentStep = steps.findIndex(step => step.key === order.status);
  return <section className="track-result" aria-live="polite">
    <div className="track-result-head"><div><span className="eyebrow">ORDER ID</span><h2>{order.order_number}</h2></div><span className={"order-status status-" + order.status}>{labels[order.status] ?? order.status}</span></div>
    {order.status === "cancelled" ? <div className="track-cancelled">This order has been cancelled. Please contact RYZORA support if you need help.</div> : <div className="track-timeline">
      {steps.map((step, index) => <div className={"track-step " + (currentStep >= index ? "is-complete" : "")} key={step.key}><span className="track-step-dot">{currentStep >= index ? "✓" : index + 1}</span><div><b>{step.label}</b><small>{step.detail}</small></div></div>)}
    </div>}
    <div className="track-result-meta"><div><span>Order total</span><b>{money(Number(order.total_amount))}</b></div><div><span>Payment</span><b>{order.payment_method === "COD" || order.payment_method === "cod" ? "Cash on Delivery" : order.payment_method} · {order.payment_status}</b></div><div><span>Last updated</span><b>{new Date(order.updated_at || order.placed_at).toLocaleString("en-BD", { dateStyle: "medium", timeStyle: "short" })}</b></div></div>
  </section>;
}

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [orders, setOrders] = useState<TrackedOrder[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const order = new URLSearchParams(window.location.search).get("order");
    if (order) setOrderNumber(order.slice(0, 40).toUpperCase());
  }, []);

  async function trackOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!orderNumber.trim() && !phone.trim()) {
      setMessage("Please enter either your Order ID or phone number.");
      return;
    }
    setBusy(true);
    setMessage("");
    setOrders([]);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("track_order_by_phone", {
        p_order_number: orderNumber.trim().toUpperCase() || null,
        p_phone: phone.trim() || null
      });
      if (error) throw error;
      const matches = Array.isArray(data) ? data as TrackedOrder[] : [];
      if (!matches.length) {
        setMessage("No matching order found. Please check the details and try again.");
      } else {
        setOrders(matches);
      }
    } catch {
      setMessage("We could not check your order right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container track-order-page">
      <section className="track-order-card">
        <p className="eyebrow">RYZORA ORDER CARE</p>
        <h1>Track your order</h1>
        <p className="muted">Enter either your Order ID or the mobile number used at checkout. You do not need both.</p>
        <form className="track-order-form" onSubmit={trackOrder}>
          <label>Order ID <span>(optional)</span><input value={orderNumber} onChange={event => setOrderNumber(event.target.value)} placeholder="Enter your Order ID" maxLength={40} /></label>
          <div className="track-or-divider">OR</div>
          <label>Phone number <span>(optional)</span><input value={phone} onChange={event => setPhone(event.target.value)} placeholder="01XXXXXXXXX" inputMode="tel" maxLength={20} /></label>
          <button className="button button-dark" type="submit" disabled={busy || (!orderNumber.trim() && !phone.trim())}>{busy ? "Checking…" : "Track order"}</button>
        </form>
        {message && <p className="track-order-message" role="status">{message}</p>}
        {orders.map(order => <OrderResult key={order.order_number} order={order} />)}
      </section>
    </main>
  );
}
