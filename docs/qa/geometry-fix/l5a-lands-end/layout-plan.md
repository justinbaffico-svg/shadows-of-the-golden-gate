# L5a Lands End: layout plan for the new walkable ground

Status: design only (2026-11-15). Nothing is built.
Decision (owner, 2026-11-15): build the Core plan (areas A, B, C, 617 m2). Extension E is not to be built. Branch `claude/geo-l5a-lands-end-38aca5`.
Covers `docs/11-geometry-and-look-spec.md` B2 item 3, with dressing notes for items 4, 7 and 9.

## 0. Read this first: the starting area is 4,130 m2, not 2,663 m2

The 2,663 m2 figure in the spec comes from `docs/qa/phase4-lands-end-level-notes.md`, written before
the Phase 4c headland walk. Summing the supports in the committed
`src/levels/data/level_5a_lands_end.markers.json` gives **4,130 m2** over 167 supports
(`docs/qa/phase4c-outdoor-look-report.md` line 40 says 4,131). The largest: `headland_c` 1,185,
`meadow` 590, `road` 432, `grove_lawn` 227, `headland_b` 224, `terrace_main` 201.

So the 4,000 m2 target is already met. What the audit still shows is a level whose new ground is one
big flat rectangle on the headland, a lawn that ends at a rail, and a shore you can only stand on in
two small patches. This plan therefore adds ground for shape, not for the number:

| Plan | Adds | Level total | Fits Mobile budget |
| --- | --- | --- | --- |
| Core (areas A, B, C below), recommended | 617 m2 | about 4,750 m2 | Yes, with the savings in section 5 |
| Core plus extension E (section 7), only if the owner still wants the full +1,340 | 1,340 m2 | about 5,470 m2 | No, needs a budget change by the integrator |

## 1. Conventions

- Coordinates are Blender level metres as used in `tools/blender/levels/level_5a_lands_end.py`:
  **+X north, +Y west (the sea), +Z up**. Rectangles are `(x0, y0, x1, y1)`. three.js is `(x, z, -y)`.
- Existing heights: clifftop `Z_TOP` 12.0, baths deck 0.0, cove shelf and shelf A `Z_SHELF_A` -0.9,
  shelf B `Z_SHELF_B` -1.62, sea -3.0. Stairs: rise 0.18 (`RISE`), run 0.35 (`RUN`).
- `P.concrete_flight(name, foot_point, direction, rise, run, width, steps, material, cheek=...)` is
  authored from the foot, rising in `direction` ("s" rises toward -Y, "e" toward +X). Copy the call
  for `f1` (rises "s") and `cove_steps` (rises "e").
- Zones: Z1 = `zone_5a1_lands_end_terrace`, Z2 = `zone_5a2_sutro_baths_ruins`.

## 2. Area A: coast trail loop under the meadow (Z1), 166 m2

A trail cut into the cliff below the meadow lawn. You leave the lawn by a gap at its west end, go down
14 steps, walk east along the cliff with the sea on your left past two overlooks, and climb 14 steps
back up beside the bastion. With the lawn it makes a loop of about 80 m.

New constant: `Z_TRAIL = Z_TOP - 14 * RISE` = 9.48.

| Piece | Rect | z | Area |
| --- | --- | --- | --- |
| `coast_sill_w` (slab in the wall line) | (-54.2, 7.35, -51.8, 8.1) | 12.0 | 1.8 |
| `coast_steps_w`, 14 treads, width 2.4, foot at (-53.0, 13.0, 9.48), rises "s" | x -54.2..-51.8, y 8.1..13.0 | 12.0 to 9.48 | 11.8 |
| `coast_trail` | (-56.0, 13.0, -22.0, 15.4) | 9.48 | 81.6 |
| `coast_overlook_w` | (-56.0, 15.4, -50.0, 20.4) | 9.48 | 30.0 |
| `coast_overlook_mid` | (-40.0, 15.4, -34.0, 20.4) | 9.48 | 30.0 |
| `coast_steps_e`, 14 treads, width 2.0, foot at (-23.0, 13.0, 9.48), rises "s" | x -24.0..-22.0, y 8.1..13.0 | 9.48 to 12.0 | 9.8 |
| `coast_sill_e` | (-24.0, 7.35, -22.0, 8.1) | 12.0 | 1.5 |

