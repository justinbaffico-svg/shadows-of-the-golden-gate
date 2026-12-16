import { CinematicProps } from './props.js';
import { planNodeGlide, sampleTransition, type TransitionPlan } from '../engine/camera/transitions.js';
import type { CollisionWorld } from '../engine/collision/types.js';
import type { ZoneId } from '../contracts/zones.js';
import { Matrix4, Quaternion, Vector3, Object3D, type PerspectiveCamera } from 'three';
import { levelForZone } from '../levels/registry.js';
import { localToLevel } from '../levels/space.js';
import type { EngineCinematicShot } from '../contracts/cinematics.js';
import { ZONE_SCENES } from '../scenes/index.js';
import { horizonSlerp, nodePan, smoothstep } from '../engine/camera/orientation.js';
import { activeShot, type CinematicPlayback } from './timeline.js';

/** Presentation camera never mutates the navigation rig or its saved capsule pose. */
export function sampleCinematicCamera(shot: EngineCinematicShot, fraction: number, reduced: boolean,
  previous?: {eye:Vector3; quaternion:Quaternion}) {
  const node = ZONE_SCENES[shot.zoneId]?.cameraNodes.find(n => n.nodeId === shot.cameraNode);
  if (!node) return undefined;
  const u = reduced ? 1 : smoothstep(fraction);
  const pan = nodePan(node, {yaw:(shot.yawDeg ?? 0)*Math.PI/180*(shot.move==='pan'?u:1), pitch:(shot.pitchDeg ?? 0)*Math.PI/180*(shot.move==='pan'?u:1)});
  if (!pan.ok) return undefined;
  const pose = pan.value;
  if (shot.framing) {
    // A gameplay node's pan limits can make a close-up impossible. Transform both
    // marks through the same room origin as the prop, including rotated rooms.
    const origin = levelForZone(shot.zoneId)?.markers.zones.find(z => z.zoneId === shot.zoneId)?.origin;
    const { eye, target } = shot.framing;
    pose.eye.fromArray(origin ? localToLevel(origin, eye) : eye);
    const aim = new Vector3().fromArray(origin ? localToLevel(origin, target) : target);
    pose.quaternion.setFromRotationMatrix(new Matrix4().lookAt(pose.eye, aim, Object3D.DEFAULT_UP));
  }
  if (!reduced && (shot.move==='push' || shot.move==='pull' || shot.move==='drift')) {
    const distance = shot.move === 'drift' ? .15 : (shot.meters ?? .3)*(shot.move==='pull'?-1:1);
    pose.eye.add(new Vector3(0,0,-1).applyQuaternion(pose.quaternion).multiplyScalar(distance*u));
  }
  if (!reduced && shot.move==='glide' && previous) {
    pose.eye.lerpVectors(previous.eye, pose.eye, u);
    pose.quaternion.copy(horizonSlerp(previous.quaternion, pose.quaternion, u));
  }
  return pose;
}

export class CinematicCamera {
  private key = '';
  private previous?: {eye:Vector3; quaternion:Quaternion};
  private last?: {eye:Vector3; quaternion:Quaternion};
  readonly props = new CinematicProps();
  private glide?:TransitionPlan;
  private lastZone?:ZoneId;
  reset() {this.key=''; this.previous=undefined; this.last=undefined; this.glide=undefined;this.lastZone=undefined;}
  render(camera: PerspectiveCamera, scene:Object3D, playback:CinematicPlayback, fraction:number, reduced:boolean, world?:CollisionWorld) {
    const shot=activeShot(playback);
    if (!shot || shot.kind!=='ENGINE') return;
    const key=`${playback.token}:${playback.shotIndex}`;
    if(this.key!==key){
      this.key=key; this.previous=this.lastZone===shot.zoneId?this.last:undefined;
      this.lastZone=shot.zoneId; this.glide=undefined;
      const target=ZONE_SCENES[shot.zoneId]?.cameraNodes.find(node=>node.nodeId===shot.cameraNode);
      if(shot.move==='glide' && !reduced && this.previous && world && target){
        const planned=planNodeGlide(world,this.previous,target,{relative:{yaw:(shot.yawDeg??0)*Math.PI/180,pitch:(shot.pitchDeg??0)*Math.PI/180}});
        if(planned.ok) this.glide=planned.value;
      }
    }
    const pose=this.glide && !reduced ? sampleTransition(this.glide,Math.max(0,Math.min(1,fraction))*this.glide.duration) : sampleCinematicCamera(shot,fraction,reduced);
    if(pose){camera.position.copy(pose.eye);camera.quaternion.copy(pose.quaternion);this.last={eye:pose.eye.clone(),quaternion:pose.quaternion.clone()};}
    if(!reduced && shot.effects?.includes('shakeSmall')) {
      const decay=Math.max(0,1-fraction*4);
      camera.position.x+=Math.sin(fraction*100)*.025*decay;
      camera.position.y+=Math.cos(fraction*93)*.012*decay;
    }
    for (const cue of shot.propCues ?? []) {
      // Keep object reveals readable without animating either the camera or the prop.
      const t = reduced ? Number(fraction >= (cue.reducedCutAt ?? 0)) : smoothstep(fraction);
      this.props.apply(scene, cue, t);
    }
  }
}
