package com.ryzora.admin

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

@Composable
fun StoreSettingsScreen(
    settings: AdminStoreSettings?,
    loading: Boolean,
    saving: Boolean,
    error: String?,
    message: String?,
    onRefresh: () -> Unit,
    onSave: (AdminStoreSettings) -> Unit,
    biometricEnabled: Boolean,
    onBiometricToggle: (Boolean) -> Unit,
    modifier: Modifier = Modifier
) {
    var inside by remember(settings) { mutableStateOf(settings?.insideDhakaFee?.let { if (it % 1.0 == 0.0) it.toLong().toString() else it.toString() } ?: "") }
    var outside by remember(settings) { mutableStateOf(settings?.outsideDhakaFee?.let { if (it % 1.0 == 0.0) it.toLong().toString() else it.toString() } ?: "") }
    var phone by remember(settings) { mutableStateOf(settings?.storePhone.orEmpty()) }
    var address by remember(settings) { mutableStateOf(settings?.storeAddress.orEmpty()) }
    val insideValue = inside.toDoubleOrNull()
    val outsideValue = outside.toDoubleOrNull()
    val valid = insideValue != null && outsideValue != null && insideValue.isFinite() && outsideValue.isFinite() && insideValue >= 0 && outsideValue >= 0 && phone.length <= 40 && address.length <= 300

    Column(modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(18.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Column(Modifier.weight(1f)) {
                Text("Store settings", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = Color(0xFF382B25))
                Text("Delivery charges and invoice contact details", style = MaterialTheme.typography.bodySmall, color = Color.Gray)
            }
            TextButton(onClick = onRefresh, enabled = !loading && !saving) { Text("Refresh") }
        }
        if (loading) LinearProgressIndicator(Modifier.fillMaxWidth(), color = Color(0xFFB8794A))
        if (error != null) Text(error, color = MaterialTheme.colorScheme.error)
        SettingsPanel("Delivery charges", "BDT · ৳") {
            OutlinedTextField(inside, { inside = it }, label = { Text("Inside Dhaka (৳)") }, supportingText = { Text("Applied when the delivery district is Dhaka.") }, modifier = Modifier.fillMaxWidth(), singleLine = true)
            OutlinedTextField(outside, { outside = it }, label = { Text("Outside Dhaka (৳)") }, supportingText = { Text("Applied to all other districts.") }, modifier = Modifier.fillMaxWidth(), singleLine = true)
        }
        SettingsPanel("App security", "Protect RYZORA Admin when you return to the app") {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Column(Modifier.weight(1f)) {
                    Text("Fingerprint unlock", fontWeight = FontWeight.SemiBold, color = Color(0xFF382B25))
                    Text(
                        if (biometricEnabled) "Enabled. Biometric verification is required when reopening the app."
                        else "Disabled. Turn on to unlock the app with your phone biometrics.",
                        style = MaterialTheme.typography.bodySmall,
                        color = Color.Gray
                    )
                }
                Switch(checked = biometricEnabled, onCheckedChange = onBiometricToggle)
            }
            Text("After enabling, use Sign out from the menu. Your encrypted refresh credential stays on this phone; Supabase sign-out is not revoked.", style = MaterialTheme.typography.bodySmall, color = Color.Gray)
        }
        SettingsPanel("Invoice business details", "Shown on invoices") {
            OutlinedTextField(phone, { phone = it }, label = { Text("Helpline number") }, placeholder = { Text("e.g. 01XXXXXXXXX") }, supportingText = { Text("${phone.length}/40") }, modifier = Modifier.fillMaxWidth(), singleLine = true)
            OutlinedTextField(address, { address = it }, label = { Text("Business address") }, placeholder = { Text("Enter RYZORA business address") }, supportingText = { Text("${address.length}/300") }, modifier = Modifier.fillMaxWidth(), minLines = 3, maxLines = 5)
            Text("The existing RYZORA logo and tagline remain unchanged. Phone and address are printed when provided.", style = MaterialTheme.typography.bodySmall, color = Color.Gray)
        }
        Button(
            onClick = { onSave(AdminStoreSettings(insideValue!!, outsideValue!!, phone.trim(), address.trim())) },
            enabled = settings != null && valid && !loading && !saving,
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF382B25))
        ) { Text(if (saving) "Saving..." else "Save store settings") }
        if (message != null) Text(message, color = Color(0xFF28734B), style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
private fun SettingsPanel(title: String, subtitle: String, content: @Composable ColumnScope.() -> Unit) {
    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFFFDFA)), shape = RoundedCornerShape(16.dp)) {
        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Column {
                Text(title, fontWeight = FontWeight.Bold, color = Color(0xFF382B25))
                Text(subtitle, style = MaterialTheme.typography.labelSmall, color = Color.Gray)
            }
            content()
        }
    }
}
