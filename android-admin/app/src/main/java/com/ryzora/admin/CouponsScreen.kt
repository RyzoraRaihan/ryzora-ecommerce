package com.ryzora.admin

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

@Composable
fun CouponsScreen(
    coupons: List<AdminCoupon>,
    loading: Boolean,
    error: String?,
    onRefresh: () -> Unit,
    onCreate: (AdminCoupon) -> Unit,
    onSetActive: (String, Boolean) -> Unit,
    onDelete: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    var showCreate by remember { mutableStateOf(false) }
    var deleteTarget by remember { mutableStateOf<AdminCoupon?>(null) }
    val activeCount = coupons.count { it.active }
    val redemptionCount = coupons.sumOf { it.usedCount }
    Column(modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        Row(Modifier.fillMaxWidth().padding(top = 12.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Column { Text("Coupons & discounts", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold); Text("${coupons.size} promotions", color = Color.Gray) }
            TextButton(onClick = onRefresh, enabled = !loading) { Text("Refresh") }
        }
        Row(Modifier.fillMaxWidth().padding(vertical = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            CouponMetric("Active", activeCount.toString(), Modifier.weight(1f))
            CouponMetric("Redemptions", redemptionCount.toString(), Modifier.weight(1f))
            CouponMetric("Total", coupons.size.toString(), Modifier.weight(1f))
        }
        error?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(bottom = 8.dp)) }
        Button(onClick = { showCreate = true }, enabled = !loading, modifier = Modifier.fillMaxWidth().padding(bottom = 10.dp)) { Text("Create coupon") }
        if (loading) LinearProgressIndicator(Modifier.fillMaxWidth())
        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), contentPadding = PaddingValues(bottom = 24.dp)) {
            items(coupons, key = { it.id }) { coupon ->
                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFFFDFA)), shape = RoundedCornerShape(16.dp)) {
                    Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(coupon.code, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.ExtraBold)
                            Text(if (coupon.active) "Active" else "Paused", color = if (coupon.active) Color(0xFF28734A) else Color.Gray)
                        }
                        Text(if (coupon.discountType == "percentage") "${coupon.discountValue}% discount" else "৳${coupon.discountValue} discount", color = Color(0xFFB8794A), fontWeight = FontWeight.Bold)
                        if (coupon.description.isNotBlank()) Text(coupon.description, color = Color.Gray)
                        Text("Used: ${coupon.usedCount} / ${coupon.usageLimit?.toString() ?: "Unlimited"}", style = MaterialTheme.typography.bodySmall)
                        Text("Minimum order: ৳${coupon.minimumOrderAmount}", style = MaterialTheme.typography.bodySmall, color = Color.Gray)
                        if (coupon.maximumDiscount != null) Text("Maximum discount: ৳${coupon.maximumDiscount}", style = MaterialTheme.typography.bodySmall, color = Color.Gray)
                        if (coupon.startsAt.isNotBlank()) Text("Starts: ${coupon.startsAt}", style = MaterialTheme.typography.bodySmall, color = Color.Gray)
                        if (coupon.expiresAt.isNotBlank()) Text("Expires: ${coupon.expiresAt}", style = MaterialTheme.typography.bodySmall, color = Color.Gray)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(onClick = { onSetActive(coupon.id, !coupon.active) }, enabled = !loading) { Text(if (coupon.active) "Pause" else "Activate") }
                            TextButton(onClick = { deleteTarget = coupon }, enabled = !loading) { Text("Delete", color = MaterialTheme.colorScheme.error) }
                        }
                    }
                }
            }
            if (coupons.isEmpty() && !loading) item { Text("No coupons created yet.", color = Color.Gray) }
        }
    }
    if (showCreate) {
        var code by remember { mutableStateOf("") }
        var description by remember { mutableStateOf("") }
        var type by remember { mutableStateOf("percentage") }
        var value by remember { mutableStateOf("") }
        var minimum by remember { mutableStateOf("0") }
        var maximum by remember { mutableStateOf("") }
        var usage by remember { mutableStateOf("") }
        var starts by remember { mutableStateOf("") }
        var expires by remember { mutableStateOf("") }
        var active by remember { mutableStateOf(true) }
        AlertDialog(onDismissRequest = { showCreate = false }, title = { Text("Create coupon") },
            text = {
                Column(Modifier.heightIn(max = 480.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                    OutlinedTextField(code, { code = it.uppercase().take(40) }, label = { Text("Coupon code") }, singleLine = true)
                    OutlinedTextField(description, { description = it }, label = { Text("Description") }, singleLine = true)
                    Text("Discount type", style = MaterialTheme.typography.labelMedium)
                    Row {
                        FilterChip(selected = type == "percentage", onClick = { type = "percentage" }, label = { Text("Percentage") })
                        Spacer(Modifier.width(8.dp))
                        FilterChip(selected = type == "fixed", onClick = { type = "fixed" }, label = { Text("Fixed ৳") })
                    }
                    OutlinedTextField(value, { value = it }, label = { Text("Discount value") }, singleLine = true)
                    OutlinedTextField(minimum, { minimum = it }, label = { Text("Minimum order ৳") }, singleLine = true)
                    OutlinedTextField(maximum, { maximum = it }, label = { Text("Maximum discount ৳ (optional)") }, singleLine = true)
                    OutlinedTextField(usage, { usage = it }, label = { Text("Usage limit (blank = unlimited)") }, singleLine = true)
                    OutlinedTextField(starts, { starts = it }, label = { Text("Starts at (ISO-8601 UTC, optional)") }, singleLine = true)
                    OutlinedTextField(expires, { expires = it }, label = { Text("Expires at (ISO-8601 UTC, optional)") }, singleLine = true)
                    Row { Checkbox(active, { active = it }); Text("Active", modifier = Modifier.padding(top = 12.dp)) }
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    val amount = value.toDoubleOrNull() ?: 0.0
                    onCreate(AdminCoupon("", code.trim(), description.trim(), type, amount, minimum.toDoubleOrNull() ?: -1.0, maximum.toDoubleOrNull(), usage.toIntOrNull(), 0, starts.trim(), expires.trim(), active))
                    showCreate = false
                }) { Text("Create") }
            },
            dismissButton = { TextButton(onClick = { showCreate = false }) { Text("Cancel") } })
    }
    deleteTarget?.let { target ->
        AlertDialog(onDismissRequest = { deleteTarget = null }, title = { Text("Delete coupon?") }, text = { Text("Delete coupon ${target.code}?") },
            confirmButton = { TextButton(onClick = { onDelete(target.id); deleteTarget = null }) { Text("Delete", color = MaterialTheme.colorScheme.error) } },
            dismissButton = { TextButton(onClick = { deleteTarget = null }) { Text("Cancel") } })
    }
}

@Composable
private fun CouponMetric(label: String, value: String, modifier: Modifier = Modifier) {
    Card(modifier, colors = CardDefaults.cardColors(containerColor = Color(0xFFFFFDFA)), shape = RoundedCornerShape(14.dp)) {
        Column(Modifier.padding(12.dp)) { Text(value, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold); Text(label, style = MaterialTheme.typography.labelSmall, color = Color.Gray) }
    }
}
