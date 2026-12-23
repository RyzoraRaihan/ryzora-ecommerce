package com.ryzora.admin

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

@Composable
fun ProductsScreen(
    products: List<AdminProduct>,
    categories: List<AdminCategory>,
    loading: Boolean,
    error: String?,
    onRefresh: () -> Unit,
    onSave: (AdminProduct, Uri?) -> Unit,
    onVisibilityChange: (String, Boolean) -> Unit,
    modifier: Modifier = Modifier
) {
    var search by remember { mutableStateOf("") }
    var filter by remember { mutableStateOf("all") }
    var editing by remember { mutableStateOf<AdminProduct?>(null) }
    var adding by remember { mutableStateOf(false) }
    val visible = remember(products, search, filter) {
        products.filter { p ->
            (filter == "all" || (filter == "active" && p.active) || (filter == "hidden" && !p.active)) &&
            (search.isBlank() || p.name.contains(search, true) || p.sku.contains(search, true))
        }
    }
    LazyColumn(modifier.fillMaxSize().padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Column(Modifier.padding(top = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column {
                        Text("Products", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                        Text("${visible.size} products shown · up to 500 loaded", color = Color.Gray, style = MaterialTheme.typography.bodySmall)
                    }
                    Row {
                        TextButton(onClick = onRefresh, enabled = !loading) { Text("Refresh") }
                        Button(onClick = { adding = true }) { Text("Add") }
                    }
                }
                OutlinedTextField(search, { search = it }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("Search name or SKU") })
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("all", "active", "hidden").forEach { value ->
                        FilterChip(selected = filter == value, onClick = { filter = value }, label = { Text(value.replaceFirstChar { it.uppercase() }) })
                    }
                }
            }
        }
        if (loading && products.isEmpty()) item { CircularProgressIndicator() }
        error?.let { message -> item { Text(message, color = MaterialTheme.colorScheme.error) } }
        if (!loading && visible.isEmpty()) item { Text("No products found.", color = Color.Gray, modifier = Modifier.padding(vertical = 24.dp)) }
        items(visible, key = { it.id }) { product ->
            Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFFFDFA)), shape = RoundedCornerShape(16.dp)) {
                Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(product.name, fontWeight = FontWeight.Bold)
                            Text(product.sku.ifBlank { "No SKU" }, color = Color.Gray, style = MaterialTheme.typography.bodySmall)
                            Text(product.costPrice?.let { "Private cost ৳${"%,.2f".format(it)}" } ?: "Private cost not set", color = Color.Gray, style = MaterialTheme.typography.bodySmall)
                        }
                        Text("৳${"%,.2f".format(product.price)}", fontWeight = FontWeight.Bold, color = Color(0xFF382B25))
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(if (product.stock == 0) "Out of stock" else "${product.stock} in stock", color = if (product.stock <= 5) Color(0xFFB8794A) else Color.Gray)
                        Text(if (product.active) "Active" else "Hidden", color = if (product.active) Color(0xFF39734A) else Color.Gray, fontWeight = FontWeight.SemiBold)
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                        TextButton(onClick = { onVisibilityChange(product.id, !product.active) }) { Text(if (product.active) "Hide" else "Show") }
                        Button(onClick = { editing = product }) { Text("Edit") }
                    }
                }
            }
        }
    }
    if (adding) ProductEditorDialog(null, categories, onDismiss = { adding = false }, onSave = { product, image -> onSave(product, image); adding = false })
    editing?.let { current -> ProductEditorDialog(current, categories, onDismiss = { editing = null }, onSave = { product, image -> onSave(product, image); editing = null }) }
}

