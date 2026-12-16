# C4 warnings after integration

Branch `worktree-agent-aa3202395a542b242`, run after the C4 rebuild of all eight levels. "A to B" is the count on `main` (f511136) to the count on this branch.

- D2 to D12: `python3 tools/blender/check_level.py <levelId> --warnings-json docs/qa/geometry-fix/c4/json/<levelId>.json`. The "before" column is the same command run on a clean export of `main` (not the older S4 table, which predates the level look merges: it showed d11-foliage at 0 and Presidio d9 at 0).
- D1: `node scripts/qa-still-metrics.mjs docs/qa/geometry-fix/c4/after --json docs/qa/geometry-fix/c4/json/d1-after.json` on the 231 stills shot with `scripts/qa-geometry-captures.mjs` (Laptop tier). The "before" column is the audit stills from S4 (`docs/qa/geometry-fix/s4/json/d1-audit.json`): there is no full set of stills from `main` after the look merges. The level builders' own before and after stills show the same figures as this run for the zones they touched.
- D9 also counts 10 Mobile draw-call warnings in `npm run verify:levels` (zones within 8 draws of their cap); those are not in this table.

| Check | L1_hawthorne_house | L2_presidio | L3_wharf | L4_fort_point | L5a_lands_end | L5b_cliff_1907 | L6_palace | L7_alcatraz | Total |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| d1-dark-fraction | 21 to 2 | 4 to 0 | 15 to 3 | 7 to 0 | 10 to 0 | 16 to 0 | 4 to 0 | 18 to 1 | 95 to 6 |
| d1-hot-fraction | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 to 0 |
| d1-day-night-parity | 0 to 1 | 1 to 0 | 1 to 1 | 1 to 0 | 1 to 0 | 1 to 0 | 1 to 0 | 2 to 0 | 8 to 2 |
| d2-support | 15 to 15 | 188 to 188 | 219 to 219 | 55 to 55 | 105 to 108 | 0 | 101 to 101 | 21 to 21 | 704 to 707 |
| d2-pane | 12 to 12 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 to 12 |
| d3-flat-facade | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 to 0 |
| d4-enclosure | 0 to 1 | 0 | 0 to 1 | 0 | 0 to 1 | 0 | 0 | 0 | 0 to 3 |
| d5-uv-scale | 9 to 10 | 18 to 18 | 9 to 9 | 5 to 5 | 16 to 16 | 15 to 15 | 1 to 1 | 18 to 18 | 91 to 92 |
| d5-flat-floor | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 to 0 |
| d6-material | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 to 0 |
| d7-open-floor | 1 to 1 | 0 | 1 to 1 | 1 to 1 | 0 | 2 to 3 | 0 to 1 | 2 to 3 | 7 to 10 |
| d8-collision-parity | 0 | 0 | 1 to 1 | 5 to 5 | 0 | 0 | 0 | 3 to 3 | 9 to 9 |
| d9-headroom | 1 to 0 | 1 to 0 | 0 | 0 | 0 | 1 to 0 | 1 to 1 | 1 to 0 | 5 to 1 |
| d10-walkable-area | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 to 0 |
| d11-foliage | 0 | 147 to 96 | 1 to 1 | 12 to 9 | 138 to 110 | 17 to 12 | 145 to 44 | 114 to 113 | 574 to 385 |
| d12-lamp-parity | 7 to 7 | 0 | 93 to 93 | 0 | 10 to 10 | 7 to 7 | 8 to 8 | 9 to 9 | 134 to 134 |
| **all** | **66 to 49** | **359 to 302** | **340 to 329** | **86 to 75** | **280 to 245** | **59 to 37** | **261 to 156** | **188 to 168** | **1639 to 1361** |


## Checks now errors

| Check | Switch | Why it is safe |
| --- | --- | --- |
| d3-flat-facade | `CHECK_SEVERITY` in `tools/blender/check_level.py` | 0 on every level before and after |
| d5-flat-floor | same | 0 on every level |
| d6-material | same | 0 on every level |
| d10-walkable-area | same | 0 on every level (Lands End area target met in `validate_lands_end.py`) |

`d1-hot-fraction` is also at zero everywhere, but D1 has one switch (`STRICT_D1` in `scripts/qa-still-metrics.mjs`) for dark fraction, hot fraction and day-night parity, and dark fraction still warns, so D1 stays a warning.

## Checks that still warn, by level, with the likely cause

| Check | Levels (count) | Likely cause |
| --- | --- | --- |
| d1-dark-fraction (6) | L1 1a parlor 05-junction-day 0.30 and 1d cellar 08-sight-a-night 0.25; L3 3c arcade 03-sight-b-day 0.27 and 05-junction-day 0.29, 3d chandlery 05-junction-day 0.31; L7 7a powerhouse 04-cross-night 0.47 | Close junction stills facing a dark wall or floor, and the Alcatraz powerhouse cross view at night. The bake and lamp lights do not reach the far corners of these rooms. The same values appear in the level builders' own after stills, so nothing in C4 changed them. Every other still is within its target (worst night still outside those six: 0.33 on an outdoor zone, target 0.40); day median 0.010, night median 0.049 |
| d1-day-night-parity (2) | L1 1d cellar (day 0.08, night 0.15), L3 3e sheave vault (day 0.03, night 0.11) | These zones have no sky but their night look still lights them differently from day |
| d2-support (707) | all except L5b | Props resting on collision-only solids or invisible supports (the island test is geometric), and long bars (rails, string-light wire) with spans over 1.6 m. L5a rose from 105 to 108 because the new ground carries more small props |
| d2-pane (12) | L1 | Far-house bay panes on the canted block across the street are 24 degrees off the wall by design (one lit pane per canted face) |
| d4-enclosure (3) | L1 1d cellar (485 of 3000 rays hit a back face), L3 3e sheave vault (249 sky-leak rays), L5a 5a3 cave (6 leaks, 429 back-face hits) | Back-face hits are single-sided faces seen from behind (coffered ceilings, door leaves); the vault leak is the open shaft to the street. All three were 0 on the main run of this check but the check samples rays, and the Wharf and Lands End scripts changed |
| d5-uv-scale (92) | all | Rotated or sloped faces and hand-set UVs (rail caps, stair stringers) whose UV density is off 1 per metre |
| d7-open-floor (10) | L1, L3, L4, L5b, L6, L7 | Large rooms with no furniture solid in the middle (arcade, powder magazine, parlor lawn side, powerhouse) |
| d8-collision-parity (9) | L3, L4, L7 | Small visible props (crates, kegs, benches) with no solid; the check wants a solid for anything over 0.5 m tall and 0.3 m wide |
| d9-headroom (1) | L6 6b rotunda | Mobile sees 63 of 70 draws (8 must stay free). Fixing it means dropping a material from the rotunda, which is a look change |
| d11-foliage (385) | L2, L3, L4, L5a, L5b, L6, L7 | Tree and shrub leaf cards measure over 0.9 m because the island bounding box of a bent, tilted 0.9 m card is wider than the card; and the checker counts cards within 2.2 m of any support level, including rooftop supports. The shrub size bug is fixed (Presidio 147 to 96, Palace 145 to 44) |
| d12-lamp-parity (134) | L1, L3, L5a, L5b, L6, L7 | The bake flag is not exported to the markers, so every marker light counts as a bake source; Wharf string bulbs have no lamp mesh |
