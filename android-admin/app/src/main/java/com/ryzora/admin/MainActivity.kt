package com.ryzora.admin

import android.app.Application
import android.net.Uri
import androidx.compose.ui.platform.LocalContext

import android.os.Bundle
import android.content.Context
import android.widget.Toast
import androidx.biometric.BiometricPrompt.CryptoObject
import androidx.compose.material.icons.filled.Fingerprint
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.Image
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import kotlinx.coroutines.delay
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Analytics
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.LocalOffer
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.People
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material.icons.filled.Widgets
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.launch

private val Brown = Color(0xFF382B25)
private val Terracotta = Color(0xFFB8794A)
private val Cream = Color(0xFFF2EDE5)
private val CardWhite = Color(0xFFFFFDFA)

class MainActivity : FragmentActivity() {
    var biometricLocked by mutableStateOf(false)
    var hasActiveSession = false
    private var unlockPromptRunning = false
    private val securityPrefs by lazy { getSharedPreferences("ryzora_security", Context.MODE_PRIVATE) }

    fun biometricAvailable(): Boolean =
        BiometricManager.from(this).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS

    fun authenticateBiometric(onSuccess: () -> Unit, onFailure: (String) -> Unit = {}) {
        if (!biometricAvailable()) {
            onFailure("No enrolled strong fingerprint or biometric is available on this phone.")
            return
        }
        val prompt = BiometricPrompt(this, ContextCompat.getMainExecutor(this), object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                unlockPromptRunning = false
                onSuccess()
            }
            override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                unlockPromptRunning = false
                onFailure(errString.toString())
            }
            override fun onAuthenticationFailed() {
                onFailure("Fingerprint not recognized. Try again.")
            }
        })
        val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle("Unlock RYZORA")
            .setSubtitle("Verify your fingerprint to continue")
            .setNegativeButtonText("Cancel")
            .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
            .build()
        prompt.authenticate(info)
    }

    fun enrollFingerprintLogin(refreshToken: String, onSuccess: () -> Unit, onFailure: (String) -> Unit) {
        try {
            val cipher = FingerprintCredentialStore.newEncryptCipher(this)
            val prompt = BiometricPrompt(this, ContextCompat.getMainExecutor(this), object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    try {
                        val authenticatedCipher = result.cryptoObject?.cipher ?: throw IllegalStateException("Fingerprint verification did not unlock the credential.")
                        FingerprintCredentialStore.save(this@MainActivity, authenticatedCipher, refreshToken)
                        onSuccess()
                    } catch (e: Exception) { onFailure(e.message ?: "Could not securely save fingerprint login.") }
                }
                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) { onFailure(errString.toString()) }
                override fun onAuthenticationFailed() { onFailure("Fingerprint not recognized. Try again.") }
            })
            prompt.authenticate(fingerprintPrompt("Enable fingerprint login"), CryptoObject(cipher))
        } catch (e: Exception) { onFailure(e.message ?: "Fingerprint login could not be prepared.") }
    }

    fun authenticateFingerprintLogin(onSuccess: (String) -> Unit, onFailure: (String) -> Unit) {
        try {
            val cipher = FingerprintCredentialStore.newDecryptCipher(this)
            val prompt = BiometricPrompt(this, ContextCompat.getMainExecutor(this), object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    try {
                        val authenticatedCipher = result.cryptoObject?.cipher ?: throw IllegalStateException("Fingerprint verification did not unlock the credential.")
                        onSuccess(FingerprintCredentialStore.decrypt(this@MainActivity, authenticatedCipher))
                    } catch (e: Exception) { onFailure(e.message ?: "Could not read saved fingerprint login.") }
                }
                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) { onFailure(errString.toString()) }
                override fun onAuthenticationFailed() { onFailure("Fingerprint not recognized. Try again.") }
            })
            prompt.authenticate(fingerprintPrompt("Sign in to RYZORA"), CryptoObject(cipher))
        } catch (e: Exception) { onFailure(e.message ?: "No saved fingerprint login. Sign in with email and password.") }
    }

    private fun fingerprintPrompt(title: String): BiometricPrompt.PromptInfo =
        BiometricPrompt.PromptInfo.Builder()
            .setTitle(title)
            .setSubtitle("Verify your fingerprint to continue")
            .setNegativeButtonText("Cancel")
            .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
            .build()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = android.graphics.Color.rgb(242, 237, 229)
        window.navigationBarColor = android.graphics.Color.rgb(242, 237, 229)
        window.decorView.systemUiVisibility = android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        setContent { RyzoraAdminApp(this) }
    }

    override fun onStop() {
        if (hasActiveSession && securityPrefs.getBoolean("fingerprint_unlock", false)) biometricLocked = true
        super.onStop()
    }

    override fun onStart() {
        super.onStart()
        if (biometricLocked && !unlockPromptRunning) {
            unlockPromptRunning = true
            authenticateBiometric(
                onSuccess = { biometricLocked = false },
                onFailure = { message ->
                    if (message.contains("not recognized", ignoreCase = true)) {
                        unlockPromptRunning = false
                    } else {
                        unlockPromptRunning = false
                    }
                }
            )
        }
    }

    fun retryBiometricUnlock() {
        if (unlockPromptRunning) return
        unlockPromptRunning = true
        authenticateBiometric(
            onSuccess = { biometricLocked = false },
            onFailure = { unlockPromptRunning = false }
        )
    }
}

