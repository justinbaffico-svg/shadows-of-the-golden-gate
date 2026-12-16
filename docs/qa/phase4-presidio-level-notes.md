# Phase 4 hand-off: `level_2_presidio` (Presidio archive and battery)

Date: 2026-11-14. Contract: `docs/specs/phase2-level-pipeline.md` v1.1. Template: Phase 3 house.

## Files

| Path | What it is |
| --- | --- |
| `tools/blender/levels/level_2_presidio.py` | Level script (layout, dressing, lights, markers, previews). Legacy positions go through `L(zone, x, y, z)` |
| `tools/blender/levels/presidio_parts.py` | Landmark builders: cypress, eucalyptus, shrubs, boulders, terrain surfaces, gravel paths, pipe railings, benches, panels, bulkhead and cage lamps, gun emplacements, carriage remnant, the sliding map-rack door, blast-door leaf, magazine doors, card-catalogue bank, relief table, U-shaped reference desk, banker's lamp, telephone, exhibit table with lightbox, flat files, filing cabinets, archive shelving, vitrine, cannon, shuttle stop, background barracks, garden walls and gates, trail gate, plotting table, relay rack, chime and ledger crates, switchboard desk |
| `public/assets/levels/level_2_presidio.glb` | 9.2 MB uncompressed, 120 nodes, 39 materials. Rebuilds are byte-stable |
| `src/levels/data/level_2_presidio.markers.json` | 3 zones, 73 supports, 257 solids, 3 doors, 6 hotspot overrides, 1 camera override, 42 lights, 4 chunks |
| `tools/blender/validate_presidio.py` | Goals B and C without Blender (legacy tables hard-coded from `src/scenes/loc2_presidio/zone_2*.tsx`) |
| `tests/phase4-presidio.test.ts` | 23 tests: adoption, doors vs story, stairs, an end-to-end walk archive -> trail -> deck -> bunker, chunks, budgets, staging |
| `docs/qa/phase4-captures/presidio/` | 12 Blender review stills (flat placeholder colours; the engine swaps in the textured library) |

```bash
tools/blender/build-level.sh level_2_presidio               # glb, markers, check_level (budgets, flicker)
python3 tools/blender/validate_presidio.py                  # legacy staging and zone gating
tools/blender/build-level.sh level_2_presidio --previews    # stills in tools/blender/_previews/level_2_presidio/
```

## Layout

Level space is three.js (x east, y up, z south). The strait is to the north (-Z), so the shared
`goldenGateStrait` backdrop needs no rotation; the main gun pedestal sits at the world origin, where
the backdrop is centred.

| Elevation (y) | What |
| --- | --- |
| -3.00 | Water (React `WaterSurface` in zone 2b `Props`, from the foot of the bluff out to 250 m) |
| 12.00 | Bluff top: archive grounds, post road sidewalk, woodland trail, battery apron |
| 12.54 | Archive floor (3 risers from the porch / stoop) |
| 14.70 | Battery deck (15-riser concrete stair from the apron) |
| 11.10 | Bunker floor (20-riser stair down from the vestibule behind the map rack) |

From south to north (blender y = -three z):

1. **Post road and front lawn (2a).** Sidewalk with bollards and a chain, a shuttle stop (the three
   transit links), lamp posts, two display cannons on plinths, the front walk to a white four-column
   porch. Across the road three two-storey brick barracks with long porches; cypress and eucalyptus
   at the corners. Clipped hedges at x = +/-20 and brick garden walls with locked iron gates close the
   front grounds from the trail behind the building (so 2a and 2b meet only through the rear door).
2. **The archive (2a), 263 m2.** Red brick, white trim, red tile hip roofs, chimney, stone plinth.
   Entry hall (11.8 x 3.4 m) -> reading room (11.8 x 10.4 m, 4.2 m ceiling, beams, five pendants)
   with the harbour relief table, the U-shaped curator's reference desk, the wig-wag vitrine, the
   card-catalogue bank with a glazed ledger niche, the telegraph exhibit table with its lightbox and
   cipher-disc mount, two reading tables with banker's lamps, flat files, radiators, framed survey
   prints. West wing: stacks (6.3 x 10.4 m, four double rows of bookcases, steel archive shelving,
   a work table). East wing: curator's office (roll-top desk, filing cabinets, bookcase, armchair).
