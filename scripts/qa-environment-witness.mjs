// Render each listed witness through a fresh dev URL. Also measure the live camera's central ray.
import {syncProgress} from './qa-environment-state.mjs';
import fs from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const [input,output]=process.argv.slice(2);
const cases=JSON.parse(await fs.readFile(input));
await fs.mkdir(output,{recursive:true});
const b=await chromium.launch({channel:process.env.QA_BROWSER||'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
try {
 await Promise.all(Array.from({length:2},async()=>{
  for(let r=cases.shift();r;r=cases.shift()){
   const pg=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
   try{
    const params=new URLSearchParams({...Object.fromEntries(['level','tier','zone','time'].map(k=>[k,r[k]])),eye:r.eye.join(','),look:r.look.join(','),hud:'0'});
    await pg.goto('http://localhost:5194/?'+params,{waitUntil:'domcontentloaded'});
    await pg.waitForFunction(()=>window.__sotggCapture?.ready,null,{timeout:180000});
    await syncProgress(pg,r.zone,r.time);
    const hits=await pg.evaluate(async(pixels)=>{
     const {scene,levelDev:dev,camera,renderer}=window.__sotgg;
     const threeUrl=performance.getEntriesByType('resource').find(r=>/\/three\.js\?v=/.test(r.name)).name;
     const {Raycaster,Vector2}=await import(threeUrl);
     const {zoneAt}=await import('/src/levels/space.ts');
     const {isFeetValid}=await import('/src/engine/collision/world.ts');
     const meshes=[];
     scene.traverseVisible(o=>{if(o.isMesh && !o.name.startsWith('HIT_'))meshes.push(o);});
     const caster=new Raycaster(), hits=[];
     const samples=[-.65,0,.65].flatMap(y=>[-.78,0,.78].map(x=>[x,y]));
     for(const [px,py] of pixels) samples.push([px/640-1,1-py/360]);
     for(const [x,y] of samples){
      caster.setFromCamera(new Vector2(x,y),camera);caster.near=0;caster.far=260;
      const h=caster.intersectObjects(meshes,false)[0];
      if(h){
       let o=h.object;const path=[];
       while(o){if(o.name)path.unshift(o.name);o=o.parent;}
       hits.push({xy:[x,y],path,at:h.point.toArray().map(n=>+n.toFixed(4)),metres:+h.distance.toFixed(4)});
      }else hits.push(null);
     }
     const feet=camera.position.clone();feet.y-=1.62;
     return {eye:camera.position.toArray(),zoneAtFeet:zoneAt(dev.level.markers,feet.toArray()),validFeet:isFeetValid(dev.controller.collisionWorld,feet),hits};
    },r.pixels??[]);
    await fs.writeFile(output+'/'+r.id+'.json',JSON.stringify(hits));
    // CDP captures the final post-processed compositor surface in WebP at native resolution.
    const cdp=await pg.context().newCDPSession(pg);
    const {data}=await cdp.send('Page.captureScreenshot',{format:'webp',quality:90,fromSurface:true});
    await fs.writeFile(output+'/'+r.id+'.webp',Buffer.from(data,'base64'));
   }finally{await pg.close();}
  }
 }));
}finally{await b.close();}
