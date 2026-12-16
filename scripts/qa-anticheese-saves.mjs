// Use a fresh browser profile. Only disposable local playtest autosaves are exercised.
import { chromium } from "playwright";
import {writeFile} from "node:fs/promises";
const c=await chromium.launch(),ctx=await c.newContext({viewport:{width:800,height:600}});
const p=await ctx.newPage();
const out=new URL("../docs/qa/anticheese/saves.json",import.meta.url);
const rows=[];
const key="sotgg.playtest.v1.autosave";
const button=(p,name)=>p.getByRole("button",{name});
async function picker(p){
  await p.goto("http://localhost:5192/");
  await button(p,/Load Case File/).click();
  await button(p,/Test case files/).click();
}
async function resume(p){
  await picker(p);
  await button(p,/Resume last test session/).click();
  await button(p,/3D Roam|Classic/).waitFor();
  await p.waitForFunction(()=>!!window.__sotgg);
}
async function save(p){
  await button(p,/^Menu$/).click();
  await button(p,/Save & Return to Title/).click();
  await button(p,/Load Case File/).waitFor();
}
const hints=p=>p.evaluate(()=>window.__sotgg.gameStore.getState().progress.revealedHintTiers);
try{
 for(const index of [1,2,5,6,7]){
  await picker(p);
  await p.locator(".nd-case-files button").nth(index).click();
  await button(p,/3D Roam/).waitFor();
  const raw=await p.evaluate(k=>localStorage.getItem(k),key);
  const base=JSON.parse(raw);
  const old={...base};
  for(const k of ["dialogue","seenCinematics","secondChanceFailure"])delete old[k];
  await p.evaluate(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify(old)]);
  await resume(p);
  const oldLoaded=await p.evaluate(()=>{const s=window.__sotgg.gameStore.getState();return {phase:s.phase,zone:s.progress.zoneId,flags:s.progress.flags.length,items:s.progress.inventory.length,clues:s.progress.clues.length};});
  await save(p);
  await p.evaluate(k=>localStorage.setItem(k,"{"),key);
  await picker(p);
  rows.push({zone:base.progress.zoneId,oldLoaded,oldRewardCountsMatch:oldLoaded.flags===base.progress.flags.length&&oldLoaded.items===base.progress.inventory.length&&oldLoaded.clues===base.progress.clues.length,
    corruptResumeOffered:await button(p,/Resume last test session/).count()!==0,freshChapters:await p.locator(".nd-case-files button:enabled").count()});
 }
 await picker(p);
 await p.locator(".nd-case-files button").last().click();
 await button(p,/3D Roam/).waitFor();
 const peer=await ctx.newPage();
 await resume(peer);
 const before=await hints(peer);
 await button(p,/^Phone$/).click();
 const sms=button(p,/Text for a hint|Ask for more/);
 for(let j=0;j<3;j++)await sms.first().click();
 await button(p,/Hang up/).click();
 const earned=await hints(p);
 await save(p);
 const firstSaved=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).progress.revealedHintTiers,key);
 await save(peer);
 await resume(p);
 rows.push({twoTabs:{before,earned,firstSaved,afterStaleSave:await hints(p)}});
 await writeFile(out,JSON.stringify(rows,null,2)+"\n");
}finally{await c.close();}
