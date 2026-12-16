# Phase 4 hand-off: `level_7_alcatraz`

Date: 2026-11-15. Contract: `docs/specs/phase2-level-pipeline.md` v1.1. Branch: `worktree-agent-aad5d0f5bd075d61c`.

## Files

| Path | What it is |
| --- | --- |
| `tools/blender/levels/level_7_alcatraz.py` | Level script (Blender Z-up). Legacy positions go through `L(zone, x, y, z)` |
| `tools/blender/levels/alcatraz_parts.py` | Landmark builders: multi-light steel windows, turbine-generator sets, fire-tube boiler, dead-front switchboard, synchroscope, workbench, parts shelving, three-tier cell rows, cantilevered galleries, lighthouse, water tower, burned residence, dock barracks, sally-port guardhouse, harbor launch, RIBs, gunport shutters, bar grilles, mess tables. Imports `fort_point_parts` (walls, arches, vaults, flights, lanterns, ordnance), `level_5a_lands_end_parts` (rocks, shrubs, heightfield, parapets) and `level_3_wharf_parts` (utility stair, pier deck, pipe rails, bollards, fishing-boat hull) unchanged |
| `tools/blender/validate_alcatraz.py` | Legacy staging, gating, flights and spawns (goals B, C, D), no Blender needed |
| `public/assets/levels/level_7_alcatraz.glb` | 8.1 MB uncompressed, 108 nodes, 41 materials, byte-stable rebuilds (md5 checked twice) |
| `src/levels/data/level_7_alcatraz.markers.json` | 3 zones, 103 supports, 64 step links, 188 solids, 2 doors, 3 hotspot overrides, 11 camera overrides (re-aim only), 44 lights, 5 chunks |
| `src/scenes/loc7_alcatraz/alcatraz_level_props.tsx` | Reactive Props for 7a / 7b / 7c, the island panorama and the lighthouse beam |
| `src/scenes/loc7_alcatraz/zone_7{a,b,c}_*.tsx` | `Props` / `propsGpu` added; legacy `Scene` untouched (fallback) |
| `tests/phase4-alcatraz.test.ts` | 22 cases: adoption, IDs, doors vs story, every flight walked with the capsule stepper, dock-to-vault walk, chunk visibility, test case load, camera aims, cinematic prop names |
| `docs/qa/phase4-captures/alcatraz/` | 18 Blender review stills (placeholder colours; the engine swaps in the textured library) |

```bash
tools/blender/build-level.sh level_7_alcatraz [--previews] [--only=a,b]
python3 tools/blender/validate_alcatraz.py
npx vitest run tests/phase4-alcatraz.test.ts
```

## Layout (Blender: +X east, +Y north; three.js z = -Blender y)

All three zones use two quarter turns, so legacy -Z (where the legacy cameras looked) is Blender south.

| Height (Blender z / three y) | What |
| --- | --- |
| -1.4 | Bay (`exterior.water`, 820 x 820 m round the island) |
| 0.00 | Dock, pier finger, powerhouse floor, barracks apron |
| 0.36 | Guard walk outside the powerhouse west door, the raised walk inside it |
| 2.52 / 4.68 / 6.84 | Island road terraces L1 / L2 / L3 |
| 9.00 | Forecourt, parade ground, Broadway, dining hall |
| 3.50 | Citadel vault (gallery, casemates, alcove); cistern basin floor 2.3, water 2.98 |

Flights: island road 0.18 (f0) and 0.24 m rise, 0.43 m run (9 treads each); citadel stair 0.25 m rise, 0.36 m run (21 treads + a flush lip). Runs are kept at or above the collision lattice cell (~0.32 m for a level of this extent): with 0.32 m runs the lattice skipped treads and split the walk graph (found and fixed during the build).

