# Phase 4 hand-off: `level_5b_cliff_house_1907` (the 1907 Cliff House throwback)

Date: 2026-11-15. Contract: `docs/specs/phase2-level-pipeline.md` v1.1. Templates: Hawthorne House, Presidio.

## Files

| Path | What it is |
| --- | --- |
| `tools/blender/levels/level_5b_cliff_house_1907.py` | Level script (layout, dressing, exterior, terrain, lights, markers, previews). Legacy positions go through `L(zone, x, y, z)`. `TRI_DEBUG=<chunk,...>` prints per-object Mobile triangles and per-chunk materials |
| `tools/blender/levels/cliff_house_1907_parts.py` | Landmark builders: arc lamp, bracket lantern, veranda railing and fret valance, slat bench, upright piano, bar counter, back bar with stocked shelves, brass cash register, reception counter, cafe table, bentwood chair, renovation scaffold, drafting trestle, mutoscope, strength tester, orchestrion, change kiosk, bipolar dynamo, overhead line shaft with belts, marble switchboard, pneumatic hoist, tube runs and station, tool rack, camera obscura table, azimuth pedestal, engineer's desk, louvered shutters, telescope, palm stand, iron sea-cave door; local terrain helpers (heightfield, boulder, sea stack, cypress) |
| `public/assets/levels/level_5b_cliff_house_1907.glb` | 12.6 MB uncompressed, 5 chunks. Rebuilds are byte-stable (md5 checked twice) |
| `src/levels/data/level_5b_cliff_house_1907.markers.json` | 3 zones, 123 supports, 327 solids, 7 doors, 4 hotspot overrides, 0 camera overrides, 37 lights |
| `tools/blender/validate_cliff_house_1907.py` | Goals B and C without Blender (legacy tables extracted from `zone_5b*.tsx`) |
| `tests/phase4-cliff-house-1907.test.ts` | 20 tests: adoption, ids/targets/conditions, doors vs era gating, no 2026 link, Props, area, stairs, walks parlor -> turret, gallery -> balcony, parlor -> cellar, bar -> veranda -> terrace, closed doors, Mobile solids, lights, chunks, budgets, engine save load, camera nodes |
| `src/scenes/loc5_cliff_house/zone_5b1/5b2/5b3_*.tsx` | `Props` + `propsGpu` (story-reactive parts); legacy `Scene` renders the same Props |
| `docs/qa/phase4-captures/cliff-house-1907/` | 12 Blender review stills (flat placeholder colours) |

```bash
tools/blender/build-level.sh level_5b_cliff_house_1907 [--previews]
python3 tools/blender/validate_cliff_house_1907.py
```

## Layout

Level space is three.js (x north, y up, z east). The Pacific is three.js -Z, matching the shared
`pacificFromLandsEnd` backdrop. Blender authoring: +X north, +Y west (sea), +Z up.

| Elevation (y) | What |
| --- | --- |
| -3.00 | Pacific (level atmosphere `exterior.water`) |
| 12.32 | F0: dynamo cellar (zone 5b3), cut into the rock under the north terrace |
| 16.46 | Carriage forecourt (east, land side) |
| 17.00 | F1: main floor, sea veranda, north terrace, porch (zone 5b1) |
| 22.04 | F2: upper tea gallery and its sea balcony (zone 5b2) |
| 26.36 | F3: turret camera obscura (zone 5b2) |

Every stair rises 0.18 m. Stairs: south tower S1 (2 x 14 risers, F1 -> F2) and S2 (2 x 12, F2 -> F3)
side by side around an open well; service stair N1/N2 (2 x 13, F1 -> F0); porch steps (3).