class AdminViewModel(application: Application) : AndroidViewModel(application) {
    private val repository = AdminRepository()
    var session by mutableStateOf<AdminSession?>(null); private set
    var dashboard by mutableStateOf<DashboardData?>(null); private set
    var orders by mutableStateOf<List<AdminOrder>>(emptyList()); private set
    var refunds by mutableStateOf<List<AdminRefund>>(emptyList()); private set
    var salesReport by mutableStateOf<SalesReport?>(null); private set
    var salesReportLoading by mutableStateOf(false); private set
    var salesReportError by mutableStateOf<String?>(null); private set
    var financialSecurity by mutableStateOf<FinancialSecurityData?>(null); private set
    var financialSecurityLoading by mutableStateOf(false); private set
    var financialSecurityError by mutableStateOf<String?>(null); private set
    var storeSettings by mutableStateOf<AdminStoreSettings?>(null); private set
    var storeSettingsLoading by mutableStateOf(false); private set
    var storeSettingsSaving by mutableStateOf(false); private set
    var storeSettingsError by mutableStateOf<String?>(null); private set
    var storeSettingsMessage by mutableStateOf<String?>(null); private set
    var ordersLoading by mutableStateOf(false); private set
    var ordersError by mutableStateOf<String?>(null); private set
    var products by mutableStateOf<List<AdminProduct>>(emptyList()); private set
    var categories by mutableStateOf<List<AdminCategory>>(emptyList()); private set
    var banners by mutableStateOf<List<AdminBanner>>(emptyList()); private set
    var coupons by mutableStateOf<List<AdminCoupon>>(emptyList()); private set
    var customers by mutableStateOf<List<AdminCustomer>>(emptyList()); private set
    var customerNotes by mutableStateOf<List<AdminCustomerNote>>(emptyList()); private set
    var notesCustomer by mutableStateOf<AdminCustomer?>(null); private set
    var profileCustomer by mutableStateOf<AdminCustomerProfile?>(null); private set
    var productsLoading by mutableStateOf(false); private set
    var productsError by mutableStateOf<String?>(null); private set
    var busy by mutableStateOf(false); private set
    var error by mutableStateOf<String?>(null); private set

    fun signIn(email: String, password: String) {
        if (busy) return
        viewModelScope.launch {
            busy = true; error = null
            try { session = repository.signIn(email, password); loadDashboard() }
            catch (e: Exception) { session = null; error = e.message ?: "Unable to sign in." }
            finally { busy = false }
        }
    }

    fun signInWithRefreshToken(refreshToken: String, onInvalidCredential: () -> Unit, onSessionReady: (AdminSession) -> Unit) {
        if (busy) return
        viewModelScope.launch {
            busy = true; error = null
            try {
                val refreshed = repository.refreshSession(refreshToken)
                session = refreshed
                onSessionReady(refreshed)
                loadDashboard()
            } catch (e: Exception) {
                session = null
                error = e.message ?: "Fingerprint sign in failed. Use email and password."
                onInvalidCredential()
            } finally { busy = false }
        }
    }

    fun loadDashboard() {
        val active = session ?: return
        viewModelScope.launch {
            busy = true; error = null
            try { dashboard = repository.loadDashboard(active) }
            catch (e: Exception) { error = e.message ?: "Could not load dashboard." }
            finally { busy = false }
        }
    }

