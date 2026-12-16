// Run with the 5194 Vite server started from the same checkout.
// PYTHON must have Shapely. PLAYWRIGHT_MODULE may point at a local Playwright install.
import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {syncProgress} from './qa-environment-state.mjs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {walkViews} from './qa-environment-walk.mjs';
import {planViews} from './qa-environment-views.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root='docs/qa/environment', base='http://localhost:5194';
const ledger=root+'/ledger';
await fs.mkdir(ledger,{recursive:true});
const boundary=JSON.parse(execFileSync(process.env.PYTHON || 'python3',['scripts/qa-environment-boundary.py'],{maxBuffer:20e6}));
const scripts=[];
for(const name of await fs.readdir('src/data/cinematics')){
  if(name.endsWith('.json')) scripts.push(...JSON.parse(await fs.readFile('src/data/cinematics/'+name)).shots.filter(s=>s.kind==='ENGINE'));
}
const catalog=await fs.readFile('src/contracts/zones.ts','utf8');
const times=new Map([...catalog.matchAll(/zoneId: "(zone_[^"]+)",[\s\S]*?supportedTimesOfDay: (\[[^\]]+\])/g)].map(m=>[m[1],JSON.parse(m[2])]));
const browser=await chromium.launch({channel:process.env.QA_BROWSER || 'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
const seam=process.argv.includes('--seams');
const seams=seam ? JSON.parse(execFileSync(process.env.PYTHON || 'python3',['scripts/qa-environment-seams.py'],{maxBuffer:20e6})) : {};
const closure=process.argv.includes('--closures');
const walk=closure || process.argv.includes('--walk');
const perPage=walk?240:100, cols=walk?16:10;
async function capture({level,zone,time,tier,eye}) {
  const key=[zone,tier,time,...(closure?['closure']:walk?['walk']:seam?['seam']:[])].join('-');
  const manifest=ledger+'/'+key+'.json.gz';
  const previous=await fs.readFile(manifest).catch(()=>null);
  if(!process.argv.includes('--refresh') && previous && JSON.parse(gunzipSync(previous)).version===2) return;
  const page=await browser.newPage({viewport:{width:352,height:198},deviceScaleFactor:1});
  const q=new URLSearchParams({level,tier,zone,time,eye:eye.join(','),look:'0,0,0',hud:'0'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try {
    await page.goto(base+'/?'+q,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__sotggCapture?.ready,null,{timeout:180000});
    await syncProgress(page,zone,time);
    const bundle=seam ? {poses:seams[tier+'/'+zone]??[],blocked:0,skipped:[]} : await page.evaluate(walk?walkViews:planViews,{zone,closure,boundary:boundary[tier]?.[zone]??boundary[zone],shots:scripts.filter(s=>s.zoneId===zone)});
    await page.evaluate(async()=>{
      const {renderer,levelDev,camera} = window.__sotgg;
      const fiber=performance.getEntriesByType('resource').find(r=>r.name.includes('/@react-three_fiber.js')).name;
      const {_roots}=await import(fiber);
      const state=_roots.get(renderer.domElement).store.getState();
      state.setFrameloop('never');
      const fixed=levelDev.fixedEye;
      const lookAt=camera.lookAt.bind(camera);
      let target;
      camera.lookAt=(...args)=>target ? lookAt(...target) : lookAt(...args);
      let tick=state.clock.elapsedTime;
      window.qaDraw=async(p)=>{
        fixed.splice(0,3,...p.eye);
        target=p.eye.map((n,i)=>n+p.dir[i]);
        const prior=levelDev.driver.visibilityKey;
        state.advance(tick+=1/60,true);
        if(levelDev.driver.visibilityKey!==prior) {
          await new Promise(r=>setTimeout(r,0));
          state.advance(tick+=1/60,true);
        }
        if(camera.position.distanceToSquared(camera.position.clone().fromArray(p.eye))>1e-8) throw Error('Camera pose mismatch');
        if(window.__sotggCapture.zoneId!==new URLSearchParams(location.search).get('zone')) throw Error('Zone changed');
      };
    });
    const sheets=[];
    for(let offset=0;offset<bundle.poses.length;offset+=perPage) {
      const poses=bundle.poses.slice(offset,offset+perPage);
      const data=await page.evaluate(async({poses,cols,offset,walk})=>{
        const canvas=document.createElement('canvas'), w=walk?96:160,h=walk?54:90;
        canvas.width=w*cols;canvas.height=(h+14)*Math.ceil(poses.length/cols);
        const ctx=canvas.getContext('2d',{alpha:false});
        ctx.font='11px monospace';ctx.fillStyle='white';
        for(const [i,p] of poses.entries()){
          await window.qaDraw(p);
          const x=i%cols*w,y=Math.floor(i/cols)*(h+14);
          ctx.drawImage(window.__sotgg.renderer.domElement,x,y,w,h);
          ctx.fillText(String(offset+i+1)+' '+p.id.split(' ')[0].slice(0,17),x+2,y+h+11);
        }
        return canvas.toDataURL('image/webp',.76).split(',')[1];
      },{poses,cols,offset,walk});
      const path='captures/'+key+'-'+String(sheets.length+1).padStart(2,'0')+'.webp';
      await fs.writeFile(root+'/'+path,Buffer.from(data,'base64'));
      sheets.push(path);
    }
    if(errors.length) throw Error(errors.join('\n'));
    await fs.writeFile(manifest,gzipSync(JSON.stringify({version:2,...bundle,level,zone,tier,time,sheets})));
    console.log(key,bundle.poses.length,'frames');
  } finally {await page.close();}
}
const jobs=[];
for(const f of (await fs.readdir('src/levels/data')).filter(f=>/^level_[1-9]/.test(f)).sort()){
  const m=JSON.parse(await fs.readFile('src/levels/data/'+f));
  for(const z of m.zones) for(const tier of ['mobile','laptop']) for(const time of times.get(z.zoneId)){
    jobs.push({level:m.levelId,zone:z.zoneId,time,tier,eye:z.spawn.position.map((n,i)=>n+(i===1?1.622:0))});
  }
}
try {
  await Promise.all(Array.from({length:Number(process.env.QA_JOBS??2)},async()=>{
    while(jobs.length) await capture(jobs.shift());
  }));
} finally {await browser.close();}
