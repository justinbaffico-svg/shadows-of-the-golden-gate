// Compare the two shipped world mechanisms with their panels. Prepare an earned
// checkpoint immediately before each puzzle using the project's chapter builder.
import {chromium} from "playwright";
import {readFile,writeFile} from "node:fs/promises";
const dir=new URL("../docs/qa/anticheese/",import.meta.url);
const {anchors}=JSON.parse(await readFile(new URL("../docs/qa/phase5-tier-a/plan-report.json",import.meta.url)));
const browser=await chromium.launch({args:["--enable-unsafe-swiftshader"]});
const rows=[];
const extended=process.argv.includes("--campaign");
const handoff=process.argv.includes("--handoff");
const devices=handoff?[1,2,11,21,6]:extended?[2,11,15]:[1,21];
try {
 for(const n of devices)for(const mode of (handoff?["amateur"]:["amateur","master"]))for(const view of (extended||handoff?["panel"]:["world","panel"])){
  const anchor=anchors.find(a=>Number(a.puzzleId.split("_")[1])===n);
  const context=await browser.newContext({viewport:{width:980,height:650},hasTouch:true});
  const page=await context.newPage();
  page.setDefaultTimeout(12000);
  const row={n,mode,view,hotspot:anchor.hotspotId};rows.push(row);
  try{
    await page.goto("http://localhost:5192/");
    await page.getByRole("button",{name:/Load Case File/}).waitFor();
    await page.evaluate(async({anchor,mode,view,handoff})=>{
      const m=await import("/src/state/index.ts");
      const {buildPlaytestProgress}=await import("/src/state/playtest-cases.ts");
      const node=m.STORY_INDEX.dag.nodes.find(n=>n.puzzleId===anchor.puzzleId);
      const progress=buildPlaytestProgress({stopBefore:node.nodeId,zoneId:anchor.zoneId},mode);
      m.settingsStore.getState().update({puzzleView:view,preferredNavMode:"free",graphicsPreset:"mobile",reduceMotion:!handoff});
      const nav={zoneId:anchor.zoneId,space:"level",mode:"free",pan:{yaw:0,pitch:0},...anchor.stand};
      m.writeSave(m.gameStore.services.playtestStorage,"autosave",{progress,nav,secondChance:null});
      m.gameStore.getState().refreshSaves();
    },{anchor,mode,view,handoff});
    await page.getByRole("button",{name:/Load Case File/}).click();
    await page.getByRole("button",{name:/Resume last test session/}).click();
    await page.waitForFunction(()=>!!window.__sotgg);
    await page.waitForFunction(id=>window.__sotgg?.runtime.controller.snapshot().zoneId===id,anchor.zoneId);
    await page.evaluate(a=>{
      const rig=window.__sotgg.runtime.controller;
      const pose={...rig.snapshot(),mode:"free",feet:a.stand.feet,yaw:a.stand.yaw,pitch:a.stand.pitch};
      if(!rig.restore(pose).ok)throw Error("Stand position refused");
    },anchor);
    await page.waitForTimeout(500);
    row.focus=await page.evaluate(()=>window.__sotgg.gameStore.getState().engine.focusedHotspotId);
    if(handoff){
      await page.evaluate(()=>{
        window.qaCameraClicks=[];
        window.addEventListener("pointerdown",()=>{
          window.qaCameraClicks.push(window.__sotgg.runtime.controller.state);
        },true);
      });
      const surface=await page.locator(".nd-viewport canvas").first().boundingBox();
      await page.keyboard.press("e");
      await page.waitForFunction(()=>window.__sotgg.runtime.controller.state==="transition",null,{timeout:2000}).catch(()=>{});
      await page.mouse.dblclick(surface.x+surface.width/2,surface.y+surface.height/2);
      await page.waitForTimeout(450);
      row.clicks=await page.evaluate(()=>window.qaCameraClicks);
      row.result=await page.evaluate(()=>{const s=window.__sotgg.gameStore.getState();return {active:s.activePuzzle?.puzzleId??null,dialogue:!!s.dialogue,solves:s.progress.solvedPuzzleIds}});
      row.targetCredited=row.result.solves.includes(anchor.puzzleId);
      delete row.result.solves;
    }else await page.keyboard.press("e",{delay:150});
    const stage=page.locator(view==="world"?".nd-world-strip[data-presentation=open]":".nd-puzzle[data-presentation-phase=open]");
    await stage.waitFor();
    if(view==="world")await page.waitForFunction(async()=>(await import("/src/puzzles/world/store.ts")).worldStageStore.getState().status==="ready");
    row.watchLog=await stage.getByText("1851 watch log",{exact:true}).count()>0;
    row.conversionTable=await stage.getByRole("columnheader",{name:/Bells.*dial/}).count()>0;
    if(handoff){
      await stage.getByRole("button",{name:/Step back/}).click();
      await stage.waitFor({state:"hidden"});row.cleanExit=true;
    }else if(extended){
      const buttons=stage.locator(".nd-puzzle__stage button");
      if(n===15){
        await page.setViewportSize({width:844,height:390});
        await stage.locator(".nd-puzzle__stage").evaluate(s=>s.scrollTop=0);
        const arch=stage.getByRole("button",{name:/arch bevel 4 of 7/});
        row.touchBounds=await arch.evaluate(e=>{const t=e.closest(".nd-puzzle__stage").getBoundingClientRect().top,b=e.getBoundingClientRect();return [Math.round(b.top-t),Math.round(b.bottom-t)];});
        try{await arch.tap({timeout:1300});row.canTap=true;}catch{row.canTap=false;}
        await page.setViewportSize({width:980,height:650});
        await buttons.nth(20).click();
        await stage.locator(".nd-puzzle__footer [data-hud-action=reset]").click();
        row.holdingAfterReset=await stage.locator(".p15.is-holding").count()===1;
      }
      if(n===2){
        await stage.locator('[data-ctl="relay:main"]').click();
        await stage.locator('.tk-root[data-status=failed]').waitFor();
        if(mode==="amateur")await stage.getByRole("button",{name:/Step back/}).click();
        await page.waitForTimeout(2300);
        row.hazard=await page.evaluate(()=>{const s=window.__sotgg.gameStore.getState();return {failure:!!s.secondChanceFailure,cinematic:s.cinematic?.definition.id??null,solved:s.progress.solvedPuzzleIds.includes("puzzle_02_substation_sheave_tensioner")};});
        if(row.hazard.failure){
          const retry=page.getByRole("button",{name:"Second Chance",exact:true});
          await retry.click({timeout:12000});
          row.retried=await page.evaluate(()=>!window.__sotgg.gameStore.getState().secondChanceFailure);
        }
      }
      if(n===11){
        // Compare a saved stationary puzzle against the same campaign after a normal solve.
        await buttons.nth(0).click();
        await page.evaluate(()=>window.__sotgg.gameStore.getState().saveSlot("autosave"));
        await page.reload();
        await page.getByRole("button",{name:/Load Case File/}).click();
        await page.getByRole("button",{name:/Resume last test session/}).click();
        await page.waitForFunction(()=>!!window.__sotgg);
        row.afterReload=await page.evaluate(()=>{const s=window.__sotgg.gameStore.getState();return {active:s.activePuzzle?.puzzleId??null,phase:s.phase,zone:s.progress.zoneId};});
        await page.waitForFunction(id=>window.__sotgg.gameStore.getState().engine.focusedHotspotId===id,anchor.hotspotId,{timeout:8000});
        const peer=await page.context().newPage();
        await peer.goto("http://localhost:5192/");
        await peer.getByRole("button",{name:/Load Case File/}).click();
        await peer.getByRole("button",{name:/Resume last test session/}).click();
        await peer.getByRole("button",{name:/3D Roam|Classic/}).waitFor();
        await page.bringToFront();
        await page.keyboard.press("e",{delay:120});await stage.waitFor();
        for(const [index,count,delta] of [[0,8,1],[1,3,1],[2,3,-1]]){
          for(let j=0;j<count;j++) if(delta===1)await buttons.nth(index).click();
          else {await buttons.nth(index).hover();await page.mouse.wheel(0,100);await page.waitForTimeout(40);}
        }
        await buttons.nth(3).click();row.guesses=0;
        for(let j=0;j<25&&await buttons.count()&&await page.evaluate(()=>!!window.__sotgg.gameStore.getState().activePuzzle);j++){
          await buttons.nth(4+j%5).click();row.guesses++;
        }
        row.campaignAward=await page.evaluate(id=>window.__sotgg.gameStore.getState().progress.solvedPuzzleIds.includes(id),anchor.puzzleId);
        const savedReward=()=>page.evaluate(id=>JSON.parse(localStorage.getItem("sotgg.playtest.v1.autosave")).progress.solvedPuzzleIds.includes(id),anchor.puzzleId);
        row.savedBeforePeerExit=await savedReward();
        await peer.getByRole("button",{name:/^Menu$/}).click();
        await peer.getByRole("button",{name:/Save & Return to Title/}).click();
        row.savedAfterPeerExit=await savedReward();await peer.close();
      }
    }else{
    const world = view === "world";
    if (n === 1) {
      const blade = stage.locator(world ? '[data-ctl="blade_sconces"]' : '[data-ctl="switch:sconces"]');
      await blade.focus();
      await page.keyboard.press("]");
      await page.waitForTimeout(125);
      row.afterBracket = world ? await blade.locator(".nd-world-strip__state").innerText() : await blade.getAttribute("aria-label");
      await stage.locator("[data-hud-action=reset]").click();
    }
    const control=view==="world"?stage.locator("[data-ctl]").first():stage.locator(".nd-puzzle__stage button").first();
    await control.press("Enter");
    const reset=stage.locator("[data-hud-action=reset]");
    await reset.dblclick();
    row.worldStatus=view==="world"?await page.evaluate(async()=>(await import("/src/puzzles/world/store.ts")).worldStageStore.getState().status):null;
    await stage.getByRole("button",{name:/Step back/}).click();
    await stage.waitFor({state:"hidden"});
    row.cleanExit=await page.evaluate(()=>!window.__sotgg.gameStore.getState().activePuzzle);
    // Read the saved chapter after closing; a partial action must not award the puzzle.
    row.unearnedReward=await page.evaluate(id=>window.__sotgg.gameStore.getState().progress.solvedPuzzleIds.includes(id),anchor.puzzleId);
    await page.waitForFunction(id=>window.__sotgg.gameStore.getState().engine.focusedHotspotId===id,anchor.hotspotId);
    await page.keyboard.press("e",{delay:120});
    await stage.waitFor();
    if(world)await page.waitForFunction(async()=>(await import("/src/puzzles/world/store.ts")).worldStageStore.getState().status==="ready");
    if(n===1){
      for(const socket of ["rack_3","riser_a","rack_1","riser_b"]){
        await stage.locator('[data-ctl="'+(world?"socket_":"socket:")+socket+'"]').press("Enter");
      }
      for(const [load,riser] of [["sconces","a"],["chandelier","a"],["motor","b"],["brake","b"],["hall","b"]]){
        const blade=stage.locator('[data-ctl="'+(world?"blade_":"switch:")+load+'"]');
        await blade.press((riser==="a")===world ? "[" : "]");
      }
    }else{
      // Use the turns indicated by the panel's watch log, starting from zero.
      for(const [direction,count] of [[-1,21],[1,7],[-1,12]]){
        const dial=world?stage.locator('[data-ctl="dial"]'):stage.getByRole("button",{name:direction===1?/STARBOARD \/ Right/:/PORT \/ Left/});
        for(let j=0;j<count;j++)await dial.press(world?(direction===1?"]":"["):"Enter");
        const lever=world?stage.locator('[data-ctl="lever"]'):stage.getByRole("button",{name:/Seat tumbler/});
        await lever.press("Enter");
      }
    }
    row.earnedSolve=await page.waitForFunction(id=>window.__sotgg.gameStore.getState().progress.solvedPuzzleIds.includes(id),anchor.puzzleId,{timeout:4500}).then(()=>true,()=>false);
    }
  }catch(e){row.error=e.message.split("\n")[0];}
  await context.close();
  await writeFile(new URL(handoff?"handoff.json":extended?"campaign-puzzles.json":"world.json",dir),JSON.stringify(rows,null,2)+"\n");
  console.log(n,mode,view,row.error??row.cleanExit);
 }
}finally{await browser.close();}
