# Phase 4 hand-off: `level_3_wharf` (Fisherman's Wharf district)

Date: 2026-11-14. Contract: `docs/specs/phase2-level-pipeline.md` v1.1. Template: the Phase 3 house.

## Files

| Path | What it is |
| --- | --- |
| `tools/blender/levels/level_3_wharf.py` | Level script (Blender Z-up). Legacy positions go through `L(zone, x, y, z)` |
| `tools/blender/levels/level_3_wharf_parts.py` | Landmark builders: utility stairs, sliding floor hatches, rolling pier gate, pier decks and pilings, railings, cable car, turntable, octagonal kiosk, fishing boats, sea lions, benches, payphone, awnings |
| `public/assets/levels/level_3_wharf.glb` | 7.2 MB uncompressed, 94 nodes, 35 materials, byte-stable rebuilds |
| `src/levels/data/level_3_wharf.markers.json` | 5 zones, 67 supports, 3 stairs, 5 doors, 3 hotspot overrides, 0 camera overrides, 49 lights, 4 chunks |
| `tools/blender/validate_wharf.py` | Staging, reachability, stairs, doors and zone gating (no Blender) |
| `src/scenes/loc3_wharf/WharfStoryProps.tsx` | React `Props` + `propsGpu` for 3c, 3d, 3e |
| `tests/phase4-wharf.test.ts` | 17 tests: adoption, IDs, doors, props, atmosphere, stairs walked with the real capsule, gating, chunks, budgets |
| `docs/qa/phase4-captures/wharf/` | 12 Blender review stills (flat placeholder colours; engine textures differ) |

```bash
tools/blender/build-level.sh level_3_wharf [--previews] [--only=a,b]
python3 tools/blender/validate_wharf.py
npx vitest run tests/phase4-wharf.test.ts
```

## Layout (Blender axes: +X east, +Y north = towards the bay; three.js z = -Blender y)

Heights: street, plaza, pier deck 0.00; sidewalks 0.15; arcade floor 0.15; chandlery floor 0.50; vault floor -3.00; boat float -3.25; bay water -3.60 (engine plane). Stairs rise 0.25 m.

| Area | Zone | Extent (Blender) | About |
| --- | --- | --- | --- |
| Turnaround plaza (granite setts, turntable r 4.5 m, cable car mid-turn at 45 degrees, gripman kiosk, repair stall, bell trainer and prize case, substation hatch) | 3a | x -10.5..10.5, y -7..9.5 | 350 m2 |
| Waterfront street: roadway, kerbs, south sidewalk, north promenade with benches and trees | 3a | x -36..26, y -7..9.5 | 650 m2 |
| Foot of the hill street, closed by road-works barricades; the street climbs on beyond (drawn, 14 %) between stepped row houses | 3a | x -6..6, y -14..-7 | 84 m2 |
| Pier apron behind a rolling iron gate: chowder and oat-matcha stand, charter booth, telescope, fog bell, crates, payphones, string lights | 3b | x -11.8..11.8, y 9.5..27.6 | 427 m2 |
| Ferry arch (11 m span) and outer pier to an end shelter, life rings, gear, benches; boat landing stair (13 treads) down to a float | 3b | x -6..6, y 27.6..64 (+ landing x -9.6..-6.2) | 475 m2 |
| Penny arcade: pier shed hall, trusses, machine rows, change booth, oracle, calliope, mutoscope | 3c | x -36..-12, y 10..27.4 | 418 m2 |
| Chandlery office: panelled, chart table, telegraphs, shelving, desk, trapdoor | 3d | x 12..25.08, y 10..25 | 194 m2 |
| Sheave vault under the street and apron: two sheave pits, busbar rack, tensioner rig, brick ribs; tidal slip with the harbour launch; stair A up to the plaza hatch (12 treads), stair B up to the chandlery trapdoor (14 treads) | 3e | x 3..16.6 (+ slip to 23.4), y -2.6..14.8 | 239 m2 |

