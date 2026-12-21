package com.ryzora.admin

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.runtime.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

private val orderStatuses = listOf("pending", "confirmed", "processing", "shipped", "delivered", "cancelled")

@Composable
fun OrdersScreen(
    orders: List<AdminOrder>,
    loading: Boolean,
    error: String?,
    onRefresh: () -> Unit,
    onUpdateStatus: (String, String) -> Unit,
    modifier: Modifier = Modifier
) {
    var filter by remember { mutableStateOf("all") }
    val visibleOrders = remember(orders, filter) {
        if (filter == "all") orders else orders.filter { it.status == filter }
    }
    LazyColumn(
        modifier.fillMaxSize().padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 16.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                    Column {
                        Text("Orders", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                        Text("${visibleOrders.size} shown · latest 100", color = Color.Gray, style = MaterialTheme.typography.bodySmall)
                    }
                    OutlinedButton(onClick = onRefresh, enabled = !loading) { Text("Refresh") }
                }
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("all", "pending", "confirmed", "processing", "shipped", "delivered", "cancelled").forEach { value ->
                        if (filter == value) Button(onClick = { filter = value }, contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 12.dp, vertical = 4.dp)) { Text(value.replaceFirstChar { it.uppercase() }) }
                        else OutlinedButton(onClick = { filter = value }, contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 12.dp, vertical = 4.dp)) { Text(value.replaceFirstChar { it.uppercase() }) }
                    }
                }
            }
        }
        if (loading && orders.isEmpty()) item { CircularProgressIndicator() }
        error?.let { message -> item { Text(message, color = MaterialTheme.colorScheme.error) } }
        if (!loading && visibleOrders.isEmpty()) item { Text("No orders found.", color = Color.Gray, modifier = Modifier.padding(vertical = 24.dp)) }
        items(visibleOrders, key = { it.id }) { order ->
            OrderAdminCard(order, onUpdateStatus)
        }
    }
}

@Composable
private fun OrderAdminCard(order: AdminOrder, onUpdateStatus: (String, String) -> Unit) {
    var expanded by remember { mutableStateOf(false) }
    var selected by remember(order.status) { mutableStateOf(order.status) }
    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFFFDFA)), shape = RoundedCornerShape(18.dp)) {
        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                Text(order.number, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                Text(order.total, fontWeight = FontWeight.Bold, color = Color(0xFF382B25))
            }
            Text(order.recipient + if (order.phone.isNotBlank()) " · ${order.phone}" else "", color = Color.DarkGray)
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("Order: ${order.status}", color = Color(0xFFB8794A), fontWeight = FontWeight.SemiBold)
                Text("· Payment: ${order.paymentStatus}", color = Color.Gray, style = MaterialTheme.typography.bodySmall)
            }
            Text("Method: ${order.paymentMethod}", color = Color.Gray, style = MaterialTheme.typography.bodySmall)
            HorizontalDivider(color = Color(0xFFEAE2D8))
            Text("Update fulfilment status", fontWeight = FontWeight.SemiBold)
            androidx.compose.foundation.layout.Box {
                OutlinedButton(onClick = { expanded = true }, modifier = Modifier.fillMaxWidth()) {
                    Text(selected.replaceFirstChar { it.uppercase() })
                }
                DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
                    orderStatuses.forEach { status ->
                        DropdownMenuItem(text = { Text(status.replaceFirstChar { it.uppercase() }) }, onClick = { selected = status; expanded = false })
                    }
                }
            }
            Button(
                onClick = { onUpdateStatus(order.id, selected) },
                enabled = selected != order.status,
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF382B25))
            ) { Text("Save status") }
        }
    }
}
