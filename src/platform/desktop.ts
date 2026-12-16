/**
 * Platform detection for the packaged Electron desktop shell.
 *
 * Returns true when running inside the packaged desktop build (`sotggDesktop.isDesktop === true`
 * or an Electron user agent) and false in regular web browsers / headless SSR.
 */
export function isDesktopShell(): boolean {
  const desktopBridge = (globalThis as { sotggDesktop?: { isDesktop?: unknown } }).sotggDesktop;
  if (desktopBridge?.isDesktop === true) return true;
  const ua = typeof globalThis.navigator === "undefined" ? undefined : globalThis.navigator.userAgent;
  return typeof ua === "string" && ua.includes("Electron");
}
