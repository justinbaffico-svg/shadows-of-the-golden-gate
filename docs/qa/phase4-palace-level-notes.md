# Phase 4 hand-off: `level_6_palace` (Palace of Fine Arts)

Date: 2026-11-15. Contract: `docs/specs/phase2-level-pipeline.md` v1.1. Templates: Wharf (water, hatch stair), Presidio (trees, gated underground room).

## Files

| Path | What it is |
| --- | --- |
| `tools/blender/levels/level_6_palace.py` | Level script (Blender Z-up). Legacy positions go through `L(zone, x, y, z)`; `PALACE_STATS=1` prints the 45 heaviest objects |
| `tools/blender/levels/palace_parts.py` | Landmark builders: Corinthian column (fluted on Laptop, `lite` for the colonnade), stone balustrade, weeping figure, urn, planter, stone floor hatch (door), bronze sliding gate (door), solid-block stair with wall rails, event chair, box truss, marquee, pop-up tent, speaker, road case, robotaxi, arched window (lit pane through `O.lit_pane` since Phase 4c), bracket lantern and garden bed (Phase 4c), polygon/annulus helpers, `rot_rect_cols` (AABB collision for rotated rectangles) |
| `public/assets/levels/level_6_palace.glb` | 7.7 MB uncompressed, 4 chunks, 48 materials |
| `src/levels/data/level_6_palace.markers.json` | 3 zones, 32 supports, 2 stairs, ~225 solids, 2 doors, 3 hotspot overrides, 0 camera overrides, 38 lights |
| `src/scenes/loc6_palace/PalaceStoryProps.tsx` | React `Props` + `propsGpu` for 6a (searchlight beams, rotating 1906 hologram), 6b (`prop-travertine_urn_pedestal`, the urn the C9 cinematic slides aside), 6c (Sentinel ring on its cushion, cyan fibre tap, drone rotor) |
| `src/scenes/loc6_palace/zone_6*.tsx` | One import and two lines each (`Props`, `propsGpu`); legacy Scenes untouched |
| `tools/blender/validate_palace.py` | Staging, reachability, stairs, doors, gating (Wharf validator logic) + hatch gate condition, water-vs-chamber and four chamber walls |
| `tests/phase4-palace.test.ts` | 17 tests: adoption, IDs, doors, props, atmosphere, water vs chamber, both stairs walked with the real capsule, spawns, area, gating, chunks, budgets |
| `docs/qa/phase4-captures/palace/` | 15 Blender review stills (flat placeholder colours; engine textures differ) |

```bash
tools/blender/build-level.sh level_6_palace [--previews] [--only=a,b]
python3 tools/blender/validate_palace.py
npx vitest run tests/phase4-palace.test.ts
```

## Layout (Blender axes: +X east, +Y north; three.js z = -Blender y)

Heights: promenade 0.00; drop-off lane -0.15; keynote stage 0.75; rotunda precinct 0.30; chamber floor -3.45; lagoon water -0.50; outer lawns -0.17.

