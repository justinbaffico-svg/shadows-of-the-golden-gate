# Phase 4 hand-off: `level_5a_lands_end`

Date: 2026-11-14. Contract: `docs/specs/phase2-level-pipeline.md` v1.1. Branch: `worktree-agent-a6b85f728b473116a`.

## Files

| Path | What it is |
| --- | --- |
| `tools/blender/levels/level_5a_lands_end.py` | Level script (Blender Z-up). Legacy positions go through `L(zone, x, y, z)` |
| `tools/blender/levels/level_5a_lands_end_parts.py` | Landmark builders: hash noise, rocks, crag walls, heightfields, Monterey cypress, cast concrete flights, pipe rails, parapets, ruin walls, iron gate door, lamps, benches, coin binoculars, plaques |
| `tools/blender/validate_lands_end.py` | Legacy staging and gating validator (goals B, C, D), no Blender needed |
| `public/assets/levels/level_5a_lands_end.glb` | 3.5 MB, 57 nodes, 29 materials. Byte-stable rebuilds (md5 checked twice) |
| `src/levels/data/level_5a_lands_end.markers.json` | 3 zones, 148 supports, 93 step links, 165 solids, 2 doors, 3 hotspot overrides, 0 camera overrides, 18 lights, 3 chunks |
| `src/scenes/loc5_cliff_house/lands_end_level_props.tsx` | New: reactive Props for 5a1/5a2/5a3 and the level water (`LandsEndWater`) |
| `src/scenes/loc5_cliff_house/zone_5a{1,2,3}_*.tsx` | `Props` / `propsGpu` added; legacy `Scene` untouched (fallback) |
| `tests/phase4-lands-end.test.ts` | 23 cases (14 tests, one per flight): adoption, doors vs story, every flight walked with the capsule stepper, whole descent walked, chunk visibility, test case load |
| `docs/qa/phase4-captures/lands-end/` | 12 in-game captures |

```bash
tools/blender/build-level.sh level_5a_lands_end            # glb, markers, check_level
python3 tools/blender/validate_lands_end.py
tools/blender/build-level.sh level_5a_lands_end --previews --only=overview,cave_chest
```

## Coordinates

Blender: **+X north** (Point Lobos, Marin), **+Y west** (the Pacific), +Z up. three.js `(x, y, z) = blender(x, z, -y)`, so
the ocean is three.js -Z, matching the `pacificFromLandsEnd` backdrop (Marin and the bridge to the right, Ocean Beach left).

| Surface | Height |
| --- | --- |
| Clifftop terrace, meadow, overlook | 12.00 (road 11.85) |
| Descent landings | 10.20, 7.32, 4.44, 2.10 |
| Baths deck | 0.00 (gallery 1.08) |
| Tunnel and cave floor | -0.36 |
| Cove shelf and tide shelf A / shelf B | -0.90 / -1.62 |
| Sea | -3.00 |

Stairs: 0.18 m rise, 0.35 m run (the flight onto the baths is 0.175). 10 flights, 90 treads.

## Layout (Blender x, y)

- **Clifftop (5a1).** Terrace deck x -6.8..6.3, y -8..7.35 holding the legacy core: parapet (solid on the grove side and
  round the 1896 tide plaque, low wall plus open railing elsewhere so the sea reads from the deck), the bronze timeline
  plinth, the coin binoculars, three planting beds, benches and lamps. Drainage culvert with grate (legacy obstacle
  x -9.2..-6.8) and the valve wheel in cypress litter beside it. Grove lawn x -24..-9.2 with a cypress windbreak, the
  south-west bastion lookout (x -21..-15, out to y 12), and the coastal meadow on to x -58 (cypress, benches, low wall).
  The shuttered Cliff House (x 6.4..20, y -2.8..7, two storeys, boarded windows, marquee, the four-generation plaque on
  its terrace wall), a forecourt and the Wayfarer drop-off kiosk, a north overlook beyond the house above the baths
  (x 24..32), the road and sidewalk (x -24..24) closed at both ends, a retaining wall and a cypress hill behind.
