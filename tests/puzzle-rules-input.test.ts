import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { build } from "vite";
import { chromium, type Browser, type Page } from "playwright";

// Mount the production panel components in the isolated puzzle preview. Serve the build
// from memory so these input tests need neither a running server nor a campaign save.
const files = new Map<string, string | Buffer>();
let browser: Browser;
let page: Page;

beforeAll(async () => {
  const built = await build({
    configFile: false,
    publicDir: false,
    logLevel: "silent",
    build: { write: false, minify: false, rolldownOptions: { input: "puzzles.html" } },
  });
  for (const bundle of Array.isArray(built) ? built : [built]) {
    if (!("output" in bundle)) throw Error("Expected an in-memory preview build");
    for (const file of bundle.output) {
      const body = file.type === "chunk" ? file.code : file.source;
      files.set("/" + file.fileName, typeof body === "string" ? body : Buffer.from(body));
    }
  }
  browser = await chromium.launch();
}, 60000);

beforeEach(async () => {
  page = await browser.newPage({ hasTouch: true });
  await page.route("**/*", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const body = files.get(path);
    if (body === undefined) return route.abort();
    const contentType = path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css" : "text/html";
    await route.fulfill({ body, contentType });
  });
});
afterEach(async () => page?.close());
afterAll(async () => browser?.close());

async function open(puzzle: number, mode: string) {
  await page.goto(`http://localhost:5198/puzzles.html?puzzle=${puzzle}&mode=${mode}`);
  await page.getByRole("button", { name: "Open mechanism", exact: true }).click();
  await page.locator(".nd-puzzle__stage [data-ctl]").first().waitFor();
}

describe.each(["amateur", "master"])("%s panel inputs", (mode) => {
  it("routes bracket and shoulder presses to the same upper and lower fuse buses", async () => {
    await open(1, mode);
    const blade = page.locator('[data-ctl="switch:sconces"]');
    const reset = page.locator('[data-hud-action="reset"]');
    for (const [key, shoulder, expected] of [["[", 4, "Riser A"], ["]", 5, "Riser B"]] as const) {
      await blade.press(key);
      expect(await blade.getAttribute("aria-label")).toContain(expected);
      await reset.click();
      await blade.focus();
      // One sampled standard Gamepad API edge followed by a neutral frame.
      await page.evaluate(async (index) => {
        const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: i === index, value: Number(i === index) }));
        Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => [{ buttons }] });
        await new Promise(requestAnimationFrame);
        buttons[index] = { pressed: false, value: 0 };
        await new Promise(requestAnimationFrame);
      }, shoulder);
      expect(await blade.getAttribute("aria-label")).toContain(expected);
      await reset.click();
    }
  });

  it("commits a loaded main relay trip before the next Step back input", async () => {
    await open(2, mode);
    await page.locator('[data-ctl="relay:main"]').tap();
    const back = page.getByRole("button", { name: /Step back/ });
    if (await back.count()) await back.click();
    expect(await page.locator(".preview-outcome").textContent()).toMatch(/^Second Chance/);
  });

  it("drops a selected shard and cancels a live drag when the bench resets", async () => {
    await open(15, mode);
    const shard = page.locator('[data-ctl^="shard:"]').first();
    const reset = page.locator('[data-hud-action="reset"]');
    await shard.tap();
    expect(await shard.getAttribute("aria-pressed")).toBe("true");
    await reset.click();
    expect(await shard.getAttribute("aria-pressed")).toBe("false");

    const box = await shard.boundingBox();
    if (!box) throw Error("Shard missing from tray");
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 12, y);
    expect(await shard.getAttribute("aria-pressed")).toBe("true");
    await reset.press("Enter");
    await page.mouse.move(x, y);
    await page.mouse.up();
    expect(await page.locator(".p15.is-holding, .p15-ghost").count()).toBe(0);
    expect(await shard.getAttribute("aria-pressed")).toBe("false");
    await shard.press("Enter");
    expect(await shard.getAttribute("aria-pressed")).toBe("true");
  });
});
