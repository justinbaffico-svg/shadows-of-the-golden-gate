# Phase 3 hand-off: `level_1_hawthorne_house`

Date: 2026-11-14. Contract: `docs/specs/phase2-level-pipeline.md` v1.1.
Branch: `phase3-hawthorne-house`, not committed.

## Files

| Path | What it is |
| --- | --- |
| `tools/blender/levels/level_1_hawthorne_house.py` | The level script. All positions are Blender Z-up. Legacy positions go through `L(zone, x, y, z)` |
| `public/assets/levels/level_1_hawthorne_house.glb` | 9.0 MB, uncompressed, 131 nodes, 45 materials (Phase 3b) |
| `src/levels/data/level_1_hawthorne_house.markers.json` | Markers: 5 zones, 105 supports, 282 solids, 7 doors, 15 hotspot overrides, 2 camera overrides, 44 lights, 5 chunks |
| `tools/blender/validate_hawthorne_house.py` | Checks goals B and C without Blender. Legacy tables are hard-coded from `src/scenes/loc1_victorian/zone_1*.tsx` |
| `tools/blender/sotgg_kit.py`, `check_level.py`, `README.md` | Kit v2: chunks, new builders, threshold-collision fix, per-zone budget check |

Rebuild and verify:

```bash
tools/blender/build-level.sh level_1_hawthorne_house          # glb, markers, check_level (budgets included)
python3 tools/blender/validate_hawthorne_house.py              # legacy staging and zone gating
tools/blender/build-level.sh level_1_hawthorne_house --previews   # stills in tools/blender/_previews/level_1_hawthorne_house/
```

Rebuilds are byte-stable (checked by building twice and comparing md5).

## Coordinates

All numbers below are level space, the same as the markers: three.js, metres, +Y up. The street is at **-Z** (north) and the back garden is at +Z. Blender authoring is `three(x, y, z) = blender(x, z, -y)`.

| Level | Floor y | Ceiling |
| --- | --- | --- |
| Cellar | -2.70 | -0.30 (2.4 m) |
| Main floor | 0.00 | 3.60 |
| Upper floor | 3.96 | 7.16 (3.2 m) |
| Porch | -0.18 | (n/a) |
| Garden and sidewalk | -1.44 | (n/a) |
| Road | -1.59 | (n/a) |
| Eave | 7.50 | (n/a) |

Every stair rises 0.18 m per step.

## Floor plan in words

**Outside.** The street runs along X from -17 to 15:
- road at z -21 to -13
- kerb at z -13
- sidewalk at z -13 to -9.78
- iron fence on a stone plinth at z -9.66, with the front gate at x 5.2 to 6.8
- front garden at z -9.78 to -4.62

A path leads to 7 porch steps (0.3 m run, x 5.2 to 6.8). They rise to the porch at x 4.6 to 8.4, z -6.4 to -4.62.

The facade line is z -4.62. The house body runs from x -4.77 to 8.21 and from z -4.62 to 11.56. A one-storey side wing runs from x -10.86 to -4.77; it holds the hidden stair and the cellar stair.

The street front has:
- a two-storey canted bay centred on x 0, projecting to z -5.62
- an octagonal turret drum and witch's-hat cone on top of the bay (exterior only)
- a hipped main roof
- a fish-scale front gable over the entry
- a bracketed cornice
- a sage body with cream trim

Neighbour Painted Ladies stand on both sides: west at x -18.4 to -11.0, east at x 9.2 to 16.6. A side alley at x 8.2 to 9.2 is closed by a side gate. The street ends are closed by hedges and barriers with COL_ boxes at x -16.6 and 14.6. A park wall, a hedge and trees across the road (z 21 to 23) close the far side.

**Main floor (y 0)**

