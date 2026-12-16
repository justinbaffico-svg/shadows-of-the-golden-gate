# Phase 4 hand-off: `level_4_fort_point`

Date: 2026-11-14. Contract: `docs/specs/phase2-level-pipeline.md` v1.1. Template: Phase 3 Hawthorne House.

## Files

| Path | What it is |
| --- | --- |
| `tools/blender/levels/level_4_fort_point.py` | The level script (Blender Z-up; legacy positions go through `L(zone, x, y, z)`) |
| `tools/blender/levels/fort_point_parts.py` | Landmark builders: masonry walls with stacked/arched openings, segmental vaults and ribs, solid granite flights, the square-spiral tower stair, plank and ashlar doors (emit `DOOR_` markers like the kit), lanterns, Columbiad, shot pyramid, keg/cartridge/shot racks, sea mine, junction box, reliquary, foghorn station, chain rail, cypress, rocks |
| `tools/blender/validate_fort_point.py` | Goals B and C plus Fort Point extras (no Blender) |
| `public/assets/levels/level_4_fort_point.glb` | 5.3 MB, 102 nodes, 32 materials, byte-stable rebuilds |
| `src/levels/data/level_4_fort_point.markers.json` | 4 zones, 187 supports, 130 solids, 4 doors, 8 hotspot / 2 camera overrides, 53 lights, 8 chunks |
| `src/scenes/loc4_fort_point/FortStoryProps.tsx` | Story-reactive props + the bay water plane; wired as `Props`/`propsGpu` on all four zone modules |
| `tests/phase4-fort-point.test.ts` | 32 tests (adoption, doors, every stair walked with the real capsule, spawns, gating, visibility) |
| `docs/qa/phase4-captures/fort-point/` | 12 in-game captures |

```bash
tools/blender/build-level.sh level_4_fort_point [--previews] [--only=hall,gallery]
python3 tools/blender/validate_fort_point.py
FORT_STATS=1 tools/blender/build-level.sh level_4_fort_point   # per-object triangle table (dev aid)
```

## Layout (Blender X east, Y north = the strait; three.js = (x, z, -y))

Levels: gallery -2.40, courtyard / tier I 0.00, tier II 3.60, tier III 7.20, barbette roof 10.80, tower caps 14.40. Water (props plane) -2.60.

| Area | Zone | Extent (Blender) | Notes |
| --- | --- | --- | --- |
| Parade courtyard | 4A | x -12..12, y -11.6..11.2 (547 m²) | Three tiers of arched openings on four faces, granite string courses, cross paths, shot pyramid, quoin cart, lanterns |
| Tier I casemates B1, B2, W1, E1 | 4A | 4.2 m bays behind open segmental arches | Vaults with granite ribs; shot store, casemate gun, barrels, powder cart; W1/E1 have open gun embrasures to the outside |
| Sally port | 4A | x ±1.8 through the south range | Vaulted tunnel, oak gates thrown open |
| Approach plaza | 4A | x -25..24, y -29.5..-18 | Road, lamps, benches, bollards; retaining wall of the bluff; Presidio trail stair behind a gate |
| Seawall promenade | 4A | x -25..-18.6, y -18..34 | Chain rail, lamps, benches; view of the arch landing on its pier and the strait |
| West stair tower | 4A | x -12.8..-6.8, y 11.2..16.8 | Square spiral, 0.15 m rises, 3 revolutions; doors to 4B at tier II and to 4C at the roof |
| Magazine hall | 4B | x -6.3..6.9, y 12..26 (double height) | 13.2 m segmental brick barrel on granite ribs; whitewash walls, timber floor; cross wall with the munition grate at y 21; cartridge and shot racks, ledger table, copper bench, keg racks behind the grate |
| East stair tower | 4B | x 7.4..12.8 | Starts at tier II from the hall; 2 revolutions to the roof door |
| Barbette roof | 4C | ring over all four ranges (810 m²) | Columbiad on traverse rails (trained NW, 312°), four more guns, foghorn station, roof lamps, chimneys, lighthouse on the west tower cap; parapets 0.9 m so the strait is visible |
| Vestibule, stair, passage | 4D | x -6.8..-4.6 behind the ashlar, 12 steps down | Whitewashed, lantern-lit |
| Counterscarp gallery | 4D | x -10..7.2 along the sea wall | Barrel vault with brick ribs, drain channel, loopholes onto the water, rubble at the west end |
| Reliquary chamber | 4D | x 7.2..16.8, y 21..26 | Lead-lined niche and pedestal, harbour-mine junction box, sea mine on its cradle, chart table, ladder |
| Bridge | (bridge chunk) | Arch ribs x ±9.5, apex z 28; deck z 34 | Ribs spring from the bluff (south) and a pier in the strait (north); spandrel columns, floor beams, side trusses (Laptop lattice) |