    fun loadStoreSettings() {
        val active = session ?: return
        viewModelScope.launch {
            storeSettingsLoading = true; storeSettingsError = null; storeSettingsMessage = null
            try { storeSettings = repository.loadStoreSettings(active) }
            catch (e: Exception) { storeSettingsError = e.message ?: "Could not load store settings." }
            finally { storeSettingsLoading = false }
        }
    }

    fun saveStoreSettings(settings: AdminStoreSettings) {
        val active = session ?: return
        viewModelScope.launch {
            storeSettingsSaving = true; storeSettingsError = null; storeSettingsMessage = null
            try { repository.saveStoreSettings(active, settings); storeSettings = repository.loadStoreSettings(active); storeSettingsMessage = "Store settings saved successfully." }
            catch (e: Exception) { storeSettingsError = e.message ?: "Could not save store settings." }
            finally { storeSettingsSaving = false }
        }
    }
    fun loadFinancialSecurity() {
        val active = session ?: return
        viewModelScope.launch {
            financialSecurityLoading = true; financialSecurityError = null
            try { financialSecurity = repository.loadFinancialSecurity(active) }
            catch (e: Exception) { financialSecurityError = e.message ?: "Could not load financial security." }
            finally { financialSecurityLoading = false }
        }
    }

    fun acknowledgeSecurityEvent(id: String) {
        val active = session ?: return
        viewModelScope.launch {
            financialSecurityLoading = true; financialSecurityError = null
            try { repository.acknowledgeSecurityEvent(active, id); financialSecurity = repository.loadFinancialSecurity(active) }
            catch (e: Exception) { financialSecurityError = e.message ?: "Could not acknowledge alert." }
            finally { financialSecurityLoading = false }
        }
    }