Construction. Do not lay this as NAV over terrain: the coast heightfield has 3 m columns west of
x -12, too coarse for a 2.4 m path. Build real slabs with the `slab()` helper:
top `GRAVEL` 0.14 thick over a `RUIN` retaining box from z 9.34 down to z 3.0 on the seaward 0.5 m
of the trail and under both overlooks (same idea as the `headland_bay` box). Then
`SHAPES.append` a flat bench at z 9.2 over (-56.5, 11.0, -21.5, 20.6) with blend 2.5 so the ground
rises to meet the slab, and `clamp()` each slab.

Openings in existing walls.
- West gap, x -54.2..-51.8: the meadow's north low wall is one `P.parapet` from x -58.2 to -24.2 and
  one `P.pipe_rail("meadow_rail")`. Split both at the gap. Split `COL_meadow_wall_n` into
  (-58.2..-54.2) and (-51.8..-24.2).
- East gap, x -24.0..-22.0: add `(0.2, 2.2)` to the `gaps=` list of the main parapet call (gaps are
  offsets from x -24.2). Split `COL_parapet_w` into (-24.2..-24.0) and (-22.0..-21.0).

Edges and collision (every drop is over 0.6 m).
- `P.post_fence` (it brings its own solids) along: the trail's seaward edge y 15.4 between the
  overlooks (x -50..-40 and x -34..-22); three sides of each overlook; the trail's east end x -22.0
  (y 13.0..15.4); the trail's west end x -56.0 (y 13.0..15.4).
- Both flights: `cheek="both", cheek_h=0.75` plus `P.pipe_rail` on each side (copy `rail_f5_*`).
- Inland bank: `K.col_box("coast_bank", -56.0, 12.4, 9.48, -24.0, 13.0, 10.9)` with gaps at the two
  flights (so three boxes), like `head_b_bank_*`.
- The east flight runs beside the bastion's west parapet (`COL_bastion_parapet_w`, x -21.75..-21.0),
  which already closes that side.

Things to move out of the way.
- `crag_wall` seed 1304 (the cliff under the meadow): add to its `avoid` list
  `((-57.0, 12.6, 9.0), (-21.4, 21.0, 40.0))`, `((-54.6, 7.3, 9.0), (-51.4, 13.2, 40.0))` and
  `((-24.2, 7.3, 9.0), (-21.8, 13.2, 40.0))`.
- `crags` list in LAND: drop the first two of the `-26.0 + k * 3.2` row (x -26.0 and -22.8).
- Laptop `slope_stones` and `scrub_*` scatter: add (-57, 8.1, -21, 21) to the skip test.

Zone volumes. The trail is below z 10.6, which today belongs to Z2 there. Change the two boxes for
x -60..-9 to three, with no overlap:

```python
K.marker_zone(Z1, -60.0, GATE_Y, 7.0, -9.0, 25.0, 40.0)      # bastion and the coast trail
K.marker_zone(Z2, -60.0, GATE_Y, -10.0, -9.0, 70.0, 7.0)     # below the trail (cove side)
K.marker_zone(Z2, -60.0, 25.0, 7.0, -9.0, 70.0, 10.6)
```

Nothing of Z2 sits in x < -9, y < 25, z 7..10.6 (the descent starts at x -6.9).

Nearby things that must stay reachable: `bastion_binoculars` (-18.0, 11.35), benches at (-30.5, 6.0),
(-40.0, 6.0) and (-18.0, 8.3), `terrace_lamp_4` (-35.0, 6.6), cypress `cypress_05` (-22.6, 5.2),
which stands 2.1 m from the east sill (leave it). No legacy hotspot or camera node is within 10 m.

Dressing: one `P.bench` on each overlook facing "n"; one `P.lamp_post` at (-45.0, 13.3, 9.48) and
one at (-28.0, 13.3, 9.48) with `light(..., [Z1], 5.0, 9.0, min_tier="laptop", pool=(Z_TRAIL, None))`;
`O.rock_skirt` and `O.rubble` along the bank foot (y 13.0); a `P.sign_board` at the west sill.

## 3. Area B: tide-pool bench (Z2), 255 m2

The shore shelves grow seaward and wrap round the end of the old intake pipe to a second bench under
the headland's sea face. All at `Z_SHELF_B` (-1.62), so it joins `shelf_b_*` flush along y 45.5.