3. **Woodland trail (2b), ~980 m2.** Glazed rear door -> stoop -> gravel path winding through a band
   of windswept cypress and tall eucalyptus (the band hides the battery from the archive windows), a
   branch to a clearing with benches and an interpretive panel, trail lamps, boulders, dry-stone
   boundary walls with shrub masses and more woodland beyond.
4. **Battery (2b).** Concrete apron with shut magazine doors -> stair with concrete cheeks -> rear
   loading walkway with pipe railing -> main emplacement (legacy layout: pedestal with anchor bolts in
   a raised loading ring, seaward parapet with the azimuth plaque, foghorn reference post and
   resonator cradle, eucalyptus windbreak berm on the west with the chained coastal trailhead and its
   steps going down) -> magazine traverse with the sliding map rack -> east emplacement (pedestal with
   a rusted carriage remnant, bench, panel). Glacis, bluff and rocky shore below; cypress along the
   bluff.
5. **Plotting bunker (2c), ~95 m2 + stair.** Map rack slides along its overhead rail -> vestibule ->
   20-riser stair tunnel -> landing with the open steel blast door -> bunker (8.5 x 9.2 m, 3 m
   ceiling): plotting table at the legacy centre, free-standing relay rack with a service aisle and a
   switchboard desk behind it, range-table drums, chart rack and chart board, the stolen archive crate
   and the open chime crate, shelving, cage lamps, wall ribs, cable tray and duct.

Walkable supports (excluding treads and thresholds): about 2,340 m2 (the old three zones: about
300 m2).

## Zone origins

| Zone | origin.position (three) | yawQuarterTurns | Spawn |
| --- | --- | --- | --- |
| zone_2a_military_archive | [0, 12.54, 49.6] | 0 | reading room near the entry arch, facing north |
| zone_2b_battery_overlook | [0, 14.7, 0] | 0 | deck south of the pedestal, facing the strait |
| zone_2c_plotting_bunker | [18.24, 11.1, -1.2] | 3 (legacy +Z, the blast-door side, faces level -X towards the stair) | inside the blast door, facing in |

## Doors and gating

| doorId | Carries | From -> to | Motion | Gate |
| --- | --- | --- | --- | --- |
| archive_rear_door | hotspot_2a_transition_battery_overlook (+ reverse hotspot_2b_transition_military_archive) | 2a -> 2b | hinge, glazed | none (as legacy) |
| bunker_map_rack | hotspot_2b_transition_plotting_bunker (+ reverse hotspot_2c_transition_battery_overlook) | 2b -> 2c | slide 1.75 m along the traverse wall | `passage_2c_presidio_bunker_open` (hotspot condition) |
| archive_front_door | none | 2a -> 2a | hinge, glazed | decorative |

The blast door at the foot of the stair is a static open leaf (the hidden passage is the rack). The
office door is a static leaf left open (with a solid). Verified in game: the rack refuses with the
locked toast in a fresh state, slides open once the flag is set, and the zone label changes to
"Signal Corps Plotting Bunker" on the way down.

## Overrides

| Item | Why |
| --- | --- |
| hotspot_2a_transit_victorian_parlor / _fort_courtyard / _lagoon_pavilion | Legacy spots were inside the old south wall; transit now leaves from the post shuttle stop |
| hotspot_2b_transition_military_archive | Legacy spot was at the old battery's south edge; the door that carries it is the archive's rear door 35 m away (stoop side) |
| hotspot_2c_transition_battery_overlook | Legacy spot was at the blast door; the door that carries it is the map rack at the top of the stair (vestibule side) |
| hotspot_2c_item_crissy_field_ordnance_ledger_key | Legacy spot floated in the middle of the blast doorway; now in the key cabinet beside the door |
| camera zone_2c_plotting_bunker / node_2c_plotting_table_center | Legacy node stood inside the plotting table (0.35 m from its centre); now 0.7 m west of it, same view |

