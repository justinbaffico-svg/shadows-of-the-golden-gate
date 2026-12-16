// Screenshots only the composed art layer (no routes, pins or captions) at 1600x900 for each
// reveal state, so the all-unlocked render can be diffed against the full colour webp.
// Usage: node docs/qa/transit-map/implemented/art-only.mjs [port]
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const port = process.argv[2] ?? "5311";
const outDir = join(dirname(fileURLToPath(import.meta.url)), "art-only");
import { mkdirSync } from "node:fs";
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
for (const state of ["start", "mid", "all"]) {
  await page.goto(`http://localhost:${port}/docs/qa/transit-map/implemented/harness.html?state=${state}&throwback=1`);
  await page.waitForSelector("[data-testid=transit-map-art] image");
  await page.waitForTimeout(1500);
  await page.addStyleTag({
    content: ".nd-sf-transit-map > :not(svg:first-of-type):not(style){display:none !important}.nd-sf-transit-map > svg:nth-of-type(2){display:none !important}",
  });
  await page.screenshot({ path: join(outDir, `${state}.png`) });
  console.log("art-only", state);
}
await browser.close();
