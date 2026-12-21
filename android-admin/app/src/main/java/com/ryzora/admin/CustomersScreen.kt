package com.ryzora.admin

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.ui.platform.LocalContext
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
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
fun CustomersScreen(customers: List<AdminCustomer>, loading: Boolean, error: String?, onRefresh: () -> Unit, onSetTag: (AdminCustomer, String, Boolean) -> Unit, notesCustomer: AdminCustomer?, notes: List<AdminCustomerNote>, onOpenNotes: (AdminCustomer) -> Unit, onAddNote: (AdminCustomer, String) -> Unit, onDeleteNote: (AdminCustomer, String) -> Unit, onCloseNotes: () -> Unit, profile: AdminCustomerProfile?, onOpenProfile: (AdminCustomer) -> Unit, onCloseProfile: () -> Unit, modifier: Modifier = Modifier) {
    var search by remember { mutableStateOf("") }
    var type by remember { mutableStateOf("All") }
    var segment by remember { mutableStateOf("All") }
    var tagCustomer by remember { mutableStateOf<AdminCustomer?>(null) }
    var tagFilter by remember { mutableStateOf("Any tag") }
    var sortBy by remember { mutableStateOf("Spend") }
    val context = LocalContext.current
    val tagOptions = listOf("VIP", "PRIORITY", "FOLLOW_UP", "WHOLESALE")
    val filtered = customers.filter { c ->
        (type == "All" || c.kind == type) &&
        (segment == "All" || (segment == "Repeat" && c.orderCount > 1) || (segment == "No orders" && c.orderCount == 0) || (segment == "Active" && c.orderCount > 0)) &&
        (tagFilter == "Any tag" || tagFilter in c.tags) &&
        (search.isBlank() || listOf(c.name, c.phone, c.lastOrderNumber).any { it.contains(search, true) })
    }.let { list -> when (sortBy) {
        "Orders" -> list.sortedByDescending { it.orderCount }
        "Name" -> list.sortedBy { it.name.lowercase() }
        else -> list.sortedByDescending { it.totalSpent }
    } }
    val exportLauncher = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/csv")) { uri: Uri? ->
        if (uri != null) {
            try {
                val header = "Name,Type,Phone,Orders,Total Spent,Latest Order,Tags"
                val lines = filtered.map { customer ->
                    listOf(customer.name, customer.kind, customer.phone, customer.orderCount.toString(), customer.totalSpent.toString(), customer.lastOrderNumber, customer.tags.joinToString(";"))
                        .joinToString(",") { value -> "\"" + value.replace("\"", "\"\"").replace("\n", " ") + "\"" }
                }
                context.contentResolver.openOutputStream(uri)?.bufferedWriter(Charsets.UTF_8)?.use { it.write("\uFEFF" + header + "\n" + lines.joinToString("\n")) }
                    ?: error("Unable to write CSV file.")
            } catch (e: Exception) {
                android.widget.Toast.makeText(context, e.message ?: "Export failed", android.widget.Toast.LENGTH_LONG).show()
            }
        }
    }
    Column(modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        Row(Modifier.fillMaxWidth().padding(top = 12.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Column { Text("Customers", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold); Text(customers.size.toString() + " customer profiles", color = Color.Gray) }
            Row { TextButton(onClick = { exportLauncher.launch("ryzora-customers.csv") }, enabled = filtered.isNotEmpty() && !loading) { Text("Export CSV") }; TextButton(onClick = onRefresh, enabled = !loading) { Text("Refresh") } }
        }
        Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            CustomerMetric("Registered", customers.count { it.kind == "Registered" }.toString(), Modifier.weight(1f))
            CustomerMetric("Guest", customers.count { it.kind == "Guest" }.toString(), Modifier.weight(1f))
            CustomerMetric("Repeat", customers.count { it.orderCount > 1 }.toString(), Modifier.weight(1f))
        }
        OutlinedTextField(search, { search = it }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("Search name, phone or order") })
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(top = 8.dp, bottom = 8.dp)) {
            listOf("All", "Registered", "Guest").forEach { FilterChip(type == it, { type = it }, label = { Text(it) }) }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(bottom = 8.dp)) {
            listOf("All", "Active", "Repeat", "No orders").forEach { FilterChip(segment == it, { segment = it }, label = { Text(it) }) }
        }
        Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("Any tag", "VIP", "PRIORITY", "FOLLOW_UP", "WHOLESALE").forEach { tag -> FilterChip(tagFilter == tag, { tagFilter = tag }, label = { Text(tag.replace("_", " ")) }) }
        }
        Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("Spend", "Orders", "Name").forEach { option -> FilterChip(sortBy == option, { sortBy = option }, label = { Text("Sort: $option") }) }
        }
        Text(filtered.size.toString() + " matching customers", style = MaterialTheme.typography.labelSmall, color = Color.Gray, modifier = Modifier.padding(bottom = 6.dp))
        error?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(bottom = 8.dp)) }
        if (loading) LinearProgressIndicator(Modifier.fillMaxWidth())
        LazyColumn(verticalArrangement = Arrangement.spacedBy(9.dp), contentPadding = PaddingValues(bottom = 24.dp)) {
            items(filtered, key = { it.id }) { customer ->
                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFFFDFA)), shape = RoundedCornerShape(16.dp)) {
                    Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(customer.name, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                            Text(customer.kind, color = Color(0xFFB8794A), style = MaterialTheme.typography.labelMedium)
                        }
                        if (customer.phone.isNotBlank()) Text(customer.phone, style = MaterialTheme.typography.bodySmall, color = Color.Gray)
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Orders: " + customer.orderCount, style = MaterialTheme.typography.bodySmall)
                            Text("৳" + "%,.0f".format(customer.totalSpent), fontWeight = FontWeight.Bold)
                        }
                        if (customer.lastOrderNumber.isNotBlank()) Text("Latest order: " + customer.lastOrderNumber, style = MaterialTheme.typography.bodySmall, color = Color.Gray)
                        if (customer.tags.isNotEmpty()) Text("Tags: " + customer.tags.joinToString(), style = MaterialTheme.typography.bodySmall, color = Color(0xFF8A5B3B))
                        TextButton(onClick = { onOpenProfile(customer) }) { Text("Profile & orders") }
                        TextButton(onClick = { tagCustomer = customer }) { Text("Manage tags") }
                            TextButton(onClick = { onOpenNotes(customer) }) { Text("Private notes") }
                    }
                }
            }
            if (filtered.isEmpty() && !loading) item { Text("No customers match these filters.", color = Color.Gray, modifier = Modifier.padding(12.dp)) }
        }
    }
    profile?.let { data ->
        val customer = data.customer
        AlertDialog(
            onDismissRequest = onCloseProfile,
            title = { Text("Customer profile") },
            text = {
                Column(Modifier.fillMaxWidth().heightIn(max = 520.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                    Text(customer.name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Text(if (customer.kind == "Registered") "Registered customer" else "Guest customer", color = Color(0xFFB8794A))
                    Text("Phone: " + customer.phone.ifBlank { "Not provided" })
                    if (data.email.isNotBlank()) Text("Email: " + data.email)
                    Text("Customer since: " + customer.joinedAt.take(10).ifBlank { "Unknown" })
                    HorizontalDivider()
                    Text("Purchase summary", fontWeight = FontWeight.Bold)
                    Text("Orders: " + data.orders.count { it.status != "cancelled" })
                    Text("Lifetime value: ৳" + "%,.2f".format(data.lifetimeValue))
                    Text("Average order: ৳" + "%,.2f".format(data.averageOrder))
                    HorizontalDivider()
                    Text("Purchase history", fontWeight = FontWeight.Bold)
                    if (data.orders.isEmpty()) Text("No orders found for this customer.", color = Color.Gray)
                    data.orders.forEach { order ->
                        Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFFFDFA))) {
                            Column(Modifier.fillMaxWidth().padding(10.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Text(order.number.ifBlank { "Order" }, fontWeight = FontWeight.Bold)
                                Text(order.placedAt.take(16).replace("T", " "))
                                Text("Status: " + order.status + " · Payment: " + order.paymentStatus)
                                Text("Method: " + order.paymentMethod.ifBlank { "Unknown" })
                                Text("Total: ৳" + "%,.2f".format(order.total), fontWeight = FontWeight.Bold)
                                if (order.recipient.isNotBlank()) Text("Recipient: " + order.recipient)
                                if (order.phone.isNotBlank()) Text("Phone: " + order.phone)
                                if (order.street.isNotBlank() || order.district.isNotBlank() || order.upazila.isNotBlank()) {
                                    Text("Delivery: " + listOf(order.street, order.upazila, order.district).filter { it.isNotBlank() }.joinToString(", "))
                                }
                                if (order.items.isNotEmpty()) {
                                    Text("Items", fontWeight = FontWeight.SemiBold)
                                    order.items.forEach { item -> Text(item.name + " ×" + item.quantity + "  ৳" + "%,.2f".format(item.lineTotal), style = MaterialTheme.typography.bodySmall) }
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = { TextButton(onClick = onCloseProfile) { Text("Close") } }
        )
    }
    notesCustomer?.let { customer ->
        var draft by remember(customer.id) { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = onCloseNotes,
            title = { Text("Private customer notes") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(customer.name, fontWeight = FontWeight.Bold)
                    OutlinedTextField(draft, { draft = it }, modifier = Modifier.fillMaxWidth(), label = { Text("Add internal note") }, minLines = 3, maxLines = 5)
                    Text(draft.length.toString() + "/2000", style = MaterialTheme.typography.labelSmall, color = Color.Gray)
                    if (notes.isEmpty()) Text("No private notes yet.", color = Color.Gray)
                    notes.forEach { note ->
                        Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFFFDFA))) {
                            Column(Modifier.fillMaxWidth().padding(10.dp)) {
                                Text(note.note)
                                Text(note.createdAt.take(16).replace("T", " "), style = MaterialTheme.typography.labelSmall, color = Color.Gray)
                                TextButton(onClick = { onDeleteNote(customer, note.id) }) { Text("Delete note") }
                            }
                        }
                    }
                }
            },
            confirmButton = { TextButton(enabled = draft.isNotBlank() && draft.trim().length <= 2000, onClick = { onAddNote(customer, draft); draft = "" }) { Text("Save note") } },
            dismissButton = { TextButton(onClick = onCloseNotes) { Text("Close") } }
        )
    }
    tagCustomer?.let { customer ->
        AlertDialog(
            onDismissRequest = { tagCustomer = null },
            title = { Text("Manage customer tags") },
            text = { Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(customer.name, fontWeight = FontWeight.Bold)
                tagOptions.forEach { tag ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(tag.replace("_", " "))
                        Switch(checked = tag in customer.tags, onCheckedChange = { enabled -> onSetTag(customer, tag, enabled) })
                    }
                }
            } },
            confirmButton = { TextButton(onClick = { tagCustomer = null }) { Text("Done") } }
        )
    }
}

@Composable
private fun CustomerMetric(label: String, value: String, modifier: Modifier = Modifier) {
    Card(modifier, colors = CardDefaults.cardColors(containerColor = Color(0xFFFFFDFA)), shape = RoundedCornerShape(14.dp)) {
        Column(Modifier.padding(12.dp)) { Text(value, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold); Text(label, style = MaterialTheme.typography.labelSmall, color = Color.Gray) }
    }
}
