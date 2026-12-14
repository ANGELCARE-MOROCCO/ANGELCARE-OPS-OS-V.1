# KidFlix PDF reader R11

One canvas reader now serves desktop, mobile browsers and Android, with no embedded native PDF toolbar or raw-source link in the player. The existing immersive/classroom controller owns fullscreen; page navigation, page rotation, real raster zoom, retry, keyboard focus and EN/FR/AR remain within the shared UI. Existing image, audio, video and sandboxed HTML renderers are retained.

Viewing and exporting revalidate the current published edition, permitted source role, active media and original media identity. Viewing no longer depends on the analytics secret or the newsletter/download budget RPC. Export additionally requires the exact enabled published PDF output and `downloadAllowed`; ambiguous outputs are rejected. No new SQL or activation flag is required.

An authorized download opens a preview, streams and validates the exact export response, reports actual received bytes in a green progress bar, paints the PDF preview, and invokes save automatically. Failed, cancelled, truncated, oversized and non-PDF responses never invoke save. Missing Content-Length produces an honest receiving state instead of a fabricated percentage. Blob URLs and workers are released on close/unmount. Existing 64 MiB document and rendering resource limits remain.

The Documents storefront and the experience files list use the same preview/export flow. APK 1.0.2 (versionCode 3) includes a narrow DownloadManager handler for the exact published PDF export route; it adds no JavaScript bridge or device permission. Old APK versions receive the shared reader after web deployment, but require the APK update to save PDFs. The native handler revalidates the publication on its system transfer; the web UI reports download started, not OS save completion.

Validation commands:

- `npx tsc -p tsconfig.kidflix-pdf-r11.json --pretty false`
- `node --test scripts/verify-kidflix-apk-pdf-r10.test.cjs scripts/verify-kidflix-unified-player-r9.test.cjs scripts/verify-kidflix-universal-presentation-r8.test.cjs scripts/verify-kidflix-immersive-r7.test.mjs`
- `node scripts/kidflix-apk-pdf-r10-browser.cjs`
- `python3 mobile/kidflix-android/scripts/verify_source.py` (from repository root)
- Android workflow: Java unit tests, Android lint, APK/AAB compile.

The browser harness uses the real player, PDF.js engine, preview dialog and production delivery handler, with publication and vault I/O replaced at their boundaries. It verifies desktop, Android, old/new APK and iPhone user agents, EN/FR/AR, canvas pixels, page navigation, zoom, fullscreen, rotation, permission denial, retry, transfer progress, automatic browser download and cancellation. It is not physical Android/iOS certification. Production deployment and the installed APK must be validated separately.
