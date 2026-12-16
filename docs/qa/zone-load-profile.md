# Continuous-level zone load profile

Measured on November 15, 2026 on an Apple M4 Max using Node 26.3.0 and Vitest 5.1.0. The baseline is `41bb7fc`. All 29 registered zones in that revision belong to continuous levels.

## What stalled

The reachability query `walkComponentAt` accounted for 12,050 ms of the 12,083 ms summed baseline zone medians (99.7%). Each fresh world makes it build and label a lattice of supported capsule poses. CPU sampling over two additional passes attributed 60.7% of sampled time to `solidDistance` and another 8.1% directly to its caller `capsuleSolidClearance`. `edgeDistance` accounted for 10.3% and `patchDistance` for 5.6%. Compilation took 0.14–3.29 ms per zone. The placement query and both camera audits together took under 0.45 ms in every zone.

## Changes measured in order

| Change applied | Sum of 29 zone medians (ms) | Speedup vs. baseline |
| --- | ---: | ---: |
| Baseline | 12,082.99 | 1.00× |
| Skip exact solid distances when one axis proves clearance | 3,542.27 | 3.41× |
| Apply the same bound to the projected edge offset | 2,404.68 | 5.02× |
| Skip out-of-reach support patches and stop at the existing tie limit | 2,095.13 | 5.77× |
| Reuse solid candidates across each lattice column | 1,578.40 | 7.66× |
| Reuse support and riser candidates across each lattice column | 952.24 | 12.69× |

The remaining candidates use the original projection, distance, tolerance, and support tie rules. A column uses the same X coordinate and capsule for every probe. The column lists preserve authored order and are local to one lattice build. The existing reachability cache uses the compiled `CollisionWorld` object as the weak key and the support group as the inner key. When doors or graphics tiers change the collision geometry, `setNavigation` compiles a new world. The next reachability query for that world builds a new lattice.

## Node timings by phase

| Phase | Baseline, sum of medians (ms) | Final, sum of medians (ms) |
| --- | ---: | ---: |
| Whole zone setup | 12,082.99 | 952.24 |
| Collision compilation | 25.56 | 24.50 |
| Reachability and lattice build | 12,050.04 | 920.21 |
| Nearest safe spawn | 0.73 | 0.47 |
| Usable camera nodes | 2.48 | 2.33 |
| Hotspot sight lines | 2.53 | 2.36 |

## Per-zone timings

Each cell reports the median of five fresh-world loads after one untimed pass to warm the JavaScript code. The timed entry point was `DualNavController.loadZone(zone, { mode: "free" })` with the runtime’s `trust-authored-shot` policy and the default capsule and viewport. Each load recompiled the world and rebuilt its reachability lattice. In Node, `performance.now()` wrapped the entry point and the five phases listed above. These measurements cover synchronous controller setup and exclude asset loading, rendering, and the rest of the game loop.

Chromium 159.0.8154.6 ran the same loop on its main thread using a blank Vite page and the shipped scene registry. Browser timings cover the whole entry point. Node supplies the phase breakdown.

