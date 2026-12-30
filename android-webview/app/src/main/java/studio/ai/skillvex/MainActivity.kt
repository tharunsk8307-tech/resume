package studio.ai.skillvex

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.webkit.CookieManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.graphics.Color
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import studio.ai.skillvex.ui.SkillvexWebViewScreen
import studio.ai.skillvex.webview.DownloadHelper

class MainActivity : ComponentActivity() {

    private val pendingAuthUrl = mutableStateOf<String?>(null)

    private val permissionsLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { /* Handled gracefully */ }

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        DownloadHelper.ensureNotificationChannel(this)
        handleOAuthIntent(intent)

        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    primary = Color(0xFF00E5C0),
                    background = Color(0xFF050714),
                    surface = Color(0xFF0B0F24),
                ),
            ) {
                SkillvexWebViewScreen(
                    pendingAuthUrl = pendingAuthUrl.value,
                    onConsumeAuthUrl = { pendingAuthUrl.value = null },
                    onRequestNotificationPermission = ::requestDownloadPermissionsIfNeeded,
                    onExitApp = { finish() },
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleOAuthIntent(intent)
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
    }

    override fun onStop() {
        super.onStop()
        CookieManager.getInstance().flush()
    }

    private fun handleOAuthIntent(intent: Intent?) {
        val data = intent?.data ?: return
        val scheme = data.scheme?.lowercase().orEmpty()
        val host = data.host?.lowercase().orEmpty()
        val path = data.path.orEmpty()

        val isHttpsCallback =
            scheme == "https" && host == BuildConfig.ALLOWED_HOST.lowercase() && path.startsWith("/auth/mobile-callback")
        val isCustomSchemeCallback =
            scheme == "skillvex" && host == "auth-callback"

        if (isHttpsCallback || isCustomSchemeCallback) {
            val code = data.getQueryParameter("code")
            if (!code.isNullOrBlank()) {
                val encoded = android.net.Uri.encode(code)
                pendingAuthUrl.value = "${BuildConfig.HOME_URL}/?mobileAuthCode=$encoded"
            }
        }
    }

    private fun requestDownloadPermissionsIfNeeded() {
        val needed = mutableListOf<String>()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(
                    this,
                    Manifest.permission.POST_NOTIFICATIONS,
                ) != PackageManager.PERMISSION_GRANTED
            ) {
                needed += Manifest.permission.POST_NOTIFICATIONS
            }
        }
        if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.P) {
            if (ContextCompat.checkSelfPermission(
                    this,
                    Manifest.permission.WRITE_EXTERNAL_STORAGE,
                ) != PackageManager.PERMISSION_GRANTED
            ) {
                needed += Manifest.permission.WRITE_EXTERNAL_STORAGE
            }
        }
        if (needed.isNotEmpty()) {
            permissionsLauncher.launch(needed.toTypedArray())
        }
    }
}
