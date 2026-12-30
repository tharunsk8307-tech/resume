# Skillvex Android Wrapper (Kotlin + Jetpack Compose)

Open the `android-webview/` folder in **Android Studio (Ladybug or newer)**, let Gradle sync, and run on any Android 7.0+ (API 24+) device or emulator.

## Features Included
- Full-screen Jetpack Compose `WebView` pointing to `https://skillvex.ai.studio`
- Persistent JavaScript, DOM Storage (`localStorage`/`sessionStorage`), and cookies (`CookieManager.flush()` on pause/stop/dispose)
- File upload chooser (`PDF`, `DOC`, `DOCX`, images) with multi-select support
- Downloads for standard `https://`, `blob:`, and `data:` URLs saved into **Downloads**, with completion notifications and tap-to-open support
- Android Back button navigates WebView history and shows an exit confirmation dialog on the first page
- Branded Android 12+ splash screen + Compose fade-out splash with **Skillvex** name and loading bar
- Pull-to-refresh that triggers **only** when scrolled to the very top (`webView.scrollY == 0`)
- Friendly **No internet connection** screen with **Retry** button and automatic recovery
- External links open in Chrome Custom Tabs; `mailto:` / `tel:` open in the matching system app
- Clean vector `"S"` adaptive launcher icon (`res/drawable/ic_launcher_foreground.xml` — replace anytime via Android Studio **Image Asset** wizard)
- Minimal permissions only: `INTERNET`, `ACCESS_NETWORK_STATE`, `POST_NOTIFICATIONS` (Android 13+ runtime prompt only on download), and `WRITE_EXTERNAL_STORAGE` capped at `maxSdkVersion="28"` (Android 9 and below)

## Important: Making Google Sign-In Work (No User-Agent Spoofing)
This app intentionally **does not spoof the WebView User-Agent**. Google blocks embedded WebView OAuth requests (`403 disallowed_useragent`), while Skillvex's email/password sign-in already works inside the WebView.

To support **Google Sign-In**, choose one of these two compliant paths:

### Option A (Recommended): Native Google Sign-In (Credential Manager) + Backend Token Exchange
1. **Firebase / Google Cloud Console**: Register the Android app (`studio.ai.skillvex`) with your debug and release **SHA-1 / SHA-256** fingerprints.
2. **Android app**: Add `androidx.credentials:credentials`, `androidx.credentials:credentials-play-services-auth`, and `com.google.android.libraries.identity.googleid:googleid`, and trigger `CredentialManager.getCredential()` when the user taps **Continue with Google** (via a `@JavascriptInterface` bridge scoped to `skillvex.ai.studio`).
3. **Web app backend**: Verify the Google ID token on the server and return a short-lived single-use session token (or Firebase custom token) that the WebView exchanges to sign the user in.

### Option B: Browser-Based OAuth (Chrome Custom Tabs + App Links)
1. **Web app**: Host `https://skillvex.ai.studio/.well-known/assetlinks.json` with your app package name and SHA-256 fingerprint, and add a redirect callback route (e.g., `/auth/mobile-callback`) that returns a one-time auth code.
2. **Android app**: Add an `autoVerify="true"` `<intent-filter>` for that callback URL in `AndroidManifest.xml`, launch Google Sign-In inside `CustomTabsIntent`, catch the deep link back into `MainActivity`, and load the callback URL in the WebView to complete login with persisted cookies.