| Area | Zone | Blender extent | Approx. walkable |
| --- | --- | --- | --- |
| Dock (concrete wharf, fender piles, bollards, ladders), timber pier finger, RIB slip | 7a | x -20..30, y -22..0.2 | 520 m2 |
| Powerhouse: two turbine-generator sets with flywheels and exciters, fire-tube boiler on a brick setting, seven-panel switchboard with meters, knife switches, rheostats and the synchroscope, steam mains with flanges, copper header with valves, gauge board, the 1859 feeder conduit with its plaque, workbench, stocked parts shelving, crane runway, trusses, steel windows | 7a | x -10.6..10.6, y -0.4..9.1 | 200 m2 |
| Guard walk and island road (four terraces on concrete retaining blocks with buttresses, parapets, cheek-walled flights, lamps, benches) | 7a | x -42..-11, y 1..40 | 650 m2 |
| Forecourt with the sally-port guardhouse over the top flight, lamps, benches; parade ground with flagpole and parapet on the west cliff | 7a | x -60..-12, y 40..88 | 1,180 m2 |
| Broadway: 3 tiers x 14 cells each side (barred fronts, bunks with mattress, pillow and folded blanket, toilet, basin, shelf), galleries on tiers 2-3, south and north crossings, cut-off gates to the outer aisles, gun gallery cage over the door, Times Square wall with clock, painted sign and barred gate to the dining hall (tables, serving counter) | 7b | x -41.6..-22.4, y 51.6..90 | 210 m2 |
| Citadel: stair shaft, vaulted gallery with brick ribs, arcades, casemates with gunport shutters, keg racks, shot racks and pyramids, the locked casemate, the flooded cistern with brick piers and the sluice gate, the moat channel and iron footbridge, assay table, treasury door frame and the alcove (bullion chests, ledger plinth) | 7c | x -40.8..-23.2, y 64.3..94 | 165 m2 |

Walkable supports: **2,922 m2** (old three zones: about 650 m2). Island dressing (not walkable): dock barracks with lit and dark windows, smokestack, water tower, burned residence, lighthouse with a turning beam, terrain with grass and rock, rocks with guano caps, ice plant, a waterline rock apron.

Beyond the edges: the bay everywhere, the island's own panorama (Golden Gate WSW, SF skyline south with lit windows, Marin and Angel Island north, Bay Bridge and the East Bay east) drawn by the 7a / 7b Props because the shared backdrop presets all contain Alcatraz itself.

Fixed known problems: the north end of Broadway is now a solid Times Square wall with a gate onto a furnished dining hall (no void); the dock at night has lit lamps, a lit launch radar, real buildings with mullioned windows, the city panorama and bay.

## Zones, origins, doors

| Zone | Origin (three.js) | Quarter turns | Spawn (three.js) |
| --- | --- | --- | --- |
| 7a | (0, 0, 0) | 2 | dock (0, 0, 6.5), facing the powerhouse |
| 7b | (-32, 9, -66) | 2 | south crossing (-32, 9, -54.8), facing up Broadway |
| 7c | (-32, 3.5, -81.8) | 2 | gallery foot of the stair (-32, 3.5, -74), facing the treasury door |

Volumes: 7b = the cellhouse above Z 8.9 north of the door plane; 7c = everything below Z 8.9 under the cellhouse footprint; 7a = the rest (five boxes). No overlaps.

| doorId | From -> to | Motion | transitionHotspotId | Gate |
| --- | --- | --- | --- | --- |
| `cellhouse_door` | 7a -> 7b | hinged riveted steel leaf with a barred vision panel | `hotspot_7a_transition_cellhouse_broadway` | `solved_puzzle_06_alcatraz_powerhouse` (legacy condition); the way back (`hotspot_7b_transition_powerhouse`) is free |
| `citadel_hatch` | 7b -> 7c | iron grate slides 4.6 m north along Broadway | `hotspot_7b_transition_brick_citadel_vault` | `passage_7b_alcatraz_citadel_hatch_open` (legacy condition); free from below |

