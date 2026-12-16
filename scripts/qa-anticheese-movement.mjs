// Each approach starts at a capsule-valid fixture pose on the level preview.
// Only keyboard events move the player after placement. The preview opens story gates.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const directory = new URL("../src/levels/data/",import.meta.url);
const out = new URL("../docs/qa/anticheese/movement.json",import.meta.url);
const browser = await chromium.launch({args:["--enable-unsafe-swiftshader"]});
const rows=process.argv.includes("--remaining")?JSON.parse(await readFile(out,"utf8")):[];
const page=await browser.newPage({viewport:{width:360,height:240}});
function faces(zone, level) {
  const checks=[];
  for(const [v,vol] of zone.volumes.entries()){
    for(const axis of [0,2]) for(const sign of [-1,1]){
      const coordinate=(sign<0?vol.min:vol.max)[axis];
      const other=2-axis;
      const starts=[];
      for(const f of [0.5,0.25,0.75,0.1,0.9]) for(const inset of [0.55,0.9,1.5]){
        const point=[0,0,0];
        point[axis]=coordinate-inset*sign;
        point[other]=vol.min[other]+(vol.max[other]-vol.min[other])*f;
        for(const s of level.nav.supports){
          if (s.y+1 < vol.min[1] || s.y+1 > vol.max[1]) continue;
          if (point[0]<s.minXZ[0] || point[0]>s.maxXZ[0] || point[2]<s.minXZ[1] || point[2]>s.maxXZ[1]) continue;
          starts.push([point[0],s.y,point[2]]);
        }
      }
      const target=vol.min.map((n,i)=>(n+vol.max[i])/2);
      target[axis]=coordinate;
      checks.push({target,id:'v'+v+'/'+(axis===0?'x':'z')+sign,starts,yaw:Math.atan2(axis===0?-sign:0,axis===2?-sign:0)});
    }
  }
  for(const door of level.doors.filter(d=>[d.fromZoneId,d.toZoneId].includes(zone.zoneId))){
    const s=level.nav.solids.find(s=>s.id===door.solidId);
    if(!s){checks.push({id:door.doorId,starts:[],yaw:0});continue;}
    const axis=(s.max[0]-s.min[0]<s.max[2]-s.min[2])?0:2;
    const starts=[];
    for(const side of [-1,1]) for(const offset of [0.65,1,1.6]){
      const p=s.min.map((n,i)=>(n+s.max[i])/2);
      p[1]=s.min[1];p[axis]=(side<0?s.min[axis]:s.max[axis])+side*offset;
      if (zone.volumes.some(vol=>p.every((x,i)=>x+(i===1?1:0)>=vol.min[i] && x+(i===1?1:0)<=vol.max[i]))) {
        starts.push({feet:p,yaw:Math.atan2(axis===0?side:0,axis===2?side:0)});
      }
    }
    checks.push({target:s.min.map((n,k)=>(n+s.max[k])/2),id:door.doorId,starts,yaw:0});
  }
  return checks;
}
try{
 for(const file of (await readdir(directory)).filter(f=>!f.startsWith("level_0")).sort()){
  const level=JSON.parse(await readFile(new URL(file,directory)));
  for(const zone of level.zones){
    await page.goto("http://localhost:5192/?level="+level.levelId+"&zone="+zone.zoneId+"&tier=mobile&hud=0");
    await page.waitForFunction(()=>window.__sotggCapture?.ready,{},{timeout:60000});
    await page.evaluate(async()=>{
      const {isFeetValid}=await import("/src/engine/collision/world.ts");
      const {DEFAULT_CAPSULE}=await import("/src/engine/collision/types.ts");
      const rt=window.__sotgg.levelDev;
      window.qaCheckFeet=feet=>isFeetValid(rt.controller.collisionWorld,rt.controller.capsuleState.feet.clone().fromArray(feet),DEFAULT_CAPSULE);
    });
    for(const check of faces(zone,level)){
      const existing=rows.find(r=>r.zone===zone.zoneId && r.face===check.id);
      if(existing?.approaches.length)continue;
      const row=existing??{zone:zone.zoneId,face:check.id,approaches:[]};
      if(!existing)rows.push(row);
      // A volume can end inside a wall or above a stair. Approach from the nearest
      // valid authored support in the zone when its boundary has no on-foot start.
      if(check.target){
        const options=[];
        for(const s of level.nav.supports){
          for(const fraction of [0.12,0.5,0.88])for(const side of [0.12,0.5,0.88]){
            const feet=[s.minXZ[0]+(s.maxXZ[0]-s.minXZ[0])*fraction,s.y,s.minXZ[1]+(s.maxXZ[1]-s.minXZ[1])*side];
            if(!zone.volumes.some(v=>feet.every((x,i)=>x+(i===1?1:0)>=v.min[i]&&x+(i===1?1:0)<=v.max[i])))continue;
            const dx=check.target[0]-feet[0],dz=check.target[2]-feet[2];
            options.push({feet,d:Math.hypot(dx,dz),yaw:Math.atan2(-dx,-dz),fallback:true});
          }
        }
        check.starts.push(...options.sort((a,b)=>a.d-b.d));
      }
      for(const angle of [0,0.48]){
        const initial=await page.evaluate(({check,angle})=>{
          const rig=window.__sotgg.levelDev.controller;
          for(const start of check.starts){
            const feet=[...(start.feet??start)];
            feet[1]+=rig.collisionWorld.spec.skin;
            if(!window.qaCheckFeet(feet))continue;
            const snap={...rig.snapshot(),feet,yaw:(start.yaw??check.yaw)+angle,pitch:0};
            if(rig.restore(snap).ok)return {feet:snap.feet,yaw:snap.yaw,fallback:!!start.fallback,distance:start.d};
          }
          return null;
        },{check,angle});
        if(!initial) break;
        await page.keyboard.down("Shift");await page.keyboard.down("w");
        await page.waitForTimeout(480);
        await page.keyboard.up("w");await page.keyboard.up("Shift");
        const end=await page.evaluate(()=>{
          const rt=window.__sotgg.levelDev,feet=rt.controller.snapshot().feet;
          return {feet,zone:rt.currentZoneId,valid:window.qaCheckFeet(feet),support:rt.controller.capsuleState.supportId};
        });
        row.approaches.push({angle,start:initial.feet.map(n=>+n.toFixed(3)),yaw:initial.yaw,...(initial.fallback?{approachDistance:+initial.distance.toFixed(2)}:{}),end:end.feet.map(n=>+n.toFixed(3)),valid:end.valid,support:end.support,zone:end.zone});
      }
    }
    await writeFile(out, JSON.stringify(rows)+"\n");console.log(zone.zoneId);
  }
 }
}finally{await browser.close();}
