package com.ryzora.admin

import android.content.ContentResolver
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.SecretKey
import javax.crypto.KeyGenerator
import javax.crypto.Cipher
import java.security.KeyStore
import android.os.Build
import android.util.Base64
import android.security.keystore.KeyProperties
import android.security.keystore.KeyGenParameterSpec
import android.content.Context
import android.net.Uri

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.URLEncoder
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.util.concurrent.TimeUnit

data class AdminSession(val accessToken: String, val refreshToken: String, val userId: String, val email: String)
data class DashboardData(val productCount: Int = 0, val orderCount: Int = 0, val customerCount: Int = 0, val lowStockCount: Int = 0, val recentOrders: List<RecentOrder> = emptyList())
data class RecentOrder(val number: String, val status: String, val total: String)
data class DailySales(val label: String, val revenue: Double, val orderCount: Int)
data class SalesStatusCount(val status: String, val count: Int)
data class SalesReport(val todayRevenue: Double = 0.0, val todayOrders: Int = 0, val sevenDayRevenue: Double = 0.0, val sevenDayOrders: Int = 0, val averageOrderValue: Double = 0.0, val daily: List<DailySales> = emptyList(), val statuses: List<SalesStatusCount> = emptyList())
data class FinancialSecurityEvent(val id: String, val eventType: String, val orderId: String, val refundId: String?, val actorId: String, val errorCode: String?, val createdAt: String, val severity: String, val acknowledgedAt: String?, val reviewStatus: String?, val reviewNote: String?)
data class FinancialSecurityData(val events: List<FinancialSecurityEvent> = emptyList(), val notificationCount: Int = 0, val pendingRefundsOver24h: Int = 0, val failedRefunds7d: Int = 0, val auditEvents7d: Int = 0)
data class AdminStoreSettings(val insideDhakaFee: Double = 100.0, val outsideDhakaFee: Double = 130.0, val storePhone: String = "", val storeAddress: String = "")

data class AdminCategory(val id: String, val name: String, val slug: String = "", val description: String = "", val sortOrder: Int = 0, val active: Boolean = true, val imageUrl: String = "")
data class AdminProduct(val id: String, val name: String, val slug: String, val sku: String, val price: Double, val compareAtPrice: Double?, val stock: Int, val categoryId: String?, val shortDescription: String, val description: String, val active: Boolean, val featured: Boolean, val costPrice: Double? = null)

data class AdminOrder(
    val id: String,
    val number: String,
    val status: String,
    val paymentStatus: String,
    val paymentMethod: String,
    val total: String,
    val recipient: String,
    val phone: String,
    val placedAt: String
)

data class AdminBanner(val id: String, val title: String, val subtitle: String, val imageUrl: String, val linkUrl: String, val sortOrder: Int, val active: Boolean)

data class AdminCoupon(val id: String, val code: String, val description: String, val discountType: String, val discountValue: Double, val minimumOrderAmount: Double, val maximumDiscount: Double?, val usageLimit: Int?, val usedCount: Int, val startsAt: String, val expiresAt: String, val active: Boolean)

data class AdminCustomerOrderItem(val name: String, val sku: String, val unitPrice: Double, val quantity: Int, val lineTotal: Double)
data class AdminCustomerOrder(val id: String, val number: String, val status: String, val paymentStatus: String, val paymentMethod: String, val total: Double, val subtotal: Double, val discount: Double, val deliveryFee: Double, val placedAt: String, val recipient: String, val phone: String, val email: String, val street: String, val district: String, val upazila: String, val items: List<AdminCustomerOrderItem>)
data class AdminCustomerProfile(val customer: AdminCustomer, val email: String, val orders: List<AdminCustomerOrder>, val lifetimeValue: Double, val averageOrder: Double)
data class AdminCustomerNote(val id: String, val customerUserId: String?, val customerPhone: String?, val note: String, val createdAt: String, val updatedAt: String)
data class AdminCustomer(val id: String, val name: String, val phone: String, val kind: String, val joinedAt: String, val orderCount: Int, val totalSpent: Double, val lastOrderNumber: String, val tags: List<String>)

data class AdminRefund(
    val id: String, val orderId: String, val orderNumber: String, val customerName: String, val customerPhone: String,
    val amount: Double, val currency: String, val method: String, val reference: String, val reason: String,
    val status: String, val createdAt: String, val processedAt: String, val failureReason: String
)

class AdminRepository {
    private val baseUrl = BuildConfig.SUPABASE_URL.trimEnd('/')
    private val apiKey = BuildConfig.SUPABASE_PUBLISHABLE_KEY
    private val client = OkHttpClient.Builder().connectTimeout(20, TimeUnit.SECONDS).readTimeout(25, TimeUnit.SECONDS).build()
    private val jsonType = "application/json; charset=utf-8".toMediaType()

    private fun request(path: String, token: String? = null, body: String? = null): Request {
        val builder = Request.Builder().url("$baseUrl$path").header("apikey", apiKey).header("Accept", "application/json")
        if (token != null) builder.header("Authorization", "Bearer $token")
        if (body != null) builder.post(body.toRequestBody(jsonType)).header("Content-Type", "application/json") else builder.get()
        return builder.build()
    }

