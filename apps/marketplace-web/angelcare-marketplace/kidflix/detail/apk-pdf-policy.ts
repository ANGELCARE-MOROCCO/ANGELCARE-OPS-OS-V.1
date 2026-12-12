/** Rendering selector, not an authentication or access-control signal. */
export const APK_PDF_MARKER = /(?:^|\s)KidFlixAPK\/1(?:\.\d+){0,2}(?=\s|$)/;
export function usesApkPdfCompatibility(userAgent: string): boolean {
  return /Android/i.test(userAgent) && APK_PDF_MARKER.test(userAgent);
}
export const PDF_RUNTIME = "/api/kidflix/pdf-runtime/4.10.38/";
