// Compare the real handset against adjacent earned checkpoints. Only the official
// playtest storage namespace is used, in a disposable browser context.
import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";

const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const output = new URL("../docs/qa/anticheese/phone.json", import.meta.url);
const rows = process.argv.includes("--retry") ? JSON.parse(await readFile(output, "utf8")).filter(row => !row.error && row.after) : [];
try {
  for (let n = 1; n <= 24; n++) {
    if (rows.some(row => row.n === n)) continue;
    const page = await browser.newPage({viewport:{width:980,height:650}});
    page.setDefaultTimeout(8000);
    const row = { n };
    rows.push(row);
    try {
      for (const position of ["before", "after"]) {
        await page.goto("http://localhost:5192/", {waitUntil:"domcontentloaded"});
        await page.getByRole("button", { name: /Load Case File/ }).waitFor();
        const fixture = await page.evaluate(async ({ n, position }) => {
          const m = await import("/src/state/index.ts");
          const cases = await import("/src/state/playtest-cases.ts");
          const node = m.STORY_INDEX.dag.nodes.find(node => Number(node.puzzleId?.split("_")[1]) === n);
          const chain = m.STORY_INDEX.hintChainsByNode.get(node.nodeId);
          let progress = cases.buildPlaytestProgress({ stopBefore: node.nodeId, zoneId: node.zoneId }, "amateur");
          if (position === "after") progress = cases.advancePlaytestObjective(progress, node);
          m.settingsStore.getState().update({graphicsPreset:"mobile",reduceMotion:true,preferredNavMode:"free"});
          m.writeSave(m.gameStore.services.playtestStorage, "autosave", { progress, nav: null, secondChance: null, seenCinematics: Array.from({length:11},(_,i)=>"C"+(i+1)).concat(["A2","A3","A4","B1","B2","B3","B4"]) });
          m.gameStore.getState().refreshSaves();
          return { label: m.resolveTokens(chain.amateur.notebookChecklistLabel), era: progress.era, act: node.act, earned: progress.solvedPuzzleIds.includes(node.puzzleId) };
        }, { n, position });
        await page.getByRole("button", { name: /Load Case File/ }).click();
        await page.getByRole("button", { name: /Resume last test session/ }).click();
        await page.waitForFunction(() => !!window.__sotgg);
        const phone = page.getByRole("button", { name: /^Phone$/ });
        const available = await phone.count() > 0;
        row[position] = { act: fixture.act, era: fixture.era, available, earned: fixture.earned };
        if (available) {
          await page.waitForFunction(()=>!window.__sotgg.gameStore.getState().cinematic);
          await phone.press("Enter");
          const panel = page.getByRole("dialog", { name: "Sleuth cell phone" });
          await panel.waitFor();
          row[position].targetListed = await panel.getByText(fixture.label, { exact: true }).count() > 0;
          row[position].unexpectedLabels = await panel.locator("p.nd-muted").evaluateAll(async labels => {
            const m = await import("/src/state/index.ts");
            const expected = m.deriveObjectives(m.gameStore.getState().progress).map(o => o.hintChain && m.resolveTokens(o.hintChain.amateur.notebookChecklistLabel));
            return labels.filter(label => !expected.includes(label.textContent)).length;
          });
        }
      }
    } catch (error) {
      row.error = error.message.split("\n").slice(0,4).join(" ");
    } finally {
      await page.close();
      console.log(n, row.error ?? row.after);
      await writeFile(new URL("../docs/qa/anticheese/phone.json", import.meta.url), JSON.stringify(rows.sort((a,b)=>a.n-b.n), null, 2) + "\n");
    }
  }
} finally {
  await browser.close();
  await writeFile(new URL("../docs/qa/anticheese/phone.json", import.meta.url), JSON.stringify(rows.sort((a,b)=>a.n-b.n), null, 2) + "\n");
}
process.exitCode = rows.some(row => row.error) ? 1 : 0;
