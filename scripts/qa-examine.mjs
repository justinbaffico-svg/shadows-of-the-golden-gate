/**
 * Examine overlay stills (docs/12 check E6, with the touch and keyboard halves of E7).
 *
 *   npx vite --port 5262 --strictPort        # in another terminal
 *   node scripts/qa-examine.mjs [--url http://127.0.0.1:5262] [--out docs/qa/phase5-examine]
 *
 * Drives the dev-only harness `/src/ui/examine/qa/index.html` (the real overlay with the test
 * fixtures: one front detail at minZoom 1, one back detail at minZoom 2). Per shape (sheet: a
 * real document plate; cutout: an item without art, so the sigil card) and per viewport
 * (1280x720 with keyboard only, 390x844 with touch only):
 *   01-front, 02-turned-45, 03-back, 04-zoom3-caption.
 * Desktop is driven by keys alone (arrows, F, +, Tab, Enter); mobile by taps alone (on-screen
 * buttons and a tap on the detail). Every still asserts that nothing overflows the viewport
 * and that every control is at least 44 px. Writes the stills, `contact-sheet.jpg` and
 * `report.json` into the output folder, and exits non-zero on any failure.
 */
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const baseUrl = option("url", "http://127.0.0.1:5262");
const outDir = resolve(option("out", "docs/qa/phase5-examine"));
const VIEWPORTS = [
  { id: "desktop", width: 1280, height: 720, touch: false },
  { id: "mobile", width: 390, height: 844, touch: true },
];
const SHAPES = ["sheet", "cutout"];

/** Layout audit: no horizontal or vertical overflow, every control on screen and >= 44 px. */
async function audit(page) {
  return page.evaluate(() => {
    const problems = [];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const doc = document.documentElement;
    if (doc.scrollWidth > vw + 1) problems.push(`page scrollWidth ${doc.scrollWidth} > ${vw}`);
    if (doc.scrollHeight > vh + 1) problems.push(`page scrollHeight ${doc.scrollHeight} > ${vh}`);
    const root = document.querySelector(".nd-examine");
    if (!root) return { problems: ["overlay not mounted"], controls: [] };
    for (const selector of [".nd-examine__header", ".nd-examine__caption", ".nd-examine__controls"]) {
      const element = root.querySelector(selector);
      const rect = element?.getBoundingClientRect();
      if (!rect) problems.push(`${selector} missing`);
      else if (rect.left < -0.5 || rect.top < -0.5 || rect.right > vw + 0.5 || rect.bottom > vh + 0.5) {
        problems.push(`${selector} outside the viewport ${JSON.stringify([rect.left, rect.top, rect.right, rect.bottom].map(Math.round))}`);
      }
      // Children must stay inside their frame. (scrollWidth is not used: the HUD frame's
      // decorative ::before sits at inset -1.5px and always adds 1 to 2 px.)
      if (element && rect) {
        for (const child of element.querySelectorAll("*")) {
          const box = child.getBoundingClientRect();
          if (box.width && (box.left < rect.left - 0.5 || box.right > rect.right + 0.5)) {
            problems.push(`${selector} child ${child.tagName.toLowerCase()} overflows horizontally`);
            break;
          }
        }
      }
    }
    const controls = [...root.querySelectorAll(".nd-examine__controls button")].map((button) => {
      const rect = button.getBoundingClientRect();
      return { label: button.getAttribute("aria-label") || button.textContent.trim(), w: Math.round(rect.width), h: Math.round(rect.height) };
    });
    for (const control of controls) {
      if (control.w < 44 || control.h < 44) problems.push(`control "${control.label}" is ${control.w}x${control.h}`);
    }
    const view = root.querySelector(".nd-examine__object")?.getAttribute("style") ?? "";
    return { problems, controls, face: root.getAttribute("data-face"), transform: view.match(/transform:[^;]+/)?.[0] ?? "" };
  });
}

async function settle(page, ms = 450) {
  await page.waitForTimeout(ms);
}

async function shoot(page, file, report, label, expect) {
  const result = await audit(page);
  const caption = await page.locator(".nd-examine__caption").innerText();
  const checks = [...result.problems];
  if (expect.face && result.face !== expect.face) checks.push(`expected face ${expect.face}, got ${result.face}`);
  if (expect.caption && !caption.includes(expect.caption)) checks.push(`caption "${caption}" lacks "${expect.caption}"`);
  await page.screenshot({ path: resolve(outDir, file), type: "jpeg", quality: 82 });
  report.push({ file, label, face: result.face, transform: result.transform, caption, controls: result.controls, problems: checks });
  console.log(`${checks.length ? "FAIL" : "ok  "} ${file}${checks.length ? `: ${checks.join("; ")}` : ""}`);
}

async function runDesktop(page, shape, report) {
  const prefix = `${shape}-desktop`;
  await shoot(page, `${prefix}-01-front.jpg`, report, "front", { face: "front" });
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await settle(page, 150);
  await shoot(page, `${prefix}-02-turned-45.jpg`, report, "turned 45 degrees (keyboard)", { face: "front" });
  await page.keyboard.press("r");
  await page.keyboard.press("f");
  await settle(page);
  await shoot(page, `${prefix}-03-back.jpg`, report, "back (F)", { face: "back" });
  for (let i = 0; i < 9; i++) await page.keyboard.press("+");
  // Keyboard only: Tab from the overlay root lands on the first discoverable detail.
  await page.locator(".nd-examine").focus();
  await page.keyboard.press("Tab");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("data-detail-id"));
  if (!focused) report.push({ file: `${prefix}-04`, problems: ["Tab did not reach the back detail at zoom 3"] });
  await page.keyboard.press("Enter");
  await settle(page, 200);
  await shoot(page, `${prefix}-04-zoom3-caption.jpg`, report, `zoom 3, back detail read by Tab + Enter (${focused})`, {
    face: "back",
    caption: "Sample detail on the back face",
  });
}