| Zone | Node setup, before → after (ms) | Node lattice, before → after (ms) | Chromium setup, before → after (ms) | Chromium speedup |
| --- | ---: | ---: | ---: | ---: |
| `zone_1a_parlor` | 470.41 → 29.47 | 469.06 → 28.36 | 430.1 → 25.2 | 17.07× |
| `zone_1b_turret_library` | 469.89 → 28.80 | 469.00 → 27.95 | 431.1 → 24.0 | 17.96× |
| `zone_1c_guest_bedroom` | 470.52 → 29.34 | 469.63 → 28.40 | 429.6 → 24.3 | 17.68× |
| `zone_1d_cellar_workshop` | 473.10 → 29.55 | 472.19 → 28.75 | 432.9 → 24.2 | 17.89× |
| `zone_1e_hidden_staircase` | 469.28 → 28.67 | 468.31 → 27.84 | 429.1 → 24.3 | 17.66× |
| `zone_2a_military_archive` | 465.51 → 35.29 | 464.81 → 34.66 | 425.4 → 30.9 | 13.77× |
| `zone_2b_battery_overlook` | 463.81 → 34.00 | 463.17 → 33.35 | 426.7 → 29.7 | 14.37× |
| `zone_2c_plotting_bunker` | 468.21 → 35.64 | 467.57 → 35.06 | 426.2 → 29.3 | 14.55× |
| `zone_3a_cable_turnaround` | 341.29 → 23.16 | 340.80 → 22.69 | 313.0 → 18.3 | 17.10× |
| `zone_3b_pier43_boardwalk` | 345.10 → 23.42 | 344.52 → 22.92 | 314.1 → 18.3 | 17.16× |
| `zone_3c_penny_arcade` | 341.22 → 23.86 | 340.70 → 23.42 | 310.4 → 18.4 | 16.87× |
| `zone_3d_chandlery_office` | 344.60 → 23.94 | 344.09 → 23.45 | 312.7 → 18.2 | 17.18× |
| `zone_3e_cable_sheave_vault` | 342.31 → 23.54 | 341.79 → 23.05 | 314.2 → 18.4 | 17.08× |
| `zone_4a_fort_courtyard` | 396.99 → 45.60 | 395.97 → 44.65 | 367.2 → 39.1 | 9.39× |
| `zone_4b_powder_magazine` | 396.23 → 46.55 | 395.12 → 45.57 | 369.1 → 38.1 | 9.69× |
| `zone_4c_barbette_roof` | 394.34 → 46.15 | 393.35 → 45.17 | 369.0 → 37.9 | 9.74× |
| `zone_4d_counterscarp_gallery` | 395.37 → 46.62 | 394.37 → 45.71 | 367.7 → 36.6 | 10.05× |
| `zone_5a1_lands_end_terrace` | 399.53 → 39.82 | 396.10 → 36.34 | 362.0 → 35.6 | 10.17× |
| `zone_5a2_sutro_baths_ruins` | 399.21 → 39.88 | 395.62 → 36.21 | 364.2 → 35.6 | 10.23× |
| `zone_5a3_basalt_sea_cave` | 403.39 → 39.41 | 399.92 → 35.95 | 362.7 → 36.4 | 9.96× |
| `zone_5b1_1907_ocean_parlor` | 776.01 → 50.55 | 774.68 → 49.39 | 715.4 → 48.7 | 14.69× |
| `zone_5b2_1907_camera_obscura` | 781.85 → 51.02 | 780.81 → 49.76 | 722.0 → 48.8 | 14.80× |
| `zone_5b3_1907_edison_dynamo` | 787.22 → 50.87 | 786.21 → 49.56 | 723.3 → 48.6 | 14.88× |
| `zone_6a_lagoon_pavilion` | 315.23 → 18.74 | 314.85 → 18.38 | 283.8 → 15.4 | 18.43× |
| `zone_6b_whispering_rotunda` | 310.21 → 19.06 | 309.74 → 18.67 | 286.9 → 15.2 | 18.87× |
| `zone_6c_sub_plinth_chamber` | 312.83 → 18.46 | 312.53 → 18.19 | 286.7 → 15.2 | 18.86× |
| `zone_7a_alcatraz_powerhouse` | 181.26 → 23.58 | 179.97 → 22.06 | 165.1 → 19.3 | 8.55× |
| `zone_7b_cellhouse_broadway` | 182.27 → 23.57 | 181.06 → 22.28 | 166.2 → 19.0 | 8.75× |
| `zone_7c_brick_citadel_vault` | 185.78 → 23.68 | 184.08 → 22.46 | 164.2 → 18.9 | 8.69× |

Every zone improved by 7.69× to 16.95× in Node. Chromium improved by 8.55× to 18.87×.

## Behavior and integration

The regression snapshot was recorded before the optimization. It compares the exact spawn feet, support and eye position, initial mode and node, all usable Classic nodes, ordered diagnostics, and hotspot sight-line exemptions. The test probes Classic usability through the save restore API.

Run the snapshot and the 20-second all-zones integration test with the following commands.

```sh
npm test -- tests/phase6-zone-load.test.ts
npm test -- tests/step3a-integration.test.ts -t 'opens every one'
```

The isolated all-zones integration test took 1.33 s with the restored 20 s limit. Including Vitest startup and imports, the isolated run took 1.85 s after the change and 14.94 s at baseline.

`npm run verify` passed all 1,019 tests. `npm run verify:gpu`, `npm run verify:levels`, and `npm run build` also passed.
