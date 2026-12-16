# Phase 4 adversarial review

Reviewed 2026-11-15 on `phase4-review`, against `1a0f6134aa3d0a1ef64bdfc9d0ab53ca72c5aabf` (`origin/main`, fetched again after the final-fixes handoff). Findings only; no implementation, tests, generated assets, or marker files changed.

Read `AGENTS.md`, the continuous-level contract, and all seven Phase 4 level notes. Reviewed the seven Phase 4 levels (24 hosted zones); Hawthorne House is outside this review. Reproductions below run from the repository root after `npm ci`. They use in-memory save storage and do not modify game source or the player's saves. Copy each shell block as a whole.

## 1. [P1] Loading an earlier save preserves an unlocked hatch and permits entry without its passage flag

**Locations:** `src/engine/runtime/EngineRuntime.ts:500` and `:522`; `src/levels/runtime/level-driver.ts:134`. The same-zone restore only restores the camera pose, leaving the existing level driver and its open-door collision state alive. Even the driver's ordinary `enter()` skips doors already marked open. Seamless travel (`EngineRuntime.ts:768`, `src/state/game-store.ts:776`) checks zone-entry rules, which do not include the transition hotspot's passage flag.

**Reproduce:** In the Palace rotunda, save before unlocking the hatch. Unlock and open it, then load that earlier save without leaving the level. Walk down the hatch stair. The following deterministic reproduction seeds the two before/after saves, opens the real door through the runtime, restores the earlier save, places the capsule at the accessible stair approach, and walks using the real controller. Placement does not cross the gate; the subsequent walk does.

```bash
node --import tsx --input-type=module <<'JS'
import { PerspectiveCamera,Vector3 } from 'three';
import { EngineRuntime } from './src/engine/runtime/EngineRuntime.ts';
import { InputManager } from './src/engine/input/index.ts';
import { createGameStore } from './src/state/game-store.ts';
import { createInitialProgress,setFlags } from './src/state/progression.ts';
import { createMemorySaveStorage,writeSave } from './src/state/save.ts';
import { LEVELS } from './src/levels/registry.ts';
const storage=createMemorySaveStorage(),zone='zone_6b_whispering_rotunda';
const l=LEVELS.find(l=>l.levelId==='level_6_palace'),spawn=l.markers.zones.find(z=>z.zoneId===zone).spawn.position;
const before={...createInitialProgress(process.env.DIFFICULTY ?? 'amateur'),zoneId:zone};
const after=setFlags(before,['passage_6c_palace_sub_plinth_open']).progress;
for(const [slot,progress] of [['slot_1',before],['slot_2',after]])writeSave(storage,slot,{progress,secondChance:null,seenCinematics:['C1','C9'],dialogue:null,nav:{zoneId:zone,mode:'free',poseSpace:'level',feet:[spawn[0],spawn[1]+.002,spawn[2]],yaw:0,pitch:0,pan:{yaw:0,pitch:0}}});
const store=createGameStore({services:{storage,playtestStorage:createMemorySaveStorage()}});
const runtime=new EngineRuntime({store,input:new InputManager({getGamepads:()=>[]}),hud:{moveFocus:()=>false,activate:()=>false,clickAction:()=>false,cursorTargets:()=>[]},onFootstep:()=>undefined,initialTier:'laptop'});
const camera=new PerspectiveCamera(62,16/9,.08,260);let now=0;
const frame=(n=1)=>{for(let i=0;i<n;i++){now+=1000/60;runtime.frame(1/60,now,{camera,rect:{left:0,top:0,width:1280,height:720}});camera.position.copy(runtime.controller.pose.eye);camera.quaternion.copy(runtime.controller.pose.quaternion);camera.updateMatrixWorld();}};
store.getState().loadSlot('slot_2');frame(3);
console.log('open',runtime.level.interact('hotspot_6b_to_6c_sub_plinth_chamber'));frame(60);
store.getState().loadSlot('slot_1');frame(3);
console.log('after rollback',store.getState().progress.flags.includes('passage_6c_palace_sub_plinth_open'),runtime.level.isDoorOpen('sub_plinth_hatch_6c'),runtime.level.interact('hotspot_6b_to_6c_sub_plinth_chamber'));
console.log('placement',runtime.controller.placeFeet(new Vector3(-31.2,.302,-28)));
for(let i=0;i<480;i++){
 runtime.controller.update(1/60,{walk:{forward:0,strafe:1},brisk:false,lookDelta:{yaw:0,pitch:0}});frame();
}
console.log('walk result',store.getState().progress.zoneId,runtime.controller.capsuleState.feet.toArray(),store.getState().progress.flags.includes('passage_6c_palace_sub_plinth_open'));
runtime.dispose();
JS
```

