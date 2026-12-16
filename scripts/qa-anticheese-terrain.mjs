// Approach nearby walkable boundaries and solid furniture, including authored kerbs.
// Candidate locations are fixtures. Movement between the recorded start and end
// is always real Shift+W input in the rendered local level.
import { chromium } from "playwright";
import { readdir, readFile, writeFile } from "node:fs/promises";
const source = new URL("../src/levels/data/", import.meta.url);
const output = new URL("../docs/qa/anticheese/terrain.json", import.meta.url);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const rows = [];
try {
  const page = await browser.newPage({ viewport: { width: 450, height: 300 } });
  for (const name of (await readdir(source)).filter(f => f.endsWith(".markers.json") && !f.startsWith("level_0")).sort()) {
    const level = JSON.parse(await readFile(new URL(name, source)));
    for (const zone of level.zones) {
      await page.goto("http://localhost:5192/?level=" + level.levelId + "&zone=" + zone.zoneId + "&tier=mobile&hud=0");
      await page.waitForFunction(() => window.__sotggCapture?.ready, null, { timeout: 60000 });
      const candidates = await page.evaluate(async ({ zone, solids }) => {
        const { isFeetValid } = await import("/src/engine/collision/world.ts");
        const rig = window.__sotgg.levelDev.controller;
        const world = rig.collisionWorld;
        const inside = (x,y,z) => zone.volumes.some(v => [x,y+1,z].every((n,i) => n>=v.min[i] && n<=v.max[i]));
        const selected = [];
        function test(kind, id, x, z, nx, nz, patch) {
          const feet = [x, patch.y + world.spec.skin, z];
          if (!inside(...feet) || !isFeetValid(world,rig.capsuleState.feet.clone().fromArray(feet),world.spec)) return false;
          if(!rig.restore({...rig.snapshot(),mode:"free",feet,yaw:Math.atan2(-nx,-nz),pitch:0}).ok) return false;
          selected.push({kind,id,feet,yaw:Math.atan2(-nx,-nz)});
          return true;
        }
        edge: for(const p of world.patches) for(const edge of world.groupEdges[p.group]) for(const f of [0.5,0.2,0.8]) {
          const x=edge.ax+(edge.bx-edge.ax)*f+edge.inx*0.46;
          const z=edge.az+(edge.bz-edge.az)*f+edge.inz*0.46;
          if(x>=p.minX && x<=p.maxX && z>=p.minZ && z<=p.maxZ && test("floor edge",p.id,x,z,-edge.inx,-edge.inz,p)) break edge;
        }
        for (const [kind,pattern] of [["kerb",/kerb|curb/i], ["prop",/desk|bench|crate|table|bollard|plinth|cabinet|wheel|machine|dresser|barrel|safe/i]]) {
          solid: for(const s of solids.filter(o=>pattern.test(o.id)&&!o.id.startsWith("door"))) {
            const cx=(s.min[0]+s.max[0])/2, cz=(s.min[2]+s.max[2])/2;
            for(const [x,z,nx,nz] of [[s.min[0]-.46,cz,1,0],[s.max[0]+.46,cz,-1,0],[cx,s.min[2]-.46,0,1],[cx,s.max[2]+.46,0,-1]]) {
              for(const p of world.patches){
                if(x<p.minX||x>p.maxX||z<p.minZ||z>p.maxZ||s.max[1]<=p.y||s.min[1]>p.y+1.6)continue;
                if(test(kind,s.id,x,z,nx,nz,p))break solid;
              }
            }
          }
        }
        return selected;
      }, {zone,solids:level.nav.solids});
      const row = {zone:zone.zoneId, approaches:[]};
      rows.push(row);
      for(const c of candidates)for(const angle of [0,0.48]){
        await page.evaluate(({c,angle})=>{
          const rig=window.__sotgg.levelDev.controller;
          if(!rig.restore({...rig.snapshot(),mode:"free",feet:c.feet,yaw:c.yaw+angle,pitch:0}).ok)throw Error("Start refused");
        },{c,angle});
        await page.keyboard.down("Shift");await page.keyboard.down("w");await page.waitForTimeout(420);
        await page.keyboard.up("w");await page.keyboard.up("Shift");
        const end=await page.evaluate(async()=>{
          const {isFeetValid}=await import("/src/engine/collision/world.ts");
          const rig=window.__sotgg.levelDev.controller;
          return {feet:rig.snapshot().feet,support:rig.capsuleState.supportId,valid:isFeetValid(rig.collisionWorld,rig.capsuleState.feet,rig.collisionWorld.spec)};
        });
        row.approaches.push({kind:c.kind,target:c.id,angle,start:c.feet,end});
      }
      await writeFile(output,JSON.stringify(rows,null,2)+"\n");
    }
  }
}finally{await browser.close();}