| Room | Zone | x | z | Size |
| --- | --- | --- | --- | --- |
| Parlor | 1a | -4.65 to 4.65 | -4.5 to 4.5 | 9.3 x 9.0 m; the bay opening in the north wall is x -2.2 to 2.2 |
| Entry hall with grand stair | 1a | 4.89 to 8.09 | -4.5 to 4.5 | 3.2 x 9.0 m. The front door is at z -4.5, x 5.5 to 6.5. The stair runs along the east wall (x 6.95 to 8.09) from z -3.0 (y 0) to z 2.94 (y 3.96): 22 risers, 0.27 m run |
| Dining room | 1a | -4.65 to 3.0 | 4.74 to 11.44 | 7.65 x 6.7 m. A 3 m pocket opening from the parlor; a fireplace on the west wall |
| Kitchen | 1a | 3.24 to 8.09 | 4.74 to 11.44 | 4.85 x 6.7 m. Doors to the hall and the dining room |
| Cellar-stair passage | 1d | -5.95 to -4.89 | 2.0 to 3.6 | Behind the parlor's cellar door |
| Hidden chamber | 1e | -9.6 to -4.89 | -4.1 to -0.1 | 4.7 x 4.0 m. Behind the parlor's pocket door. Holds the study niche desk, the dumbwaiter shaft and the blueprint closet |

**Upper floor (y 3.96)**

| Room | Zone | x | z | Size |
| --- | --- | --- | --- | --- |
| Turret library | 1b | -4.0 to 4.65 | -4.5 to 4.0 | 8.65 x 8.5 m, plus the bay at z -4.62 to -5.62 with a window seat |
| Upper hall | 1a | 4.89 to 8.09 | -4.5 to 4.0 | A gallery around the stairwell. The well is x 6.95 to 8.09, z -0.4 to 2.94, with balustrades on two sides |
| Guest bedroom | 1c | 0.09 to 8.09 | 4.24 to 11.44 | 8.0 x 7.2 m. The side-alley window is on the east wall at z 5.07 to 6.22 |

**Below grade**

| Room | Zone | Where |
| --- | --- | --- |
| Cellar workshop | 1d | x -9.6 to -0.84, z -4.5 to 3.6, y -2.7 |
| Cellar stair | 1d | Flight at x -5.95 to -4.89, descending from z 3.84 to 7.59. Bottom landing at z 7.59 to 8.69, then a corridor (x -7.15 to -6.19) back north into the cellar's south wall |
| Hidden servant stair (shaft) | 1e | x -10.74 to -9.84. A straight 15-riser flight descends from the chamber's west door (z -2.7 to -1.6, y 0) south to a landing at z 2.15 to 3.25 (y -2.7). A door there opens into the cellar's west wall |

Total walkable interior floor is about 460 m², more than the 350 m² target because each legacy room had to be at least as large as its walkBounds.

## Zone origins (decision P4)

| Zone | origin.position | yawQuarterTurns | Spawn |
| --- | --- | --- | --- |
| zone_1a_parlor | [0, 0, 0] | 0 | [0, 0, 3.2], yaw 0 |
| zone_1b_turret_library | [0, 3.96, -0.7] | 0 | [0, 3.96, 2.1], yaw 0 |
| zone_1c_guest_bedroom | [4.09, 3.96, 7.84] | 0 | [4.09, 3.96, 10.54], yaw 0 |
| zone_1d_cellar_workshop | [-5.34, -2.7, -0.5] | 0 | [-5.34, -2.7, 2.7], yaw 0 |
| zone_1e_hidden_staircase | [-7.19, 0, -2.1] | 1 (local +Z faces level +X, towards the parlor) | [-5.39, 0, -2.1], yaw pi/2 |

The transform is `p_level = R_y(q * 90 deg) * p_local + origin`, with `x' = x cos + z sin` and `z' = -x sin + z cos`. Camera quaternions must be pre-multiplied by the same yaw.

Zone volumes cover every support:

| Zone | Volumes |
| --- | --- |
| 1a | 6: main floor, upper hall and stair head, and four boxes for the street, garden and porch. The library bay is cut out of them |
| 1b | 2: library and bay |
| 1c | 1 |
| 1d | 3: cellar, stair room, passage |
| 1e | 2: chamber, shaft |

