package studio.ai.skillvex.webview

import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.browser.customtabs.CustomTabsIntent
import studio.ai.skillvex.BuildConfig

/**
 * Origin-checked JS bridge that launches Google Sign-In in Chrome Custom Tabs
 * instead of inside the embedded WebView (no User-Agent spoofing required).
 */
class AuthBridge(
    private val context: Context,
    private val webViewProvider: () -> WebView?,
) {
    private val mainHandler = Handler(Looper.getMainLooper())

    @JavascriptInterface
    fun openGoogleSignIn() {
        mainHandler.post {
            val currentUrl = webViewProvider()?.url ?: return@post
            val host = Uri.parse(currentUrl).host?.lowercase() ?: return@post
            val allowed = BuildConfig.ALLOWED_HOST.lowercase()
            if (host != allowed && !host.endsWith(".$allowed")) return@post

            val oauthStartUri = Uri.parse("${BuildConfig.HOME_URL}/?mobileOAuthStart=1")
            CustomTabsIntent.Builder()
                .setShowTitle(true)
                .build()
                .launchUrl(context, oauthStartUri)
        }
    }

    companion object {
        const val BRIDGE_NAME = "SkillvexAuthBridge"
        const val DETECT_APP_JS = "window.__SKILLVEX_ANDROID_APP__ = true;"
    }
}
