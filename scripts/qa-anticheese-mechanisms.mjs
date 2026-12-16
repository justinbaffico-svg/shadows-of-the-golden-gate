// Focused gameplay checks in the official, isolated puzzle preview.
import {chromium} from "playwright";
import {readFile,readdir,writeFile} from "node:fs/promises";
const b=await chromium.launch();
const output=new URL("../docs/qa/anticheese/mechanisms.json",import.meta.url);
const evidence={network:[],optics:[],hazards:[],touch:[]};
try{
 let p=await b.newPage({hasTouch:true,viewport:{width:1280,height:800}});
 const open=async(n,mode)=>{
   await p.goto("http://localhost:5192/puzzles.html?puzzle="+n+"&mode="+mode);
   await p.getByRole("button",{name:"Open mechanism",exact:true}).click();
   await p.locator(".nd-puzzle__stage button").first().waitFor();
 };
 const buttons=p.locator(".nd-puzzle__stage button");
 for(const mode of ["amateur","master"]){
   await open(11,mode);
   // Use the three calibration values written on the player-visible optical note.
   await buttons.nth(0).focus();
   for(const [index,steps,delta] of [[0,8,1],[1,3,1],[2,3,-1]]){
     for(let j=0;j<steps;j++){
       if(delta===1)await buttons.nth(index).click();
       else {await buttons.nth(index).hover();await p.mouse.wheel(0,100);await p.waitForTimeout(35);}
     }
   }
   await buttons.nth(3).click();
   const outcome=p.locator(".preview-outcome");
   let guesses=0;
   for(let i=0;i<25 && (await outcome.innerText())==="Playing";i++){
     await buttons.nth(4+(i%5)).click();
     guesses++;
   }
   evidence.optics.push({mode,guesses,outcome:(await outcome.innerText()).split(" ")[0]});
   for(const action of ["wait","stepBack"]){
     await open(2,mode);
     await p.locator('[data-ctl="relay:main"]').click();
     await p.locator('.tk-root[data-status=failed]').waitFor();
     if(action==="stepBack")await p.getByRole("button",{name:/Step back/}).click();
     await p.waitForTimeout(2200);
     evidence.hazards.push({mode,action,outcome:(await outcome.innerText()).split(" ").slice(0,2).join(" ").replaceAll("\u2014","").trim()});
   }
 }
 for(const n of [15,1])for(const variant of ["baseline","prototype"]){
   await p.setViewportSize({width:844,height:390});
   await open(n,"master");
   await p.addStyleTag({content:".preview-toolbar,.nd-puzzle__footer .nd-segmented:has(.nd-dev){display:none}"});
   if(variant==="prototype")await p.addStyleTag({content:await readFile(new URL("prototype.css",output),"utf8")});
   const stage=p.locator(".nd-puzzle__stage");
   await stage.evaluate(s=>s.scrollTop=0);
   const target=n===15?p.getByRole("button",{name:/arch bevel 4 of 7/}):p.getByRole("button",{name:/Riser A fuse socket/});
   const bounds=await target.evaluate(e=>{const box=e.getBoundingClientRect(),stage=e.closest(".nd-puzzle__stage").getBoundingClientRect();return {top:Math.round(box.top-stage.top),bottom:Math.round(box.bottom-stage.top)};});
   let tapped=true;try{await target.tap({timeout:1300});}catch{tapped=false;}
   evidence.touch.push({n,variant,...bounds,tapped});
 }
 // Observe only ordinary puzzle module responses. Record presence of a test-only
 // helper, without storing its source, decoding an answer or invoking it.
 await p.setViewportSize({width:1280,height:800});
 const assets=new URL("../dist/assets/",import.meta.url);
 const js=(await readdir(assets)).filter(name=>name.endsWith(".js"));
 for(let n=1;n<=24;n++){
   await p.close();
   p=await b.newPage();
   const match=p.waitForResponse(r=>{
     const path=new URL(r.url()).pathname;
     return r.status()===200 && path.startsWith("/src/puzzles/") && (n>=7 && n<=13 ? path.includes("/catB_history/") : path.includes("/puzzle_"+String(n).padStart(2,"0")+"_")) && /\/(logic|model)\.ts$/.test(path);
   },{timeout:15000}).catch(()=>null);
   await open(n,"master");
   const response=await match;
   const body=response?await response.text():"";
   const explicit=/function solution\s*\(/.test(body);
   const prefix="puzzle_"+String(n).padStart(2,"0")+"_";
   const files=js.filter(f=>f.startsWith(prefix));
   if(n===1)files.push(...js.filter(f=>f.startsWith("logic-")));
   let productionHelper=false;
   for(const f of files)if(/\bsolution:/.test(await readFile(new URL(f,assets),"utf8")))productionHelper=true;
   evidence.network.push({n,module:response?new URL(response.url()).pathname:null,devStatus:response?.status()??null,explicitTestSolver:explicit,productionHelper});
 }
}finally{await writeFile(output,JSON.stringify(evidence,null,2)+"\n");await b.close();}