| Area | Zone | Extent (Blender) | About |
| --- | --- | --- | --- |
| Marina drop-off: kerbed lane with a waiting robotaxi, two pick-up sign posts (the transit links), south walk, hedge | 6a | x -32..36, y -24..-13 | 750 m2 |
| Lagoon promenade: audience (40 chairs, centre aisle), FOH desk, searchlight console with three filter turrets, hologram pedestal, matcha pop-up tent with the SDR tripod behind it, lamps, banners, urns, planters, benches, stone balustrade on the lagoon edge | 6a | x -32..36, y -13..3.3 | 1,120 m2 |
| Keynote stage over the water: 3-step stair, LED rim, lectern, monitors, palms, four-tower truss with spots, LED wall, line arrays, banners | 6a | x -5.6..5.6, y 3.3..10.6 | 75 m2 |
| VIP backstage: plank deck on pilings under a marquee open to the promenade, compute rack enclosure, drone case, lounge | 6a | x 6.3..12.4, y 3.3..7.4 | 25 m2 |
| Precinct gate: two travertine pylons with lanterns and urns, sliding iron-and-bronze gate (stands open), two steps | 6b | x -27..-23, y 3.3..3.9 | |
| Rotunda precinct: lawn garden inside hedges, paved colonnade walk, radial paths, lagoon terrace and balustrade, benches, lamps, cypress and eucalyptus | 6b | x -48.5..-12.4, y 3.9..51.5 | 1,720 m2 |
| Colonnade arc: 2 x 21 Corinthian columns (r 17.6 / 21.4 round the rotunda, 60..300 deg), entablature, roof slab, attic planters | 6b | | |
| Rotunda (centre -25, 28): 8 piers (pedestal, two columns, entablature, attic), 8 arches with keystones, octagonal entablature ring, drum, cornice, coffered dome (24 x 5 coffers, rosettes on Laptop), crown lantern, hanging bronze lantern; 7 weeping figures on plinths (the lagoon arch, east, stays open), 4 acoustic dishes on tripods, urn base, roped floor hatch | 6b | r 13 | 530 m2 |
| Hatch stair: 15 travertine treads (rise 0.25, run 0.28), well walls, soffit downlight, bronze wall rails | 6c (top tread 6b) | x -30.45..-26.25, y 27.3..28.7 | 6 m2 |
| Sub-plinth chamber: 9.9 x 9.6 m, 3.1 m vault with beams and pilasters; 1915 transformer bank, sympathetic reed-lock bench with four tuning forks and the lock panel, brass time-capsule drum in an arched niche, urn-lift mechanism (gears, chains, counterweights), stocked shelving, crates, switch cabinet, conduits, four pendant lamps | 6c | x -25.95..-16.05, y 23.2..32.8 | 95 m2 |

Walkable supports: 3,775 m2 (includes lawn corners of the precinct rectangle that are reachable but not paved).
Past every edge: the lagoon with far lawns, cypress and eucalyptus, a long arcaded east pavilion and the exhibition hall behind the colonnade (arched windows with surrounds, mullions and lit panes); south of the hedge the Marina boulevard with street trees and 14 stucco row houses; the `marinaPalace` panorama (bridge to the north-west) beyond.

## Zone origins

| Zone | origin (three.js) | yaw q | Notes |
| --- | --- | --- | --- |
| 6a | [0, 0, 0] | 0 | Legacy layout as authored; the lagoon is legacy -Z |
| 6b | [-25, 0.3, -28] | 1 | Legacy south (+Z, the lagoon arch) faces east onto the lagoon |
| 6c | [-20.95, -3.45, -28] | 3 | Legacy +Z (the stair landing) faces west towards the stair foot |

## Doors and gating

| Door | From -> To | Motion | Gating |
| --- | --- | --- | --- |
| `palace_gate_6a_6b` | 6a -> 6b | iron gate slides 4.2 m west, **starts open** | none (as legacy); carries `hotspot_6a_to_6b_whispering_rotunda`, reverse `hotspot_6b_to_6a_lagoon_pavilion` |
| `sub_plinth_hatch_6c` | 6b -> 6c | travertine slab sinks 9 cm and slides 2.95 m east under the floor | `hotspot_6b_to_6c_sub_plinth_chamber` keeps its legacy condition `requiredFlags: passage_6c_palace_sub_plinth_open`; reverse `hotspot_6c_to_6b_whispering_rotunda` has no condition, so it always opens from below |

Verified in game: the hatch refuses with the locked toast in the test case, opens once the flag is set, and the stair and chamber floor are visible through it.

## Overrides (3 hotspots, 0 camera nodes)

| Hotspot | Why |
| --- | --- |
| `hotspot_6a_to_6b_whispering_rotunda` | Carried by the precinct gate; moved onto the promenade in front of it (legacy spot was 14 m away on the lagoon edge) |
| `hotspot_6b_to_6a_lagoon_pavilion` | Carried by the same gate; just inside it (legacy spot was on the lagoon terrace, 22 m from the gate) |
| `hotspot_6b_to_6c_sub_plinth_chamber` | Carried by the floor hatch; at the head of the stair (legacy spot was inside the urn pedestal) |

Legacy-staging adjustments without overrides: rotunda piers sit at 22.5 + 45k deg so the axes are open arches (the legacy `node_6b_south_lagoon_arch` stood between a plinth and a pier); weeping figures stand in seven arches at legacy r 8.8 (none in the lagoon arch); diagonal plinths use three-box collision so the legacy focal-plinth nodes (which stood inside the old obstacle boxes) are clear; the keynote lectern stands 1 m behind the founder's dialogue mark so her standee is in front of it on the stage.

