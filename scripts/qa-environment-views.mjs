// Executed in the loaded level dev view. Imports use the game's own Vite modules.
export async function planViews({zone, boundary, shots}) {
  const {levelDev: dev, camera} = window.__sotgg;
  const {isFeetValid} = await import('/src/engine/collision/world.ts');
  const {planInspection} = await import('/src/engine/camera/transitions.ts');
  const {sampleCinematicCamera} = await import('/src/cinematics/camera.ts');
  const {metasForZone} = await import('/src/puzzles/presentation/inspection-meta.ts');
  const world = dev.controller.collisionWorld;
  const mod = dev.level.modules[zone];
  const marker = dev.level.markers.zones.find(z=>z.zoneId===zone);
  const v = (...xyz)=>camera.position.clone().set(...xyz);
  const rounded = a=>a.map(n=>+n.toFixed(4));
  const poses = [], skipped = [];
  const dirs = Array.from({length:8},(_,i)=>[Math.sin(i*Math.PI/4),0,-Math.cos(i*Math.PI/4)]);
  dirs.push([0,1,-.0001],[0,-1,-.0001]);
  const add = (id, eye, directions=dirs)=>{
    for (const d of directions) poses.push({id, eye:rounded(eye), dir:rounded(d)});
  };
  const vector = q=>v(0,0,-1).applyQuaternion(q).toArray();
  const spawn = marker.spawn.position.slice();
  spawn[1] += 1.622;
  add('spawn',spawn);
  for(const n of mod.cameraNodes) add(n.nodeId,n.position,[...dirs,vector(camera.quaternion.clone().fromArray(n.quaternion))]);
  for (const s of shots) {
    const pose=sampleCinematicCamera(s,1,false);
    if (pose) add('film/'+s.id,pose.eye.toArray(),[...dirs, vector(pose.quaternion)]);
    else skipped.push('No engine pose for '+s.id);
  }
  const candidates = [], offsets=[0,.04,-.04,.16,-.16];
  let blocked=0;
  for (const [x,y,z,dx,dz] of boundary) {
    let found;
    for(const ox of offsets) {
      for(const oz of offsets) {
        if(isFeetValid(world,v(x+ox,y-1.62,z+oz))) {found=[x+ox,y,z+oz];break;}
      }
      if(found) break;
    }
    if(found) candidates.push({eye:found, dir:[dx,0,dz]});
    else blocked++;
  }
  const closest = (p,range=0)=>candidates.reduce((best,c)=>{
    const [x,y,z]=c.eye;
    const score=Math.abs(Math.hypot(x-p[0],z-p[2])-range)+2*Math.abs(y-p[1]);
    return score<best.score ? {score,eye:c.eye}:best;
  },{score:Infinity}).eye;
  for(const [i,box] of marker.volumes.entries()) {
    const xs=[box.min[0],box.max[0]], zs=[box.min[2],box.max[2]];
    const corners=xs.flatMap(x=>zs.map(z=>[x,z]));
    const edges=xs.map(x=>[x,(zs[0]+zs[1])/2]).concat(zs.map(z=>[(xs[0]+xs[1])/2,z]));
    for(const [j,[x,z]] of [...corners,...edges].entries()) {
      const eye=closest([x,Math.min(box.max[1],Math.max(box.min[1]+1.62,spawn[1])),z]);
      if(eye) add('volume/'+i+'/'+j,eye);
    }
  }
  for(const d of dev.level.markers.doors.filter(d=>d.fromZoneId===zone || d.toZoneId===zone)) {
    const s=dev.level.markers.nav.solids.find(s=>s.id===d.solidId);
    if(!s) {skipped.push('Missing solid '+d.doorId);continue;}
    const mid=s.min.map((n,i)=>(n+s.max[i])/2);
    const eye=closest(mid,1.1);
    if(eye) add(d.doorId,eye,[...dirs,v(...mid).sub(v(...eye)).normalize().toArray()]);
  }
  for(const [id,meta] of Object.entries(metasForZone(zone))) {
    const target=mod.hotspots.find(h=>h.hotspotId===id);
    const from=closest(meta.focus.toArray(),2)??spawn;
    const plan=planInspection(world,{eye:v(...from),quaternion:camera.quaternion},target,meta,camera);
    if(plan.ok) {
      add('puzzle/'+id,plan.value.to.eye.toArray(),[...dirs,vector(plan.value.to.quaternion)]);
      if(plan.value.path.length===0) skipped.push(id+' uses the planner stationary aim fallback from this approach');
    } else skipped.push(id+' '+plan.reason);
  }
  for (let i=0;i<candidates.length;i++) add('walk/'+i,candidates[i].eye,[candidates[i].dir]);
  const unique=new Map();
  for(const p of poses){
    const key=p.eye.join()+':'+p.dir.join();
    const prior=unique.get(key);
    if(prior) prior.id+=' '+p.id;
    else unique.set(key,p);
  }
  return {poses:[...unique.values()],blocked,skipped};
}
