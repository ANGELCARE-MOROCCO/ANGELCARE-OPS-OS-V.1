# KidFlix Android R1.0.0

Native restricted Android WebView, adapted from CareLink R1.4. Home: https://my.angelcarehub.com/kidflix. Package com.angelcare.kidflix; minimum Android 7 (API 24); target/compile 36. No new domain, no DB, no requested runtime device permissions; Internet is the only permission declared by the app. AndroidX may declare its internal signature-level receiver permission. Modern Android gesture back and legacy back keys use the AndroidX dispatcher. Existing KidFlix R2 brand image is reused for the launcher and loading view. FR/EN/AR native messages follow device language; website locale remains controlled by the website.

## Build and release
The independent build-kidflix-android.yml workflow compiles APK/AAB, runs URL/TLS tests and lint, inspects the manifest and uploads an explicitly debug-signed QA APK under com.angelcare.kidflix.debug. Never distribute QA as a production APK. Release signing requires the permanent KidFlix PKCS12 key and its matching public certificate association. CareLink and Marketplace signing identities are not reused.

One-time authorized workstation bootstrap: bash mobile/kidflix-android/scripts/bootstrap_release.sh (JDK, openssl, Python 3, gh authenticated with repository administration access). It creates or reuses the local key, refuses certificate rotation, configures dedicated environment secrets and variable, extends the existing assetlinks.json without removing the Marketplace association, and pushes the signing trigger. Back up the entire private key directory offline, including password; never commit it. GitHub environment protection, if configured, remains in force. On subsequent releases increment versionCode and versionName; use the same key. Workflow dispatch is available after workflow exists on the default branch; alternatively use the explicit authorized push message.

Release artifact contains KidFlix-R1.0.0-release.apk, AAB, SHA256SUMS.txt, both certificate reports and source revision. APK verified with apksigner, AAB with jarsigner and keytool. APK sideloading may still require Android installation-source permission. Google Play distribution and Android developer verification are separate from APK signing.

## Acceptance
- Install QA on a real Android phone/tablet; launch existing URL and localized pages.
- Test current experiences, flashcards, portrait/landscape, HTML and video fullscreen, native back, rotation, relaunch, cookies and local storage.
- Verify links outside /kidflix never become a displayed main frame; test redirects and external App Links, unsafe paths, popups and downloads.
- Test offline/online retry, HTTP error, renderer restart and certificate rejection.
- Confirm allowed media/CDN requests, no native camera/microphone/location/files/notifications.
- After permanent signing and Marketplace deployment, check the live /.well-known/assetlinks.json has BOTH package associations. Verify on Android 12+: adb shell pm verify-app-links --re-verify com.angelcare.kidflix; adb shell pm get-app-links com.angelcare.kidflix. Install release, verify its certificate, and test update using same signer.
- Native path isolation is not a replacement for server-side access controls or child privacy/content review. No promise of offline content, OS developer verification, or Play approval from this wrapper alone.

## Windows / Dell PowerShell
Run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File mobile/kidflix-android/scripts/bootstrap_release.ps1` from an authenticated Windows workstation with GitHub CLI and Java keytool. The script uses a restricted local ACL, stdin-based secret uploads, refuses certificate rotation, and preserves the current domain associations. No Bash or WSL required. Existing signing environment protections are preserved; physical installation and deployed domain verification are separate.