**Observed:** `after rollback false true` (passage flag absent, door open), followed by `walk result zone_6c_sub_plinth_chamber [ -19.002, -3.4480000000000004, -28 ] false`. The player enters 6c with no `passage_6c_palace_sub_plinth_open`. Reproduced with both Amateur and Master Sleuth: run the same block with `DIFFICULTY=master` before `node` for Master. This is a Free-Roam bypass; this reproduction does not claim a Classic interaction bypass.

**Expected:** Restoring an earlier save must restore its gate state. Without the passage flag, the hatch must be closed/solid and 6c inaccessible from the rotunda.

**Confidence:** High. Actual store load, door animation/collision, controller movement, zone tracking, and seamless commit reproduced headlessly. The script seeds progression instead of playing through puzzle 21; it does not patch the runtime or mutate flags after loading.

**Test blind spot:** `tests/phase4-palace.test.ts:187` checks a fresh `canEnterZone && conditionMet` verdict, and `:195` compiles separate closed/open collision worlds. Both pass despite this failure because neither restores an older save into an already-open live driver. All 154 Phase 4 tests passed on the reviewed revision.

## 2. [P2] Two overridden Classic camera nodes are rejected by the navigation controller

**Locations:** `src/levels/data/level_4_fort_point.markers.json:2128` (quaternion at `:2130`), `src/levels/data/level_7_alcatraz.markers.json:1787` (quaternion at `:1789`). Runtime validation is `src/engine/camera/orientation.ts:115` and `src/engine/camera/DualNavController.ts:510`.

**Reproduce:** Attempt the authored connection from Fort Point's north gallery passage to its ashlar threshold, or from Alcatraz's dry-moat bridge to its assay table. This uses the production trust-authored-shot policy and viewport parameters:

```bash
node --import tsx --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { ZONE_SCENES } from './src/scenes/index.ts';
import { DualNavController } from './src/engine/camera/DualNavController.ts';
for (const [zoneId, startNodeId, target] of [
  ['zone_4d_counterscarp_gallery', 'node_4d_gallery_north_passage', 'node_4d_ashlar_pivot_threshold'],
  ['zone_7c_brick_citadel_vault', 'node_7c_dry_moat_bridge', 'node_7c_assay_balance_table'],
]) {
  const controller = new DualNavController({
    zone: ZONE_SCENES[zoneId], initialMode: 'classic', startNodeId,
    embeddedNodePolicy: 'trust-authored-shot',
  });
  controller.setViewport(16 / 9, 62 * Math.PI / 180, 0.08);
  const result = controller.glideToNode(target);
  console.log(target, result, controller.diagnostics.filter(s => s.includes(target)));
  assert.equal(result.ok, false);
}
JS
```

**Observed:** Both glides return `ok: false`, `Camera node "…" is unavailable`. Diagnostics say `orientation has non-zero roll; horizon-locked panning is undefined`. The marker quaternions produce roll of approximately `+0.0000146892` rad for `node_4d_ashlar_pivot_threshold` and `-0.0000669545` rad for `node_7c_assay_balance_table`; the controller tolerance is `0.00001` rad. These small errors disable the nodes entirely. The first node has two authored incoming edges; the second has three. Scanning all Phase 4 node orientations found only these two failures.

**Expected:** Every retained Classic node must be usable through its authored connections. Generated overrides must satisfy the controller's orientation contract.

**Confidence:** High. Reproduced via `DualNavController`, including with every door open; the failure is quaternion validation, not a closed door or a geometry obstruction. No claim of a complete story softlock: other nodes and Free-Roam remain available.

