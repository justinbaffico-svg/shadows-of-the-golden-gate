/**
 * S3 outdoor kit proof stills, through the dev level entry on port 5192.
 * Needs the proof scene installed over level_3_wharf locally (see s3_proof_scene.py).
 *
 *   node docs/qa/geometry-fix/s3/s3_capture.mjs [--only <substring>] [--out <dir>]
 *
 * Eye and look are in Blender metres (x, y, z up); the eye stands at 1.62 m.
 */
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const opt = (n, f) => (process.argv.indexOf(`--${n}`) >= 0 ? process.argv[process.argv.indexOf(`--${n}`) + 1] : f);
const out = resolve(opt("out", "docs/qa/geometry-fix/s3"));
const only = opt("only", "");
const base = opt("url", "http://127.0.0.1:5192");
const EYE = 1.62;
const three = ([x, y, z]) => [x, z, -y].map((v) => +v.toFixed(3)).join(",");

/** name, eye (x, y), look (x, y, z), variants [time, tier] */
const DAY_NIGHT = [["day", "laptop"], ["night", "laptop"]];
const ALL = [["day", "laptop"], ["night", "laptop"], ["day", "mobile"]];
export const SHOTS = [
  ["rock-near", [-27, 9.2], [-27.4, 13.5, 0.9], ALL],
  ["rock-mid", [-30, 4], [-34, 22, 3.2], ALL],
  ["rock-far", [-22, -10], [-36, 22, 3.5], DAY_NIGHT],
  ["rock-wet", [-50, -1], [-51, 8, 0.9], [["day", "laptop"]]],
  ["trees-near", [-2, 9], [1, 15, 3.6], ALL],
  ["trees-mid", [-4, 2], [0, 20, 4.0], ALL],
  ["trees-far", [-10, -12], [0, 24, 4.5], ALL],
  ["hedge-lawn", [-9, 5], [2, 11, 0.6], ALL],
  ["facade-near", [24, 7.2], [24.6, 12, 1.7], ALL],
  ["facade-near-b", [25, 7.2], [24.6, 12, 1.7], [["day", "laptop"]]],
  ["facade-mid", [22, 0], [26, 12, 3.4], ALL],
  ["facade-far", [4, -12], [26, 12, 4.5], ALL],
];

if (import.meta.url === `file://${process.argv[1]}`) {
  await mkdir(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  for (const [name, eye, look, variants] of SHOTS) {
    if (only && !name.includes(only)) continue;
    for (const [time, tier] of variants) {
      const params = new URLSearchParams({
        level: "level_3_wharf", zone: "zone_3a_cable_turnaround", tier, time, hud: "0",
        eye: three([eye[0], eye[1], EYE]), look: three(look),
      });
      await page.goto(`${base}/?${params}`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.__sotggCapture?.ready === true, null, { timeout: 180_000 });
      const info = await page.evaluate(() => window.__sotggCapture);
      const file = `${name}-${time}${tier === "laptop" ? "" : `-${tier}`}.jpg`;
      await page.locator("canvas").first().screenshot({ path: resolve(out, file), type: "jpeg", quality: 80 });
      console.log(file, JSON.stringify({ triangles: info.triangles, calls: info.calls ?? info.drawCalls }));
    }
  }
  await browser.close();
}
