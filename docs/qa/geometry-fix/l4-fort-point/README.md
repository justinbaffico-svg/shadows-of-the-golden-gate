# L4 Fort Point look slice: stills

Spec: `docs/11-geometry-and-look-spec.md` B3 items 4, 5 and 7 to 10 (items 1, 2, 3 and 6 are in `docs/qa/geometry-fix/w0-fort`).

| Folder | What it is |
| --- | --- |
| `before/level_4_fort_point/` | The 32 standard zone stills (`scripts/qa-geometry-captures.mjs`) on current `main`, glb rebuilt from `main` sources |
| `after/level_4_fort_point/` | The same 32 stills after this slice, with a contact sheet per zone |
| `after/extra/` | Close views for the items: `court-door` and `roof-door` (B3-7), `outer-wall` (B3-10 streaks, embrasure reveals, water table), `roof-pier` (B3-9), `hall-grate-night` (B3-5) |
| `before/extra/` | A few of the same views before |
| `l4_capture.mjs` | Shoots the extra views (`node docs/qa/geometry-fix/l4-fort-point/l4_capture.mjs --out <dir>`, port 5203) |

## Dark fraction (share of pixels with luma < 0.10), night stills

| Zone | Still | Before | After | Target |
| --- | --- | --- | --- | --- |
| 4a courtyard | 07-wide | 0.007 | 0.005 | 0.40 |
| 4a courtyard | 08-sight-a | 0.074 | 0.054 | 0.40 |
| 4b magazine (enclosed) | 07-wide | 0.035 | 0.029 | 0.25 |
| 4b magazine (enclosed) | 08-sight-a | 0.013 | 0.006 | 0.25 |
| 4c roof | 07-wide | 0.378 | 0.292 | 0.40 |
| 4c roof | 08-sight-a | 0.400 | 0.297 | 0.40 |
| 4d gallery (enclosed) | 07-wide | 0.007 | 0.007 | 0.25 |
| 4d gallery (enclosed) | 08-sight-a | 0.000 | 0.000 | 0.25 |

`node scripts/qa-still-metrics.mjs docs/qa/geometry-fix/l4-fort-point/after`: 32 stills, 0 warnings, worst 0.297 (before: 1 warning, worst 0.400).

The audit numbers in the spec (4a 0.51, 4b 0.93, 4c 0.72) were taken before S1 landed; the lamp bake and shared night floor already carried most of the gain. This slice adds `NIGHT_FLOOR.outdoor` to the night look (the 4c sky and bluff were the last dark area) and makes the magazine the same by day and night.