## Budgets (level + props, from `npm run verify:levels`; limits from `src/data/zone-graphics-budgets.json`)

| Zone | Mobile tris / draws (limit) | Laptop tris (limit) | Ultra tris (limit) | Shadow chunk |
| --- | --- | --- | --- | --- |
| 6a | 65,914 / 65 (72,000 / 70) | 137,538 (175,000) | 145,430 (380,000) | grounds |
| 6b | 68,062 / 64 (72,000 / 70) | 140,102 (175,000) | 146,042 (380,000) | rotunda |
| 6c | 22,464 / 33 (48,000 / 48) | 38,840 (115,000) | 146,082 (240,000) | chamber (no shadow light) |

Chunks: `grounds` (6a, 6b; 49.2k / 42 Mobile), `rotunda` (6a, 6b, 6c; 16.5k / 10), `chamber_shell` (6b, 6c; 1.5k / 6: walls, vault, beams, mechanism, lamps, so the open hatch never shows a void), `chamber` (6c; 3.6k / 9). The binding limit is 6b Mobile triangles (67.3k of 69k after the 3k props reserve in `check_level.py`). Ultra draws the whole level: 145k / 96 meshes against the 6c Ultra limit of 230k / 143. Point lights never cast shadows; two Laptop/Ultra shadow spots (`sun_lagoon` 6a, `sun_rotunda` 6b). In game (Mobile preset, promenade at night): 69 renderer calls, 67k triangles.

## Verification

- Passed: `build-level.sh level_6_palace --previews` (check_level incl. 0 visible coplanar pairs), `validate_palace.py` (no warnings), `tests/phase4-palace.test.ts`, `npm run verify:levels`, `npm run verify` (48 files, 953 tests, default 5 s timeouts; no long-timeout rerun was needed), `npm run verify:gpu`, `npm run build`.
- In game (port 5196, Act IV test case, Laptop/auto unless noted): promenade by day and night, lagoon water and far shore, the stage and standee, gate and precinct, rotunda interior by day and night, weeping figures, hatch locked then opened, stair from above and from tread 8, chamber by day and night, seamless 6a -> 6b -> 6c zone label changes, one Mobile-preset view of the promenade at night, Classic nodes `node_6a_marina_curb_entry`, `node_6a_searchlight_console`, `node_6a_rotunda_colonnade_arch`.
- Blender previews only: VIP marquee interior, matcha tent close-up, colonnade walk, terrace, chamber bench and back wall.
- Tests only: every other Classic node (validator and verify:levels place each in open air in its zone), all hotspot reach, the stair walk with the real capsule.
- Not verified: the C9 cinematic urn slide, standee placement for the 6c ambush shot, Ultra tier in game.

## Shared-file and out-of-slice edits

- `src/levels/registry.ts`: markers import, `LEVEL_ATMOSPHERES`, `LEVEL_VISIBILITY` and `LEVELS` entries, each in a `---- Phase 4: level_6_palace ----` block.
- No kit, check, engine, UI or other-landmark edits; no test counts or timeouts changed.

## Known weak spots (ranked)

1. **Mobile headroom in 6b is small** (67.3k of 69k level triangles): anything added to `grounds`, `rotunda` or `chamber_shell` needs a trim elsewhere.
2. **Figures are simple masses.** They read as a grieving figure against a pillar at mid range, not up close.
3. **Night inside the rotunda and chamber is dim on Mobile** (2 nearest point lights); the dark bronze urn reads as a silhouette at night.
4. **Precinct lawns are flat** and the area outside the colonnade is lightly dressed (six trees, shrubs); trees are low-poly lathes.
5. **Closed hatch is a low invisible kerb** (25 cm solid) inside velvet ropes on its long sides; the west end is open to the stair head, so a player can bump the closed slab there.
6. **Time of day resets on seamless zone change in my console tests** (setting `progress.timeOfDay` by hand); not seen as a level issue, flagged for the engine owner only if it reproduces without manual store edits.
7. Glb 7.7 MB uncompressed (same meshopt note as the other levels).

## Phase 4c outdoor pass

Date: 2026-11-15. Brief: `docs/qa/phase4c-per-level-brief.md`. Stills were taken in the level owner's scratch dir (not committed): labels `base` (new geometry, old atmosphere), `after`, `after2` (final chamber fill); shot list = the two shared shots plus eight cameras from this script's `--previews` table.

### What changed