| Piece | Rect | Area |
| --- | --- | --- |
| `shelf_c` | (10.0, 45.5, 34.0, 53.0) minus two pools | 180.0 - 13.7 |
| `shelf_c_link` (round the pipe end) | (34.0, 50.9, 36.0, 53.0) | 4.2 |
| `shelf_d` | (36.0, 40.0, 43.0, 53.0) minus one pool | 91.0 - 6.3 |

New tide pools (append to `TIDE_POOLS`): (16.0, 47.5, 18.6, 50.0), (27.0, 48.0, 30.0, 50.4),
(38.5, 44.0, 41.0, 46.5). Use `rect_minus` as the existing shelf B code does.

Changes to existing code in SHORE.
- `SHELF_RECTS`: add the three rects at `Z_SHELF_B`. Add matching `clamp()` calls and pool `CLAMPS`.
- Shelf heightfield: add a third `P.heightfield` call for the new ground on a **0.75 m** grid:
  x 8.8..44.3, y 45.5..54.5 and x 35.5..44.3, y 39.0..45.5. Keep the existing two calls.
- Remove `COL_shelf_edge_n`. Remove the 13 `edge_rocks` at y 46.2 and re-lay them at y 53.7
  (x 10..44, every 2.0 m).
- Move the driftwood log (27.0, 45.1)-(30.2, 44.9) to y 52.6: it now lies across a walking line.
- `sea_rocks`: move (38.0, 52.0) to (40.0, 57.5) and (24.0, 52.0) to (24.0, 57.5).
- Terrain `hide` list in LAND: add (10.6, 45.9, 43.0, 52.6) and (36.4, 40.4, 42.6, 45.9).

Edges and collision (`K.col_box`, z from -1.62 to -0.42).
- North: (9.0, 53.0, 44.0, 54.0). West: extend `shelf_edge_w` to y 54.0. East: (43.0, 39.4, 44.0, 54.0).
- `shelf_d` south: (36.0, 39.0, 43.0, 40.0).
- Pipe: replace `shelf_edge_e` with (34.0, 37.0, 36.0, 50.9) so neither side can step onto the pipe.
  The only way round is the link at y 50.9..53.0.
- The edge is rock, not rail: line it with half-buried `P.rock` boulders as the existing edges do.

Nearby things that must stay reachable: `hotspot_5a2_seawall_surge_fail_dialogue`,
`hotspot_sutro_west_seawall_weir` and `node_5a2_west_seawall_weir` (all on the deck by the seawall),
and `breach_steps` (x 15..17, y 34.4..36.15), which stay the only way down. Do not touch them.

Dressing: `O.boulder(..., hero="auto")` at (12.0, 51.5), (31.5, 52.0), (42.0, 41.5), (37.0, 51.8);
`O.rock_scatter` inside the new pools' rims on Laptop; `O.paint(water_z=Z_SEA)` gives the wet band.

## 4. Area C: lower ruin terrace (Z2), 196 m2

South of the cove shelf, the footings of a lost bathhouse wing: a concrete terrace at the cove's
height, four steps down to a seaward apron, and four steps up from the apron onto shelf A. That
closes a shore loop: baths deck, cove breach, ruin terrace, apron, shelf A, breach steps, deck.

| Piece | Rect | z | Area |
| --- | --- | --- | --- |
| `ruin_terrace` | (-8.8, 22.5, 3.0, 33.5) | -0.9 | 129.8 |
| `terrace_steps`, 4 treads, width 3.0, foot at (1.5, 34.9, -1.62), rises "s" | x 0.0..3.0, y 33.5..34.9 | -1.62 to -0.9 | 4.2 |
| `ruin_apron` | (-8.8, 34.9, 8.6, 38.3) | -1.62 | 59.2 |
| `apron_steps`, 4 treads, width 2.0, foot at (8.6, 37.3, -1.62), rises "e" | x 8.6..10.0, y 36.3..38.3 | -1.62 to -0.9 | 2.8 |

x stops at -8.8 because x -9 is a zone-volume seam.

Construction: real slabs (`slab()`, material `DECK`, thick 0.45), split into four or five pieces with
5 cm joints so it reads as broken paving; `RUIN` foundation boxes down to z -3.6 under the seaward
and west edges; `clamp()` each piece. The terrace meets `cove_shelf` (3.0..11.75) flush at x 3.0.

