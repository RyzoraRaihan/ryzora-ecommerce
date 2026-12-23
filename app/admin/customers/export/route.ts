import { createClient } from "@/lib/supabase/server";

type Customer = {
  id: string;
  name: string;
  phone: string;
  kind: "Registered" | "Guest";
  joinedAt: string | null;
  orderCount: number;
  totalSpent: number;
  lastOrder: { order_number: string; placed_at: string } | null;
};
type TagRow = { customer_user_id: string | null; customer_phone: string | null; tag: string };

const allowedTags = ["VIP", "PRIORITY", "FOLLOW_UP", "WHOLESALE"] as const;

function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (role?.role !== "admin") return new Response("Forbidden", { status: 403 });

  const params = new URL(request.url).searchParams;
  const search = (params.get("q") ?? "").trim().toLocaleLowerCase();
  const type = ["all", "Registered", "Guest"].includes(params.get("type") ?? "") ? params.get("type") ?? "all" : "all";
  const segment = ["all", "active", "repeat", "no-orders"].includes(params.get("segment") ?? "") ? params.get("segment") ?? "all" : "all";
  const requestedTag = params.get("tag") ?? "all";
  const tag = requestedTag === "all" || allowedTags.includes(requestedTag as (typeof allowedTags)[number]) ? requestedTag : "all";

  const [{ data: profiles, error: profileError }, { data: orders, error: ordersError }, { data: tags, error: tagsError }] = await Promise.all([
    supabase.from("profiles").select("id,full_name,phone,created_at").order("created_at", { ascending: false }).limit(1000),
    supabase.from("orders").select("id,user_id,order_number,status,total_amount,placed_at,shipping_address").order("placed_at", { ascending: false }).limit(5000),
    supabase.from("customer_tags").select("customer_user_id,customer_phone,tag").limit(10000),
  ]);
  if (profileError || ordersError || tagsError) return new Response("Customer data could not be loaded.", { status: 500 });

  const customers = new Map<string, Customer>();
  for (const profile of profiles ?? []) {
    customers.set(`user:${profile.id}`, {
      id: profile.id, name: profile.full_name || "Unnamed customer", phone: profile.phone || "",
      kind: "Registered", joinedAt: profile.created_at, orderCount: 0, totalSpent: 0, lastOrder: null,
    });
  }
  for (const order of orders ?? []) {
    const address = order.shipping_address as { recipient_name?: string; phone?: string } | null;
    const phone = (address?.phone || "").trim();
    const key = order.user_id ? `user:${order.user_id}` : `guest:${phone || order.id}`;
    let customer = customers.get(key);
    if (!customer) {
      customer = { id: key, name: address?.recipient_name || "Guest customer", phone, kind: "Guest", joinedAt: order.placed_at, orderCount: 0, totalSpent: 0, lastOrder: null };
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
    if (customer.kind === "Guest" && customer.joinedAt && new Date(order.placed_at) < new Date(customer.joinedAt)) customer.joinedAt = order.placed_at;
  }

  const tagKeys = new Set<string>();
  for (const item of (tags ?? []) as TagRow[]) {
    if (item.customer_user_id) tagKeys.add(`user:${item.customer_user_id}:${item.tag}`);
    if (item.customer_phone) tagKeys.add(`phone:${item.customer_phone}:${item.tag}`);
  }
  const filtered = [...customers.values()].filter((customer) => {
    if (type !== "all" && customer.kind !== type) return false;
    const identity = customer.kind === "Registered" ? `user:${customer.id}` : `phone:${customer.phone}`;
    if (tag !== "all" && !tagKeys.has(`${identity}:${tag}`)) return false;
    if (segment === "active" && customer.orderCount === 0) return false;
    if (segment === "repeat" && customer.orderCount < 2) return false;
    if (segment === "no-orders" && customer.orderCount !== 0) return false;
    if (search && ![customer.name, customer.phone, customer.lastOrder?.order_number ?? ""].some((value) => value.toLocaleLowerCase().includes(search))) return false;
    return true;
  }).sort((a, b) => b.totalSpent - a.totalSpent);

  const headers = ["Customer name", "Phone", "Customer type", "Tags", "First seen", "Non-cancelled orders", "Total order value (BDT)", "Latest order"];
  const rows = filtered.map((customer) => {
    const identity = customer.kind === "Registered" ? `user:${customer.id}` : `phone:${customer.phone}`;
    const customerTags = allowedTags.filter((value) => tagKeys.has(`${identity}:${value}`)).join(", ");
    return [customer.name, customer.phone, customer.kind, customerTags, customer.joinedAt ?? "", customer.orderCount, customer.totalSpent.toFixed(2), customer.lastOrder?.order_number ?? ""];
  });
  const csv = "\uFEFF" + [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  const date = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ryzora-customers-${date}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
