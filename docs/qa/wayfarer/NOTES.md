# Wayfarer vehicle: QA notes

Design and contract: `docs/13-wayfarer-vehicle-design.md`. Date: 2026-11-17.

## What changed

| File | Change |
| --- | --- |
| `tools/blender/sotgg_vehicles.py` | New shared module: `wayfarer(T, at, yaw, glow=None, look=None)`, `_p_loft()`, `half_section()`, `Body` (surface sampling for details on the loft). |
| `tools/blender/levels/level_6_palace.py` | Kerb van replaced by the Wayfarer at blender (4.2, -14.25), new chunk `kerb` seen from 6a. |
| `tools/blender/levels/palace_parts.py` | `autonomous_van` removed (its one caller switched). |
| `src/scenes/shared/texture-gen.ts`, `tools/blender/sotgg_kit.py` (`PBR_KINDS`), `tools/blender/README.md`, `src/scenes/shared/shared.test.ts` | New PBR kind `carPaint` (roughness 0.30, metal 0, near-flat albedo with a faint orange peel), added the way `siding` was. `src/levels/materials.ts` derives its kind list from `SURFACE_KINDS`, so it needed no edit. |
| `public/assets/levels/level_6_palace.glb`, `src/levels/data/level_6_palace.markers.json` | Rebuilt with `tools/blender/build-level.sh level_6_palace`. `src/data/zone-props-reserve.json` regenerated: unchanged. |

## Shape: how it got there

Stills of each pass are in `iterations/` (top row Mobile, bottom row Laptop; side, front 3/4, rear 3/4, top).

1. `it1-sheet.jpg`: first loft. Read as a car already, but 1,898 Mobile triangles, a vertical flat nose, an upright tail, a heavy black fascia wrapping both ends and milky windows (kit glass).
2. `it2-sheet.jpg`: nose and tail rake (a smooth space warp rolls the top of the nose back 0.10 m and leans the top of the tail 0.09 m forward), fascia only ahead of x = 2.15 and behind x = -2.15, glass made glossy black paint, hidden faces dropped (body top under the glasshouse, underside away from the arches), two-band tyres. 1,474 Mobile.
3. `it3-sheet.jpg`: rounder header (glass station at x = -0.08), arch stations re-spaced (dx 0.42, 0.27, 0). 1,490 Mobile.
4. Final (`car-*.jpg`): ridge door seams, raised roundel layers, one-material body.

Compared with the proportions table (docs/13 section 2), not with the first attempt: length 4.68 m (nose 2.36 to tail -2.32, the pinch stations add 25 mm each end), width 1.90 m at the body, 1.93 m at the rear haunch, roof peak 1.565 m at x = -0.33, dome top 1.86 m, wheelbase 2.99 m, wheel radius 0.37, track 1.64, sill 0.20 m, windscreen base 0.545 m behind the front axle.

## Acceptance

| # | Result |
| --- | --- |
| V1 | `car-{mobile,laptop}-{side,front34,rear34,top}.jpg` (EEVEE, `render_wayfarer.py`). Roof centre line as lofted (`car-tris.json` `roof_profile`): 1.05 at the cowl, 1.504 at the header, peak 1.565 at x = -0.33, 1.546 at -0.85, 1.507 at -1.40, 1.42 at the spoiler, rear glass falling at 40.9 degrees to 1.16 at x = -2.16. Longest run with slope under 2 percent: 0.0 m (no flat run). The tail leans forward above z = 0.62 (rake), no vertical tail. |
| V2 | Top view: nose and tail corners rounded (plan half-width 0.55 at the nose tip and 0.40 at the pinch, 0.62 and 0.46 at the tail); roof 1.28 m wide against a 1.90 m body (tumblehome 0.84 to 0.64 per side). |
| V3 | Triangles per car: Mobile 1,490 (limit 1,500); Laptop and Ultra 2,662 total, Laptop adds 1,172 (limit 2,500). `check_level.py level_6_palace` passes, no new errors; `verify:levels`, `verify:gpu` pass (see below). |
| V4 | `ingame-after-palace-*`: day and night at 15 m (front and rear three-quarter) and 7 m, Laptop, plus one Mobile day still. At night the headlamps, cyan running light, tail bar, cyan dome ring and roundel all glow. Before stills of the old van: `ingame-before-palace-*`. |
| V5 | No lettering, badge or plate text: plates are blank charcoal rectangles, the only mark is the compass-rose roundel (geometry). |

Contact sheet: `contact-sheet.jpg` (rows: car alone Mobile, car alone Laptop, before, after, after).

## Placements

