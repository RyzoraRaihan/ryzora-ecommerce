"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function requireAdmin() {
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user) redirect("/auth/login");
 const {data:role}=await supabase.from("user_roles").select("role").eq("user_id",user.id).maybeSingle();
 if(role?.role!=="admin") redirect("/");
 return supabase;
}
async function recordFinancialSecurityFailure(
  supabase: Awaited<ReturnType<typeof createClient>>,
  eventType: "payment_verification_failed" | "refund_processing_failed" | "refund_outcome_update_failed",
  orderId: string,
  refundId: string | null,
  errorCode?: string
) {
  // Best-effort secondary write: preserve the original operation error if logging is unavailable.
  await supabase.rpc("record_financial_security_event", {
    p_event_type: eventType,
    p_order_id: orderId,
    p_refund_id: refundId,
    p_error_code: errorCode || null
  });
}

export async function saveProduct(formData:FormData) {
 const supabase=await requireAdmin();
 const image=formData.get("image");
 if(image instanceof File && image.size>0 && (image.size>5*1024*1024 || !["image/jpeg","image/png","image/webp","image/avif"].includes(image.type))) throw new Error("Image must be JPEG, PNG, WebP or AVIF and no larger than 5 MB.");
 const id=String(formData.get("id")||"");
 const name=String(formData.get("name")||"").trim();
 const slug=String(formData.get("slug")||"").trim().toLowerCase();
 const price=Number(formData.get("price"));
 const costRaw=String(formData.get("cost_price")||"").trim();
 const costPrice=costRaw?Number(costRaw):null;
 const stock=Number(formData.get("stock_quantity"));
 const compareAtRaw=String(formData.get("compare_at_price")||"").trim();
 const compareAtPrice=compareAtRaw?Number(compareAtRaw):null;
 if(!name||!slug||!Number.isFinite(price)||price<0||(costPrice!==null&&(!Number.isFinite(costPrice)||costPrice<0))||!Number.isInteger(stock)||stock<0||(compareAtPrice!==null&&(!Number.isFinite(compareAtPrice)||compareAtPrice<=price))) throw new Error("Please check product details. Compare-at price must be greater than the sale price.");
 const categoryId=String(formData.get("category_id")||"")||null;
 const payload={name,slug,category_id:categoryId,price,compare_at_price:compareAtPrice,stock_quantity:stock,sku:String(formData.get("sku")||"")||null,short_description:String(formData.get("short_description")||"")||null,description:String(formData.get("description")||"")||null,is_active:formData.get("is_active")==="on",is_featured:formData.get("is_featured")==="on"};
 let productId=id;
 if (id) {
   // Stage the private cost first, then update the product. If the product write fails,
   // restore the exact previous cost record so the two edits do not drift apart.
   const { data: previousCost, error: previousCostError } = await supabase
     .from("product_costs").select("cost_price,updated_at").eq("product_id", id).maybeSingle();
   if (previousCostError) throw new Error(`Could not verify the current product cost: ${previousCostError.message}`);

   const costResult = costPrice === null
     ? await supabase.from("product_costs").delete().eq("product_id", id)
     : await supabase.from("product_costs").upsert(
         { product_id: id, cost_price: costPrice, updated_at: new Date().toISOString() },
         { onConflict: "product_id" }
       );
   if (costResult.error) throw new Error(`Product cost was not saved: ${costResult.error.message}`);

   const result = await supabase.from("products").update(payload).eq("id", id).select("id").single();
   if (result.error) {
     const rollback = previousCost
       ? await supabase.from("product_costs").upsert(
           { product_id: id, cost_price: previousCost.cost_price, updated_at: previousCost.updated_at },
           { onConflict: "product_id" }
         )
       : await supabase.from("product_costs").delete().eq("product_id", id);
     if (rollback.error) {
       throw new Error(`Product update failed (${result.error.message}) and the previous cost could not be restored (${rollback.error.message}). Please inspect this product before retrying.`);
     }
     throw new Error(`Product update failed; the previous cost was restored. ${result.error.message}`);
   }
   productId = result.data.id;
 } else {
   const result = await supabase.from("products").insert(payload).select("id").single();
   if (result.error) throw new Error(result.error.message);
   productId = result.data.id;

   if (costPrice !== null) {
     const { error: costSaveError } = await supabase.from("product_costs").insert({
       product_id: productId,
       cost_price: costPrice,
       updated_at: new Date().toISOString()
     });
     if (costSaveError) {
       const rollback = await supabase.from("products").delete().eq("id", productId);
       if (rollback.error) {
         throw new Error(`Product cost could not be saved (${costSaveError.message}) and the new product could not be rolled back (${rollback.error.message}). Please inspect the product before retrying.`);
       }
       throw new Error(`Product creation was cancelled because its cost could not be saved. ${costSaveError.message}`);
     }
   }
 }
 if(image instanceof File && image.size>0) {
   const extByType:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif"};
   const ext=extByType[image.type];
   const path=`${productId}/${crypto.randomUUID()}.${ext}`;
   const {error:uploadError}=await supabase.storage.from("product-images").upload(path,image,{contentType:image.type,upsert:false});
   if(uploadError) throw new Error(uploadError.message);
   const {data:{publicUrl}}=supabase.storage.from("product-images").getPublicUrl(path);
   const {error:primaryError}=await supabase.from("product_images").update({is_primary:false}).eq("product_id",productId);
   if(primaryError) throw new Error(primaryError.message);
   const {error:imageError}=await supabase.from("product_images").insert({product_id:productId,image_url:publicUrl,alt_text:name,is_primary:true,sort_order:0});
   if(imageError) throw new Error(imageError.message);
 }
 revalidatePath("/");revalidatePath("/admin/products");redirect("/admin/products");
}
export async function deleteProduct(formData:FormData) {
 const supabase=await requireAdmin();const id=String(formData.get("id")||"");
 const {error}=await supabase.from("products").delete().eq("id",id);
 if(error) throw new Error(error.message);
 revalidatePath("/");revalidatePath("/admin/products");redirect("/admin/products");
}
export async function updateOrderStatus(formData: FormData) {
  const supabase = await requireAdmin();
  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "");
  const allowed = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

  if (!id || !allowed.includes(status)) {
    throw new Error("Invalid order or status.");
  }

  const { data: currentOrder, error: currentError } = await supabase
    .from("orders")
    .select("id,status")
    .eq("id", id)
    .maybeSingle();
  if (currentError) throw new Error(currentError.message);
  if (!currentOrder) throw new Error("Order was not found.");

  const transitions: Record<string, string[]> = {
    pending: ["confirmed", "cancelled"],
    confirmed: ["processing", "cancelled"],
    processing: ["shipped", "cancelled"],
    shipped: ["delivered"],
    delivered: [],
    cancelled: [],
  };
  if (currentOrder.status !== status && !transitions[currentOrder.status]?.includes(status)) {
    throw new Error(`Order cannot move from ${currentOrder.status} to ${status}.`);
  }
  const { data, error } = await supabase
    .from("orders")
    .update({ status })
    .eq("id", id)
    .eq("status", currentOrder.status)
    .select("id")
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) throw new Error("Order changed before it could be updated. Refresh and try again.");

  // Refresh the order list/detail in place. Avoid a full navigation after a status change.
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
}


