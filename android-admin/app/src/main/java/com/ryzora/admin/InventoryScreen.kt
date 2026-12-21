package com.ryzora.admin

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

private val InventoryBrown = Color(0xFF382B25)
private val InventoryTerracotta = Color(0xFFB8794A)
private val InventoryCard = Color(0xFFFFFDFA)

@Composable
fun InventoryScreen(
    products: List<AdminProduct>,
    loading: Boolean,
    error: String?,
    onRefresh: () -> Unit,
    onManageProducts: () -> Unit,
    modifier: Modifier = Modifier
) {
    var search by remember { mutableStateOf("") }
    var filter by remember { mutableStateOf("all") }
    val out = products.count { it.stock <= 0 }
    val low = products.count { it.stock in 1..5 }
    val units = products.sumOf { it.stock }
    val retailValue = products.sumOf { it.stock.toDouble() * it.price }
    val visible = remember(products, search, filter) {
        products.filter { p ->
            (filter == "all" || (filter == "out" && p.stock <= 0) ||
                (filter == "low" && p.stock in 1..5) || (filter == "available" && p.stock > 5)) &&
                (search.isBlank() || p.name.contains(search, true) || p.sku.contains(search, true))
        }
    }
    LazyColumn(modifier.fillMaxSize().padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Column(Modifier.padding(top = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("Inventory", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, color = InventoryBrown)
                        Text("Live stock overview · ${products.size} products", color = Color.Gray, style = MaterialTheme.typography.bodySmall)
                    }
                    TextButton(onClick = onRefresh, enabled = !loading) { Text("Refresh") }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    InventoryMetric("Out of stock", out.toString(), Modifier.weight(1f))
                    InventoryMetric("Low stock", low.toString(), Modifier.weight(1f))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    InventoryMetric("Total units", units.toString(), Modifier.weight(1f))
                    InventoryMetric("Retail value", "৳" + "%,.0f".format(retailValue), Modifier.weight(1f))
                }
                if (out + low > 0) {
                    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFFF1E8)), shape = RoundedCornerShape(14.dp)) {
                        Column(Modifier.fillMaxWidth().padding(14.dp)) {
                            Text("Stock attention needed", fontWeight = FontWeight.Bold, color = InventoryBrown)
                            Text("$out out of stock · $low running low (1-5 units)", color = InventoryBrown)
                        }
                    }
                }
                OutlinedTextField(search, { search = it }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("Search product or SKU") })
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("all" to "All", "out" to "Out", "low" to "Low", "available" to "In stock").forEach { (key, label) ->
                        FilterChip(selected = filter == key, onClick = { filter = key }, label = { Text(label) })
                    }
                }
            }
        }
        if (loading && products.isEmpty()) item { Text("Loading inventory...") }
        error?.let { message -> item { Text(message, color = MaterialTheme.colorScheme.error) } }
        if (!loading && visible.isEmpty()) item { Text("No matching inventory items.", color = Color.Gray, modifier = Modifier.padding(vertical = 20.dp)) }
        items(visible, key = { it.id }) { product ->
            Card(colors = CardDefaults.cardColors(containerColor = InventoryCard), shape = RoundedCornerShape(16.dp)) {
                Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(product.name, fontWeight = FontWeight.Bold, color = InventoryBrown)
                            Text(product.sku.ifBlank { "No SKU" }, color = Color.Gray, style = MaterialTheme.typography.bodySmall)
                        }
                        Text("${product.stock} units", fontWeight = FontWeight.Bold, color = if (product.stock <= 5) InventoryTerracotta else InventoryBrown)
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(when { product.stock <= 0 -> "Out of stock"; product.stock <= 5 -> "Low stock"; else -> "In stock" },
                            color = when { product.stock <= 0 -> Color(0xFFB3261E); product.stock <= 5 -> InventoryTerracotta; else -> Color(0xFF39734A) },
                            fontWeight = FontWeight.SemiBold)
                        Text(if (product.active) "Active" else "Hidden", color = Color.Gray)
                    }
                    Text("Unit price: ৳" + "%,.2f".format(product.price), color = Color.Gray, style = MaterialTheme.typography.bodySmall)
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                        Button(onClick = onManageProducts) { Text("Manage stock") }
                    }
                }
            }
        }
        item {
            Text("To change a quantity, open Products and edit the product stock field. This keeps inventory updates aligned with the existing product workflow.",
                color = Color.Gray, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(vertical = 10.dp))
        }
    }
}

@Composable
private fun InventoryMetric(label: String, value: String, modifier: Modifier = Modifier) {
    Card(modifier, colors = CardDefaults.cardColors(containerColor = InventoryCard), shape = RoundedCornerShape(14.dp)) {
        Column(Modifier.fillMaxWidth().padding(13.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Text(value, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = InventoryBrown)
            Text(label, color = Color.Gray, style = MaterialTheme.typography.bodySmall)
        }
    }
}