**Test blind spot:** `tests/phase4-alcatraz.test.ts:275` checks only whether each camera's point lies inside a solid and whether it belongs to the zone. It passes for the unusable assay node. The Fort Point adoption checks (`tests/phase4-fort-point.test.ts:64`) preserve node IDs but do not attempt navigation to them. `verify:levels` tests nearby capsule placement, not orientation validity. The existing suite therefore passes while the feature is already broken, without any mutation experiment.

## 3. [P2] The verifier undercounts mounted props, hiding two Mobile draw-budget overruns

**Locations:** `src/levels/chunks.ts:196` (adds adjacent zones' props), `:221` (only tests their cost when considering extra peek chunks), `:269` / `:284` (static descriptor counts only the current zone's props). Actual mounting follows `src/levels/LevelScene.tsx:125` and `:150`. `src/levels/verify.ts:194` reads the static descriptor rather than the live mounted set.

**Reproduce:** On Mobile, open the Palace sub-plinth hatch and remain in the rotunda; or open the 1907 parlor's dynamo stair door and remain in the parlor. Both are ordinary reachable open-door states. The script evaluates runtime visibility at each zone's spawn with doors open, using the real budget manifest and every mounted zone's own prop descriptor:

```bash
node --import tsx --input-type=module <<'JS'
import { LEVELS } from './src/levels/registry.ts';
import { ADOPTED_LEVELS } from './src/scenes/index.ts';
import { computeLevelVisibility, descriptorCost } from './src/levels/chunks.ts';
import { loadZoneGraphicsBudgets } from './src/engine/graphics/index.ts';
import { STANDEE_CAPS } from './src/art/standees-manifest.ts';
for (const [levelId, zoneId] of [
  ['level_6_palace', 'zone_6b_whispering_rotunda'],
  ['level_5b_cliff_house_1907', 'zone_5b1_1907_ocean_parlor'],
]) {
  const level = LEVELS.find(l => l.levelId === levelId);
  const m = level.markers, a = ADOPTED_LEVELS[levelId], tier = 'mobile';
  const p = m.zones.find(z => z.zoneId === zoneId).spawn.position;
  const budget = loadZoneGraphicsBudgets().zones.find(z => z.zoneId === zoneId).tiers[tier];
  const visible = computeLevelVisibility({
    markers: m, config: level.visibility, zoneId, tier,
    eye: [p[0], p[1] + 1.622, p[2]], budget,
    doorOpen: Object.fromEntries(m.doors.map(d => [d.doorId, 1])),
    propsGpuFor: id => a.legacy[id].propsGpu,
  });
  let triangles = m.stats[tier].triangles + STANDEE_CAPS[tier] * 4;
  let draws = m.stats[tier].meshes + STANDEE_CAPS[tier] + 1;
  for (const chunk of m.chunks) if (!visible.chunks.has(chunk.chunkId)) {
    triangles -= chunk.stats[tier].triangles;
    draws -= chunk.stats[tier].meshes;
  }
  for (const id of visible.propsZones) {
    const cost = descriptorCost(a.legacy[id].propsGpu?.[tier]);
    triangles += cost.triangles; draws += cost.draws;
  }
  console.log(zoneId, { triangles, draws, drawLimit: budget.maxDrawCalls,
    props: [...visible.propsZones] });
}
JS
```

**Observed:**

| Mobile zone | `verify:levels` triangles / draws | Runtime-selected chunks + mounted prop descriptors, same reserves | Manifest draw limit |
| --- | --- | --- | --- |
| 6b rotunda | 68,062 / 64 | 69,002 / **77** | 70 |
| 5b1 ocean parlor | 61,280 / 63 | 62,800 / **70** | 64 |

The rotunda mounts 6a, 6b, and 6c props; the parlor mounts 5b1 and 5b3 props. Props are included before deciding whether a door peek can afford extra chunks, and remain mounted even when the peek is refused. The verifier includes only each zone's own props. The static GLB chunk triangle/primitive counts independently match all seven markers files, so these discrepancies are not stale GLB statistics.

