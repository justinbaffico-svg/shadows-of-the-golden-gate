/**
 * Extra Alcatraz stills for the look build (docs/11 B4): cameras the automatic audit set does not cover
 * (vault door at night, whitewash, cells, Broadway floor, powerhouse hall, cellhouse door, shore and rock).
 *
 *   npx vite --port 5204 --strictPort            # other terminal
 *   node docs/qa/geometry-fix/l7-alcatraz/extra-shots.mjs <outDir> [baseUrl] [name substring]
 *
 * Cameras are written in Blender axes (+X east, +Y north, +Z up) and converted to three.js (x, z, -y).
 */
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const out = resolve(process.argv[2]);
const base = process.argv[3] ?? "http://127.0.0.1:5204";
await mkdir(out, { recursive: true });
const XC = -32, YC = 66, ZT = 9, VY = YC + 15.8, ZV = 3.5;
const T = (p) => [p[0], p[2], -p[1]];
// [name, zone, time, blender eye, blender look]
const shots = [
  ["x1-vault-door-night", "zone_7c_brick_citadel_vault", "night", [XC, VY + 3.5, ZV + 1.7], [XC, VY + 8.6, ZV + 2.6]],
  ["x2-vault-door-day", "zone_7c_brick_citadel_vault", "day", [XC, VY + 3.5, ZV + 1.7], [XC, VY + 8.6, ZV + 2.6]],
  ["x3-vault-whitewash-night", "zone_7c_brick_citadel_vault", "night", [XC + 2.5, VY - 3, ZV + 1.6], [XC - 3.8, VY - 1, ZV + 1.0]],
  ["x4-cells-night", "zone_7b_cellhouse_broadway", "night", [XC + 0.6, YC - 4.0, ZT + 1.6], [XC - 4.0, YC - 2.0, ZT + 1.2]],
  ["x5-cells-upper-night", "zone_7b_cellhouse_broadway", "night", [XC, YC - 8, ZT + 1.6], [XC + 3.5, YC - 2.0, ZT + 3.6]],
  ["x6-broadway-floor-night", "zone_7b_cellhouse_broadway", "night", [XC, YC - 11, ZT + 1.62], [XC, YC + 6, ZT + 0.2]],
  ["x7-hall-night", "zone_7a_alcatraz_powerhouse", "night", [-2.0, 0.6, 1.7], [2.0, 7.0, 2.0]],
  ["x8-hall-west-night", "zone_7a_alcatraz_powerhouse", "night", [2.0, 2.0, 1.7], [-8.0, 3.0, 1.6]],
  ["x9-hall-day", "zone_7a_alcatraz_powerhouse", "day", [-2.0, 0.6, 1.7], [2.0, 7.0, 2.0]],
  ["x10-door-forecourt-night", "zone_7a_alcatraz_powerhouse", "night", [XC + 1, YC - 20.5, ZT + 1.62], [XC, YC - 14.7, ZT + 1.5]],
  ["x11-shore-day", "zone_7a_alcatraz_powerhouse", "day", [-6, -9.5, 1.7], [-30, 12, 0.5]],
  ["x12-rock-day", "zone_7a_alcatraz_powerhouse", "day", [-15, 15, 4.2], [-34, 22, 4.0]],
];
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
for (const [name, zone, time, eye, look] of shots) {
  if (process.argv[4] && !name.includes(process.argv[4])) continue;
  const page = await ctx.newPage();
  const params = new URLSearchParams({ level: "level_7_alcatraz", tier: "laptop", zone, time, eye: T(eye).join(","), look: T(look).join(","), hud: "0" });
  await page.goto(`${base}/?${params}`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__sotggCapture?.ready === true, null, { timeout: 180000 });
  await page.locator("canvas").first().screenshot({ path: resolve(out, name + ".jpg"), type: "jpeg", quality: 72 });
  console.log("ok", name);
  await page.close();
}
await browser.close();