    private fun execute(request: Request): String {
        client.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            if (!response.isSuccessful) {
                val message = runCatching {
                    val error = JSONObject(text)
                    listOf("message", "msg", "error_description", "error", "details", "hint", "code")
                        .map { key -> error.optString(key).takeIf { it.isNotBlank() && it != "null" } }
                        .filterNotNull().distinct().joinToString(" • ")
                }.getOrNull()
                throw IOException(message?.takeIf { it.isNotBlank() }?.let { "Supabase ${response.code}: $it" } ?: "Supabase request failed (${response.code}): ${text.take(400)}")
            }
            return text
        }
    }

    suspend fun signIn(email: String, password: String): AdminSession = withContext(Dispatchers.IO) {
        check(apiKey.isNotBlank()) { "Supabase publishable key is not configured in the Android build." }
        val payload = JSONObject().put("email", email.trim()).put("password", password)
        val response = JSONObject(execute(request("/auth/v1/token?grant_type=password", body = payload.toString())))
        val accessToken = response.optString("access_token")
        val user = response.optJSONObject("user") ?: throw IOException("Login response did not include a user.")
        val userId = user.optString("id")
        if (accessToken.isBlank() || userId.isBlank()) throw IOException("Login response was incomplete.")
        val roleRows = JSONArray(execute(request("/rest/v1/user_roles?select=role&user_id=eq.$userId&limit=1", accessToken)))
        val role = if (roleRows.length() > 0) roleRows.getJSONObject(0).optString("role") else ""
        if (role != "admin") throw IOException("This account does not have RYZORA admin access.")
        return@withContext AdminSession(accessToken, response.optString("refresh_token"), userId, user.optString("email", email))
    }

    suspend fun refreshSession(refreshToken: String): AdminSession = withContext(Dispatchers.IO) {
        check(apiKey.isNotBlank()) { "Supabase publishable key is not configured in the Android build." }
        require(refreshToken.isNotBlank()) { "Saved fingerprint login is unavailable. Sign in with email and password." }
        val payload = JSONObject().put("refresh_token", refreshToken)
        val response = JSONObject(execute(request("/auth/v1/token?grant_type=refresh_token", body = payload.toString())))
        val accessToken = response.optString("access_token")
        val user = response.optJSONObject("user") ?: throw IOException("Session refresh did not include a user.")
        val userId = user.optString("id")
        val nextRefreshToken = response.optString("refresh_token")
        if (accessToken.isBlank() || userId.isBlank() || nextRefreshToken.isBlank()) throw IOException("Session refresh response was incomplete.")
        val roleRows = JSONArray(execute(request("/rest/v1/user_roles?select=role&user_id=eq.$userId&limit=1", accessToken)))
        val role = if (roleRows.length() > 0) roleRows.getJSONObject(0).optString("role") else ""
        if (role != "admin") throw IOException("This account no longer has RYZORA admin access.")
        AdminSession(accessToken, nextRefreshToken, userId, user.optString("email"))
    }

    suspend fun loadDashboard(session: AdminSession): DashboardData = withContext(Dispatchers.IO) {
        fun count(table: String, filter: String = "", column: String = "id"): Int {
            val req = Request.Builder().url("$baseUrl/rest/v1/$table?select=$column$filter")
                .header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}")
                .header("Prefer", "count=exact").header("Range", "0-0").build()
            return client.newCall(req).execute().use { response ->
                if (!response.isSuccessful) throw IOException("Could not load $table (${response.code}).")
                response.header("Content-Range").orEmpty().substringAfter('/').toIntOrNull() ?: 0
            }
        }
        val products = count("products")
        val orders = count("orders")
        val customers = count("user_roles", "&role=eq.customer", "user_id")
        val lowStock = count("products", "&is_active=eq.true&stock_quantity=lte.5")
        val rows = JSONArray(execute(request("/rest/v1/orders?select=order_number,status,total_amount&order=placed_at.desc&limit=6", session.accessToken)))
        val recent = (0 until rows.length()).map { index ->
            val row = rows.getJSONObject(index)
            RecentOrder(row.optString("order_number", "Order"), row.optString("status", "pending"), "৳" + "%,.0f".format(row.optDouble("total_amount", 0.0)))
        }
        DashboardData(products, orders, customers, lowStock, recent)
    }

    suspend fun loadStoreSettings(session: AdminSession): AdminStoreSettings = withContext(Dispatchers.IO) {
        val rows = JSONArray(execute(request("/rest/v1/store_settings?select=inside_dhaka_delivery_fee,outside_dhaka_delivery_fee,store_phone,store_address&id=eq.1&limit=1", session.accessToken)))
        if (rows.length() == 0) throw IOException("Store settings record was not found.")
        val row = rows.getJSONObject(0)
        AdminStoreSettings(row.optDouble("inside_dhaka_delivery_fee", 100.0), row.optDouble("outside_dhaka_delivery_fee", 130.0), row.optString("store_phone"), row.optString("store_address"))
    }

    suspend fun saveStoreSettings(session: AdminSession, settings: AdminStoreSettings) = withContext(Dispatchers.IO) {
        require(settings.insideDhakaFee.isFinite() && settings.insideDhakaFee >= 0 && settings.outsideDhakaFee.isFinite() && settings.outsideDhakaFee >= 0) { "Delivery fees must be zero or higher." }
        require(settings.storePhone.length <= 40 && settings.storeAddress.length <= 300) { "Invoice contact details exceed the allowed length." }
        val body = JSONObject().put("inside_dhaka_delivery_fee", settings.insideDhakaFee).put("outside_dhaka_delivery_fee", settings.outsideDhakaFee).put("store_phone", settings.storePhone.trim()).put("store_address", settings.storeAddress.trim()).put("updated_at", java.time.Instant.now().toString()).put("updated_by", session.userId).toString().toRequestBody(jsonType)
        val patch = Request.Builder().url("$baseUrl/rest/v1/store_settings?id=eq.1").header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}").header("Content-Type", "application/json").header("Prefer", "return=representation").patch(body).build()
        if (JSONArray(execute(patch)).length() == 0) throw IOException("Settings were not saved. Check administrator permissions and refresh.")
    }
    suspend fun loadFinancialSecurity(session: AdminSession): FinancialSecurityData = withContext(Dispatchers.IO) {
        val since = java.time.Instant.now().minusSeconds(7 * 86400L).toString()
        val events = JSONArray(execute(request("/rest/v1/financial_security_events?select=id,event_type,order_id,refund_id,actor_id,error_code,created_at&order=created_at.desc&limit=100", session.accessToken)))
        val audit = JSONArray(execute(request("/rest/v1/payment_refund_audit?select=id&created_at=gte." + URLEncoder.encode(since, "UTF-8") + "&order=created_at.desc&limit=500", session.accessToken)))
        val failed = JSONArray(execute(request("/rest/v1/refunds?select=id&status=eq.failed&created_at=gte." + URLEncoder.encode(since, "UTF-8") + "&limit=500", session.accessToken)))
        val pending = JSONArray(execute(request("/rest/v1/refunds?select=id,created_at&status=eq.pending&order=created_at.asc&limit=500", session.accessToken)))
        val agedPending = (0 until pending.length()).count { index ->
            runCatching { java.time.Instant.parse(pending.getJSONObject(index).optString("created_at")).isBefore(java.time.Instant.now().minusSeconds(86400L)) }.getOrDefault(false)
        }
        val eventIds = (0 until events.length()).map { events.getJSONObject(it).optString("id") }.filter { it.isNotBlank() }
        val acknowledgements = if (eventIds.isEmpty()) JSONArray() else JSONArray(execute(request("/rest/v1/financial_security_event_acknowledgements?select=event_id,acknowledged_at&event_id=in." + "(" + eventIds.joinToString(",") + ")", session.accessToken)))
        val reviews = if (eventIds.isEmpty()) JSONArray() else JSONArray(execute(request("/rest/v1/financial_security_event_reviews?select=event_id,status,review_note&event_id=in." + "(" + eventIds.joinToString(",") + ")", session.accessToken)))
        val ackById = (0 until acknowledgements.length()).associate { i -> acknowledgements.getJSONObject(i).optString("event_id") to acknowledgements.getJSONObject(i).optString("acknowledged_at") }
        val reviewById = (0 until reviews.length()).associate { i -> reviews.getJSONObject(i).let { it.optString("event_id") to (it.optString("status") to it.optString("review_note")) } }
        val mapped = (0 until events.length()).map { index ->
            val row = events.getJSONObject(index)
            val id = row.optString("id")
            val created = row.optString("created_at")
            val age = runCatching { java.time.Duration.between(java.time.Instant.parse(created), java.time.Instant.now()).toMinutes() }.getOrDefault(0L)
            val severity = if (!ackById.containsKey(id) && age >= 15) "CRITICAL" else if (row.optString("event_type") == "payment_verification_failed" || row.optString("event_type") == "refund_processing_failed") "HIGH" else "MEDIUM"
            val review = reviewById[id]
            FinancialSecurityEvent(id, row.optString("event_type"), row.optString("order_id"), row.optString("refund_id").takeIf { it.isNotBlank() }, row.optString("actor_id"), row.optString("error_code").takeIf { it.isNotBlank() }, created, severity, ackById[id], review?.first, review?.second)
        }
        val notifications = JSONArray(execute(request("/rest/v1/financial_security_unread_notifications?select=id&order=created_at.desc&limit=50", session.accessToken)))
        FinancialSecurityData(mapped, notifications.length(), agedPending, failed.length(), audit.length())
    }

    suspend fun acknowledgeSecurityEvent(session: AdminSession, eventId: String) = withContext(Dispatchers.IO) {
        val body = JSONObject().put("event_id", eventId).put("acknowledged_by", session.userId).put("acknowledged_at", java.time.Instant.now().toString()).toString().toRequestBody(jsonType)
        val req = Request.Builder().url("$baseUrl/rest/v1/financial_security_event_acknowledgements").header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}").header("Prefer", "resolution=ignore-duplicates,return=minimal").post(body).build()
        execute(req)
    }

    suspend fun reviewSecurityEvent(session: AdminSession, eventId: String, status: String, note: String) = withContext(Dispatchers.IO) {
        require(status == "reviewed" || status == "ignored") { "Invalid review outcome." }
        require(note.trim().length in 3..2000) { "Review note must be 3 to 2,000 characters." }
        val exists = JSONArray(execute(request("/rest/v1/financial_security_event_reviews?select=id&event_id=eq.$eventId&limit=1", session.accessToken))).length() > 0
        val now = java.time.Instant.now().toString()
        val payload = if (exists) JSONObject().put("status", status).put("review_note", note.trim()).put("last_updated_by", session.userId).put("reviewed_at", now).put("updated_at", now)
            else JSONObject().put("event_id", eventId).put("status", status).put("review_note", note.trim()).put("reviewed_by", session.userId).put("created_by", session.userId).put("last_updated_by", session.userId).put("reviewed_at", now).put("updated_at", now)
        val body = payload.toString().toRequestBody(jsonType)
        val req = Request.Builder().url("$baseUrl/rest/v1/financial_security_event_reviews" + if (exists) "?event_id=eq.$eventId" else "").header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}").header("Content-Type", "application/json").header("Prefer", "return=minimal").apply { if (exists) patch(body) else post(body) }.build()
        execute(req)
    }
    suspend fun loadSalesReport(session: AdminSession): SalesReport = withContext(Dispatchers.IO) {
        val zone = ZoneId.systemDefault()
        val today = LocalDate.now(zone)
        val firstDay = today.minusDays(6)
        val since = firstDay.atStartOfDay(zone).toOffsetDateTime().format(DateTimeFormatter.ISO_OFFSET_DATE_TIME)
        val encodedSince = URLEncoder.encode(since, "UTF-8")
        val rows = JSONArray(execute(request(
            "/rest/v1/orders?select=status,total_amount,placed_at&placed_at=gte." + encodedSince + "&order=placed_at.asc&limit=5000",
            session.accessToken
        )))
        data class Row(val status: String, val amount: Double, val day: LocalDate)
        val parsed = (0 until rows.length()).mapNotNull { index ->
            val row = rows.getJSONObject(index)
            val day = runCatching { OffsetDateTime.parse(row.optString("placed_at")).atZoneSameInstant(zone).toLocalDate() }.getOrNull()
                ?: return@mapNotNull null
            Row(row.optString("status", "pending").lowercase(Locale.ROOT), row.optDouble("total_amount", 0.0), day)
        }
        val valid = parsed.filter { it.status != "cancelled" }
        val todayRows = valid.filter { it.day == today }
        val daily = (0L..6L).map { offset ->
            val date = firstDay.plusDays(offset)
            val dayRows = valid.filter { it.day == date }
            DailySales(date.format(DateTimeFormatter.ofPattern("EEE d", Locale("en", "BD"))), dayRows.sumOf { it.amount }, dayRows.size)
        }
        val statusOrder = listOf("pending", "confirmed", "processing", "shipped", "delivered", "cancelled")
        val statuses = statusOrder.map { value -> SalesStatusCount(value, parsed.count { it.status == value }) }
        val total = valid.sumOf { it.amount }
        SalesReport(todayRows.sumOf { it.amount }, todayRows.size, total, valid.size, if (valid.isEmpty()) 0.0 else total / valid.size, daily, statuses)
    }

    private fun uploadAdminImage(session: AdminSession, imageUri: Uri, resolver: ContentResolver, folder: String): String {
        val bytes = resolver.openInputStream(imageUri)?.use { it.readBytes() }
            ?: throw IOException("Could not read the selected image. Choose it again and retry.")
        require(bytes.isNotEmpty() && bytes.size <= 5 * 1024 * 1024) { "Image must be between 1 byte and 5 MB." }

        val reportedMime = resolver.getType(imageUri)?.lowercase(Locale.ROOT)?.substringBefore(';')
        val mimeType = when (reportedMime) {
            "image/jpeg", "image/jpg", "image/pjpeg" -> "image/jpeg"
            "image/png" -> "image/png"
            "image/webp" -> "image/webp"
            "image/avif" -> "image/avif"
            else -> when {
                bytes.size >= 3 && bytes[0] == 0xFF.toByte() && bytes[1] == 0xD8.toByte() && bytes[2] == 0xFF.toByte() -> "image/jpeg"
                bytes.size >= 8 && bytes.copyOfRange(0, 8).contentEquals(byteArrayOf(0x89.toByte(), 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)) -> "image/png"
                bytes.size >= 12 && String(bytes, 0, 4, Charsets.US_ASCII) == "RIFF" && String(bytes, 8, 4, Charsets.US_ASCII) == "WEBP" -> "image/webp"
                bytes.size >= 12 && String(bytes, 4, 4, Charsets.US_ASCII) == "ftyp" && (String(bytes, 8, 4, Charsets.US_ASCII) == "avif" || String(bytes, 8, 4, Charsets.US_ASCII) == "avis") -> "image/avif"
                else -> throw IOException("Unsupported image format. Choose a JPEG, PNG, WebP or AVIF image.")
            }
        }
        val extension = when (mimeType) {
            "image/jpeg" -> "jpg"
            "image/png" -> "png"
            "image/webp" -> "webp"
            "image/avif" -> "avif"
            else -> throw IOException("Unsupported image format.")
        }
        val objectPath = "$folder/${java.util.UUID.randomUUID()}.$extension"
        // RYZORA's dedicated bucket has admin-only upload/update/delete policies.
        val bucket = "ryzora-products"
        val upload = Request.Builder().url("$baseUrl/storage/v1/object/$bucket/$objectPath")
            .header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}")
            .header("Content-Type", mimeType).header("Cache-Control", "max-age=31536000")
            .header("x-upsert", "false")
            .post(bytes.toRequestBody(mimeType.toMediaType())).build()
        execute(upload)
        return "$baseUrl/storage/v1/object/public/$bucket/$objectPath"
    }

    suspend fun loadCategories(session: AdminSession): List<AdminCategory> = withContext(Dispatchers.IO) {
        val rows = JSONArray(execute(request("/rest/v1/categories?select=id,name,slug,description,image_url,sort_order,is_active&order=sort_order.asc", session.accessToken)))
        (0 until rows.length()).map { i -> rows.getJSONObject(i).let { AdminCategory(it.optString("id"), it.optString("name"), it.optString("slug"), it.optString("description"), it.optInt("sort_order"), it.optBoolean("is_active", true), it.optString("image_url")) } }
    }

    suspend fun saveCategory(session: AdminSession, category: AdminCategory, imageUri: Uri? = null, contentResolver: ContentResolver? = null) = withContext(Dispatchers.IO) {
        require(category.name.isNotBlank() && category.name.length <= 80) { "Enter a category name (up to 80 characters)." }
        require(category.slug.matches(Regex("[a-z0-9]+(?:-[a-z0-9]+)*"))) { "Enter a valid URL slug." }
        require(category.sortOrder >= 0) { "Display order cannot be negative." }
        val payload = JSONObject().put("name", category.name.trim()).put("slug", category.slug)
            .put("description", if (category.description.isBlank()) JSONObject.NULL else category.description)
            .put("sort_order", category.sortOrder).put("is_active", category.active)
        if (imageUri != null) {
            val resolver = contentResolver ?: throw IOException("Image access is unavailable.")
            val uploaded = uploadAdminImage(session, imageUri, resolver, "categories")
            payload.put("image_url", uploaded)
        }
        val url = if (category.id.isBlank()) "$baseUrl/rest/v1/categories" else "$baseUrl/rest/v1/categories?id=eq.${category.id}"
        val builder = Request.Builder().url(url).header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}")
            .header("Content-Type", "application/json").header("Prefer", "return=representation")
        val req = if (category.id.isBlank()) builder.post(payload.toString().toRequestBody(jsonType)).build()
                  else builder.patch(payload.toString().toRequestBody(jsonType)).build()
        if (JSONArray(execute(req)).length() == 0) throw IOException("Category was not saved. Check admin permissions.")
    }

    suspend fun deleteCategory(session: AdminSession, categoryId: String) = withContext(Dispatchers.IO) {
        val req = Request.Builder().url("$baseUrl/rest/v1/categories?id=eq.$categoryId")
            .header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}")
            .header("Prefer", "return=representation").delete().build()
        if (JSONArray(execute(req)).length() == 0) throw IOException("Category was not deleted. It may still be assigned to products.")
    }

    suspend fun loadCoupons(session: AdminSession): List<AdminCoupon> = withContext(Dispatchers.IO) {
        val rows = JSONArray(execute(request("/rest/v1/coupons?select=id,code,description,discount_type,discount_value,minimum_order_amount,maximum_discount,usage_limit,used_count,starts_at,expires_at,is_active&order=created_at.desc", session.accessToken)))
        (0 until rows.length()).map { i -> rows.getJSONObject(i).let { row ->
            AdminCoupon(row.optString("id"), row.optString("code"), row.optString("description"), row.optString("discount_type"),
                row.optDouble("discount_value"), row.optDouble("minimum_order_amount"),
                if (row.isNull("maximum_discount")) null else row.optDouble("maximum_discount"),
                if (row.isNull("usage_limit")) null else row.optInt("usage_limit"), row.optInt("used_count"),
                row.optString("starts_at"), row.optString("expires_at"), row.optBoolean("is_active", true))
        } }
    }

    suspend fun createCoupon(session: AdminSession, coupon: AdminCoupon) = withContext(Dispatchers.IO) {
        val code = coupon.code.trim().uppercase()
        require(code.matches(Regex("[A-Z0-9_-]{3,40}"))) { "Coupon code must be 3-40 characters: letters, numbers, _ or -." }
        require(coupon.discountType == "fixed" || coupon.discountType == "percentage") { "Choose a valid discount type." }
        require(coupon.discountValue > 0 && (coupon.discountType != "percentage" || coupon.discountValue <= 100)) { "Discount value is invalid." }
        require(coupon.minimumOrderAmount >= 0 && (coupon.maximumDiscount == null || coupon.maximumDiscount >= 0)) { "Order limits cannot be negative." }
        require(coupon.usageLimit == null || coupon.usageLimit > 0) { "Usage limit must be at least 1." }
        val starts = coupon.startsAt.trim().ifBlank { null }
        val expires = coupon.expiresAt.trim().ifBlank { null }
        require(starts == null || runCatching { java.time.Instant.parse(starts) }.isSuccess) { "Start date must be ISO-8601 UTC format." }
        require(expires == null || runCatching { java.time.Instant.parse(expires) }.isSuccess) { "Expiry date must be ISO-8601 UTC format." }
        if (starts != null && expires != null) require(java.time.Instant.parse(expires).isAfter(java.time.Instant.parse(starts))) { "Expiry must be after start date." }
        val payload = JSONObject().put("code", code)
            .put("description", if (coupon.description.isBlank()) JSONObject.NULL else coupon.description.trim())
            .put("discount_type", coupon.discountType).put("discount_value", coupon.discountValue)
            .put("minimum_order_amount", coupon.minimumOrderAmount)
            .put("maximum_discount", coupon.maximumDiscount ?: JSONObject.NULL)
            .put("usage_limit", coupon.usageLimit ?: JSONObject.NULL)
            .put("starts_at", starts ?: JSONObject.NULL).put("expires_at", expires ?: JSONObject.NULL)
            .put("is_active", coupon.active)
        val req = Request.Builder().url("$baseUrl/rest/v1/coupons").header("apikey", apiKey)
            .header("Authorization", "Bearer ${session.accessToken}").header("Content-Type", "application/json")
            .header("Prefer", "return=representation").post(payload.toString().toRequestBody(jsonType)).build()
        if (JSONArray(execute(req)).length() == 0) throw IOException("Coupon was not created. Check admin permissions.")
    }

    suspend fun setCouponActive(session: AdminSession, id: String, active: Boolean) = withContext(Dispatchers.IO) {
        val payload = JSONObject().put("is_active", active)
        val req = Request.Builder().url("$baseUrl/rest/v1/coupons?id=eq.$id").header("apikey", apiKey)
            .header("Authorization", "Bearer ${session.accessToken}").header("Content-Type", "application/json")
            .header("Prefer", "return=representation").patch(payload.toString().toRequestBody(jsonType)).build()
        if (JSONArray(execute(req)).length() == 0) throw IOException("Coupon status was not updated.")
    }

    suspend fun deleteCoupon(session: AdminSession, id: String) = withContext(Dispatchers.IO) {
        val req = Request.Builder().url("$baseUrl/rest/v1/coupons?id=eq.$id").header("apikey", apiKey)
            .header("Authorization", "Bearer ${session.accessToken}").header("Prefer", "return=representation").delete().build()
        if (JSONArray(execute(req)).length() == 0) throw IOException("Coupon was not deleted.")
    }

    suspend fun loadBanners(session: AdminSession): List<AdminBanner> = withContext(Dispatchers.IO) {
        val rows = JSONArray(execute(request("/rest/v1/home_banners?select=id,title,subtitle,image_url,link_url,sort_order,is_active&order=sort_order.asc&limit=5", session.accessToken)))
        (0 until rows.length()).map { i -> rows.getJSONObject(i).let { AdminBanner(it.optString("id"), it.optString("title"), it.optString("subtitle"), it.optString("image_url"), it.optString("link_url"), it.optInt("sort_order"), it.optBoolean("is_active", true)) } }
    }

    suspend fun saveBanner(session: AdminSession, banner: AdminBanner, imageUri: Uri? = null, resolver: ContentResolver? = null) = withContext(Dispatchers.IO) {
        require(banner.title.isNotBlank() && banner.title.length <= 100) { "Enter a banner title (up to 100 characters)." }
        require(banner.subtitle.length <= 160) { "Subtitle must be 160 characters or less." }
        require(banner.sortOrder in 0..4) { "Position must be between 1 and 5." }
        require(imageUri != null || banner.imageUrl.startsWith("https://")) { "Choose an image or enter a valid HTTPS image URL." }
        val finalImageUrl = if (imageUri != null) uploadAdminImage(session, imageUri, resolver ?: throw IOException("Image access is unavailable."), "banners") else banner.imageUrl.trim()
        require(banner.linkUrl.isBlank() || banner.linkUrl.startsWith("/") || banner.linkUrl.startsWith("https://")) { "Link must be a site path or HTTPS URL." }
        val payload = JSONObject().put("title", banner.title.trim())
            .put("subtitle", if (banner.subtitle.isBlank()) JSONObject.NULL else banner.subtitle.trim())
            .put("image_url", finalImageUrl)
            .put("link_url", if (banner.linkUrl.isBlank()) JSONObject.NULL else banner.linkUrl.trim())
            .put("sort_order", banner.sortOrder).put("is_active", banner.active)
            .put("updated_at", java.time.Instant.now().toString())
        val url = if (banner.id.isBlank()) "$baseUrl/rest/v1/home_banners" else "$baseUrl/rest/v1/home_banners?id=eq.${banner.id}"
        val builder = Request.Builder().url(url).header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}")
            .header("Content-Type", "application/json").header("Prefer", "return=representation")
        val req = if (banner.id.isBlank()) builder.post(payload.toString().toRequestBody(jsonType)).build()
                  else builder.patch(payload.toString().toRequestBody(jsonType)).build()
        if (JSONArray(execute(req)).length() == 0) throw IOException("Banner was not saved. Check admin permissions.")
    }

    suspend fun deleteBanner(session: AdminSession, bannerId: String) = withContext(Dispatchers.IO) {
        val req = Request.Builder().url("$baseUrl/rest/v1/home_banners?id=eq.$bannerId")
            .header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}")
            .header("Prefer", "return=representation").delete().build()
        if (JSONArray(execute(req)).length() == 0) throw IOException("Banner was not deleted.")
    }

    suspend fun loadProducts(session: AdminSession): List<AdminProduct> = withContext(Dispatchers.IO) {
        val rows = JSONArray(execute(request("/rest/v1/products?select=id,name,slug,sku,price,compare_at_price,stock_quantity,category_id,short_description,description,is_active,is_featured&order=created_at.desc&limit=500", session.accessToken)))
        val costs = JSONArray(execute(request("/rest/v1/product_costs?select=product_id,cost_price&limit=1000", session.accessToken)))
        val costByProduct = (0 until costs.length()).associate { i ->
            val row = costs.getJSONObject(i)
            row.optString("product_id") to row.optDouble("cost_price")
        }
        (0 until rows.length()).map { i ->
            val row = rows.getJSONObject(i)
            val id = row.optString("id")
            AdminProduct(id, row.optString("name"), row.optString("slug"), row.optString("sku"),
                row.optDouble("price"), if (row.isNull("compare_at_price")) null else row.optDouble("compare_at_price"),
                row.optInt("stock_quantity"), if (row.isNull("category_id")) null else row.optString("category_id"),
                row.optString("short_description"), row.optString("description"), row.optBoolean("is_active", true), row.optBoolean("is_featured"),
                costByProduct[id])
        }
    }

    suspend fun saveProduct(session: AdminSession, product: AdminProduct, imageUri: Uri? = null, contentResolver: ContentResolver? = null) = withContext(Dispatchers.IO) {
        require(product.name.isNotBlank() && product.slug.matches(Regex("[a-z0-9]+(?:-[a-z0-9]+)*"))) { "Enter a product name and valid URL slug." }
        require(product.price.isFinite() && product.price >= 0 && product.stock >= 0) { "Price and stock cannot be negative." }
        require(product.costPrice == null || (product.costPrice.isFinite() && product.costPrice >= 0)) { "Product cost must be zero or higher." }
        require(product.compareAtPrice == null || product.compareAtPrice > product.price) { "Compare-at price must be greater than sale price." }
        val payload = JSONObject()
            .put("name", product.name.trim()).put("slug", product.slug)
            .put("sku", if (product.sku.isBlank()) JSONObject.NULL else product.sku)
            .put("price", product.price).put("compare_at_price", product.compareAtPrice ?: JSONObject.NULL)
            .put("stock_quantity", product.stock)
            .put("category_id", product.categoryId ?: JSONObject.NULL)
            .put("short_description", if (product.shortDescription.isBlank()) JSONObject.NULL else product.shortDescription)
            .put("description", if (product.description.isBlank()) JSONObject.NULL else product.description)
            .put("is_active", product.active).put("is_featured", product.featured)

        val existingCost = if (product.id.isBlank()) null else {
            val rows = JSONArray(execute(request("/rest/v1/product_costs?select=cost_price,updated_at&product_id=eq.${product.id}&limit=1", session.accessToken)))
            if (rows.length() == 0) null else rows.getJSONObject(0)
        }
        val productUrl = if (product.id.isBlank()) "$baseUrl/rest/v1/products" else "$baseUrl/rest/v1/products?id=eq.${product.id}"
        val builder = Request.Builder().url(productUrl).header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}")
            .header("Content-Type", "application/json").header("Prefer", "return=representation")
        val req = if (product.id.isBlank()) builder.post(payload.toString().toRequestBody(jsonType)).build()
                  else builder.patch(payload.toString().toRequestBody(jsonType)).build()

        val saved = JSONArray(execute(req))
        if (saved.length() == 0) throw IOException("Product was not saved. Check admin permissions and refresh.")
        val productId = saved.getJSONObject(0).optString("id").ifBlank { product.id }

        try {
            if (product.costPrice == null) {
                val delete = Request.Builder().url("$baseUrl/rest/v1/product_costs?product_id=eq.$productId")
                    .header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}")
                    .header("Prefer", "return=minimal").delete().build()
                execute(delete)
            } else {
                val costPayload = JSONObject().put("product_id", productId).put("cost_price", product.costPrice)
                    .put("updated_at", java.time.Instant.now().toString()).toString().toRequestBody(jsonType)
                val costRequest = Request.Builder().url("$baseUrl/rest/v1/product_costs?on_conflict=product_id")
                    .header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}")
                    .header("Content-Type", "application/json").header("Prefer", "resolution=merge-duplicates,return=minimal")
                    .post(costPayload).build()
                execute(costRequest)
            }
        } catch (costError: Exception) {
            if (product.id.isBlank()) {
                val rollback = Request.Builder().url("$baseUrl/rest/v1/products?id=eq.$productId")
                    .header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}")
                    .header("Prefer", "return=minimal").delete().build()
                runCatching { execute(rollback) }
                throw IOException("Product creation was cancelled because its private cost could not be saved. ${costError.message}")
            }
            throw IOException("Product details were saved, but private cost could not be updated. Review this product before retrying. ${costError.message}")
        }

        if (imageUri != null) {
            val resolver = contentResolver ?: throw IOException("Image access is unavailable.")
            val publicUrl = uploadAdminImage(session, imageUri, resolver, productId)
            val clearPrimary = Request.Builder().url("$baseUrl/rest/v1/product_images?product_id=eq.$productId&is_primary=eq.true")
                .header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}")
                .header("Content-Type", "application/json").header("Prefer", "return=minimal")
                .patch(JSONObject().put("is_primary", false).toString().toRequestBody(jsonType)).build()
            execute(clearPrimary)
            val imagePayload = JSONObject().put("product_id", productId).put("image_url", publicUrl)
                .put("alt_text", product.name.trim()).put("is_primary", true).put("sort_order", 0)
            val saveImage = Request.Builder().url("$baseUrl/rest/v1/product_images")
                .header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}")
                .header("Content-Type", "application/json").header("Prefer", "return=representation")
                .post(imagePayload.toString().toRequestBody(jsonType)).build()
            if (JSONArray(execute(saveImage)).length() == 0) throw IOException("Image was uploaded, but the product image record was not saved.")
        }
    }

    suspend fun setProductVisibility(session: AdminSession, productId: String, active: Boolean) = withContext(Dispatchers.IO) {
        val payload = JSONObject().put("is_active", active).toString().toRequestBody(jsonType)
        val req = Request.Builder().url("$baseUrl/rest/v1/products?id=eq.$productId")
            .header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}")
            .header("Content-Type", "application/json").header("Prefer", "return=representation").patch(payload).build()
        if (JSONArray(execute(req)).length() == 0) throw IOException("Product visibility was not updated.")
    }


    suspend fun loadCustomers(session: AdminSession): List<AdminCustomer> = withContext(Dispatchers.IO) {
        val profiles = JSONArray(execute(request("/rest/v1/profiles?select=id,full_name,phone,created_at&order=created_at.desc&limit=1000", session.accessToken)))
        val orders = JSONArray(execute(request("/rest/v1/orders?select=id,user_id,order_number,status,total_amount,placed_at,shipping_address&order=placed_at.desc&limit=5000", session.accessToken)))
        val tagRows = JSONArray(execute(request("/rest/v1/customer_tags?select=customer_user_id,customer_phone,tag&limit=10000", session.accessToken)))
        data class Row(val id: String, var name: String, var phone: String, val kind: String, var joined: String, var count: Int = 0, var spent: Double = 0.0, var last: String = "", val tags: MutableSet<String> = linkedSetOf())
        val map = linkedMapOf<String, Row>()
        for (i in 0 until profiles.length()) {
            val p = profiles.getJSONObject(i); val id = p.optString("id")
            map["user:" + id] = Row(id, p.optString("full_name").ifBlank { "Unnamed customer" }, p.optString("phone"), "Registered", p.optString("created_at"))
        }
        for (i in 0 until orders.length()) {
            val o = orders.getJSONObject(i); val address = o.optJSONObject("shipping_address") ?: JSONObject()
            val phone = address.optString("phone").trim()
            val uid = o.optString("user_id").takeIf { it.isNotBlank() && it != "null" }
            val key = if (uid != null) "user:" + uid else "guest:" + phone.ifBlank { o.optString("id") }
            val c = map.getOrPut(key) { Row(key, address.optString("recipient_name").ifBlank { "Guest customer" }, phone, "Guest", o.optString("placed_at")) }
            if (c.phone.isBlank()) c.phone = phone
            if (c.name == "Unnamed customer" && address.optString("recipient_name").isNotBlank()) c.name = address.optString("recipient_name")
            if (o.optString("status") != "cancelled") { c.count++; c.spent += o.optDouble("total_amount") }
            if (c.last.isBlank()) c.last = o.optString("order_number")
            val placed = o.optString("placed_at")
            if (c.kind == "Guest" && (c.joined.isBlank() || placed < c.joined)) c.joined = placed
        }
        for (i in 0 until tagRows.length()) {
            val t = tagRows.getJSONObject(i); val uid = t.optString("customer_user_id"); val phone = t.optString("customer_phone")
            val key = if (uid.isNotBlank() && uid != "null") "user:" + uid else "guest:" + phone
            map[key]?.tags?.add(t.optString("tag"))
        }
        map.values.map { c -> AdminCustomer(c.id, c.name, c.phone, c.kind, c.joined, c.count, c.spent, c.last, c.tags.toList()) }.sortedByDescending { it.totalSpent }
    }


    suspend fun setCustomerTag(session: AdminSession, customer: AdminCustomer, tag: String, enabled: Boolean) = withContext(Dispatchers.IO) {
        require(tag in setOf("VIP", "PRIORITY", "FOLLOW_UP", "WHOLESALE")) { "Choose a valid customer tag." }
        val registered = customer.kind == "Registered"
        val identity = if (registered) customer.id else customer.phone
        require(identity.isNotBlank()) { "This guest customer has no phone number for tagging." }
        val filterColumn = if (registered) "customer_user_id" else "customer_phone"
        val filterValue = java.net.URLEncoder.encode(identity, "UTF-8")
        val base = "$baseUrl/rest/v1/customer_tags?$filterColumn=eq.$filterValue&tag=eq.$tag"
        if (enabled) {
            val check = JSONArray(execute(request(base + "&select=tag&limit=1", session.accessToken)))
            if (check.length() == 0) {
                val payload = JSONObject().put("customer_user_id", if (registered) customer.id else JSONObject.NULL)
                    .put("customer_phone", if (registered) JSONObject.NULL else customer.phone)
                    .put("tag", tag).put("created_by", session.userId)
                val req = Request.Builder().url("$baseUrl/rest/v1/customer_tags")
                    .header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}")
                    .header("Content-Type", "application/json").header("Prefer", "return=representation")
                    .post(payload.toString().toRequestBody(jsonType)).build()
                if (JSONArray(execute(req)).length() == 0) throw IOException("Customer tag was not saved.")
            }
        } else {
            val req = Request.Builder().url(base).header("apikey", apiKey)
                .header("Authorization", "Bearer ${session.accessToken}")
                .header("Prefer", "return=representation").delete().build()
            execute(req)
        }
    }



    suspend fun loadCustomerProfile(session: AdminSession, customer: AdminCustomer): AdminCustomerProfile = withContext(Dispatchers.IO) {
        val registered = customer.kind == "Registered"
        val identity = if (registered) "user_id=eq." + java.net.URLEncoder.encode(customer.id, "UTF-8")
            else "user_id=is.null&shipping_address->>phone=eq." + java.net.URLEncoder.encode(customer.phone, "UTF-8")
        val rows = JSONArray(execute(request("/rest/v1/orders?select=id,order_number,status,payment_status,payment_method,total_amount,subtotal,discount_amount,delivery_fee,placed_at,shipping_address,order_items(id,product_name,sku,unit_price,quantity,line_total)&$identity&order=placed_at.desc&limit=100", session.accessToken)))
        var email = ""
        val orders = (0 until rows.length()).map { i ->
            val row = rows.getJSONObject(i)
            val address = row.optJSONObject("shipping_address") ?: JSONObject()
            if (email.isBlank()) email = address.optString("email")
            val itemsJson = row.optJSONArray("order_items") ?: JSONArray()
            val items = (0 until itemsJson.length()).map { j -> itemsJson.getJSONObject(j).let { itx ->
                AdminCustomerOrderItem(itx.optString("product_name", "Product"), itx.optString("sku"), itx.optDouble("unit_price"), itx.optInt("quantity"), itx.optDouble("line_total"))
            } }
            AdminCustomerOrder(row.optString("id"), row.optString("order_number"), row.optString("status"), row.optString("payment_status"), row.optString("payment_method"),
                row.optDouble("total_amount"), row.optDouble("subtotal"), row.optDouble("discount_amount"), row.optDouble("delivery_fee"), row.optString("placed_at"),
                address.optString("recipient_name"), address.optString("phone"), address.optString("email"), address.optString("street_address"), address.optString("district"), address.optString("upazila"), items)
        }
        val valid = orders.filter { it.status != "cancelled" }
        val total = valid.sumOf { it.total }
        AdminCustomerProfile(customer, email, orders, total, if (valid.isEmpty()) 0.0 else total / valid.size)
    }

    suspend fun loadCustomerNotes(session: AdminSession, customer: AdminCustomer): List<AdminCustomerNote> = withContext(Dispatchers.IO) {
        val identity = if (customer.kind == "Registered") "customer_user_id=eq.${java.net.URLEncoder.encode(customer.id, "UTF-8")}" else "customer_phone=eq.${java.net.URLEncoder.encode(customer.phone, "UTF-8")}"
        if (customer.kind == "Guest" && customer.phone.isBlank()) return@withContext emptyList()
        val rows = JSONArray(execute(request("/rest/v1/customer_notes?select=id,customer_user_id,customer_phone,note,created_at,updated_at&$identity&order=created_at.desc&limit=100", session.accessToken)))
        (0 until rows.length()).map { i -> rows.getJSONObject(i).let { row -> AdminCustomerNote(row.optString("id"), row.optString("customer_user_id").takeIf { it != "null" && it.isNotBlank() }, row.optString("customer_phone").takeIf { it != "null" && it.isNotBlank() }, row.optString("note"), row.optString("created_at"), row.optString("updated_at")) } }
    }

    suspend fun addCustomerNote(session: AdminSession, customer: AdminCustomer, note: String) = withContext(Dispatchers.IO) {
        val clean = note.trim()
        require(clean.isNotEmpty() && clean.length <= 2000) { "Note must be between 1 and 2,000 characters." }
        require(customer.kind == "Registered" || customer.phone.length in 6..40) { "A valid phone number is required for a guest customer." }
        val payload = JSONObject().put("customer_user_id", if (customer.kind == "Registered") customer.id else JSONObject.NULL)
            .put("customer_phone", if (customer.kind == "Guest") customer.phone else JSONObject.NULL)
            .put("note", clean).put("created_by", session.userId)
        execute(request("/rest/v1/customer_notes", session.accessToken, payload.toString()).newBuilder().header("Prefer", "return=minimal").build())
    }

    suspend fun deleteCustomerNote(session: AdminSession, noteId: String) = withContext(Dispatchers.IO) {
        val req = Request.Builder().url("$baseUrl/rest/v1/customer_notes?id=eq.${java.net.URLEncoder.encode(noteId, "UTF-8")}")
            .header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}")
            .header("Prefer", "return=minimal").delete().build()
        execute(req)
    }

    suspend fun processRefund(session: AdminSession, refundId: String, providerReference: String) = withContext(Dispatchers.IO) {
        val reference = providerReference.trim()
        require(reference.length in 4..128) { "Refund transaction reference must be 4 to 128 characters." }
        val body = JSONObject().put("p_refund_id", refundId).put("p_provider_reference", reference).toString()
        execute(request("/rest/v1/rpc/process_admin_refund", session.accessToken, body))
    }

    suspend fun setRefundOutcome(session: AdminSession, refundId: String, outcome: String, reason: String = "") = withContext(Dispatchers.IO) {
        require(outcome == "failed" || outcome == "cancelled") { "Unsupported refund outcome." }
        val cleanReason = reason.trim()
        if (outcome == "failed") require(cleanReason.length in 3..1000) { "Failure reason must be 3 to 1,000 characters." }
        val body = JSONObject().put("p_refund_id", refundId).put("p_outcome", outcome)
            .put("p_reason", if (outcome == "failed") cleanReason else JSONObject.NULL).toString()
        execute(request("/rest/v1/rpc/set_admin_refund_outcome", session.accessToken, body))
    }

    suspend fun loadRefunds(session: AdminSession): List<AdminRefund> = withContext(Dispatchers.IO) {
        val rows = JSONArray(execute(request(
            "/rest/v1/refunds?select=id,order_id,amount,currency,refund_method,provider_reference,reason,status,created_at,processed_at,failure_reason&order=created_at.desc&limit=500",
            session.accessToken
        )))
        val raw = (0 until rows.length()).map { i -> rows.getJSONObject(i) }
        val orderIds = raw.map { it.optString("order_id") }.filter { it.isNotBlank() }.distinct()
        val orderMap = mutableMapOf<String, JSONObject>()
        if (orderIds.isNotEmpty()) {
            val encoded = orderIds.joinToString(",")
            val orders = JSONArray(execute(request(
                "/rest/v1/orders?select=id,order_number,shipping_address&id=in.($encoded)",
                session.accessToken
            )))
            for (i in 0 until orders.length()) {
                val order = orders.getJSONObject(i)
                orderMap[order.optString("id")] = order
            }
        }
        raw.map { row ->
            val order = orderMap[row.optString("order_id")] ?: JSONObject()
            val address = order.optJSONObject("shipping_address") ?: JSONObject()
            AdminRefund(
                row.optString("id"), row.optString("order_id"), order.optString("order_number", "Order"),
                address.optString("recipient_name", "Customer"), address.optString("phone"),
                row.optDouble("amount"), row.optString("currency", "BDT"), row.optString("refund_method"),
                row.optString("provider_reference"), row.optString("reason"), row.optString("status"),
                row.optString("created_at"), row.optString("processed_at"), row.optString("failure_reason")
            )
        }
    }

    suspend fun loadOrders(session: AdminSession): List<AdminOrder> = withContext(Dispatchers.IO) {
        val rows = JSONArray(execute(request(
            "/rest/v1/orders?select=id,order_number,status,payment_status,payment_method,total_amount,placed_at,shipping_address&order=placed_at.desc&limit=100",
            session.accessToken
        )))
        (0 until rows.length()).map { index ->
            val row = rows.getJSONObject(index)
            val address = row.optJSONObject("shipping_address") ?: JSONObject()
            AdminOrder(
                id = row.optString("id"),
                number = row.optString("order_number", "Order"),
                status = row.optString("status", "pending"),
                paymentStatus = row.optString("payment_status", "pending"),
                paymentMethod = row.optString("payment_method", "-"),
                total = "৳" + "%,.0f".format(row.optDouble("total_amount", 0.0)),
                recipient = address.optString("recipient_name", "Customer").ifBlank { "Customer" },
                phone = address.optString("phone"),
                placedAt = row.optString("placed_at")
            )
        }
    }

    suspend fun updateOrderStatus(session: AdminSession, orderId: String, nextStatus: String) = withContext(Dispatchers.IO) {
        val allowed = setOf("pending", "confirmed", "processing", "shipped", "delivered", "cancelled")
        require(nextStatus in allowed) { "Invalid order status." }
        val currentRows = JSONArray(execute(request(
            "/rest/v1/orders?select=status&id=eq.$orderId&limit=1", session.accessToken
        )))
        if (currentRows.length() == 0) throw IOException("Order was not found.")
        val current = currentRows.getJSONObject(0).optString("status")
        val transitions = mapOf(
            "pending" to setOf("confirmed", "cancelled"),
            "confirmed" to setOf("processing", "cancelled"),
            "processing" to setOf("shipped", "cancelled"),
            "shipped" to setOf("delivered"),
            "delivered" to emptySet(),
            "cancelled" to emptySet()
        )
        if (current != nextStatus && nextStatus !in (transitions[current] ?: emptySet())) {
            throw IOException("Order cannot move from $current to $nextStatus.")
        }
        val body = JSONObject().put("status", nextStatus).toString().toRequestBody(jsonType)
        val patch = Request.Builder()
            .url("$baseUrl/rest/v1/orders?id=eq.$orderId&status=eq.$current")
            .header("apikey", apiKey)
            .header("Authorization", "Bearer ${session.accessToken}")
            .header("Content-Type", "application/json")
            .header("Prefer", "return=representation")
            .patch(body)
            .build()
        val updated = JSONArray(execute(patch))
        if (updated.length() == 0) throw IOException("Order changed before update. Refresh and try again.")
    }
}