Story conditions, cinematics and the ending are unchanged: C10 (treasury, ending lead-in) still plays on `node_7c_columbiad_triad_door` / `node_7c_treasury_sanctum_alcove`, and the prop names it drives (`prop-triad_vault_door`, `prop-cistern_water`) exist in the 7c Props.

## Overrides

Hotspots (3):

| Hotspot | Why |
| --- | --- |
| `hotspot_7a_lighthouse_sweep` | Legacy anchor floated 5.2 m above the water (unreachable: beyond eye correction); now at the dock's south-east corner, radius 4 |
| `hotspot_7a_transition_cellhouse_broadway` | Carried by the cellhouse door; moved from beside the powerhouse to the forecourt in front of the door |
| `hotspot_7c_transition_cellhouse_broadway` | Carried by the floor hatch; on the stair under the grate |

Camera nodes (11): positions unchanged, re-aimed only. The legacy quaternions looked down legacy -Z, i.e. away from the subject the node is named after (the C10 treasury shot faced away from the vault door). Re-aimed: 7a dock landing (at the powerhouse), threshold (into the powerhouse), switchgear hall (at the board); 7b south entry (up Broadway), citadel floor grate (down at the hatch), Times Square clock (at the clock); 7c ladder landing, dry moat bridge (along the gallery), assay table, Columbiad door, treasury alcove. Others keep the legacy aim.

Legacy staging adjustments without overrides: the boiler stands 0.8 m east of the legacy obstacle so the steam-manifold node is clear; the generator flywheels are painted (readability).

## Reactive props (`alcatraz_level_props.tsx`, zone-local)

| Zone | Props |
| --- | --- |
| 7a | Dropped 400 A fuse on the dock tool crate (hidden once `item_powerhouse_synchroscope_fuse` is held); switchboard pilot lamps (red, green after `solved_puzzle_06`); synchroscope pointer (wanders, then settles); island panorama + lighthouse beam while in 7a |
| 7b | Hatch key on the grate (hidden once taken or the hatch is open); panorama + beam while in 7b |
| 7c | `prop-triad_vault_door` (disc, studs, three nested rings that idle until solved, swings open with `solved_puzzle_13`), `prop-cistern_water` (cistern and channel planes; C10 drain / S4 surge cues), the gold-slug casket (slugs hidden once taken) |

## Budgets (level geometry from check_level; verify:levels adds props, standees, sky)

| Zone | Mobile tris / draws (limit 65k / 64) | Laptop tris / draws (155k / 120) | Ultra tris / draws (330k / 205) |
| --- | --- | --- | --- |
| 7a | 57,980 / 47 (60.0k / 58 with props) | 68,096 / 65 | 134,900 / 112 |
| 7b | 43,210 / 34 (45.1k / 42) | 69,538 / 44 | 134,900 / 112 |
| 7c | 40,536 / 32 (43.1k / 46) | 66,804 / 47 | 134,900 / 112 |

Chunks: `island` (7a; 43.2k / 34 Mobile), `yard` (7a, 7b; forecourt, guardhouse, cellhouse shell: 14.8k / 13), `cellhouse` (7b, 7c with an eye band: the citadel draws it only above eye 7.0 m, i.e. from the upper stair; 27.8k / 16), `shaft` (7b, 7c; 0.6k / 5), `vault` (7c; 12.2k / 11). Materials are snapped to a short per-kind palette before export (every (chunk, material, tier) is a draw call). Lights: 44 point-light markers, none cast shadows; no shadow spots (night). In game (Mobile preset on the dock): 47 renderer draw calls, 54k triangles.

Binding limit: 7a Mobile, 60.0k of 65k triangles and 58 of 64 draws including props. Anything added to the `island` chunk on Mobile needs a trim.

## Verified