- **Trees and shrubs** come from `sotgg_outdoor`. Every former `P.cypress` / `P.eucalyptus` call is now `O.tree(kind="cypress" | "eucalyptus")`, the Marina boulevard street trees are `kind="broadleaf"`, and every shrub is `O.shrub`: stage palms, urn tops, planters, attic planters, the precinct ring and the new beds. The level-local `cypress`, `eucalyptus` and `shrub` builders are deleted from `palace_parts.py`. Trunks are `bark` (`O.BARK` for cypress and park trees, `O.BARK_PALE` for eucalyptus), and the two `("rock", ...)` trunk tints are gone. Leaves reuse the level's three foliage tints. Distant trees (lagoon far shore, boulevard, outer lawn) use `density` 0.25 to 0.4 and have no collision.
- **Paving**: `PAVE` is now `("paving", "c9bb9e")`, the same pale travertine tint. It covers the promenade, the south walk, the Marina sidewalk, the colonnade walk, the radial and gate paths and the lagoon terrace. The colonnade roof soffit also used `PAVE`; it is now travertine (`TRAV`) so the ceiling does not show setts.
- **Lit windows**: the arched windows of the exhibition hall and the east pavilion use `("window:room", "ffd9a0")` through `O.lit_pane`. The pane is a rectangle masked to the arch by stone spandrels, and it runs 20 mm under the jambs so its end faces are buried. The row houses keep `emissive` (see "Not verified / open"). The event stage, VIP marquee and matcha tent have no panel that stands for a lit window or booth front, so their screens and light strips stay `emissive`.
- **Lamps**:
  - The 12 promenade lamps and the 8 precinct lamps (`K.street_lamp`, which already has lamp glass) get pools of radius 6.5 m on the NAV under them.
  - The two gate-pylon sconces (`K.wall_sconce`, emissive glass) are replaced by `P.bracket_lantern` with lamp glass, and they pool on the promenade (radius 4 m).
  - The rotunda's hanging lantern keeps its emissive glass and its all-day light because it hangs under the dome. Its floor pool is a separate night-only marker, `dome_lantern_pool` (intensity 3, radius 7 m, a real light on Ultra only). A pool at the lantern's own intensity of 8 overexposed the pale floor.
  - Interior lights (chamber pendants, well lamp, bank glow) and the event lights (stage, console, holo, VIP, matcha bulb) have no pool.
- **Dressing outside the colonnade** (weak spot 4):
  - Six raised beds with travertine kerbs in the precinct corners (`P.garden_bed`, one collision box each). All of them lie beyond r 22 from the rotunda centre, clear of the colonnade walk, the gate path and every 6b node, and each surrounds one of the six existing precinct trees.
  - 19 shrubs in the beds (6 Mobile, 13 Laptop).
  - Two more precinct trees (broadleaf SW, cypress NW) and three more trees on the outer lawn west of the hedge.
  - The lawn surface itself is unchanged; the beds break it up.
