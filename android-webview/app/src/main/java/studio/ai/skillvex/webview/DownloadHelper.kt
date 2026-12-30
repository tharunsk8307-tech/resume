package studio.ai.skillvex.webview

import android.Manifest
import android.app.DownloadManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.webkit.CookieManager
import android.webkit.MimeTypeMap
import android.webkit.URLUtil
import android.widget.Toast
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import studio.ai.skillvex.R
import java.io.File
import java.io.FileOutputStream

object DownloadHelper {
    private const val CHANNEL_ID = "skillvex_downloads"
    private const val MAX_BASE64_BYTES = 25 * 1024 * 1024 // 25 MB safety cap

    fun ensureNotificationChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (manager.getNotificationChannel(CHANNEL_ID) == null) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    context.getString(R.string.download_channel_name),
                    NotificationManager.IMPORTANCE_DEFAULT,
                ).apply {
                    description = context.getString(R.string.download_channel_desc)
                }
                manager.createNotificationChannel(channel)
            }
        }
    }

    fun enqueueHttpDownload(
        context: Context,
        url: String,
        userAgent: String,
        contentDisposition: String?,
        mimeType: String?,
    ) {
        val safeMime = resolveMimeType(mimeType, url)
        val fileName = sanitizeFileName(URLUtil.guessFileName(url, contentDisposition, safeMime))

        try {
            val request = DownloadManager.Request(Uri.parse(url)).apply {
                setMimeType(safeMime)
                val cookies = CookieManager.getInstance().getCookie(url)
                if (!cookies.isNullOrBlank()) {
                    addRequestHeader("Cookie", cookies)
                }
                addRequestHeader("User-Agent", userAgent)
                setTitle(fileName)
                setDescription("Downloading from Skillvex")
                setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
            }
            val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            dm.enqueue(request)
            Toast.makeText(context, "Downloading $fileName…", Toast.LENGTH_SHORT).show()
        } catch (e: Exception) {
            Toast.makeText(context, "Download failed: ${e.localizedMessage}", Toast.LENGTH_LONG).show()
        }
    }

    fun saveDataUrl(context: Context, dataUrl: String, suggestedName: String?, fallbackMime: String?): Boolean {
        val commaIndex = dataUrl.indexOf(',')
        if (commaIndex <= 0) return false

        val header = dataUrl.substring(5, commaIndex) // strip "data:"
        val payload = dataUrl.substring(commaIndex + 1)
        val isBase64 = header.endsWith(";base64", ignoreCase = true)
        val mimeFromHeader = header.substringBefore(';').ifBlank { fallbackMime ?: "application/octet-stream" }

        val bytes = try {
            if (isBase64) Base64.decode(payload, Base64.DEFAULT) else Uri.decode(payload).toByteArray(Charsets.UTF_8)
        } catch (_: IllegalArgumentException) {
            return false
        }

        return saveBytesToDownloads(context, bytes, suggestedName, mimeFromHeader)
    }

    fun saveBase64File(
        context: Context,
        base64Data: String,
        suggestedName: String?,
        mimeType: String?,
    ): Boolean {
        if (base64Data.length > (MAX_BASE64_BYTES * 4L) / 3L) {
            Toast.makeText(context, "File is too large to save (max 25 MB).", Toast.LENGTH_LONG).show()
            return false
        }
        val cleanPayload = if (base64Data.contains(",")) {
            base64Data.substringAfter(",")
        } else {
            base64Data
        }
        val bytes = try {
            Base64.decode(cleanPayload, Base64.DEFAULT)
        } catch (_: IllegalArgumentException) {
            return false
        }
        return saveBytesToDownloads(context, bytes, suggestedName, mimeType ?: "application/octet-stream")
    }

    private fun saveBytesToDownloads(
        context: Context,
        bytes: ByteArray,
        suggestedName: String?,
        rawMime: String,
    ): Boolean {
        if (bytes.isEmpty() || bytes.size > MAX_BASE64_BYTES) return false

        val mime = rawMime.ifBlank { "application/octet-stream" }
        val ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime) ?: "pdf"
        val baseName = sanitizeFileName(
            suggestedName?.takeIf { it.isNotBlank() } ?: "skillvex-document-${System.currentTimeMillis()}.$ext"
        )
        val fileName = if (baseName.contains('.')) baseName else "$baseName.$ext"

        return try {
            val savedUri: Uri? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, fileName)
                    put(MediaStore.Downloads.MIME_TYPE, mime)
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    put(MediaStore.Downloads.IS_PENDING, 1)
                }
                val resolver = context.contentResolver
                val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    ?: return false
                resolver.openOutputStream(uri)?.use { out ->
                    out.write(bytes)
                    out.flush()
                }
                values.clear()
                values.put(MediaStore.Downloads.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
                uri
            } else {
                val downloadsDir =
                    Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                if (!downloadsDir.exists()) downloadsDir.mkdirs()
                val outFile = uniqueFile(downloadsDir, fileName)
                FileOutputStream(outFile).use { out ->
                    out.write(bytes)
                    out.flush()
                }
                FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", outFile)
            }

            if (savedUri != null) {
                showDownloadCompleteNotification(context, fileName, mime, savedUri)
                Toast.makeText(context, "Saved $fileName to Downloads", Toast.LENGTH_SHORT).show()
                true
            } else {
                false
            }
        } catch (e: Exception) {
            Toast.makeText(context, "Could not save file: ${e.localizedMessage}", Toast.LENGTH_LONG).show()
            false
        }
    }

    private fun showDownloadCompleteNotification(
        context: Context,
        fileName: String,
        mimeType: String,
        fileUri: Uri,
    ) {
        ensureNotificationChannel(context)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return
        }

        val viewIntent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(fileUri, mimeType)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            fileName.hashCode(),
            viewIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setContentTitle("Download complete")
            .setContentText(fileName)
            .setContentIntent(pendingIntent)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .build()

        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.notify(fileName.hashCode(), notification)
    }

    private fun resolveMimeType(mimeType: String?, url: String): String {
        if (!mimeType.isNullOrBlank() && mimeType != "application/octet-stream") return mimeType
        val ext = MimeTypeMap.getFileExtensionFromUrl(url)
        return MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext.lowercase())
            ?: "application/octet-stream"
    }

    private fun sanitizeFileName(raw: String): String {
        return raw.replace(Regex("[\\\\/:*?\"<>|\\s]+"), "_")
            .trim('_')
            .take(120)
            .ifBlank { "skillvex-file" }
    }

    private fun uniqueFile(dir: File, name: String): File {
        var candidate = File(dir, name)
        if (!candidate.exists()) return candidate
        val dot = name.lastIndexOf('.')
        val stem = if (dot > 0) name.substring(0, dot) else name
        val ext = if (dot > 0) name.substring(dot) else ""
        var counter = 1
        while (candidate.exists() && counter < 999) {
            candidate = File(dir, "$stem($counter)$ext")
            counter++
        }
        return candidate
    }
}