- In game (dev server 5197, Laptop unless noted, night): dock arrival (test case "Act V · Alcatraz landing"), the city panorama and launch from the dock edge, the powerhouse front and interior (switchboard, pilot lamps red then green with the flag, boiler, generators, west door and raised walk), the island road from L1 (bridge, lighthouse, guardhouse visible), the forecourt and cellhouse front, the cellhouse door refusing before puzzle 06, Broadway (cells, galleries, Times Square end, hatch grate over the lit stair), the hatch sliding open with the flag set, the citadel gallery (vaults, lanterns, treasury door, assay table, sluice gate, the casemate standee), Classic on `node_7a_powerhouse_threshold` (faces the board), Mobile preset on the dock.
- Tests: `validate_alcatraz.py`, `phase4-alcatraz.test.ts` (22, includes walking dock -> forecourt -> Broadway -> citadel with the real capsule), `npm run verify` (958 tests, default timeouts, no load timeouts on this run), `verify:gpu`, `verify:levels`, `build`, `check_level` (0 visible coplanar pairs).
- Blender previews only: parade ground, barracks and ruin up close, the dining hall interior beyond the gate, the casemate stores up close, the alcove interior (only visible after the door opens), Mobile tier inside the cellhouse and citadel.
- Not verified in game: every Classic node one by one (tests check open air, zone and the C10 aim), walking the stair down by hand (tested with the capsule stepper), day lighting (the zones are night only), the puzzle UIs.

## Known weak spots (ranked)

1. **Locked casemate staging.** The Mira standee is placed by `CharacterStandees` at `node_7c_casemate_arch_gallery`, which stands in the gallery 0.4 m in front of the barred casemate, so she reads as outside the bars. Fixing it needs a staging change outside this slice.
2. **Exterior coarseness.** Retaining walls and terrace blocks are large plain concrete masses; terrain between terraces is a coarse 2 m heightfield with rocks; trees are absent (ice plant and shrubs only). Reads correctly at night but plainer than the interiors.
3. **Cell interiors are dark.** Broadway has seven lamps but the engine lights the nearest four; cell interiors rely on ambient and the paler paint.
4. **7a Mobile headroom** is small (see budgets).
5. **Frosted cellhouse windows** are emissive panes (no view out); from inside the cellhouse the island is only seen through the open door (door peek).
6. **Launch and RIBs** are simple (fishing-boat hull reused; RIB tubes are lathes).
7. **Glb size** 8.1 MB uncompressed (same note as the other levels).

## Edits outside the slice