These are **declared rendered-workload totals**, with the same standee/sky reserves used by the verifier, not measured `renderer.info` calls from a particular camera frustum. Frustum culling can reduce a specific frame's calls. The verified budget envelope nevertheless fails to include work that the production visibility function explicitly selects.

**Expected:** The verified envelope must count every potentially mounted prop set, and runtime visibility must respect the applicable draw budget even when no additional chunk is admitted. `verify:levels` must not report these states safely below their limits.

**Confidence:** High for the accounting discrepancy and over-budget declared totals; no claim of measured FPS degradation or a specific device's actual draw count.

**Test blind spot:** `tests/phase4-palace.test.ts:220` and `tests/phase4-cliff-house-1907.test.ts:249` compare the same incomplete static GPU descriptors against the limits. Both pass with the above over-budget live selections. They do not sum the props returned by `computeLevelVisibility` for open-door states.

## Coverage and category results

- **Story gates:** finding 1. `npm run verify:levels` passed its closed-door separation checks and its story-DAG subprocess. Additional collision-component probes closed each flag-gated door while opening the other doors; no additional gate leak was demonstrated. These component probes are not an exhaustive route proof. No reproducible permanent zone trap found. **Era isolation: none found** in 48 opposite-era zone-entry checks across both difficulties; the 1907 level contains only its three historical zones and has no shared walking world with 2026. The intended scripted era transition remains outside that geometric check.
- **Collision:** **none found** for a demonstrated walkable-area escape, authored riser over 0.30 m, or persistent wedge. Inspected all 491 declared Phase 4 step links; ran 11,504 deterministic eight-direction movement probes from placeable support centres on Mobile and Laptop (689,488 step calls), with all doors open. No returned successful pose was invalid. Some Wharf probes returned the solver's guarded failure (`previous pose retained`); a lasting wedge or failed intended route was not established, so those are not filed as defects. Four per-call 0.36 m descents on Presidio's 0.18 m stoop treads do not by themselves establish an oversized authored riser. Existing stair-route tests also passed. This does not certify every edge or furniture corner.
- **Hotspots and camera nodes:** finding 2. **Hotspot/node ID, target, and condition drift: none found** against the current legacy modules. No camera eye point strictly inside a marker solid was found. `verify:levels`' all-open placement/radius checks passed; that check is weaker than actual camera usability, as finding 2 demonstrates. Of 446 authored directed node connections, six originate at the two rejected nodes; of the remaining 440, five fail because they target those rejected nodes. The other 435 produced a valid glide plan under production camera settings with doors open.
- **Budgets:** finding 3. All seven GLBs' per-chunk, per-tier accessor triangle counts and primitive counts matched marker statistics. The verifier compared against `src/data/zone-graphics-budgets.json` and passed. **Shadow-casting PointLight: none found** in Phase 4 markers; the shared level renderer explicitly uses `castShadow={false}` (`src/levels/LevelGeometry.tsx:263`).
- **Tests that remain green with broken behavior:** identified under each finding, with actual failures rather than hypothetical mutations. `npx vitest run tests/phase4-*.test.ts`: **7 files, 154 tests passed**. `npm run verify:levels`: **8 canonical levels + fixture passed**, including its story verification subprocess. No tests or code were edited to obtain these results.

## Not checked

- Browser-rendered playthrough, physical phone/touch or DualSense input, real-device FPS, GPU draw captures, visual mesh penetration beyond marker collision, or every GLB prop's descriptor accuracy.
- Every door-state permutation, save migration/version combination, timed isolation/trap state, or second-chance path. The save rollback bypass was reproduced at the Palace; its reach across other landmarks was not proven.
- Every hotspot's clickable screen area, inspection path, animation, cinematic handoff, or full puzzle-to-ending playthrough. Placement checks do not prove all of these work.
- Exhaustive wedge recovery at every boundary or furniture corner, all frustum shapes/aspect ratios, or Ultra collision probes (the explicit collision sweep covered Mobile and Laptop).
- Blender rebuild determinism, all repository tests outside `tests/phase4-*.test.ts`, a production build, audio, server/network behavior, or deployment. Nothing was pushed.
