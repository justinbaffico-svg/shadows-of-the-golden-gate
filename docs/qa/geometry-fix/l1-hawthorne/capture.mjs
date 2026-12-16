/**
 * L1 Hawthorne House look slice: extra eye-height stills through the dev level entry (the 40 audit
 * stills of the five zones are shot by scripts/qa-geometry-captures.mjs, the same camera positions
 * as before and after).
 *
 *   npx vite --port 5208 --strictPort
 *   node docs/qa/geometry-fix/l1-hawthorne/capture.mjs --out docs/qa/geometry-fix/l1-hawthorne/after-extra [--url http://127.0.0.1:5208] [--only x03] [--tier mobile]
 *
 * Feet are Blender (x, y, z up) metres, eye = feet + 1.62 m. Writes <out>/<name>-<time>.jpg.
 */
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const opt = (n, f) => (process.argv.indexOf(`--${n}`) >= 0 ? process.argv[process.argv.indexOf(`--${n}`) + 1] : f);
const out = resolve(opt("out", "docs/qa/geometry-fix/l1-hawthorne/after-extra"));
const only = opt("only", "");
const tier = opt("tier", "laptop");
const base = opt("url", "http://127.0.0.1:5208");
const LEVEL = "level_1_hawthorne_house";
const EYE = 1.62;
const three = ([x, y, z]) => [x, z, -y].map((v) => +v.toFixed(3));
const WALK = -1.44;
const ROAD = -1.59;
const DN = ["day", "night"];

/** name, zone, feet, look (Blender), times */
const EXTRA = [
  ["x01-far-houses", "zone_1a_parlor", [0.0, 15.0, ROAD], [0.0, 27.2, 3.2], DN],
  ["x02-street-west", "zone_1a_parlor", [-13.0, 11.4, WALK], [4.0, 6.0, 1.6], DN],
  ["x03-porch", "zone_1a_parlor", [6.0, 12.0, WALK], [6.0, 5.0, 1.2], DN],
  ["x04-back-yard", "zone_1a_parlor", [0.0, -17.0, WALK], [0.0, -4.0, 3.0], DN],
  ["x05-street-trees", "zone_1a_parlor", [3.0, 14.0, ROAD], [-6.0, 22.4, 3.2], DN],
  ["x06-garden-lawn", "zone_1a_parlor", [-6.0, 8.6, WALK], [-6.0, 4.0, 0.6], DN],
  ["x07-side-alley", "zone_1a_parlor", [6.7, -7.0, 0.0], [10.0, -7.0, 1.5], DN],
  ["x08-east-neighbour", "zone_1a_parlor", [13.0, 11.4, WALK], [11.0, 5.0, 2.0], DN],
];

await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on("pageerror", (e) => console.log("pageerror", e.message));
for (const [name, zone, feet, look, times] of EXTRA) {
  if (only && !name.includes(only)) continue;
  for (const time of times) {
    const file = `${name}-${time}${tier === "laptop" ? "" : "-" + tier}.jpg`;
    const eye = three([feet[0], feet[1], feet[2] + EYE]);
    const params = new URLSearchParams({ level: LEVEL, zone, tier, time, hud: "0", eye: eye.join(","), look: three(look).join(",") });
    await page.goto(`${base}/?${params}`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__sotggCapture?.ready === true, null, { timeout: 180_000 });
    const info = await page.evaluate(() => window.__sotggCapture);
    await page.locator("canvas").first().screenshot({ path: resolve(out, file), type: "jpeg", quality: 80 });
    console.log(file, info.triangles, info.calls ?? info.drawCalls);
  }
}
await browser.close();