| Room | Zone | Size (interior) | Contents |
| --- | --- | --- | --- |
| Grand ocean parlor | 5b1 | 17.2 x 13.8 m, 5 m ceiling (237 m2) | Five sea windows (interior storm shutters by the centre one), renovation scaffold with cable drum and conduit to the new arc lamps, drafting trestle with blueprints and the velvet brush box, reception counter with brass register and guest book, oracle alcove (fretwork canopy on columns, rug; the booth is React), drayage crates with tags, four cafe tables, piano, sideboard, china cabinet, settee, armchair, hybrid gasolier and two arc lamps, coffered beams |
| Arcade promenade | 5b1 | 12.2 x 11.2 m (136 m2) | Six mutoscopes, strength tester, orchestrion, change kiosk, crates, benches, posters, arc lamps; glazed doors to the veranda and the terrace |
| Bar and buffet | 5b1 | 11.8 x 10.8 m (127 m2) | Bar counter with foot rail and spittoons, mirrored back bar with stocked shelves, stools, four tables, buffet sideboard, china cabinet, gasoliers; sea door to the veranda, south windows on Ocean Beach |
| Entry vestibule | 5b1 | 8.0 x 3.4 m (27 m2) | Glazed front door, coat stand, bench, portrait |
| Sea veranda | 5b1 | 41.8 x 3.3 m (133 m2) | Turned posts, railings, gingerbread valances, lean-to roof, lanterns, deck brackets |
| North terrace | 5b1 | 10.9 x 15.0 m (164 m2) | Over the cellar: railings, lamp posts, coin telescope, benches |
| Porch and forecourt | 5b1 | 24 + 114 m2 | Gabled porch, steps, paved forecourt with lamps, hitching rail, urns, hedges, parapet to the road |
| South stair tower | 5b2 | 11.8 x 2.8 m, 12.8 m tall | Scissor stair with landings, sconces, portrait, under-stair cupboard |
| Upper tea gallery | 5b2 | 11.8 x 10.8 m (127 m2) | Settee groups, tea tables, cafe tables, bookcase, telescope, palms, gasoliers; balcony door |
| Sea balcony | 5b2 | 12.0 x 3.2 m | On the veranda roof, railed |
| Turret camera obscura | 5b2 | 9.4 x 9.4 m, chamfered corners (88 m2) | Viewing table with rail and crank, azimuth pedestal with the key niche, engineer's desk with pneumatic receiver, periscope collar, radial ribs, louvered blackout shutters (one sea window open) |
| Service stair | 5b3 | 10.8 x 2.4 m | Two flights, handrails, sconces |
| Dynamo cellar | 5b3 | 12.1 x 14.8 m, brick (179 m2) | Two bipolar dynamos (bedplate, wound field legs, pole pieces, armature, commutator and brushes, bearings, hub; governor bridge on A), overhead line shaft with belts to the React flywheels, marble switchboard with knife switches, rheostats and gauge bezels, chalk slate, pneumatic hoist and air tank, tube runs and station, workbench, tool rack, stocked shelves, crates, the shut iron sea-cave door, high sea windows |

Walkable interior about 950 m2 (rooms and landings), plus about 430 m2 outdoors (veranda, terrace,
porch, forecourt) and the 38 m2 balcony. Legacy floors were about 420 m2.

Exterior: cream clapboard facades with casings and hoods, bracketed cornices, slate hip roofs, the
turret tower with a steep pyramid roof, brass periscope cupola, flagstaff and pennant, three corner
bartizans, stone plinths; terrain heightfield (basalt promontory and sea cliffs, Ocean Beach sand to
the south, Sutro Heights bluff behind the road, Lands End headland to the north-east with cypress),
surf rocks, four Seal Rocks offshore, a Sutro Baths massing in the cove. The bluff and headland hide
the 2026 bridge and skyline of the shared backdrop from every viewpoint I checked.

## Zone origins

| Zone | origin.position (three) | yawQuarterTurns | Spawn |
| --- | --- | --- | --- |
| zone_5b1_1907_ocean_parlor | [0, 17, 0] | 0 (legacy -Z = the sea) | parlor by the entry, facing the sea |
| zone_5b2_1907_camera_obscura | [-10.05, 26.36, -0.94] | 0 (legacy +Z stair side = the tower landing) | turret by its door, facing the table |
| zone_5b3_1907_edison_dynamo | [25.94, 12.32, -1.1] | 3 (legacy +Z stair side = south, switchboard north, sea-cave door on the sea wall) | cellar by the stair door, facing the switchboard |

## Doors

