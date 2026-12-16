/**
 * Travel trunk stills (guest bedroom, zone_1c): the same four cameras before and after the remodel.
 *
 *   npx vite --port 5314 --strictPort        # in another terminal
 *   node docs/qa/trunk/capture-trunk.mjs <label> [--tier laptop|mobile]
 *
 * Writes docs/qa/trunk/<label>-<shot>-<tier>.jpg (3 m and close-up, day and night).
 */
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const label = process.argv[2] || "after";
const tierIndex = process.argv.indexOf("--tier");
const tier = tierIndex >= 0 ? process.argv[tierIndex + 1] : "laptop";
const baseUrl = "http://localhost:5314";
const outDir = resolve("docs/qa/trunk");
// trunk centre in level (three.js) coordinates: (2.0, 3.96, 8.89)
const SHOTS = [
  { name: "3m", eye: [4.55, 5.5, 10.4], look: [2.0, 4.2, 8.89] },
  { name: "close", eye: [3.2, 4.95, 9.75], look: [2.0, 4.22, 8.89] },
];
const TIMES = ["day", "night"];

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
for (const shot of SHOTS) {
  for (const time of TIMES) {
    const page = await context.newPage();
    const params = new URLSearchParams({
      level: "level_1_hawthorne_house", tier, zone: "zone_1c_guest_bedroom", time,
      eye: shot.eye.join(","), look: shot.look.join(","), hud: "0",
    });
    await page.goto(`${baseUrl}/?${params}`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__sotggCapture?.ready === true, null, { timeout: 180_000 });
    const info = await page.evaluate(() => window.__sotggCapture);
    const file = resolve(outDir, `${label}-${shot.name}-${time}-${tier}.jpg`);
    await page.locator("canvas").first().screenshot({ path: file, type: "jpeg", quality: 80 });
    console.log(`ok ${file} ${info.triangles} tris / ${info.calls} draws`);
    await page.close();
  }
}
await browser.close();
