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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

@Composable
fun CategoriesScreen(
    categories: List<AdminCategory>,
    loading: Boolean,
    error: String?,
    onRefresh: () -> Unit,
    onSave: (AdminCategory, Uri?) -> Unit,
    onDelete: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    var search by remember { mutableStateOf("") }
    var activeFilter by remember { mutableStateOf("all") }
    var adding by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf<AdminCategory?>(null) }
    var deleting by remember { mutableStateOf<AdminCategory?>(null) }
    val shown = categories.filter { c ->
        (activeFilter == "all" || (activeFilter == "active" && c.active) || (activeFilter == "hidden" && !c.active)) &&
            (search.isBlank() || c.name.contains(search, true) || c.slug.contains(search, true))
    }
    LazyColumn(modifier.fillMaxSize().padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Column(Modifier.padding(top = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("Categories", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                        Text("${categories.size} categories · storefront collections", color = Color.Gray, style = MaterialTheme.typography.bodySmall)
                    }
                    TextButton(onClick = onRefresh, enabled = !loading) { Text("Refresh") }
                    Button(onClick = { adding = true }) { Text("Add") }
                }
                OutlinedTextField(search, { search = it }, modifier = Modifier.fillMaxWidth(), singleLine = true, label = { Text("Search name or slug") })
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("all" to "All", "active" to "Active", "hidden" to "Hidden").forEach { (key, label) ->
                        FilterChip(selected = activeFilter == key, onClick = { activeFilter = key }, label = { Text(label) })
                    }
                }
            }
        }
        if (loading && categories.isEmpty()) item { CircularProgressIndicator() }
        error?.let { message -> item { Text(message, color = MaterialTheme.colorScheme.error) } }
        if (!loading && shown.isEmpty()) item { Text("No categories found.", color = Color.Gray, modifier = Modifier.padding(vertical = 24.dp)) }
        items(shown, key = { it.id }) { category ->
            Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFFFDFA)), shape = RoundedCornerShape(16.dp)) {
                Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(category.name, fontWeight = FontWeight.Bold)
                    Text("/${category.slug}", color = Color.Gray, style = MaterialTheme.typography.bodySmall)
                    if (category.description.isNotBlank()) Text(category.description, style = MaterialTheme.typography.bodySmall)
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text("Order: ${category.sortOrder} · ${if (category.active) "Active" else "Hidden"}", color = if (category.active) Color(0xFF39734A) else Color.Gray)
                        Row {
                            TextButton(onClick = { editing = category }) { Text("Edit") }
                            TextButton(onClick = { deleting = category }) { Text("Delete", color = MaterialTheme.colorScheme.error) }
                        }
                    }
                }
            }
        }
    }
    if (adding) CategoryEditorDialog(null, onDismiss = { adding = false }, onSave = { category, image -> onSave(category, image); adding = false })
    editing?.let { item -> CategoryEditorDialog(item, onDismiss = { editing = null }, onSave = { category, image -> onSave(category, image); editing = null }) }
    deleting?.let { item ->
        AlertDialog(onDismissRequest = { deleting = null }, title = { Text("Delete category?") },
            text = { Text("Delete \"${item.name}\"? If products still use this category, Supabase may reject the deletion.") },
            confirmButton = { TextButton(onClick = { onDelete(item.id); deleting = null }) { Text("Delete", color = MaterialTheme.colorScheme.error) } },
            dismissButton = { TextButton(onClick = { deleting = null }) { Text("Cancel") } })
    }
}

@Composable
private fun CategoryEditorDialog(category: AdminCategory?, onDismiss: () -> Unit, onSave: (AdminCategory, Uri?) -> Unit) {
    var name by remember(category?.id) { mutableStateOf(category?.name.orEmpty()) }
    var slug by remember(category?.id) { mutableStateOf(category?.slug.orEmpty()) }
    var description by remember(category?.id) { mutableStateOf(category?.description.orEmpty()) }
    var order by remember(category?.id) { mutableStateOf(category?.sortOrder?.toString() ?: "0") }
    var active by remember(category?.id) { mutableStateOf(category?.active ?: true) }
    var selectedImage by remember(category?.id) { mutableStateOf<Uri?>(null) }
    val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri -> selectedImage = uri }
    var validation by remember { mutableStateOf<String?>(null) }
    AlertDialog(onDismissRequest = onDismiss, title = { Text(if (category == null) "Add category" else "Edit category") },
        text = {
            Column(Modifier.heightIn(max = 460.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(name, { name = it; if (category == null) slug = it.lowercase().trim().replace(Regex("[^a-z0-9]+"), "-").trim('-') }, label = { Text("Category name") }, singleLine = true)
                OutlinedTextField(slug, { slug = it.lowercase() }, label = { Text("URL slug") }, singleLine = true)
                OutlinedButton(onClick = { imagePicker.launch("image/*") }, modifier = Modifier.fillMaxWidth()) { Text(if (selectedImage == null) if (category?.imageUrl.isNullOrBlank()) "Choose category image" else "Change category image" else "Change selected image") }
                Text(if (selectedImage == null) "Optional image. Existing image remains unchanged unless a new one is selected." else "New category image selected (max 5 MB).", color = Color.Gray, style = MaterialTheme.typography.bodySmall)
                OutlinedTextField(description, { description = it }, label = { Text("Description") }, minLines = 2)
                OutlinedTextField(order, { order = it }, label = { Text("Display order") }, singleLine = true)
                Row(verticalAlignment = Alignment.CenterVertically) { Checkbox(active, { active = it }); Text("Visible on storefront") }
                validation?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = {
            Button(onClick = {
                val n = order.toIntOrNull()
                validation = when {
                    name.isBlank() || name.length > 80 -> "Enter a category name (up to 80 characters)."
                    !slug.matches(Regex("[a-z0-9]+(?:-[a-z0-9]+)*")) -> "Enter a valid URL slug."
                    n == null || n < 0 -> "Display order must be a non-negative number."
                    else -> null
                }
                if (validation == null) onSave(AdminCategory(category?.id.orEmpty(), name.trim(), slug, description.trim(), n!!, active, category?.imageUrl.orEmpty()), selectedImage)
            }) { Text("Save category") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } })
}
