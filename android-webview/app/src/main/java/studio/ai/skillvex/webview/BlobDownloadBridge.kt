package studio.ai.skillvex.webview

import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.WebView
import studio.ai.skillvex.BuildConfig

class BlobDownloadBridge(
    private val context: Context,
    private val webViewProvider: () -> WebView?,
) {
    private val mainHandler = Handler(Looper.getMainLooper())

    @JavascriptInterface
    fun saveBlobBase64(base64Data: String, fileName: String, mimeType: String) {
        mainHandler.post {
            // Restrict bridge calls to allowed Skillvex origin only
            val currentUrl = webViewProvider()?.url ?: return@post
            val host = Uri.parse(currentUrl).host?.lowercase() ?: return@post
            val allowed = BuildConfig.ALLOWED_HOST.lowercase()
            if (host != allowed && !host.endsWith(".$allowed")) return@post

            DownloadHelper.saveBase64File(
                context = context,
                base64Data = base64Data,
                suggestedName = fileName,
                mimeType = mimeType,
            )
        }
    }

    companion object {
        const val BRIDGE_NAME = "SkillvexDownloadBridge"

        /**
         * Hooks anchor clicks and programmatic .click() calls for blob: and data: downloads
         * (e.g., jsPDF, docx, and client-side resume/cover letter generators).
         */
        val BLOB_INTERCEPT_JS: String = """
            (function() {
              if (window.__skillvexBlobHooked) return;
              window.__skillvexBlobHooked = true;

              function sendBlob(url, filename) {
                fetch(url)
                  .then(function(r) { return r.blob(); })
                  .then(function(blob) {
                    var reader = new FileReader();
                    reader.onloadend = function() {
                      if (typeof reader.result === 'string' && window.$BRIDGE_NAME) {
                        window.$BRIDGE_NAME.saveBlobBase64(
                          reader.result,
                          filename || 'skillvex-document',
                          blob.type || 'application/octet-stream'
                        );
                      }
                    };
                    reader.readAsDataURL(blob);
                  })
                  .catch(function(err) {
                    console.error('Skillvex blob download error:', err);
                  });
              }

              function handleAnchor(anchor) {
                if (!anchor || !anchor.href) return false;
                var href = anchor.href;
                var dlName = anchor.getAttribute('download') || 'skillvex-document';
                if (href.indexOf('blob:') === 0) {
                  sendBlob(href, dlName);
                  return true;
                }
                if (href.indexOf('data:') === 0 && anchor.hasAttribute('download')) {
                  var mimeMatch = href.match(/^data:([^;,]+)/);
                  var mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
                  if (window.$BRIDGE_NAME) {
                    window.$BRIDGE_NAME.saveBlobBase64(href, dlName, mime);
                  }
                  return true;
                }
                return false;
              }

              document.addEventListener('click', function(e) {
                var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
                if (a && handleAnchor(a)) {
                  e.preventDefault();
                }
              }, true);

              var origClick = HTMLAnchorElement.prototype.click;
              HTMLAnchorElement.prototype.click = function() {
                if (handleAnchor(this)) return;
                return origClick.apply(this, arguments);
              };

              window.__skillvexDownloadBlob = sendBlob;
            })();
        """.trimIndent()

        fun buildFetchBlobScript(blobUrl: String, suggestedName: String): String {
            val safeUrl = blobUrl.replace("\\", "\\\\").replace("'", "\\'")
            val safeName = suggestedName.replace("\\", "\\\\").replace("'", "\\'")
            return "if (window.__skillvexDownloadBlob) { window.__skillvexDownloadBlob('$safeUrl', '$safeName'); }"
        }
    }
}
