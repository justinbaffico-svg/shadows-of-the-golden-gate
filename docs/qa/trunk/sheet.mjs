/**
 * Tiles the trunk stills into docs/qa/trunk/contact-sheet.jpg: one row per version, columns
 * 3 m day, 3 m night, close day, close night. Run after capture-trunk.mjs.
 *
 *   node docs/qa/trunk/sheet.mjs
 */
import { writeFile, unlink } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const dir = resolve("docs/qa/trunk");
const ROWS = [["before", "laptop"], ["v1", "laptop"], ["after", "laptop"], ["after", "mobile"]];
const COLS = ["3m-day", "3m-night", "close-day", "close-night"];
const cells = [];
for (const [label, tier] of ROWS) {
  for (const col of COLS) {
    const file = resolve(dir, `${label}-${col}-${tier}.jpg`);
    if (!existsSync(file)) continue;
    cells.push(`<figure><img src="${pathToFileURL(file)}"><figcaption>${label} ${tier} ${col}</figcaption></figure>`);
  }
}
const html = `<!doctype html><style>body{margin:0;background:#111;width:1600px;display:grid;grid-template-columns:repeat(4,400px)}
figure{margin:0;position:relative;width:400px;height:250px}img{width:400px;height:250px;display:block}
figcaption{position:absolute;left:0;top:0;font:bold 12px monospace;color:#fff;background:#000a;padding:2px 5px}</style>${cells.join("")}`;
const htmlPath = resolve(dir, ".sheet.html");
await writeFile(htmlPath, html);
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 250 * Math.ceil(cells.length / 4) } });
await page.goto(pathToFileURL(htmlPath).href);
await page.waitForFunction(() => [...document.images].every((img) => img.complete));
await page.screenshot({ path: resolve(dir, "contact-sheet.jpg"), type: "jpeg", quality: 82 });
await browser.close();
await unlink(htmlPath);
console.log(`contact sheet: ${cells.length} stills`);