- **Descent (5a2).** Iron park gate in the parapet (door). Five flights of 10, 16, 16, 13 and 12 treads, four landings
  (bench and sign), retaining walls on the cliff side, pipe rails on the drop, path bollards. Seaward first, then north
  under the parapet and the Cliff House foundations, then seaward onto the baths' south promenade.
- **Baths (5a2).** Concrete causeways x 14..41 around five flooded basins (big south basin with a broken arcade wall in
  it, the upper pool, the three legacy north basins with the Roman-numeral tide gauge in the middle one). Sluice
  causeway with stanchions for gates 1-4 (pit, rack stem, gearbox; gate 4 has no wheel until puzzle 17), gate plates in
  the basin walls. Bathhouse gallery (x 25.5..40.5, +1.08) with an arched back wall and slumped rock, reached by six
  steps. Rusted roof-truss stumps along the transverse causeway. Seawall with a weir notch, a breach with steps to the
  tide-pool shelves (three tide pools), the old intake pipe out to the surf, a breach in the south end wall to the cove
  shelf. Portal of the 1896 tunnel cut into the Point Lobos headland.
- **Cave (5a3).** Tunnel (3 steps down, flooded until the sluices are drained) to the riveted steel flood door at x 44,
  then the basalt cave x 46.5..61: hexagonal column walls, a downward rock ceiling with hanging column ends, the drain
  channel turning out under the blowhole window to the sea, the bronze survey benchmark on a dressed face, the collapsed
  1907 service stair in a shaft, the wave-cut ledge with the copper chest.
- **Beyond the edges.** Stacked crag faces (the headland, behind the baths, under the parapet, south cliff, the cove),
  boulders, offshore stacks evoking the Seal Rocks, the Pacific, and the backdrop (Marin, bridge, Ocean Beach, city).

Walkable supports: **2,663 m²** (old zones: about 630 m²). Below the ~4,000 m² target; see weak spots.

## Zones, origins, doors

| Zone | Origin (three.js) | Quarter turns | Spawn |
| --- | --- | --- | --- |
| 5a1 | (0, 12, 0) | 0 | terrace, facing the sea |
| 5a2 | (32, 0, -26) | 3 | south promenade, facing north |
| 5a3 | (52, -0.36, -24.2) | 3 | inside the flood door, facing into the cave |

Volumes: 5a1 = clifftop above z 10.6 inland of the gate plane plus the bastion; 5a2 = everything seaward of the gate plane
up to the flood door; 5a3 = beyond the flood door. No overlaps, no neutral circulation.

| doorId | From -> to | transitionHotspotId | Gating |
| --- | --- | --- | --- |
| `stairhead_gate` | 5a1 -> 5a2 | `hotspot_5a1_to_sutro_baths_stairs` | none (reverse `hotspot_5a2_to_lands_end_terrace`) |
| `cave_flood_door` | 5a2 -> 5a3 | `hotspot_5a2_to_basalt_sea_cave` | `passage_5a3_point_lobos_cave_open` (set by puzzle 17); reverse `hotspot_5a3_to_sutro_baths_ruins` |

`hotspot_5a1_transit_to_mansion` (kiosk) and `hotspot_5a3_flashback_to_1907_parlor` (chest) stay plain hotspots; the 1907
era change works exactly as before.

## Overrides

Hotspots (3, all transitions): the two gate hotspots moved to each side of the gate; the cave-door hotspot moved from the
portal to the tunnel side of the door. Camera nodes: none. All 30 hotspots and 19 camera nodes use the origin transform
otherwise; the validator and `verify:levels` confirm reach, zone and eye height for each.

## Reactive props (`lands_end_level_props.tsx`, zone-local)

| Zone | Props |
| --- | --- |
| 5a1 | Spoked valve wheel half-buried in needles (hidden once `item_rusted_sluice_valve_wheel` is acquired) |
| 5a2 | Gate-4 handwheel (appears with `solved_puzzle_17_sutro_sluice`) |
| 5a3 | Copper chest body and bands, lid group `prop-copper_dispatch_chest` (C3 `lid_open`), journal, stereoscope group `prop-brass_stereoscope` (C4) |