Walkable total: 2,855 m2 (old five zones: about 1,370 m2). Edges: shops and the warehouse close the street to the south and east, the park, lawn, trees and cove beach to the west, the hill street climbs south to a crest of houses, a neighbour shed stands east of the chandlery across the water, the bay (water plane, `sfNorthWaterfront` skyline with Alcatraz and the bridge) is everywhere north.

## Zone origins

| Zone | origin (three.js) | yaw q | Notes |
| --- | --- | --- | --- |
| 3a | [0, 0, 0] | 0 | Turntable at the origin; legacy north = bay |
| 3b | [0, 0, -18.5] | 0 | Apron; legacy ferry arch side faces the outer pier |
| 3c | [-19.8, 0.15, -18.7] | 1 | Hall entrance (legacy +Z) faces east onto the apron |
| 3d | [18.4, 0.5, -17] | 3 | Office entrance faces west onto the apron |
| 3e | [12, -3, -5.6] | 1 | Tidal slip (legacy +Z) lies east under the chandlery |

## Doors and gating

| Door | From -> To | Motion | Gating |
| --- | --- | --- | --- |
| `pier_gate_3a_3b` | 3a -> 3b | rolling gate, slide 7.9 m, **starts open** | none (carries `hotspot_3a_to_3b`, reverse `hotspot_3b_to_3a`) |
| `arcade_door_3c` | 3b -> 3c | hinged | none (as legacy) |
| `chandlery_door_3d` | 3b -> 3d | hinged | none (as legacy) |
| `substation_hatch_3e` | 3a -> 3e | steel floor plate slides 1.42 m east | street side needs `passage_3e_wharf_sheave_vault_open` (legacy condition); always opens from below |
| `shanghai_trapdoor_3e` | 3d -> 3e | plank floor hatch slides 1.25 m west | none (as legacy) |

Transit links to other landmarks stay plain hotspots: `hotspot_3a_transit_to_1a_parlor` (cable-car stop at the foot of the hill), `hotspot_3b_transit_to_7a_alcatraz` (charter gangway), `hotspot_3e_transit_to_7a_alcatraz_launch` (the launch in the slip).

## Overrides (3 hotspots, 0 camera nodes)

| Hotspot | Why |
| --- | --- |
| `hotspot_3b_to_3c_penny_arcade` | Carried by the arcade door; moved onto the apron in front of it |
| `hotspot_3b_to_3d_chandlery_office` | Carried by the chandlery door; moved onto the apron by its stoop |
| `hotspot_3e_to_3a_cable_turnaround_hatch` | Carried by the substation hatch; on stair A under it |

Small legacy-staging adjustments without overrides: the kiosk stands 0.6 m east of its legacy spot (r 1.4 m) so the plaque, bell-charm and Otis hotspots are outside its wall; the bell trainer is 0.15 m east so the kiosk camera node is clear; the sheaves (glb pits and React wheels) sit at legacy x -2.2 / 2.0 instead of -2.6 / 2.2 so the busbar and tensioner camera nodes are outside the guards; the cable car stands at 45 degrees on the turntable (mid-turn) so the turntable camera node is no longer inside it.

## Budgets (level + props, `npm run verify:levels`)

| Zone | Mobile tris / draws (max 72k/70 or 65k/64) | Laptop tris | Ultra tris |
| --- | --- | --- | --- |
| 3a | 44,490 / 36 | 72,294 | 126,816 |
| 3b | 44,490 / 36 | 72,294 | 126,816 |
| 3c | 56,534 / 53 | 89,850 | 127,588 |
| 3d | 52,998 / 54 | 88,122 | 126,980 |
| 3e | 51,088 / 52 | 80,228 | 127,752 |

