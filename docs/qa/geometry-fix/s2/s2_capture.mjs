/**
 * S2 surface material proof stills, through the dev level entry on port 5209.
 * Same eye and look as the audit stills in docs/qa/geometry-audit that show each texture worst
 * (docs/11-geometry-and-look-spec.md, Section B), each at day and night on Laptop, plus Mobile.
 *
 *   npm run dev -- --host 127.0.0.1 --port 5209 --strictPort     # other terminal
 *   node docs/qa/geometry-fix/s2/s2_capture.mjs --out docs/qa/geometry-fix/s2/after [--only <a,b>] [--quick] [--siding-preview] [--no-cutout-fix]
 *
 * Eye and look are three.js metres, copied from docs/qa/geometry-audit/shots.json.
 */
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const opt = (n, f) => (process.argv.indexOf(`--${n}`) >= 0 ? process.argv[process.argv.indexOf(`--${n}`) + 1] : f);
const out = resolve(opt("out", "docs/qa/geometry-fix/s2/after"));
const only = opt("only", "");
const quick = process.argv.includes("--quick"); // day, Laptop only
const sidingPreview = process.argv.includes("--siding-preview");
const noCutoutFix = process.argv.includes("--no-cutout-fix");
const base = opt("url", "http://127.0.0.1:5209");

const ALL = [["day", "laptop"], ["night", "laptop"], ["day", "mobile"]];
const DAY_NIGHT = [["day", "laptop"], ["night", "laptop"]];
/** name (texture, then the audit still it repeats), level, zone, eye, look, variants [time, tier] */
export const SHOTS = [
  ["concrete-2c-bunker-02-sight-a", "level_2_presidio", "zone_2c_plotting_bunker", [5.82, 16.32, -1.15], [21.81, 12.4, 0.4], ALL],
  ["concrete-3e-vault-05-junction", "level_3_wharf", "zone_3e_cable_sheave_vault", [11.13, -1.38, -12.82], [11.13, -2.85, -14.8], ALL],
  ["concrete-7b-broadway-06-door", "level_7_alcatraz", "zone_7b_cellhouse_broadway", [-34.27, 10.62, -53.29], [-32, 10.1, -51.3], DAY_NIGHT],
  ["paintedTimber-3b-boardwalk-05-junction", "level_3_wharf", "zone_3b_pier43_boardwalk", [-10, 1.62, -25.8], [-11.8, 0.15, -25.8], ALL],
  ["paintedTimber-3a-turnaround-02-sight-a", "level_3_wharf", "zone_3a_cable_turnaround", [-34.71, 1.77, -9.2], [25.24, 1.45, 3.96], DAY_NIGHT],
  ["paintedTimber-7a-powerhouse-07-wide", "level_7_alcatraz", "zone_7a_alcatraz_powerhouse", [0.36, 1.62, 6.51], [-19.34, 5.98, -23.65], DAY_NIGHT],
  ["redBrick-4a-courtyard-06-door", "level_4_fort_point", "zone_4a_fort_courtyard", [-2.6, 1.62, -11.7], [-5.6, 1.1, -11.6], ALL],
  ["redBrick-4c-roof-05-junction", "level_4_fort_point", "zone_4c_barbette_roof", [5.88, 12.42, -13.06], [7.4, 10.95, -12], DAY_NIGHT],
  ["redBrick-4b-magazine-06-door", "level_4_fort_point", "zone_4b_powder_magazine", [4.75, 5.22, -13.29], [7.65, 11.9, -12.6], DAY_NIGHT],
  ["rustedSteel-5a2-baths-06-door", "level_5a_lands_end", "zone_5a2_sutro_baths_ruins", [40.6, 1.62, -24.1], [44, 0.74, -24.2], ALL],
  ["rustedSteel-5a2-baths-01-wide", "level_5a_lands_end", "zone_5a2_sutro_baths_ruins", [25.8, 1.62, -31.1], [26.7, 1.3, -28.1], DAY_NIGHT],
  // Cutout normal check (leaf cards at night), audit still 6a_lagoon_pavilion-07-wide-night.jpg.
  ["cutout-6-palace-07-wide", "level_6_palace", "zone_6a_lagoon_pavilion", [-0.2, 1.62, 9.8], [1.3, 1.3, 8.3], [["night", "laptop"]]],
];

if (import.meta.url === `file://${process.argv[1]}`) {
  await mkdir(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  if (noCutoutFix) {
    // "Before" view of the cutout normal fix: strip it from the served module only.
    await page.route(/shared\/materials\.tsx/, async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace("normal *= faceDirection;", "");
      await route.fulfill({ response, body });
    });
  }
  if (sidingPreview) {
    // No level uses `siding` until the kit lists it in PBR_KINDS: serve the paintedTimber slot
    // with the siding function for this page only (nothing on disk changes).
    await page.route(/texture-gen\.ts/, async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(/paintedTimber,(\s*)rug,/, "paintedTimber: siding,$1rug,");
      await route.fulfill({ response, body });
    });
  }
  for (const [name, level, zone, eye, look, variants] of SHOTS) {
    if (only && !only.split(",").some((part) => name.includes(part))) continue;
    for (const [time, tier] of quick ? variants.slice(0, 1) : variants) {
      const params = new URLSearchParams({ level, zone, tier, time, hud: "0", eye: eye.join(","), look: look.join(",") });
      const started = Date.now();
      await page.goto(`${base}/?${params}`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.__sotggCapture?.ready === true, null, { timeout: 240_000 });
      const info = await page.evaluate(() => window.__sotggCapture);
      const file = `${sidingPreview ? "siding-preview-" : ""}${name}-${time}${tier === "laptop" ? "" : `-${tier}`}.jpg`;
      await page.locator("canvas").first().screenshot({ path: resolve(out, file), type: "jpeg", quality: 82 });
      console.log(file, JSON.stringify({ triangles: info.triangles, calls: info.calls, loadMs: Date.now() - started }));
    }
  }
  await browser.close();
}
