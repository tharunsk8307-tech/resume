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

## Google Sign-In (Native Credential Manager — Built In!)
This app intentionally **does not fake or spoof the WebView User-Agent** and does not open an external browser tab. Instead, it uses **Android Credential Manager** natively:

1. Strictly on **`https://skillvex.ai.studio`**, the WebView exposes **`window.SkillvexAndroid.signInWithGoogle()`**.
2. When tapped, the app opens the native Android Google account picker using `serverClientId`:
   `260157544299-gjvqnn2qu9ov2m6vbemd7o8rep3btqt2.apps.googleusercontent.com`
3. After the user picks an account, the app passes the Google ID token back into the WebView via:
   `window.onNativeGoogleToken(idToken)`
4. The web app signs into Firebase using `signInWithCredential(auth, GoogleAuthProvider.credential(idToken))`.

### Fixed Debug Keystore Fingerprint (Add to Firebase Console)
Debug builds (both locally and on GitHub Actions) are signed with the fixed keystore at **`android-webview/app/debug.keystore`** (`alias: androiddebugkey`, `password: android`):
- **Package name:** `studio.ai.skillvex`
- **SHA-1:** `91:B1:92:C7:BF:D4:3E:10:2E:E3:9F:BA:5F:46:34:24:58:6E:01:54`
- **SHA-256:** `B3:D1:8A:19:54:3D:35:D4:38:31:88:F5:C5:02:A6:2A:15:6B:50:1A:60:DE:52:FD:8D:EF:9C:CE:CB:20:F8:A9`

Add an Android app in **Firebase Console → Project settings → Your apps** with package name `studio.ai.skillvex` and paste the **SHA-1** above so native Google Sign-In works across every GitHub Actions build.


## Building Locally (Optional)
Open the `android-webview/` folder in **Android Studio**, let Gradle sync, and run or build via **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
