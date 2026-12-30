# Skillvex Android App (Kotlin + Jetpack Compose)

Native Android wrapper for **`https://skillvex.ai.studio`** built with Kotlin, Jetpack Compose, and Material 3.

## Download the APK from GitHub Actions (No Android Studio Needed)

1. Push this repository to GitHub on the **`main`** branch.
2. Open your repository on GitHub and click the **Actions** tab at the top.
3. Click the **Build Skillvex Android APK** workflow on the left.
   - It runs automatically on every push to `main`.
   - To run it manually anytime, click **Run workflow** → **Run workflow**.
4. Wait for the run to turn green (about 2–4 minutes), then click on that workflow run.
5. Scroll down to **Artifacts** and click **`skillvex-apk`** to download the `.zip` file.
6. Unzip it on your phone (or computer and transfer it) to get **`app-debug.apk`**.
7. Open `app-debug.apk` on your Android phone (Android 8.0+) and allow **Install unknown apps** if prompted.

## Features Included
- Full-screen Jetpack Compose `WebView` loading **`https://skillvex.ai.studio`**
- Persistent JavaScript, DOM Storage (`localStorage`/`sessionStorage`), and cookies (`CookieManager.flush()` on pause, stop, and dispose)
- File upload picker (`PDF`, `DOC`, `DOCX`, images) with multi-select support for resumes
- File downloads for `https://`, `blob:`, and `data:` URLs saved into **Downloads** with a completion notification (tap to open)
- Android Back button navigates back through WebView history and shows an exit confirmation dialog on the first page
- Clean vector **"S"** adaptive launcher icon (replace anytime via `res/drawable/ic_launcher_foreground.xml` or Android Studio **Image Asset** wizard)
- Branded splash screen with **Skillvex** name, slim top loading progress bar, and top-only pull-to-refresh (`webView.scrollY == 0`)
- Friendly **No internet connection** screen with **Retry** button and automatic reload when back online
- External links open in Chrome Custom Tabs; `mailto:` and `tel:` open in the matching external app; `skillvex.ai.studio` pages stay inside the app
- Minimal permissions only:
  - `INTERNET`
  - `ACCESS_NETWORK_STATE`
  - `POST_NOTIFICATIONS` (Android 13+ runtime prompt only on download)
  - `WRITE_EXTERNAL_STORAGE` capped at `maxSdkVersion="28"` (Android 8–9 only; Android 10+ uses `MediaStore.Downloads` with zero storage permission)

## Google Sign-In Note (No User-Agent Spoofing)
This app intentionally **does not fake or spoof the WebView User-Agent**. Google blocks embedded WebView OAuth requests (`403 disallowed_useragent`), while Skillvex's email/password login works directly inside the app.

To enable Google Sign-In properly, pick one of these two options:

### Option A (Recommended): Native Google Sign-In (Credential Manager)
1. Register Android app **`studio.ai.skillvex`** and your debug/release **SHA-1 / SHA-256** fingerprints in Firebase / Google Cloud Console.
2. Add `androidx.credentials:credentials`, `androidx.credentials:credentials-play-services-auth`, and `com.google.android.libraries.identity.googleid:googleid`.
3. Trigger native Google Sign-In from a JS bridge scoped to `skillvex.ai.studio`, send the Google ID token to your backend to verify, and return a short-lived session token to sign the WebView in.

### Option B: Browser-Based OAuth (Chrome Custom Tabs + App Links)
1. Host `https://skillvex.ai.studio/.well-known/assetlinks.json` with your package name and SHA-256 fingerprint, plus a callback route returning a one-time code.
2. Add an `autoVerify="true"` `<intent-filter>` in `AndroidManifest.xml`, launch sign-in in `CustomTabsIntent`, catch the redirect back into the app, and load it in the WebView.

## Building Locally (Optional)
Open the `android-webview/` folder in **Android Studio**, let Gradle sync, and run or build via **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
