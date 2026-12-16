# tools/blender: level pipeline (Blender side)

Contract: `docs/specs/phase2-level-pipeline.md`. Use Blender 5.2 LTS and install the repository's Node dependencies with `npm ci` before building models or checking their geometry.

## Build a level

```bash
tools/blender/build-level.sh level_0_fixture              # glb + markers + checks
tools/blender/build-level.sh level_0_fixture --previews   # also renders stills to tools/blender/_previews/
BLENDER=/path/to/Blender tools/blender/build-level.sh <levelId>
python3 tools/blender/check_level.py <levelId>            # re-run the checks only (no Blender)
python3 tools/blender/validate_hawthorne_house.py         # level 1: legacy staging (P4) and zone gating checks
tools/blender/build-level.sh level_1_hawthorne_house --previews --only=parlor_west,street   # a subset of stills
```

Outputs (commit both): `public/assets/levels/<levelId>.glb` and `src/levels/data/<levelId>.markers.json`.
Level and hero puzzle exports run `scripts/pack-glb.ts` after Blender. It uses lossless meshopt compression for compatible buffer views and checks that they decode to the original bytes. Scene metadata and marker sidecars are preserved. The Python level checker decodes packed views before measuring geometry.
Rebuilds are byte-stable; if a diff appears without a script change, something is non-deterministic.
The build exits non-zero on any Python exception, on a missing or stale output, or on a failed check.

New level: copy `levels/level_0_fixture.py`, keep the `sys.path` import header, call `K.reset_scene()` first and `K.export_level(LEVEL_ID)` last.
Build everything inside `with K.chunk(chunk_id, visible_from_zones):` blocks (spec v1.1, section 5 rule 6a); once any chunk is used,
every render object must belong to one. `levels/level_1_hawthorne_house.py` is the full-size example (five zones, 5 chunks).

## Chunks and budgets

- `export_level` joins static meshes by (chunk, tier, material) into `STATIC_<chunk>_<tier>_<material>` nodes. Door and highlight
  nodes stay separate but are listed in their chunk. `chunks[].stats` are per chunk; `stats` is the whole-level total.
- Every (chunk, material, tier) is one draw call. A zone that sees most of the level (the street-plus-hall zone) pays for every
  chunk it sees, so merge areas whose visibility sets nest, and keep one accent tint per chunk.
- `check_level.py` sums the chunks visible from each zone (Ultra: the whole level, the engine draws every chunk there) and
  fails above that zone's budget in `src/data/zone-graphics-budgets.json` minus `PROPS_RESERVE` (Mobile 3k triangles / 6
  draws, Laptop 8k / 10, Ultra 10k / 12), the headroom kept for the zone's React props and standees.
- Mobile geometry is shown on every tier, so Laptop detail must sit on top of it, never replace it: turned balusters, table
  legs and book rows are Laptop, with a slimmer Mobile stand-in hidden inside (square stick, square leg, a band of spines).

## Conventions

- Author in Blender Z-up metres. The kit converts to three.js on export: `three(x, y, z) = blender(x, z, -y)`.
- Facing: `n` = +Y, `s` = -Y, `e` = +X, `w` = -X. Wall builders take `at` on the wall face at floor height.
- Yaw 0 in markers faces three.js -Z, which is Blender +Y.
- `room()` builds walls outward from the interior rectangle, so two rooms sharing a partition sit `2 * wall_t` apart and each cuts its own matching opening.
- Opening `offset` is measured from the room's low-coordinate interior corner (`x0` for n/s walls, `y0` for e/w walls). `sill` is relative to the room floor.
- Materials: `pbr:<kind>` or `pbr:<kind>:<rrggbb>`, plus `glass` and `emissive:<rrggbb>`. Kinds (`PBR_KINDS`): varnishedWood,
  woodFloor, wallpaper, plaster, redBrick, brass, wroughtIron, pierPlanks, concrete, paintedTimber, rug, rock, foliage, copper,
  bookSpines, paintingLandscape, paintingPortrait, paintingSeascape, leather, velvet, linen, porcelain, castIron, tile, sootBrick,
  grass, sand, asphalt, stucco, rustedSteel, bark, paving, foliageCard, siding, carPaint (vehicle paint, docs/13). `rug` is for rugs only: upholstery is `velvet`/`leather`, bedding `linen`,
  books `bookSpines`, canvases `painting*`. Every new (chunk, material) pair is one Mobile draw call, so reuse kinds and tints.
