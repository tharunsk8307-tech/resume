package studio.ai.skillvex.webview

import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import androidx.lifecycle.lifecycleScope
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException
import kotlinx.coroutines.launch
import org.json.JSONObject
import studio.ai.skillvex.BuildConfig

/**
 * Origin-checked JS bridge exposed as `window.SkillvexAndroid` strictly for
 * https://skillvex.ai.studio. Uses Android Credential Manager for native
 * Google Sign-In and passes the resulting ID token back to the web app via
 * `window.onNativeGoogleToken(idToken)`.
 */
class AuthBridge(
    private val activity: ComponentActivity,
    private val webViewProvider: () -> WebView?,
) {
    private val mainHandler = Handler(Looper.getMainLooper())
    private val credentialManager = CredentialManager.create(activity)

    @JavascriptInterface
    fun signInWithGoogle() {
        mainHandler.post {
            val webView = webViewProvider() ?: return@post
            if (!isAllowedOrigin(webView.url)) return@post
            launchCredentialManagerSignIn()
        }
    }

    private fun launchCredentialManagerSignIn() {
        val googleIdOption = GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(false)
            .setServerClientId(BuildConfig.WEB_CLIENT_ID)
            .setAutoSelectEnabled(false)
            .build()

        val request = GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build()

        activity.lifecycleScope.launch {
            try {
                val result = credentialManager.getCredential(
                    context = activity,
                    request = request,
                )
                val credential = result.credential
                if (credential is CustomCredential &&
                    credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
                ) {
                    val googleIdTokenCredential = GoogleIdTokenCredential.createFrom(credential.data)
                    deliverTokenToWebView(googleIdTokenCredential.idToken)
                } else {
                    showToast("Unexpected sign-in credential received.")
                }
            } catch (_: GetCredentialCancellationException) {
                // User cancelled the native Google Sign-In sheet
            } catch (_: NoCredentialException) {
                showToast("No Google account available for sign-in on this device.")
            } catch (_: GoogleIdTokenParsingException) {
                showToast("Unable to parse Google Sign-In token.")
            } catch (e: GetCredentialException) {
                showToast(e.errorMessage?.toString() ?: "Google Sign-In failed. Please try again.")
            } catch (e: Exception) {
                showToast(e.message ?: "Google Sign-In failed. Please try again.")
            }
        }
    }

    private fun deliverTokenToWebView(idToken: String) {
        mainHandler.post {
            val webView = webViewProvider() ?: return@post
            if (!isAllowedOrigin(webView.url)) return@post
            val quotedToken = JSONObject.quote(idToken)
            webView.evaluateJavascript(
                "if (typeof window.onNativeGoogleToken === 'function') { window.onNativeGoogleToken($quotedToken); 'ok'; } else { 'missing'; }",
            ) { result ->
                if (result == "\"missing\"") {
                    showToast("Sign-in handler not ready. Please reload the page and try again.")
                }
            }
        }
    }

    private fun isAllowedOrigin(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        val uri = Uri.parse(url)
        return uri.scheme.equals("https", ignoreCase = true) &&
            uri.host.equals(BuildConfig.ALLOWED_HOST, ignoreCase = true) &&
            (uri.port == -1 || uri.port == 443)
    }

    private fun showToast(message: String) {
        mainHandler.post {
            Toast.makeText(activity, message, Toast.LENGTH_LONG).show()
        }
    }

    companion object {
        const val BRIDGE_NAME = "SkillvexAndroid"
    }
}