**Water.** The level atmosphere has no water option, so each zone's Props carries `LandsEndWater`, which renders only while
the player is in that zone (exactly one set on every tier) under an inverse origin transform (level space): the Pacific
(all zones), the basins (5a1, 5a2; flooded at -0.42, drained to -1.35 by the puzzle flag), the flooded tunnel (5a2, until
drained), the cave drain channel (5a3). Tide pools show the sea plane.

## Budgets (level geometry from check_level; verify:levels adds props, standees, sky)

| Zone | Mobile tris / draws | Laptop | Ultra | Limits (mobile, laptop, ultra) |
| --- | --- | --- | --- | --- |
| 5a1 | 52,250 / 35 (56,164 / 50 with props in verify:levels for 5a2) | 62,414 / 49 | 68,346 / 58 | 72k/70, 175k/132, 380k/228 |
| 5a2 | 55,818 / 42 | 68,346 / 58 | 68,346 / 58 | 72k/70, 175k/132, 380k/228 |
| 5a3 | 4,640 / 13 | 7,004 / 15 | 68,346 / 58 | 48k/48, 115k/92, 240k/155 |

verify:levels totals: 5a1 52,582 / 42 draws, 5a2 56,164 / 50, 5a3 5,136 / 26 (Mobile). In game, Mobile renderer calls:
52 on the descent, 15 in the cave. Lights: 18 markers (17 points, 1 non-shadow spot), none cast shadows; no shadow spots (soft overcast).
Chunks: `coast` (5a1, 5a2), `tunnel` (all), `cave` (5a2, 5a3); exterior chunks `coast`, `tunnel`.

## Verified

- In game (dev server 5194, Laptop): every zone by day; terrace and descent by night; zone label changes on the descent and
  at the flood door; the stairhead gate opens; the flood door refuses before the flag and opens after; basins drain;
  Classic arrival, terrace-centre and parapet nodes; chest, stereoscope, journal, blowhole; Mobile tier on the descent and
  inside the cave (no voids; from the cave the outside beyond the portal is fog and sea on Mobile).
- Tests: `npm run verify` (864 tests), `verify:gpu`, `verify:levels`, `build`, `check_level`, `validate_lands_end.py`.
- Blender previews only: cove shelf, shelves close up, gallery interior detail, edges at the meadow's south end.
- Not verified in game: every one of the 19 Classic nodes individually (verified by tests and the validator), night in
  the cave, the puzzle UIs themselves.

## Known weak spots (ranked)

1. **Size.** 2,663 m² walkable against the ~4,000 m² target. Room to grow: a headland walk over the cave, wider shelves.
2. **Material look.** The library `rock` texture blotched like camouflage at this scale (the old "crazy paving"), so cliffs,
   boulders and the cave use tinted `stucco`; it reads as stylised low-poly rock, flatter than real stone. Concrete shows
   dark speckle up close. Rusted steel is strongly mottled.
3. **Lighting.** Ambient and fog are level-wide, so the cave is lit like the outside (dark materials compensate). Night
   ground pools from lamps are weak; lamps glow by day as well (marker lights have no day/night switch).
4. **Cave view out on Mobile.** The flood-door peek of the coast is refused on Mobile (budget), so beyond the portal you
   see fog and sea.
5. **Terrace.** Wide plaza; the sea is seen over the open railing but the parapet still hides the near shore from most of
   the deck. North overlook view is partly blocked when standing right at its wall.
6. **Detail.** Basalt columns are smooth-shaded hexagons; ceiling pendants read as blocks. Cliff House is plain.
7. **Surf.** No foam or breaking waves at the rocks (only the animated sea plane).

## Edits outside the slice

- `src/levels/registry.ts`: one labelled block each in `LEVEL_ATMOSPHERES`, `LEVEL_VISIBILITY`, `LEVELS` and the import.
- `tests/step3a-navigation-fixes.test.ts`: the test of the old in-zone 5a1 stair exit is replaced by its level equivalent
  (gate opens, walking down changes zone).
- `tests/step3a-integration.test.ts`: "opens every one of the 29 zones" timeout raised to 30 s (no assertion change; same
  edit as the Presidio build).