| Place | Text | Space and budget | Decision |
| --- | --- | --- | --- |
| Palace kerb, zone 6a | `act4_bark_lagoon_wayfarer_dropoff`: "Three silent ... EVs lined up nose-to-tail" (standing). | North lane kerb, 8 m lane, car 0.3 m off the kerb clear of the promenade, the two pick-up sign posts and their solids. Mobile: 6a sees 68,478 of 69,000; 6b 68,780 of 69,000. | Replaced the van with one Wayfarer. Only one fits: three cars would cost 4,470 Mobile triangles in 6a, which has about 2,000 to spare. |
| Lands End terrace kerb, zone 5a1 | `bark_act3_2026_terrace_wayfarer_dropoff`: "cruisers glide through the mist" (moving). | Road y -19 to -10 with the kerb at y = -10 and the drop-off kiosk: room for a car. 5a1 Mobile 63,707 of 69,000, so a car would fit. | Not added: the text has cars gliding past, none standing. |
| Wharf cable turnaround, zone 3a | `act2_bark_turnaround_wayfarer_stall` at `hotspot_3a_hyde_street_crossing`: "Another silent white ... EV gliding past the cable-car slot" (moving). | 3a Mobile 46,896 of 69,000: budget fits. | Not added: the car glides past; a parked car at the crossing would contradict the line. |
| Hawthorne street outside 714, zones 1a to 1c | `act1` inspection bark (`bark_1a_front_stoop_no_transit_pass`); player decision adds a waiting curbside Wayfarer on Steiner Street as the travel point. | Curb y = 14.25 (Blender; three z = -14.25), 0.29 m off the y = 13.0 kerb by the front gate (`robotaxi` collision solid, hotspot `hotspot_1a_wayfarer_curb` opening Transit Map with `item_sf_clipper_transit_pass`). Before: Mobile 1a 61,984/61, 1b 61,976/60, 1c 62,262/64; Laptop 143,282 (1a/1b) / 143,568 (1c), 109 level meshes. | Added on Laptop and Ultra (`with laptop_only():`, `robotaxi` in `mobileOmitSolids`) with `shared_material_chunks` sharing `emissive:ffc98a` into `house`. After: Mobile 0 car tris (61,984/58, 61,976/57, 62,262/61 draws); Laptop 146,055 / 146,055 / 146,341 tris, 106 level meshes; Ultra 169,947 / 169,947 / 170,233 zone tris (187,155 level tris / 138 meshes). |

## Decisions and deviations from docs/13

- Paint: the new `carPaint` kind. The glass is the same paint darkened by vertex colour (glossy black), not the kit `glass`: the kit glass is a pale pane at 0.22 to 0.28 opacity, which over a car with no cabin reads grey or see-through. No glass skin on Laptop for the same reason.
- Charcoal parts (tyres, liners, sill, fascias, housings) default to the paint darkened by vertex colour, so they are glossy rather than matte. Reason: 6a had exactly one Mobile draw call left once the van went (`verify:gpu` counts 70 of 70), so on Mobile the whole body is one material. `look={V.TRIM: ("linen", "2b2d30")}` gives matte charcoal where a zone has draw calls to spare.
- Emissive parts go to a `glow` Tiered. The Palace keeps it in the `grounds` chunk on emissive tints that chunk already draws (warm white `f2e8c8`, sign cyan `3ad8e8`, terracotta `c8643c` for the tail bar), so the car adds 0 draw calls there and 60 Mobile triangles to 6b. The tail bar therefore reads orange-red at the Palace, not the `d8262a` red of the default look.
- The car body is in its own chunk `kerb`, seen from 6a only: 6b had 8 Mobile triangles to spare. Standing in 6b the body is not drawn (the nearest 6b support is about 24 m away, behind the colonnade and hedges); its lamps still are.
- Tiers add up in this kit (Mobile geometry shows on every tier), so the lofted body has one resolution: 10 points per half section on every tier (docs/13 asks for 10 on Laptop and allows 6 on Mobile). C-pillars show on Mobile too because they are material zones of the glasshouse loft and cost nothing.
- Wheel arches are cut into the loft stations themselves (the section underside follows the arch), so there is no separate liner disc in front of the tyre. The arch edge is a dark band (crossover cladding look); the liner ceiling is the loft underside; dark wells stand inside the wheels. Laptop adds a body-colour lip flare.
- Door seams are low ridges whose faces lean 50 degrees off the door, and the roundel disc stands 10 mm proud with the rose 9 mm above it: `check_level.py` fails coplanar layers closer than 8 mm.
- Corner pods sit 35 mm outside the surface at the docs/13 stations so they read; the tail pod lies on the deck edge looking aft.
- No lights were added: lamps and rings are emissive materials only.

## Checks

| Check | Result |
| --- | --- |
| `check_level.py level_6_palace` warnings before | 156: d11-foliage 44, d12-lamp-parity 8, d2-support 101, d5-uv-scale 1, d7-open-floor 1, d9-headroom 1 |
| `check_level.py level_6_palace` warnings after | 155: d11-foliage 44, d12-lamp-parity 8, d2-support 101, d5-uv-scale 1, d7-open-floor 1 (the 6b d9 draw headroom warning is gone: 62 draws, was 63). No warning names a car node. Errors: none. |
| Visible budgets after | 6a Mobile 68,478 tris / 56 meshes, Laptop 161,328 / 89; 6b Mobile 68,780 / 62, Laptop 160,966 / 96; 6c unchanged. |
| `validate_palace.py` | OK |
| `npm run typecheck`, `npm run verify:levels`, `npm run verify:gpu`, full `npx vitest run --testTimeout 180000`, `npm run build` | pass (final run before the last commit) |

Other levels were not rebuilt (no placement), so their glb and markers are unchanged.

## Reproduce

```
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
    --python docs/qa/wayfarer/render_wayfarer.py -- --tag car        # car alone, both tiers, car-tris.json
tools/blender/build-level.sh level_6_palace
npx vite --port 5291 --strictPort                                   # then, in another terminal:
node docs/qa/wayfarer/capture-wayfarer.mjs --set after --url http://localhost:5291
python3 docs/qa/wayfarer/contact_sheet.py
```
