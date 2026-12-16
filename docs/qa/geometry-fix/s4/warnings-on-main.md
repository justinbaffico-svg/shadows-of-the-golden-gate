# S4 warnings on main

Branch `claude/geo-s4-checks-b4772c`, merged with `main` at the time of the run. Every check is a warning; none fails `npm run verify`, `npm run verify:levels` or `check_level.py`.

D1 columns come from `node scripts/qa-still-metrics.mjs docs/qa/geometry-audit` (the 231 audit stills, taken before the Wave 0 and S1 to S3 fixes, so they overstate what is on `main` now). D2 to D12 come from `python3 tools/blender/check_level.py <levelId>` on the glb and markers on `main`. D9 mobile draw-call headroom also runs in `verify:levels` (10 zone warnings).

| Check | L1_hawthorne_house | L2_presidio | L3_wharf | L4_fort_point | L5a_lands_end | L5b_cliff_house_1907 | L6_palace | L7_alcatraz | Total |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| d1-dark-fraction | 21 | 4 | 15 | 7 | 10 | 16 | 4 | 18 | 95 |
| d1-hot-fraction | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| d1-day-night-parity | 0 | 1 | 1 | 1 | 1 | 1 | 1 | 2 | 8 |
| d2-support | 18 | 190 | 224 | 64 | 76 | 0 | 129 | 32 | 733 |
| d2-pane | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| d3-flat-facade | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| d4-enclosure | 0 | 0 | 1 | 0 | 1 | 0 | 0 | 0 | 2 |
| d5-uv-scale | 9 | 18 | 9 | 11 | 16 | 16 | 1 | 17 | 97 |
| d5-flat-floor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| d6-material | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| d7-open-floor | 1 | 0 | 2 | 1 | 0 | 3 | 1 | 3 | 11 |
| d8-collision-parity | 1 | 0 | 1 | 12 | 0 | 0 | 0 | 3 | 17 |
| d9-headroom | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 1 |
| d10-walkable-area | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| d11-foliage | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| d12-lamp-parity | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| **all** | **50** | **213** | **253** | **96** | **104** | **37** | **136** | **75** | **964** |

## Notes

- d2-support is the noisiest: islands that touch nothing within 2 cm. Many are props that rest on a collision-only solid or on an invisible support; the list names node and position for triage.
- d3-flat-facade finds nothing on `main`: every window pane within 0.05 m of a 4 m2 wall already has a reveal triangle near it. The check is proven by its unit test only.
- d11-foliage counts leaf cards over 0.9 m wide within 2.2 m of a support (Palace and Presidio most) and crown shells above Mobile.
- d12-lamp-parity: the bake flag is not exported to the markers, so every marker light counts as a bake source. Wharf's 128 are mostly string-bulb lights without a lamp mesh.
- Per-warning detail (level, zone, object, message): `docs/qa/geometry-fix/s4/json/<levelId>.json` and `d1-audit.json`.

Regenerate: `python3 tools/blender/check_level.py <levelId> --warnings-json <file>` per level, `node scripts/qa-still-metrics.mjs <dir> --json <file>` for stills.

## Spec numbers reproduced (D1)

Luma is Rec. 709 on the sRGB values. Audit stills: night worst 0.957 (spec 0.95); night median 0.63 (night only) or 0.59 (night plus storm stills), mean 0.57 (spec 0.58); day median 0.064 (spec "about 0.04", not reproduced under any luma weighting tried). `docs/qa/geometry-fix/s1/after` (Palace): 24 stills, day median 0.003, night median 0.05, worst 0.305, zero warnings, 12 stills darker-less than the audit baseline and none darker-more.