Walkable support area: 4A 1605 m², 4B 212 m², 4C 810 m², 4D 116 m², total about 2,740 m² (old zones together about 1,435 m²).

## Zone origins

| Zone | origin (three.js) | yaw q | Why |
| --- | --- | --- | --- |
| 4A | [0, 0, 0] | 0 | Legacy courtyard frame kept: gate south, counterscarp keystone on the north face |
| 4B | [0.3, 3.6, -18.6] | 0 | Hall interior matches the legacy 17 m room; grate, bench, racks, quoin rack and all six camera nodes land |
| 4C | [1.0, 10.8, -17.9] | 0 | Columbiad, foghorn station, overlook, stair-head and 4C->4A door hotspot land |
| 4D | [9.8, -2.4, -23.5] | 3 | The legacy body (reliquary, junction box, loophole bay) forms the chamber at the gallery's east end |

## Doors and story gating

| doorId | from -> to | transitionHotspotId | Where | Gate |
| --- | --- | --- | --- | --- |
| `counterscarp_ashlar_4d` | 4A -> 4D | hotspot_4a_transition_to_4d_counterscarp_gallery | Courtyard north face; a granite facing block on bronze trunnions, carved compass-rose mark (the Columbiad boresight target) | `passage_4d_fort_counterscarp_open` (hotspot condition) |
| `wtower_t2_4b` | 4A -> 4B | hotspot_4a_transition_to_4b_powder_magazine | West tower tier II landing into the hall | none; magazine trap isolation |
| `wtower_roof_4c` | 4A -> 4C | hotspot_4a_transition_to_4c_barbette_roof | West tower roof landing | magazine trap isolation |
| `etower_roof_4c` | 4B -> 4C | hotspot_4b_transition_to_4c_barbette_roof | East tower roof landing | magazine trap isolation |

Reverse transitions use the same doors by zone pair. Checked in game: the ashlar refuses ("blocked") without the flag, opens with it, and walking through switches the zone label to the gallery.

## Overrides (all documented in the validator)

Hotspots (8): the three tower-door transitions on the 4A/4B side and 4C->4B (doors are up the towers); 4D->4A (vestibule side of the ashlar); `hotspot_4a_transition_to_2a_presidio_trail` (out on the plaza by the trail gate); `hotspot_4a_overhead_bridge_arch` (legacy 4.2 m up, out of reach: 2.25 m at the same spot); `hotspot_4d_puzzle_counterscarp_trunnion_latch` (on the ashlar's trunnion, now at the gallery's courtyard end).
Camera nodes (2): `node_4a_spiral_granite_stair` (faces the tower doorway), `node_4d_ashlar_pivot_threshold` (just inside the ashlar; the legacy spot was 25 m away in the gallery).
All other 28 hotspots and 23 camera nodes use the origin transform.

## Props (`FortStoryProps.tsx`)

4A quoins on the cart (gone when `item_wooden_elevation_quoins` is acquired); 4B munition grate (open, or shut with the drop bar wedged while `trapped_in_fort_point_magazine` and not escaped) and quoins on the rack; 4D brass reliquary with wax seal (gone with `item_artifact_bastion_ring`). Bay water: the level atmosphere has no water option, so (like the Presidio level) every zone's props carry a 2-triangle `WaterSurface` at level y -2.6, drawn only by the current zone so there is never more than one.

## Budgets (level + props, `verify:levels`)

| Zone | Mobile tris / draws (limit) | Laptop tris (limit) | Ultra tris (limit) | Point lights (Mobile/Laptop/Ultra cap) |
| --- | --- | --- | --- | --- |
| 4A | 56,180 / 58 (72,000 / 70) | 76,760 (175,000) | 92,290 (380,000) | 2 / 4 / 6 |
| 4B | 47,380 / 44 (65,000 / 64) | 61,488 (155,000) | 93,010 (330,000) | 2 / 4 / 6 |
| 4C | 49,980 / 44 (72,000 / 70) | 68,736 (175,000) | 92,226 (380,000) | 2 / 4 / 6 |
| 4D | 39,512 / 41 (48,000 / 48) | 51,044 (115,000) | 92,402 (240,000) | 2 / 3 / 5 |

