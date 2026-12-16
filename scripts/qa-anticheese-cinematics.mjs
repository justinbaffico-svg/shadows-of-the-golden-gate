// Start each playback at an authored shot using a disposable test fixture.
// The baseline advances beats individually. Only real keyboard input requests a skip.
import {chromium} from "playwright";
import {readFile,readdir,writeFile} from "node:fs/promises";
const data=new URL("../src/data/cinematics/",import.meta.url);
const out=new URL("../docs/qa/anticheese/cinematics.json",import.meta.url);
const rows=process.argv.includes("--retry")?JSON.parse(await readFile(out,"utf8")).filter(r=>!r.error && r.same && r.retry!==false):[];
const browser=await chromium.launch({args:["--enable-unsafe-swiftshader"]});
const page=await browser.newPage({viewport:{width:720,height:420}});
try{
  await page.goto("http://localhost:5192/");
  await page.getByRole("button",{name:/Load Case File/}).waitFor();
  await page.evaluate(async()=>{
    const model=await import("/src/state/index.ts");
    const {cinematicBeats}=await import("/src/cinematics/timeline.ts");
    const snapshot=s=>JSON.stringify({flags:s.progress.flags,items:s.progress.inventory,clues:s.progress.clues,solved:s.progress.solvedPuzzleIds,
      history:s.progress.dialogueHistory,completed:s.progress.completedNodeIds,zone:s.progress.zoneId,dialogue:s.dialogue,phase:s.phase,failure:!!s.secondChanceFailure});
    window.qaShot=(def,shotIndex)=>{
      const live=model.gameStore;
      const reference=model.createGameStore({services:{storage:model.createMemorySaveStorage(),playtestStorage:model.createMemorySaveStorage()}});
      function setup(store){
        store.getState().loadPlaytest("parlor","amateur","classic");
        const base=store.getState().progress;
        const tree=model.getDialogueTree(def.treeId);
        const seed=tree?{...base,zoneId:tree.zoneId,era:tree.era}:base;
        if(def.handoff.mode==="secondChance"){
          const hazard={kind:"trap",flagId:"trapped_in_fort_point_magazine"};
          store.setState({progress:seed,secondChance:model.createSecondChanceSnapshot(1,hazard,seed,null)});
          store.getState().triggerSecondChance(tree.treeId);
        } else {
          const step=tree&&def.startNodeId?model.startDialogue(seed,{...tree,entryNodeId:def.startNodeId},def.id==="C1"?"cinematic":"world"):null;
          store.setState({progress:step?.progress??seed,dialogue:step?.session??null});
          store.getState().startCinematic(def);
        }
        const playback=store.getState().cinematic;
        if(playback?.definition.id!==def.id)throw Error("Fixture did not open "+def.id);
        return playback.token;
      }
      function advance(store,token,limit){
        for(let i=0;i<150;i++){
          const s=store.getState(),c=s.cinematic;
          if(!c||c.token!==token||c.beatIndex>=limit)return;
          s.advanceCinematicBeat(token,c.beatIndex);
        }
        throw Error("Unfinished beat traversal");
      }
      const rt=setup(reference);
      advance(reference,rt,Infinity);
      const expected=snapshot(reference.getState());
      const token=setup(live);
      const beat=cinematicBeats(def).findIndex(b=>b.shotIndices.includes(shotIndex));
      advance(live,token,beat);
      live.getState().setCinematicShot(token,shotIndex);
      window.qaResult=()=>({done:live.getState().cinematic?.token!==token,same:snapshot(live.getState())===expected,phase:live.getState().phase,seen:live.getState().seenCinematics.includes(def.id)});
    };
  });
  for(const f of (await readdir(data)).filter(f=>f.endsWith(".json")).sort()){
    const def=JSON.parse(await readFile(new URL(f,data)));
    for(const [index,shot] of def.shots.entries()){
      if(rows.some(r=>r.id===def.id && r.shot===shot.id))continue;
      const row={id:def.id,shot:shot.id};
      try{
        await page.evaluate(({def,index})=>window.qaShot(def,index),{def,index});
        await page.locator('[data-cinematic-id="'+def.id+'"]').waitFor({timeout:4000});
        await page.evaluate(async()=>{if(document.fullscreenElement)await document.exitFullscreen();});
        await page.setViewportSize({width:index%2===0?640:320,height:440});
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("Enter");
        // Exercise a browser fullscreen transition with a trusted user gesture.
        if(index===0){
          await page.evaluate(()=>{window.addEventListener("keydown",()=>{if(document.fullscreenElement)void document.exitFullscreen();else void document.documentElement.requestFullscreen().catch(()=>{});},{once:true,capture:true});});
          await page.keyboard.press("F8");
        }
        await page.keyboard.down("Space");
        await page.waitForTimeout(1600);
        await page.keyboard.up("Space");
        await page.waitForFunction(()=>window.qaResult().done,null,{timeout:8000});
        Object.assign(row,await page.evaluate(()=>window.qaResult()));
        if(def.handoff.mode==="secondChance"){
          const retry=page.getByRole("button",{name:"Second Chance",exact:true});
          await retry.dblclick({timeout:4000});
          row.retry=await page.evaluate(async()=>{const s=(await import("/src/state/index.ts")).gameStore.getState();return !s.dialogue&&!s.cinematic&&!s.secondChanceFailure&&s.phase==="playing";});
        }
      }catch(e){row.error=e.message.split("\n")[0];}
      rows.push(row);
    }
    console.log(def.id,rows.filter(r=>r.id===def.id && (!r.same||r.error)).map(r=>r.shot));
    await writeFile(out,JSON.stringify(rows,null,2)+"\n");
  }
}finally{await browser.close();}
process.exitCode=rows.some(r=>r.error||!r.same||r.retry===false)?1:0;
