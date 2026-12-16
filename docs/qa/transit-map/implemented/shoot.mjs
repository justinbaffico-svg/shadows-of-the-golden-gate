// Renders the composed transit map in three reveal states at desktop and phone size.
// Usage: node docs/qa/transit-map/implemented/shoot.mjs [port]   (dev server must be running)
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const port = process.argv[2] ?? "5311";
const outDir = dirname(fileURLToPath(import.meta.url));
const sizes = [
  { name: "1600x900", width: 1600, height: 900 },
  { name: "390x844", width: 390, height: 844 },
];
const states = ["start", "mid", "all"];
const browser = await chromium.launch();
for (const size of sizes) {
  const page = await browser.newPage({ viewport: { width: size.width, height: size.height } });
  for (const state of states) {
    await page.goto(`http://localhost:${port}/docs/qa/transit-map/implemented/harness.html?state=${state}&throwback=1`);
    await page.waitForSelector("[data-testid=transit-map-art] image");
    await page.waitForTimeout(1500);
    await page.screenshot({ path: join(outDir, `${state}-${size.name}.png`) });
    console.log("shot", state, size.name);
  }
  await page.close();
}
await browser.close();
