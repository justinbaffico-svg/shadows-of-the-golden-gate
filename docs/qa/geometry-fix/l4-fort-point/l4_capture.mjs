/**
 * Fort Point look-slice proof stills (B3 items 4, 5, 7 to 10), dev level entry.
 *   node docs/qa/geometry-fix/l4-fort-point/l4_capture.mjs --out <dir> [--only <substr>] [--url http://127.0.0.1:5203]
 * Eye and look are Blender metres (x, y, z up).
 */
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const opt = (n, f) => (process.argv.indexOf(`--${n}`) >= 0 ? process.argv[process.argv.indexOf(`--${n}`) + 1] : f);
const out = resolve(opt("out", "docs/qa/geometry-fix/l4-fort-point/after"));
const only = opt("only", "");
const base = opt("url", "http://127.0.0.1:5203");
const three = ([x, y, z]) => [x, z, -y].map((v) => +v.toFixed(3)).join(",");
const DN = [["day", "laptop"], ["night", "laptop"]];
const ALL = [["day", "laptop"], ["night", "laptop"], ["day", "mobile"]];
// name, zone, eye [x,y,z], look [x,y,z], variants
const D = [["day", "laptop"]];
export const SHOTS = [
  ["hall-grate", "zone_4b_powder_magazine", [0.3, 17.6, 5.22], [0.3, 23.8, 4.9], [["night", "laptop"]]],
  ["hall-kegs", "zone_4b_powder_magazine", [-3.6, 20.2, 5.0], [-5.2, 22.8, 4.3], D],
  ["court-door", "zone_4a_fort_courtyard", [-6.0, -3.0, 1.62], [-6.5, -11.6, 1.2], D],
  ["roof-door", "zone_4c_barbette_roof", [-5.6, 14.6, 12.42], [-6.8, 13.1, 12.0], D],
  ["roof-pier", "zone_4c_barbette_roof", [5.8, 14.7, 12.5], [0.0, -60.0, 20.0], D],
  ["outer-wall", "zone_4a_fort_courtyard", [-14.0, -23.0, 1.7], [-14.0, -18.0, 4.8], D],
  ["outer-west", "zone_4a_fort_courtyard", [-21.5, 10.0, 1.62], [-18.6, 14.0, 3.5], DN],
  ["pier-north", "zone_4a_fort_courtyard", [-6.0, 33.0, 1.7], [0.0, 80.0, 6.0], D],
  ["gallery", "zone_4d_counterscarp_gallery", [-5.2, 24.6, -0.78], [7.0, 24.6, -1.2], D],
];
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on("pageerror", (e) => console.log("pageerror", e.message));
for (const [name, zone, eye, look, variants] of SHOTS) {
  if (only && !name.includes(only)) continue;
  for (const [time, tier] of variants) {
    const params = new URLSearchParams({ level: "level_4_fort_point", zone, tier, time, hud: "0", eye: three(eye), look: three(look) });
    await page.goto(`${base}/?${params}`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__sotggCapture?.ready === true, null, { timeout: 180_000 });
    const info = await page.evaluate(() => window.__sotggCapture);
    const file = `${name}-${time}${tier === "laptop" ? "" : `-${tier}`}.jpg`;
    await page.locator("canvas").first().screenshot({ path: resolve(out, file), type: "jpeg", quality: 78 });
    console.log(file, JSON.stringify({ triangles: info.triangles, calls: info.calls ?? info.drawCalls }));
  }
}
await browser.close();