- UVs: cube projection in three.js axes, 1 UV unit = 1 m. Exceptions (`EXPLICIT_UV_KINDS`) carry builder-written UVs, set with
  `Geo.add(..., uv=f)` / `Geo.box(..., uv=f)` where `f(local_co, local_normal) -> (u, v)`; `build()` keeps them. `bookSpines`:
  U = metres along the shelf (repeats), V 0..1 = bottom to top of one row. `painting*`: 0..1 across the canvas. Write V as
  `1 - t` in Blender (the glTF exporter flips V); U runs to the viewer's right, i.e. along local -X of a `frame()`.
- Node names avoid spaces and `[ ] . : /` (three.js strips them).
- Door `openYawRad` is a delta added to the node's closed yaw; `DOOR_` node origin is the hinge pin.

## Naming table

| Blender object | Created by | Becomes |
| --- | --- | --- |
| `NAV_<id>` | `room`, `stairs`, `landing`, `nav_box` | `nav.supports` (top face = walking surface) |
| `COL_<id>` | `room`, `stairs`, `landing`, `balustrade`, furniture, `col_box` | `nav.solids` |
| `COL_door_<doorId>` | `door` | closed-door solid (`doors[].solidId = door_<doorId>`) |
| `ZONE_<zoneId>_<n>` | `marker_zone` | `zones[].volumes` |
| `ORIGIN_<zoneId>` | `marker_origin` | `zones[].origin` |
| `SPAWN_<zoneId>` | `marker_spawn` | `zones[].spawn` |
| `HOT_<hotspotId>` | `marker_hotspot` | `hotspots[]` |
| `CAM_<zoneId>__<nodeId>` | `marker_camera` | `cameraNodes[]` |
| `DOOR_<doorId>` | `door` | `doors[]`, kept as its own glb node |
| `LIGHT_<id>` | `marker_light` | `lights[]` (never in the glb) |
| any `highlight=True` object | builders | kept as its own glb node for `highlightNodes` |
| `STATIC_<chunk>_<tier>_<material>` | `export_level` | merged static geometry in the glb (one per chunk, tier, material) |

Step links are computed on export (rise 0 to 0.30 m, overlap or shared edge >= 0.3 m).

## Kit functions (`sotgg_kit.py`)

