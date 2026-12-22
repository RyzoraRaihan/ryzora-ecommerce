package com.ryzora.admin

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
fun BannersScreen(
    banners: List<AdminBanner>,
    loading: Boolean,
    error: String?,
    onRefresh: () -> Unit,
    onSave: (AdminBanner, Uri?) -> Unit,
    onDelete: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    var editing by remember { mutableStateOf<AdminBanner?>(null) }
    var showEditor by remember { mutableStateOf(false) }
    var deleteTarget by remember { mutableStateOf<AdminBanner?>(null) }
    Column(modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        Row(Modifier.fillMaxWidth().padding(top = 12.dp, bottom = 8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Column { Text("Homepage hero banners", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold); Text("${banners.size} / 5 banners", color = Color.Gray) }
            TextButton(onClick = onRefresh, enabled = !loading) { Text("Refresh") }
        }
        Text("Add and arrange homepage banners. Choose an image from your phone or paste a public HTTPS image URL.", color = Color.Gray, style = MaterialTheme.typography.bodySmall)
        error?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(vertical = 8.dp)) }
        Button(onClick = { editing = null; showEditor = true }, enabled = banners.size < 5 && !loading, modifier = Modifier.fillMaxWidth().padding(vertical = 10.dp)) { Text("Add banner") }
        if (loading) LinearProgressIndicator(Modifier.fillMaxWidth())
        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), contentPadding = PaddingValues(bottom = 24.dp)) {
            items(banners, key = { it.id }) { banner ->
                Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFFFDFA)), shape = RoundedCornerShape(16.dp)) {
                    Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(banner.title, fontWeight = FontWeight.Bold)
                        Text("Position ${banner.sortOrder + 1} • ${if (banner.active) "Active" else "Hidden"}", color = Color(0xFFB8794A), style = MaterialTheme.typography.labelMedium)
                        if (banner.subtitle.isNotBlank()) Text(banner.subtitle, color = Color.Gray)
                        Text(banner.imageUrl, color = Color.Gray, style = MaterialTheme.typography.bodySmall, maxLines = 2)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(onClick = { editing = banner; showEditor = true }) { Text("Edit") }
                            TextButton(onClick = { deleteTarget = banner }) { Text("Delete", color = MaterialTheme.colorScheme.error) }
                        }
                    }
                }
            }
            if (banners.isEmpty() && !loading) item { Text("No homepage banners found.", color = Color.Gray) }
        }
    }
    if (showEditor) {
        val current = editing
        var title by remember(current?.id) { mutableStateOf(current?.title.orEmpty()) }
        var subtitle by remember(current?.id) { mutableStateOf(current?.subtitle.orEmpty()) }
        var imageUrl by remember(current?.id) { mutableStateOf(current?.imageUrl.orEmpty()) }
        var selectedImage by remember(current?.id) { mutableStateOf<Uri?>(null) }
        val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { selectedImage = it }
        var linkUrl by remember(current?.id) { mutableStateOf(current?.linkUrl.orEmpty()) }
        var position by remember(current?.id) { mutableStateOf(((current?.sortOrder?.plus(1)) ?: (banners.size + 1).coerceAtMost(5)).toString()) }
        var active by remember(current?.id) { mutableStateOf(current?.active ?: true) }
        AlertDialog(onDismissRequest = { showEditor = false }, title = { Text(if (current == null) "Add banner" else "Edit banner") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.heightIn(max = 460.dp)) {
                    OutlinedTextField(title, { title = it }, label = { Text("Title") }, singleLine = true)
                    OutlinedTextField(subtitle, { subtitle = it }, label = { Text("Subtitle") }, singleLine = true)
                    OutlinedTextField(imageUrl, { imageUrl = it }, label = { Text("Public image URL (optional if uploading)") })
                    OutlinedButton(onClick = { imagePicker.launch("image/*") }, modifier = Modifier.fillMaxWidth()) { Text(if (selectedImage == null) "Choose banner image" else "Image selected") }
                    if (selectedImage != null) Text("New image will be uploaded when saved.", color = Color(0xFF39734A), style = MaterialTheme.typography.bodySmall)
                    OutlinedTextField(linkUrl, { linkUrl = it }, label = { Text("Click destination") }, singleLine = true)
                    OutlinedTextField(position, { position = it.filter(Char::isDigit).take(1) }, label = { Text("Position (1-5)") }, singleLine = true)
                    Row { Checkbox(active, { active = it }); Text("Active on homepage", modifier = Modifier.padding(top = 12.dp)) }
                }
            },
            confirmButton = { TextButton(onClick = { onSave(AdminBanner(current?.id.orEmpty(), title.trim(), subtitle.trim(), imageUrl.trim(), linkUrl.trim(), (position.toIntOrNull() ?: 1).minus(1), active), selectedImage); showEditor = false }) { Text("Save") } },
            dismissButton = { TextButton(onClick = { showEditor = false }) { Text("Cancel") } })
    }
    deleteTarget?.let { target ->
        AlertDialog(onDismissRequest = { deleteTarget = null }, title = { Text("Delete banner?") }, text = { Text("This removes '${target.title}' from the homepage banner list.") },
            confirmButton = { TextButton(onClick = { onDelete(target.id); deleteTarget = null }) { Text("Delete", color = MaterialTheme.colorScheme.error) } },
            dismissButton = { TextButton(onClick = { deleteTarget = null }) { Text("Cancel") } })
    }
}
