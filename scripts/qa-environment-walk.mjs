// Additional perimeter views, joined with the same capsule step used by the free-roam rig.
export async function walkViews({zone,boundary,closure=false}) {
  const {camera, levelDev:dev}=window.__sotgg, world=dev.controller.collisionWorld;
  const {advanceCapsule,isFeetValid,findSupport}=await import('/src/engine/collision/index.ts');
  const dirs=Array.from({length:8},(_,i)=>[Math.sin(i*Math.PI/4),0,-Math.cos(i*Math.PI/4)]);
  dirs.push([0,1,-.0001],[0,-1,-.0001]);
  const vector=(...a)=>camera.position.clone().set(...a);
  const poses=[],skipped=[],unique=new Set();
  let blocked=0,walked=0,ring=-1,st=null,last=null;
  function add(id,eye,directions) {
    for(const dir of directions){
      const pose={id,eye:eye.map(n=>+n.toFixed(4)),dir:dir.map(n=>+n.toFixed(4))};
      const key=pose.eye+':'+pose.dir;
      if(!unique.has(key)){unique.add(key);poses.push(pose);}
    }
  }
  const mod=dev.level.modules[zone];
  const {worldViewEntry}=await import('/src/puzzles/world/registry.ts');
  const {firstAnchorInZone}=await import('/src/puzzles/presentation/inspection-meta.ts');
  const {mountFromAnchor}=await import('/src/puzzles/world/mount.ts');
  const {loadWorldGltf,visibleBounds}=await import('/src/puzzles/world/model-loader.ts');
  const {subFrameInArea,wholeDeviceFrame,defaultFrameInsets}=await import('/src/puzzles/world/framing.ts');
  for(const h of (closure?[]:mod.hotspots).filter(h=>h.target.kind==='puzzle')){
    const puzzle=h.target.puzzleId, m=worldViewEntry(puzzle)?.manifest;
    if(!m)continue;
    const a=firstAnchorInZone(puzzle,zone);
    if(!a){skipped.push(puzzle+' has no world anchor in this zone');continue;}
    const mount=mountFromAnchor(a,camera.position.toArray());
    const viewport=dev.tier==='mobile'?{width:844,height:390}:{width:1280,height:720};
    const lens={mount,viewport,insets:defaultFrameInsets(viewport),camera};
    const bounds=visibleBounds((await loadWorldGltf(m.modelUrl)).scene);
    const all=[wholeDeviceFrame({...lens,bounds,mountOffset:m.mountOffset}),...(m.subFrames??[]).map(frame=>subFrameInArea({...lens,frame}))];
    for(const [i,p] of all.entries()) add('world/'+puzzle+'/'+i,p.eye,[...dirs,vector(0,0,-1).applyQuaternion(camera.quaternion.clone().fromArray(p.quaternion)).toArray()]);
  }
  if(closure){
    const rings=Map.groupBy(boundary,point=>point[6]);
    boundary=[...rings.values()].flatMap(points=>[points.at(-1),points[0]]);
  }
  const offsets=[0,.04,-.04,.16,-.16];
  for(const [i,[x,y,z,dx,dz,corner,r]] of boundary.entries()){
    let target;
    for(const ox of offsets){
      for(const oz of offsets){
        const p=vector(x+ox,y-1.62,z+oz);
        if(isFeetValid(world,p)){target=p;break;}
      }
      if(target)break;
    }
    if(!target){blocked++;last=null;continue;}
    if(r!==ring || !last){st=null;ring=r;}
    if(st){
      const d=target.clone().sub(st.feet);d.y=0;
      const length=d.length(), count=Math.max(1,Math.ceil(length/.20));
      const velocity=d.multiplyScalar(1/(count*.1));
      // Give a straight, constant-speed segment its entry velocity; collisions are still resolved.
      st.velocity.copy(velocity);
      for(let j=0;j<count;j++){
        const prev=st.feet;
        const step=advanceCapsule(world,st,velocity,.1);
        if(!step.ok)break;
        st=step.value;walked+=st.feet.distanceTo(prev);
      }
      if(st.feet.distanceTo(target)>.035) {
        skipped.push('ring '+r+' station '+i+' capsule stopped '+st.feet.distanceTo(target).toFixed(3)+' m from requested end');
        st=null;
      }
    }
    if(!st) st={feet:target,velocity:vector(0,0,0),supportId:findSupport(world,target.x,target.y,target.z).id};
    last=target;
    const eye=st.feet.clone();eye.y+=1.62;
    add('ring/'+r+'/'+i,eye.toArray(),corner?[...dirs,[dx,0,dz]]:[[dx,0,dz]]);
  }
  return {poses,blocked,skipped,walkedMetres:+walked.toFixed(2)};
}