| doorId | Carries | From -> to | Gate |
| --- | --- | --- | --- |
| turret_stair_door | hotspot_5b1_to_camera_obscura_stair (+ reverse hotspot_5b2_to_ocean_parlor_stair) | 5b1 -> 5b2 | `canEnterZone` (era 1907, storm time); no hotspot condition (as legacy) |
| dynamo_stair_door | hotspot_5b1_to_edison_dynamo_stair (+ reverse hotspot_5b3_to_ocean_parlor_stair) | 5b1 -> 5b3 | same |
| front_door, arcade_sea_door, bar_sea_door, terrace_door | none | 5b1 -> 5b1 | decorative, glazed |
| balcony_door | none | 5b2 -> 5b2 | decorative, glazed |

Static: the cellar door leaf stands open in the service stair; the sea-cave door is a shut iron door
on the cellar's sea wall (the legacy bark). `hotspot_5b1_return_to_2026_seacave` stays a plain hotspot
at its legacy spot inside the parlor by the vestibule (the return is the scripted stereoscope beat).
No walkable connection to the 2026 zones exists (tested: every support lies in a 1907 zone volume).

## Overrides

| Item | Why |
| --- | --- |
| hotspot_5b1_to_camera_obscura_stair | Legacy spot was a free-standing spiral stair in the parlor corner; the stair is now behind the tower door in the parlor's south wall |
| hotspot_5b1_to_edison_dynamo_stair | Same for the service stair door in the north wall |
| hotspot_5b2_to_ocean_parlor_stair | Legacy spot was at the turret's own stair landing; the door that carries it is at the foot of the tower, 9 m below |
| hotspot_5b3_to_ocean_parlor_stair | Legacy spot was at the cellar's south edge; the door is at the top of the service stair |

All 32 other hotspots and all 20 camera nodes use the origin transform and land on the objects they
name (trestle and brush box, register, oracle, crates, shutters, gasolier; table, dish, crank, niche,
desk, shutter; commutator, governor, gauges, slate, hoist, lens, sea-cave door). Furniture was placed
so legacy nodes that sat inside legacy obstacles (drafting trestle, receiver desk) are now in open
air: no camera override needed.

## Budgets (verify:levels totals incl. props and standees; limits from zone-graphics-budgets.json)

| Zone | Mobile tris / draws (limit) | Laptop tris (limit) | Ultra tris (limit) | Point lights |
| --- | --- | --- | --- | --- |
| 5b1 parlor | 61,280 / 63 (65,000 / 64) | 123,682 (155,000) | 234,074 (330,000) | pool 2 / 4 / 6 |
| 5b2 obscura | 47,488 / 48 (65,000 / 64) | 109,284 (155,000) | 233,622 (330,000) | pool 2 / 4 / 6 |
| 5b3 dynamo | 33,240 / 40 (65,000 / 64) | 68,200 (155,000) | 234,886 (330,000) | pool 2 / 4 / 6 |

| Chunk | Visible from | Mobile tris / meshes | Laptop | Ultra |
| --- | --- | --- | --- | --- |
| main (parlor, arcade, bar, vestibule) | 5b1 | 40.4k / 36 | 72.9k / 55 | 90.0k / 59 |
| shell (exterior, terrain, sea rocks) | all | 20.2k / 12 | 50.1k / 19 | 53.7k / 20 |
| tower (stair tower, gallery) | 5b2 | 20.7k / 17 | 44.0k / 26 | 51.2k / 29 |
| turret | 5b2 (eye >= 25 m) | 6.3k / 11 | 15.0k / 17 | 20.0k / 19 |
| cellar (service stair, dynamo cellar) | 5b3 | 11.5k / 17 | 16.6k / 26 | 18.5k / 28 |

Binding limits: 5b1 Mobile draws (63 of 64) and Mobile triangles (61.3k of 65k incl. props). Shadow
pass (Laptop): 5b1 `main` 72.9k of 95k; 5b2 `tower`+`turret` 59k. No point light casts shadows; shadow
spots: parlor sea windows (5b1), gallery sea windows (5b2), cellar sea windows (5b3).
Props: oracle booth (5b1, 708 tris / 11 draws), dish + flash + periscope (5b2, 256 / 4), flywheels,
governor, gauges, lens (5b3, 1,520 / 7). Ocean: atmosphere `exterior.water` (y -3), not a zone prop.

## Verification