Whole level 67.6k / 92.2k / 92.2k triangles, 81 / 106 / 106 meshes (Ultra limit for the strictest zone: 143 meshes). One shadow spot per zone (Laptop+), each rendering one chunk (`shadowCastingChunks`). No point light casts shadows. No budget file change.

## Chunks

fort [4A,4B,4C,4D] (courtyard, all outer walls, roof, tower shells; 4D needs it for its seaward and vestibule walls), outside [4A,4C], bridge [4A,4C], bays [4A], towers [4A,4B,4C], hall [4B], vestibule [4A,4D], gallery [4D].

## Lessons applied

- Old complaints: 4B and 4D are whitewashed with lanterns every 4-5 m (they read bright in game); the 4D spawn has no halo (no sprite lights in levels).
- No flicker: check f passes (all trims proud, wall pieces partition, curbs outside the walkable edge).
- Every edge looks at something: strait and Marin backdrop over the parapets, the arch and pier off the promenade, the bluff with cypress and the bridge abutment to the south, water through the gallery loopholes.

## Known weak spots (ranked)

1. Magazine trap is enforced by the zone isolation push-back, not by collision: the slammed grate is a React prop, and the tower doors may already be open. A trapped player who walks out gets pushed back.
2. Night on Mobile is dim: only 2 point lights, clamped to 6 m, in a 547 m² courtyard; lifted by night ambient but it is a moonlit look, not a lantern-lit one. (Phase 4c: every outdoor lamp now has a ground pool on all tiers and the night ambient is back down; see the Phase 4c section.)
3. The roof Columbiad's low chassis rails and traverse wheels have no solid (only the carriage and barrel do), so you can step over them.
4. Exterior faces are plain brick boxes with iron-shuttered embrasures; tier III courtyard windows are shuttered rather than open. (Phase 4c: string courses, sally-port tablet and lanterns, downpipes, planters and lecterns added outside; the tier III shutters are unchanged.)
5. The approach arch is scaled down for presence (apex 17 m above the roof). The distant span continues the 28.4 m wide deck at level z = −156 m, with its surface at 34.75 m.
6. Classic mode reaches the tower-door hotspots only by panning (through-wall exemption), as in the house.
7. In-game verified: courtyard, roof, hall (open and trapped grate), gallery, loophole, chamber, ashlar closed and open, seawall point, night courtyard, Mobile tier, Classic stair node. Laptop-tier night and the plaza were checked in Blender previews only.

## Phase 4c outdoor pass

### What changed

- Shared library: the level-local `cypress` and `rock` builders are deleted from `fort_point_parts.py`. The bluff has 9 `O.tree(kind="cypress")` (the 6 old ones plus 3 just over the retaining wall, seen from the plaza and the trail stair), 8 `O.shrub` on the bluff top and 4 in two new granite planters against the retaining wall. Bluff outcrops are `O.rock` (`subdiv=2`, `ledges=0.08` within 40 m of the fort, `subdiv=1` beyond), riprap is `O.rock` `subdiv=1`, the gallery rubble is `O.rock` in brick. Laptop adds two `O.rock_scatter` fields (west seawall foot, bluff above the retaining wall). Trees and shrubs reuse the level's `("foliage", "3e5236")` and one card tint (`O.CARD_DARK`), so foliage costs no extra Mobile draw call.
- Lamps: `wall_lantern`, `hanging_lantern` and `lamp_post` take `glass=`; every outdoor lamp head uses `("lamp", "ffc98a")` (courtyard wall lanterns, sally-port lantern, plaza and promenade posts, roof posts) and the lighthouse lens uses `("lamp", "fff0c8")`. Interior lanterns (bays, towers, hall, vestibule, gallery) keep `emissive`.
- Pools: 24 pooled lamps. Zone 4a: `court_lantern_0..7` (radius 6.0), `plaza_lamp_0..7` (`pool=True`), `sallyport_lantern` (3.6), `sallyport_outer_lantern_0..1` (6.0). Zone 4c: `roof_lamp_0..4` (`pool=True`). Pooled lamps are night-only. New lights: `sallyport_outer_lantern_0..1` and `plaza_lamp_7` (east seawall corner), all `min_tier="laptop"`; their pools draw on every tier.
- Pooled lamps use a less saturated warm (`ffcc9c`) than the old lantern colours, see "Shared library problems".
- Materials: courtyard parade, roof decks, plaza verges and promenade are `("paving", "8f8a80")`; the gallery and chamber floors stay `concrete`. Moving the roof decks to paving too keeps the fort chunk at its old draw count (4D is at 41 / 42 Mobile draws with props). Casemate bays and the sally-port tunnel get `BAY_FLOOR = ("concrete", "66625b")` and `BAY_BRICK = ("redBrick", "a3654c")`. They share zone 4a with the open courtyard, so the overcast and moon keys light their floors. Before this pass the bay floors were as bright as the parade by day and moon blue at night. The darker floor and brick stand in for the missing shade.
- Outer faces (weak spot 4): granite string courses at the tier II and tier III floor lines on all four scarps, wrapping the corners and cut at the sally port. A granite tablet over the outer sally-port arch (bronze plate, Laptop). Two bracket lanterns flank the outer arch. Iron downpipes with hoppers, brackets and shoes run on the south and west faces (Laptop). Two interpretive lecterns stand on the promenade (with solids). The two planters carry solids.
- Atmosphere (`src/levels/atmospheres/level_4_fort_point.ts`): day ambient 0.95 -> 0.8 and hemisphere 0.85 -> 0.75 (the overcast key now gives the form). Night ambient 1.25 -> 0.8 (colour `#56607e`), hemisphere 0.95 -> 0.7, environment 0.65 -> 0.55, fog 0.018 -> 0.016, with `MOON_KEY`. The paving between lanterns stays readable, and the pools and lanterns give the warm pockets. Zones: `zone_4b_powder_magazine` = `enclosedZone(fill 0.75, tint #efe4d2, env 0.45)` with a night override (ambient 0.42, hemisphere 0.22, env 0.3), so the hall is no brighter at night than it was. `zone_4d_counterscarp_gallery` = `enclosedZone(fill 0.62, tint #e6dccb, env 0.4, fog #121212 / 0.026)`, the same by day and by night.

