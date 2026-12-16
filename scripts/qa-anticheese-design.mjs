import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
const dir=new URL("../docs/qa/anticheese/",import.meta.url);
const variant=process.argv[2]??"baseline";
if(!["baseline","revised"].includes(variant))throw new Error("Expected baseline or revised");
const browser=await chromium.launch();
const metrics=[];
try {
  const sheet=await browser.newPage();
  for (const [device,width,height] of [["desktop",1280,800],["landscape",844,390],["phone",390,844],["narrow",320,640]]) {
    const p=await browser.newPage({viewport:{width,height},hasTouch:device!=="desktop",isMobile:device!=="desktop"});
    const captures=[];
    for(let puzzle=1;puzzle<=24;puzzle++){
      if(variant==="revised" && ![15,21,23].includes(puzzle)) continue;
      await p.goto("http://localhost:5192/puzzles.html?puzzle="+puzzle+"&mode=master");
      await p.getByRole("button",{name:"Open mechanism",exact:true}).click();
      await p.locator(".nd-puzzle__stage button").first().waitFor();
      // Approximate the campaign footprint by hiding the preview toolbar and dev-only footer group.
      await p.addStyleTag({content:".preview-toolbar,.nd-puzzle__footer .nd-segmented:has(.nd-dev){display:none}"});
      if(variant==="revised") await p.addStyleTag({content:await readFile(new URL("prototype.css",dir),"utf8")});
      await p.locator(".nd-puzzle__stage").evaluate(s=>{s.scrollTop=0;s.scrollLeft=0;});
      const m=await p.evaluate(()=>{
        const stage=document.querySelector(".nd-puzzle__stage");
        const box=stage.getBoundingClientRect();
        const controls=[...stage.querySelectorAll("button")].filter(e=>e.getBoundingClientRect().width>0);
        return {stageHeight:Math.round(box.height),scrollX:stage.scrollWidth-stage.clientWidth,scrollY:stage.scrollHeight-stage.clientHeight,
          controls:controls.length,visibleControls:controls.filter(e=>{const b=e.getBoundingClientRect();return b.top>=box.top-1 && b.bottom<=box.bottom+1 && b.left>=box.left-1 && b.right<=box.right+1;}).length};
      });
      metrics.push({device,puzzle,...m});
      if((device==="phone" || device==="landscape") && [15,21,23].includes(puzzle)) {
        await p.screenshot({path:new URL(variant+"-"+device+"-"+puzzle+".jpg",dir).pathname,type:"jpeg",quality:86});
      }
      if(device!=="narrow"){
        const img=await p.screenshot({type:"jpeg",quality:78});
        captures.push('<figure><img src="data:image/jpeg;base64,'+img.toString("base64")+'"><figcaption>'+String(puzzle).padStart(2,"0")+'</figcaption></figure>');
      }
    }
    if(captures.length && variant==="baseline"){
      await sheet.setViewportSize({width:device==="desktop"?1440:1120,height:800});
      await sheet.setContent('<style>*{box-sizing:border-box}body{margin:0;background:#14201f;color:#e6dfcc;font:16px Georgia;display:grid;grid-template-columns:repeat('+ (device==="phone"?8:4)+',1fr);gap:5px}figure{margin:0}img{width:100%;display:block}figcaption{padding:2px 6px}</style>'+captures.join(""));
      await sheet.screenshot({path:new URL(variant+"-"+device+".jpg",dir).pathname,type:"jpeg",quality:89,fullPage:true});
    }
    await p.close();
  }
  await writeFile(new URL(variant+"-layout.json",dir),JSON.stringify(metrics,null,2)+"\n");
}finally{await browser.close();}