| Function | Purpose |
| --- | --- |
| `reset_scene()` | Empty scene, metric units, RENDER/MARKERS collections |
| `mat(kind, tint=None)` | Placeholder material: `pbr:<kind>[:<hex>]`, `glass`, `emissive:<hex>`, `lamp:<hex>`, `window:<style>:<hex>` |
| `marker_light(..., pool=None, night_only=None)` | Light marker; `pool` paints the lamp's light on the ground (see Outdoor library) |
| `opening(wall, offset, width, height, sill=0, kind="door"\|"window"\|"arch", sash=True, lites=(2, 2), nav=True)` | Cut-out descriptor (`nav=False`: no threshold support) |
| `room(name, x0, y0, x1, y1, z0, height, floor_mat, wall_mat, ceil_mat, openings=(), wall_t=0.12, walls=("s","e","n","w"), skirting=True, crown=True, wainscot=None, trim_mat="varnishedWood")` | Walls, cut openings with jambs/casings/plinths/corner blocks, slabs, mitred skirting and crown, optional wainscot; emits NAV_/COL_ |
| `door(door_id, op, kind="hinged"\|"slide", from_zone, to_zone, transition_hotspot=None, hinge="low"\|"high", starts_open=False, panels=4, glazed=False, hardware_mat="brass")` | Panelled leaf, `DOOR_` node, closed solid. `hardware_mat=leaf_mat` keeps a door to one draw call |
| `static_door(name, op, hinge, open_deg=0)` | Non-interactive leaf (locked closet, tradesman's door) merged into the static mesh; pair with `opening(..., nav=False)` |
| `window_sash(name, op)` | Double-hung sashes, muntins, glass, stops (auto-called by `room` for windows) |
| `stairs(name, start, direction, rise, run, width, steps, mat, riser_mat, open_side="right", balusters_per_tread=2)` | Nosed treads, risers, strings, panelled spandrel, turned balusters, handrail, newels; one NAV_ per tread; returns key points |
| `landing(name, x0, y0, x1, y1, z, base_z=0, enclose=("s","w"))` | Platform with nosing, fascia, panelled enclosure; NAV_ + under-solid |
| `balustrade(name, p0, p1, z, height=0.92, newel_start=True, newel_end=True)` | Level railing with turned balusters; COL_ |
| `panel_wainscot(name, path, z0, closed=False)` | Panelled dado along a polyline (wall on the right) |
| `fireplace(name, at, facing, breast_top, ...)` | Chimney breast, brick firebox, cast-iron arched insert, pilastered surround, shelf, hearth, fender, grate |
| `bookshelf(name, at, facing, width, height, depth, shelves=5)` | Bookcase with cornice and deterministic varied book spines |
| `table(name, at, size, height=0.76, facing)` | Rounded top, aprons, four turned legs |
| `box_prop(name, at, size, material, facing)` | Cabinet/chest block with plinth, fielded front, moulded top |
| `bevel_box(name, lo, hi, material, bevel=0.01, highlight=False)` | Single bevelled block |
| `turned_leg(name, base, height, radius)` / `lathe_prop(name, profile, at, material)` | Lathe-turned parts |
| `mantel_clock`, `pendant_lamp`, `table_lamp`, `rug` | Small props (lamps return the bulb location for `marker_light`) |
| `marker_zone`, `marker_origin`, `marker_spawn`, `marker_hotspot`, `marker_camera`, `marker_light`, `nav_box`, `col_box` | Marker objects |
| `tier(obj, "laptop"\|"ultra")` | Tag tier-only detail |
| `world_uv(obj)` | Re-apply world cube UVs to a hand-made object |
| `export_level(level_id)` | Merge by (chunk, tier, material), write glb + markers (chunks + stats), print stats |
| `render_preview(path, camera_location, look_at, lens=20)` | EEVEE still (Workbench fallback) |
| `chunk(chunk_id, visible_from_zones)` | Context manager: visibility chunk for everything built inside |
| `chair`, `side_table`, `cabinet` (sideboard, dresser, wardrobe, closet; `upper=` hutch), `four_poster_bed`, `workbench`, `kitchen_range`, `counter` (`sink=`), `shelving`, `crate`, `window_seat`, `coat_stand`, `potted_plant`, `picture_frame`, `radiator`, `dumbwaiter` (older builders; prefer the prop library below; `settee` and `rolltop_desk` now come from it) | Furniture (origin conventions in each docstring; most take `facing` and emit COL_ solids) |
| `gasolier`, `wall_sconce`, `street_lamp` | Light fixtures; return bulb location(s) for `marker_light` |
| `spindle_frieze`, `porch_post` | Eastlake fretwork valance; turned porch column |
| `clad_wall(name, face, coord, a0, a1, z0, z1, openings)` | Exterior siding on a wall's outer face: casings, sills, hoods, corner boards, water table, lap courses (Laptop); opening kind `void` leaves a hole for a bay |
| `canted_bay`, `turret_top`, `cornice`, `hip_roof`, `gable_roof` (fish-scale shingles on Ultra) | Facade massing |
| `iron_fence`, `hedge`, `rowhouse_facade` | Street dressing; a neighbouring Painted Lady in one call |
| `Geo`, `Tiered` | Low-level accumulators for new builders: `box`, `prism`, `lathe`, `sweep`, `raised_panel`, `slab` (thick planar polygon), `build`; `add`/`box` take `uv=` for explicit UVs; `add(..., soft=True)` shades a piece smooth whatever its edge angles (foliage cores) |

## Outdoor library (`sotgg_outdoor.py`, Phase 4c): `import sotgg_outdoor as O`

One shared home for what every landmark needs outdoors. Use these instead of a level-local copy; a level's own
`cypress` / `eucalyptus` / `rock` / `boulder` / lit-panel code is the placeholder look this library replaces.

| Function | Purpose |
| --- | --- |
| `O.tree(name, at, kind, height, spread=None, lean_deg=None, seed=None, collide=True, cards=True, density=1.0)` | `kind` = `"cypress"` (wind-sculpted, `lean_deg` = compass direction the crown streams to), `"eucalyptus"`, `"broadleaf"` (street/park), `"pine"`. Mobile: bent trunk + solid crown cores. Laptop adds limbs and alpha-cutout leaf sprays. `cards=False` / `density<1` for distant backdrop trees. Collision is the trunk only. One call per tree (unique name) |
| `O.shrub(name, at, radius, height)` | Low shrub, core + sprays, no collision |
| `O.rock(g, center, size, material=O.ROCK, seed, subdiv=2, ledges=0.0)` | One rock into a Geo: smooth-shaded displaced icosphere, flat base; `ledges` 0.05 to 0.12 steps it into beds for stacked cliff blocks. `subdiv=1` for small or distant pieces |
| `O.boulder(name, at, size)` / `O.rock_scatter(g, area, count, ...)` | A standing boulder with collision; a field of small stones |
| `O.lit_pane(g, lo, hi, material, bays=None, M=None)` | A lit window pane with the UVs the `window:*` materials need. Never use a plain box for these |
| `O.shopfront(name, x0, x1, y, z, facing, height, glow, awning, bays, door_at, M=None)` | A whole shop ground floor: stall riser, display windows, mullions, transom, recessed door, fascia, awning |

Materials added in Phase 4c (engine side: `src/scenes/shared/surfaces-outdoor.ts`, `src/levels/materials.ts`):

| Material | Use |
| --- | --- |
| `("rock", tint)` | Rewritten: bedded stone with no blotches. Cliffs, boulders, sea rock, kerbs, plinths. Levels that fell back to tinted `stucco` for rock go back to `rock` |
| `("bark", tint)` | Every trunk and limb (`O.BARK`, `O.BARK_PALE`). Trunks no longer use `rock` or `varnishedWood` |
| `("paving", tint)` | Dressed stone setts, 0.6 x 0.4 m half-bond. Plazas, promenades, courtyards |
| `("foliageCard", tint)` | Leaf sprays (only through `O.tree` / `O.shrub` / `O.leaf_shell`) |
| `grass`, `asphalt`, `concrete` | Same names, rewritten textures (no hard-edged patches); nothing to change in a level |
| `("lamp", "rrggbb")` | Lamp glass that is dim by day and bright at night. Outdoor lamp heads use this, not `emissive` (`K.street_lamp` already does). `emissive` stays for always-on glow |
| `("window:shop" \| "window:room" \| "window:frost", "rrggbb")` | Lit window seen from outside. `shop` and `room` fake a room behind the glass on Laptop/Ultra (flat lit pane on Mobile); `frost` is an obscured pane. Only on faces seen from outdoors, and only through `O.lit_pane` |

Lamp ground pools: `K.marker_light(id, "point", bulb, ..., pool=...)`. Every outdoor lamp (street lamp, bracket lantern,
yard light, bollard) gets one: `pool=True` (ground = highest `NAV_` top under the lamp), `pool=4.0` (radius),
or `pool=(ground_z, None)` when the lamp stands over lawn, a kerb or water. The engine paints all pooled lamps of a
zone in one draw call, on every tier, so paving reads between lamp posts at night even though only the nearest
2 / 4 / 6 point lights are really lit. A pooled lamp is night-only. Interior lamps do not get pools.

## Prop library (`sotgg_props.py`, re-exported by the kit as `K.<name>`)

Period San Francisco Victorian, original designs, parameterised for the next levels. All take `name, at, facing` (front faces
`facing`, origin at floor level against the wall unless noted) and emit COL_ solids unless `collide=False`. Mobile versions are
lean (plain door slabs, 6-8 segment lathes, 1-2 bevel segments); Laptop adds panels, knobs, loose books, glass and detail.

| Builder | What it makes |
| --- | --- |
| `bookcase(name, at, facing, width=1.2, height=2.2, depth=0.34, shelves=5, wood, spines="bookSpines", fill=0.86, ornaments)` | Plinth, sides, back, shelves, cornice; every shelf holds 2-3 `bookSpines` runs of varied height/depth (12 tris each, all tiers); Laptop adds leaning books and an ornament. `at` = wall face, centre |
| `book_row(g, M, x0, x1, y_back, y_front, z, height, seed)` | One spine row box with the contract UVs, for builders |
| `side_chair(name, at, facing, wood, fabric=velvet, seat_h=0.46, width=0.46, depth=0.47, back_h=0.96, arms=False)` | Turned front legs, raked back posts, rails, domed seat, upholstered back pad, crest rail |
| `armchair(name, at, facing, width=0.84, depth=0.8, seat_h=0.44, back_h=1.0, wood, fabric)` / `settee(..., width=1.6)` | Turned feet, show-wood rail, deep seat cushion(s), tilted back cushion under a camel crest, rolled arms with scrolls; tufting on Ultra |
| `bed(name, at, facing, width=1.5, length=2.05, post_h=2.1, wood, linen, cover, quilt, canopy=True)` | Four-poster when `post_h` > 1.6. Foot faces `facing`. Panelled boards, rails, bevelled mattress, draped coverlet with turn-down, two tilted soft pillows, folded quilt, canopy and valance |
| `base_cabinets(name, at, facing, length=2.0, depth=0.6, height=0.9, body, top, sink_at=None, sink_size=(0.62, 0.44), basin, faucet_metal, drain)` | Closed carcass and ends, 75 mm recessed toe kick, proud doors/drawers, worktop; optional porcelain apron sink with a hollow basin, drain and deck faucet with two taps |
| `faucet(g, M, x, y, z, reach, metal, taps=True)` | Pillar, swan spout and nozzle, cross-handle taps |
| `kitchen_stove(name, at, facing, width=1.1, depth=0.66, flue_top=3.4, iron=castIron, trim=brass, burners=4)` | Cabriole feet, closed body, firebox door and ash drawer, oven door with brass handle and dial, raised burner lids, warming shelf, stove pipe |
| `dress_shelf(T, M, x0, x1, y, z, clear, kinds, seed, mobile_every=3, materials)` | Fills a shelf line with plates, upright plates, bowls, cups, jars, tins, bottles (glass, Laptop), pans, crates, sacks; every Nth item on Mobile |
| `open_shelves(name, at, facing, width, height, depth, shelves, wood, kinds, materials, bottom="sack")` | Pantry/utility shelving, every shelf dressed, sacks or crates beneath |
| `china_cabinet(name, at, facing, width=1.15, depth=0.46, height=2.15, wood, china, glass)` | Closed base cupboard, upper case with glazed doors (glass on Laptop), shelves of upright plates, bowls and cups, cornice |
| `sideboard(name, at, facing, width=1.8, depth=0.55, height=0.92, wood, doors=3, drawers=3, dressing=True, picture)` | Closed on all sides, shaped back gallery, brass candlesticks, porcelain bowl, small leaning picture (Laptop) |
| `painting(name, at, facing, width, height, subject="paintingLandscape", frame_mat=brass, moulding=0.07, tier_level)` | Mitred moulded frame and a canvas with 0..1 UVs; `at` = centre on the wall face |
| `rolltop_desk(name, at, facing, width=1.4, depth=0.8, wood, locked=True, escutcheon=brass, keyhole=castIron, lock_rail=False, shutter_node=None, gallery_node=None, blotter=…)` | Twin pedestals, knee hole, S-curved cheeks, slatted elliptical tambour, bottom rail with a recessed keyhole in a brass escutcheon and lifts; `locked=False` shows the pigeonholes. Optional named shutter and gallery meshes support runtime unlocking. `lock_rail` keeps the pierced escutcheon on the desk. Origin = back edge centre |
| `rowhouse(name, x0, x1, y, facing, z_ground, z_floor, eave, depth, body, trim, base, door, lit, dark, bay, lit_ratio, side_windows, stoop, cornice, back)` | Neighbouring row house (~400 Mobile tris): massing, water table, canted bay, door with lit transom, stoop, hooded windows lit or dark, corner boards, bracketed cornice; side-wall windows for alleys; `back=True` for rear views |
| `board_fence(name, p0, p1, z, height=1.8, boards, post_every=2.4)` / `picket_fence(name, p0, p1, z, height=1.0, ...)` | Yard fences (pickets on Laptop with posts and rails on Mobile) |
| `street_tree(name, at, height=6, crown=2.4, trunk, leaf)` | Trunk, one crown (Mobile) plus two offset masses and limbs (Laptop) |
| `garden_shed`, `laundry_line`, `rain_barrel`, `flower_bed` | Back-yard dressing |

Kit builders kept for older scripts now delegate: `bookshelf` -> `bookcase`, `four_poster_bed` -> `bed`, `picture_frame`
with a `painting*` canvas -> `painting` (other canvases make a mirror/board). `chair`, `window_seat` default to velvet.

## Blender 5.2 gotchas

- There is no auto smooth and no `Mesh.set_sharp_from_angle`. The kit marks faces smooth and sets bmesh `edge.smooth = False` above 40 degrees; that writes the `sharp_edge` attribute, which the glTF exporter honours.
- `Material.use_nodes` is deprecated (removal in 6.0); new materials already have a node tree, so do not set it.
- EEVEE's engine id is `BLENDER_EEVEE` (the `_NEXT` id is gone). It renders headless on Apple Silicon.
- `bpy.context.view_layer.objects` can contain stale `None` entries after bulk removal; iterate `bpy.data.objects` and check membership before `select_set`.
- `bmesh.from_mesh()` appends to a non-empty bmesh, which the export merge relies on.
- Pass `--python-exit-code 1` (before `--python`) or Blender exits 0 after a script exception.
- The glTF exporter is chatty at INFO level; grep for `[sotgg_kit]` lines.
- `bmesh.ops.bevel` needs `affect="EDGES"` and `clamp_overlap=True` for thin boards, otherwise small pieces self-intersect.

## Collision rules the engine relies on

- No COL_ solid may reach the walking surface of a doorway: the wall piece under a raised doorway stops `COL_UNDER_DOOR_GAP`
  (5 cm) below the threshold; threshold strips are visual only. `check_level.py` fails if any solid other than a closed
  door's own solid overlaps a `*_door_*` threshold support at or above its height.
- Every NAV_ support must lie inside a canonical zone volume (there is no neutral circulation): stairs, landings, porch and
  street included.
- Geometry that faces another surface must not be coplanar with it (z-fighting): start bays and roofs 1 cm inside walls.

## No z-fighting (check f in `check_level.py`)

The build fails when two faces of different glb nodes and different materials face the same way, lie in parallel planes
closer than `COPLANAR_GAP` (8 mm) and overlap by `COPLANAR_MIN_AREA` (0.0025 m2) or more where it can be seen. An overlap
is ignored only when a point 15 mm in front of it is inside solid geometry (a face buried where two pieces abut or under a
slab); same-material pairs are ignored (identical texture and shading). `COPLANAR_DEBUG="<nodeA [mat]>|<nodeB"` prints
every visible overlap of a pair with its location (three.js coordinates). Rules the kit follows, and new builders must:

- `Geo.add` refreshes face normals before `recalc_face_normals` (stale normals turned half-turned and mirrored pieces
  inside out; their far faces showed through and fought whatever sat behind them: walls vs siding, cabinets vs floors).
- Finishes stand >= 10-12 mm proud of the surface behind (wainscot board 12 mm, its panels 10 mm further; bay lining 12 mm;
  rugs 12 mm thick, border ring beside the field, never under it; picture canvases 10 mm inside their frames).
- Pieces that meet end-to-end stop short or wrap (corner boards 12 mm in from wall ends and under the cornice; cornices
  stand 12 mm off the wall plane and wrap corners or die inside the siding; the wall under a window stops beneath the sill
  lining; siding reveal linings cover only the siding thickness; the water table is cut around low openings).
- Soft goods and fittings are inset or proud by >= 10 mm (cushions overhang rails, keyholes are real holes in the
  escutcheon over a dark block 16 mm behind, drains and burner lids stand 10-24 mm proud).
- Things on the ground sink 2-5 cm below grade; furniture stands on its plinth or feet (bottom faces face down and are
  culled; nothing faces up in a floor plane).