- No kit, check_level, engine or UI changes.

## Phase 4c outdoor pass

Date: 2026-11-15. Branch `phase4c-outdoor-look`. Files: `tools/blender/levels/level_5a_lands_end.py`, `..._parts.py`,
`src/levels/atmospheres/level_5a_lands_end.ts`, the generated glb and markers. No shared file edited.

### What changed

- **Size: 2,663 -> 4,131.5 m² walkable.** Counted exactly as before: the sum of every `nav.supports` rectangle's
  XZ footprint in `src/levels/data/level_5a_lands_end.markers.json` (treads included; 167 supports). New: the
  **Point Lobos headland walk** (zone 5a1), 1,468.3 m²: a gravel trail from the east end of the sidewalk past the
  north overlook (`trail_neck` 0.8 + `trail_a` 34.6), the clifftop above the baths' back cliff (`headland_b`, z 12,
  224.4), 14 steps up the bank (`head_steps`, 10.6), the headland meadow over the sea cave (`headland_c`, z 14.52,
  1,184.7) and a lookout bay over the blowhole's exit (`headland_bay`, 13.2). Supports are NAV_-only; the terrain is
  shaped into level turf under them (`SHAPES` / `shaped_z`, feet sink 1.5 cm). Edges: post-and-rail fences on every
  drop (one COL_ per bay), the overlook's existing walls, invisible collision along the foot of the bank. Dressing:
  4 lamps with lamp glass and pools, 3 benches, 2 signs, a flagpole at the north lookout, 7 cypress with collision
  (3 existing headland trees now stand on the walk, 4 new), 5 boulders, scrub, ice plant, a stone labyrinth, big
  bedded rocks where the headland's north end now falls to the sea (terrain beyond x 72.6). Nothing existing moved:
  hotspots, spawns, cameras, doors, supports and collision are unchanged.
- **Zone volumes.** The walk is 5a1: three new 5a1 volumes (x 40..44 south of the gate plane; x 44..80 south of y 5;
  x 44..80, y 5..34.4 above z 9) and **the 5a3 volume's top lowered from z 40 to z 9** (the cave ceiling is at
  about z 3.8; no 5a3 support, hotspot or camera is above z 2). No overlaps; validator and check_level pass.
- **Cliffs.** Every crag block is built through `O.p_rock` with ledges (`P.crag_piece` / `P.crag_block`: horizontal
  beds, trimmed flat top and base). Mobile keeps the old count (one subdiv-1 piece per block); Laptop adds a smooth
  shell 4 % larger round each block: subdiv 3 on the lower tiers (z < 4.5) of the headland face over the portal and
  the gallery cliff, subdiv 2 elsewhere. Crag tints moved from `stucco` to `rock` (`CRAG` = `ROCK`, `ROCK2` = rock
  8a8173: one draw call fewer). The offshore stacks are `rock` 585c59 with ledges and a subdiv-3 Laptop shell. Every
  small rock (`P.rock`) now goes through `O.rock`.
- **Sea cave.** Basalt and floor retinted to `rock` 4a4e4c / 5d5e59 (were stucco 2f3230 / concrete 343735). Columns
  are irregular flat-faced hexagonal prisms with slanted, chamfered tops (`P.hex_column`, 28 triangles, fewer than
  the old lathe); the ceiling pendants are clusters of broken hanging column ends (Laptop). Two park-service work
  lamps (emissive, always on) on the inland wall with their lights (`cave_lamp_s`, `cave_lamp_n`) and a cable
  (Laptop). The daylight fills (`tunnel_daylight`, `cave_blowhole_daylight`, `cave_channel_glint`,
  `cave_chest_glow`) moved a few decimetres into rock (vault shell, blowhole lintel, ceiling): the engine draws a bare
  bulb sphere for any point light with no lamp glass within 0.4 m, so they hung in the air as glowing dots.
  `cave_chest_glow` is Laptop-only now. Atmosphere: `enclosedZone` fill 0.44 by day plus explicit night values
  (ambient 0.9, hemisphere 0.55, environment 0.5): the sky's environment light all but vanishes at night, so equal
  day/night values gave an almost black cave at night.