All other 37 hotspots and 18 camera nodes use the origin transform and land on the objects they
name (desk drawer and escutcheon, cipher-disc box, pass rack, scans folder, telephone, lightbox,
vitrine flags, catalogue niche ledger, relief model, plaque, resonator, foghorn post, pedestal bolts,
windbreak, trailhead gate and sign, rack, crates, plotting table). The curator standee lands inside
the U of the reference desk (verified in game and by test).

## Budgets (level geometry; `verify:levels` adds props and standees)

| Zone | Mobile tris / draws (limit) | Laptop tris / draws (limit) | Ultra tris / draws (limit) | Point lights |
| --- | --- | --- | --- | --- |
| 2a archive | 59,184 / 48 (65,000 / 64) | 108,324 / 77 (155,000 / 120) | 157,766 / 127 (330,000 / 205) | pool 2 / 4 / 6 (16 Mobile-tier markers) |
| 2b battery | 60,654 / 50 (72,000 / 70) | 108,610 / 78 (175,000 / 132) | 157,766 / 127 (380,000 / 228) | pool 2 / 4 / 6 (14) |
| 2c bunker | 16,070 / 30 (48,000 / 48) | 33,062 / 45 (115,000 / 92) | 157,766 / 127 (240,000 / 155) | pool 2 / 3 / 5 (9) |

`verify:levels` totals (with props and standees): 2a 59,196 / 52 draws, 2b 60,668 / 55, 2c 16,082 /
34. The binding limits are the Ultra draw calls of 2c (whole level, 143 after the props reserve,
used 127) and the Laptop shadow pass of 2a (`post` chunk, 94.3k of 95k). No point light casts
shadows; shadow spots: `read_east_windows` (2a, chunk `post`) and `battery_sky` (2b, chunk `battery`).

| Chunk | Visible from | Mobile tris / meshes | Laptop | Ultra |
| --- | --- | --- | --- | --- |
| post (archive interior + shell + trail) | 2a, 2b | 51.5k / 33 | 94.3k / 54 | 110k / 58 |
| front | 2a | 7.7k / 15 | 14.0k / 23 | 14.0k / 23 |
| battery (incl. vestibule) | 2b, 2c | 9.2k / 17 | 14.3k / 24 | 14.3k / 24 |
| bunker | 2c | 6.9k / 13 | 18.8k / 21 | 19.1k / 22 |

Only four chunks: every (chunk, material) is a draw call and the archive, its shell and the trail are
seen from both 2a and 2b. Materials were consolidated hard (one wood, one leather, one paper, one
rug, one concrete per chunk, bark = rock) to fit the whole level under 143 Ultra meshes.

## Decisions

- **Water.** `LevelAtmosphere` has no water field, and editing the engine would collide with the other
  landmark agents, so the strait is zone 2b's `Props` (one plane, 2 tris, 1 draw). On Mobile it is
  mounted only in 2b, which is the only zone that can see it.
- **Elevation.** The level is lifted so the water sits at y -3, where the backdrop silhouettes meet the
  water line; the deck is 17.7 m above the water.
- **No water table on the brick.** The kit's water-table cap runs across doorways and through
  concave corners (flicker); a separate stone plinth wraps the outline instead.
- **Ground around, not through, the battery.** The bunker, landing and tunnel are below grade; the
  ground slab and the battery body are split so no face crosses them.
- **2c sees the battery chunk** so the vestibule and the doorway at the top of the stair never show a
  void; budget allows it (16k of 45k Mobile).

## Shared-file and out-of-slice edits

- `src/levels/registry.ts`: one labelled block each for the atmosphere, `LEVEL_VISIBILITY` and the
  `LEVELS` entry, plus the markers import.
- `src/scenes/loc2_presidio/zone_2b_battery_overlook.tsx` (own slice): `Props` + `propsGpu`.
- `tests/step3a-integration.test.ts`: the "opens every one of the 29 zones" test got a 30 s timeout.
  It already timed out at baseline on this machine (5.05 s of 5 s with only the house); each switch
  into a level-hosted zone costs about 0.5 s of engine setup in the harness, so every new level
  pushes it further. No assertion changed.
