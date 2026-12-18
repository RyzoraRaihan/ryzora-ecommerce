import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const publishableMap = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}");
const secretMap = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
const PUBLISHABLE_KEY =
  (publishableMap.default ? Deno.env.get(publishableMap.default) : null) ??
  Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SECRET_KEY =
  (secretMap.default ? Deno.env.get(secretMap.default) : null) ??
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const allowedOrigins = new Set([
  "https://ryzorabd.com",
  "https://www.ryzorabd.com",
  "https://ryzora-ecommerce.vercel.app",
  "https://ryzora-ecommerce-ryzoraraihan.vercel.app",
  "https://ryzora-ecommerce-git-main-ryzoraraihan.vercel.app",
  "http://localhost:3000",
]);

function corsHeaders(origin: string | null) {
  const allowed = origin && allowedOrigins.has(origin) ? origin : "https://ryzorabd.com";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function json(data: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (origin && !allowedOrigins.has(origin)) return json({ error: "Origin not allowed" }, 403, origin);
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);
  if (!SUPABASE_URL || !PUBLISHABLE_KEY || !SECRET_KEY) {
    return json({ error: "Checkout service is not configured" }, 503, origin);
  }
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json({ error: "Authentication required" }, 401, origin);
    const userClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) return json({ error: "Invalid or expired session" }, 401, origin);

    const body = await req.json();
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 50) {
      return json({ error: "Cart must contain between 1 and 50 items" }, 400, origin);
    }
    if (!body.shipping_address || typeof body.shipping_address !== "object") {
      return json({ error: "Shipping address is required" }, 400, origin);
    }
    if ((body.payment_method ?? "cod").toLowerCase() !== "cod") {
      return json({ error: "Only Cash on Delivery is currently available" }, 400, origin);
    }
    const items = body.items.map((item: { product_id: string; quantity: number }) => ({
      product_id: item.product_id,
      quantity: Number(item.quantity),
    }));
    const couponCode = typeof body.coupon_code === "string" ? body.coupon_code.trim().toUpperCase().slice(0, 40) : null;

    const adminClient = createClient(SUPABASE_URL, SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await adminClient.rpc("checkout_create_order", {
      p_user_id: userData.user.id,
      p_items: items,
      p_shipping_address: body.shipping_address,
      p_customer_note: typeof body.customer_note === "string" ? body.customer_note.slice(0, 1000) : null,
      p_payment_method: "cod",
      p_coupon_code: couponCode || null,
    });
    if (error) {
      const clientMessage = /Insufficient stock|unavailable|Invalid|complete shipping|Currently only|At least one|No valid cart|Coupon|coupon|Minimum order/i.test(error.message)
        ? error.message
        : "Unable to place order. Please try again.";
      return json({ error: clientMessage }, 400, origin);
    }
    return json({ success: true, order: data }, 201, origin);
  } catch (_error) {
    return json({ error: "Invalid request or server error" }, 400, origin);
  }
});
