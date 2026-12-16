// Exercise the shipped controls through the documented local puzzle preview.
import { chromium } from "playwright";
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";

const url = "http://localhost:5192/puzzles.html";
const out = new URL("../docs/qa/anticheese/panels.json", import.meta.url);
// Indices refer to DOM mechanism buttons in document order. The first changes a
// visible setting. The second submits or operates the device at its initial setting.
const controls = [
  [2, 4], [0, 10], [1, 1], [0, 3], [0, 1], [6, 3],
  [3, 5], [0, 4], [1, 3], [0, 6], [0, 4], [8, 12], [12, 10],
  [2, 16], [20, 0], [0, 4], [0, 2], [0, 1], [2, 3],
  [0, 13], [2, 3], [2, 17], [0, 0], [5, 6],
];
const tidy = text => text.replaceAll("\u2014", "-").replace(/\s+/g, " ").trim();
async function start(page) {
  await page.getByRole("button", { name: "Open mechanism", exact: true }).click();
  await page.locator(".nd-puzzle__stage button").first().waitFor();
}
async function fingerprint(stage) {
  // Interactive settings only. Exclude independent ticket timers and transient captions.
  await stage.page().waitForTimeout(140);
  const values = await stage.locator("button, [role=img], .tk-knob__turn, .p03-pip, .tech-ledger, .hist-part, .p15-shard, .p14-pass__tray").evaluateAll(elements => elements.map(e =>
    [e.getAttribute("aria-label") ?? e.textContent, e.getAttribute("aria-pressed"), e.disabled, e.matches(".tk-knob__turn") ? e.style.transform : "", e.matches(".p03-pip,.p15-shard") ? e.className.baseVal ?? e.className : ""]
      .join("|").replace(/Patience \d+ percent/gi, "Patience").replace(/\s+/g," ").trim()));
  return createHash("sha256").update(JSON.stringify(values)).digest("hex").slice(0, 16);
}
const browser = await chromium.launch();
const results = [];
try {
  for (const mode of ["amateur", "master"]) {
    const context = await browser.newContext({hasTouch: true, viewport: {width: 1360, height: 860}});
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    for (const [i, [change, test]] of controls.entries()) {
      const puzzle = i + 1;
      const row = {puzzle, mode, presses: 0};
      results.push(row);
      try {
        await page.goto(url + "?puzzle=" + puzzle + "&mode=" + mode);
        await start(page);
        const stage = page.locator(".nd-puzzle__stage");
        const buttons = stage.locator("button");
        const reset = page.locator(".nd-puzzle__footer [data-hud-action=reset]");
        const outcome = page.locator(".preview-outcome");
        const label = async button => tidy((await button.getAttribute("aria-label")) ?? await button.innerText());
        row.initial = await fingerprint(stage);
        row.testButton = await label(buttons.nth(test));
        for (let n = 0; n < 8; n++) {
          if (await outcome.innerText() !== "Playing" || !await buttons.nth(test).count() || !await buttons.nth(test).isEnabled()) break;
          if (n % 3 === 0) await buttons.nth(test).click();
          else if (n % 3 === 1) await buttons.nth(test).press("Enter");
          else await buttons.nth(test).tap();
          row.presses++;
        }
        row.outcome = tidy(await outcome.innerText());
        if (row.outcome !== "Playing") await start(page);
        await reset.click();
        row.candidates = 0;
        row.distinctCandidates = 0;
        const candidates = new Set();
        let ended=false;
        // Twelve short, varied candidates from normal controls. Disablement and
        // Second Chance stop the trial; each candidate uses an available submit/control.
        for(let attempt=0;attempt<12;attempt++){
          const next=buttons.nth(attempt%Math.max(1,await buttons.count()));
          if(!await next.count())break;
          if(await next.isEnabled())await next.click();
          if(await outcome.innerText()!=="Playing"){ended=true;break;}
          if(await buttons.nth(test).count() && await buttons.nth(test).isEnabled()){
            await buttons.nth(test).press("Enter");
            row.candidates++;
          }
          candidates.add(await fingerprint(stage));
          if(await outcome.innerText()!=="Playing"){ended=true;break;}
        }
        row.distinctCandidates=candidates.size;
        await page.waitForTimeout(2100);
        row.searchOutcome=tidy(await outcome.innerText());
        if(ended || row.searchOutcome!=="Playing")await start(page);
        await reset.click();
        row.clean = await fingerprint(stage);
        async function partial() {
          if (puzzle === 3) await page.locator(".p03-status--echo").waitFor({timeout:10000});
          if (puzzle === 10) await buttons.nth(4).click();
          if (puzzle === 13) await buttons.nth(15).click();
          if (puzzle === 2) await stage.locator('[data-ctl="relay:feeder_1"]').click();
          else await buttons.nth(change).click();
          if (puzzle === 12) await buttons.nth(0).click();
        }
        row.changeButton = await label(buttons.nth(change));
        await partial();
        row.changed = await fingerprint(stage);
        await reset.dblclick();
        row.reset = await fingerprint(stage);
        await partial();
        row.beforeClose = await fingerprint(stage);
        await page.getByRole("button", {name:/Step back/}).click();
        await start(page);
        row.reopened = await fingerprint(stage);
        await page.locator(".nd-puzzle__footer [data-hud-action=hint]").dblclick();
        row.hintCards = await stage.locator("aside[aria-label]").count();
        await page.setViewportSize({width:320, height:700});
        await page.getByRole("button", {name:/Step back/}).click();
        row.narrowExit = tidy(await outcome.innerText());
      } catch (e) {
        row.error = tidy(e.message.split("\n")[0]);
      } finally {
        await page.setViewportSize({width:1360, height:860});
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
  await writeFile(out, JSON.stringify(results, null, 2) + "\n");
}
const incomplete = results.filter(r => r.error);
console.log(results.length + " sessions, " + incomplete.length + " incomplete", incomplete.map(r => [r.puzzle,r.mode,r.error]));
process.exitCode = incomplete.length ? 1 : 0;