- No kit, check, engine or UI changes.

## Verification

- Passed: `build-level.sh` (check_level incl. 0 visible coplanar pairs), `validate_presidio.py`,
  `npm run verify` (864 tests), `npm run verify:gpu`, `npm run verify:levels`, `npm run build`.
- In game (dev server, laptop tier unless noted): archive in Classic (entry node) and Free-Roam,
  front lawn, overlook (water, Marin ridge and the bridge tower visible over the parapet), the rack
  refusing then opening, the stair visible through the open rack, the bunker in Free-Roam and Classic
  (blast-door node), zone labels for all three zones, the curator standee at the desk, the trail by
  day and by night, the reading room on Mobile tier (no voids).
- Only in Blender previews / tests: the office, stacks aisles, east emplacement, apron and every
  Classic node other than the two above (tests check every node is in open air in its zone).

## Known weak spots (ranked)

1. **Exterior detail is coarse.** The battery is plain concrete masses; parapet crests, expansion
   joints, drains and stains would help. Trees are low-poly lathes (cypress layers, eucalyptus
   blobs) and read stylised next to the interiors.
2. **2a Laptop shadow pass is at 94.3k of 95k.** Any Laptop geometry added to the `post` chunk needs a
   trim elsewhere (or drop the reading-room shadow spot).
3. **Night outdoors is dark.** Lamp pools are small (engine clamps point lights to 6 m); night
   ambient was raised to 0.7 but the trail still relies on the lamp heads.
4. **Water is a zone prop.** On Mobile, standing in 2a/2c, the strait is not drawn (it is not visible
   from there), and on Laptop it is drawn from every zone.
5. **Bark material.** Trunks use `rock`; reads well on eucalyptus, less so on cypress.
6. **Stair cheeks.** The battery stair has concrete cheeks with no handrail on the flight itself
   (railing only along the deck edge).
7. **Glb size.** 9.2 MB uncompressed (same note as the house: meshopt would help).

## Phase 4c outdoor pass

### What changed

- **Trees, shrubs, rock on the shared library.** Every cypress and eucalyptus is `O.tree` (62 trees:
  36 cypress, 26 eucalyptus) in the level's tints (crown cores keep `foliage:3e5236` / `foliage:6e7e62`,
  sprays `foliageCard:3c5131` / `foliageCard:66755a`, trunks `bark:5a4a3c` / `bark:b3a892`); every shrub
  is `O.shrub` (53); trail boulders and shore rocks are `O.boulder` (the trail boulders keep their old
  `COL_` boxes, so collision did not move). Trunks no longer use `rock`. The level-local `cypress`,
  `eucalyptus`, `shrub` and `boulder` builders are deleted from `presidio_parts.py`; the level script has
  three one-line wrappers (`cypress`, `eucalyptus`, `shrub`) that only pass the level tints to `O.*`.
  13 bedded outcrops (`O.rock`, `ledges=0.09`) stand out of the bluff face.
- **Lamps.** Trail and front street lamps (`K.street_lamp`), the porch lantern (new `P.porch_lantern`,
  `K.pendant_lamp` has no lamp-glass option) and the outdoor bulkheads (stoop, battery rear wall,
  traverse; `P.bulkhead_light(..., outdoor=True)`) use `lamp:` glass. All 14 outdoor lamp lights have a
  ground pool (night-only): `front_lamp_0..2`, `porch_lantern`, `stoop_lamp`, `trail_lamp_0..3`,
  `rear_wall_lamp_0..2`, `traverse_lamp_w/e`. Interior, vestibule, tunnel and bunker lamps have none.
- **Lit windows.** The barracks across the road use `O.lit_pane` (`window:room`, `lit=True` on the
  windows the deterministic `lit_ratio` picks) instead of flat `emissive:6a5a48` panels. The archive's
  own windows are real sashes into the lit rooms and are unchanged.
