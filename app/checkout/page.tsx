"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { money } from "@/lib/types";
import { trackMetaEvent } from "@/components/meta-pixel";

type CartItem = { id: string; name: string; price: number; quantity: number; image?: string | null };
type PlacedOrder = { order_number: string; subtotal: number; discount_amount: number; delivery_fee: number; total_amount: number; coupon_code?: string | null; payment_method: string; payment_status: "unpaid" | "pending"; payment_reference: string | null };
type Division = { division: string; divisionbn: string };
type District = { district: string; upazilla: string[] };

export default function Checkout() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [division, setDivision] = useState("");
  const [district, setDistrict] = useState("");
  const [upazila, setUpazila] = useState("");
  const [thana, setThana] = useState("");
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [locationsLoading, setLocationsLoading] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [note, setNote] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [paymentReference, setPaymentReference] = useState("");
  const [message, setMessage] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);
  const [deliverySettings, setDeliverySettings] = useState({ inside_dhaka_delivery_fee: 100, outside_dhaka_delivery_fee: 130 });
  const [busy, setBusy] = useState(false);
  const [checkoutTracked, setCheckoutTracked] = useState(false);
  const [purchaseTracked, setPurchaseTracked] = useState(false);

  useEffect(() => {
    try { setItems(JSON.parse(localStorage.getItem("ryzora-cart") || "[]")); }
    catch { setItems([]); }
    fetch("/api/bangladesh-locations").then(async response => {
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error || "Location data unavailable");
      setDivisions(payload.data || []);
    }).catch(() => setLocationError("বাংলাদেশের এলাকার তালিকা লোড হচ্ছে না। কিছুক্ষণ পর আবার চেষ্টা করুন।"));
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

  useEffect(() => {
    if (items.length && !checkoutTracked) {
      trackMetaEvent("InitiateCheckout", { content_ids: items.map(item => item.id), content_type: "product", value: total, currency: "BDT", num_items: items.reduce((sum, item) => sum + item.quantity, 0) });
      setCheckoutTracked(true);
    }
  }, [items, total, checkoutTracked]);

  useEffect(() => {
    if (placedOrder && !purchaseTracked) {
      trackMetaEvent("Purchase", { value: Number(placedOrder.total_amount), currency: "BDT", content_type: "product", order_id: placedOrder.order_number });
      setPurchaseTracked(true);
    }
  }, [placedOrder, purchaseTracked, items]);

  async function selectDivision(value: string) {
    setDivision(value); setDistrict(""); setUpazila(""); setThana(""); setDistricts([]); setLocationError("");
    if (!value) return;
    setLocationsLoading(true);
    try {
      const response = await fetch(`/api/bangladesh-locations?division=${encodeURIComponent(value)}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error || "Location data unavailable");
      setDistricts(payload.data || []);
    } catch {
      setLocationError("জেলা ও উপজেলা তালিকা লোড করা যায়নি। আবার চেষ্টা করুন।");
    } finally { setLocationsLoading(false); }
  }

  const selectedDistrict = districts.find(item => item.district === district);
  const isDhaka = district.trim().toLocaleLowerCase("en") === "dhaka";
  const standardDeliveryFee = isDhaka ? deliverySettings.inside_dhaka_delivery_fee : deliverySettings.outside_dhaka_delivery_fee;
  const qualifiesForFreeDelivery = total >= 1000;
  const deliveryFee = qualifiesForFreeDelivery ? 0 : standardDeliveryFee;
  const remainingForFreeDelivery = Math.max(0, 1000 - total);

  async function placeOrder() {
    const normalizedEmail = email.trim();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setMessage("Please enter a valid email address to receive your order confirmation and invoice.");
      return;
    }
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
            division: division.trim(),
            district: district.trim(),
            upazila: upazila.trim(),
            thana: thana.trim() || undefined
          },
          customer_note: note,
          payment_method: paymentMethod,
          payment_reference: paymentReference.trim(),
          coupon_code: couponCode.trim() || null
        }
      });
      if (error || data?.error) {
        setMessage(data?.error || error?.message || "Checkout failed.");
        return;
      }
      localStorage.removeItem("ryzora-cart");
      setItems([]);
      setPlacedOrder({ ...data.order, payment_method: paymentMethod, payment_status: paymentMethod === "cod" ? "unpaid" : "pending", payment_reference: paymentMethod === "cod" ? null : paymentReference.trim() });
      setMessage(`Order placed successfully: ${data.order.order_number}`);

      if (email.trim()) {
        if (data.email_sent) {
          setEmailMessage(`Order confirmation and invoice sent to ${email.trim()}.`);
        } else if (data.email_status === "not_configured") {
          setEmailMessage("Order placed successfully, but email delivery is not configured yet. Please save your Order ID for tracking.");
        } else if (data.email_status === "invoice_load_failed") {
          setEmailMessage("Order placed successfully, but the invoice could not be prepared. Please save your Order ID and contact support.");
        } else if (data.email_status === "send_failed") {
          setEmailMessage("Order placed successfully, but the confirmation email could not be sent. Please save your Order ID and try again later.");
        } else {
          setEmailMessage("Order placed successfully. Please save your Order ID for tracking.");
        }
      }
    } catch {
      setMessage("Unable to reach checkout. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container checkout-page checkout-result-page">\n      {placedOrder ? <section className="checkout-success">
        <div className="checkout-success-mark">✓</div>
        <p className="eyebrow">RYZORA · ORDER CONFIRMED</p>
        <h1>Thank you for your order!</h1>
        <p className="checkout-success-copy">আপনার অর্ডারটি সফলভাবে গ্রহণ করা হয়েছে। অর্ডার নম্বরটি সংরক্ষণ করুন এবং অর্ডারের অবস্থা জানতে Track Order ব্যবহার করুন।</p>
        <div className="checkout-order-number"><span>YOUR ORDER ID</span><strong>{placedOrder.order_number}</strong></div>
        <div className="checkout-payment-confirmation" role="status">
          <div><span>Payment method</span><strong>{placedOrder.payment_method.toUpperCase()}</strong></div>
          <div><span>Payment status</span><strong>{placedOrder.payment_status === "pending" ? "Pending admin verification" : "Cash on Delivery · Unpaid"}</strong></div>
          {placedOrder.payment_reference && <div><span>Submitted transaction ID</span><strong>••••{placedOrder.payment_reference.slice(-4)}</strong></div>}
          {placedOrder.payment_status === "pending" && <p>আপনার Transaction ID অর্ডারের সঙ্গে সংরক্ষণ করা হয়েছে। Admin যাচাই না করা পর্যন্ত পেমেন্ট Paid হিসেবে গণ্য হবে না।</p>}
          {placedOrder.payment_method === "cod" && <p>পণ্য হাতে পাওয়ার পর Cash on Delivery পেমেন্ট করুন।</p>}
        </div>
        <div className="checkout-success-breakdown">
          <div><span>Subtotal</span><b>{money(placedOrder.subtotal)}</b></div>
          <div><span>Coupon discount</span><b>−{money(placedOrder.discount_amount)}</b></div>
          <div><span>Delivery charge</span><b>{money(placedOrder.delivery_fee)}</b></div>
          <div className="checkout-success-total"><span>Order total</span><b>{money(placedOrder.total_amount)}</b></div>
        </div>
        {emailMessage && <p className="checkout-email-status" role="status">{emailMessage}</p>}
        <div className="checkout-success-actions">
          <a className="button button-dark" href={`/track-order?order=${encodeURIComponent(placedOrder.order_number)}`}>Track this order</a>
          <a className="checkout-secondary-link" href="/shop">Continue shopping</a>
        </div>
        <p className="checkout-support-note">প্রয়োজনে RYZORA Support: <a href="https://wa.me/8801886996632" target="_blank" rel="noreferrer">01886-996632</a></p>
      </section> : <div className="checkout-page">
      <div>
        <div className="checkout-intro"><p className="eyebrow">RYZORA · SECURE CHECKOUT</p><h1>Delivery details</h1><p>আপনার সঠিক ডেলিভারি ঠিকানা দিন, যাতে অর্ডারটি দ্রুত ও নির্ভুলভাবে পৌঁছে দিতে পারি।</p><div className="checkout-steps"><span className="checkout-step-active"><b>1</b> Delivery</span><i/><span><b>2</b> Payment</span><i/><span><b>3</b> Confirmation</span></div></div>
        <div className="checkout-form"><div className="checkout-section-heading"><span>01</span><div><h2>Delivery information</h2><p>আপনার যোগাযোগ ও ঠিকানা লিখুন</p></div></div>
          <label>Recipient name<input value={name} onChange={e => setName(e.target.value)} required autoComplete="name" /></label>
          <label>Mobile number<input value={phone} onChange={e => setPhone(e.target.value)} required inputMode="tel" autoComplete="tel" /></label>
          <label>Email address (required for order confirmation & invoice)<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email" required /></label>
          <label>House, road, area & landmark<textarea value={address} onChange={e => setAddress(e.target.value)} required autoComplete="street-address" /></label>
          <label>Division / বিভাগ<select value={division} onChange={e => selectDivision(e.target.value)} required><option value="">Select division</option>{divisions.map(item => <option key={item.division} value={item.division}>{item.division} — {item.divisionbn}</option>)}</select></label>
          <label>District / জেলা<select value={district} onChange={e => { setDistrict(e.target.value); setUpazila(""); setThana(""); }} required disabled={!division || locationsLoading}><option value="">Select district</option>{districts.map(item => <option key={item.district} value={item.district}>{item.district}</option>)}{division.toLowerCase() === "chattogram" && !districts.some(item => item.district === "Chattogram Sadar") && <option value="Chattogram Sadar">Chattogram Sadar</option>}</select></label>
          <label>Upazila / উপজেলা<select value={upazila} onChange={e => { setUpazila(e.target.value); setThana(""); }} required disabled={!district || locationsLoading}><option value="">Select upazila</option>{(selectedDistrict?.upazilla || []).map(item => <option key={item} value={item}>{item}</option>)}{district === "Chattogram" && !selectedDistrict?.upazilla?.some(item => item.toLowerCase() === "chattogram sadar") && <option value="Chattogram Sadar">Chattogram Sadar</option>}</select></label>{district === "Chattogram" && upazila === "Chattogram Sadar" && <label>Thana / থানা<select value={thana} onChange={e => setThana(e.target.value)} required><option value="">Select thana</option>{["Akbar Shah","Bakolia","Bandar (Port)","Bayazid Bostami","Chandgaon","Chawkbazar","Double Mooring","EPZ","Halishahar","Karnaphuli","Khulshi","Kotwali","Pahartali","Panchlaish","Patenga","Sadarghat"].map(item => <option key={item} value={item}>{item}</option>)}</select></label>}
          {locationsLoading && <p className="muted">Loading districts and upazilas…</p>}
          {locationError && <p className="muted" role="alert">{locationError}</p>}
          <label>Order note (optional)<textarea value={note} onChange={e => setNote(e.target.value)} /></label>
          <div className="checkout-section-heading checkout-payment-heading"><span>02</span><div><h2>Payment method</h2><p>আপনার পছন্দের পেমেন্ট পদ্ধতি বেছে নিন</p></div></div><label>Payment method
            <select value={paymentMethod} onChange={e => { setPaymentMethod(e.target.value); setPaymentReference(""); }}>
              <option value="cod">Cash on Delivery</option>
              <option value="bkash">bKash (Manual)</option>
              <option value="nagad">Nagad (Manual)</option>
              <option value="rocket">Rocket (Manual)</option>
              <option value="sslcommerz" disabled>SSLCommerz (Automatic — credentials pending)</option>
            </select>
          </label>
          {paymentMethod !== "cod" && <div className="cod-note">
            <strong>Manual payment selected</strong>
            <p>পেমেন্ট অ্যাকাউন্ট নম্বর Admin Settings-এ যোগ না করা পর্যন্ত টাকা পাঠাবেন না। টাকা পাঠানোর পর Transaction ID এখানে দিন। Admin যাচাই করার পর পেমেন্ট Paid হবে। Automatic SSLCommerz চালু হবে Gateway credentials যোগ করার পর।</p>
            <label>Transaction ID<input value={paymentReference} onChange={e => setPaymentReference(e.target.value)} placeholder="Enter transaction ID" required /></label>
          </div>}
          <label>Coupon code (optional)<input value={couponCode} onChange={e => setCouponCode(e.target.value.toUpperCase())} placeholder="Enter coupon code" autoCapitalize="characters" /></label>
          <p className="muted">Coupon validity and discount are securely checked when you place the order.</p>
          <div className="checkout-payment-hint">{paymentMethod === "cod" ? "Cash on Delivery · অর্ডার হাতে পেয়ে পেমেন্ট করুন" : `${paymentMethod.toUpperCase()} · Manual verification required`}</div>
          <button className="button button-dark" disabled={busy || !items.length || !name.trim() || !phone.trim() || !email.trim() || !address.trim() || !division.trim() || !district.trim() || !upazila.trim() || (upazila === "Chattogram Sadar" && !thana.trim()) || (paymentMethod !== "cod" && paymentReference.trim().length < 4)} onClick={placeOrder}>
            {busy ? "Placing order…" : "Place order"}
          </button>
          {message && <p className="muted" role="status">{message}</p>}
          {emailMessage && <p className="muted" role="status">{emailMessage}</p>}
        </div>
      </div>
      <aside className="order-summary">
        <p className="eyebrow">ORDER SUMMARY</p><h2>Your order</h2>
        {items.map(item => <div className="checkout-summary-item" key={item.id}>{item.image ? <Image src={item.image} alt={item.name} width={64} height={64} sizes="52px"/> : <span className="checkout-summary-placeholder">R</span>}<div><b>{item.name}</b><small>Qty: {item.quantity}</small></div><strong>{money(item.price * item.quantity)}</strong></div>)}
        <div className="summary-total"><span>Subtotal</span><b>{money(total)}</b></div>
        <div className="summary-row"><span>Delivery ({isDhaka ? "Inside Dhaka" : district.trim() ? "Outside Dhaka" : "Select district"})</span><b>{qualifiesForFreeDelivery ? "FREE" : money(deliveryFee)}</b></div>
        <div className="checkout-free-delivery"><div><span>{qualifiesForFreeDelivery ? "Free delivery unlocked" : "Free delivery progress"}</span><b>{qualifiesForFreeDelivery ? "100%" : `${Math.min(100, Math.round(total / 1000 * 100))}%`}</b></div><div className="checkout-progress-track"><span style={{width:`${Math.min(100,total/1000*100)}%`}}/></div><p>{qualifiesForFreeDelivery ? "Congratulations! Your order qualifies for free delivery." : total > 0 ? `আর ${money(remainingForFreeDelivery)} টাকার পণ্য নিলেই ডেলিভারি ফ্রি।` : "৳১,০০০ বা তার বেশি অর্ডারে ডেলিভারি ফ্রি।"}</p></div>
        <div className="summary-total"><span>Estimated total</span><b>{money(total + deliveryFee)}</b></div>
        {!items.length && <p className="muted">Your cart is empty. Add products to continue.</p>}
      </aside>
</div>}\n    </main>
  );
}
