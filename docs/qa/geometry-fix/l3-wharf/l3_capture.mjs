/**
 * Wharf look slice stills through the dev level entry. Eye and look are in Blender metres (x, y, z up).
 *
 *   npx vite --port 5201 --strictPort            # other terminal
 *   node docs/qa/geometry-fix/l3-wharf/l3_capture.mjs [--only <substring>] [--out <dir>] [--tier laptop]
 *
 * The street set (`st-*`) is the headline: near, mid and far, day and night, at eye height. Zone sets
 * (`cc-*` cable car, `vault-*`, `arc-*`, `chn-*`) are the B1 items that are not the street.
 */
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const opt = (n, f) => (process.argv.indexOf(`--${n}`) >= 0 ? process.argv[process.argv.indexOf(`--${n}`) + 1] : f);
const out = resolve(opt("out", "docs/qa/geometry-fix/l3-wharf/after"));
const only = opt("only", "");
const tierOpt = opt("tier", "laptop");
const base = opt("url", "http://127.0.0.1:5201");
const three = ([x, y, z]) => [x, z, -y].map((v) => +v.toFixed(3)).join(",");

const DN = ["day", "night"];
const D = ["day"];
/** name, zone, eye (x, y, z), look (x, y, z), times */
export const SHOTS = [
  // the shopfront street (south side, wall plane y = -7), eye height on the sidewalk (0.15 + 1.62)
  ["st-near-w1", "zone_3a_cable_turnaround", [-14, -1.5, 1.62], [-14, -7, 2.2], DN],
  ["st-near-w1b", "zone_3a_cable_turnaround", [-13, -1.5, 1.62], [-14, -7, 2.2], D],
  ["st-near-e1", "zone_3a_cable_turnaround", [12, -1.5, 1.62], [12, -7, 2.4], DN],
  ["st-mid-w", "zone_3a_cable_turnaround", [-8, 1.5, 1.62], [-16, -7, 3.2], DN],
  ["st-mid-e", "zone_3a_cable_turnaround", [8, 1.5, 1.62], [14, -7, 3.2], DN],
  ["st-far-w", "zone_3a_cable_turnaround", [4, 2.5, 1.62], [-26, -7, 3.2], DN],
  ["st-far-e", "zone_3a_cable_turnaround", [-4, 2.5, 1.62], [22, -7, 3.2], DN],
  ["st-plaza-side", "zone_3a_cable_turnaround", [0, -1, 1.62], [-7, -3, 4.0], DN],
  ["st-hill", "zone_3a_cable_turnaround", [0, -7.4, 1.77], [0, -30, 3.5], DN],
  // cable car
  ["cc-wide", "zone_3a_cable_turnaround", [-6.5, -4.5, 1.62], [0, 0, 1.6], DN],
  ["cc-side", "zone_3a_cable_turnaround", [3.4, -3.4, 1.62], [0, 0, 1.6], D],
  // pier sheds, boardwalk
  ["pier-junction", "zone_3b_pier43_boardwalk", [-9.5, 19.5, 1.62], [-12.0, 22.5, 1.0], D],
  ["pier-wide", "zone_3b_pier43_boardwalk", [0, 14, 1.62], [0, 30, 2.0], DN],
  ["pier-chandlery", "zone_3b_pier43_boardwalk", [4, 17, 1.62], [18, 18, 2.4], DN],
  // interiors
  ["arc-wide", "zone_3c_penny_arcade", [-14.0, 18.7, 1.8], [-30, 18.7, 1.7], DN],
  ["arc-win", "zone_3c_penny_arcade", [-22, 14.0, 1.8], [-22, 10, 3.5], DN],
  ["chn-wide", "zone_3d_chandlery_office", [13.2, 18.8, 2.15], [23, 15, 1.4], DN],
  ["chn-sight", "zone_3d_chandlery_office", [24, 12, 2.15], [14, 20, 1.2], D],
  ["vault-wide", "zone_3e_cable_sheave_vault", [6.2, 4.0, -1.35], [14, 5, -2.2], DN],
  ["vault-cross", "zone_3e_cable_sheave_vault", [10.2, 2.2, -1.4], [10.2, -0.6, -1.9], DN],
  ["vault-floor", "zone_3e_cable_sheave_vault", [5, 9, -1.4], [9, 4, -3.0], D],
];

if (import.meta.url === `file://${process.argv[1]}`) {
  await mkdir(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  const names = only ? only.split(",") : [];
  for (const [name, zone, eye, look, times] of SHOTS) {
    if (names.length && !names.some((n) => name.includes(n))) continue;
    for (const time of times) {
      const params = new URLSearchParams({ level: "level_3_wharf", zone, tier: tierOpt, time, hud: "0", eye: three(eye), look: three(look) });
      await page.goto(`${base}/?${params}`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.__sotggCapture?.ready === true, null, { timeout: 180_000 });
      const info = await page.evaluate(() => window.__sotggCapture);
      const file = `${name}-${time}${tierOpt === "laptop" ? "" : `-${tierOpt}`}.jpg`;
      await page.locator("canvas").first().screenshot({ path: resolve(out, file), type: "jpeg", quality: 80 });
      console.log(file, JSON.stringify({ triangles: info.triangles, calls: info.calls ?? info.drawCalls }));
    }
  }
  await browser.close();
}