Collision.
- Remove `COL_cove_edge_w`. Keep `cove_edge_s`, `cove_edge_n`, `cove_wall_foot*`.
- Add: terrace south (-9.4, 21.9, 3.0, 22.5); west (-9.4, 21.9, -8.8, 38.9); terrace north
  (-8.8, 33.5, 0.0, 34.1); apron north (-9.4, 38.3, 8.6, 38.9); apron east (8.6, 34.1, 9.2, 36.3).
  All from the floor to floor + 1.2.
- Split `COL_shelf_edge_w` (x 8.6..10.0) so y 36.3..38.3 is open; it runs y 38.3..54.0 after area B.
- Remove the three foot rocks at x 10.6, 12.2, 13.8 (the `10.6 + k * 1.6` part of the seawall-foot
  list): they poke through shelf A beside the new steps.
- Move the driftwood (3.4, 27.0)-(3.6, 30.4) to x -8.2. `cove_boulder_0` (3.9, 25.2) can stay.

Ruins on the terrace (keep 1.4 m clear lanes): two `P.ruin_wall` stubs, one along y 22.8 from
x -8.5 to 0.5 (height 2.6, one arch) and one along x -8.5 from y 24.0 to 31.0 (height 1.8, broken
1.2); two sunken footing pits 2.0 x 1.6 with `LINING` sides and a `K.col_box` rim 0.5 high; three
column drums (copy the `ruin_drum` lathe) with col boxes; `RUST` rebar on the Laptop tier.

Nearby things that must stay reachable: `cove_steps` and the cove breach (y 27.7..29.7 in the south
end wall), the Z2 spawn. No legacy hotspot or camera node is on the cove.

## 5. Triangle and draw-call budget

Limits in `check_level.py` (manifest minus props reserve), for Z2, which sees all three chunks:
Mobile 69,000 tris / 64 meshes; Laptop 167,000 / 122; Ultra 370,000 / 216.
Today: Mobile 63,712, Laptop 111,280. With the merged S3 kit and the old call sites, the S3 session
measured Mobile 67,462 and Laptop 132,774 (`s3-outdoor-kit-notes.md`). So Mobile has about 1,500
triangles spare before any of this.

| Item | Mobile | Laptop |
| --- | --- | --- |
| A: slabs, retaining boxes, 2 flights, about 70 m of fence, 2 benches | +1,300 | +2,200 |
| B: heightfield at 0.75 m, edge boulders | +1,400 | +2,600 |
| C: slabs, 2 flights, ruin walls, drums | +900 | +1,800 |
| Cliff House on the A4 facade pieces (spec B2 item 4) | +2,500 | +9,000 |
| Hero rock, rubble, skirts, tufts (A2, A3) | 0 | +7,000 |
| **Added** | **+6,100** | **+22,600** |
| Save: 6 hill trees and the 3 far headland cypresses to `O.tree_far` | -2,100 | -7,500 |
| Save: existing shelf heightfield from 0.5 m to 0.75 m cells | -1,500 | -1,500 |
| Save: `scrub_*` on Mobile from every 4th to every 6th | -600 | 0 |
| Save: `K.bake_settings(max_edge=2.5)` (the bake split also coarsens itself) | about -1,000 | 0 |
| **Net** | **about +900** | **about +13,600** |

Expected after: Mobile about 68,400 (limit 69,000), Laptop about 146,000 (limit 167,000). Do the
savings first and read the real numbers from the build log before adding ground. No new material
kinds, so Mobile meshes rise only by the S3 kit's 1 to 3 (44 now, limit 64).

S3 pieces by area: A uses `O.rock_skirt`, `O.rubble`, `crag_wall(..., hero="auto")` on wall 1304;
B uses `O.boulder(hero="auto")`, `O.rock_scatter`; C uses `O.boulder`, `O.rubble`; the meadow lawn
uses `O.desire_line` from the west gap to the lectern plus `O.grass_tufts(count=120)`; the Cliff
House uses `O.window_module` for the two lit caretaker windows and the facade sheet helpers for
shuttered openings, pilasters every 3.6 m, 0.45 m cornice and 0.9 m parapet. Finish with
`O.paint(water_z=Z_SEA)` as the last line before `K.export_level`.

## 6. Rejected alternative

**One large new area: a trail down the headland's north end to a north cove (about 900 m2).** It
would reach the number in one move, but the north slope is 55 m from the nearest story content, it
needs about 17 m of descent (95 treads) and a new cliff face, and its terrain alone costs about
5,000 Mobile triangles in the chunk that is already 1,500 from its limit. Three small pieces next to
existing routes give two new loops, put new ground in the frames the audit flagged, and cost a third
as much.

