/** Re-take single stills from shots.json by zone, shot and time, waiting two seconds after ready.
 *  node docs/qa/geometry-fix/l3-wharf/l3_retake.mjs <zoneSubstring> <shot> <time> [--tier laptop] */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const [zoneSub, shotName, time] = process.argv.slice(2, 5);
const dir = resolve("docs/qa/geometry-fix/l3-wharf/after");
const shots = JSON.parse(await readFile(resolve(dir, "shots.json"), "utf8")).shots;
const s = shots.find((x) => x.levelId === "level_3_wharf" && x.zoneId.includes(zoneSub) && x.shot === shotName && x.time === time);
if (!s) throw new Error("no such shot");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const params = new URLSearchParams({ level: s.levelId, tier: "laptop", zone: s.zoneId, time: s.time, eye: s.eye.join(","), look: s.look.join(","), hud: "0" });
await page.goto(`http://127.0.0.1:5201/?${params}`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__sotggCapture?.ready === true, null, { timeout: 180_000 });
await page.waitForTimeout(2500);
await page.locator("canvas").first().screenshot({ path: resolve(dir, s.file.replace("level_3_wharf/", "level_3_wharf/")), type: "jpeg", quality: 80 });
console.log("saved", s.file);
await browser.close();
