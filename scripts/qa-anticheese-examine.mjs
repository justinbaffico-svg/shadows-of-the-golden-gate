// Launch each shipped examine subject in the live overlay. The checkpoint
// supplies an earned late-game context; all detail activation uses UI buttons.
import {chromium} from "playwright";
import {writeFile} from "node:fs/promises";
const b=await chromium.launch(),p=await b.newPage({viewport:{width:900,height:620}});
const results=[];
try{
 await p.goto("http://localhost:5192/");
 await p.getByRole("button",{name:/Load Case File/}).click();
 await p.locator(".nd-case-files button").last().click();
 await p.waitForFunction(()=>!!window.__sotgg);
 const subjects=await p.evaluate(async()=>{
   const {allExamineSpecs}=await import("/src/data/examine/index.ts");
   const {buildPlaytestProgress}=await import("/src/state/playtest-cases.ts");
   const m=await import("/src/state/index.ts");
   const end=m.STORY_INDEX.dag.nodes.find(n=>n.puzzleId?.startsWith("puzzle_13_"));
   const progress=buildPlaytestProgress({stopBefore:end.nodeId,zoneId:end.zoneId},"amateur");
   m.gameStore.setState({progress});
   m.settingsStore.getState().update({reduceMotion:true});
   window.qaReward=()=>{const s=m.gameStore.getState().progress;return JSON.stringify([s.flags,s.clues,s.inventory,s.acquiredItemIds,s.solvedPuzzleIds,s.completedNodeIds]);};
   return allExamineSpecs().map(spec=>({subject:spec.subject,hasBack:!!spec.back,
     details:[...spec.front.details,...spec.back?.details??[]].map(d=>d.detailId)}));
 });
 for(const spec of subjects){
   const row={subject:spec.subject,read:[],missing:[],sameRewards:true};results.push(row);
   const before=await p.evaluate(subject=>{window.__sotgg.gameStore.getState().openExamine(subject);return window.qaReward();},spec.subject);
   const overlay=p.locator(".nd-examine");
   await overlay.waitFor();
   for(const side of spec.hasBack?["front","back"]:["front"]){
     if(side==="back")await overlay.getByRole("button",{name:"Flip"}).click();
     await p.waitForFunction(s=>document.querySelector(".nd-examine")?.dataset.face===s,side);
     const zoom=overlay.getByRole("button",{name:"Zoom in"});
     for(let n=0;n<10 && await zoom.isEnabled();n++)await zoom.click();
     const detail=overlay.locator("button[data-detail-id]:visible");
     for(let i=0;i<await detail.count();i++){
       const button=detail.nth(i);await button.press("Enter");
       const id=await button.getAttribute("data-detail-id");
       if(await button.getAttribute("aria-label")==="Look closer again")row.read.push(id);
       row.sameRewards&&=before===await p.evaluate(()=>window.qaReward());
     }
   }
   row.missing=spec.details.filter(d=>!row.read.includes(d));
   await overlay.getByRole("button",{name:"Close",exact:true}).click();
 }
}finally{await b.close();await writeFile(new URL("../docs/qa/anticheese/examine.json",import.meta.url),JSON.stringify(results,null,2)+"\n");}
