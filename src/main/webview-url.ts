/**
 * Suwayomi's WebView accepts an initial site in the URL fragment. The fragment
 * stays on the local page (it isn't sent to Suwayomi as an HTTP request path),
 * and avoids making readers retype the source address in the WebView form.
 */
export function webViewEntryUrl(serverOrigin: string, target: URL): string {
  const entry = new URL('/api/v1/webview', serverOrigin)
  entry.hash = target.toString()
  return entry.toString()
}