async function tapButton(page, name) {
  const box = await page.getByRole("button", { name, exact: true }).boundingBox();
  if (!box) throw new Error(`no button ${name}`);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

async function runMobile(page, shape, report) {
  const prefix = `${shape}-mobile`;
  await shoot(page, `${prefix}-01-front.jpg`, report, "front", { face: "front" });
  // Touch only: a one-finger drag of 112 px is 45 degrees.
  const stage = await page.locator(".nd-examine__stage").boundingBox();
  const cx = stage.x + stage.width / 2;
  const cy = stage.y + stage.height * 0.15;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] });
  await touch("touchStart", cx - 56, cy);
  for (let step = 1; step <= 8; step++) await touch("touchMove", cx - 56 + step * 14, cy);
  // Hold still before lifting so no release inertia adds to the 45 degrees.
  await page.waitForTimeout(150);
  await touch("touchEnd", cx + 56, cy);
  await settle(page, 400);
  await shoot(page, `${prefix}-02-turned-45.jpg`, report, "turned 45 degrees (one-finger drag)", { face: "front" });
  await tapButton(page, "Reset");
  await tapButton(page, "Flip");
  await settle(page);
  await shoot(page, `${prefix}-03-back.jpg`, report, "back (Flip button)", { face: "back" });
  for (let i = 0; i < 9; i++) {
    const zoomIn = page.getByRole("button", { name: "Zoom in", exact: true });
    if (await zoomIn.isDisabled()) break;
    await tapButton(page, "Zoom in");
  }
  const detail = page.locator(".nd-examine__detail").first();
  const box = await detail.boundingBox();
  if (!box) report.push({ file: `${prefix}-04`, problems: ["no tappable back detail at zoom 3"] });
  else await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await settle(page, 200);
  await shoot(page, `${prefix}-04-zoom3-caption.jpg`, report, "zoom 3 by Zoom in taps, back detail tapped", {
    face: "back",
    caption: "Sample detail on the back face",
  });
}

async function contactSheet(browser, files) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const cells = files
    .map((file) => `<figure><img src="${pathToFileURL(resolve(outDir, file)).href}"><figcaption>${file}</figcaption></figure>`)
    .join("");
  const html = `<!doctype html><style>body{margin:0;background:#222;color:#ddd;font:12px sans-serif}
    main{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:6px;align-items:start}
    figure{margin:0}img{width:100%;display:block}</style><main>${cells}</main>`;
  const htmlPath = resolve(outDir, ".contact-sheet.html");
  await writeFile(htmlPath, html);
  await page.goto(pathToFileURL(htmlPath).href);
  await page.waitForTimeout(300);
  await page.screenshot({ path: resolve(outDir, "contact-sheet.jpg"), type: "jpeg", quality: 78, fullPage: true });
  await page.close();
  await unlink(htmlPath);
}

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch();
const report = [];
const consoleErrors = [];
try {
  for (const viewport of VIEWPORTS) {
    for (const shape of SHAPES) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1,
        hasTouch: viewport.touch,
        isMobile: viewport.touch,
        reducedMotion: "no-preference",
      });
      const page = await context.newPage();
      page.on("console", (message) => {
        if (message.type() === "error") consoleErrors.push(`${shape}/${viewport.id}: ${message.text()}`);
      });
      page.on("pageerror", (error) => consoleErrors.push(`${shape}/${viewport.id}: ${error.message}`));
      const modality = viewport.touch ? "mobile_touch" : "mouse_keyboard";
      await page.goto(`${baseUrl}/src/ui/examine/qa/index.html?spec=${shape}&modality=${modality}`);
      await page.waitForFunction(() => window.__sotggCapture?.ready === true, null, { timeout: 60_000 });
      await settle(page, 300);
      if (viewport.touch) await runMobile(page, shape, report);
      else await runDesktop(page, shape, report);
      await context.close();
    }
  }
  const order = ["sheet-desktop", "cutout-desktop", "sheet-mobile", "cutout-mobile"];
  const files = report.filter((entry) => entry.file?.endsWith(".jpg")).map((entry) => entry.file);
  files.sort((a, b) => order.findIndex((p) => a.startsWith(p)) - order.findIndex((p) => b.startsWith(p)) || a.localeCompare(b));
  await contactSheet(browser, files);
} finally {
  await browser.close();
}

const failures = report.flatMap((entry) => (entry.problems ?? []).map((problem) => `${entry.file}: ${problem}`));
failures.push(...consoleErrors.map((error) => `console: ${error}`));
await writeFile(
  resolve(outDir, "report.json"),
  `${JSON.stringify({ generatedBy: "scripts/qa-examine.mjs", stills: report, consoleErrors, failures }, null, 2)}\n`,
);
console.log(failures.length ? `\n${failures.length} failure(s)` : "\nAll examine stills pass.");
process.exit(failures.length ? 1 : 0);
