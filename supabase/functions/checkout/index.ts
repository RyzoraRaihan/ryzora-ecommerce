import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { PDFDocument, StandardFonts, rgb } from "npm:pdf-lib@1.17.1";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const publishableMap = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}");
const secretMap = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
const PUBLISHABLE_KEY =
  (publishableMap.default ? Deno.env.get(publishableMap.default) : null) ??
  Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const LEGACY_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SECRET_KEY =
  (secretMap.default ? Deno.env.get(secretMap.default) : null) ??
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const RESEND_FROM_EMAIL = Deno.env.get("RESEND_FROM_EMAIL") ?? "";

function escapeEmailHtml(value: unknown) {
  const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value ?? "").slice(0, 100).replace(/[&<>"']/g, (character) => entities[character]);
}
function formatInvoiceMoney(value: unknown) {
  return new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", maximumFractionDigits: 0 }).format(Number(value ?? 0));
}

const allowedOrigins = new Set([
  "https://ryzora-ecommerce.vercel.app",
  "https://ryzorabd.com",
  "https://www.ryzorabd.com",
  "https://ryzora-ecommerce-ryzoraraihan.vercel.app",
  "https://ryzora-ecommerce-git-main-ryzoraraihan.vercel.app",
  "http://localhost:3000",
]);

function isAllowedOrigin(origin: string) {
  if (allowedOrigins.has(origin)) return true;
  try {
    const url = new URL(origin);
    return url.protocol === "https:" &&
      /^ryzora-ecommerce-[a-z0-9-]+-ryzoraraihan\.vercel\.app$/.test(url.hostname);
  } catch {
    return false;
  }
}

function corsHeaders(origin: string | null) {
  const allowed = origin && isAllowedOrigin(origin)
    ? origin
    : "https://ryzora-ecommerce-ryzoraraihan.vercel.app";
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


function pdfSafeText(value: unknown) {
  return String(value ?? "").replace(/[^\x20-\x7E]/g, "?").slice(0, 100);
}
async function createInvoicePdf(order: Record<string, unknown>, items: Record<string, unknown>[], recipientName: string, phone: string, streetAddress: string, district: string, storePhone: string, storeAddress: string) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pageSize: [number, number] = [595.28, 841.89];
  let page = pdf.addPage(pageSize);
  let y = 790;
  const line = (value: unknown, size = 10, font = regular, x = 48) => {
    page.drawText(pdfSafeText(value), { x, y, size, font, color: rgb(0.12, 0.14, 0.13) });
    y -= size + 8;
  };
  const logoOrange = rgb(0.94, 0.47, 0.21);
  page.drawSvgPath("M22 92V20h44c22 0 34 11 34 29 0 15-9 25-25 28l34 15 M23 55h44c10 0 16-5 16-14s-6-14-16-14H23 M31 92l43-39 M17 104h104", {
    x: 48, y: 752, scale: 0.38, borderColor: logoOrange, borderWidth: 2.1,
  });
  page.drawText("RYZORA", { x: 104, y: 775, size: 24, font: bold, color: rgb(0.09, 0.09, 0.09) });
  page.drawText("SMART CHOICE. BETTER LIFE.", { x: 106, y: 759, size: 7.5, font: regular, color: rgb(0.45, 0.45, 0.45) });
  y = 738;
  if (storePhone) line(`Helpline: ${storePhone}`, 9, regular);
  if (storeAddress) line(storeAddress, 8, regular);
  y -= 12;
  line("INVOICE", 18, bold);
  line(`Order ID: ${order.order_number}`, 11, bold);
  line(`Date: ${new Date().toLocaleString("en-BD", { timeZone: "Asia/Dhaka" })}`, 9);
  line(`Payment: ${String(order.payment_method ?? "COD").toUpperCase()}`, 9);
  y -= 8;
  line("CUSTOMER / DELIVERY", 11, bold);
  line(recipientName, 10);
  line(phone, 10);
  line(streetAddress, 10);
  line(district, 10);
  if (order.thana) line(order.thana, 10);
  y -= 12;
  line("ITEM", 9, bold);
  for (const item of items) {
    if (y < 100) { page = pdf.addPage(pageSize); y = 790; }
    const name = pdfSafeText(item.product_name).slice(0, 62);
    page.drawText(`${Number(item.quantity)} x ${name}`, { x: 48, y, size: 9, font: regular, color: rgb(0.12, 0.14, 0.13) });
    page.drawText(`BDT ${Number(item.line_total ?? 0).toFixed(2)}`, { x: 440, y, size: 9, font: regular, color: rgb(0.12, 0.14, 0.13) });
    y -= 20;
  }
  y -= 12;
  line(`Subtotal: BDT ${Number(order.subtotal ?? 0).toFixed(2)}`, 10, regular, 360);
  line(`Discount: BDT ${Number(order.discount_amount ?? 0).toFixed(2)}`, 10, regular, 360);
  line(`Delivery: BDT ${Number(order.delivery_fee ?? 0).toFixed(2)}`, 10, regular, 360);
  line(`TOTAL: BDT ${Number(order.total_amount ?? 0).toFixed(2)}`, 14, bold, 330);
  y -= 20;
  line("Thank you for choosing RYZORA.", 10, bold);
  const bytes = await pdf.save();
  let binary = "";
  for (let index = 0; index < bytes.length; index++) binary += String.fromCharCode(bytes[index]);
  return btoa(binary);
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (origin && !isAllowedOrigin(origin)) return json({ error: "Origin not allowed" }, 403, origin);
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);
  if (!SUPABASE_URL || !PUBLISHABLE_KEY || !SECRET_KEY) {
    return json({ error: "Checkout service is not configured" }, 503, origin);
  }

  try {
    if (req.headers.get("apikey") !== PUBLISHABLE_KEY) {
      return json({ error: "Invalid project API key" }, 401, origin);
    }

    let userId: string | null = null;
    const authorization = req.headers.get("Authorization");
    if (authorization) {
      if (!authorization.startsWith("Bearer ")) {
        return json({ error: "Invalid authorization header" }, 401, origin);
      }
      const token = authorization.slice(7).trim();
      const isProjectKey = token === PUBLISHABLE_KEY || (LEGACY_ANON_KEY !== "" && token === LEGACY_ANON_KEY);
      if (!isProjectKey) {
        const userClient = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
          global: { headers: { Authorization: authorization } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: userData, error: userError } = await userClient.auth.getUser(token);
        if (userError || !userData.user) {
          return json({ error: "Invalid or expired session" }, 401, origin);
        }
        userId = userData.user.id;
      }
    }

    const body = await req.json();
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 50) {
      return json({ error: "Cart must contain between 1 and 50 items" }, 400, origin);
    }
    if (!body.shipping_address || typeof body.shipping_address !== "object" || Array.isArray(body.shipping_address)) {
      return json({ error: "Shipping address is required" }, 400, origin);
    }
    const paymentMethod = typeof body.payment_method === "string" ? body.payment_method.trim().toLowerCase() : "cod";
    const paymentReference = typeof body.payment_reference === "string" ? body.payment_reference.trim().slice(0, 120) : "";
    if (!["cod", "bkash", "nagad", "rocket"].includes(paymentMethod)) {
      return json({ error: "Selected payment method is not available yet. Automatic gateway will be enabled after credentials are configured." }, 400, origin);
    }
    if (paymentMethod !== "cod" && paymentReference.length < 4) {
      return json({ error: "Enter the transaction ID for your manual payment." }, 400, origin);
    }

    const rawAddress = body.shipping_address;
    const recipientName = typeof rawAddress.recipient_name === "string" ? rawAddress.recipient_name.trim().slice(0, 150) : "";
    const phone = typeof rawAddress.phone === "string" ? rawAddress.phone.trim().slice(0, 30) : "";
    const streetAddress = typeof rawAddress.street_address === "string" ? rawAddress.street_address.trim().slice(0, 500) : "";
    const division = typeof rawAddress.division === "string" ? rawAddress.division.trim().slice(0, 80) : "";
    const district = typeof rawAddress.district === "string" ? rawAddress.district.trim().slice(0, 80) : "";
    const upazila = typeof rawAddress.upazila === "string" ? rawAddress.upazila.trim().slice(0, 100) : "";
    const thana = typeof rawAddress.thana === "string" ? rawAddress.thana.trim().slice(0, 100) : "";
    if (district.toLowerCase() === "chattogram" && upazila.toLowerCase() === "chattogram sadar" && !thana) {
      return json({ error: "Please select your thana for Chattogram Sadar." }, 400, origin);
    }
    if (!recipientName || !phone || !streetAddress || !division || !district || !upazila) {
      return json({ error: "Name, phone, street address, division, district and upazila are required" }, 400, origin);
    }
    const email = typeof rawAddress.email === "string" ? rawAddress.email.trim().slice(0, 254) : "";
    if (!email) {
      return json({ error: "Email address is required for order confirmation and invoice delivery." }, 400, origin);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ error: "Please enter a valid email address" }, 400, origin);
    }
    const shippingAddress = {
      recipient_name: recipientName,
      phone,
      street_address: streetAddress,
      division,
      district,
      upazila,
      ...(thana ? { thana } : {}),
      email,
      payment_reference: paymentMethod === "cod" ? null : paymentReference,
    };

    const items = body.items.map((item: { product_id: string; quantity: number }) => ({
      product_id: item.product_id,
      quantity: Number(item.quantity),
    }));
    const couponCode = typeof body.coupon_code === "string"
      ? body.coupon_code.trim().toUpperCase().slice(0, 40)
      : null;

    const adminClient = createClient(SUPABASE_URL, SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await adminClient.rpc("checkout_create_order", {
      p_user_id: userId,
      p_items: items,
      p_shipping_address: shippingAddress,
      p_customer_note: typeof body.customer_note === "string" ? body.customer_note.slice(0, 1000) : null,
      p_payment_method: paymentMethod,
      p_coupon_code: couponCode || null,
    });
    if (error) {
      const clientMessage = /Insufficient stock|unavailable|Invalid|complete shipping|Currently only|At least one|No valid cart|Coupon|coupon|Minimum order/i.test(error.message)
        ? error.message
        : "Unable to place order. Please try again.";
      return json({ error: clientMessage }, 400, origin);
    }
    const { data: storeSettings } = await adminClient.from("store_settings").select("store_phone,store_address").eq("id", 1).maybeSingle();
    const storePhone = String(storeSettings?.store_phone ?? "").trim();
    const storeAddress = String(storeSettings?.store_address ?? "").trim();
    let emailSent = false;
    let emailStatus = email ? "not_configured" : "not_requested";
    if (email && RESEND_API_KEY && RESEND_FROM_EMAIL && data?.order_id) {
      try {
        const { data: invoiceItems, error: invoiceError } = await adminClient
          .from("order_items")
          .select("product_name,sku,unit_price,quantity,line_total")
          .eq("order_id", data.order_id)
          .order("created_at");
        if (!invoiceError) {
          const rows = (invoiceItems ?? []).map((item) =>
            `<tr><td style="padding:12px;border-bottom:1px solid #e8ece8">${escapeEmailHtml(item.product_name)}${item.sku ? `<br><small>SKU: ${escapeEmailHtml(item.sku)}</small>` : ""}</td><td style="padding:12px;border-bottom:1px solid #e8ece8;text-align:center">${Number(item.quantity)}</td><td style="padding:12px;border-bottom:1px solid #e8ece8;text-align:right">${formatInvoiceMoney(item.line_total)}</td></tr>`
          ).join("");
          const invoiceHtml = `<div style="font-family:Arial,sans-serif;color:#17231e;max-width:680px;margin:auto"><div style="background:#fff;color:#171717;padding:24px 30px;border-bottom:2px solid #e66b2e"><img src="https://ryzora-ecommerce.vercel.app/ryzora-logo.svg" alt="RYZORA" style="display:block;width:170px;max-height:56px;object-fit:contain;object-position:left center"><p style="margin:8px 0 0;color:#555">Smart Choice. Better Life.</p></div><div style="padding:28px 30px"><h2>Thank you for your order, ${escapeEmailHtml(recipientName)}.</h2><p>Your order has been received. Payment method: ${escapeEmailHtml(paymentMethod.toUpperCase())}.</p><p><strong>Order ID:</strong> ${escapeEmailHtml(data.order_number)}<br><strong>Payment:</strong> ${escapeEmailHtml(paymentMethod.toUpperCase())}<br><strong>Date:</strong> ${new Date().toLocaleString("en-BD", { timeZone: "Asia/Dhaka" })}</p><table style="width:100%;border-collapse:collapse"><thead><tr><th style="text-align:left;padding:12px;border-bottom:2px solid #174f3e">Product</th><th style="padding:12px;border-bottom:2px solid #174f3e">Qty</th><th style="text-align:right;padding:12px;border-bottom:2px solid #174f3e">Amount</th></tr></thead><tbody>${rows}</tbody></table><p style="text-align:right;font-size:20px"><strong>Subtotal: ${formatInvoiceMoney(data.subtotal)}</strong></p><p style="text-align:right">Discount: −${formatInvoiceMoney(data.discount_amount)}<br>Delivery: ${formatInvoiceMoney(data.delivery_fee)}</p><p style="text-align:right;font-size:20px"><strong>Grand total: ${formatInvoiceMoney(data.total_amount)}</strong></p><h3>Delivery details</h3><p>${escapeEmailHtml(recipientName)}<br>${escapeEmailHtml(phone)}<br>${escapeEmailHtml(streetAddress)}<br>${shippingAddress.thana ? `${escapeEmailHtml(shippingAddress.thana)}, ` : ""}${escapeEmailHtml(shippingAddress.upazila)}, ${escapeEmailHtml(shippingAddress.district)}, ${escapeEmailHtml(shippingAddress.division)}</p><p style="margin-top:28px"><a href="https://ryzora-ecommerce.vercel.app/track-order?order=${encodeURIComponent(data.order_number)}" style="background:#174f3e;color:#fff;padding:13px 20px;text-decoration:none">Track your order</a></p><p style="color:#66736c;font-size:12px;margin-top:32px">Thank you for choosing RYZORA.</p><div style="border-top:1px solid #e8ece8;margin-top:22px;padding-top:14px;color:#66736c;font-size:12px">${storePhone ? `Helpline: ${escapeEmailHtml(storePhone)}<br>` : ""}${storeAddress ? `Address: ${escapeEmailHtml(storeAddress)}` : ""}</div></div></div>`;
          const invoicePdf = await createInvoicePdf(data, invoiceItems ?? [], recipientName, phone, streetAddress, `${shippingAddress.thana ? `${shippingAddress.thana}, ` : ""}${shippingAddress.upazila}, ${shippingAddress.district}, ${shippingAddress.division}`, storePhone, storeAddress);
          const mailResponse = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
            body: JSON.stringify({ from: RESEND_FROM_EMAIL, to: [email], subject: `RYZORA order confirmation — ${data.order_number}`, html: invoiceHtml, attachments: [{ filename: `RYZORA-Invoice-${data.order_number}.pdf`, content: invoicePdf }] })
          });
          emailSent = mailResponse.ok;
          emailStatus = mailResponse.ok ? "sent" : "send_failed";
        } else {
          emailStatus = "invoice_load_failed";
        }
      } catch (_mailError) {
        emailStatus = "send_failed";
      }
    }
    return json({ success: true, order: data, email_sent: emailSent, email_status: emailStatus }, 201, origin);
  } catch (_error) {
    return json({ error: "Invalid request or server error" }, 400, origin);
  }
});
