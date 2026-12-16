// Start one authored objective before the last puzzle prerequisite. Use the
// chapter builder and its normal zone check to produce a disposable test case.
import {chromium} from "playwright";
import {readFile,writeFile} from "node:fs/promises";
const file=s=>new URL(s,import.meta.url);
const {anchors}=JSON.parse(await readFile(file("../docs/qa/phase5-tier-a/plan-report.json")));
const {nodes}=JSON.parse(await readFile(file("../src/data/story-dag.json")));
const output=file("../docs/qa/anticheese/gates.json");
const rows=process.argv.includes("--retry")?JSON.parse(await readFile(output,"utf8")).filter(r=>!r.error && r.result!=="unavailable fixture"):[];
const browser=await chromium.launch({args:["--enable-unsafe-swiftshader"]});
try{
 for(const node of nodes.filter(n=>n.puzzleId)){
  if(rows.some(row=>row.id===node.puzzleId))continue;
  const anchor=anchors.find(a=>a.puzzleId===node.puzzleId && a.zoneId===node.zoneId&&a.stand)
    ??anchors.find(a=>a.puzzleId===node.puzzleId&&a.stand);
  const row={id:node.puzzleId,act:node.act};rows.push(row);
  if(!anchor){row.result="no stand";continue;}
  const p=await browser.newPage({viewport:{width:640,height:400}});
  try{
    await p.goto("http://localhost:5192/");
    await p.getByRole("button",{name:/Load Case File/}).waitFor();
    const prepared=await p.evaluate(async({anchor,node})=>{
      const m=await import("/src/state/index.ts"),{buildPlaytestProgress}=await import("/src/state/playtest-cases.ts");
      let progress;
      try{progress=buildPlaytestProgress({stopBefore:node.requiresNodeIds.at(-1),zoneId:anchor.zoneId},"amateur");}
      catch(e){
        const prior=m.STORY_INDEX.nodesById.get(node.requiresNodeIds.at(-1));
        if(prior?.kind!=="era_transition")return {reason:e.message};
        const previous=m.STORY_INDEX.nodesById.get(prior.requiresNodeIds.at(-1));
        progress=buildPlaytestProgress({stopBefore:prior.nodeId,zoneId:previous.zoneId},"amateur");
        m.writeSave(m.gameStore.services.playtestStorage,"autosave",{progress,nav:null,secondChance:null});
        m.gameStore.getState().refreshSaves();
        return {eraProbe:true,allowed:m.canAttemptPuzzle(progress,node.puzzleId).allowed,zone:progress.zoneId};
      }
      const base=m.canAttemptPuzzle(progress,node.puzzleId);
      m.settingsStore.getState().update({graphicsPreset:"mobile",preferredNavMode:"free"});
      m.writeSave(m.gameStore.services.playtestStorage,"autosave",{progress,nav:null,secondChance:null});
      m.gameStore.getState().refreshSaves();
      return {allowed:base.allowed};
    },{node,anchor});
    if(prepared.reason){row.result="unavailable fixture";row.reason=prepared.reason;continue;}
    row.eligibleBefore=prepared.allowed;
    await p.getByRole("button",{name:/Load Case File/}).click();
    await p.getByRole("button",{name:/Resume last test session/}).click();
    if(prepared.eraProbe){
      await p.waitForFunction(z=>window.__sotgg?.runtime.controller.snapshot().zoneId===z,prepared.zone);
      await p.getByRole("button",{name:/^Map$/}).press("Enter");
      const map=p.getByRole("dialog");
      await map.waitFor();
      row.eraRoutes=await map.getByRole("button",{name:/1907|dynamo/i}).count();
      const marker=map.locator(".nd-transit-undiscovered").first();
      if(await marker.count()){
        const bounds=await marker.boundingBox();
        if(bounds)await p.mouse.dblclick(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
      }
      row.result=await p.evaluate(()=>window.__sotgg.gameStore.getState().activePuzzle?.puzzleId??"no puzzle");
      row.zone=await p.evaluate(()=>window.__sotgg.gameStore.getState().progress.zoneId);
      row.sameZone=row.zone===prepared.zone;
      continue;
    }
    await p.waitForFunction(z=>window.__sotgg?.runtime.controller.snapshot().zoneId===z,anchor.zoneId);
    await p.evaluate(a=>{
      const rig=window.__sotgg.runtime.controller;
      if(!rig.restore({...rig.snapshot(),mode:"free",feet:a.stand.feet,yaw:a.stand.yaw,pitch:a.stand.pitch}).ok)throw Error("Invalid device approach");
    },anchor);
    await p.waitForTimeout(500);
    row.focus=await p.evaluate(()=>window.__sotgg.gameStore.getState().engine.focusedHotspotId);
    row.zone=anchor.zoneId;row.target=anchor.hotspotId;
    await p.keyboard.press("e",{delay:140});
    const canvas=p.locator(".nd-viewport canvas").first();
    const rect=await canvas.boundingBox();
    if(rect)await p.mouse.dblclick(rect.x+rect.width/2,rect.y+rect.height/2);
    await p.waitForTimeout(350);
    row.result=await p.evaluate(()=>{const s=window.__sotgg.gameStore.getState();return s.activePuzzle?.puzzleId??(s.dialogue?"conversation":"no puzzle");});
  }catch(e){row.error=e.message.split("\n")[0];}finally{await p.close();}
 }
}finally{await browser.close();await writeFile(file("../docs/qa/anticheese/gates.json"),JSON.stringify(rows.sort((a,b)=>nodes.findIndex(n=>n.puzzleId===a.id)-nodes.findIndex(n=>n.puzzleId===b.id)),null,2)+"\n");}
