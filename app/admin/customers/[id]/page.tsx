import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";
import styles from "./customer-detail.module.css";
import CustomerNotes from "./customer-notes";
import CustomerTags from "./customer-tags";

type SearchParams = { phone?: string; orderId?: string };
type Address = { recipient_name?: string; phone?: string; email?: string; street_address?: string; district?: string; upazila?: string; thana?: string; division?: string };

export default async function AdminCustomerDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  let customerName = "Customer";
  let customerPhone = "";
  let customerEmail = "";
  let customerSince: string | null = null;
  let kind: "Registered" | "Guest" = "Registered";
  let ordersQuery;

  if (id === "guest") {
    kind = "Guest";
    customerPhone = (query.phone ?? "").trim().slice(0, 40);
    const orderId = (query.orderId ?? "").trim();
    if (!customerPhone && !orderId) notFound();
    ordersQuery = supabase.from("orders")
      .select("id,order_number,status,payment_status,payment_method,total_amount,subtotal,discount_amount,delivery_fee,placed_at,shipping_address,order_items(id,product_name,sku,unit_price,quantity,line_total)")
      .is("user_id", null)
      .order("placed_at", { ascending: false })
      .limit(100);
    if (customerPhone) ordersQuery = ordersQuery.eq("shipping_address->>phone", customerPhone);
    else ordersQuery = ordersQuery.eq("id", orderId);
  } else {
    const { data: profile, error: profileError } = await supabase.from("profiles")
      .select("id,full_name,phone,created_at")
      .eq("id", id)
      .maybeSingle();
    if (profileError || !profile) notFound();
    customerName = profile.full_name || "Unnamed customer";
    customerPhone = profile.phone || "";
    customerSince = profile.created_at;
    ordersQuery = supabase.from("orders")
      .select("id,order_number,status,payment_status,payment_method,total_amount,subtotal,discount_amount,delivery_fee,placed_at,shipping_address,order_items(id,product_name,sku,unit_price,quantity,line_total)")
      .eq("user_id", id)
      .order("placed_at", { ascending: false })
      .limit(100);
  }

  const { data: orders, error } = await ordersQuery;
  if (error) notFound();
  const customerOrders = orders ?? [];
  const firstAddress = customerOrders[0]?.shipping_address as Address | null;
  if (kind === "Guest") {
    customerName = firstAddress?.recipient_name || "Guest customer";
    customerPhone = customerPhone || firstAddress?.phone || "";
    customerEmail = firstAddress?.email || "";
    customerSince = customerOrders.reduce((earliest, order) => !earliest || new Date(order.placed_at) < new Date(earliest) ? order.placed_at : earliest, null as string | null);
  }
  const validOrders = customerOrders.filter((order) => order.status !== "cancelled");
  const lifetimeValue = validOrders.reduce((sum, order) => sum + Number(order.total_amount || 0), 0);
  const averageOrder = validOrders.length ? lifetimeValue / validOrders.length : 0;
  const lastOrder = customerOrders[0];
  const firstPurchaseAt = customerOrders.reduce((earliest, order) => !earliest || new Date(order.placed_at) < new Date(earliest) ? order.placed_at : earliest, null as string | null);
  const daysSinceLastPurchase = lastOrder ? Math.max(0, Math.floor((Date.now() - new Date(lastOrder.placed_at).getTime()) / 86400000)) : null;
  const purchaseSpanDays = firstPurchaseAt && lastOrder ? Math.max(1, Math.ceil((new Date(lastOrder.placed_at).getTime() - new Date(firstPurchaseAt).getTime()) / 86400000)) : 0;
  const averageDaysBetweenOrders = validOrders.length > 1 ? Math.round(purchaseSpanDays / (validOrders.length - 1)) : null;
  const productTotals = new Map<string, { quantity: number; spend: number }>();
  for (const order of validOrders) {
    for (const item of order.order_items ?? []) {
      const name = item.product_name || "Unnamed product";
      const current = productTotals.get(name) ?? { quantity: 0, spend: 0 };
      current.quantity += Number(item.quantity || 0);
      current.spend += Number(item.line_total || 0);
      productTotals.set(name, current);
    }
  }
  const favoriteProduct = [...productTotals.entries()].sort((a, b) => b[1].quantity - a[1].quantity)[0] ?? null;
  const isVipCustomer = validOrders.length >= 5 || lifetimeValue >= 10000;
  const digits = customerPhone.replace(/\D/g, "");
  const whatsappNumber = digits.startsWith("880") ? digits : digits.startsWith("0") ? `88${digits}` : digits;
  const customerInitial = (customerName.trim()[0] || "R").toUpperCase();
  const customerUserId = kind === "Registered" ? id : null;
  const noteIdentityPhone = kind === "Guest" ? customerPhone : null;
  const returnPath = kind === "Guest"
    ? `/admin/customers/guest?${customerPhone ? `phone=${encodeURIComponent(customerPhone)}` : `orderId=${encodeURIComponent(customerOrders[0]?.id || query.orderId || "")}`}`
    : `/admin/customers/${encodeURIComponent(id)}`;
  let customerTags: { id: string; tag: "VIP" | "PRIORITY" | "FOLLOW_UP" | "WHOLESALE"; created_at: string }[] = [];
  if (customerUserId) {
    const { data } = await supabase.from("customer_tags").select("id,tag,created_at").eq("customer_user_id", customerUserId).order("created_at", { ascending: false });
    customerTags = data ?? [];
  } else if (noteIdentityPhone) {
    const { data } = await supabase.from("customer_tags").select("id,tag,created_at").eq("customer_phone", noteIdentityPhone).order("created_at", { ascending: false });
    customerTags = data ?? [];
  }

  let customerNotes: { id: string; note: string; created_at: string; updated_at: string }[] = [];
  if (customerUserId) {
    const { data } = await supabase.from("customer_notes").select("id,note,created_at,updated_at").eq("customer_user_id", customerUserId).order("created_at", { ascending: false }).limit(100);
    customerNotes = data ?? [];
  } else if (noteIdentityPhone) {
    const { data } = await supabase.from("customer_notes").select("id,note,created_at,updated_at").eq("customer_phone", noteIdentityPhone).order("created_at", { ascending: false }).limit(100);
    customerNotes = data ?? [];
  }

  return (
    <div className={styles.customerDetail}>
      <div className="admin-heading">
        <div><p className="eyebrow">CUSTOMER RELATIONSHIPS / PROFILE</p><h1>Customer details</h1><p>Customer profile, purchase history and order-level records.</p></div>
        <Link href="/admin/customers" className="button button-light">← All customers</Link>
      </div>

      <section className={styles.profileHero}>
        <div className={styles.profileIdentity}>
          <span className={styles.avatar}>{customerInitial}</span>
          <div><div className={styles.nameLine}><h2>{customerName}</h2><span className={styles.customerType}>{kind}</span>{isVipCustomer && <span className={styles.vipBadge}>VIP CUSTOMER</span>}</div><p>{customerPhone || "No phone number"}{customerEmail ? ` · ${customerEmail}` : ""}</p><small>{kind === "Registered" ? "Customer since" : "First guest purchase"} {customerSince ? new Date(customerSince).toLocaleDateString("en-BD",{dateStyle:"medium"}) : "—"}</small></div>
        </div>
        <div className={styles.contactActions}>
          {customerPhone && <><a href={`tel:${customerPhone}`}>Call customer</a><a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noreferrer">WhatsApp ↗</a></>}
        </div>
      </section>

      <div className={styles.metricGrid}>
        <article><span>Lifetime order value</span><b>{money(lifetimeValue)}</b><small>Excludes cancelled orders</small></article>
        <article><span>Successful order count</span><b>{validOrders.length}</b><small>{customerOrders.length} total records found</small></article>
        <article><span>Average order value</span><b>{money(averageOrder)}</b><small>Based on non-cancelled orders</small></article>
        <article><span>Latest purchase</span><b>{lastOrder ? new Date(lastOrder.placed_at).toLocaleDateString("en-BD") : "—"}</b><small>{lastOrder?.order_number || "No order reference"}</small></article>
      </div>

      <section className={styles.insightsPanel}>
        <div className={styles.sectionHeading}><div><p className="eyebrow">CUSTOMER INTELLIGENCE</p><h2>Purchase insights</h2><small>Calculated from available non-cancelled order records</small></div><span>{isVipCustomer ? "VIP segment" : "Standard segment"}</span></div>
        <div className={styles.insightGrid}>
          <article><span>Days since latest order</span><b>{daysSinceLastPurchase === null ? "—" : daysSinceLastPurchase === 0 ? "Today" : daysSinceLastPurchase + " days"}</b><small>{lastOrder ? "Based on latest order date" : "No purchase record"}</small></article>
          <article><span>Average gap between orders</span><b>{averageDaysBetweenOrders === null ? "—" : averageDaysBetweenOrders + " days"}</b><small>{validOrders.length > 1 ? "Estimated from first and latest order" : "Need at least two orders"}</small></article>
          <article><span>Most purchased product</span><b>{favoriteProduct ? favoriteProduct[0] : "—"}</b><small>{favoriteProduct ? favoriteProduct[1].quantity + " units · " + money(favoriteProduct[1].spend) : "No item history available"}</small></article>
          <article><span>Customer segment</span><b>{isVipCustomer ? "VIP" : validOrders.length > 1 ? "Repeat buyer" : validOrders.length === 1 ? "First-time buyer" : "No purchase"}</b><small>{isVipCustomer ? "5+ orders or lifetime value ৳10,000+" : "VIP rule: 5+ orders or ৳10,000+ lifetime value"}</small></article>
        </div>
      </section>

      <CustomerTags tags={customerTags} customerUserId={customerUserId} customerPhone={noteIdentityPhone} returnPath={returnPath} />
      <CustomerNotes notes={customerNotes} customerUserId={customerUserId} customerPhone={noteIdentityPhone} returnPath={returnPath} />

      <section className={styles.historyPanel}>
        <div className={styles.sectionHeading}><div><p className="eyebrow">PURCHASE RECORD</p><h2>Purchase history</h2><small>Latest orders first · Maximum 100 records</small></div><span>{customerOrders.length} orders</span></div>
        <div className={styles.historyList}>
          {customerOrders.length === 0 ? <div className={styles.emptyHistory}><span>NO PURCHASES YET</span><b>This customer has no order history.</b><small>Customer profile is available. Purchase records will appear here after the first order.</small></div> : customerOrders.map((order) => {
            const address = order.shipping_address as Address | null;
            const items = order.order_items ?? [];
            const itemCount = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
            return (
              <article className={styles.orderCard} key={order.id}>
                <div className={styles.orderTop}>
                  <div><Link href={`/admin/orders/${order.id}`} className={styles.orderNumber}>{order.order_number}</Link><time dateTime={order.placed_at}>{new Date(order.placed_at).toLocaleString("en-BD",{dateStyle:"medium",timeStyle:"short"})}</time></div>
                  <div className={styles.orderBadges}><span className={styles.statusBadge}>{order.status}</span><span className={styles.paymentBadge}>{order.payment_status || "payment unknown"}</span></div>
                </div>
                <div className={styles.orderMiddle}>
                  <div className={styles.itemPreview}>{items.slice(0,3).map((item) => <span key={item.id}>{item.product_name} <b>×{item.quantity}</b></span>)}{items.length > 3 && <small>+{items.length - 3} more products</small>}{!items.length && <span>Item details unavailable</span>}</div>
                  <div className={styles.orderAmount}><small>{itemCount} items</small><b>{money(order.total_amount)}</b></div>
                </div>
                <div className={styles.orderBottom}><span>{order.payment_method === "COD" ? "Cash on Delivery" : order.payment_method || "Payment method unavailable"}{address?.district ? ` · ${address.district}` : ""}</span><Link href={`/admin/orders/${order.id}`}>View order details ↗</Link></div>
              </article>
            );
          })}
        </div>
      </section>
      <p className={styles.dataNote}>Purchase totals and insights use existing order records and exclude cancelled orders. VIP is an automatic segment (5+ non-cancelled orders or lifetime value of ৳10,000+); no customer or order data is modified.</p>
    </div>
  );
}
