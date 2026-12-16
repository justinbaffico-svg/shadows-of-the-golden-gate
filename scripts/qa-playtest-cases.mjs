/** UI smoke test for chapter checkpoints. Uses an external Playwright installation. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
const baseURL = process.env.QA_URL || "http://127.0.0.1:5187";
const output = process.env.QA_OUTPUT || "docs/qa/playtest-case-files-captures";
await mkdir(output, { recursive: true });
const results = [];
const cases = [
  ["parlor", "Act I · Parlor investigation", "zone_1a_parlor"],
  ["wharf", "Act II · Fisherman’s Wharf", "zone_3b_pier43_boardwalk"],
  ["cliff-house", "Act III · Cliff House & Sutro Baths", "zone_5a1_lands_end_terrace"],
  ["cliff-house-1907", "1907 · The Cliff House", "zone_5b1_1907_ocean_parlor"],
  ["palace", "Act IV · Palace of Fine Arts", "zone_6a_lagoon_pavilion"],
  ["alcatraz", "Act V · Alcatraz landing", "zone_7a_alcatraz_powerhouse"],
];
async function inspect(page) {
  return page.evaluate(async () => {
    const { gameStore } = await import("/src/state/game-store.ts");
    const state = gameStore.getState();
    return { phase: state.phase, profile: state.saveProfile, progress: state.progress,
      engine: state.engine, nav: gameStore.services.nav?.snapshot(),
      normal: localStorage.getItem("sotgg.save.v1.autosave"),
      test: localStorage.getItem("sotgg.playtest.v1.autosave") };
  });
}
async function backToTitle(page) {
  await page.getByRole("button", { name: /^Menu$/i }).click();
  await page.getByRole("button", { name: "Save & Return to Title" }).click();
  await page.getByRole("button", { name: /Load Case File/ }).waitFor();
}
try {
  for (const touch of [false, true]) {
    const name = touch ? "touch" : "desktop";
    const context = await browser.newContext({ viewport: touch ? { width: 844, height: 390 } : { width: 1440, height: 900 }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(baseURL);
    await page.getByRole("button", { name: /Load Case File/ }).click();
    await page.screenshot({ path: `${output}/${name}-picker.png` });
    for (const [id, title, zoneId] of cases) {
      await page.getByRole("button", { name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) }).click();
      await page.getByRole("button", { name: /3D Roam/i }).waitFor();
      await page.waitForTimeout(900);
      let state = await inspect(page);
      assert.equal(state.progress.zoneId, zoneId);
      assert.equal(state.engine.navMode, "free");
      assert.equal(state.profile, "playtest");
      assert.equal(state.normal, null, "Checkpoint must not create a regular autosave");
      assert.equal(JSON.parse(state.test).progress.zoneId, zoneId);
      if (["wharf", "cliff-house", "cliff-house-1907"].includes(id)) {
        await page.screenshot({ path: `${output}/${name}-${id}.png` });
      }
      const before = state.nav.feet;
      if (!touch) {
        await page.keyboard.down("KeyW"); await page.waitForTimeout(450); await page.keyboard.up("KeyW");
      } else {
        const cdp = await context.newCDPSession(page);
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 160, y: 215 }] });
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 160, y: 158 }] });
        await page.waitForTimeout(450);
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await cdp.detach();
      }
      const after = (await inspect(page)).nav.feet;
      assert.notDeepEqual(after, before, `Movement in ${id}/${name}`);
      await page.getByRole("button", { name: /3D Roam/i }).click();
      await page.getByRole("button", { name: /^Classic$/i }).waitFor();
      assert.equal((await inspect(page)).engine.navMode, "classic");
      await page.getByRole("button", { name: /^Classic$/i }).click();
      await page.getByRole("button", { name: /3D Roam/i }).waitFor();
      await backToTitle(page);
      const saved = (await inspect(page)).test;
      await page.reload();
      await page.getByRole("button", { name: /Load Case File/ }).click();
      await page.getByRole("button", { name: "Resume last test session" }).click();
      await page.getByRole("button", { name: /3D Roam/i }).waitFor();
      state = await inspect(page);
      assert.equal(state.progress.zoneId, zoneId);
      assert.equal(state.profile, "playtest");
      assert.equal(state.normal, null);
      assert.equal(state.test, saved);
      await backToTitle(page);
      await page.getByRole("button", { name: /Load Case File/ }).click();
      results.push({ viewport: name, checkpoint: id, zoneId, walked: true, navToggle: true, reloadResume: true });
    }
    assert.deepEqual(errors, []);
    await context.close();
  }
  await writeFile(`${output}/results.json`, JSON.stringify({ browser: browser.version(), results }, null, 2) + "\n");
  console.log(JSON.stringify(results));
} finally { await browser.close(); }