export async function saveCategory(formData: FormData) {
  const supabase = await requireAdmin();
  const id = String(formData.get("id") || "");
  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "").trim().toLowerCase();
  const description = String(formData.get("description") || "").trim() || null;
  const sortOrder = Number(formData.get("sort_order") || 0);
  const image = formData.get("image");
  if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !Number.isInteger(sortOrder) || sortOrder < 0) {
    throw new Error("Enter a category name, a valid URL slug, and a non-negative sort order.");
  }
  if (image instanceof File && image.size > 0 && (image.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(image.type))) {
    throw new Error("Category image must be JPEG, PNG, WebP or AVIF and no larger than 5 MB.");
  }
  const payload = { name, slug, description, sort_order: sortOrder, is_active: formData.get("is_active") === "on" };
  const result = id
    ? await supabase.from("categories").update(payload).eq("id", id).select("id").single()
    : await supabase.from("categories").insert(payload).select("id").single();
  if (result.error) throw new Error(result.error.message);
  const categoryId = result.data.id;
  if (image instanceof File && image.size > 0) {
    const extByType: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };
    const path = `categories/${categoryId}/${crypto.randomUUID()}.${extByType[image.type]}`;
    const { error: uploadError } = await supabase.storage.from("product-images").upload(path, image, { contentType: image.type, upsert: false });
    if (uploadError) throw new Error(uploadError.message);
    const { data: { publicUrl } } = supabase.storage.from("product-images").getPublicUrl(path);
    const { error: imageError } = await supabase.from("categories").update({ image_url: publicUrl }).eq("id", categoryId);
    if (imageError) throw new Error(imageError.message);
  }
  revalidatePath("/");
  revalidatePath("/admin/categories");
  redirect("/admin/categories");
}

