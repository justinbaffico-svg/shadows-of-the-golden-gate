/**
 * Single switch for player-hidden developer UI: the QA "Test case files" checkpoints on the
 * title screen and the "Navigation diagnostics" block in Settings.
 *
 * On when running the dev server (`import.meta.env.DEV`) or when the page URL carries `?debug`
 * or `?dev` (e.g. `https://host/?debug`). Production builds show neither by default.
 */
export function devToolsEnabled(): boolean {
  if (import.meta.env.DEV) return true;
  const search = typeof globalThis.location === "undefined" ? "" : globalThis.location.search;
  const params = new URLSearchParams(search);
  return params.has("debug") || params.has("dev");
}
