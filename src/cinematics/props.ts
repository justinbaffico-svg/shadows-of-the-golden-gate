import { MathUtils, Mesh, MeshStandardMaterial, Quaternion, type Object3D, type Vector3 } from 'three';
import type { CinematicPropCue } from '../contracts/cinematics.js';
import { getCinematic } from '../data/cinematics/index.js';
import { STORY_PROP_MANIFEST } from '../art/story-props-manifest.js';
import type { ZoneId } from '../contracts/zones.js';

/** Bases are captured once per mounted object, so replay/skip/reload cannot accumulate offsets. */
export class CinematicProps {
  private bases = new WeakMap<Object3D, {x:number;y:number;z:number;rx:number;ry:number;sz:number}>();
  private materials = new WeakMap<MeshStandardMaterial, number>();
  private snatchStarts = new WeakMap<Object3D, Vector3>();
  private roomRotation = new Quaternion();
  apply(scene:Object3D, cue:CinematicPropCue, t:number) {
    const group=scene.getObjectByName(cue.prop);
    if (!group) return;
    const object=cue.action==='head_track_player' ? group.getObjectByName('oracle-head') ?? group : group;
    let base=this.bases.get(object);
    if(!base){base={x:object.position.x,y:object.position.y,z:object.position.z,rx:object.rotation.x,ry:object.rotation.y,sz:object.scale.z};this.bases.set(object,base);}
    switch(cue.action){
      case 'lid_open': object.rotation.x=base.rx-1.15*t; break;
      case 'swing_open': {
        // The adopted office has two opposing hinges. The legacy painting has only one.
        const swing = object.userData.swingOpen;
        if (typeof swing === 'function') swing(t);
        else object.rotation.y = base.ry + 1.1 * t;
        break;
      }
      case 'head_track_player': object.rotation.y=base.ry+.25*t; break;
      case 'slide_aside': object.position.x=base.x+.75*t; break;
      case 'raise_to_camera': object.position.y=base.y+.25*t; object.position.z=base.z+.2*t; break;
      case 'snatch': {
        // The Director supplies eased line time. Lift on "wrenched", then hold the
        // tilted ring through the rest of the line. Reduced motion supplies t=1.
        const lift = MathUtils.smoothstep(t, .32, .47);
        const dx = .35 * lift, dy = .4 * lift;
        object.position.set(base.x + dx, base.y + dy, base.z);
        object.rotation.x = base.rx + 1.05 * lift;
        // The glove is on the right rim (the tilt axis). The standee is in level
        // space, so carry it by the same displacement rotated out of the room.
        const figure = scene.getObjectByName('standee-hooded_slicker-slicker_snatch');
        if (figure && object.parent) {
          let start = this.snatchStarts.get(figure);
          if (!start) this.snatchStarts.set(figure, start = figure.position.clone());
          figure.position.set(dx, dy, 0).applyQuaternion(object.parent.getWorldQuaternion(this.roomRotation)).add(start);
        }
        break;
      }
      case 'bolts_retract': object.position.y=base.y+.18*t; break;
      case 'drain': object.position.y=base.y-.65*t; break;
      case 'surge': object.position.y=base.y+.5*t; break;
      case 'slam': object.position.y=base.y+.6*(1-t); break;
      case 'fortune_tray_click_shut': {
        const tray=group.getObjectByName('oracle-fortune-tray');
        if (tray) {
          // Slide the rigid drawer and its contents together during the first sentence.
          const { openZ, closedZ } = tray.userData;
          tray.position.z = MathUtils.lerp(openZ, closedZ, MathUtils.smoothstep(t, .045, .17));
        }
        break;
      }
      case 'eyes_glow':
      case 'glint': {
        const surface=cue.action==='eyes_glow' ? group.getObjectByName('oracle-eyes') ?? group : group;
        surface.traverse(child=>{
          if(!(child instanceof Mesh)) return;
          const materials=Array.isArray(child.material)?child.material:[child.material];
          for(const material of materials){
            if(!(material instanceof MeshStandardMaterial)) continue;
            const intensity=this.materials.get(material) ?? material.emissiveIntensity;
            this.materials.set(material,intensity);
            material.emissiveIntensity=intensity+(cue.action==='glint'?Math.sin(t*Math.PI)*.7:t*1.4);
          }
        });
        break;
      }
    }
  }
  /** Finished scenes have the same durable prop poses after play, skip, save or reload. */
  settle(scene:Object3D, zoneId:ZoneId, seen:readonly string[]) {
    for(const id of seen){
      if(id.startsWith('S')) continue;
      for(const shot of getCinematic(id)?.shots??[]) for(const cue of shot.propCues??[]){
        if(STORY_PROP_MANIFEST[cue.prop]?.zoneId!==zoneId) continue;
        if(['lid_open','swing_open','slide_aside','bolts_retract','drain','eyes_glow'].includes(cue.action)) this.apply(scene,cue,1);
      }
    }
  }
}
