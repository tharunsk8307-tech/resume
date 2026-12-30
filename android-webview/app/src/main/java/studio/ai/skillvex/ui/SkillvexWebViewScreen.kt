package studio.ai.skillvex.ui

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.KeyboardArrowUp
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.WifiOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SmallFloatingActionButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import kotlinx.coroutines.delay
import studio.ai.skillvex.BuildConfig
import studio.ai.skillvex.R
import studio.ai.skillvex.util.NetworkMonitor
import studio.ai.skillvex.webview.AuthBridge
import studio.ai.skillvex.webview.BlobDownloadBridge
import studio.ai.skillvex.webview.DownloadHelper

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun SkillvexWebViewScreen(
    activity: ComponentActivity,
    onRequestNotificationPermission: () -> Unit,
    onExitApp: () -> Unit,
) {
    val context = LocalContext.current
    val networkMonitor = remember { NetworkMonitor(context) }
    val isConnected by networkMonitor.isConnected.collectAsState()

    var webViewRef by remember { mutableStateOf<WebView?>(null) }
    var swipeRefreshRef by remember { mutableStateOf<SwipeRefreshLayout?>(null) }
    var loadProgress by remember { mutableIntStateOf(0) }
    var isFirstPageLoading by remember { mutableStateOf(true) }
    var hasMainFrameError by remember { mutableStateOf(false) }
    var lastFailedUrl by remember { mutableStateOf(BuildConfig.HOME_URL) }
    var showExitDialog by remember { mutableStateOf(false) }
    var showBackToTop by remember { mutableStateOf(false) }
    var pendingFileCallback by remember { mutableStateOf<ValueCallback<Array<Uri>>?>(null) }

    val filePickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = pendingFileCallback
        pendingFileCallback = null
        val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        // Also support multi-select ClipData if parseResult returns null
        val finalUris = when {
            uris != null -> uris
            result.data?.clipData != null -> {
                val clip = result.data!!.clipData!!
                Array(clip.itemCount) { i -> clip.getItemAt(i).uri }
            }
            result.data?.data != null -> arrayOf(result.data!!.data!!)
            else -> null
        }
        callback?.onReceiveValue(finalUris)
    }

    DisposableEffect(Unit) {
        networkMonitor.start()
        onDispose {
            networkMonitor.stop()
            pendingFileCallback?.onReceiveValue(null)
            pendingFileCallback = null
            CookieManager.getInstance().flush()
        }
    }

    // Safety timeout so the splash overlay can never get stuck on slow networks
    LaunchedEffect(Unit) {
        delay(6500)
        isFirstPageLoading = false
    }

    // Auto-reload when connectivity returns after an error screen
    LaunchedEffect(isConnected) {
        if (isConnected && hasMainFrameError) {
            hasMainFrameError = false
            webViewRef?.loadUrl(lastFailedUrl)
        }
    }

    BackHandler {
        val webView = webViewRef
        if (webView != null && webView.canGoBack()) {
            webView.goBack()
        } else {
            showExitDialog = true
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF050714))
            .safeDrawingPadding()
    ) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
                val webView = WebView(ctx).apply {
                    layoutParams = ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT,
                    )
                    setBackgroundColor(android.graphics.Color.parseColor("#050714"))

                    settings.apply {
                        javaScriptEnabled = true
                        domStorageEnabled = true
                        javaScriptCanOpenWindowsAutomatically = false
                        allowContentAccess = true
                        allowFileAccess = false
                        mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                        loadWithOverviewMode = true
                        useWideViewPort = true
                        setSupportZoom(false)
                        builtInZoomControls = false
                        displayZoomControls = false
                        cacheMode = WebSettings.LOAD_DEFAULT
                        mediaPlaybackRequiresUserGesture = false
                        // User-Agent is intentionally NOT spoofed (required for Google OAuth compliance)
                    }

                    val cookieManager = CookieManager.getInstance()
                    cookieManager.setAcceptCookie(true)
                    cookieManager.setAcceptThirdPartyCookies(this, true)

                    addJavascriptInterface(
                        BlobDownloadBridge(ctx) { this },
                        BlobDownloadBridge.BRIDGE_NAME,
                    )
                    addJavascriptInterface(
                        AuthBridge(activity) { this },
                        AuthBridge.BRIDGE_NAME,
                    )

                    setDownloadListener { url, userAgent, contentDisposition, mimeType, _ ->
                        onRequestNotificationPermission()
                        when {
                            url.startsWith("blob:") -> {
                                val guessed = URLUtil.guessFileName(
                                    url,
                                    contentDisposition,
                                    mimeType ?: "application/pdf",
                                )
                                evaluateJavascript(
                                    BlobDownloadBridge.buildFetchBlobScript(url, guessed),
                                    null,
                                )
                            }
                            url.startsWith("data:") -> {
                                val guessed = URLUtil.guessFileName(
                                    url,
                                    contentDisposition,
                                    mimeType ?: "application/pdf",
                                )
                                DownloadHelper.saveDataUrl(ctx, url, guessed, mimeType)
                            }
                            else -> {
                                DownloadHelper.enqueueHttpDownload(
                                    ctx,
                                    url,
                                    userAgent,
                                    contentDisposition,
                                    mimeType,
                                )
                            }
                        }
                    }

                    webViewClient = object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(
                            view: WebView,
                            request: WebResourceRequest,
                        ): Boolean {
                            val uri = request.url
                            val scheme = uri.scheme?.lowercase().orEmpty()
                            val host = uri.host?.lowercase().orEmpty()

                            return when {
                                scheme == "mailto" -> {
                                    launchExternalIntent(ctx, Intent(Intent.ACTION_SENDTO, uri))
                                    true
                                }
                                scheme == "tel" -> {
                                    launchExternalIntent(ctx, Intent(Intent.ACTION_DIAL, uri))
                                    true
                                }
                                scheme == "sms" || scheme == "geo" -> {
                                    launchExternalIntent(ctx, Intent(Intent.ACTION_VIEW, uri))
                                    true
                                }
                                scheme == "http" || scheme == "https" -> {
                                    val allowed = BuildConfig.ALLOWED_HOST.lowercase()
                                    if (host == allowed || host.endsWith(".$allowed")) {
                                        false // Keep Skillvex pages inside the WebView
                                    } else {
                                        openInCustomTab(ctx, uri)
                                        true
                                    }
                                }
                                else -> {
                                    launchExternalIntent(ctx, Intent(Intent.ACTION_VIEW, uri))
                                    true
                                }
                            }
                        }

                        override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
                            super.onPageStarted(view, url, favicon)
                            hasMainFrameError = false
                        }

                        override fun onPageFinished(view: WebView, url: String?) {
                            super.onPageFinished(view, url)
                            swipeRefreshRef?.isRefreshing = false
                            isFirstPageLoading = false
                            CookieManager.getInstance().flush()
                            // Inject blob:/data: download interceptor only on Skillvex pages
                            val host = url?.let { Uri.parse(it).host?.lowercase() }
                            val allowed = BuildConfig.ALLOWED_HOST.lowercase()
                            if (host == allowed || (host != null && host.endsWith(".$allowed"))) {
                                view.evaluateJavascript(BlobDownloadBridge.BLOB_INTERCEPT_JS, null)
                            }
                        }

                        override fun onReceivedError(
                            view: WebView,
                            request: WebResourceRequest,
                            error: WebResourceError,
                        ) {
                            super.onReceivedError(view, request, error)
                            if (request.isForMainFrame) {
                                lastFailedUrl = request.url.toString()
                                hasMainFrameError = true
                                isFirstPageLoading = false
                                swipeRefreshRef?.isRefreshing = false
                            }
                        }
                    }

                    webChromeClient = object : WebChromeClient() {
                        override fun onProgressChanged(view: WebView, newProgress: Int) {
                            loadProgress = newProgress
                            if (newProgress >= 100) {
                                swipeRefreshRef?.isRefreshing = false
                                isFirstPageLoading = false
                            }
                        }

                        override fun onShowFileChooser(
                            webView: WebView,
                            filePathCallback: ValueCallback<Array<Uri>>,
                            fileChooserParams: FileChooserParams,
                        ): Boolean {
                            pendingFileCallback?.onReceiveValue(null)
                            pendingFileCallback = filePathCallback

                            val mimeTypes = fileChooserParams.acceptTypes
                                .filter { it.isNotBlank() }
                                .ifEmpty {
                                    listOf(
                                        "application/pdf",
                                        "application/msword",
                                        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                                        "image/*",
                                    )
                                }
                                .toTypedArray()

                            val contentIntent = Intent(Intent.ACTION_GET_CONTENT).apply {
                                addCategory(Intent.CATEGORY_OPENABLE)
                                type = "*/*"
                                putExtra(Intent.EXTRA_MIME_TYPES, mimeTypes)
                                putExtra(
                                    Intent.EXTRA_ALLOW_MULTIPLE,
                                    fileChooserParams.mode == FileChooserParams.MODE_OPEN_MULTIPLE,
                                )
                            }

                            return try {
                                filePickerLauncher.launch(
                                    Intent.createChooser(contentIntent, "Select resume or image")
                                )
                                true
                            } catch (_: ActivityNotFoundException) {
                                pendingFileCallback = null
                                filePathCallback.onReceiveValue(null)
                                Toast.makeText(ctx, "No file picker app found.", Toast.LENGTH_SHORT).show()
                                false
                            }
                        }
                    }

                    setOnScrollChangeListener { _, _, scrollY, _, _ ->
                        showBackToTop = scrollY > 600
                    }

                    loadUrl(BuildConfig.HOME_URL)
                }

                webViewRef = webView

                SwipeRefreshLayout(ctx).apply {
                    swipeRefreshRef = this
                    setColorSchemeColors(
                        android.graphics.Color.parseColor("#00E5C0"),
                        android.graphics.Color.parseColor("#7C3AED"),
                    )
                    setProgressBackgroundColorSchemeColor(android.graphics.Color.parseColor("#0B0F24"))
                    // Trigger pull-to-refresh ONLY when scrolled to the very top of the page
                    setOnChildScrollUpCallback { _, _ -> webView.scrollY > 0 }
                    setOnRefreshListener {
                        if (networkMonitor.checkCurrentConnectivity()) {
                            webView.reload()
                        } else {
                            isRefreshing = false
                            hasMainFrameError = true
                        }
                    }
                    addView(webView)
                }
            },
        )

        // Slim top progress bar while loading
        AnimatedVisibility(
            visible = loadProgress in 1..99 && !hasMainFrameError && !isFirstPageLoading,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier.align(Alignment.TopCenter),
        ) {
            LinearProgressIndicator(
                progress = { loadProgress / 100f },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(3.dp),
                color = Color(0xFF00E5C0),
                trackColor = Color(0xFF1E293B),
            )
        }

        // Friendly No-Internet screen with Retry button
        AnimatedVisibility(
            visible = !isConnected || hasMainFrameError,
            enter = fadeIn(),
            exit = fadeOut(),
        ) {
            NoInternetScreen(
                onRetry = {
                    if (networkMonitor.checkCurrentConnectivity()) {
                        hasMainFrameError = false
                        webViewRef?.loadUrl(lastFailedUrl)
                    } else {
                        Toast.makeText(
                            context,
                            "Still offline. Check your connection and try again.",
                            Toast.LENGTH_SHORT,
                        ).show()
                    }
                },
            )
        }

        // In-app Back-to-Top Floating Button (clears mobile bottom navigation bar)
        AnimatedVisibility(
            visible = showBackToTop && !hasMainFrameError && !isFirstPageLoading && isConnected,
            enter = fadeIn() + scaleIn(),
            exit = fadeOut() + scaleOut(),
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(end = 16.dp, bottom = 84.dp),
        ) {
            SmallFloatingActionButton(
                onClick = {
                    val wv = webViewRef ?: return@SmallFloatingActionButton
                    wv.evaluateJavascript("window.scrollTo({top: 0, behavior: 'smooth'});", null)
                    wv.scrollTo(0, 0)
                },
                shape = CircleShape,
                containerColor = Color(0xFF00E5C0),
                contentColor = Color(0xFF050714),
            ) {
                Icon(
                    imageVector = Icons.Rounded.KeyboardArrowUp,
                    contentDescription = "Back to top",
                )
            }
        }

        // Branded Compose splash overlay
        AnimatedVisibility(
            visible = isFirstPageLoading && !hasMainFrameError && isConnected,
            enter = fadeIn(),
            exit = fadeOut(),
        ) {
            SkillvexSplashOverlay(progress = loadProgress)
        }
    }

    if (showExitDialog) {
        AlertDialog(
            onDismissRequest = { showExitDialog = false },
            containerColor = Color(0xFF0B0F24),
            titleContentColor = Color.White,
            textContentColor = Color(0xFFCBD5E1),
            title = { Text("Exit Skillvex?") },
            text = { Text("Are you sure you want to close Skillvex?") },
            confirmButton = {
                TextButton(
                    onClick = {
                        showExitDialog = false
                        onExitApp()
                    },
                ) {
                    Text("Exit", color = Color(0xFF00E5C0), fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showExitDialog = false }) {
                    Text("Stay", color = Color(0xFF94A3B8))
                }
            },
        )
    }
}