There is no neutral circulation.

## Doors

| doorId | transitionHotspotId | From | To | Motion | Where (level space) |
| --- | --- | --- | --- | --- | --- |
| pocket_door_1e | hotspot_1a_to_1e_hidden_staircase | 1a | 1e | slide, offset [0, 0, -0.97] into the wall | Parlor west wall, x -4.71, z -2.3 to -1.3. The wainscot pocket door |
| cellar_door_1d | hotspot_1a_to_1d_cellar_workshop | 1a | 1d | hinge, -pi/2, swings into the parlor | Parlor west wall, z 2.1 to 3.0 |
| library_door_1b | hotspot_1a_to_1b_turret_library | 1a | 1b | hinge, +pi/2, swings into the library | Library east wall x 4.77, z 1.0 to 1.9, y 3.96 |
| bedroom_door_1c | hotspot_1a_to_1c_guest_bedroom | 1a | 1c | hinge, +pi/2, swings into the bedroom | Bedroom north wall z 4.12, x 5.3 to 6.2, y 3.96 |
| connecting_door_1b_1c | hotspot_1b_to_1c_guest_bedroom | 1b | 1c | hinge, -pi/2, swings into the library | Library/bedroom wall z 4.12, x 3.55 to 4.45 |
| hidden_cellar_door_1e | hotspot_1d_to_1e_hidden_staircase | 1d | 1e | hinge, -pi/2, swings into the cellar | Cellar west wall x -9.72, z 2.25 to 3.15, y -2.7. Plank door at the foot of the servant stair |
| front_door | (none) | 1a | 1a | hinge, +pi/2 | Hall north wall z -4.56, x 5.5 to 6.5. Decorative, glazed, starts closed |

Doors carry one transitionHotspotId each. The reverse transitions are driven by the same door through its zone pair:

| Reverse transition | Door |
| --- | --- |
| hotspot_1b_to_1a_parlor | library_door_1b |
| hotspot_1c_to_1a_parlor | bedroom_door_1c |
| hotspot_1c_to_1b_turret_library | connecting_door_1b_1c |
| hotspot_1d_to_1a_parlor | cellar_door_1d |
| hotspot_1e_to_1a_parlor | pocket_door_1e |
| hotspot_1e_to_1d_cellar_workshop | hidden_cellar_door_1e |

The four transit links to other levels stay plain hotspots by the front gate.

The opening between the hidden chamber and the shaft has no door, because both sides are 1e. The cellar's tradesman door is a static, locked leaf (`static_door`, no threshold support).

## Overrides

**Hotspots (15).**

| Hotspots | Moved to | Why |
| --- | --- | --- |
| hotspot_1a_transit_to_2a_military_archive, _3a_cable_turnaround, _5a1_lands_end_terrace, _6a_lagoon_pavilion | Sidewalk side of the gate: x 5.4, 5.8, 6.2, 6.6; y -0.19; z -10.15 | Their legacy spot is inside the parlor's south wall. In the fiction you leave through the gate |
| hotspot_1a_alamo_front_stoop_transit (bark) | Garden side of the gate | Same reason |
| hotspot_1a_to_1b_turret_library, hotspot_1b_to_1a_parlor | Each side of library_door_1b | The door that carries them is upstairs |
| hotspot_1a_to_1c_guest_bedroom, hotspot_1c_to_1a_parlor | Each side of bedroom_door_1c | Same |
| hotspot_1b_to_1c_guest_bedroom, hotspot_1c_to_1b_turret_library | Each side of connecting_door_1b_1c | Same |
| hotspot_1d_to_1a_parlor | Passage side of the cellar door | Same |
| hotspot_1d_to_1e_hidden_staircase, hotspot_1e_to_1d_cellar_workshop | Each side of hidden_cellar_door_1e | Same |
| hotspot_1e_spiral_servant_treads (bark) | Tread 8 of the shaft stair | The decorative spiral is gone |