### Budgets after the pass

`check_level.py` (level geometry; before in brackets):

| Zone | Mobile tris / draws (max 69k-45k) | Laptop tris / draws |
| --- | --- | --- |
| 4A | 56,795 / 53 of 69,000 / 64 (56,102 / 52) | 80,963 / 69 of 167,000 / 122 (76,694 / 66) |
| 4B | 46,954 / 37 of 62,000 / 58 (46,582 / 37) | 61,650 / 47 of 147,000 / 110 (60,702 / 47) |
| 4C | 50,659 / 39 of 69,000 / 64 (49,966 / 39) | 73,003 / 49 of 167,000 / 122 (68,734 / 47) |
| 4D | 39,614 / 34 of 45,000 / 42 (39,322 / 34) | 51,734 / 43 of 107,000 / 82 (50,866 / 43) |

`npm run verify:levels` (with props): 4A Mobile 56,911 / 60, Laptop 81,029; 4B 47,752 / 44, 62,436; 4C 50,683 / 45, 73,005; 4D 39,804 / 41, 51,912. `verify:gpu` reports no Fort Point zone. No point light casts shadows; no shadow-casting light was added.

### Laptop-only, and why

No improvement had to become Laptop-only because of a Mobile budget: Mobile 4A gained 0.7k triangles and 1 draw. Laptop-only by choice, as fine detail: the downpipes, the bronze plate, both rock-scatter fields, the tree limbs and leaf cards, and the shrub cards (the last three come from the shared builders). The three new lights are Laptop-only so that Mobile's two lit lanterns stay where they were. Their ground pools still show on Mobile.

### Not verified

- Stills (Laptop and Mobile, day and night, `qa-level-captures.mjs`) were checked for: the two shared shots, the courtyard west, bays B1 and W1, the sally port, the promenade, the trail, the hall (4B), the west roof (4C), and the gallery and chamber (4D). Ultra was not captured. There was no in-game walk: the planter and lectern solids and the moved lamp were not walked against. Classic mode and the magazine trap were not re-checked (no story geometry moved).
- The east tower, the west tower interior and the vestibule were not captured separately.

### Shared library problems found

- `LampPools.tsx` on Mobile: near the foot of a lamp the pool's per-channel multiply clips in the 8-bit frame buffer. The paving takes a yellow-green or pink speckled fringe (`02-plaza-night-mobile`, `01-courtyard-night-mobile`, at the wall bases). A less saturated lamp colour (`ffcc9c`) reduces it but does not remove it. Laptop is clean.
- Pre-existing, not changed: a red bridge member shows through the bluff above the trail stair (`15-trail`).