## 7. Extension E, only if the full +1,340 m2 is still wanted (+723 m2)

Not recommended without a Mobile budget change (about +5,500 triangles; the integrator would have
to raise 5a1 and 5a2 Mobile `maxVisibleTriangles` from 72,000 to about 78,000, which breaks the
75k tier rule in `docs/06`).

| Piece | Rect | z | Area |
| --- | --- | --- | --- |
| E1 south meadow strip, lawn over the road's blank back | (-58.0, -19.0, -24.0, -10.0) | 12.0 | 306 |
| E2 second trail leg below A, 14 more steps at x -40..-37.6 | (-56.0, 21.0, -22.0, 23.4) plus flight | 6.96 | 93 |
| E3 shelf A seaward widening | (10.0, 40.0, 12.0, 45.5) and (-8.8, 38.3, 8.6, 45.5) | -1.62 | 136 |
| E4 headland lower lookout west of `HEAD_BAY`, 14 steps down | (45.9, 27.4, 51.0, 33.4) plus (57.0, 27.4, 71.0, 31.0) | 12.0 | 81 + 50 |
| E5 gallery upper terrace over the blind arches | (25.5, 8.6, 40.5, 12.1) | 5.7 | 52 |

These are sized, not designed: each needs its own edge and collision pass before building.

## 8. Build steps

Run after each step: `tools/blender/build-level.sh level_5a_lands_end` and
`python3 tools/blender/validate_lands_end.py`. Commit after each step that passes.

1. **Savings first.** Swap the 6 `hill` trees and the 3 `head` trees at x >= 48 to `O.tree_far`;
   shelf heightfield to 0.75 m cells; Mobile scrub to every 6th; `K.bake_settings(max_edge=2.5)`.
   Accept: build passes; Mobile triangles for Z2 at or under 64,500 in the `check: visible from` line.
2. **Zone volumes** as in section 2. Accept: `validate_lands_end.py` prints OK (goals B, C, D).
3. **Area C** (smallest, no terrain change). Accept: build and validate pass; supports
   `ruin_terrace`, `ruin_apron` present; no new coplanar failure.
4. **Area B.** Accept: build and validate pass; `shelf_c*`, `shelf_d*` present; the pipe box closes
   x 34..36 for y 37..50.9.
5. **Area A.** Accept: build and validate pass; both flights reported by the validator
   (12 flights, 126 treads in all after steps 3 to 5); supports of A lie in Z1 only.
6. **Area check in the validator** (spec D10). In `validate_lands_end.py` sum support areas and fail
   under 4,000 m2. Accept: it prints about 4,750 m2.
7. **Walk test.** In `tests/phase4-lands-end.test.ts` add cases with the same capsule stepper the
   file already uses: walk spawn Z1 to `coast_overlook_w` and back by the other flight; walk the
   shore loop (deck, cove breach, terrace, apron, shelf A, breach steps); walk `shelf_c` round the
   pipe to `shelf_d`; then from 12 points on the new outer edges push 6 m outward and assert the
   feet stay on a support of the same zone (no hole, no escape). Accept:
   `npx vitest run tests/phase4-lands-end.test.ts --testTimeout 180000` passes.
8. **Look items** in spec order (B2 items 2, 4, 7, 8, 9, 10), then `O.paint(water_z=Z_SEA)`.
   Accept: `check_level.py` within all three tier budgets.
9. **Stills.** `npm run dev -- --port 5202 --strictPort`, then
   `node docs/qa/geometry-fix/l5a-lands-end/capture.mjs --out after` and
   `python3 docs/qa/geometry-fix/l5a-lands-end/metrics.py before after`. The `x01` to `x08` eye
   points in `capture.mjs` already stand on areas A, B and C as placed here. Accept: night dark
   fraction at or under 0.25 in zone 5a3 and 0.40 in 5a1 and 5a2; day stills show no hot fraction
   above 1 percent.
10. `npm run verify`. Accept: passes.

## 9. Not done in this session

No level script, glb, markers, atmosphere or test file was changed. Only the baseline stills
(`before/`, 49 stills), `capture.mjs`, `metrics.py` and this plan are committed. `metrics.py` has
not been run on the baseline yet. The triangle costs in section 5 are estimates from the S3 cost
table and the current build stats, not measured.