**Camera nodes (2).**

| Camera node | Moved to | Why |
| --- | --- | --- |
| zone_1e_hidden_staircase/staircase_mid_landing | Tread 8 of the servant stair, looking up | The legacy node floated 0.6 m up a spiral |
| zone_1e_hidden_staircase/staircase_dumbwaiter_access | South of the dumbwaiter shaft | The legacy node stood inside the shaft obstacle |

Everything else uses the origin transform. The validator checks that:
- 88 hotspots and 31 camera nodes are in their zone and within reach
- every camera foot is on a support at eye height, outside solids, with at least 0.25 m capsule clearance
- each door's two sides are its from and to zones
- with story doors closed, no spawn can reach another zone

## Legacy meshes now in the glb versus reactive props that stay in React

Files are in `src/scenes/loc1_victorian/`. Remove the "glb" items from each zone's new `Props` component. Keep the "React" items mounted under the zone origin.

**zone_1a_parlor (`zone_1a_parlor.tsx`)**

Now in the glb:
- `VictorianRoomShell` :539
- `InstancedRedwoodSpindles` and the fretwork beam :551-555 (glb `parlor_bay_fretwork`)
- `InstancedEastlakeDadoTiles` :556 (kit wainscot)
- `InstancedTiffanyPrisms` :557 (glb gasolier and wall sconces)
- the `parlor-stained-glass-bay` frame box :561-564 (glb canted bay with sashes)
- the display-case cabinet box :570-573 (glb `parlor_display_case_base`, top at 1.10 m)
- `parlor-restoration-workbench` :596
- `prop-pocket_door` :604 (now `DOOR_pocket_door_1e`)
- `parlor-center-table` :612 (glb rug and tea table)

Stays in React:
- `ParlorBayGlass` fits the three upper windows in the canted bay. The lower windows look out onto the street. Only the legacy room uses the original flat plate.
- `ShatteredDisplayGlass` :574 (`ParlorStoryProps.tsx:29`)
- the velvet mount and brass plate :576-583
- the cufflink :584-589
- `OpenedChimneyBreast` :592 (`ParlorStoryProps.tsx:7`). The glb leaves the west wall bare at z -4.53 to -2.47 for it
- `GrandfatherClock` :593 (`ParlorStoryProps.tsx:47`), animated. It stands on the glb `parlor_clock_plinth`, which is 0.2 m tall

**zone_1b_turret_library (`zone_1b_turret_library.tsx`)**

