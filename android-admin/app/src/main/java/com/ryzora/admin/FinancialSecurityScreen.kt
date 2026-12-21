package com.ryzora.admin

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

private val SecurityBrown = Color(0xFF382B25)
private val SecurityAccent = Color(0xFFB8794A)
private val SecurityCard = Color(0xFFFFFDFA)

@Composable
fun FinancialSecurityScreen(data: FinancialSecurityData?, loading: Boolean, error: String?, onRefresh: () -> Unit, onAcknowledge: (String) -> Unit, onReview: (String, String, String) -> Unit, modifier: Modifier = Modifier) {
    var selected by remember { mutableStateOf<FinancialSecurityEvent?>(null) }
    var reviewStatus by remember { mutableStateOf("reviewed") }
    var reviewNote by remember { mutableStateOf("") }
    LazyColumn(modifier.fillMaxSize().padding(horizontal = 16.dp), contentPadding = PaddingValues(top = 14.dp, bottom = 28.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Financial security", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = SecurityBrown)
                    Text("Payment and refund integrity monitoring", style = MaterialTheme.typography.bodySmall, color = Color.Gray)
                }
                TextButton(onClick = onRefresh, enabled = !loading) { Text("Refresh") }
            }
        }
        if (loading) item { LinearProgressIndicator(Modifier.fillMaxWidth(), color = SecurityAccent) }
        if (error != null) item { Text(error, color = MaterialTheme.colorScheme.error) }
        if (data != null) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        SecurityMetric("Security alerts", data.events.size.toString(), Modifier.weight(1f))
                        SecurityMetric("Notifications", data.notificationCount.toString(), Modifier.weight(1f))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        SecurityMetric("Unreviewed", data.events.count { it.reviewStatus == null }.toString(), Modifier.weight(1f))
                        SecurityMetric("Critical · 15m+", data.events.count { it.severity == "CRITICAL" }.toString(), Modifier.weight(1f))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        SecurityMetric("Pending refunds · 24h+", data.pendingRefundsOver24h.toString(), Modifier.weight(1f))
                        SecurityMetric("Failed refunds · 7d", data.failedRefunds7d.toString(), Modifier.weight(1f))
                    }
                    SecurityMetric("Payment/refund audit events · 7d", data.auditEvents7d.toString(), Modifier.fillMaxWidth())
                }
            }
            item { Text("Rejected financial operations", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = SecurityBrown) }
            if (data.events.isEmpty()) item { Text("No failed financial admin operations have been recorded.", color = Color.Gray) }
            items(data.events, key = { it.id }) { event ->
                Card(colors = CardDefaults.cardColors(containerColor = SecurityCard), shape = RoundedCornerShape(16.dp)) {
                    Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Top) {
                            Column(Modifier.weight(1f)) {
                                Text(event.eventType.replace('_', ' ').replaceFirstChar { it.uppercase() }, fontWeight = FontWeight.Bold, color = SecurityBrown)
                                Text("Order: " + event.orderId.take(8) + (event.refundId?.let { " · Refund: " + it.take(8) } ?: ""), style = MaterialTheme.typography.bodySmall, color = Color.Gray)
                            }
                            Text(event.severity, modifier = Modifier.background(if (event.severity == "CRITICAL") Color(0xFFFCE8E6) else Color(0xFFF2EDE5), RoundedCornerShape(50)).padding(horizontal = 9.dp, vertical = 5.dp), color = if (event.severity == "CRITICAL") Color(0xFFB3261E) else SecurityBrown, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                        }
                        Text("Actor: " + event.actorId + (event.errorCode?.let { " · Code: $it" } ?: ""), style = MaterialTheme.typography.bodySmall, color = Color.Gray)
                        Text(securityDisplayTime(event.createdAt), style = MaterialTheme.typography.labelSmall, color = Color.Gray)
                        event.reviewNote?.let { Text("Review: " + it, style = MaterialTheme.typography.bodySmall, color = SecurityBrown) }
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (event.acknowledgedAt == null) OutlinedButton(onClick = { onAcknowledge(event.id) }, enabled = !loading, modifier = Modifier.weight(1f)) { Text("Acknowledge") }
                            else Text("Acknowledged", modifier = Modifier.weight(1f).align(Alignment.CenterVertically), color = Color(0xFF28734B), style = MaterialTheme.typography.labelMedium)
                            Button(onClick = { selected = event; reviewStatus = event.reviewStatus ?: "reviewed"; reviewNote = event.reviewNote.orEmpty() }, enabled = !loading, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = SecurityBrown)) { Text(if (event.reviewStatus == null) "Review" else "Update review") }
                        }
                        event.reviewStatus?.let { Text("Review status: " + it.uppercase(), style = MaterialTheme.typography.labelSmall, color = Color.Gray) }
                    }
                }
            }
        } else if (!loading && error == null) { item { Text("Security monitoring data is not available.", color = Color.Gray) } }
    }
    val target = selected
    if (target != null) {
        AlertDialog(
            onDismissRequest = { if (!loading) selected = null },
            title = { Text("Review security event") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(target.eventType.replace('_', ' '))
                    Text("Choose an outcome and record an accountable admin note.", style = MaterialTheme.typography.bodySmall, color = Color.Gray)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(selected = reviewStatus == "reviewed", onClick = { reviewStatus = "reviewed" }, label = { Text("Reviewed") })
                        FilterChip(selected = reviewStatus == "ignored", onClick = { reviewStatus = "ignored" }, label = { Text("Ignore") })
                    }
                    OutlinedTextField(reviewNote, { reviewNote = it }, label = { Text("Review note") }, minLines = 3, maxLines = 5)
                }
            },
            confirmButton = { Button(onClick = { onReview(target.id, reviewStatus, reviewNote.trim()); selected = null }, enabled = !loading && reviewNote.trim().length in 3..2000) { Text("Save review") } },
            dismissButton = { TextButton(onClick = { selected = null }, enabled = !loading) { Text("Back") } }
        )
    }
}

@Composable
private fun SecurityMetric(label: String, value: String, modifier: Modifier = Modifier) {
    Card(modifier, colors = CardDefaults.cardColors(containerColor = SecurityCard), shape = RoundedCornerShape(15.dp)) {
        Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Text(label, style = MaterialTheme.typography.labelSmall, color = Color.Gray)
            Text(value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = SecurityBrown)
        }
    }
}

private fun securityDisplayTime(value: String): String = runCatching { Instant.parse(value).atZone(ZoneId.systemDefault()).format(DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a")) }.getOrDefault(value)