- **Atmosphere** (`src/levels/atmospheres/level_6_palace.ts`):
  - Day is unchanged (overcast key).
  - Night: ambient 1.1 -> 0.65 (colour #5a5c74), hemisphere 0.85 -> 0.6, moon key kept. The lamp pools now light the paths.
  - Zone 6c gets `enclosedZone({ fill: 0.65, tint: "#dcc8a8", fog #15110d / 0.03, environment 0.3 })`: no sky key underground, same look by day and night.
  - 6b (an open dome on piers) stays outdoors. `sun_rotunda` and `exterior.water` are untouched.
- **Trims that pay for it**: the Laptop volutes of the `lite` Corinthian capitals (colonnade and rotunda piers) are now 5-sided instead of 8. That saves about 1.6k Laptop triangles in `grounds` and 0.8k in `rotunda`; the volutes are 4 cm discs 6.5 m up. Bed kerbs are unbevelled.
- `tools/blender/validate_palace.py` read the lagoon rectangle from `src/levels/registry.ts`, which no longer holds it after the per-level atmosphere split (`feb5340`), so it failed before this pass. It now reads `src/levels/atmospheres/level_6_palace.ts`.
- `PALACE_STATS_N=<n>` (with `PALACE_STATS=1`) lists the n heaviest objects instead of 45.

### Budgets after the pass (level + props, `npm run verify:levels`)

| Zone | Mobile tris / draws (limit) | Laptop tris (limit) | Ultra tris (limit) | Shadow pass, Laptop (limit) |
| --- | --- | --- | --- | --- |
| 6a | 65,866 / 68 (72,000 / 70) | 137,928 (175,000) | 145,820 (380,000) | `grounds` 108,208 (110,000) |
| 6b | 68,008 / 67 (72,000 / 70) | 140,492 (175,000) | 146,432 (380,000) | `rotunda` 29,576 (110,000) |
| 6c | 22,464 / 33 (48,000 / 48) | 38,072 (115,000) | 146,472 (240,000) | no shadow light |

- Before the pass: 6a 65,914 / 65, 6b 68,062 / 64.
- Level only (`check_level.py`; max = budget minus the props reserve):

  | Zone | Mobile tris / draws (max) | Laptop tris / draws (max) |
  | --- | --- | --- |
  | 6a | 65,682 / 54 (69,000 / 64) | 137,784 / 76 (167,000 / 122) |
  | 6b | 67,218 / 60 (69,000 / 64) | 139,736 / 84 (167,000 / 122) |
  | 6c | 21,656 / 25 (45,000 / 42) | 37,276 / 38 (107,000 / 82) |

- The three new Mobile draws in 6a and 6b are lamp glass (the kit's street lamp switched to `lamp`), `window:room`, and the lamp-pool batch.
- Chunks: `grounds` 49.1k / 44 Mobile and 108.2k / 62 Laptop; `rotunda` 16.5k / 10 and 29.6k / 14; `chamber_shell` and `chamber` unchanged.
- Binding limits now: 6b Mobile triangles (67.2k of 69k, level only) and the `grounds` Laptop shadow pass (108.2k of 110k). Anything added to `grounds` on Laptop needs a trim.

### Laptop-only (and why)

- Mobile 6b had only 1.8k triangles of headroom, so the following are Laptop-only:
  - The leaf sprays, limbs and extra crown masses of every tree (the shared builder's Laptop tier).
  - 39 of the 62 shrubs: the urn tops, attic planters, alternate precinct-ring shrubs, alternate planter shrubs and 13 bed shrubs (`tier_level="laptop"`), plus the leaf sprays of every shrub.
- Nothing that was on Mobile before moved to Laptop. The new beds, the two new precinct trees and the three outer-lawn trees are on every tier.

### Verified

- Build and checks:
  - `tools/blender/build-level.sh level_6_palace` OK, with 0 visible coplanar pairs.
  - `validate_palace.py` OK.
  - `npm run verify:levels` and `npm run verify:gpu`: the palace lines pass. The only failures are in `level_3_wharf` zone 3c, another owner's level that is mid-build.
  - `npx vitest run src/levels tests`: everything passes except `tests/phase4-wharf.test.ts` (the same wharf budget).
- Stills, day and night, Laptop and Mobile, with 0 console errors:
  - The two shared shots.
  - The promenade towards the gate, and towards the rotunda from the lagoon edge.
  - Both new corner gardens.
  - The VIP marquee interior (6a), the rotunda interior with the urn (6b), and the chamber looking east and looking back at the stair (6c).
- Night mean luminance (0-255), on the same geometry with the old and the new atmosphere:
  - Promenade 65 -> 58 and colonnade 43 -> 37 (Laptop). The paving stays readable between lamps. The original "before" stills read 31-34, much darker, mostly because of the old textures.
  - Rotunda interior 68 -> 54 Laptop and 78 -> 61 Mobile. The floor there used to be flat-lit by the high ambient.
  - Chamber by day 141 -> 80 (it used to be lit like daylight). By night 52 -> 52 Laptop and 42.5 -> 44 Mobile, so the Mobile chamber is no darker than before (weak spot 3), and it is now warmer and less flat.

### Not verified / open

- The bronze urn is still dark at night. It is a metallic React prop (`PalaceStoryProps.tsx`, not changed here), so ambient light does not reach it. The floor pool now shows it as a clear silhouette against a lit floor instead of a dark mass in a dark room. A real fix is an emissive or rim term on the prop's material.
- The Ultra tier was not captured, and the `dome_lantern_pool` real light only exists there.
- The new beds were not walked in game. Only the validator checks their collision against the capsule.
- The row-house windows stay flat `emissive`. `K.rowhouse` writes plain boxes without the UVs that `window:*` needs, and it is a shared builder.
