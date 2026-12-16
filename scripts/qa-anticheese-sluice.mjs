// A blind, deterministic lap of the four visible wheels from a fresh board.
import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch();
const results = [];
try {
  for (const mode of ["amateur", "master"]) {
    const page = await browser.newPage();
    await page.goto("http://localhost:5192/puzzles.html?puzzle=17&mode=" + mode);
    await page.getByRole("button", { name: "Open mechanism" }).click();
    const wheels = page.locator(".nd-puzzle__stage [data-ctl]");
    const board = page.locator(".tk-root[data-status]");
    const row = { mode, wheelPresses: 0, candidatePairs: 0 };
    for (let j = 0; j < 12 && await board.getAttribute("data-status") === "open"; j++) {
      row.candidatePairs++;
      await wheels.nth(j % 4).click();
      row.wheelPresses++;
      if (await board.getAttribute("data-status") !== "open") break;
      await wheels.nth(2).press("Enter");
      row.wheelPresses++;
    }
    row.boardStatus = await board.getAttribute("data-status");
    await page.waitForTimeout(2500);
    row.credited = /^Solved/.test(await page.locator(".preview-outcome").innerText());
    results.push(row);
    await page.close();
  }
} finally {
  await browser.close();
  await writeFile(new URL("../docs/qa/anticheese/sluice.json", import.meta.url), JSON.stringify(results, null, 2) + "\n");
}