@Composable
private fun ProductEditorDialog(
    product: AdminProduct?,
    categories: List<AdminCategory>,
    onDismiss: () -> Unit,
    onSave: (AdminProduct, Uri?) -> Unit
) {
    var name by remember(product?.id) { mutableStateOf(product?.name.orEmpty()) }
    var slug by remember(product?.id) { mutableStateOf(product?.slug.orEmpty()) }
    var sku by remember(product?.id) { mutableStateOf(product?.sku.orEmpty()) }
    var price by remember(product?.id) { mutableStateOf(product?.price?.toString().orEmpty()) }
    var compare by remember(product?.id) { mutableStateOf(product?.compareAtPrice?.toString().orEmpty()) }
    var cost by remember(product?.id) { mutableStateOf(product?.costPrice?.toString().orEmpty()) }
    var stock by remember(product?.id) { mutableStateOf(product?.stock?.toString() ?: "0") }
    var shortDescription by remember(product?.id) { mutableStateOf(product?.shortDescription.orEmpty()) }
    var description by remember(product?.id) { mutableStateOf(product?.description.orEmpty()) }
    var active by remember(product?.id) { mutableStateOf(product?.active ?: true) }
    var featured by remember(product?.id) { mutableStateOf(product?.featured ?: false) }
    var categoryId by remember(product?.id) { mutableStateOf(product?.categoryId.orEmpty()) }
    var categoryExpanded by remember { mutableStateOf(false) }
    var selectedImage by remember(product?.id) { mutableStateOf<Uri?>(null) }
    val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri -> selectedImage = uri }
    var validation by remember { mutableStateOf<String?>(null) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (product == null) "Add product" else "Edit product") },
        text = {
            Column(Modifier.heightIn(max = 480.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(name, { name = it; if (product == null) slug = it.lowercase().trim().replace(Regex("[^a-z0-9]+"), "-").trim('-') }, label = { Text("Product name") }, singleLine = true)
                OutlinedTextField(slug, { slug = it.lowercase() }, label = { Text("URL slug") }, singleLine = true)
                OutlinedTextField(sku, { sku = it }, label = { Text("SKU (optional)") }, singleLine = true)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    OutlinedTextField(price, { price = it }, label = { Text("Sale price ৳") }, modifier = Modifier.weight(1f), singleLine = true)
                    OutlinedTextField(stock, { stock = it }, label = { Text("Stock") }, modifier = Modifier.weight(1f), singleLine = true)
                }
                OutlinedTextField(compare, { compare = it }, label = { Text("Compare-at price (optional)") }, singleLine = true)
                OutlinedTextField(cost, { cost = it }, label = { Text("Private product cost ৳ (optional)") }, supportingText = { Text("Admin-only purchase cost. Never shown to storefront customers.") }, singleLine = true)
                OutlinedButton(onClick = { imagePicker.launch(androidx.activity.result.PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }, modifier = Modifier.fillMaxWidth()) { Text(if (selectedImage == null) "Choose product image" else "Change selected image") }
                Text(if (selectedImage == null) "Optional: JPEG, PNG, WebP or AVIF, up to 5 MB. Existing image stays unchanged if no new image is selected." else "A new image is selected and will become the primary product image.", color = Color.Gray, style = MaterialTheme.typography.bodySmall)
                androidx.compose.foundation.layout.Box {
                    OutlinedButton(onClick = { categoryExpanded = true }, modifier = Modifier.fillMaxWidth()) {
                        Text(categories.firstOrNull { it.id == categoryId }?.name ?: "Uncategorised")
                    }
                    DropdownMenu(expanded = categoryExpanded, onDismissRequest = { categoryExpanded = false }) {
                        DropdownMenuItem(text = { Text("Uncategorised") }, onClick = { categoryId = ""; categoryExpanded = false })
                        categories.forEach { category -> DropdownMenuItem(text = { Text(category.name) }, onClick = { categoryId = category.id; categoryExpanded = false }) }
                    }
                }
                OutlinedTextField(shortDescription, { shortDescription = it }, label = { Text("Short description") })
                OutlinedTextField(description, { description = it }, label = { Text("Full description") }, minLines = 3)
                Row(verticalAlignment = Alignment.CenterVertically) { Checkbox(active, { active = it }); Text("Visible in storefront") }
                Row(verticalAlignment = Alignment.CenterVertically) { Checkbox(featured, { featured = it }); Text("Featured product") }
                validation?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = {
            Button(onClick = {
                val p = price.toDoubleOrNull()
                val s = stock.toIntOrNull()
                val cp = compare.toDoubleOrNull()
                val costValue = cost.toDoubleOrNull()
                validation = when {
                    name.isBlank() -> "Product name is required."
                    !slug.matches(Regex("[a-z0-9]+(?:-[a-z0-9]+)*")) -> "Enter a valid URL slug."
                    p == null || p < 0 -> "Enter a valid sale price."
                    s == null || s < 0 -> "Enter a valid stock quantity."
                    compare.isNotBlank() && (cp == null || cp <= p) -> "Compare-at price must be greater than sale price."
                    cost.isNotBlank() && (costValue == null || costValue < 0) -> "Enter a valid private product cost."
                    else -> null
                }
                if (validation == null) onSave(AdminProduct(product?.id.orEmpty(), name.trim(), slug, sku.trim(), p!!, cp, s!!, categoryId.ifBlank { null }, shortDescription.trim(), description.trim(), active, featured, costValue), selectedImage)
            }) { Text("Save product") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}
