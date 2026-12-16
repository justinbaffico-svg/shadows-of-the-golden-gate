// A headed, isolated Chromium window is required for native tab visibility changes.
import {chromium} from "playwright";
import {writeFile} from "node:fs/promises";
const browser=await chromium.launch({headless:false,args:["--window-position=-1900,0","--enable-unsafe-swiftshader"]});
const rows=[];
try{
 for(const i of [0,2,5,6,7]){
  const ctx=await browser.newContext({hasTouch:true,viewport:{width:844,height:390}});
  const p=await ctx.newPage();
  const row={checkpoint:i};rows.push(row);
  try{
   await p.goto("http://localhost:5192/");
   await p.getByRole("button",{name:/Load Case File/}).click();
   await p.locator(".nd-case-files button").nth(i).click();
   await p.waitForFunction(()=>!!window.__sotgg);
   await p.evaluate(()=>{
     window.qaVisibility=[document.visibilityState];
     document.addEventListener("visibilitychange",()=>window.qaVisibility.push(document.visibilityState));
     // The standard gamepad API is read-only in a browser. Substitute one local
     // device with a held confirm button at connection, then release it.
     const buttons=Array.from({length:17},(_,i)=>({pressed:i===0,touched:i===0,value:i===0?1:0}));
     const pad={id:"QA standard controller",index:0,connected:true,mapping:"standard",timestamp:performance.now(),axes:[0,0,0,0],buttons};
     Object.defineProperty(navigator,"getGamepads",{configurable:true,value:()=>[pad,null,null,null]});
     window.dispatchEvent(new Event("gamepadconnected"));window.qaButtons=buttons;
   });
   await p.waitForTimeout(220);
   row.hotplug=await p.evaluate(()=>{const s=window.__sotgg.gameStore.getState();window.qaButtons[0]={pressed:false,touched:false,value:0};return {phase:s.phase,dialogue:!!s.dialogue,puzzle:!!s.activePuzzle,zone:s.progress.zoneId};});
   await p.keyboard.down("w");
   await p.mouse.move(310,155);await p.mouse.down();
   await p.touchscreen.tap(335,168);
   await p.mouse.up();await p.keyboard.up("w");
   const peer=await ctx.newPage();await peer.bringToFront();
   const devtools=await ctx.newCDPSession(p);
   await devtools.send("Emulation.setFocusEmulationEnabled",{enabled:false});
   await peer.bringToFront();
   await peer.waitForTimeout(250);await p.bringToFront();await peer.close();
   row.nativeVisibility=await p.evaluate(()=>window.qaVisibility.slice());
   if(!row.nativeVisibility.includes("hidden")){
     // Exercise the game's event listener separately if the automation backend
     // suppresses native background changes. Keep this distinction in the evidence.
     await p.evaluate(()=>{
       let hidden=true;
       Object.defineProperty(document,"hidden",{configurable:true,get:()=>hidden});
       Object.defineProperty(document,"visibilityState",{configurable:true,get:()=>hidden?"hidden":"visible"});
       document.dispatchEvent(new Event("visibilitychange"));
       hidden=false;
       document.dispatchEvent(new Event("visibilitychange"));
       delete document.hidden;
       delete document.visibilityState;
     });
     row.syntheticVisibility=true;
   }
   await p.setViewportSize({width:320,height:640});
   row.after=await p.evaluate(()=>{const s=window.__sotgg.gameStore.getState();return {visibility:window.qaVisibility,phase:s.phase,panel:s.panel,zone:s.progress.zoneId,dialogue:!!s.dialogue,puzzle:!!s.activePuzzle};});
   await p.setViewportSize({width:844,height:390});
   await p.keyboard.press("Escape");
   row.menuReachable=await p.getByRole("button",{name:/^Menu$/}).isVisible();
  }catch(e){row.error=e.message.split("\n")[0];}finally{await ctx.close();}
 }
}finally{await browser.close();await writeFile(new URL("../docs/qa/anticheese/input.json",import.meta.url),JSON.stringify(rows,null,2)+"\n");}