    fun reviewSecurityEvent(id: String, status: String, note: String) {
        val active = session ?: return
        viewModelScope.launch {
            financialSecurityLoading = true; financialSecurityError = null
            try { repository.reviewSecurityEvent(active, id, status, note); financialSecurity = repository.loadFinancialSecurity(active) }
            catch (e: Exception) { financialSecurityError = e.message ?: "Could not save event review." }
            finally { financialSecurityLoading = false }
        }
    }
    fun loadSalesReport() {
        val active = session ?: return
        viewModelScope.launch {
            salesReportLoading = true; salesReportError = null
            try { salesReport = repository.loadSalesReport(active) }
            catch (e: Exception) { salesReportError = e.message ?: "Could not load sales analytics." }
            finally { salesReportLoading = false }
        }
    }
    fun loadRefunds() {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { refunds = repository.loadRefunds(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not load refunds." }
            finally { productsLoading = false }
        }
    }

    fun processRefund(id: String, reference: String) {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { repository.processRefund(active, id, reference); refunds = repository.loadRefunds(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not process refund." }
            finally { productsLoading = false }
        }
    }

    fun setRefundOutcome(id: String, outcome: String, reason: String = "") {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { repository.setRefundOutcome(active, id, outcome, reason); refunds = repository.loadRefunds(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not update refund." }
            finally { productsLoading = false }
        }
    }

    fun loadOrders() {
        val active = session ?: return
        viewModelScope.launch {
            ordersLoading = true; ordersError = null
            try { orders = repository.loadOrders(active) }
            catch (e: Exception) { ordersError = e.message ?: "Could not load orders." }
            finally { ordersLoading = false }
        }
    }

    fun updateOrderStatus(orderId: String, status: String) {
        val active = session ?: return
        viewModelScope.launch {
            ordersLoading = true; ordersError = null
            try {
                repository.updateOrderStatus(active, orderId, status)
                orders = repository.loadOrders(active)
            } catch (e: Exception) { ordersError = e.message ?: "Could not update order." }
            finally { ordersLoading = false }
        }
    }

    fun loadCategories() {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { categories = repository.loadCategories(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not load categories." }
            finally { productsLoading = false }
        }
    }

    fun saveCategory(category: AdminCategory, imageUri: Uri? = null, resolver: android.content.ContentResolver? = null) {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { repository.saveCategory(active, category, imageUri, resolver); categories = repository.loadCategories(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not save category." }
            finally { productsLoading = false }
        }
    }

    fun deleteCategory(id: String) {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { repository.deleteCategory(active, id); categories = repository.loadCategories(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not delete category." }
            finally { productsLoading = false }
        }
    }

    fun openCustomerProfile(customer: AdminCustomer) {
        val active = session ?: return
        productsLoading = true; productsError = null
        viewModelScope.launch {
            try { profileCustomer = repository.loadCustomerProfile(active, customer) }
            catch (e: Exception) { productsError = e.message ?: "Could not load customer profile." }
            finally { productsLoading = false }
        }
    }
    fun closeCustomerProfile() { profileCustomer = null }

    fun openCustomerNotes(customer: AdminCustomer) {
        val active = session ?: return
        notesCustomer = customer
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { customerNotes = repository.loadCustomerNotes(active, customer) }
            catch (e: Exception) { productsError = e.message ?: "Could not load customer notes." }
            finally { productsLoading = false }
        }
    }
    fun addCustomerNote(customer: AdminCustomer, note: String) {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { repository.addCustomerNote(active, customer, note); customerNotes = repository.loadCustomerNotes(active, customer) }
            catch (e: Exception) { productsError = e.message ?: "Could not save note." }
            finally { productsLoading = false }
        }
    }
    fun deleteCustomerNote(customer: AdminCustomer, noteId: String) {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { repository.deleteCustomerNote(active, noteId); customerNotes = repository.loadCustomerNotes(active, customer) }
            catch (e: Exception) { productsError = e.message ?: "Could not delete note." }
            finally { productsLoading = false }
        }
    }
    fun closeCustomerNotes() { notesCustomer = null; customerNotes = emptyList() }

    fun setCustomerTag(customer: AdminCustomer, tag: String, enabled: Boolean) {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { repository.setCustomerTag(active, customer, tag, enabled); customers = repository.loadCustomers(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not update customer tag." }
            finally { productsLoading = false }
        }
    }

    fun loadCustomers() {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { customers = repository.loadCustomers(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not load customers." }
            finally { productsLoading = false }
        }
    }

    fun loadCoupons() {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { coupons = repository.loadCoupons(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not load coupons." }
            finally { productsLoading = false }
        }
    }

    fun createCoupon(coupon: AdminCoupon) {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { repository.createCoupon(active, coupon); coupons = repository.loadCoupons(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not create coupon." }
            finally { productsLoading = false }
        }
    }

    fun setCouponActive(id: String, activeState: Boolean) {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { repository.setCouponActive(active, id, activeState); coupons = repository.loadCoupons(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not update coupon." }
            finally { productsLoading = false }
        }
    }

    fun deleteCoupon(id: String) {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { repository.deleteCoupon(active, id); coupons = repository.loadCoupons(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not delete coupon." }
            finally { productsLoading = false }
        }
    }

    fun loadBanners() {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { banners = repository.loadBanners(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not load banners." }
            finally { productsLoading = false }
        }
    }

    fun saveBanner(banner: AdminBanner, imageUri: Uri? = null, resolver: android.content.ContentResolver? = null) {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { repository.saveBanner(active, banner, imageUri, resolver); banners = repository.loadBanners(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not save banner." }
            finally { productsLoading = false }
        }
    }

    fun deleteBanner(id: String) {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { repository.deleteBanner(active, id); banners = repository.loadBanners(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not delete banner." }
            finally { productsLoading = false }
        }
    }

    fun loadProducts() {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try {
                products = repository.loadProducts(active)
                categories = repository.loadCategories(active)
            } catch (e: Exception) { productsError = e.message ?: "Could not load products." }
            finally { productsLoading = false }
        }
    }

    fun saveProduct(product: AdminProduct, imageUri: Uri? = null) {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { repository.saveProduct(active, product, imageUri, getApplication<Application>().contentResolver); products = repository.loadProducts(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not save product." }
            finally { productsLoading = false }
        }
    }

    fun setProductVisibility(id: String, activeVisibility: Boolean) {
        val active = session ?: return
        viewModelScope.launch {
            productsLoading = true; productsError = null
            try { repository.setProductVisibility(active, id, activeVisibility); products = repository.loadProducts(active) }
            catch (e: Exception) { productsError = e.message ?: "Could not update product visibility." }
            finally { productsLoading = false }
        }
    }

    fun signOut() { session = null; dashboard = null; orders = emptyList(); products = emptyList(); categories = emptyList(); banners = emptyList(); coupons = emptyList(); customers = emptyList(); error = null; ordersError = null; productsError = null }
}

@Composable
fun RyzoraAdminApp(activity: MainActivity, vm: AdminViewModel = viewModel()) {
    var showSplash by remember { mutableStateOf(true) }
    LaunchedEffect(Unit) { delay(1800); showSplash = false }
    val securityPrefs = remember { activity.getSharedPreferences("ryzora_security", Context.MODE_PRIVATE) }
    var biometricEnabled by remember { mutableStateOf(securityPrefs.getBoolean("fingerprint_unlock", false)) }
    MaterialTheme(colorScheme = lightColorScheme(primary = Brown, secondary = Terracotta, background = Cream, surface = CardWhite, onPrimary = Color.White, onBackground = Brown, onSurface = Brown)) {
        Surface(Modifier.fillMaxSize(), color = Cream) {
            val active = vm.session
            SideEffect {
                activity.hasActiveSession = active != null
                if (active == null) activity.biometricLocked = false
            }
            if (showSplash) RyzoraSplashScreen()
            else if (active == null) LoginScreen(vm, activity)
            else if (activity.biometricLocked) BiometricLockScreen { activity.retryBiometricUnlock() }
            else AdminHomeScreen(vm, active, biometricEnabled) { enabled ->
                if (!enabled) {
                    FingerprintCredentialStore.clear(activity)
                    securityPrefs.edit().putBoolean("fingerprint_unlock", false).apply()
                    biometricEnabled = false
                    Toast.makeText(activity, "Fingerprint login disabled.", Toast.LENGTH_SHORT).show()
                } else if (!activity.biometricAvailable()) {
                    Toast.makeText(activity, "Set up a fingerprint in your phone settings first.", Toast.LENGTH_LONG).show()
                } else {
                    val refreshToken = active.refreshToken
                    if (refreshToken.isBlank()) {
                        Toast.makeText(activity, "Please sign in again before enabling fingerprint login.", Toast.LENGTH_LONG).show()
                    } else {
                        activity.enrollFingerprintLogin(
                            refreshToken,
                            onSuccess = {
                                securityPrefs.edit().putBoolean("fingerprint_unlock", true).apply()
                                biometricEnabled = true
                                Toast.makeText(activity, "Fingerprint login enabled. You can now sign out and use your fingerprint to sign in.", Toast.LENGTH_LONG).show()
                            },
                            onFailure = { reason -> Toast.makeText(activity, reason, Toast.LENGTH_LONG).show() }
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun BiometricLockScreen(onUnlock: () -> Unit) {
    Column(
        Modifier.fillMaxSize().padding(28.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Icon(Icons.Default.Security, contentDescription = null, tint = Terracotta, modifier = Modifier.size(64.dp))
        Spacer(Modifier.height(18.dp))
        Text("RYZORA is locked", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, color = Brown)
        Text("Use your fingerprint to securely return to the Admin App.", color = Color.Gray)
        Spacer(Modifier.height(22.dp))
        Button(onClick = onUnlock, colors = ButtonDefaults.buttonColors(containerColor = Brown)) {
            Text("Unlock with fingerprint")
        }
    }
}

@Composable
private fun RyzoraSplashScreen() {
    Box(Modifier.fillMaxSize()) {
        Image(
            painter = painterResource(id = R.drawable.splash_office),
            contentDescription = "RYZORA e-commerce office",
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize()
        )
        Box(Modifier.fillMaxSize().background(Color(0x77382B25)))
        Column(
            Modifier.align(Alignment.Center).padding(horizontal = 28.dp, vertical = 36.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Image(
                painter = painterResource(id = R.drawable.ryzora_icon_foreground),
                contentDescription = "RYZORA brand mark",
                modifier = Modifier.size(104.dp).background(Color.White, RoundedCornerShape(26.dp)).padding(12.dp)
            )
            Text(
                "RYZORA",
                color = Color.White,
                style = MaterialTheme.typography.displaySmall,
                fontWeight = FontWeight.Black,
                letterSpacing = 5.sp
            )
            Box(Modifier.width(48.dp).height(2.dp).background(Color.White.copy(alpha = 0.85f)))
            Text(
                "Smart Choice. Better Life.",
                color = Color.White,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Medium
            )
            Text(
                "ADMIN WORKSPACE",
                color = Color.White.copy(alpha = 0.82f),
                style = MaterialTheme.typography.labelSmall,
                letterSpacing = 3.sp
            )
        }
        CircularProgressIndicator(
            Modifier.align(Alignment.BottomCenter).padding(bottom = 54.dp).size(26.dp),
            color = Color.White,
            strokeWidth = 2.dp
        )
    }
}

@Composable
private fun LoginScreen(vm: AdminViewModel, activity: MainActivity) {
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    Box(Modifier.fillMaxSize()) {
        Image(
            painter = painterResource(id = R.drawable.splash_office),
            contentDescription = "RYZORA login background",
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize()
        )
        Box(Modifier.fillMaxSize().background(Color(0x88382B25)))
        Box(Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
        Column(Modifier.fillMaxWidth().background(CardWhite, RoundedCornerShape(24.dp)).padding(24.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Text("RYZORA", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Black, color = Brown)
            Text("ADMIN WORKSPACE", style = MaterialTheme.typography.labelMedium, color = Terracotta, fontWeight = FontWeight.Bold)
            Text("Sign in to manage your store.", color = Brown)
            OutlinedTextField(email, { email = it }, label = { Text("Email address") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(password, { password = it }, label = { Text("Password") }, singleLine = true, visualTransformation = PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth())
            vm.error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
            Button(onClick = { vm.signIn(email, password) }, enabled = !vm.busy && email.isNotBlank() && password.isNotBlank(), modifier = Modifier.fillMaxWidth().height(52.dp), colors = ButtonDefaults.buttonColors(containerColor = Brown)) {
                if (vm.busy) CircularProgressIndicator(Modifier.size(20.dp), color = Color.White, strokeWidth = 2.dp) else Text("Sign in", fontWeight = FontWeight.Bold)
            }
            OutlinedButton(
                onClick = {
                    if (!FingerprintCredentialStore.hasSavedCredential(activity)) {
                        Toast.makeText(activity, "First sign in with email and password, then enable fingerprint login from Settings.", Toast.LENGTH_LONG).show()
                    } else {
                        activity.authenticateFingerprintLogin(
                            onSuccess = { token -> vm.signInWithRefreshToken(token, { FingerprintCredentialStore.clear(activity) }) { refreshed ->
                                if (!FingerprintCredentialStore.updateAfterRecentBiometric(activity, refreshed.refreshToken)) {
                                    activity.enrollFingerprintLogin(refreshed.refreshToken, {}, { reason -> Toast.makeText(activity, reason, Toast.LENGTH_LONG).show() })
                                }
                            } },
                            onFailure = { reason -> Toast.makeText(activity, reason, Toast.LENGTH_LONG).show() }
                        )
                    }
                },
                enabled = !vm.busy,
                modifier = Modifier.fillMaxWidth().height(52.dp)
            ) {
                Icon(Icons.Default.Fingerprint, contentDescription = "Fingerprint login", modifier = Modifier.size(26.dp))
                Spacer(Modifier.width(10.dp))
                Text("Sign in with fingerprint", fontWeight = FontWeight.Bold)
            }
            Text("Protected by your existing Supabase admin role.", style = MaterialTheme.typography.bodySmall, color = Color.Gray)
        }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AdminHomeScreen(vm: AdminViewModel, session: AdminSession, biometricEnabled: Boolean, onBiometricToggle: (Boolean) -> Unit) {
    var selected by remember { mutableStateOf("Overview") }
    var showMenu by remember { mutableStateOf(false) }
    LaunchedEffect(selected, session.userId) {
        if (selected == "Orders" && vm.orders.isEmpty()) vm.loadOrders()
        if (selected == "Refunds" && vm.refunds.isEmpty()) vm.loadRefunds()
        if ((selected == "Products" || selected == "Inventory") && vm.products.isEmpty()) vm.loadProducts()
        if (selected == "Categories" && vm.categories.isEmpty()) vm.loadCategories()
        if (selected == "Hero banners" && vm.banners.isEmpty()) vm.loadBanners()
        if (selected == "Coupons" && vm.coupons.isEmpty()) vm.loadCoupons()
        if (selected == "Customers" && vm.customers.isEmpty()) vm.loadCustomers()
        if (selected == "Analytics" && vm.salesReport == null) vm.loadSalesReport()
        if (selected == "Financial security" && vm.financialSecurity == null) vm.loadFinancialSecurity()
        if (selected == "Settings" && vm.storeSettings == null) vm.loadStoreSettings()
    }
    val destinations = listOf("Overview", "Orders", "Refunds", "Products", "Inventory", "Categories", "Hero banners", "Coupons", "Customers", "Analytics", "Financial security", "Settings")
    Scaffold(
        containerColor = Cream,
        topBar = {
            TopAppBar(title = { Column { Text("RYZORA", fontWeight = FontWeight.Black); Text(selected.uppercase(), style = MaterialTheme.typography.labelSmall, color = Terracotta) } },
                actions = {
                    IconButton(onClick = { showMenu = true }) { Icon(Icons.Default.Menu, contentDescription = "Admin sections") }
                    DropdownMenu(expanded = showMenu, onDismissRequest = { showMenu = false }) {
                        destinations.forEach { item -> DropdownMenuItem(text = { Text(item) }, onClick = { selected = item; showMenu = false }) }
                        HorizontalDivider()
                        DropdownMenuItem(text = { Text("Sign out") }, leadingIcon = { Icon(Icons.Default.Logout, null) }, onClick = { showMenu = false; vm.signOut() })
                    }
                }, colors = TopAppBarDefaults.topAppBarColors(containerColor = Cream))
        },
        bottomBar = {
            NavigationBar(containerColor = CardWhite) {
                listOf("Overview", "Orders", "Products", "Customers").forEach { destination ->
                    NavigationBarItem(selected = selected == destination, onClick = { selected = destination }, icon = {
                        val icon = when (destination) { "Orders" -> Icons.Default.ReceiptLong; "Products" -> Icons.Default.Widgets; "Customers" -> Icons.Default.People; else -> Icons.Default.Analytics }
                        Icon(icon, contentDescription = destination)
                    }, label = { Text(destination) })
                }
            }
        }
    ) { padding ->
        if (selected == "Overview") DashboardContent(vm, session, Modifier.padding(padding))
        else if (selected == "Orders") OrdersScreen(vm.orders, vm.ordersLoading, vm.ordersError, { vm.loadOrders() }, { id, status -> vm.updateOrderStatus(id, status) }, Modifier.padding(padding))
        else if (selected == "Refunds") RefundsScreen(vm.refunds, vm.productsLoading, vm.productsError, { vm.loadRefunds() }, { id, reference -> vm.processRefund(id, reference) }, { id, outcome, reason -> vm.setRefundOutcome(id, outcome, reason) }, Modifier.padding(padding))
        else if (selected == "Products") ProductsScreen(vm.products, vm.categories, vm.productsLoading, vm.productsError, { vm.loadProducts() }, { product, image -> vm.saveProduct(product, image) }, { id, active -> vm.setProductVisibility(id, active) }, Modifier.padding(padding))
        else if (selected == "Inventory") InventoryScreen(vm.products, vm.productsLoading, vm.productsError, { vm.loadProducts() }, { selected = "Products" }, Modifier.padding(padding))
        else if (selected == "Categories") { val resolver = LocalContext.current.contentResolver; CategoriesScreen(vm.categories, vm.productsLoading, vm.productsError, { vm.loadCategories() }, { category, image -> vm.saveCategory(category, image, resolver) }, { vm.deleteCategory(it) }, Modifier.padding(padding)) }
        else if (selected == "Hero banners") { val resolver = LocalContext.current.contentResolver; BannersScreen(vm.banners, vm.productsLoading, vm.productsError, { vm.loadBanners() }, { banner, image -> vm.saveBanner(banner, image, resolver) }, { vm.deleteBanner(it) }, Modifier.padding(padding)) }
        else if (selected == "Coupons") CouponsScreen(vm.coupons, vm.productsLoading, vm.productsError, { vm.loadCoupons() }, { vm.createCoupon(it) }, { id, active -> vm.setCouponActive(id, active) }, { vm.deleteCoupon(it) }, Modifier.padding(padding))
        else if (selected == "Customers") CustomersScreen(vm.customers, vm.productsLoading, vm.productsError, { vm.loadCustomers() }, { customer, tag, enabled -> vm.setCustomerTag(customer, tag, enabled) }, vm.notesCustomer, vm.customerNotes, { vm.openCustomerNotes(it) }, { customer, note -> vm.addCustomerNote(customer, note) }, { customer, noteId -> vm.deleteCustomerNote(customer, noteId) }, { vm.closeCustomerNotes() }, vm.profileCustomer, { vm.openCustomerProfile(it) }, { vm.closeCustomerProfile() }, Modifier.padding(padding))
        else if (selected == "Analytics") AnalyticsScreen(vm.salesReport, vm.salesReportLoading, vm.salesReportError, { vm.loadSalesReport() }, Modifier.padding(padding))
        else if (selected == "Financial security") FinancialSecurityScreen(vm.financialSecurity, vm.financialSecurityLoading, vm.financialSecurityError, { vm.loadFinancialSecurity() }, { vm.acknowledgeSecurityEvent(it) }, { id, status, note -> vm.reviewSecurityEvent(id, status, note) }, Modifier.padding(padding))
        else if (selected == "Settings") StoreSettingsScreen(vm.storeSettings, vm.storeSettingsLoading, vm.storeSettingsSaving, vm.storeSettingsError, vm.storeSettingsMessage, { vm.loadStoreSettings() }, { vm.saveStoreSettings(it) }, biometricEnabled, onBiometricToggle, Modifier.padding(padding))
        else FeaturePlaceholder(selected, Modifier.padding(padding))
    }
}

@Composable
private fun DashboardContent(vm: AdminViewModel, session: AdminSession, modifier: Modifier = Modifier) {
    val data = vm.dashboard
    LazyColumn(modifier.fillMaxSize().padding(horizontal = 18.dp), verticalArrangement = Arrangement.spacedBy(14.dp), contentPadding = PaddingValues(top = 16.dp, bottom = 24.dp)) {
        item { Column { Text("Good to see you", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold); Text(session.email, color = Color.Gray, style = MaterialTheme.typography.bodySmall) } }
        if (vm.busy && data == null) item { LinearProgressIndicator(Modifier.fillMaxWidth(), color = Terracotta) }
        vm.error?.let { message -> item { Text(message, color = MaterialTheme.colorScheme.error) } }
        item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { MetricCard("Products", data?.productCount?.toString() ?: "-", Icons.Default.Widgets, Modifier.weight(1f)); MetricCard("Orders", data?.orderCount?.toString() ?: "-", Icons.Default.ReceiptLong, Modifier.weight(1f)) } }
        item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { MetricCard("Customers", data?.customerCount?.toString() ?: "-", Icons.Default.People, Modifier.weight(1f)); MetricCard("Low stock", data?.lowStockCount?.toString() ?: "-", Icons.Default.Inventory2, Modifier.weight(1f)) } }
        item { Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) { Text("Recent orders", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold); TextButton(onClick = { vm.loadDashboard() }, enabled = !vm.busy) { Text("Refresh") } } }
        if (data?.recentOrders.isNullOrEmpty()) item { Text(if (vm.busy) "Loading orders..." else "No recent orders to show.", color = Color.Gray) }
        else items(data!!.recentOrders) { order ->
            Card(colors = CardDefaults.cardColors(containerColor = CardWhite), shape = RoundedCornerShape(16.dp)) {
                Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) { Text(order.number, fontWeight = FontWeight.Bold); Text(order.status.replaceFirstChar { it.uppercase() }, color = Terracotta, style = MaterialTheme.typography.bodySmall) }
                    Text(order.total, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
private fun MetricCard(label: String, value: String, icon: androidx.compose.ui.graphics.vector.ImageVector, modifier: Modifier = Modifier) {
    Card(modifier, colors = CardDefaults.cardColors(containerColor = CardWhite), shape = RoundedCornerShape(18.dp)) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Icon(icon, contentDescription = null, tint = Terracotta)
            Text(value, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
            Text(label, color = Color.Gray, style = MaterialTheme.typography.bodySmall)
        }
    }
}

@Composable
private fun FeaturePlaceholder(name: String, modifier: Modifier = Modifier) {
    val icon = when (name) {
        "Inventory" -> Icons.Default.Inventory2
        "Customers" -> Icons.Default.People
        "Coupons" -> Icons.Default.LocalOffer
        "Analytics" -> Icons.Default.Analytics
        "Financial security" -> Icons.Default.Security
        "Settings" -> Icons.Default.Settings
        "Hero banners" -> Icons.Default.Storefront
        else -> Icons.Default.Widgets
    }
    Column(modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
        Icon(icon, contentDescription = null, tint = Terracotta, modifier = Modifier.size(48.dp))
        Spacer(Modifier.height(16.dp))
        Text(name, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Text("This native section is scheduled for the next implementation phase.", color = Color.Gray)
    }
}