- `src/levels/registry.ts`: one labelled block each in the import, `LEVEL_ATMOSPHERES`, `LEVEL_VISIBILITY` and `LEVELS`.
- No kit, check_level, engine, UI or other-landmark edits (other landmarks' parts files are imported, not modified). No existing tests changed.

## Phase 4c outdoor pass

Date: 2026-11-15. Branch `phase4c-outdoor-look`. Brief: `docs/qa/phase4c-per-level-brief.md`. Story time is night (Act V); the day stills are reference only and were tuned second.

### What changed

| Area | Change |
| --- | --- |
| Rock | `ROCK` / `ROCK2` are back to `("rock", "6a665e")` / `("rock", "7e766a")` (the tinted `stucco` stand-in is gone). Steep-slope rocks and the waterline apron use `O.rock` (Mobile pieces `subdiv=1`; the Laptop half `subdiv=2` with `ledges=0.09`). The terrain heightfield's rock quads use the same two tints |
| Terrain dressing | `O.rock_scatter` talus (Laptop, 5 strips x 14 stones) on the terrain strips the road's retaining walls rise out of; four `O.boulder`s (with collision) on the open slopes beside the road |
| Trees | Seven wind-bent trees through `O.tree` (crowns stream east, away from the Golden Gate): blue gums by the burned warden's house (2) and on the water-tower knoll (1); Monterey cypress above L3 by the tower, west of L2, and two on the slope under the forecourt's west end (seen over the L3 parapet and from the dock). All stand on terrain, none on a walkable footprint (the build raises if one does). Tried and dropped: cypress under the parade ground's west cliff (at 7-8 m they hid behind the parapet; at 10-11 m their sprays came up through the parade floor) |
| Shrubs | Every `LE.shrub` call is now `O.shrub` (44 plants: coyote-bush mounds with Laptop sprays, low ice-plant mats without sprays; every fifth one Mobile) |
| Retaining walls | Plain 0.15 m pilasters became battered buttresses (0.5 m proud at the foot, 0.15 m under a weathered cap; same material, no new draw), kept clear of the flights. Laptop `wall_dressing` on the L1/L2/L3 and forecourt faces: weep holes with lips, drain stains of varied length, formwork lift joints every 1.2 m. The old scupper stains are gone (they would have fought the lift joints) |
| Lamps | All 18 outdoor lamp heads (3 dock, 7 road, 4 parade, 3 forecourt posts, the cellhouse door lantern) use lamp glass `("lamp", "ffd6a0")`; those 18 lights plus `lighthouse_door` and `guardhouse_passage` (no visible head) carry `pool` (20 pooled in 7a, `cell_door_lamp` also pools in 7b). Interior pendants (powerhouse, Broadway, citadel) keep `emissive` and no pool |
| Lit windows | Barracks lit rooms and the lighthouse keeper's lit window: `A.lit_pane` (the `O.lit_pane` UV contract, see gaps) with `("window:room", "f0c890")` (was `emissive:b88a50`). Cellhouse windows (sides, ends, clerestory): split glazing via `A.steel_window(..., outer=...)`: the inner leaf keeps the cool `emissive:2c3842` frosted pane Broadway sees, the outer leaf is an `A.lit_pane` `("window:frost", "a89a80")` the island sees, 10 mm apart. Powerhouse windows stay clear glass (the real interior shows through them; a fake room would hide it) |
| Atmosphere | Night: moon key `MOON_KEY` at 1.15 (1.5 made the pale dock and parade concrete near-white), ambient 1.0 -> 0.66, hemisphere 0.85 -> 0.6, environment 0.7 -> 0.6. Day unchanged (overcast key). New zone looks: 7b Broadway `enclosedZone` fill 0.9 (cool `#a9b2bc`, fog `#11161c` 0.011, env 0.45) so the moon key does not light the cellhouse floor; 7c citadel `enclosedZone` fill 0.85 (warm `#d8c4a8`, fog `#120e0b` 0.022, env 0.3) |

`alcatraz_parts.py`: `steel_window` gained `outer=` (split glazing) and builds a `window:*` `behind` as a lit pane; `barracks(lit=...)`, `lighthouse(lit_window=...)`; new `lit_pane` (see Shared-library gaps). The guano caps are `O.rock(..., flat=1.0)` (they were `LE.blob`, which the Lands End owner removed from `level_5a_lands_end_parts.py` during this pass).

### Budgets after the pass

Level geometry (`check_level.py`, max = budget minus props reserve):

| Zone | Mobile tris / draws | Laptop tris / draws |
| --- | --- | --- |
| 7a | 59,937 / 51 (max 62,000 / 58); was 57,980 / 47 | 78,181 / 81 (max 147,000 / 110); was 68,096 / 65 |
| 7b | 45,569 / 35 (max 62,000 / 58); was 44,897 / 34 | 72,653 / 49 (max 147,000 / 110) |
| 7c | 42,223 / 32 (unchanged) | 68,491 / 47 (unchanged) |

With props, standees and lamp pools (`npm run verify:levels`, limits Mobile 65k / 64, Laptop 155k / 120):

| Zone | Mobile tris / draws | Laptop tris |
| --- | --- | --- |
| 7a | 62,041 / 63 (was 60,044 / 58) | 80,233 (was 70,148) |
| 7b | 47,483 / 44 (was 46,809 / 42) | 74,553 (was 73,125) |
| 7c | 44,803 / 46 (unchanged) | 71,059 (unchanged) |

7a Mobile new draws: lamp-pool instancing 1, lamp glass 1 (island chunk), `window:frost` 1 (yard chunk), bark 2 (cypress `BARK`, eucalyptus `BARK_PALE`). Net zero: `rock` x2 replaced `stucco` x2, `window:room` replaced `emissive:b88a50`, yard lamp glass replaced the yard's `emissive:ffd6a0`. **7a Mobile now has one draw of headroom (63 of 64).** Anything new in the `island` or `yard` chunk on Mobile needs a trade (cheapest: fold `ROCK2` into `ROCK`, or `BARK_PALE` into `BARK`, each -1).

### Laptop-only (Mobile constraint: 7a Mobile at 63 / 64 draws and 62.0k / 65k triangles)

- Half of the steep-slope rocks (the `subdiv=2` pieces with ledges), the guano caps, all talus scatter.
- Four in five shrubs and ice-plant mats; all leaf sprays and the extra crown pads and limbs inside `O.tree` / `O.shrub` (shared builder behaviour).
- Retaining-wall dressing (weep holes, drain stains, lift joints). The battered buttresses are on every tier.

### Verified

- `tools/blender/build-level.sh level_7_alcatraz` OK (0 visible coplanar pairs), byte-stable (two rebuilds, same glb md5); `validate_alcatraz.py` OK; `npm run verify:levels` level_7 OK; `npm run verify:gpu` has no alcatraz line (its failures are 3c penny arcade and 6a lagoon pavilion, other owners); `npx tsc --noEmit` clean; `npx vitest run src/levels tests`: every alcatraz and phase4c test passes (the one failure is another owner's budget test, palace on one run and wharf on the next, mid-build).
- Captures (dev server 5187, own shot lists): the two shared shots plus powerhouse, forecourt and cellhouse front, parade, road L1, road L2, the ruin knoll, the dock looking west up the island, the barracks, the lighthouse keeper's house, the L3 west end, Broadway (7b), the citadel gallery (7c); day and night, Laptop and Mobile, compared with "before" stills of the same views.

### Shared-library gaps (worked around here)

- `O.lit_pane(g, lo, hi, ("window:room", hex), bays=1, M=M)`: the `window:*` shader seeds each room from `floor(uv)`, so every one-bay pane sits in cell (0, 0) and all panes on a level come out identical; on this level every barracks room and the keeper's window rendered as dark rooms. Workaround: `alcatraz_parts.lit_pane` shifts U by a running integer per pane and skips cells whose seed the shader blacks out (`sotggWHash < 0.3`, with a 0.05 margin). A fix in `O.lit_pane` (a `cell` / offset argument, or seeding from world position) would remove it.
- `window:room` on Mobile is a flat lit pane, so every lit room is lit there while Laptop shows its fake interior; fine, but the two tiers differ.
- `O.tree(kind="eucalyptus")` defaults to `LEAF_GREY` (`5f6e55`), which this level's palette snap folds into `foliage:6a6a34` (the ice-plant olive) to save a draw: the gums read greener than intended.
- The level imports `level_5a_lands_end_parts` (`fbm`, `rnd_seq`, `heightfield`, `parapet`, `plaque`, `tube`, `rock`, `_p_ring`, `tr`/`rx`/`ry`/`rz`). `blob` and `shrub` disappeared from it mid-pass and broke this build once; any further change there can break `level_7_alcatraz` again.

### Not verified

- Walking in game past the new trees and boulders (collision is trunk / boulder core only, off every walkable support; checked by footprint test in the script, not by walking).
- The Mobile tier on a real device (the Mobile stills are the Mobile preset in desktop Chromium).
- Cell interiors remain dark (weak spot 3, out of scope); Broadway lost the moon key on its floor and is a little darker underfoot than before, not brighter.