- **Battery exterior detail** (existing materials only, no new draw calls): coping lip along the rear
  wall top (cut at the stair head), a crest bead on the parapets' inner edge (left off between x -1.6
  and 1.0 where the plaque, foghorn post and resonator cradle sit), cast-iron expansion joints on the
  rear wall (6) and the parapet faces (4), four deck drains with grate bars (Laptop) in a rust-stained
  patch, three downpipes with shoes and brackets (Laptop), handrails on the inner faces of the battery
  stair cheeks (weak spot 6). Rust run-off streaks on the walls were tried and removed: at this scale
  the `rustedSteel` wedge read as a black blade, not a stain.
- **Look** (`src/levels/atmospheres/level_2_presidio.ts`): day key `OVERCAST_KEY` (0.9, unchanged look
  inside: the reading-room day still with and without the key is near identical). Night: level (zone
  2a) keeps the old fills and a moon at 0.3; zone 2b has its own night look (full `MOON_KEY` 1.5,
  ambient `#53627e` 0.95, hemisphere `#526890`/`#28221b` 0.85, fog 0.014); zone 2c is
  `enclosedZone({ fill: 0.34, tint: "#d6cebd", fog: #0f0e0d 0.03, environmentIntensity: 0.3 })`.

### Why the 2a night moon is 0.3

Zone 2a is the reading room, stacks, office and entry hall AND the front lawn and road, and the key
light is not shadowed, so the moon falls on the interior walls. At the shared 1.5 it washed the
reading room's east wall pale blue and lifted the floor (night stills `06-reading-room`, key on vs
off); at 0.75 still visibly brighter than without a key; at 0.3 the interior matches the no-key
night within a few levels. The front lawn and road read by the three street-lamp pools, the porch
pool and the moon at 0.3 (`01-post-front` night). Zone 2b, which is all open air, gets the full moon
through its zone look.

### The 2a shadow-pass budget (95k)

`LEVEL_VISIBILITY.level_2_presidio.shadowCastingChunks.zone_2a_military_archive = ["post"]`, so 2a's
Laptop shadow pass is the `post` chunk's Laptop triangles (archive interior and shell, porch, stoop,
the whole trail). Before: 94,380. After the tree swap with full leaf sprays everywhere: 95,534 (over).
Kept under by `FAR_CARDS = False` in the level script: the 15 backdrop trees beyond the boundary walls
(x beyond -18 / +18) have no leaf sprays. After: **94,614 of 95,000** (386 spare). The trail band
(12 cypress, 9 eucalyptus), the 9 trail shrubs and the 23 wall shrubs have full sprays. Knobs at the
top of the woods section: `TRAIL_CARDS` (spray density on the trail band), `FAR_CARDS`,
`WALL_SHRUB_CARDS` (about 490, 920 and 310 Laptop triangles respectively).

If more is wanted in the trail, the shared change that frees it is in `src/levels/registry.ts`: split
the trail out of `post` into its own chunk visible from 2a and 2b (not in 2a's `shadowCastingChunks`;
the reading-room shadow spot never reaches the trail) and update the chunk-id expectations in
`tests/phase4-presidio.test.ts`. That costs one draw call per material that ends up in both chunks.

### Budgets after the pass

From `check_level.py` (level geometry; max = zone budget minus the props reserve) and, in brackets,
the zone descriptor that `verify:gpu` checks (level plus props and lamp pools, no standees).

| Zone | Mobile tris / draws | Laptop tris / draws | Ultra tris / draws | Laptop shadow pass |
| --- | --- | --- | --- | --- |
| 2a archive | 56,813 / 52 of 62,000 / 58 (56,823 / 53 of 65,000 / 64) | 109,069 / 87 of 147,000 / 110 (109,079 / 88 of 155,000 / 120) | 161,704 / 143 of 320,000 / 193 (144 of 205) | 94,614 of 95,000 |
| 2b battery | 60,515 / 56 of 69,000 / 64 (60,537 / 58 of 72,000 / 70) | 111,945 / 90 of 167,000 / 122 (111,967 / 92 of 175,000 / 132) | 161,704 / 143 of 370,000 / 216 (145 of 228) | 17,331 of 110,000 |
| 2c bunker | 17,791 / 33 of 45,000 / 42 (17,791 / 33 of 48,000 / 48) | 36,255 / 51 of 107,000 / 82 (36,255 / 51 of 115,000 / 92) | 161,704 / 143 of 230,000 / 143 (143 of 155) | none |

