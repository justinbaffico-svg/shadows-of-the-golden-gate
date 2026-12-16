// Regression fixture for a partial save write: the held item survives but its
// redundant acquisition-history entry is missing. No new rewards are granted.
import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
const browser=await chromium.launch({args:["--enable-unsafe-swiftshader"]});
const results=[];
try{
  for(const n of [1,2,11,21,6]){
    const page=await browser.newPage({viewport:{width:980,height:650}});
    page.setDefaultTimeout(10000);
    const row={n};results.push(row);
    try{
      await page.goto("http://localhost:5192/");
      await page.getByRole("button",{name:/Load Case File/}).waitFor();
      const fixture=await page.evaluate(async n=>{
        const m=await import("/src/state/index.ts");
        const {buildPlaytestProgress}=await import("/src/state/playtest-cases.ts");
        const node=m.STORY_INDEX.dag.nodes.find(p=>Number(p.puzzleId?.split("_")[1])===n);
        const progress=buildPlaytestProgress({stopBefore:node.nodeId,zoneId:node.zoneId},"amateur");
        const required=node.requiresItems.find(i=>progress.inventory.includes(i));
        if(!required)throw Error("Expected an owned prerequisite");
        m.settingsStore.getState().update({reduceMotion:true,graphicsPreset:"mobile"});
        m.writeSave(m.gameStore.services.playtestStorage,"autosave",{progress,nav:null,secondChance:null,seenCinematics:["C1","C2","C3","C4","C5","C6","C7","C8","C9","C10","C11","B1","B2","B3","B4","A2","A3","A4"]});
        const key="sotgg.playtest.v1.autosave";
        const record=JSON.parse(localStorage.getItem(key));
        record.progress.acquiredItemIds=record.progress.acquiredItemIds.filter(id=>id!==required);
        localStorage.setItem(key,JSON.stringify(record));
        m.gameStore.getState().refreshSaves();
        return {required,eligibleBefore:m.canAttemptPuzzle(progress,node.puzzleId).allowed,puzzle:node.puzzleId};
      },n);
      Object.assign(row,fixture);
      await page.getByRole("button",{name:/Load Case File/}).click();
      await page.getByRole("button",{name:/Resume last test session/}).click();
      await page.waitForFunction(()=>!!window.__sotgg);
      await page.getByRole("button",{name:/^Notebook$/}).press("Enter");
      const tasks=page.getByRole("list",{name:"Task checklist"});
      await tasks.waitFor();
      row.openTasks=await tasks.locator('[data-done="false"]').count();
      row.stalledNotice=await tasks.getByText(/Nothing can move forward/).count()>0;
      Object.assign(row,await page.evaluate(async fixture=>{
        const m=await import("/src/state/index.ts"),s=m.gameStore.getState();
        return {phase:s.phase,stillHeld:s.progress.inventory.includes(fixture.required),eligibleAfter:m.canAttemptPuzzle(s.progress,fixture.puzzle).allowed};
      },fixture));
    }catch(e){row.error=e.message.split("\n")[0];}
    finally{await page.close();}
  }
}finally{await browser.close();await writeFile(new URL("../docs/qa/anticheese/inventory.json",import.meta.url),JSON.stringify(results,null,2)+"\n");}