- Passed (default timeouts, `npm run verify` 956 tests): `build-level.sh` incl. the coplanar check
  (0 visible pairs), `validate_cliff_house_1907.py`, `npm run verify`, `verify:gpu`, `verify:levels`,
  `npm run build`. Byte-stable rebuild (md5).
- In game (dev server :5195, own tab): parlor in Free-Roam (Laptop and Mobile tiers; sea and Seal
  Rocks through the windows, oracle booth in its alcove), arcade, veranda (looking along it and out to
  sea), north terrace (both ways: arcade facade and bartizans; Sutro Baths and the headland), forecourt
  and porch, stair tower foot, tea gallery, turret (table, dish, periscope hood, open sea shutter),
  dynamo cellar (flywheels on their hubs with belts, gauges in their bezels), one Classic node
  (`node_5b1_oracle_alcove`). The 1907 era only has the storm time, so there is no day/night pair.
- Previews only: bar, vestibule, service stair, switchboard close-up, exterior from the sea.
- Tests only: walking every stair end to end, the balcony, door gating, all other Classic nodes
  (open air, inside their zone), the engine save-load.

## Shared and out-of-slice edits

- `src/levels/registry.ts`: labelled blocks for the markers import, `LEVEL_ATMOSPHERES`,
  `LEVEL_VISIBILITY` and `LEVELS`.
