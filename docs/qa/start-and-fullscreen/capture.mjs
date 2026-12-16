/**
 * Stills for the new-case movement step, the title Full Screen button and the Settings row.
 *   npx vite --port 5313 --strictPort
 *   node docs/qa/start-and-fullscreen/capture.mjs [--url http://localhost:5313]
 */
import { mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const here = dirname(fileURLToPath(import.meta.url));
const i = process.argv.indexOf("--url");
const baseUrl = i >= 0 ? process.argv[i + 1] : "http://localhost:5313";
await mkdir(here, { recursive: true });

const SIZES = {
  "1280x720": { viewport: { width: 1280, height: 720 } },
  "390x844": { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};
const browser = await chromium.launch();
const report = {};
for (const [name, opts] of Object.entries(SIZES)) {
  const context = await browser.newContext(opts);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(baseUrl, { waitUntil: "load" });
  await page.getByRole("button", { name: /New Case/ }).waitFor();
  await page.screenshot({ path: resolve(here, `title-menu-${name}.png`) });
  await page.getByRole("button", { name: /New Case/ }).click();
  await page.screenshot({ path: resolve(here, `new-case-difficulty-${name}.png`) });
  await page.getByRole("button", { name: /Amateur Sleuth/ }).click();
  await page.getByRole("button", { name: /Begin Case/ }).waitFor();
  await page.screenshot({ path: resolve(here, `new-case-movement-${name}.png`) });
  const overflow = await page.evaluate(() => {
    const card = document.querySelector(".nd-title__card");
    const r = card?.getBoundingClientRect();
    return {
      docScrollH: document.documentElement.scrollHeight, innerH: innerHeight, cardBottom: r?.bottom,
      cardScrollH: card?.scrollHeight, cardClientH: card?.clientHeight,
      docScrollW: document.documentElement.scrollWidth, innerW: innerWidth,
    };
  });
  await page.getByRole("button", { name: /3D Free Roam/ }).click();
  const pressed = await page.getByRole("button", { name: /3D Free Roam/ }).getAttribute("aria-pressed");
  report[name] = { overflow, freeRoamPressed: pressed, errors };
  await page.screenshot({ path: resolve(here, `new-case-movement-free-selected-${name}.png`) });
  await page.getByRole("button", { name: /Back/ }).click();
  await page.getByRole("button", { name: /Back/ }).click();
  await page.getByRole("button", { name: /Audio & Graphics Settings/ }).click();
  const row = page.locator("label.nd-field", { hasText: "Full screen" });
  report[name].settingsRowCount = await row.count();
  if (report[name].settingsRowCount) await row.scrollIntoViewIfNeeded();
  await page.screenshot({ path: resolve(here, `settings-fullscreen-row-${name}.png`) });
  await context.close();
}
console.log(JSON.stringify(report, null, 1));
await browser.close();
