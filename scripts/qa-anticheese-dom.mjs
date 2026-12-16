// Inspect the rendered mechanism for explicit, non-player-facing answer markers.
// Record counts only. Authored clue cards and deliberate Amateur hints are visible UI.
import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch();
const rows = [];
try {
  const page = await browser.newPage();
  for (const mode of ["amateur", "master"]) {
    for (let puzzle = 1; puzzle <= 24; puzzle++) {
      await page.goto("http://localhost:5192/puzzles.html?puzzle=" + puzzle + "&mode=" + mode);
      await page.getByRole("button", { name: "Open mechanism" }).click();
      const stage = page.locator(".nd-puzzle__stage");
      await stage.locator("button").first().waitFor();
      const observation = await stage.evaluate(element => ({
        answerAttributes: element.querySelectorAll("[data-answer],[data-solution],[data-answer-key],[data-correct=true]").length,
        hiddenValues: Array.from(element.querySelectorAll('input[type="hidden"]')).filter(field => field.value.trim()).length,
        concealedAnswerLabels: Array.from(element.querySelectorAll("[hidden],[aria-hidden=true]")).filter(node => /(?:answer key|solution sequence|correct answer)\s*[:=]/i.test(node.textContent)).length,
      }));
      rows.push({ puzzle, mode, ...observation });
    }
  }
} finally {
  await browser.close();
  await writeFile(new URL("../docs/qa/anticheese/dom.json", import.meta.url), JSON.stringify(rows, null, 2) + "\n");
}