- `tests/phase4-lands-end.test.ts` (Lands End's test): one assertion said the 1907 zones "stay legacy"
  (`level` undefined); it now asserts they are not hosted by Lands End. Needed because this level
  hosts them. No other change.
- No kit, check, engine or UI edits.

## Known weak spots (ranked)

1. **5b1 Mobile headroom is nil** (63 of 64 draws, 61.3k of 65k triangles): any addition to the main
   floor or the shell needs a cut elsewhere.
2. **Land facade and porch are plain**: big cream gable, thin posts; no bay windows or porch
   brackets on the east side (budget).
3. **Turret is dim by design**; it reads now (lighter walls, brighter sconces) but the far corners are
   still dark on Mobile.
4. **Water glint** uses the engine's night preset (orange sun glint) because storm time maps to night;
   reads like a lighthouse/sunset glint rather than a storm. Changing it needs an engine edit.
5. **Distant set dressing is coarse**: Sutro Baths is a massing block, Seal Rocks are lathe rocks,
   the bluff is a smooth heightfield.
6. **Room under the turret**: the turret's lower shaft over the parlor roof is an empty closed box.
7. **Glb size** 12.6 MB uncompressed (meshopt would help, as for the other levels).
8. `TRI_DEBUG` diagnostics remain in the level script (env-gated, no effect on builds).

## Phase 4c outdoor pass

Brief: `docs/qa/phase4c-per-level-brief.md`. Weak spots 2 and 5 above are addressed (Laptop); weak spot 1
did not bind (see budgets). Weak spots 3, 4, 6, 7, 8 are unchanged.

### What changed

- **Look** (`src/levels/atmospheres/level_5b_cliff_house_1907.ts`). The story only ever shows
  `storm_1907`, which takes the `night` block, so that block is the storm look; the top level is a day
  the player never sees (kept: `OVERCAST_KEY`). The seeded `MOON_KEY` (1.5) is replaced at night by a
  level-local `STORM_KEY`: cool grey `#c3cbd2`, intensity **0.16**, travelling inland and down from the
  ocean sky `[0.22, -0.82, 0.53]`. It is weak on purpose: zone 5b1 holds the gaslit parlor, arcade and bar
  as well as the veranda and forecourt, and the key (no shadows) lands on their floors; at 1.5, at 0.4 and
  slightly at 0.22, it lifted the bar rug, the arcade floor and the gallery floor over the pre-4c
  (key-less) stills; at 0.16 the interiors match them. `lampGlow` **0.6**
  at night: lamps lit, pools subtle. Fog, ambient, hemisphere, `exterior.water` and the sky preset are
  unchanged. `zone_5b3_1907_edison_dynamo` gets `enclosedZone({ fill: 0.62, tint: "#e2d4be", fog
  "#1c1814" @ 0.018, environmentIntensity: 0.45 })`: no key, a touch darker and warmer than before.
  5b2 (turret, gallery, balcony) keeps the level look.
- **Trees and rock** (shared library). The ten bluff cypress are `O.tree(kind="cypress")` with `BARK`
  trunks, crowns streaming inland (lean 235-289 deg), no collision (out of reach). Surf rocks and Seal
  Rocks are `O.rock` (Mobile: one piece each, the big stack subdiv 2, the three small stacks with a
  shoulder piece); Laptop stacks ledged subdiv 2 pieces on each, scatters 18 stones in the surf, lines the
  promontory's sea face under the veranda with three rows of bedded outcrops (capped 4 m under the deck),
  and adds outcrops on the cove cliff (towards the baths) and the Sutro Heights bluff face. The level-local
  `cypress`, `boulder` and `sea_stack` builders are deleted from `cliff_house_1907_parts.py`; the
  heightfield helper stays (no shared replacement).
- **Lamps**. `bracket_lantern` (veranda) glass is now `("lamp", "ffc98a")`; the porch lantern is a new
  local `porch_lantern` with lamp glass (the kit's `pendant_lamp` only has `emissive` glass); the three
  bartizans' windows use the same lamp material (they were `emissive`). The two forecourt street lamps had
  no light markers at all: they now have Laptop lights. Every outdoor lamp light has `pool=True`: veranda x4,
  terrace x2, porch, forecourt x2 (9 pooled lamps; `veranda_lanterns_ss` also lists 5b2). There are no
  outdoor arc lamps in this level (all arc lamps are interior), so nothing to convert there.
- **Land facade and forecourt** (Laptop). Sawn brackets under the porch frieze and under the veranda
  valance at every post head; the porch gable gets a belt band, a lit attic window (`window:room`), cross
  muntins, a pedimented hood and king-post stick work (`shingle=SIDING` also gives it fish-scale courses
  on Ultra); open louvred shutters (dark green) beside the parlor's two land windows (the windows
  themselves are looked through from the parlor and are unchanged); two square oriel bays with lit panes
  on the blank land walls of the stair tower and the service stair (no opening behind either); dressed
  `paving` setts over the carriage drive and the north terrace; six shrubs in the beds under the land
  windows. Turret windows are not lit panes: they are behind the camera obscura's closed blackout
  shutters and are looked through from inside.
- **Sutro Baths** (`P.sutro_baths`): Mobile is the old massing (plinth, hall, five glazed ridges,
  pavilion); Laptop adds the portico (pediment, entablature, six columns), ridge ventilators, buttress
  piers and clerestory lit panes down both long sides, and stepped tank terraces on the sea side.

### Budgets after the pass

`npm run verify:levels` (level geometry + props + standees + the lamp-pool draw, which verify counts):

| Zone | Mobile tris / draws (max) | Laptop tris (max) | Ultra tris (max) | Before (as committed) Mobile / Laptop |
| --- | --- | --- | --- | --- |
| 5b1 parlor | 62,441 / 62 (65,000 / 64) | 137,681 (155,000) | 267,337 (330,000) | 63,229 / 60; 127,511 |
| 5b2 obscura | 46,684 / 50 (65,000 / 64) | 119,454 (155,000) | 257,856 (330,000) | 47,488 / 48; 109,284 |
| 5b3 dynamo | 32,434 / 41 (65,000 / 64) | 78,370 (155,000) | 259,120 (330,000) | 33,240 / 40; 68,200 |

`check_level.py` (level geometry only, max = budget minus props reserve): 5b1 Mobile 59,754 / 49 of
62,000 / 58, Laptop 133,144 / 81 of 147,000 / 110; 5b2 Mobile 46,414 / 41, Laptop 119,198 / 69; 5b3 Mobile
30,902 / 30, Laptop 76,850 / 52; Ultra (whole level) 257,600 / 162 of 320,000 / 193. Only the `shell`
chunk changed: Mobile 20.2k / 13 meshes -> 19.4k / 13, Laptop 50.1k / 20 -> 60.3k / 26, Ultra 53.7k / 21 ->
77.9k / 27. The glb grew from 12.9 MB to 14.3 MB uncompressed (weak spot 7; compression is out of scope).

Mobile draw calls: the shell gains `bark` and loses `emissive:ffc98a` (lanterns and bartizans moved to
`lamp:ffc98a`, which the street lamps already used): net 0. The pools add one draw to 5b1 and to 5b2. Mobile
triangles went down ~0.8k (the shared cypress Mobile LOD is lighter than the old lathe tree). The 5b1
Mobile line was not tight after all at build time (62 of 64 draws, 2.6k triangles spare), so no Mobile trim
was needed and no pool was left out.

### Laptop-only (and why)

Everything that needs a new material in the `shell` chunk, which every zone sees, is Laptop-only, so the
Mobile draw count of 5b1 stays at 62 of 64: `paving` (forecourt and terrace setts), `window:room` (gable
attic window, two oriel bays, Sutro clerestories), `paintedTimber:3e4c3c` (shutters), `foliageCard` (tree
and shrub leaf sprays, Laptop inside the shared builders). Also Laptop for triangles: porch and veranda
brackets, gable stick work, the shrubs, every ledged rock piece, the stone scatter, all cliff, cove and
bluff outcrops, and the Sutro portico, piers and terraces (about 10k Laptop triangles in rock).

### Verification

- `tools/blender/build-level.sh level_5b_cliff_house_1907`: OK (coplanar scan 0 visible pairs); two
  rebuilds are byte-identical (md5).
  `python3 tools/blender/validate_cliff_house_1907.py`: OK. `npm run verify:levels`: this level OK.
  `npx vitest run src/levels tests`: 783 of 783 pass (on the last run; an earlier run failed only the
  wharf and palace budget tests, other owners mid-build). `npm run verify:gpu` failed only on
  `zone_3c_penny_arcade` (wharf) when it was run.
- Stills (capture harness, dev server :5187), day and night, Laptop and Mobile: the two shared shots
  (forecourt, terrace) plus porch gable, veranda, veranda to sea (Seal Rocks), terrace to Sutro Baths,
  exterior from the land, exterior from the sea, and interiors: parlor (two views), arcade, bar (5b1),
  turret and tea gallery and balcony (5b2), dynamo cellar (5b3). Interiors were compared with a key-off
  capture of the pre-4c look (the committed "before" interiors already carried the seeded 1.5 moon key).
  The full set was captured at key 0.22; the shared shots, terrace-to-baths, parlor, arcade, bar,
  turret and gallery were re-captured at night on both tiers at the final 0.16.
- Not verified: Ultra tier stills (Ultra shingles not looked at); walking the level in game (only fixed
  cameras); the exterior-from-land camera sits inside the Sutro Heights bluff (single-sided terrain), so
  its bluff outcrops look like floating rocks in that still: a camera artifact, the same view was broken
  before; the full `npm run verify`.

### Still weak after the pass

- Mobile sees none of the land-facade dressing (gable window, brackets, shutters, bays, setts, shrubs):
  each needs a new shell material or Mobile triangles that 5b1 cannot spare comfortably (62 of 64 draws).
  Mobile gains the lit lanterns, the pools and the new rock and trees only.
- The bartizan windows (`lamp:ffc98a`) still read as bright slabs at `lampGlow` 0.6, as their emissive
  panes did before; a dimmer tint would be a new Mobile material in the shell.
- The heightfield itself is unchanged: the outcrops break up the sea face, the cove and the bluff face on
  Laptop, but the grass slopes and the Mobile cliff stay smooth.

### Shared library notes

- `O.lit_pane` always starts U at 0 and the `window:room` shader picks lit or dark rooms from floor(U), so
  every single-bay pane shows room 0, which is dark (rooms 0, 2, 3 and 10 are dark). Worked around with a
  local `lit_pane_at(..., u0=)` in `cliff_house_1907_parts.py`.
- `K.pendant_lamp` has no lamp-glass option (always `emissive`): local `porch_lantern` instead.
- `K.turret_top(window=...)` builds plain boxes with cube UVs, so it cannot take a `window:*` material;
  the bartizans use `lamp:` glass.
- `K.gable_roof`'s docstring says the fish-scale shingle courses are Laptop; the code builds them Ultra-only.
- `check_level.py`'s "visible from zone" line does not include the lamp-pool draw; `verify:levels` does.