- **Placeholders.** Shrubs: `O.shrub` everywhere (planters, the 60 clifftop scrub, the walk); the level-local
  `cypress`, `shrub` and `blob` builders are deleted. Path bollards use lamp glass. The four landing lights are now
  bracket lanterns on the retaining walls (lamp glass) with ground pools (`pool=True`); they moved 0.2-0.45 m to
  sit in the lanterns. Cliff House: two upper terrace-side windows unboarded with `O.lit_pane` frosted glass
  (`window:frost`, the caretaker's office) and mullions (Laptop); cast pilasters on the seaward front and the
  terrace side's upper floor.
- **Dressing elsewhere.** Ice plant on the planters and the cliff lip beyond the terrace's low walls (Laptop); broken
  wall slabs and a toppled column drum on the baths' west and south causeways (with collision, clear of every
  hotspot and camera node); broken slabs in the basins (Laptop); boulders on the cove shelf and shelf B; bleached
  driftwood along the shelf edges (Laptop).

### Budgets after the pass

Level geometry from `check_level.py` (max = zone budget minus the props reserve):

| Zone | Mobile tris / draws (max) | Laptop tris / draws (max) | Before (Mobile, Laptop) |
| --- | --- | --- | --- |
| 5a1 | 59,832 / 36 (69,000 / 64) | 105,072 / 56 (167,000 / 122) | 52,040 / 36, 66,970 / 51 |
| 5a2 | 63,104 / 44 (69,000 / 64) | 110,672 / 67 (167,000 / 122) | 55,608 / 43, 72,902 / 60 |
| 5a3 | 4,344 / 14 (45,000 / 42) | 6,672 / 17 (107,000 / 82) | 4,640 / 13, 7,004 / 15 |

`npm run verify:levels` (with props and standees): 5a1 Mobile 60,190 / 44, Laptop 105,392; 5a2 Mobile 63,462 / 53,
Laptop 111,006; 5a3 Mobile 4,840 / 27, Laptop 7,156. Ultra 110,672 (whole level). Lights: 24 markers, 17 with pools,
none casting shadows. `verify:gpu` passes.

**Tight constraint:** the open flood door peeks the coast chunk into the cave on Laptop only while coast + tunnel +
cave + props fit the cave's Laptop budget (115,000; test "peeks the coast in from the open flood door"). That sum is
now about 111,000, so roughly 4,000 Laptop triangles are left in the coast chunk before that peek is refused. This is
why the subdiv-3 rock shells are limited to the lower tiers of two cliff faces.

### Laptop-only (Mobile constraint)

Mobile in 5a2 is at 63,104 of 69,000 because 5a2 draws all three chunks. Laptop-only: the smooth rock shells on
every cliff block and offshore stack (Mobile keeps 20-triangle blocks and 80-triangle stacks, as before, so Mobile
cliffs still look faceted), ice plant, the labyrinth, driftwood, basin slabs, two thirds of the scrub cores and all
leaf sprays, fence mid rails, lantern stays, the cave lamp cable and guard bars, the ceiling pendants (already
Laptop), the Cliff House window mullions, `cave_chest_glow`.

### Verified

Build OK and byte-stable (md5 of glb and markers identical over two builds), `validate_lands_end.py` OK,
`verify:levels` and `verify:gpu` pass, `npx vitest run src/levels tests` 783/783 (including the per-flight capsule
walk of `head_steps` and the flood-door peek). Stills (day and night, Laptop and Mobile): the three shared shots plus
trail, headland meadow, blowhole bay, headland from the baths, terrace, Cliff House, descent, cave chest, cave
looking back to the door, tide shelves, north lookout and the tunnel (zone 5a2's interior).

### Not verified

- Walking the headland in the running game (only the validator's flood fill and the capsule test of the steps).
- Ultra stills; the Classic camera nodes one by one (unchanged and checked by the validator).
- Which two cave lights Mobile's light pool picks at each spot (stills look right at the door and at the chest).
- Known and left: Mobile crag blocks still read as facets; bronze plaques render black at night (they did before).
