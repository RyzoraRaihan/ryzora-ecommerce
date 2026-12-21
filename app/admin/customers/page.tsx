import Link from "next/link";
import { bulkAddCustomerTag } from "@/actions/admin";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/types";
import styles from "./customers.module.css";

type CustomerRow = {
  id: string;
  name: string;
  phone: string;
  kind: "Registered" | "Guest";
  joinedAt: string | null;
  orderCount: number;
  totalSpent: number;
  lastOrder: { order_number: string; placed_at: string } | null;
};

type CustomerSearch = { q?: string; type?: string; segment?: string; tag?: string };
type CustomerTagRow = { customer_user_id: string | null; customer_phone: string | null; tag: string };
const customerTagOptions = ["VIP", "PRIORITY", "FOLLOW_UP", "WHOLESALE"] as const;
const customerTagLabels: Record<(typeof customerTagOptions)[number], string> = { VIP: "VIP", PRIORITY: "Priority", FOLLOW_UP: "Follow-up", WHOLESALE: "Wholesale" };

export default async function AdminCustomers({ searchParams }: { searchParams: Promise<CustomerSearch> }) {
  const params = await searchParams;
  const search = (params.q ?? "").trim().toLocaleLowerCase();
  const type = ["all", "Registered", "Guest"].includes(params.type ?? "") ? params.type ?? "all" : "all";
  const segment = ["all", "active", "repeat", "no-orders"].includes(params.segment ?? "") ? params.segment ?? "all" : "all";
  const tag = customerTagOptions.includes(params.tag as (typeof customerTagOptions)[number]) ? params.tag! : "all";
  const supabase = await createClient();
  const [{ data: profiles, error: profileError }, { data: orders, error: ordersError }, { data: customerTags, error: tagsError }] = await Promise.all([
    supabase.from("profiles").select("id,full_name,phone,created_at").order("created_at", { ascending: false }).limit(1000),
    supabase.from("orders").select("id,user_id,order_number,status,total_amount,placed_at,shipping_address").order("placed_at", { ascending: false }).limit(5000),
    supabase.from("customer_tags").select("customer_user_id,customer_phone,tag").limit(10000),
  ]);

  const loadError = profileError || ordersError || tagsError;
  const customers = new Map<string, CustomerRow>();

  for (const profile of profiles ?? []) {
    customers.set(`user:${profile.id}`, {
      id: profile.id,
      name: profile.full_name || "Unnamed customer",
      phone: profile.phone || "",
      kind: "Registered",
      joinedAt: profile.created_at,
      orderCount: 0,
      totalSpent: 0,
      lastOrder: null,
    });
  }

  for (const order of orders ?? []) {
    const address = order.shipping_address as { recipient_name?: string; phone?: string } | null;
    const phone = (address?.phone || "").trim();
    const key = order.user_id ? `user:${order.user_id}` : `guest:${phone || order.id}`;
    let customer = customers.get(key);

    if (!customer) {
      customer = {
        id: key,
        name: address?.recipient_name || "Guest customer",
        phone,
        kind: "Guest",
        joinedAt: order.placed_at,
        orderCount: 0,
        totalSpent: 0,
        lastOrder: null,
      };
      customers.set(key, customer);
    } else {
      if (!customer.phone && phone) customer.phone = phone;
      if (customer.name === "Unnamed customer" && address?.recipient_name) customer.name = address.recipient_name;
    }

    if (order.status !== "cancelled") {
      customer.orderCount += 1;
      customer.totalSpent += Number(order.total_amount || 0);
    }
    if (!customer.lastOrder || new Date(order.placed_at) > new Date(customer.lastOrder.placed_at)) {
      customer.lastOrder = { order_number: order.order_number, placed_at: order.placed_at };
    }
    if (customer.kind === "Guest" && customer.joinedAt && new Date(order.placed_at) < new Date(customer.joinedAt)) {
      customer.joinedAt = order.placed_at;
    }
  }

  const customerRows = [...customers.values()].sort((a, b) => b.totalSpent - a.totalSpent);
  const taggedCustomerKeys = new Set<string>();
  for (const item of (customerTags ?? []) as CustomerTagRow[]) {
    if (item.customer_user_id) taggedCustomerKeys.add(`user:${item.customer_user_id}:${item.tag}`);
    if (item.customer_phone) taggedCustomerKeys.add(`phone:${item.customer_phone}:${item.tag}`);
  }
  const registeredCount = customerRows.filter((customer) => customer.kind === "Registered").length;
  const guestCount = customerRows.filter((customer) => customer.kind === "Guest").length;
  const activeCount = customerRows.filter((customer) => customer.orderCount > 0).length;
  const repeatCount = customerRows.filter((customer) => customer.orderCount > 1).length;
  const lifetimeValue = customerRows.reduce((sum, customer) => sum + customer.totalSpent, 0);
  const averageCustomerValue = activeCount ? lifetimeValue / activeCount : 0;
  const repeatRate = activeCount ? (repeatCount / activeCount) * 100 : 0;
  const topCustomers = customerRows.filter((customer) => customer.orderCount > 0).slice(0, 5);
  const exportParams = new URLSearchParams();
  if (params.q?.trim()) exportParams.set("q", params.q.trim());
  if (type !== "all") exportParams.set("type", type);
  if (segment !== "all") exportParams.set("segment", segment);
  if (tag !== "all") exportParams.set("tag", tag);
  const filteredCustomers = customerRows.filter((customer) => {
    if (type !== "all" && customer.kind !== type) return false;
    if (tag !== "all" && !taggedCustomerKeys.has(`${customer.kind === "Registered" ? `user:${customer.id}` : `phone:${customer.phone}`}:${tag}`)) return false;
    if (segment === "active" && customer.orderCount === 0) return false;
    if (segment === "repeat" && customer.orderCount < 2) return false;
    if (segment === "no-orders" && customer.orderCount !== 0) return false;
    if (search && ![customer.name, customer.phone, customer.lastOrder?.order_number ?? ""].some((value) => value.toLocaleLowerCase().includes(search))) return false;
    return true;
  });

  return (
    <div className={styles.customersPage}>
      <div className="admin-heading">
        <div><p className="eyebrow">CUSTOMER RELATIONSHIPS</p><h1>Customers</h1><p>Registered accounts and guest buyers, grouped by customer identity.</p></div>
      </div>

      {loadError ? (
        <div className="admin-panel" role="alert"><p className="empty-state">Customer data could not be loaded. Refresh the page or check Admin database permissions.</p></div>
      ) : (
        <>
          <div className="stats-grid customer-stats">
            <div className="stat-card"><span>Registered customers</span><b>{registeredCount}</b></div>
            <div className="stat-card"><span>Guest buyers</span><b>{guestCount}</b></div>
            <div className="stat-card"><span>Customers with orders</span><b>{activeCount}</b></div>
            <div className="stat-card"><span>Repeat customers</span><b>{repeatCount}</b></div>
            <div className="stat-card"><span>Customer lifetime value</span><b>{money(lifetimeValue)}</b></div>
            <div className="stat-card"><span>Average customer value</span><b>{money(averageCustomerValue)}</b></div>
            <div className="stat-card"><span>Repeat purchase rate</span><b>{repeatRate.toFixed(1)}%</b></div>
          </div>
          <section className={"admin-panel "+styles.insightsPanel}>
            <div className="panel-head"><div><p className="eyebrow">CUSTOMER VALUE</p><h2>Top customers</h2></div><span>Ranked by non-cancelled order value</span></div>
            {topCustomers.length ? <div className={styles.topCustomerList}>{topCustomers.map((customer,index)=><Link className={styles.topCustomer} key={customer.id} href={customer.kind === "Registered" ? `/admin/customers/${encodeURIComponent(customer.id)}` : `/admin/customers/guest?${customer.phone ? `phone=${encodeURIComponent(customer.phone)}` : `orderId=${encodeURIComponent(customer.id.slice(6))}`}`}><span className={styles.rank}>{String(index+1).padStart(2,"0")}</span><div className={styles.topCustomerName}><b>{customer.name}</b><small>{customer.orderCount} orders · {customer.kind}</small></div><strong>{money(customer.totalSpent)}</strong><span className={styles.viewCustomer}>View profile ↗</span></Link>)}</div> : <p className="empty-state">Customer insights will appear after orders are placed.</p>}
          </section>
          <section className={"admin-panel "+styles.customerFilters}>
            <form method="get" className={styles.customerFilterForm}>
              <label>Search customer<input name="q" type="search" defaultValue={params.q ?? ""} placeholder="Name, phone or order number" /></label>
              <label>Customer type<select name="type" defaultValue={type}><option value="all">All customers</option><option value="Registered">Registered</option><option value="Guest">Guest</option></select></label>
              <label>Purchase activity<select name="segment" defaultValue={segment}><option value="all">All activity</option><option value="active">Has orders</option><option value="repeat">Repeat buyers</option><option value="no-orders">No orders yet</option></select></label>
              <label>Customer tag<select name="tag" defaultValue={tag}><option value="all">All tags</option>{customerTagOptions.map((value) => <option value={value} key={value}>{customerTagLabels[value]}</option>)}</select></label>
              <button className="button button-dark" type="submit">Apply filters</button>
              <Link className={styles.customerReset} href="/admin/customers">Reset</Link>
            </form>
            <div className={styles.filterResultCount}><span>Showing <b>{filteredCustomers.length}</b> of {customerRows.length} customers</span><a className="button button-outline" href={`/admin/customers/export?${exportParams.toString()}`}>Export filtered CSV ↓</a></div>
          </section>
          <form id="bulk-customer-tags" action={bulkAddCustomerTag} className={"admin-panel "+styles.bulkTagPanel}>
            <div><p className="eyebrow">BULK CUSTOMER ACTION</p><h2>Assign a tag to selected customers</h2><p>Select customers from the list below, then apply one tag. Maximum 100 per action.</p></div>
            <div className={styles.bulkTagControls}><label htmlFor="bulk-customer-tag">Tag to assign</label><select id="bulk-customer-tag" name="tag" defaultValue="PRIORITY"><option value="VIP">VIP</option><option value="PRIORITY">Priority</option><option value="FOLLOW_UP">Follow-up</option><option value="WHOLESALE">Wholesale</option></select><button className="button button-dark" type="submit">Apply to selected</button></div>
          </form>
          <div className={"admin-panel table-wrap "+styles.customerTable}>
            <table>
              <thead><tr><th>Select</th><th>Customer</th><th>Phone</th><th>Type</th><th>Tags</th><th>First seen</th><th>Orders</th><th>Total order value</th><th>Latest order</th><th>Profile</th></tr></thead>
              <tbody>
                {filteredCustomers.map((customer) => (
                  <tr key={customer.id}>
                    <td><input className={styles.customerSelect} type="checkbox" name="customer_keys" form="bulk-customer-tags" value={customer.kind === "Registered" ? `user|${customer.id}` : `phone|${customer.phone}`} disabled={customer.kind === "Guest" && !customer.phone} aria-label={`Select ${customer.name} for bulk tagging`} /></td>
                    <td><div className={styles.customerIdentity}><span>{(customer.name.trim()[0] || "R").toUpperCase()}</span><b>{customer.name}</b></div></td>
                    <td>{customer.phone ? <a className={styles.customerPhone} href={`tel:${customer.phone}`}>{customer.phone}</a> : "—"}</td>
                    <td><span className="status">{customer.kind}</span></td>
                    <td><div className={styles.customerTagList}>{customerTagOptions.filter((value) => taggedCustomerKeys.has(`${customer.kind === "Registered" ? `user:${customer.id}` : `phone:${customer.phone}`}:${value}`)).map((value) => <span className={`${styles.customerTag} ${styles[`tag${value}`]}`} key={value}>{customerTagLabels[value]}</span>)}{!customerTagOptions.some((value) => taggedCustomerKeys.has(`${customer.kind === "Registered" ? `user:${customer.id}` : `phone:${customer.phone}`}:${value}`)) && <span className={styles.noCustomerTag}>—</span>}</div></td>
                    <td>{customer.joinedAt ? new Date(customer.joinedAt).toLocaleDateString("en-BD") : "—"}</td>
                    <td>{customer.orderCount}</td>
                    <td><b>{money(customer.totalSpent)}</b></td>
                    <td>{customer.lastOrder ? customer.lastOrder.order_number : "—"}</td>
                    <td><Link className={styles.viewCustomer} href={customer.kind === "Registered" ? `/admin/customers/${encodeURIComponent(customer.id)}` : `/admin/customers/guest?${customer.phone ? `phone=${encodeURIComponent(customer.phone)}` : `orderId=${encodeURIComponent(customer.id.slice(6))}`}`}>View details ↗</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filteredCustomers.length && <p className="empty-state">{customerRows.length ? "No customers match these filters." : "Customers will appear here after a registration or guest checkout."}</p>}
          </div>
        </>
      )}
    </div>
  );
}