Chunks: `waterfront` (every zone; 44.5k / 32 Mobile), `arcade` (3c; 11.3k / 9), `chandlery` (3d; 8.3k / 10), `vault` (3e; 5.7k / 10). The exterior is one chunk on purpose: every zone sees outside (windows, doors, the slip) and one chunk pays the 22-material exterior palette once. Point lights capped by the engine pool (2 / 4 / 6); 4 shadow spots (sun plaza, sun pier, arcade west windows, chandlery east windows), Laptop and Ultra only, never a point light. In game (Mobile preset, plaza): 25 draw calls, 43.5k triangles.

## Story props (React)

- 3c: glass case, posts, velvet bust and turban, `oracle-head` with `oracle-eyes` (cinematic names kept), crystal ball, inside `prop-golden_gate_oracle`.
- 3d: wall safe with door, dial and lever; `prop-flying_cloud_painting` on its legacy hinge transform; backlit AIS chart (day/night).
- 3e: two spoked 12-foot sheaves counter-rotating; live busbar and LoRa node (day/night).
- 3a, 3b: nothing story-reactive (all static; in the glb).

## Verified

- In game (port 5191, Act II test case): seamless 3b -> 3a -> 3c -> 3d -> 3e zone changes, HUD zone label updates; day and night; the oracle, sheaves and chart props mounted; the hatch refuses without the flag, the arcade door opens and the door peek shows the hall; Classic node on the kiosk; Mobile preset with no voids; bay water in the slip and around the pier.
- Blender previews for every area (captures folder).
- Tests: validator, `phase4-wharf.test.ts` (all three stairs walked up and down with the real capsule stepper), `verify`, `verify:gpu`, `verify:levels`, `build`.
- Not verified in game: every Classic node one by one, the trapdoor and hatch animations seen from below, standee placement at each dialogue hotspot.

## Known weak spots (ranked)

