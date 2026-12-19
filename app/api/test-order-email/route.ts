import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const TEST_RECIPIENT = "info.ryzora@gmail.com";
const SENDER = process.env.RESEND_FROM_EMAIL || "RYZORA <onboarding@resend.dev>";

function ascii(value: unknown) {
  return String(value ?? "").normalize("NFKD").replace(/[^\x20-\x7E]/g, "?");
}

function pdfEscape(value: string) {
  return ascii(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function makeInvoicePdf(lines: string[]) {
  const commands = ["BT", "/F1 10 Tf", "50 790 Td", "14 TL"];
  for (const line of lines) commands.push(`(${pdfEscape(line.slice(0, 105))}) Tj`, "T*");
  commands.push("ET");
  const stream = commands.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream, "ascii")} >>\nstream\n${stream}\nendstream`
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf, "ascii"));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, "ascii");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, "ascii").toString("base64");
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Please sign in to send the test invoice." }, { status: 401 });
    }

    const { order_number } = await request.json();
    if (typeof order_number !== "string" || !order_number.trim()) {
      return NextResponse.json({ error: "A valid order number is required." }, { status: 400 });
    }

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("*")
      .eq("order_number", order_number.trim())
      .eq("user_id", user.id)
      .maybeSingle();

    if (orderError || !order) {
      return NextResponse.json({ error: "Order not found for this account." }, { status: 404 });
    }

    const { data: items, error: itemsError } = await supabase
      .from("order_items")
      .select("product_name, sku, unit_price, quantity, line_total")
      .eq("order_id", order.id);

    if (itemsError) {
      return NextResponse.json({ error: "Could not load invoice items." }, { status: 500 });
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "Email service is not configured on the server." }, { status: 503 });
    }

    const address = order.shipping_address ?? {};
    const lines = [
      "RYZORA - ORDER INVOICE",
      `Order: ${order.order_number}`,
      `Date: ${order.placed_at ?? ""}`,
      `Status: ${order.status ?? ""}`,
      "",
      `Customer: ${address.recipient_name ?? ""}`,
      `Phone: ${address.phone ?? ""}`,
      `Address: ${address.street_address ?? ""}, ${address.district ?? ""}`,
      "",
      "ITEMS"
    ];
    for (const item of items ?? []) {
      lines.push(`${item.product_name} | Qty: ${item.quantity} | Unit: BDT ${item.unit_price} | Total: BDT ${item.line_total}`);
      if (item.sku) lines.push(`SKU: ${item.sku}`);
    }
    lines.push(
      "",
      `Subtotal: BDT ${order.subtotal}`,
      `Discount: BDT ${order.discount_amount}`,
      `Delivery: BDT ${order.delivery_fee}`,
      `TOTAL: BDT ${order.total_amount}`,
      "",
      "Thank you for shopping with RYZORA."
    );

    const pdf = makeInvoicePdf(lines);
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `ryzora-test-invoice-${order.id}`
      },
      body: JSON.stringify({
        from: SENDER,
        to: [TEST_RECIPIENT],
        subject: `RYZORA test order confirmation - ${order.order_number}`,
        text: `Your RYZORA test order ${order.order_number} has been placed. The invoice PDF is attached.\n\nThis is a test email sent to the store owner.`,
        attachments: [{ filename: `RYZORA-Invoice-${order.order_number}.pdf`, content: pdf }]
      })
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      return NextResponse.json({ error: result?.message || "Resend could not send the test email." }, { status: 502 });
    }
    return NextResponse.json({ success: true, message: `Test confirmation and PDF invoice sent to ${TEST_RECIPIENT}.`, email_id: result?.id });
  } catch {
    return NextResponse.json({ error: "Unable to send the test invoice right now." }, { status: 500 });
  }
}
