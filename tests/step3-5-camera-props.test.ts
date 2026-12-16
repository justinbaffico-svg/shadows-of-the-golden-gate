import { describe, expect, it } from 'vitest';
import { Group } from 'three';
import { CinematicProps } from '../src/cinematics/props.js';
import { sampleCinematicCamera } from '../src/cinematics/camera.js';
import { getCinematic } from '../src/data/cinematics/index.js';
import type { EngineCinematicShot } from '../src/contracts/cinematics.js';

describe('Step 3.5 presentation isolation', () => {
  it('restores identical durable prop transforms after playback, skip and a fresh mount', () => {
    for (const [id,zone,propName] of [
      ['C3','zone_5a3_basalt_sea_cave','prop-copper_dispatch_chest'],
      ['C10','zone_7c_brick_citadel_vault','prop-cistern_water'],
      // The rotunda urn is no longer a cinematic cue: its parked pose follows the passage state
      // (PalaceStoryProps, tests/find-standard-palace.test.ts), so it can never be offset twice.
    ] as const) {
      const playScene=new Group(), skipScene=new Group();
      const play=new Group(), skip=new Group(); play.name=skip.name=propName;
      play.position.set(1,2,3); skip.position.copy(play.position); playScene.add(play);skipScene.add(skip);
      const a=new CinematicProps(), b=new CinematicProps();
      const cue=getCinematic(id)!.shots.flatMap(shot=>shot.propCues??[]).find(cue=>cue.prop===propName)!;
      for (const t of [0,.2,.7,1]) a.apply(playScene,cue,t);
      b.settle(skipScene,zone,[id]);
      expect(skip.position.toArray()).toEqual(play.position.toArray());
      expect(skip.rotation.toArray()).toEqual(play.rotation.toArray());
      b.settle(skipScene,zone,[id]); b.settle(skipScene,zone,[id]);
      expect(skip.position.toArray()).toEqual(play.position.toArray());
      expect(skip.rotation.toArray()).toEqual(play.rotation.toArray());
    }
  });
  it('does not retain a failure surge when returning to gameplay', () => {
    const scene=new Group(), water=new Group();water.name='prop-cistern_water';scene.add(water);
    new CinematicProps().settle(scene,'zone_7c_brick_citadel_vault',['S4']);
    expect(water.position.y).toBe(0);
  });
  it('Reduce Motion makes push/pull/drift/pan shots static across time', () => {
    const base=getCinematic('C1')!.shots.find(s=>s.kind==='ENGINE') as EngineCinematicShot;
    for(const move of ['push','pull','drift','pan'] as const){
      const shot={...base,move,yawDeg:20,pitchDeg:5};
      const first=sampleCinematicCamera(shot,0,true)!, last=sampleCinematicCamera(shot,1,true)!;
      expect(first.eye.toArray()).toEqual(last.eye.toArray());
      expect(first.quaternion.toArray()).toEqual(last.quaternion.toArray());
    }
    const start=sampleCinematicCamera({...base,move:'push',meters:.4},0,false)!;
    const end=sampleCinematicCamera({...base,move:'push',meters:.4},1,false)!;
    expect(start.eye.distanceTo(end.eye)).toBeCloseTo(.4);
  });
});
