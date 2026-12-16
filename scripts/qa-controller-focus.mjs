// Run against npm run dev: node scripts/qa-controller-focus.mjs [base URL]
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://127.0.0.1:5173";
const browser = await chromium.launch({
  ignoreDefaultArgs: ["--enable-automation"],
  args: ["--enable-unsafe-swiftshader"],
});

async function testController(id) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await page.addInitScript((id) => {
      const pad = {
        id, index: 0, mapping: "standard", connected: true, axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 18 }, () => ({ value: 0, pressed: false, touched: false })),
      };
      Object.defineProperty(navigator, "getGamepads", { value: () => [pad, null, null, null] });
    }, id);
    const press = (button) => page.evaluate(async (index) => {
      const key = navigator.getGamepads()[0].buttons[index];
      // Hold and release across actual polls, including on a slow software-rendered frame.
      for (const down of [true, false]) {
        Object.assign(key, { pressed: down, touched: down, value: Number(down) });
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      }
    }, button);
    const highlighted = (control) => control.evaluate((element) => {
      const style = getComputedStyle(element);
      return document.activeElement === element && style.outlineStyle === "solid" && parseFloat(style.outlineWidth) >= 2;
    });

    await page.goto(new URL("/?gfx=mobile", base).href);
    const button = (name) => page.getByRole("button", { name });
    const newCase = button(/New Case/);
    // Make Chromium use mouse focus heuristics before the first controller edge.
    await newCase.click();
    await button(/Back/).click();
    await press(13);
    assert.ok(await highlighted(newCase));
    await press(13);
    assert.ok(await highlighted(button(/Load Case File/)));
    await press(12);
    assert.ok(await highlighted(newCase));
    // Mouse takeover removes the controller ring even while the same element has focus.
    await page.waitForTimeout(550); // InputManager filters mouse jitter for 500ms after pad input.
    await page.mouse.move(10, 10);
    await page.waitForFunction(() => document.documentElement.dataset.inputModality === "mouse_keyboard");
    assert.equal(await highlighted(newCase), false);

    // With default settings a held stick moves one control, pauses, then repeats.
    await page.evaluate(() => { navigator.getGamepads()[0].axes[1] = 1; });
    await page.waitForFunction(() => document.activeElement?.textContent?.includes("Load Case File"));
    await page.waitForFunction(() => document.activeElement?.textContent?.includes("Audio & Graphics Settings"));
    await page.evaluate(() => { navigator.getGamepads()[0].axes[1] = 0; });
    assert.equal(await page.locator(".nd-sleuth-cursor").count(), 0);
    await press(12);
    await press(12);
    assert.ok(await highlighted(newCase));
    await press(0);
    await button(/Amateur Sleuth/).waitFor();
    await press(0);
    await page.getByRole("region", { name: "Choose how to move" }).waitFor();
    await press(13); // First movement card
    await press(13); // Back sits below the center of the movement card.
    await press(14); // Begin Case sits to its left.
    assert.ok(await highlighted(button(/Begin Case/)));
    await press(0);
    await page.waitForFunction(() => !!window.__sotgg);

    // Cue the parlor interview through the game store; its choice phase and all subsequent
    // selection run through the actual frame loop, DialoguePanel and dialogue runner.
    await page.evaluate(() => {
      const state = () => window.__sotgg.gameStore.getState();
      if (state().cinematic) state().skipCinematic();
      if (state().dialogue) state().skipDialogue();
      if (state().dialogue) state().leaveDialogue();
      if (!state().startDialogueTree("act1_julian_parlor_interrogation", "world")) {
        throw Error("Parlor conversation did not start");
      }
    });
    await page.locator('.nd-dialogue[data-source="world"] [data-hud-action="advance"]').waitFor();
    await press(0);
    const choices = page.locator(".nd-choice");
    await choices.nth(1).waitFor();
    assert.ok(await highlighted(choices.first()));
    assert.equal(await page.evaluate(() => window.__sotgg.runtime.input.activeContext), "closeup");
    await press(13);
    assert.ok(await highlighted(choices.nth(1)));
    await press(0);
    await page.waitForFunction(() =>
      window.__sotgg.gameStore.getState().dialogue?.pendingChoiceId === "intro_direct_theft");
    console.log(`PASS ${id}: began a case with the pad and selected the second world-dialogue choice.`);
  } finally {
    await page.close();
  }
}

try {
  for (const id of ["DualSense Wireless Controller", "Xbox Wireless Controller"]) {
    await testController(id);
  }
} finally {
  await browser.close();
}