Before the pass: 2a 59,264 / 48, 108,404 / 77; 2b 60,734 / 50, 108,690 / 78; 2c 16,242 / 30,
33,234 / 45; Ultra 158,018 / 127. `verify:levels` (with standees): 2a 56,835 / 57, 2b 60,549 / 62,
2c 17,803 / 37. Point lights 2 / 4 / 6 per zone (2c 2 / 3 / 5), unchanged.

| Chunk | Mobile tris / meshes | Laptop | Ultra |
| --- | --- | --- | --- |
| post | 49,784 / 36 | 94,614 / 60 | 110,610 / 64 |
| front | 7,029 / 16 | 14,455 / 27 | 14,455 / 27 |
| battery | 10,731 / 20 | 17,331 / 30 | 17,331 / 30 |
| bunker | 7,060 / 13 | 18,924 / 21 | 19,308 / 22 |

**The binding limit is now the whole-level Ultra mesh count: 143 of 143** (2c's Ultra draws after
the props reserve; 143 of 155 with the real props). The new materials per chunk (two bark tints, two
spray tints, `lamp:` glass) took the 16 spare. Any further material in any chunk needs a merge first;
the cheapest are one bark tint for the level (saves 3 to 6) or one spray tint (saves 3).

### Laptop-only, and why

Nothing was made Laptop-only to protect a Mobile budget (Mobile has 6k to 27k triangles and 6 to 9
draws spare per zone). Laptop-only by design: leaf sprays, tree limbs and the extra crown pads (inside
`O.tree` / `O.shrub`), the drain grate bars and the downpipe brackets.

### Stills looked at (laptop and mobile, day and night)

Shared `01-post-front`, `02-trail`; outdoor `03-deck-east`, `04-battery-wide`, `05-apron`,
`09-rear-facade`, `11-deck-west`, `12-barracks`; interiors `06-reading-room`, `10-stacks` (2a),
`07-bunker`, `08-tunnel` (2c, the stair from the vestibule). 2b has no interior. Before/after and
key-off comparison stills were written to the session scratch directory, not to `docs/qa/phase4c-captures/`.

### Not verified

- Ultra stills (only the numbers).
- In game: Classic camera nodes, Free-Roam walking, zone changes (the 0.45 s blend between the 2a,
  2b and 2c looks), the trail-to-archive door at night. The pools' night-only switching was seen only in
  the capture harness (day stills: no pools, lamp glass dim; night: pools on).
- The office and entry hall at night (the reading room and stacks were checked; same lights and fills).
- Water: still zone 2b's `Props`. `LevelAtmosphere.exterior.water` now exists and would fix weak spot 4,
  but moving it means editing `src/scenes/loc2_presidio/zone_2b_battery_overlook.tsx` and its `propsGpu`,
  which this pass did not need to touch.

### Shared library notes

- `O.p_rock(subdiv=1)` makes the bare icosahedron in Blender 5.2: **20** triangles, not the 80 the
  docstring says (and subdiv 2 is 80, not 320). `O.tree` crown cores and `O.shrub` cores use subdiv 1,
  so they are 20-face gems (most visible on shrubs near the camera and on Mobile). If the library is
  changed to the documented counts, this level's `post` chunk grows by about 212 pieces x 60 = 12.7k
  Laptop triangles and 2a's shadow pass goes to about 107k of 95k: plan that change with the budgets.
- `O.tree(cards=False)` still adds 3 Laptop crown pads and 5 limbs (about 160 triangles per tree);
  there is no Mobile-only backdrop option.
- `K.pendant_lamp` always uses `emissive:` glass; outdoor hanging lanterns need a local builder.
- `O.lit_pane` gained `lit=` / `key=` while this pass was running; the barracks now pass `lit=True`.
