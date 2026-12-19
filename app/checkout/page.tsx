"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { money } from "@/lib/types";

type CartItem = { id: string; name: string; price: number; quantity: number };

export default function Checkout() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [district, setDistrict] = useState("");
  const [note, setNote] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [message, setMessage] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [placedOrder, setPlacedOrder] = useState<{ order_number: string; subtotal: number; discount_amount: number; delivery_fee: number; total_amount: number; coupon_code?: string | null } | null>(null);
  const [deliverySettings, setDeliverySettings] = useState({ inside_dhaka_delivery_fee: 100, outside_dhaka_delivery_fee: 130 });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try { setItems(JSON.parse(localStorage.getItem("ryzora-cart") || "[]")); }
    catch { setItems([]); }
    const supabase = createClient();
    supabase.from("store_settings").select("inside_dhaka_delivery_fee,outside_dhaka_delivery_fee").eq("id", 1).single()
      .then(({ data }) => {
        if (data) setDeliverySettings({
          inside_dhaka_delivery_fee: Number(data.inside_dhaka_delivery_fee),
          outside_dhaka_delivery_fee: Number(data.outside_dhaka_delivery_fee)
        });
      });
  }, []);

  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const isDhaka = district.trim().toLocaleLowerCase("en") === "dhaka";
  const deliveryFee = isDhaka ? deliverySettings.inside_dhaka_delivery_fee : deliverySettings.outside_dhaka_delivery_fee;

  async function placeOrder() {
    setBusy(true);
    setMessage("");
    setEmailMessage("");
    try {
      const supabase = createClient();
      const { data, error } = await supabase.functions.invoke("checkout", {
        body: {
          items: items.map(item => ({ product_id: item.id, quantity: item.quantity })),
          shipping_address: {
            recipient_name: name.trim(),
            phone: phone.trim(),
            email: email.trim() || undefined,
            street_address: address.trim(),
            district: district.trim(),
            division: "Bangladesh"
          },
          customer_note: note,
          payment_method: "cod",
          coupon_code: couponCode.trim() || null
        }
      });
      if (error || data?.error) {
        setMessage(data?.error || error?.message || "Checkout failed.");
        return;
      }
      localStorage.removeItem("ryzora-cart");
      setItems([]);
      setPlacedOrder(data.order);
      setMessage(`Order placed successfully: ${data.order.order_number}`);

      if (email.trim()) {
        setEmailMessage(data.email_sent
          ? `Order confirmation and invoice sent to ${email.trim()}.`
          : "Order placed successfully. Email invoice delivery is not configured yet; please save your Order ID for tracking.");
      }
    } catch {
      setMessage("Unable to reach checkout. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container checkout-page">
      <div>
        <p className="eyebrow">SECURE CHECKOUT</p>
        <h1>Delivery details</h1>
        <div className="checkout-form">
          <label>Recipient name<input value={name} onChange={e => setName(e.target.value)} required autoComplete="name" /></label>
          <label>Mobile number<input value={phone} onChange={e => setPhone(e.target.value)} required inputMode="tel" autoComplete="tel" /></label>
          <label>Email address (required for order confirmation & invoice)<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email" required /></label>
          <label>Full delivery address<textarea value={address} onChange={e => setAddress(e.target.value)} required autoComplete="street-address" /></label>
          <label>District<input value={district} onChange={e => setDistrict(e.target.value)} placeholder="Enter Dhaka or your district" required /></label>
          <label>Order note (optional)<textarea value={note} onChange={e => setNote(e.target.value)} /></label>
          <label>Coupon code (optional)<input value={couponCode} onChange={e => setCouponCode(e.target.value.toUpperCase())} placeholder="Enter coupon code" autoCapitalize="characters" /></label>
          <p className="muted">Coupon validity and discount are securely checked when you place the order.</p>
          <div className="cod-note">Cash on Delivery · BDT</div>
          <button className="button button-dark" disabled={busy || !items.length || !name.trim() || !phone.trim() || !email.trim() || !address.trim() || !district.trim()} onClick={placeOrder}>
            {busy ? "Placing order…" : "Place order"}
          </button>
          {message && <p className="muted" role="status">{message}</p>}
          {emailMessage && <p className="muted" role="status">{emailMessage}</p>}
          {placedOrder && <div className="cod-note">
            <p>Subtotal: {money(placedOrder.subtotal)}</p>
            <p>Coupon discount: −{money(placedOrder.discount_amount)}</p>
            <p>Delivery charge: {money(placedOrder.delivery_fee)}</p>
            <p><strong>Final total: {money(placedOrder.total_amount)}</strong></p>
            {placedOrder.coupon_code && <p>Coupon applied: {placedOrder.coupon_code}</p>}
          </div>}
        </div>
      </div>
      <aside className="order-summary">
        <h2>Your order</h2>
        {items.map(item => <div className="summary-row" key={item.id}><span>{item.name} × {item.quantity}</span><b>{money(item.price * item.quantity)}</b></div>)}
        <div className="summary-total"><span>Subtotal</span><b>{money(total)}</b></div>
        <div className="summary-row"><span>Delivery ({isDhaka ? "Inside Dhaka" : district.trim() ? "Outside Dhaka" : "Select district"})</span><b>{money(deliveryFee)}</b></div>
        <div className="summary-total"><span>Estimated total</span><b>{money(total + deliveryFee)}</b></div>
        {!items.length && <p className="muted">Your cart is empty. Add products to continue.</p>}
      </aside>
    </main>
  );
}
