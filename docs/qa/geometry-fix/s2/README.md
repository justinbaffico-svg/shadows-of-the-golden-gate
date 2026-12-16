# S2 surface materials: proof stills

Slice S2 of `docs/11-geometry-and-look-spec.md` (A2 materials note, A4 `siding`). Code: `src/scenes/shared/texture-gen.ts`, `src/scenes/shared/materials.tsx`, tests in `src/scenes/shared/shared.test.ts`.

These are runtime textures, so no level was rebuilt. Scope was cut to fit a usage window: one before and after pair per texture, Laptop tier, day.

## What changed

| Kind | Before | After |
| --- | --- | --- |
| `concrete` | 2 m tile, per-cell hash pits and bilinear value noise that read as 4 to 6 cm squares | 1 m tile (512 px per metre on Laptop and Ultra, 256 on Mobile), warped fine aggregate, soft pits |
| `paintedTimber` | 0.15 m groove grid, read as square tile on long walls | Smooth paint film, faint brush and grain, no grooves. Boarded walls should use `siding` |
| `redBrick` | 4 x 8 bricks on 0.9 x 0.6 m, saturated red | 6 x 12 running bond on 1.29 x 0.9 m (0.215 x 0.075 m brick), face mean `8a4a3c`, 15 percent per-brick variation |
| `rustedSteel` | 1.5 m tile, thresholded value noise showed 8 to 10 cm blocks | 1 m tile, warped feathered rust blooms and drips |
| `siding` (new) | none | Horizontal laps at 0.15 m, 2.4 m boards with staggered butt joints, tile 2.4 x 1.2 m, default tint `8a9a8a` |
| Cutout normal | Back faces of double-sided cutouts used the flipped normal | `normal *= faceDirection` under `DOUBLE_SIDED` before the bend toward world up (S3 README item 3) |

## Stills

Same eye and look as the audit stills (`docs/qa/geometry-audit/shots.json`). `before/` and `after/` hold the same file names.

| Texture | File (in `before/` and `after/`) | Audit still it repeats |
| --- | --- | --- |
| `concrete` | `concrete-2c-bunker-02-sight-a-day.jpg` | `level_2_presidio/2c_plotting_bunker-02-sight-a-day.jpg` |
| `paintedTimber` | `paintedTimber-3b-boardwalk-05-junction-day.jpg` | `level_3_wharf/3b_pier43_boardwalk-05-junction-day.jpg` |
| `redBrick` | `redBrick-4a-courtyard-06-door-day.jpg` | `level_4_fort_point/4a_fort_courtyard-06-door-day.jpg` |
| `rustedSteel` | `rustedSteel-5a2-baths-06-door-day.jpg` | `level_5a_lands_end/5a2_sutro_baths_ruins-06-door-day.jpg` |
| Cutout normal | `cutout-6-palace-07-wide-night.jpg` | `level_6_palace`, 07-wide night |
| `siding` | `after/siding-preview-paintedTimber-3b-boardwalk-05-junction-day.jpg`, `after/siding-preview-paintedTimber-3a-turnaround-02-sight-a-day.jpg` | Wharf sheds, with the `paintedTimber` slot served by the siding function for that page only |

Notes on reading them:

- The Fort Point brick still shows two brick sizes on adjacent faces. That is the level glb's UVs (not yet rebuilt with world-scale UVs), not the texture.
- The Wharf sheds still carry thin white lines from the level's own lap geometry.
- The cutout pair differs only inside a small region around the tree crowns (mean pixel difference 0.34 of 255); nothing reads worse.

## How to re-shoot

```bash
npm run dev -- --host 127.0.0.1 --port 5209 --strictPort
```

```bash
node docs/qa/geometry-fix/s2/s2_capture.mjs --out docs/qa/geometry-fix/s2/after
```

Options: `--quick` (first variant only), `--only <a,b>` (name substrings), `--siding-preview` (serve `paintedTimber` with the siding function), `--no-cutout-fix` (serve the old cutout normal, for a before still). Without `--quick` each view is shot at day and night on Laptop, and the main views at day on Mobile.

## Load cost

`npx tsx docs/qa/geometry-fix/s2/s2_bench.ts`, output in `bench-before.txt` and `bench-after.txt`. Texture sizes per tier are unchanged (256 px Mobile, 512 px Laptop and Ultra), so GPU memory per kind is unchanged; the library grows by one kind (`siding`), which is only generated and uploaded in a level that uses it.

| | Before | After |
| --- | --- | --- |
| Mobile, 4 S2 kinds, generation | 33 ms | about 43 ms (plus 5 ms for `siding` where used) |
| Laptop, 4 S2 kinds, generation | 107 ms | about 163 ms (plus 18 ms for `siding` where used) |
| Memory per kind | 0.67 MB Mobile, 4.00 MB Laptop | same |

Not done: an in-browser Mobile memory and load-time measurement (the numbers above are a CPU bench and computed texture sizes).

## Left to do

1. Night and Mobile stills for the four textures, and the 1 m and 15 m reads on two more levels (`s2_capture.mjs` without `--quick` shoots all of them).
2. `concreteBoard` (board-form concrete variant from the A2 note) is not built.
3. `sootBrick` still uses the old 4 x 8 coursing on a 0.9 x 0.6 m tile; it no longer matches `redBrick` brick size.
4. The old `concrete` in `surfaces-outdoor.ts` and `rustedSteel` in `surfaces-furnishing.ts` are now unused and can be deleted.

## Changes needed in files S2 does not own

1. `tools/blender/sotgg_kit.py`: add `"siding": ("8a9a8a", 0.62, 0.0)` to `PBR_KINDS`, so `O.siding_kind()` returns `siding`.
2. Level scripts: timber shed and house bodies move from `paintedTimber` to `siding` (B1 item 2, B8 item 3). `paintedTimber` no longer draws boards.
3. `redBrick` tile is now 1.29 x 0.9 m. Any level that sized brick geometry to the old 0.9 x 0.6 m tile should use 0.215 m bricks and 0.075 m courses; `fort_point_parts.py` palette tint moves to `8a4a3c` (B3 item 4).
4. `tools/blender/sotgg_outdoor.py`: set `GROUND_CARD_BEND = True` now that the cutout normal fix is in.