export async function deleteCategory(formData: FormData) {
  const supabase = await requireAdmin();
  const id = String(formData.get("id") || "");
  if (!id) throw new Error("Category not found.");
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/");
  revalidatePath("/admin/categories");
  redirect("/admin/categories");
}


export async function saveCoupon(formData: FormData) {
  const supabase = await requireAdmin();
  const code = String(formData.get("code") || "").trim().toUpperCase();
  const description = String(formData.get("description") || "").trim() || null;
  const discountType = String(formData.get("discount_type") || "");
  const discountValue = Number(formData.get("discount_value"));
  const minimumOrderAmount = Number(formData.get("minimum_order_amount") || 0);
  const maximumRaw = String(formData.get("maximum_discount") || "").trim();
  const usageRaw = String(formData.get("usage_limit") || "").trim();
  const maximumDiscount = maximumRaw ? Number(maximumRaw) : null;
  const usageLimit = usageRaw ? Number(usageRaw) : null;
  const startsRaw = String(formData.get("starts_at") || "").trim();
  const expiresRaw = String(formData.get("expires_at") || "").trim();
  const startsAt = startsRaw ? new Date(startsRaw).toISOString() : null;
  const expiresAt = expiresRaw ? new Date(expiresRaw).toISOString() : null;
  if (!/^[A-Z0-9_-]{3,40}$/.test(code) || !["fixed", "percentage"].includes(discountType) ||
      !Number.isFinite(discountValue) || discountValue <= 0 ||
      (discountType === "percentage" && discountValue > 100) ||
      !Number.isFinite(minimumOrderAmount) || minimumOrderAmount < 0 ||
      (maximumDiscount !== null && (!Number.isFinite(maximumDiscount) || maximumDiscount < 0)) ||
      (usageLimit !== null && (!Number.isInteger(usageLimit) || usageLimit < 1)) ||
      (startsAt && Number.isNaN(Date.parse(startsAt))) || (expiresAt && Number.isNaN(Date.parse(expiresAt))) ||
      (startsAt && expiresAt && new Date(expiresAt) <= new Date(startsAt))) {
    throw new Error("Please check the coupon code, discount, limits and validity dates.");
  }
  const { error } = await supabase.from("coupons").insert({
    code, description, discount_type: discountType, discount_value: discountValue,
    minimum_order_amount: minimumOrderAmount, maximum_discount: maximumDiscount,
    usage_limit: usageLimit, starts_at: startsAt, expires_at: expiresAt,
    is_active: formData.get("is_active") === "on"
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/coupons");
  redirect("/admin/coupons");
}

export async function deleteCoupon(formData: FormData) {
  const supabase = await requireAdmin();
  const id = String(formData.get("id") || "");
  if (!id) throw new Error("Coupon not found.");
  const { error } = await supabase.from("coupons").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/coupons");
  redirect("/admin/coupons");
}


export async function hideProduct(formData: FormData) {
  const supabase = await requireAdmin();
  const id = String(formData.get("id") || "");
  if (!id) throw new Error("Product not found.");
  const { error } = await supabase.from("products").update({ is_active: false }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/");
  revalidatePath("/admin/products");
  redirect("/admin/products");
}

export async function updatePaymentStatus(formData: FormData) {
  const supabase = await requireAdmin();
  const id = String(formData.get("id") || "");
  const paymentStatus = String(formData.get("payment_status") || "");
  const allowed = ["unpaid", "pending", "paid", "failed", "partially_refunded", "refunded"];
  if (!id || !allowed.includes(paymentStatus)) {
    throw new Error("Invalid payment status.");
  }

  // Refund states must not be manually asserted until a refund amount and provider transaction
  // are recorded in the payments ledger. The current schema has no refund amount/ledger flow.
  if (paymentStatus === "partially_refunded" || paymentStatus === "refunded") {
    throw new Error("Refund status is calculated from verified Refund Ledger entries and cannot be changed manually.");
  }

  const { data: currentOrder, error: currentError } = await supabase
    .from("orders")
    .select("id,status,payment_status,payment_method,payment_reference")
    .eq("id", id)
    .maybeSingle();
  if (currentError) throw new Error(currentError.message);
  if (!currentOrder) throw new Error("Order was not found.");

  if (paymentStatus === "paid" && ["cancelled", "refunded"].includes(currentOrder.status)) {
    throw new Error("A cancelled or refunded order cannot be marked as paid.");
  }

  const paymentMethod = String(currentOrder.payment_method || "").toLowerCase();
  const manualPaymentMethods = ["bkash", "nagad", "rocket"];
  if (
    paymentStatus === "paid" &&
    manualPaymentMethods.includes(paymentMethod) &&
    String(currentOrder.payment_reference || "").trim().length < 4
  ) {
    throw new Error("Cannot verify this manual payment as paid because its transaction ID is missing. Check the customer payment details first.");
  }
  if (paymentStatus === "paid" && (paymentMethod === "cod" || paymentMethod === "cash on delivery") && currentOrder.status !== "delivered") {
    throw new Error("Cash on Delivery can be marked as paid only after the order is delivered.");
  }

  const transitions: Record<string, string[]> = {
    unpaid: ["pending", "paid", "failed"],
    pending: ["paid", "failed"],
    failed: ["pending", "paid"],
    paid: ["partially_refunded", "refunded"],
    partially_refunded: ["refunded"],
    refunded: [],
  };
  if (currentOrder.payment_status !== paymentStatus &&
      !transitions[currentOrder.payment_status]?.includes(paymentStatus)) {
    throw new Error(`Payment cannot move from ${currentOrder.payment_status} to ${paymentStatus}.`);
  }

  if (paymentStatus === "paid") {
    const { error: verificationError } = await supabase.rpc("verify_admin_order_payment", {
      p_order_id: id
    });
    if (verificationError) {
      await recordFinancialSecurityFailure(supabase, "payment_verification_failed", id, null, verificationError.code);
      throw new Error(verificationError.message);
    }
    revalidatePath("/admin");
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${id}`);
    return;
  }

  const { data, error } = await supabase.from("orders")
    .update({ payment_status: paymentStatus, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("payment_status", currentOrder.payment_status)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Payment status changed before it could be updated. Refresh and verify the current status.");
  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
}


export async function createRefund(formData: FormData) {
  const supabase = await requireAdmin();
  const orderId = String(formData.get("order_id") || "").trim();
  const amountRaw = String(formData.get("amount") || "").trim();
  const amount = Number(amountRaw);
  const method = String(formData.get("refund_method") || "").trim().toLowerCase();
  const reason = String(formData.get("reason") || "").trim();
  const notes = String(formData.get("notes") || "").trim() || null;
  const methods = ["bkash", "nagad", "rocket", "bank_transfer", "cash", "card", "other"];

  if (!orderId || !/^\\d+(?:\\.\\d{1,2})?$/.test(amountRaw) ||
      !Number.isFinite(amount) || amount <= 0 || !methods.includes(method) ||
      reason.length < 3 || reason.length > 500 || (notes && notes.length > 2000)) {
    throw new Error("Please enter a valid refund amount (up to 2 decimal places), method and reason.");
  }

  const { error } = await supabase.rpc("create_admin_refund_pending", {
    p_order_id: orderId,
    p_amount: amount,
    p_refund_method: method,
    p_reason: reason,
    p_notes: notes
  });
  if (error) throw new Error(error.message);

  revalidatePath("/admin");
  revalidatePath("/admin/refunds");
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}
export async function reconcileLegacyCodPayment(formData: FormData) {
  const supabase = await requireAdmin();
  const orderId = String(formData.get("order_id") || "").trim();
  const note = String(formData.get("admin_note") || "").trim();
  if (!orderId || formData.get("confirm_cash_received") !== "on" || note.length < 5 || note.length > 1000) {
    throw new Error("Confirm the cash was received and provide a reconciliation note (5–1000 characters).");
  }
  const { error } = await supabase.rpc("reconcile_legacy_cod_payment", {
    p_order_id: orderId,
    p_confirm_cash_received: true,
    p_admin_note: note
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function processRefund(formData: FormData) {
  const supabase = await requireAdmin();
  const refundId = String(formData.get("refund_id") || "").trim();
  const orderId = String(formData.get("order_id") || "").trim();
  const reference = String(formData.get("provider_reference") || "").trim();
  if (!refundId || !orderId || reference.length < 4 || reference.length > 128) {
    throw new Error("Enter a valid refund transaction reference (at least 4 characters).");
  }

  const { error } = await supabase.rpc("process_admin_refund", {
    p_refund_id: refundId,
    p_provider_reference: reference
  });
  if (error) {
    await recordFinancialSecurityFailure(supabase, "refund_processing_failed", orderId, refundId, error.code);
    throw new Error(error.message);
  }

  revalidatePath("/admin");
  revalidatePath("/admin/refunds");
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function setRefundOutcome(formData: FormData) {
  const supabase = await requireAdmin();
  const refundId = String(formData.get("refund_id") || "").trim();
  const orderId = String(formData.get("order_id") || "").trim();
  const outcome = String(formData.get("outcome") || "").trim();
  const reason = String(formData.get("failure_reason") || "").trim();
  if (!refundId || !orderId || !["failed", "cancelled"].includes(outcome) ||
      (outcome === "failed" && (reason.length < 3 || reason.length > 1000))) {
    throw new Error("Please provide a valid refund outcome and failure reason.");
  }
  const { error } = await supabase.rpc("set_admin_refund_outcome", {
    p_refund_id: refundId,
    p_outcome: outcome,
    p_reason: outcome === "failed" ? reason : null
  });
  if (error) {
    await recordFinancialSecurityFailure(supabase, "refund_outcome_update_failed", orderId, refundId, error.code);
    throw new Error(error.message);
  }
  revalidatePath("/admin");
  revalidatePath("/admin/refunds");
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}


export async function saveHomeBanner(formData: FormData) {
  const supabase = await requireAdmin();
  const id = String(formData.get("id") || "");
  const title = String(formData.get("title") || "").trim();
  const subtitle = String(formData.get("subtitle") || "").trim() || null;
  const linkUrl = String(formData.get("link_url") || "").trim() || null;
  const sortOrder = Number(formData.get("sort_order") || 0);
  const image = formData.get("image");
  const existingImage = String(formData.get("existing_image_url") || "").trim();
  if (!title || !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 4) {
    throw new Error("Enter a banner title and a position from 1 to 5.");
  }
  if (linkUrl && !linkUrl.startsWith("/") && !linkUrl.startsWith("https://")) {
    throw new Error("Banner link must be a site path or an https URL.");
  }
  if (image instanceof File && image.size > 0 && (image.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(image.type))) {
    throw new Error("Banner image must be JPEG, PNG, WebP or AVIF and no larger than 5 MB.");
  }
  let imageUrl = existingImage;
  if (image instanceof File && image.size > 0) {
    const extByType: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };
    const path = `home-banners/${crypto.randomUUID()}.${extByType[image.type]}`;
    const { error: uploadError } = await supabase.storage.from("product-images").upload(path, image, { contentType: image.type, upsert: false });
    if (uploadError) throw new Error(uploadError.message);
    imageUrl = supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
  }
  if (!imageUrl) throw new Error("Please upload a banner image.");
  const payload = { title, subtitle, link_url: linkUrl, image_url: imageUrl, sort_order: sortOrder, is_active: formData.get("is_active") === "on", updated_at: new Date().toISOString() };
  const result = id
    ? await supabase.from("home_banners").update(payload).eq("id", id).select("id").single()
    : await supabase.from("home_banners").insert(payload).select("id").single();
  if (result.error) throw new Error(result.error.message);
  revalidatePath("/");
  revalidatePath("/admin/banners");
  redirect("/admin/banners");
}

export async function deleteHomeBanner(formData: FormData) {
  const supabase = await requireAdmin();
  const id = String(formData.get("id") || "");
  if (!id) throw new Error("Banner not found.");
  const { error } = await supabase.from("home_banners").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/");
  revalidatePath("/admin/banners");
  redirect("/admin/banners");
}


export async function bulkUpdateOrderStatus(formData: FormData) {
  const supabase = await requireAdmin();
  const ids = [...new Set(formData.getAll("ids").map((value) => String(value).trim()).filter(Boolean))];
  const status = String(formData.get("status") || "");
  const allowed = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
  if (!ids.length || ids.length > 500 || !allowed.includes(status)) {
    throw new Error("Select between 1 and 500 orders and choose a valid status.");
  }
  const { data: currentOrders, error: currentError } = await supabase
    .from("orders").select("id,status").in("id", ids);
  if (currentError) throw new Error(currentError.message);
  if (!currentOrders || currentOrders.length !== ids.length) {
    throw new Error("Some selected orders were not found. Refresh the list and try again.");
  }
  const transitions: Record<string, string[]> = {
    pending: ["confirmed", "cancelled"],
    confirmed: ["processing", "cancelled"],
    processing: ["shipped", "cancelled"],
    shipped: ["delivered"],
    delivered: [],
    cancelled: [],
  };
  const blocked = currentOrders.filter((order) =>
    order.status !== status && !transitions[order.status]?.includes(status)
  );
  if (blocked.length) {
    throw new Error(`Cannot move ${blocked.length} selected order(s) to ${status}. Review their current statuses first.`);
  }
  const { data, error } = await supabase.from("orders").update({ status }).in("id", ids).select("id");
  if (error) throw new Error(error.message);
  if (!data || data.length !== ids.length) throw new Error("Some orders were not updated. Refresh the list and verify their status.");
  revalidatePath("/admin/orders");
  for (const id of ids) revalidatePath(`/admin/orders/${id}`);
}


export async function addCustomerNote(formData: FormData) {
  const supabase = await requireAdmin();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  const customerUserId = String(formData.get("customer_user_id") || "").trim() || null;
  const customerPhone = String(formData.get("customer_phone") || "").trim() || null;
  const note = String(formData.get("note") || "").trim();
  const returnPath = String(formData.get("return_path") || "/admin/customers").trim();
  if ((!customerUserId && !customerPhone) || (customerUserId && customerPhone) || note.length < 1 || note.length > 2000 || !returnPath.startsWith("/admin/customers/")) {
    throw new Error("Please provide a valid customer and a note between 1 and 2,000 characters.");
  }
  const { error } = await supabase.from("customer_notes").insert({
    customer_user_id: customerUserId,
    customer_phone: customerPhone,
    note,
    created_by: user.id
  });
  if (error) throw new Error(error.message);
  revalidatePath(returnPath);
  redirect(returnPath);
}

export async function deleteCustomerNote(formData: FormData) {
  const supabase = await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  const returnPath = String(formData.get("return_path") || "/admin/customers").trim();
  if (!id || !returnPath.startsWith("/admin/customers/")) throw new Error("Invalid customer note.");
  const { error } = await supabase.from("customer_notes").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(returnPath);
  redirect(returnPath);
}


export async function addCustomerTag(formData: FormData) {
  const supabase = await requireAdmin();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  const customerUserId = String(formData.get("customer_user_id") || "").trim() || null;
  const customerPhone = String(formData.get("customer_phone") || "").trim() || null;
  const tag = String(formData.get("tag") || "");
  const returnPath = String(formData.get("return_path") || "/admin/customers").trim();
  const allowedTags = ["VIP", "PRIORITY", "FOLLOW_UP", "WHOLESALE"];
  if ((!customerUserId && !customerPhone) || (customerUserId && customerPhone) ||
      !allowedTags.includes(tag) || !returnPath.startsWith("/admin/customers/") ||
      (customerPhone && (customerPhone.length < 6 || customerPhone.length > 40))) {
    throw new Error("Please choose a valid customer and tag.");
  }
  const { error } = await supabase.from("customer_tags").insert({
    customer_user_id: customerUserId,
    customer_phone: customerPhone,
    tag,
    created_by: user.id
  });
  if (error && error.code === "23505") throw new Error("This tag is already assigned to the customer.");
  if (error) throw new Error(error.message);
  revalidatePath(returnPath);
  redirect(returnPath);
}

export async function deleteCustomerTag(formData: FormData) {
  const supabase = await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  const returnPath = String(formData.get("return_path") || "/admin/customers").trim();
  if (!id || !returnPath.startsWith("/admin/customers/")) throw new Error("Invalid customer tag.");
  const { error } = await supabase.from("customer_tags").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(returnPath);
  redirect(returnPath);
}


export async function bulkAddCustomerTag(formData: FormData) {
  const supabase = await requireAdmin();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  const selected = [...new Set(formData.getAll("customer_keys").map((value) => String(value).trim()).filter(Boolean))];
  const tag = String(formData.get("tag") || "");
  const allowedTags = ["VIP", "PRIORITY", "FOLLOW_UP", "WHOLESALE"];
  if (!selected.length || selected.length > 100 || !allowedTags.includes(tag)) {
    throw new Error("Select 1–100 customers and choose a valid tag.");
  }

  const rows = selected.map((key) => {
    const separator = key.indexOf("|");
    const kind = key.slice(0, separator);
    const identity = key.slice(separator + 1).trim();
    if (separator < 0 || !identity) throw new Error("Invalid customer selection.");
    if (kind === "user" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(identity)) {
      return { customer_user_id: identity, customer_phone: null, tag, created_by: user.id };
    }
    if (kind === "phone" && identity.length >= 6 && identity.length <= 40) {
      return { customer_user_id: null, customer_phone: identity, tag, created_by: user.id };
    }
    throw new Error("One or more selected customers have an invalid identity.");
  });

  const userIds = rows.flatMap((row) => row.customer_user_id ? [row.customer_user_id] : []);
  const phones = rows.flatMap((row) => row.customer_phone ? [row.customer_phone] : []);
  const { data: existingUsers, error: userLookupError } = userIds.length
    ? await supabase.from("customer_tags").select("customer_user_id").eq("tag", tag).in("customer_user_id", userIds)
    : { data: [], error: null };
  const { data: existingPhones, error: phoneLookupError } = phones.length
    ? await supabase.from("customer_tags").select("customer_phone").eq("tag", tag).in("customer_phone", phones)
    : { data: [], error: null };
  if (userLookupError || phoneLookupError) throw new Error("Could not verify existing customer tags. Please try again.");

  const existingUserSet = new Set((existingUsers ?? []).map((item) => item.customer_user_id));
  const existingPhoneSet = new Set((existingPhones ?? []).map((item) => item.customer_phone));
  const pending = rows.filter((row) => row.customer_user_id
    ? !existingUserSet.has(row.customer_user_id)
    : !existingPhoneSet.has(row.customer_phone));

  if (pending.length) {
    const { error } = await supabase.from("customer_tags").insert(pending);
    if (error && error.code === "23505") throw new Error("A selected customer already received this tag. Refresh and try again.");
    if (error) throw new Error(error.message);
  }
  revalidatePath("/admin/customers");
  redirect("/admin/customers");
}


export async function reviewFinancialSecurityEvent(formData: FormData) {
  const supabase = await requireAdmin();
  const eventId = String(formData.get("event_id") || "").trim();
  const status = String(formData.get("status") || "").trim();
  const note = String(formData.get("review_note") || "").trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId) || !["reviewed", "ignored"].includes(status) || note.length < 3 || note.length > 2000) throw new Error("Choose a valid review outcome and enter a note between 3 and 2,000 characters.");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Admin session expired. Sign in again.");
  const { data: existing, error: lookupError } = await supabase.from("financial_security_event_reviews").select("event_id,created_by,reviewed_by").eq("event_id", eventId).maybeSingle();
  if (lookupError) throw new Error(lookupError.message);
  const now = new Date().toISOString();
  const payload = existing
    ? { status, review_note: note, last_updated_by: user.id, reviewed_at: now, updated_at: now }
    : { event_id: eventId, status, review_note: note, reviewed_by: user.id, created_by: user.id, last_updated_by: user.id, reviewed_at: now, updated_at: now };
  const { error } = existing
    ? await supabase.from("financial_security_event_reviews").update(payload).eq("event_id", eventId)
    : await supabase.from("financial_security_event_reviews").insert(payload);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/financial-security");
}

export async function acknowledgeFinancialSecurityEvent(formData: FormData) {
  const supabase = await requireAdmin();
  const eventId = String(formData.get("event_id") || "").trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId)) throw new Error("Invalid security event.");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Admin session expired. Sign in again.");
  const now = new Date().toISOString();
  const { data: existing, error: lookupError } = await supabase.from("financial_security_event_reviews").select("event_id").eq("event_id", eventId).maybeSingle();
  if (lookupError) throw new Error(lookupError.message);
  const { error } = existing
    ? await supabase.from("financial_security_event_reviews").update({ acknowledged_by: user.id, acknowledged_at: now, last_updated_by: user.id, updated_at: now }).eq("event_id", eventId).is("acknowledged_at", null)
    : await supabase.from("financial_security_event_reviews").insert({ event_id: eventId, status: "reviewed", review_note: "Alert acknowledged; investigation note pending.", reviewed_by: user.id, created_by: user.id, last_updated_by: user.id, reviewed_at: now, acknowledged_by: user.id, acknowledged_at: now, updated_at: now });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/financial-security");
}
