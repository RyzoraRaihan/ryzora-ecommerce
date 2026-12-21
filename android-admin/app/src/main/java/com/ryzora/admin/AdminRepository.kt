package com.ryzora.admin

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

data class AdminSession(val accessToken: String, val refreshToken: String, val userId: String, val email: String)
data class DashboardData(val productCount: Int = 0, val orderCount: Int = 0, val customerCount: Int = 0, val lowStockCount: Int = 0, val recentOrders: List<RecentOrder> = emptyList())
data class RecentOrder(val number: String, val status: String, val total: String)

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
                val message = runCatching { JSONObject(text).optString("msg").ifBlank { JSONObject(text).optString("message") } }.getOrNull()
                throw IOException(message?.takeIf { it.isNotBlank() } ?: "Request failed (${response.code}).")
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
        AdminSession(accessToken, response.optString("refresh_token"), userId, user.optString("email", email))
    }

    suspend fun loadDashboard(session: AdminSession): DashboardData = withContext(Dispatchers.IO) {
        fun count(table: String, filter: String = ""): Int {
            val req = Request.Builder().url("$baseUrl/rest/v1/$table?select=id$filter")
                .header("apikey", apiKey).header("Authorization", "Bearer ${session.accessToken}")
                .header("Prefer", "count=exact").header("Range", "0-0").build()
            client.newCall(req).execute().use { response ->
                if (!response.isSuccessful) throw IOException("Could not load $table (${response.code}).")
                response.header("Content-Range").orEmpty().substringAfter('/').toIntOrNull() ?: 0
            }
        }
        val products = count("products")
        val orders = count("orders")
        val customers = count("customers")
        val lowStock = count("products", "&is_active=eq.true&stock_quantity=lte.5")
        val rows = JSONArray(execute(request("/rest/v1/orders?select=order_number,status,total_amount&order=placed_at.desc&limit=6", session.accessToken)))
        val recent = (0 until rows.length()).map { index ->
            val row = rows.getJSONObject(index)
            RecentOrder(row.optString("order_number", "Order"), row.optString("status", "pending"), "৳" + "%,.0f".format(row.optDouble("total_amount", 0.0)))
        }
        DashboardData(products, orders, customers, lowStock, recent)
    }
}