1. **Engine edit**: `LevelAtmosphere.exterior.water` (optional) + its render in `LevelScene`. The spec says atmosphere supplies water but the type had no field. Presidio put its water in props instead; the integrator should pick one approach.
2. The trapdoor opening is 2.7 m long and the plaza hatch 2.8 m: the capsule needs 2.1 m clearance (1.8 + step probe) within its radius over every tread, so the openings are long for a "trapdoor".
3. Frosted (emissive) windows on every shed face the pier or street can see (interiors are not drawn from outside); the arcade's west and the chandlery's east windows are the only clear ones.
4. Kiosk windows and shopfronts are flat emissive panels; the cable car windows only get glass on Laptop.
5. Night plaza is dark between lamps (engine pool keeps the 4 nearest point lights).
6. The outer pier and street ends are lightly dressed compared with the interiors; sea lions are simple lathe shapes.
7. `tests/step3a-integration.test.ts` all-zones test timeout raised to 30 s (identical to Presidio's edit).

## Phase 4c outdoor pass

Date: 2026-11-15. Brief: `docs/qa/phase4c-per-level-brief.md`. Files touched: `tools/blender/levels/level_3_wharf.py`,
`tools/blender/levels/level_3_wharf_parts.py`, `src/levels/atmospheres/level_3_wharf.ts`, the generated glb and markers, this file.
No zone, origin, spawn, hotspot, camera node, door or existing support moved.

### What changed

| Area | Before | After |
| --- | --- | --- |
| Street shops (4 blocks, 11 bays) | Flat `emissive:a07a4a` glazing band, sign band, awning | One `O.shopfront` per bay (stall riser, interior-mapped `window:shop` display windows, mullions, transom, recessed door with a frosted transom, fascia, awning). The ground-floor front is a 0.25 m skin with a real hole at each door so the recessed leaf shows. Bay 0 of `shops_w2` (west of the street end, behind the park fence) is a plain lit `window:shop` pane |
| Upper-floor and side windows | Half `emissive`, half `castIron` | All `window:room` (each window its own fake room, about a third dark by the shader), frames; Laptop sills, meeting rails, hoods, belt course |
| Gripman kiosk | `emissive` back panels | `window:room` panes (one room per face) with Laptop sill, head and glazing bar |
| Arcade clerestories, chandlery side windows | `emissive:5a5850` box mid-wall | Outer 10 mm is `window:frost` (seen from the pier); inner 10 mm keeps the old frosted glow (seen from inside, unchanged). The arcade west and chandlery east sashes (clear glass) are untouched |
| Warehouse, neighbour shed windows | `emissive` / `castIron` | `window:frost` panes, a few dark; Laptop glazing bars and sills |
| Plaza | `rock` "granite" slabs | `("paving", "8a857c")` setts. Kerbs, seawall faces, gate piers, shop risers, fence plinth, rowhouse bases and the chandlery stoop use the same paving (one exterior stone draw call); the vault keeps `rock` |
| Trees | 10 `K.street_tree` (stacked lathes) | `O.tree(kind="broadleaf")`: 4 promenade trees, 6 park trees (4 nearest with leaf cards, 2 far with cards off / density 0.6) |
| Outdoor lamps | 30 lights, no pools; gate lamps, string bulbs, marquee bulbs, car headlights, the two stall pendants and the chandlery door sconce were always-on `emissive` | Every outdoor point light has a ground pool (30 pooled lights; interior lights have none). All outdoor lamp glass is `("lamp", "ffc98a")`. The chandlery door lamp is a new bracket lantern (`P.bracket_lantern`), the stall/booth pendants `P.lamp_pendant` |
| Hill rowhouses, cable-car saloon glow | `emissive:a07a4a` (full glow by day) | `("lamp", "ffc98a")`: dim by day, lit at night (at night a little hotter than before, more bloom on the hill windows) |
| Sea lions | `leather` | `castIron` (dark wet hide; saves the exterior chunk a draw call) |
| West street end | Lawn, 6 lathe trees, 2 benches, beach | + 2 park lamps on the path (pools), 7 shrubs, 18 cove rocks and 3 boulders at the water line (Laptop) |
| East street end | Warehouse wall | + 2 bracket lanterns over the cargo doors (pools), crates and barrels at the dock corner (Laptop, with collision) |
| Outer pier | Benches, gear, life rings, 3 lamps | + net-mending rack with a net, fish-cleaning table with a tap, barrels by the shelter, three mooring dolphins (Laptop, with collision) |
| Atmosphere | Night ambient 0.85 `#4a5470`, hemisphere 0.65, fog 0.03, no zone looks | Night ambient 1.05 `#5a6a8e`, hemisphere 0.9, environment 0.6, fog `#14202f` 0.02; key lights stay `OVERCAST_KEY` / `MOON_KEY`. Zone looks: `zone_3c_penny_arcade` and `zone_3d_chandlery_office` (key 0.3 by day, 0.7 by night, warm fill), `zone_3e_cable_sheave_vault` = `enclosedZone({ fill: 0.6 })`. `exterior.water` unchanged |

### Budgets after the pass (`npm run verify:levels`, level + props + standee reserve)

| Zone | Mobile tris (max) | Mobile draws (max) | Laptop tris (max) | Laptop draws, level only (`check_level`, max minus reserve) |
| --- | --- | --- | --- | --- |
| 3a | 46,138 (72,000) | 38 (70) | 81,334 (175,000) | 53 (122) |
| 3b | 46,134 (72,000) | 39 (70) | 81,336 (175,000) | 53 (122) |
| 3c | 64,742 (65,000) | 62 (64) | 115,218 (155,000) | 66 (110) |
| 3d | 54,606 (65,000) | 56 (64) | 97,162 (155,000) | 69 (110) |
| 3e | 52,694 (65,000) | 53 (64) | 89,268 (155,000) | 68 (110) |

Chunks: `waterfront` Mobile 46,084 tris / 33 draws (was 44,478 / 32), Laptop 81,334 / 53; `arcade`, `chandlery`, `vault` unchanged.
Point lights per zone are within 2 / 4 / 6 (verify). No new shadow casters.

**3c Mobile is the tight one.** At the start of this pass it was already about 63,100 tris / 61 draws: the 3c props grew after the
Phase 4 table above (commit `4c7e879`, Oracle detail, about 7,400 tris and 20 draws including standees). 3c sees the whole
exterior chunk, so every Mobile triangle added outdoors counts there. Headroom left: 258 tris, 2 draws. Anything else added to the
exterior on Mobile must pay for itself.

### Laptop-only, and what Mobile gave up to fit

Laptop-only because of the 3c Mobile cap: outer-pier dressing, park shrubs, cove rocks and boulders, dock crates and barrels, shop
sills / meeting rails / hoods / belt course, kiosk sill / head / glazing bar, warehouse glazing bars and sills (plus the Laptop parts
inside the shared builders: shopfront sign panel, transom bar, sills, door glass and knob; tree limbs and leaf cards).

Paid for on every tier to stay within 3c: exterior granite merged into the plaza paving material, rowhouse and cable-car glow moved to
lamp glass, sea lions `leather` -> `castIron`, trapdoor frame teak -> the hatch's own wood (`varnishedWood:4a3a2e`), the string-light
wire went from 4 to 3 sides and lost its sub-pixel 16 mm specks, `shops_w2` bay 0 is a plain lit pane instead of a full shopfront.

### Workarounds for the shared library (in `level_3_wharf_parts.py`)

- `O.shopfront` door knob: `_shopfront` places it with `rx(sg * math.pi / 2)`, which points the knob into the door leaf for both
  facings; its base disc fights the leaf (`check f`: `pbr:brass` vs the door material, 66 tri pairs on this level). `P.shopfront`
  calls `O.shopfront` with `O.rx` temporarily negated. Fix in the library: `rx(-sg * math.pi / 2)`.
- `O.lit_pane` always starts U at 0, and the window shader seeds each fake room from `floor(U)`, so every one-bay pane shows the same
  room (same lit/dark state, same picture, same goods). `P.lit_pane_cell` is lit_pane with a U offset; each window gets its own
  cell. Shopfronts still repeat: every bay's display windows start at cell 0, so shops with the same bay count show the same shelves.
  Suggest a `cell=` (or seed-from-name) argument on `lit_pane` and `shopfront`.
- `K.rowhouse` builds its lit windows as plain boxes, so it cannot take a `window:*` material; the hill houses use lamp glass.
- `K.pendant_lamp` and `K.wall_sconce` hard-code `emissive` glass; outdoor fittings need lamp glass (local `P.lamp_pendant`,
  `P.bracket_lantern`).

### Verified

- `tools/blender/build-level.sh level_3_wharf`: OK, rebuild byte-identical (glb and markers). `python3 tools/blender/validate_wharf.py`: OK.
  `npm run verify:levels`: wharf OK (all levels OK at the time of the run). `npx vitest run src/levels tests`: 32 files, 783 tests pass.
- Engine stills (dev server, `scripts/qa-level-captures.mjs`), day and night, Laptop and Mobile: the two shared shots plus 17 more
  (shop close-up and two glancing views, kiosk, street east, outer pier, park, apron, arcade and chandlery exteriors, hill street, sea
  lions; arcade hall, chandlery office, vault gallery; the arcade west end and vault slip views were last taken one build earlier,
before the exterior material merge, which does not touch the interior chunks). Interiors compared against stills of the
  HEAD build captured with the same cameras: none is brighter or flatter; the arcade and chandlery at night are a little darker and
  warmer, the vault darker (lamp-lit, readable).

### Not verified

- Walking the level in game; the new collision (dock barrels, net rack, fish table, shelter barrels) checked only by the validator.
- Ultra tier stills.
- The pooled lamps on Mobile: an intermediate Mobile still showed a faint green/pink tint at a pool rim on the plaza; the final
  stills do not show it, so it was not chased further.
- Mobile windows: `window:*` is a flat lit pane on Mobile, so every upper-floor window is lit there (no dark rooms, no curtains).
  That is the shared material's design, not a level choice.
