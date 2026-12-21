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
fun RefundsScreen(refunds: List<AdminRefund>, loading: Boolean, error: String?, onRefresh: () -> Unit, onProcess: (String, String) -> Unit, onOutcome: (String, String, String) -> Unit, modifier: Modifier = Modifier) {
    var status by remember { mutableStateOf("All") }
    var search by remember { mutableStateOf("") }
    var actionRefund by remember { mutableStateOf<AdminRefund?>(null) }
    var actionType by remember { mutableStateOf("") }
    var providerReference by remember { mutableStateOf("") }
    var failureReason by remember { mutableStateOf("") }
    val filtered = refunds.filter { refund ->
        (status == "All" || refund.status.equals(status, true)) &&
        (search.isBlank() || listOf(refund.orderNumber, refund.customerName, refund.customerPhone, refund.reference, refund.reason).any { it.contains(search, true) })
    }
    val pending = refunds.filter { it.status == "pending" }
    val processed = refunds.filter { it.status == "processed" }
    Column(modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        Row(Modifier.fillMaxWidth().padding(top = 12.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Column {
                Text("Refund management", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                Text(refunds.size.toString() + " refund records", color = Color.Gray)
            }
            TextButton(onClick = onRefresh, enabled = !loading) { Text("Refresh") }
        }
        Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            RefundMetric("Pending", pending.size.toString(), Modifier.weight(1f))
            RefundMetric("Processed", processed.size.toString(), Modifier.weight(1f))
            RefundMetric("Refunded", "৳" + "%,.0f".format(processed.sumOf { it.amount }), Modifier.weight(1f))
        }
        OutlinedTextField(search, { search = it }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("Search order, customer or reference") })
        Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("All", "pending", "processed", "failed", "cancelled").forEach { value ->
                FilterChip(status == value, { status = value }, label = { Text(value.replaceFirstChar { it.uppercase() }) })
            }
        }
        Text(filtered.size.toString() + " matching refunds", style = MaterialTheme.typography.labelSmall, color = Color.Gray)
        error?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(vertical = 6.dp)) }
        if (loading) LinearProgressIndicator(Modifier.fillMaxWidth())
        LazyColumn(verticalArrangement = Arrangement.spacedBy(9.dp), contentPadding = PaddingValues(top = 8.dp, bottom = 24.dp)) {
            items(filtered, key = { it.id }) { refund ->
                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFFFDFA)), shape = RoundedCornerShape(16.dp)) {
                    Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(refund.orderNumber.ifBlank { "Order" }, fontWeight = FontWeight.Bold)
                            Text(refund.status.uppercase(), color = when (refund.status) {
                                "processed" -> Color(0xFF28734A)
                                "failed" -> MaterialTheme.colorScheme.error
                                "cancelled" -> Color.Gray
                                else -> Color(0xFFB8794A)
                            }, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
                        }
                        Text(refund.customerName + if (refund.customerPhone.isBlank()) "" else " · " + refund.customerPhone, style = MaterialTheme.typography.bodySmall, color = Color.Gray)
                        Text("৳" + "%,.2f".format(refund.amount) + " " + refund.currency, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Text("Method: " + refund.method.replace("_", " "))
                        Text("Reference: " + refund.reference.ifBlank { "Not recorded" }, style = MaterialTheme.typography.bodySmall)
                        Text("Reason: " + refund.reason, style = MaterialTheme.typography.bodySmall)
                        Text("Created: " + refund.createdAt.take(16).replace("T", " "), style = MaterialTheme.typography.labelSmall, color = Color.Gray)
                        if (refund.processedAt.isNotBlank()) Text("Processed: " + refund.processedAt.take(16).replace("T", " "), style = MaterialTheme.typography.labelSmall, color = Color.Gray)
                        if (refund.failureReason.isNotBlank()) Text("Failure: " + refund.failureReason, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                        if (refund.status == "pending") {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(onClick = { actionRefund = refund; actionType = "process"; providerReference = "" }, enabled = !loading, modifier = Modifier.weight(1f)) { Text("Verify & Process") }
                                OutlinedButton(onClick = { actionRefund = refund; actionType = "failed"; failureReason = "" }, enabled = !loading) { Text("Mark Failed") }
                                TextButton(onClick = { actionRefund = refund; actionType = "cancelled" }, enabled = !loading) { Text("Cancel") }
                            }
                        }
                    }
                }
            }
            if (filtered.isEmpty() && !loading) item { Text("No refunds match these filters.", color = Color.Gray, modifier = Modifier.padding(12.dp)) }
        }
    }
    val target = actionRefund
    if (target != null) {
        AlertDialog(
            onDismissRequest = { if (!loading) { actionRefund = null; actionType = "" } },
            title = { Text(when (actionType) { "process" -> "Verify refund"; "failed" -> "Mark refund failed"; else -> "Cancel refund" }) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(target.orderNumber + " · ৳" + "%,.2f".format(target.amount))
                    when (actionType) {
                        "process" -> {
                            Text("Confirm that the refund has actually been sent. Enter the provider transaction reference to update the financial ledger.")
                            OutlinedTextField(providerReference, { providerReference = it }, label = { Text("Refund transaction reference") }, singleLine = true)
                        }
                        "failed" -> OutlinedTextField(failureReason, { failureReason = it }, label = { Text("Failure reason") }, minLines = 2)
                        else -> Text("This will cancel the pending refund and release its reserved refundable balance. This action cannot be undone.")
                    }
                }
            },
            confirmButton = {
                Button(enabled = !loading && when (actionType) { "process" -> providerReference.trim().length in 4..128; "failed" -> failureReason.trim().length in 3..1000; else -> true }, onClick = {
                    when (actionType) {
                        "process" -> onProcess(target.id, providerReference.trim())
                        "failed" -> onOutcome(target.id, "failed", failureReason.trim())
                        else -> onOutcome(target.id, "cancelled", "")
                    }
                    actionRefund = null; actionType = ""
                }) { Text(when (actionType) { "process" -> "Confirm processed"; "failed" -> "Confirm failed"; else -> "Confirm cancel" }) }
            },
            dismissButton = { TextButton(onClick = { actionRefund = null; actionType = "" }, enabled = !loading) { Text("Back") } }
        )
    }
}

@Composable
private fun RefundMetric(label: String, value: String, modifier: Modifier = Modifier) {
    Card(modifier, colors = CardDefaults.cardColors(containerColor = Color(0xFFFFFDFA)), shape = RoundedCornerShape(14.dp)) {
        Column(Modifier.padding(10.dp)) {
            Text(value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            Text(label, style = MaterialTheme.typography.labelSmall, color = Color.Gray)
        }
    }
}