Now in the glb:
- RoomShell :342
- `InstancedLeatherVolumes` :354 (glb bookcases)
- `InstancedOctagonalMullions` :355 and the `library-octagonal-turret-bay` cylinder :358 (glb bay with sashes and window seat). Its day/night emissive tint is dropped
- `library-rolltop-desk` :373
- `library-observatory-table` :381, including the lamp (glb banker's lamp)
- `library-portrait-gallery` :398 (three glb frames)

Stays in React: nothing story-reactive is drawn in legacy 1b.

**zone_1c_guest_bedroom (`zone_1c_guest_bedroom.tsx`)**

Now in the glb:
- RoomShell :415
- `InstancedTurnedBedposts` :427 and `InstancedWainscotPanels` :428
- `bedroom-four-poster-bed` :431
- the nightstand box :444-447
- `bedroom-detective-trunk` :461
- the workbench box :470-473 (glb `bedroom_forensics_bench`, top at 0.9 m)
- `bedroom-side-alley-window` :487 (real glb window)

Stays in React:
- the brass alarm clock mesh :448-456 (day/night puzzle prop, on the glb nightstand at 0.84 m)
- the LiDAR screen :476-484 (emissive story device)

**zone_1d_cellar_workshop (`zone_1d_cellar_workshop.tsx`)**

Now in the glb:
- RoomShell :359
- `InstancedSeismicBrickPiers` :373 (glb piers)
- `InstancedPorcelainInsulators` :374 (glb joists and insulators; the insulators are Laptop tier)
- the stained-glass workbench box :378-381 (glb `cellar_sorting_bench`, top at 0.92 m)
- `cellar-dumbwaiter-hoist` :412

Stays in React:
- the backlit light-table top :382-390 (puzzle 15)
- `cellar-fuse-box-panel` :394-410 (puzzle 01). It mounts on the glb `fuse_backboard` behind it

**zone_1e_hidden_staircase (`zone_1e_hidden_staircase.tsx`)**

Now in the glb:
- RoomShell :338
- `InstancedSpiralTreads` :351. Removed; the real stair is in the shaft
- `InstancedExposedLathStrips` :352 (glb lath patches, Laptop tier)
- the central newel mesh :355-358
- `staircase-secret-study-niche` :361
- `staircase-dumbwaiter-shaft` :369
- `staircase-blueprint-closet` :377

Stays in React: none drawn.

**All zones.** `VictorianAtmosphere` and `VictorianPointLightPool` should not mount for hosted zones. Use the level's LIGHT_ markers and the per-level fill/fog config.

## Chunks

| chunkId | visibleFromZones | Mobile tris / meshes | Laptop | Ultra | Contents |
| --- | --- | --- | --- | --- | --- |
| house | 1a, 1b, 1c, 1d, 1e | 29,500 / 17 | 64,644 / 32 | 78,000 / 34 | Entry hall, grand stair, upper hall, parlor, dining room, kitchen, cellar-stair passage, hidden chamber; parlor bay |
| street | 1a, 1b, 1c | 11,556 / 14 | 36,496 / 22 | 57,768 / 26 | Own facade, roofs, turret, porch, garden, fences, lamps, neighbours, street |
| library | 1a, 1b, 1c | 7,512 / 10 | 22,696 / 23 | 26,164 / 25 | Library and its bay |
| bedroom | 1a, 1b, 1c | 5,996 / 10 | 9,644 / 18 | 12,908 / 20 | Guest bedroom |
| cellar | 1d, 1e | 6,390 / 14 | 10,022 / 24 | 12,014 / 26 | Cellar, cellar-stair flight and corridor, hidden-stair shaft |

`check_level.py` prints the live values on every build.

Visible level geometry per zone:

| Zone | Mobile tris / meshes | Laptop | Ultra |
| --- | --- | --- | --- |
| 1a, 1b, 1c | 54,564 / 51 | 133,480 | 174,840 |
| 1d, 1e | 35,890 / 31 | 74,666 | 90,014 |

Budgets are Mobile 55k / 55, Laptop 140k, Ultra 320k. The whole level is 61.0k / 143.5k / 186.9k triangles (mobile / laptop / ultra).

Why there are only 5 chunks: each (chunk, material) pair is one Mobile draw call, and 1a sees nearly everything (street, entry, upper hall and both upstairs doors). Ten separate chunks put 1a at 108 meshes, so areas with nested visibility were merged.

## Lights

There are 44 LIGHT_ markers, all warm (2200 to 2700 K: #ff9a48 to #ffbf80) except five cool window spots. Each room has at least two Mobile-tier sources. The halls and stairwell have one every 4 to 5 m.

Spots with castShadow:

| Zone | Shadow spots |
| --- | --- |
| 1a | parlor_bay_window, hall_front_fanlight |
| 1b | library_turret_window |
| 1c | bedroom_alley_window |
| 1d | cellar_window |
| 1e | none (no windows) |

These spot lights cast shadows only on Laptop and Ultra. dining_window and kitchen_window are spots without shadows. No point light casts shadows.

## New kit builders (reusable)

- `chunk()` context manager, plus the chunked `export_level`
- Doors: `static_door`, and `door(panels=, glazed=)`
- Seating and tables: `chair`, `settee` (narrow = armchair), `side_table`
- Case furniture: `cabinet` (sideboard, dresser, chest, wardrobe, closet; `upper=` hutch), `rolltop_desk`, `four_poster_bed`
- Work and service: `workbench`, `kitchen_range`, `counter` (with sink), `shelving`, `crate`, `dumbwaiter`
- Small furnishings: `window_seat`, `coat_stand`, `potted_plant`, `picture_frame`, `radiator`
- Light fixtures: `gasolier`, `wall_sconce`, `street_lamp`
- Millwork: `spindle_frieze`, `porch_post`
- Exterior: `clad_wall`, `cornice`, `hip_roof`, `gable_roof`, `canted_bay`, `turret_top`, `iron_fence`, `hedge`, `rowhouse_facade`
- `Geo.slab`, and an `opening(nav=False)` flag
- New material kinds `rock`, `foliage`, `copper`

Kit-wide changes:
- No COL_ solid reaches a raised door threshold. This is the source fix for the doorway snag; `check_level.py` now fails on it.
- Lighter Mobile geometry:
  - turned balusters, table legs and books are Laptop, with slim Mobile stand-ins
  - wainscot panels, stiles and rails are Laptop, over a flat Mobile dado board
  - window glass is Laptop
  - door leaves have one material
- One shared lamp-glass emissive (`emissive:ffc98a`).

## Known weaknesses

- **Thin Mobile margin.** 1a, 1b and 1c see 54.6k of 55k Mobile triangles. Any glb addition visible from 1a needs a trim elsewhere.
- **Coarse culling.** The house chunk is visible from every zone. The cellar-stair flight and the hidden shaft are in the cellar chunk, which 1a does not render. Looking through the open cellar door or pocket door from the parlor therefore shows a void past the passage or chamber until the zone switches, about 150 ms after crossing.
- **Mobile tier.** Windows have no glass. Small decor is Laptop-only: side tables, table lamps (except the library banker's lamp), plants, picture frames other than the library portraits, the hall coat stand, the globe, the dining mantel clock and the upper-hall chair. Their COL_ solids remain on Mobile as invisible obstacles.
- **Placeholder materials.** Cellar brick, plaster and wallpaper read flat until the engine swaps in textured materials. The east neighbour's window panels are flat emissive slabs.
- **Exterior.** The turret drum overhangs the bay front by about 0.4 m with no corbels. The bay's exterior is cream (trim colour) to save a Mobile draw call. The back of the house is plain.
- **Interior.** The main hall has no crown moulding, because its ceiling is pieced around the stairwell. The grand stair's closed spandrel reads as a tall dark panelled wall from the hall. The library's middle floor is a little sparse. The parlor's west wall north of the pocket door is deliberately bare for `OpenedChimneyBreast`.
- **Camera clearances.** Several legacy camera feet are only 0.25 to 0.32 m from furniture: center rug, reading table, tradesman door, study niche and blueprint closet.
- **Moved click points.** In classic mode, the parlor's old clickable spots for 1b and 1c (its north-east and south-east corners) are gone. Those transitions are now at the upstairs doors.
- **File size.** The glb is 10.2 MB uncompressed. Meshopt compression would help, if the offline decoder works (spec rule 8).

## Engine integration (Phase 3, engine side)

Registered in `src/levels/registry.ts` (`LEVELS`, `LEVEL_ATMOSPHERES`, `LEVEL_VISIBILITY`). Changes made while wiring it:

- **Level script.** `well_rail_n` / `well_rail_w` now emit their own `COL_` boxes starting 8 cm above the upper floor (`collide=False` on the balustrade). Between tread 12 and the rail line there was 1.80 m, exactly the capsule height, so the climb stopped mid-flight. Rebuilt; `check_level.py` and `validate_hawthorne_house.py` pass.
- **Collision engine.** A walking surface a full storey above the feet is no longer treated as a riser (it blocked the whole parlor under the library floor), the walk lattice keeps stacked storeys, and placement accepts the exact projection onto a short-run stair tread. Legacy zones are unchanged (all 189 camera-node audits pass).
- **Visibility.** The library and bedroom chunks and the upstairs props draw only from the upper floor (eye bands). An open door within 8 m adds the chunks seen from the far side if the zone budget allows (Laptop always; Mobile refuses the cellar peek, the parlor is at 54 of 64 draw calls). Laptop-only decor solids are dropped on Mobile.
- **Doors.** Reverse transitions share their door by zone pair. A door also obeys its transition hotspot's story condition (cellar door: `cellar_access_granted_by_julian`; pocket and hidden cellar doors: `passage_1e_victorian_staircase_open`). The decorative front door swings open when the player walks up to it.
- Captures: `docs/qa/phase3-captures/`.


## Phase 3b: flicker fix, prop library, dressing (2026-11-14, branch `phase3b-house-feedback`)

### Flicker (z-fighting): cause and fix

Measured in the exported glb (new `check_level.py` check f). The original glb had about 100 visible same-facing overlapping
pairs closer than 8 mm, most of them at 0 mm. The root cause was in the kit: `Geo.add` ran `bmesh.ops.recalc_face_normals`
on stale cached normals after transforming a piece, so every piece built in a mirrored or half-turned frame came out
inside-out. That is every room's north and west wall, and every furniture piece facing south or west. An inside-out box shows
its far faces, so:

| Symptom (player) | What was in the glb |
| --- | --- |
| Wood planks flickering on the upstairs walls | Inside-out north/west walls showed their outer faces, which lay exactly on the exterior siding (`paintedTimber`, a plank texture) or on the neighbouring room's wall (hall/library at x 4.77, library/bedroom at z 4.12, front facade at z -4.62) |
| The same planks over the cellar brick | Cellar north wall inside-out: its outer face at z -4.62 lay on the siding and the garden ground (0 mm) |
| Under the kitchen cabinets, cabinet bottoms into the floor | Inside-out plinths and carcasses: their bottom faces faced up in the floor plane |
| "No side to the oven / cabinet", "no door on the locked cabinet" | The same inside-out boxes (sides culled); the cellar dumbwaiter hatch faced south |

Kit fixes (they apply to every later level): normals refreshed before recalculation; wainscot board 12 mm off the wall with
panels 10 mm proud of it (it was 5 mm under panels at 7 mm); rugs 12 mm thick with the border ring beside the field (the border
was a slab 2 mm under it); window walls stop under the sill lining; clad-wall reveal linings no longer double the room's jamb
linings, the siding slab is built by columns (a window over the front door had put siding across the doorway), the water table
is cut around low openings and sunk below grade, corner boards stop 12 mm short of wall ends and under the cornice; cornices
stand 12 mm off the wall and wrap corners; canted-bay lining 12 mm proud and only above the window cap; raised thresholds 10 mm
proud; turret base ring dropped 12 mm. Level fixes: well fascias 20 mm proud of the slab edges, sidewalk stops at the kerb, lath
patches 12 mm off the plaster, porch step rails outboard of the strings, side gate clear of the porch deck.

**Check f** (`check_level.py`, fails the build): same-facing faces of different nodes and materials in parallel planes closer
than 8 mm with a visible overlap of 0.0025 m2 or more. An overlap is ignored only when a point 15 mm in front of it lies inside
solid geometry (a signed ray-crossing test against the whole glb); same-material pairs are ignored. Final glb: 0 visible pairs
(54 pairs under 8 mm, all buried: 15.1 m2 of faces inside walls, slabs or under furniture). Cross-check with the rendering
agent's scanner (`coplanar.mjs`, same-facing within 0.5 mm, no burial test): 30 different-material pairs, every one of them in
the buried set above (backs of pieces against walls, bottoms on floors, faces inside the attic void).

### Prop library and house changes

New module `tools/blender/sotgg_props.py`, documented in `tools/blender/README.md` ("Prop library"). The house now uses:

| Room | Change |
| --- | --- |
| Parlor | Settee and two armchairs (velvet, rolled arms, camel crest), velvet window-seat cushion, three paintings (Laptop) |
| Dining room | Six side chairs (two carvers), closed sideboard with candlesticks, bowl and a leaning picture, china cabinet with glazed doors and china, three paintings, cast-iron fireplace insert |
| Kitchen | Base cabinets with an apron sink, recessed basin, drain, faucet and taps; cast-iron range with burners, oven door and handle, closed sides, warming shelf, flue; Welsh dresser with a plate rack of crockery; stocked pantry |
| Entry and upper hall | Upholstered hall chairs, paintings |
| Turret library | Five bookcases with `bookSpines` rows, loose books and ornaments; the three ancestor portraits as `paintingPortrait` on every tier at their old spots; leather chairs, armchair and window seat; roll-top desk with tambour and a brass keyhole escutcheon (locked, no key) |
| Guest bedroom | Four-poster remodelled: bevelled mattress, two tilted pillows, draped coverlet with turn-down, folded quilt, canopy; velvet chair; painting |
| Hidden chamber, cellar | Shelves stocked; the glb dumbwaiter removed (React rig), collision kept: `COL_cellar_dumbwaiter` (1.25 x 1.15 x 2.2 m) and new `COL_cellar_weight_locker` for the React spare-parts locker |
| Outside | Neighbours rebuilt with `rowhouse` (16 m deep, windowed flanks on the alleys), a terrace of five houses across the street with sidewalk, garden walls, hedges and street trees (replacing the park), board fences on both side yards, a back yard (grass, back fence, hedge, tree, shed, laundry line, barrel, flower bed) and the backs of a rear terrace |

Every window now looks at something: front (bay, upper hall) at the far terrace; east (kitchen, bedroom) at the fence and
the east neighbour's windowed flank; west dining window at the side yard and the west neighbour; south windows at the back
yard and rear terrace. Exterior dressing lives in the `street` chunk (zones 1a, 1b, 1c; never drawn from the cellar or the
hidden stair). A separate back-yard chunk would have added Mobile draw calls to 1a, which sees every chunk.

Materials consolidated for draw calls: the hall shares the parlor paper, the hidden rooms use plain plaster; `rug` is only
on rugs. Moved for a fix: well fascias (20 mm), porch step rails (to x 5.17 / 6.83), side gate (starts x 8.46), kitchen
counter 4 cm longer (2.64 m). No door, zone volume, spawn, nav support, hotspot override or camera marker moved. Cellar
hotspots `hotspot_1d_puzzle_16_dumbwaiter_car` (new), `hotspot_1d_item_iron_sash_weights` and `hotspot_1d_dumbwaiter_hoist`
(moved in `zone_1d_cellar_workshop.tsx`) use the zone-origin transform (no overrides); `validate_hawthorne_house.py` tables
updated to match.

### Budgets after 3b (level geometry; verify:levels adds props)

| Zone | Mobile tris / meshes | Laptop tris / meshes | Ultra tris / meshes (whole level) |
| --- | --- | --- | --- |
| 1a, 1b, 1c | 61,660 / 55 | 133,740 / 101 | 169,110 / 132 |
| 1d, 1e | 39,194 / 29 | 77,110 / 53 | 169,110 / 132 |

`check_level.py` now reads `src/data/zone-graphics-budgets.json` (1a-1d: Mobile 65k / 64, Laptop 155k / 120, Ultra 330k / 205;
1e: 48k / 48, 115k / 92, 240k / 155) minus a props reserve (Mobile 3k / 6, Laptop 8k / 10, Ultra 10k / 12). Mobile in 1a-1c
is the tight one (61.7k of 62k after the reserve); the reserve is smaller than the parlor props' Ultra figure, but
`npm run verify:levels` counts the parlor props at 12 Mobile triangles (59 draws total) and passes.

Review stills: `docs/qa/phase3-captures/3b-*.jpg` (Blender previews: flat placeholder colours, a fill light reflected in the
glass; the spine and canvas textures are the engine's).