/**
 * Refresh-token storage protected by an Android Keystore AES key requiring strong biometrics.
 * The refresh token is never stored as plaintext and is not written to logs.
 */
object FingerprintCredentialStore {
    private const val PREFS = "ryzora_fingerprint_credential"
    private const val KEY_ALIAS = "ryzora_admin_fingerprint_v1"
    private const val TRANSFORMATION = "AES/GCM/NoPadding"

    fun hasSavedCredential(context: Context): Boolean =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).contains("ciphertext")

    private fun keyStore(): KeyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

    private fun getOrCreateKey(): SecretKey {
        val store = keyStore()
        (store.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        val builder = KeyGenParameterSpec.Builder(
            KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setUserAuthenticationRequired(true)
            .setInvalidatedByBiometricEnrollment(true)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            builder.setUserAuthenticationParameters(30, KeyProperties.AUTH_BIOMETRIC_STRONG)
        } else {
            @Suppress("DEPRECATION")
            builder.setUserAuthenticationValidityDurationSeconds(30)
        }
        generator.init(builder.build())
        return generator.generateKey()
    }

    fun newEncryptCipher(context: Context): Cipher =
        Cipher.getInstance(TRANSFORMATION).apply { init(Cipher.ENCRYPT_MODE, getOrCreateKey()) }

    fun newDecryptCipher(context: Context): Cipher {
        val iv = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("iv", null)
            ?: throw IllegalStateException("No saved fingerprint login. Sign in with email and password.")
        val key = keyStore().getKey(KEY_ALIAS, null) as? SecretKey
            ?: throw IllegalStateException("Fingerprint login must be set up again.")
        return Cipher.getInstance(TRANSFORMATION).apply {
            init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, Base64.decode(iv, Base64.NO_WRAP)))
        }
    }

    fun save(context: Context, cipher: Cipher, refreshToken: String) {
        require(refreshToken.isNotBlank()) { "The login session did not provide a refresh token." }
        val encrypted = cipher.doFinal(refreshToken.toByteArray(Charsets.UTF_8))
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString("iv", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
            .putString("ciphertext", Base64.encodeToString(encrypted, Base64.NO_WRAP))
            .apply()
    }

    fun decrypt(context: Context, cipher: Cipher): String {
        val encrypted = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("ciphertext", null)
            ?: throw IllegalStateException("No saved fingerprint login. Sign in with email and password.")
        return cipher.doFinal(Base64.decode(encrypted, Base64.NO_WRAP)).toString(Charsets.UTF_8)
            .also { if (it.isBlank()) throw IllegalStateException("Saved fingerprint login is empty.") }
    }

    fun updateAfterRecentBiometric(context: Context, refreshToken: String): Boolean = try {
        val cipher = newEncryptCipher(context)
        save(context, cipher, refreshToken)
        true
    } catch (_: Exception) { false }

    fun clear(context: Context) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
        runCatching { keyStore().deleteEntry(KEY_ALIAS) }
    }
}