@Composable
private fun SkillvexSplashOverlay(progress: Int) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(Color(0xFF050714), Color(0xFF0B1126), Color(0xFF050714))
                )
            ),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(18.dp),
            modifier = Modifier.padding(32.dp),
        ) {
            Image(
                painter = painterResource(id = R.drawable.ic_launcher_foreground),
                contentDescription = "Skillvex logo",
                modifier = Modifier
                    .size(96.dp)
                    .clip(RoundedCornerShape(24.dp))
                    .background(Color(0xFF0E1630)),
            )
            Text(
                text = "Skillvex",
                color = Color.White,
                fontSize = 30.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = (-0.5).sp,
            )
            LinearProgressIndicator(
                progress = { (progress / 100f).coerceIn(0.08f, 1f) },
                modifier = Modifier
                    .fillMaxWidth(0.55f)
                    .height(4.dp)
                    .clip(RoundedCornerShape(99.dp)),
                color = Color(0xFF00E5C0),
                trackColor = Color(0xFF1E293B),
            )
        }
    }
}

@Composable
private fun NoInternetScreen(onRetry: () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF050714))
            .padding(28.dp),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            Box(
                modifier = Modifier
                    .size(80.dp)
                    .clip(RoundedCornerShape(24.dp))
                    .background(Color(0xFF111834)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.Rounded.WifiOff,
                    contentDescription = "No internet",
                    tint = Color(0xFF00E5C0),
                    modifier = Modifier.size(38.dp),
                )
            }
            Spacer(modifier = Modifier.height(20.dp))
            Text(
                text = "No internet connection",
                style = MaterialTheme.typography.headlineSmall,
                color = Color.White,
                fontWeight = FontWeight.SemiBold,
                textAlign = TextAlign.Center,
            )
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = "Check your Wi-Fi or mobile data and try loading Skillvex again.",
                style = MaterialTheme.typography.bodyMedium,
                color = Color(0xFF94A3B8),
                textAlign = TextAlign.Center,
            )
            Spacer(modifier = Modifier.height(24.dp))
            Button(
                onClick = onRetry,
                colors = ButtonDefaults.buttonColors(
                    containerColor = Color(0xFF00E5C0),
                    contentColor = Color(0xFF050714),
                ),
                shape = RoundedCornerShape(99.dp),
            ) {
                Icon(
                    imageVector = Icons.Rounded.Refresh,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp),
                )
                Spacer(modifier = Modifier.size(8.dp))
                Text(text = "Retry", fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

private fun openInCustomTab(context: Context, uri: Uri) {
    try {
        CustomTabsIntent.Builder()
            .setShowTitle(true)
            .build()
            .launchUrl(context, uri)
    } catch (_: Exception) {
        launchExternalIntent(context, Intent(Intent.ACTION_VIEW, uri))
    }
}

private fun launchExternalIntent(context: Context, intent: Intent) {
    try {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
    } catch (_: ActivityNotFoundException) {
        Toast.makeText(context, "No app available to open this link.", Toast.LENGTH_SHORT).show()
    }
}
