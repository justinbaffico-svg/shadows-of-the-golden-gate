# Playthrough coverage

Build under test a39d3d1. Browser actions started normal cases at the title. The driver read the live case and camera for targeting. The mobile puzzle lab used its own temporary case.

A yes links to a still, names a numbered tile on a contact sheet, or marks a click in a journal. A zone visit records the location reported by the game in play. A cinematic can show the same space before the player enters it. The household bedroom is recorded separately from the camera issue on arrival.

Captions were checked by comparing active voice line IDs with the dialogue or cinematic line ID. The journals distinguish recorded voice from subtitle fallback where a voice start was observed. Frame timing flags a sequence of at least five animation frames over 50 ms. Subjective audio mix, controller feel and physical phone behavior were outside these browser measurements.

- Amateur Classic reached the [end credits](captures/classic-powerhouse-122-credits-end.webp). 27/29 zones entered, 22/24 puzzle panels opened, 73/383 hotspot clicks confirmed.
- Master Free Roam reached the [end credits](captures/free-cellhouse-threshold-028-credits-end.webp). 27/29 zones entered, 22/24 puzzle panels opened, 74/383 hotspot clicks confirmed.

The Classic route skipped the Counterscarp Gallery after reading the blueprint granted its ring, and skipped the Sub-Plinth Chamber after the plinth dialogue advanced the theft. The findings table records both sequences. The hotspot table lists targets confirmed during these routes and identifies the remaining interactions.

- [classic-continues journal](classic-continues.json). Stopped at Puzzle 10 remained open after its solution inputs. Last case zone `zone_4b_powder_magazine`. 28/61 story beats, 9/24 puzzles.
- [classic-doors journal](classic-doors.json). Stopped at Could not select hotspot_1c_dialogue_guest_bedroom_basecamp. Last case zone `zone_1c_guest_bedroom`. 3/61 story beats, 0/24 puzzles.
- [classic-escape journal](classic-escape.json). Stopped at DAG beat remained pending: act3_phone_subpoena_wayfarer_lidar. Last case zone `zone_1c_guest_bedroom`. 38/61 story beats, 14/24 puzzles.
- [classic-post-subpoena journal](classic-post-subpoena.json). Stopped at Puzzle 21 remained open after its solution inputs. Last case zone `zone_3d_chandlery_office`. 46/61 story beats, 16/24 puzzles.
- [classic-powerhouse journal](classic-powerhouse.json). Reached credits and returned to the title, where an older recorder failed to read the unmounted viewport. Last case zone `zone_1a_parlor`. 61/61 story beats, 24/24 puzzles.
- [classic-safe journal](classic-safe.json). Stopped at Puzzle 06 remained open after its solution inputs. Last case zone `zone_7a_alcatraz_powerhouse`. 56/61 story beats, 22/24 puzzles.
- [classic journal](classic.json). Stopped at Could not select hotspot_1a_dialogue_smashed_case_deduction. Last case zone `zone_1a_parlor`. 2/61 story beats, 0/24 puzzles.
- [free-cellar-lane journal](free-cellar-lane.json). Stopped at Could not select hotspot_1d_to_1a_parlor. Last case zone `zone_1d_cellar_workshop`. 10/61 story beats, 2/24 puzzles.
- [free-cellar-return journal](free-cellar-return.json). Stopped at Could not traverse hotspot_3a_to_3e_sheave_vault. Last case zone `zone_3a_cable_turnaround`. 22/61 story beats, 6/24 puzzles.
- [free-cellhouse-forecourt journal](free-cellhouse-forecourt.json). Stopped at Could not traverse hotspot_7a_transition_cellhouse_broadway. Last case zone `zone_7a_alcatraz_powerhouse`. 57/61 story beats, 23/24 puzzles.
- [free-cellhouse-retry journal](free-cellhouse-retry.json). Stopped at Could not traverse hotspot_7a_transition_cellhouse_broadway. Last case zone `zone_7a_alcatraz_powerhouse`. 57/61 story beats, 23/24 puzzles.
- [free-cellhouse-threshold journal](free-cellhouse-threshold.json). Reached credits. Last case zone `zone_1a_parlor`. 61/61 story beats, 24/24 puzzles.
- [free-cellhouse journal](free-cellhouse.json). Stopped at Could not traverse hotspot_7a_transition_cellhouse_broadway. Last case zone `zone_7a_alcatraz_powerhouse`. 57/61 story beats, 23/24 puzzles.
- [free-east-tower journal](free-east-tower.json). Stopped at Could not traverse hotspot_7a_transition_cellhouse_broadway. Last case zone `zone_7a_alcatraz_powerhouse`. 57/61 story beats, 23/24 puzzles.
- [free-hatch journal](free-hatch.json). Stopped at Could not traverse hotspot_4a_transition_to_4c_barbette_roof. Last case zone `zone_4a_fort_courtyard`. 24/61 story beats, 7/24 puzzles.
- [free-west-tower journal](free-west-tower.json). Stopped at Could not traverse hotspot_4a_transition_to_4c_barbette_roof. Last case zone `zone_4a_fort_courtyard`. 24/61 story beats, 7/24 puzzles.
- [free journal](free.json). Stopped at Could not select hotspot_1a_dialogue_smashed_case_deduction. Last case zone `zone_1a_parlor`. 2/61 story beats, 0/24 puzzles.
- [mobile-extended journal](mobile-extended.json). Stopped at Puzzle 01 remained open after its solution inputs. Last case zone `zone_1d_cellar_workshop`. 9/61 story beats, 1/24 puzzles.
- [mobile-portrait-edge journal](mobile-portrait-edge.json). Completed the Act I spot-check. Last case zone `zone_2a_military_archive`. 17/61 story beats, 4/24 puzzles.
- [mobile-puzzles-all-touch journal](mobile-puzzles-all-touch.json). Opened three puzzle panels.
- [mobile-puzzles-edge-retry journal](mobile-puzzles-edge-retry.json). Opened three puzzle panels.
- [mobile-puzzles-landscape-layout journal](mobile-puzzles-landscape-layout.json). Opened three puzzle panels.
- [mobile-puzzles-touch journal](mobile-puzzles-touch.json). Opened three puzzle panels.
- [mobile-rotate journal](mobile-rotate.json). Stopped at locator.tap: Timeout 6000ms exceeded. Last case zone `zone_1d_cellar_workshop`. 9/61 story beats, 1/24 puzzles.
- [mobile journal](mobile.json). Stopped at Could not select hotspot_1a_dialogue_smashed_case_deduction. Last case zone `zone_1a_parlor`. 2/61 story beats, 0/24 puzzles.

## Recorded checks

Manual Slot 1 saves were made through the menu. The journals record pre-reload and post-load zone, inventory, clues, flags, story beats, solved puzzle IDs, difficulty and navigation mode. The F-key checks used Chromium full screen. Each journal's diagnostics preserve warnings and media request outcomes, including aborted requests during dialogue advance.

- Amateur Classic matched 4/4 Slot 1 reloads. F entered and exited full screen in 4/4 attempts.
- Master Free Roam matched 2/2 Slot 1 reloads. F entered and exited full screen in 2/2 attempts.
- Mobile case matched 6/6 Slot 1 reloads.

| Run | Stills | Voice starts with expected ID | ID mismatches | Subtitle fallback starts | Slow-frame events | Missing image elements | Request failures |
|---|---:|---:|---:|---:|---:|---:|---:|
| classic-continues | 183 | 206 | 0 | 1 | 0 | 0 | 1 |
| classic-doors | 21 | 30 | 0 | 0 | 0 | 0 | 0 |
| classic-escape | 253 | 248 | 0 | 3 | 0 | 0 | 2 |
| classic-post-subpoena | 118 | 35 | 0 | 0 | 0 | 0 | 0 |
| classic-powerhouse | 123 | 52 | 0 | 3 | 0 | 0 | 3 |
| classic-safe | 137 | 41 | 0 | 1 | 0 | 0 | 1 |
| classic | 20 | 8 | 0 | 0 | 0 | 0 | 0 |
| free-cellar-lane | 51 | 71 | 0 | 0 | 0 | 0 | 0 |
| free-cellar-return | 99 | 82 | 0 | 1 | 0 | 0 | 1 |
| free-cellhouse-forecourt | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| free-cellhouse-retry | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| free-cellhouse-threshold | 28 | 52 | 0 | 3 | 0 | 0 | 3 |
| free-cellhouse | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| free-east-tower | 222 | 119 | 0 | 3 | 0 | 0 | 2 |
| free-hatch | 58 | 8 | 0 | 0 | 0 | 0 | 0 |
| free-west-tower | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| free | 20 | 8 | 0 | 0 | 0 | 0 | 0 |
| mobile-extended | 55 | 78 | 0 | 0 | 0 | 0 | 0 |
| mobile-portrait-edge | 91 | 115 | 0 | 0 | 0 | 0 | 0 |
| mobile-puzzles-all-touch | 6 | 0 | 0 | 0 | 0 | 0 | 0 |
| mobile-puzzles-edge-retry | 6 | 0 | 0 | 0 | 0 | 0 | 0 |
| mobile-puzzles-landscape-layout | 6 | 0 | 0 | 0 | 0 | 0 | 0 |
| mobile-puzzles-touch | 6 | 0 | 0 | 0 | 0 | 0 | 0 |
| mobile-rotate | 56 | 78 | 0 | 0 | 0 | 0 | 0 |
| mobile | 19 | 8 | 0 | 0 | 0 | 0 | 0 |

## Zones

| Entry | Classic | Free Roam | Mobile case | Mobile puzzle lab |
|---|---|---|---|---|
| `zone_1a_parlor` | [yes, tile 3](captures/sheet-classic-continues-1.webp) | [yes, tile 3](captures/sheet-free-cellar-lane-1.webp) | [yes](captures/mobile-extended-003-zone-zone_1a_parlor.webp) | no, outside lab scope |
| `zone_1b_turret_library` | [yes, tile 46](captures/sheet-classic-continues-2.webp) | [yes, tile 34](captures/sheet-free-cellar-lane-2.webp) | [yes, tile 38](captures/sheet-mobile-extended-2.webp) | no, outside lab scope |
| `zone_1c_guest_bedroom` | [yes, tile 20](captures/sheet-classic-continues-1.webp) | [yes, tile 20](captures/sheet-free-cellar-lane-1.webp) | [yes, tile 19](captures/sheet-mobile-extended-1.webp) | no, outside lab scope |
| `zone_1d_cellar_workshop` | [yes, tile 51](captures/sheet-classic-continues-3.webp) | [yes, tile 39](captures/sheet-free-cellar-lane-2.webp) | [yes, tile 43](captures/sheet-mobile-extended-2.webp) | no, outside lab scope |
| `zone_1e_hidden_staircase` | [yes, tile 65](captures/sheet-classic-continues-3.webp) | [yes, tile 4](captures/sheet-free-cellar-return-1.webp) | [yes, tile 57](captures/sheet-mobile-portrait-edge-3.webp) | no, outside lab scope |
| `zone_2a_military_archive` | [yes, tile 94](captures/sheet-classic-continues-4.webp) | [yes, tile 42](captures/sheet-free-cellar-return-2.webp) | [yes, tile 86](captures/sheet-mobile-portrait-edge-4.webp) | no, outside lab scope |
| `zone_2b_battery_overlook` | [yes, tile 101](captures/sheet-classic-continues-5.webp) | [yes, tile 50](captures/sheet-free-cellar-return-3.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_2c_plotting_bunker` | [yes, tile 85](captures/sheet-classic-post-subpoena-4.webp) | [yes, tile 144](captures/sheet-free-east-tower-6.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_3a_cable_turnaround` | [yes, tile 107](captures/sheet-classic-continues-5.webp) | [yes, tile 65](captures/sheet-free-cellar-return-3.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_3b_pier43_boardwalk` | [yes, tile 108](captures/sheet-classic-continues-5.webp) | [yes, tile 66](captures/sheet-free-cellar-return-3.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_3c_penny_arcade` | [yes, tile 133](captures/sheet-classic-continues-6.webp) | [yes, tile 78](captures/sheet-free-cellar-return-4.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_3d_chandlery_office` | [yes, tile 114](captures/sheet-classic-post-subpoena-5.webp) | [yes, tile 169](captures/sheet-free-east-tower-8.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_3e_cable_sheave_vault` | [yes, tile 157](captures/sheet-classic-continues-7.webp) | [yes, tile 2](captures/sheet-free-hatch-1.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_4a_fort_courtyard` | [yes, tile 165](captures/sheet-classic-continues-7.webp) | [yes, tile 1](captures/sheet-free-east-tower-1.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_4b_powder_magazine` | [yes, tile 177](captures/sheet-classic-continues-8.webp) | [yes, tile 2](captures/sheet-free-east-tower-1.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_4c_barbette_roof` | [yes, tile 169](captures/sheet-classic-continues-8.webp) | [yes, tile 3](captures/sheet-free-east-tower-1.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_4d_counterscarp_gallery` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `zone_5a1_lands_end_terrace` | [yes, tile 187](captures/sheet-classic-escape-8.webp) | [yes, tile 68](captures/sheet-free-east-tower-3.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_5a2_sutro_baths_ruins` | [yes, tile 193](captures/sheet-classic-escape-9.webp) | [yes, tile 74](captures/sheet-free-east-tower-4.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_5a3_basalt_sea_cave` | [yes, tile 198](captures/sheet-classic-escape-9.webp) | [yes, tile 80](captures/sheet-free-east-tower-4.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_5b1_1907_ocean_parlor` | [yes, tile 209](captures/sheet-classic-escape-9.webp) | [yes, tile 90](captures/sheet-free-east-tower-4.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_5b2_1907_camera_obscura` | [yes, tile 225](captures/sheet-classic-escape-10.webp) | [yes, tile 104](captures/sheet-free-east-tower-5.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_5b3_1907_edison_dynamo` | [yes, tile 210](captures/sheet-classic-escape-9.webp) | [yes, tile 91](captures/sheet-free-east-tower-4.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_6a_lagoon_pavilion` | [yes, tile 97](captures/sheet-classic-safe-5.webp) | [yes, tile 183](captures/sheet-free-east-tower-8.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_6b_whispering_rotunda` | [yes, tile 112](captures/sheet-classic-safe-5.webp) | [yes, tile 198](captures/sheet-free-east-tower-9.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_6c_sub_plinth_chamber` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `zone_7a_alcatraz_powerhouse` | [yes, tile 1](captures/sheet-classic-powerhouse-1.webp) | [yes, tile 1](captures/sheet-free-cellhouse-forecourt-1.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_7b_cellhouse_broadway` | [yes, tile 95](captures/sheet-classic-powerhouse-4.webp) | [yes, tile 2](captures/sheet-free-cellhouse-threshold-1.webp) | no, beyond verified interactions | no, outside lab scope |
| `zone_7c_brick_citadel_vault` | [yes, tile 101](captures/sheet-classic-powerhouse-5.webp) | [yes, tile 7](captures/sheet-free-cellhouse-threshold-1.webp) | no, beyond verified interactions | no, outside lab scope |

## Cutscenes

| Entry | Classic | Free Roam | Mobile case | Mobile puzzle lab |
|---|---|---|---|---|
| `C1` | [yes, tile 2](captures/sheet-classic-1.webp), 12/12 shots | [yes, tile 2](captures/sheet-free-1.webp), 12/12 shots | [yes, tile 2](captures/sheet-mobile-1.webp), 12/12 shots | no, outside lab scope |
| `C2` | [yes, tile 136](captures/sheet-classic-continues-6.webp), 3/3 shots | [yes, tile 80](captures/sheet-free-cellar-return-4.webp), 3/3 shots | no, trigger unreached | no, outside lab scope |
| `C3` | [yes, tile 201](captures/sheet-classic-escape-9.webp), 3/3 shots | [yes, tile 82](captures/sheet-free-east-tower-4.webp), 3/3 shots | no, trigger unreached | no, outside lab scope |
| `C4` | [yes, tile 204](captures/sheet-classic-escape-9.webp), 5/5 shots | [yes, tile 85](captures/sheet-free-east-tower-4.webp), 5/5 shots | no, trigger unreached | no, outside lab scope |
| `C5` | no, trigger unreached | no, trigger unreached | no, trigger unreached | no, outside lab scope |
| `C6` | no, trigger unreached | no, trigger unreached | no, trigger unreached | no, outside lab scope |
| `C7` | no, trigger unreached | no, trigger unreached | no, trigger unreached | no, outside lab scope |
| `C8` | no, trigger unreached | no, trigger unreached | no, trigger unreached | no, outside lab scope |
| `C9` | [yes](captures/classic-safe-115-cutscene-C9-urn-slides.webp), 8/8 shots | [yes, tile 200](captures/sheet-free-east-tower-9.webp), 8/8 shots | no, trigger unreached | no, outside lab scope |
| `C10` | [yes](captures/classic-powerhouse-105-cutscene-C10-treasury-bolts.webp), 5/5 shots | [yes, tile 11](captures/sheet-free-cellhouse-threshold-1.webp), 5/5 shots | no, trigger unreached | no, outside lab scope |
| `C11` | [yes, tile 116](captures/sheet-classic-powerhouse-5.webp), 6/6 shots | [yes, tile 22](captures/sheet-free-cellhouse-threshold-1.webp), 6/6 shots | no, trigger unreached | no, outside lab scope |
| `B1` | no, trigger unreached | no, trigger unreached | no, trigger unreached | no, outside lab scope |
| `B2` | [yes, tile 181](captures/sheet-classic-continues-8.webp), 1/1 shots | [yes, tile 61](captures/sheet-free-east-tower-3.webp), 1/1 shots | no, trigger unreached | no, outside lab scope |
| `B3` | [yes, tile 126](captures/sheet-classic-safe-6.webp), 2/2 shots | [yes, tile 211](captures/sheet-free-east-tower-9.webp), 2/2 shots | no, trigger unreached | no, outside lab scope |
| `B4` | [yes, tile 93](captures/sheet-classic-post-subpoena-4.webp), 1/1 shots | [yes, tile 151](captures/sheet-free-east-tower-7.webp), 1/1 shots | no, trigger unreached | no, outside lab scope |
| `S1` | no, trigger unreached | no, trigger unreached | no, trigger unreached | no, outside lab scope |
| `S2` | no, trigger unreached | no, trigger unreached | no, trigger unreached | no, outside lab scope |
| `S3` | no, trigger unreached | no, trigger unreached | no, trigger unreached | no, outside lab scope |
| `S4` | no, trigger unreached | no, trigger unreached | no, trigger unreached | no, outside lab scope |
| `S5` | no, trigger unreached | no, trigger unreached | no, trigger unreached | no, outside lab scope |
| `S6` | no, trigger unreached | no, trigger unreached | no, trigger unreached | no, outside lab scope |
| `S7` | no, trigger unreached | no, trigger unreached | no, trigger unreached | no, outside lab scope |
| `S8` | no, trigger unreached | no, trigger unreached | no, trigger unreached | no, outside lab scope |
| `A2` | [yes, tile 100](captures/sheet-classic-continues-5.webp), 1/1 shots | [yes, tile 48](captures/sheet-free-cellar-return-2.webp), 1/1 shots | no, trigger unreached | no, outside lab scope |
| `A3` | [yes, tile 186](captures/sheet-classic-escape-8.webp), 1/1 shots | [yes, tile 66](captures/sheet-free-east-tower-3.webp), 1/1 shots | no, trigger unreached | no, outside lab scope |
| `A4` | [yes, tile 78](captures/sheet-classic-post-subpoena-4.webp), 1/1 shots | [yes, tile 137](captures/sheet-free-east-tower-6.webp), 1/1 shots | no, trigger unreached | no, outside lab scope |

## Puzzles

| Entry | Classic | Free Roam | Mobile case | Mobile puzzle lab |
|---|---|---|---|---|
| `puzzle_01_victorian_fuse_box` | [yes](captures/classic-continues-062-puzzle-puzzle_01_victorian_fuse_box.webp), solved | [yes, tile 50](captures/sheet-free-cellar-lane-3.webp), solved | [yes](captures/mobile-extended-054-puzzle-puzzle_01_victorian_fuse_box.webp), solved | [yes, tile 1](captures/sheet-mobile-puzzles-all-touch-1.webp), solved |
| `puzzle_02_substation_sheave_tensioner` | [yes, tile 159](captures/sheet-classic-continues-7.webp), solved | [yes, tile 3](captures/sheet-free-hatch-1.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_03_cable_car_bell_rhythm` | [yes, tile 148](captures/sheet-classic-continues-7.webp), solved | [yes, tile 90](captures/sheet-free-cellar-return-4.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_04_1907_edison_dynamo_balancer` | [yes, tile 212](captures/sheet-classic-escape-9.webp), solved | [yes, tile 92](captures/sheet-free-east-tower-4.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_05_keynote_rgb_searchlight` | [yes, tile 106](captures/sheet-classic-safe-5.webp), solved | [yes, tile 192](captures/sheet-free-east-tower-8.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_06_alcatraz_powerhouse_manifold` | [yes, tile 2](captures/sheet-classic-powerhouse-1.webp), solved | [yes, tile 221](captures/sheet-free-east-tower-10.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_07_presidio_wigwag_cipher` | [yes, tile 99](captures/sheet-classic-continues-5.webp), solved | [yes, tile 47](captures/sheet-free-cellar-return-2.webp), solved | [yes, tile 91](captures/sheet-mobile-portrait-edge-4.webp), solved | no, outside sample |
| `puzzle_08_foghorn_acoustic_rangefinder` | [yes, tile 171](captures/sheet-classic-continues-8.webp), solved | [yes, tile 4](captures/sheet-free-east-tower-1.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_09_columbiad_cannon_sight` | [yes, tile 174](captures/sheet-classic-continues-8.webp), solved | [yes, tile 55](captures/sheet-free-east-tower-3.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_10_powder_magazine_escape` | [yes, tile 182](captures/sheet-classic-continues-8.webp), solved | [yes, tile 62](captures/sheet-free-east-tower-3.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_11_1907_camera_obscura_alignment` | [yes, tile 227](captures/sheet-classic-escape-10.webp), solved | [yes, tile 105](captures/sheet-free-east-tower-5.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_12_whispering_rotunda_resonance` | no, case marked solved without a recorded open | no, case marked solved without a recorded open | no, puzzle unreached | no, outside sample |
| `puzzle_13_assay_balance_triad_vault` | no, case marked solved without a recorded open | no, case marked solved without a recorded open | no, puzzle unreached | no, outside sample |
| `puzzle_14_pier43_chowder_matcha_rush` | [yes, tile 116](captures/sheet-classic-continues-5.webp), solved | [yes, tile 73](captures/sheet-free-cellar-return-4.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_15_stained_glass_transom` | [yes, tile 52](captures/sheet-classic-continues-3.webp), solved | [yes, tile 40](captures/sheet-free-cellar-lane-2.webp), solved | [yes, tile 44](captures/sheet-mobile-extended-2.webp), solved | [yes, tile 3](captures/sheet-mobile-puzzles-all-touch-1.webp), solved |
| `puzzle_16_gas_sconce_dumbwaiter_passage` | [yes, tile 64](captures/sheet-classic-continues-3.webp), solved | [yes, tile 3](captures/sheet-free-cellar-return-1.webp), solved | [yes, tile 56](captures/sheet-mobile-portrait-edge-3.webp), solved | [yes, tile 5](captures/sheet-mobile-puzzles-all-touch-1.webp), solved |
| `puzzle_17_sutro_tide_sluice_wheel` | [yes, tile 195](captures/sheet-classic-escape-9.webp), solved | [yes, tile 76](captures/sheet-free-east-tower-4.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_18_hacked_golden_gate_oracle` | [yes, tile 243](captures/sheet-classic-escape-11.webp), solved | [yes, tile 120](captures/sheet-free-east-tower-5.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_19_ais_transponder_spoof_trace` | [yes, tile 116](captures/sheet-classic-post-subpoena-5.webp), solved | [yes, tile 170](captures/sheet-free-east-tower-8.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_20_wayfarer_lidar_forensics` | [yes, tile 4](captures/sheet-classic-post-subpoena-1.webp), solved | [yes, tile 131](captures/sheet-free-east-tower-6.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_21_clipper_ship_safe` | [yes](captures/classic-post-subpoena-117-puzzle-puzzle_21_clipper_ship_safe.webp), solved | [yes](captures/free-east-tower-171-puzzle-puzzle_21_clipper_ship_safe.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_22_deepfake_foghorn_spectrogram` | [yes, tile 94](captures/sheet-classic-safe-4.webp), solved | [yes, tile 180](captures/sheet-free-east-tower-8.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_23_pythia_tensor_firewall` | [yes, tile 109](captures/sheet-classic-safe-5.webp), solved | [yes, tile 195](captures/sheet-free-east-tower-9.webp), solved | no, puzzle unreached | no, outside sample |
| `puzzle_24_midnight_bay_radar_navigation` | [yes, tile 129](captures/sheet-classic-safe-6.webp), solved | [yes, tile 214](captures/sheet-free-east-tower-9.webp), solved | no, puzzle unreached | no, outside sample |

## Hotspots

A yes requires matching click focus or a confirmed walk through the matching door. Scripted dialogue and clues awarded by another action do not count as hotspot clicks.

### zone_1a_parlor

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_1a_clue_eleanor_flight_letter` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route |
| `hotspot_1a_clue_smashed_case_plaque` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route |
| `hotspot_1a_clue_trident_cufflink_crest` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route |
| `hotspot_1a_item_silver_trident_cufflink` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, item omitted from the playthrough route |
| `hotspot_1a_puzzle_16_gas_sconce_dumbwaiter_passage` | yes, journal | yes, journal | yes, journal |
| `hotspot_1a_dialogue_opening_arrival` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route |
| `hotspot_1a_dialogue_smashed_case_deduction` | yes, journal | yes, journal | yes, journal |
| `hotspot_1a_dialogue_julian_interrogation` | yes, journal | yes, journal | yes, journal |
| `hotspot_1a_dialogue_wainscot_passage_unlock` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route |
| `hotspot_1a_dialogue_act5_sunny_alamo_epilogue` | no, epilogue unreached | no, epilogue unreached | no, epilogue unreached |
| `hotspot_1a_smashed_civil_war_case` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1a_smashed_civil_war_case_cleared` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1a_brass_gasolier_sconces` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1a_brass_gasolier_sconces_energized` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1a_wainscot_pocket_door` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1a_cellar_stair_door` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1a_alamo_front_stoop_transit` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1a_epilogue_triad_display` | no, epilogue unreached | no, epilogue unreached | no, epilogue unreached |
| `hotspot_1a_epilogue_bay_window` | no, epilogue unreached | no, epilogue unreached | no, epilogue unreached |
| `hotspot_1a_epilogue_tea_tray` | no, epilogue unreached | no, epilogue unreached | no, epilogue unreached |
| `hotspot_1a_epilogue_1907_stereoscope` | no, epilogue unreached | no, epilogue unreached | no, epilogue unreached |
| `hotspot_1a_epilogue_julian_dado` | no, epilogue unreached | no, epilogue unreached | no, epilogue unreached |
| `hotspot_1a_to_1b_turret_library` | yes, journal | yes, journal | yes, journal |
| `hotspot_1a_to_1c_guest_bedroom` | yes, journal | yes, journal | yes, journal |
| `hotspot_1a_to_1d_cellar_workshop` | yes, journal | yes, journal | yes, journal |
| `hotspot_1a_to_1e_hidden_staircase` | yes, journal | yes, journal | yes, journal |
| `hotspot_1a_transit_to_2a_military_archive` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route |
| `hotspot_1a_transit_to_3a_cable_turnaround` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route |
| `hotspot_1a_transit_to_5a1_lands_end_terrace` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route |
| `hotspot_1a_transit_to_6a_lagoon_pavilion` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route |

### zone_1b_turret_library

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_1b_clue_hawthorne_family_portraits` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route |
| `hotspot_1b_clue_wayfarer_steiner_sighting` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route |
| `hotspot_1b_item_infrared_prism_mirror` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, item omitted from the playthrough route |
| `hotspot_1b_dialogue_turret_library_investigation` | yes, journal | yes, journal | yes, journal |
| `hotspot_1b_octagonal_bay_window` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1b_hawthorne_portraits` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1b_eleanor_rolltop_desk` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1b_brass_observatory_lamp` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1b_heritage_bookshelves` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1b_to_1a_parlor` | yes, journal | yes, journal | yes, journal |
| `hotspot_1b_to_1c_guest_bedroom` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route |

### zone_1c_guest_bedroom

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_1c_clue_lidar_planted_cufflink_proof` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, required story flags unreached |
| `hotspot_1c_clue_spectrogram_presidio_foghorn_signature` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, required story flags unreached |
| `hotspot_1c_item_wayfarer_lidar_capture_drive` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, required story flags unreached |
| `hotspot_1c_puzzle_20_wayfarer_lidar_forensics` | yes, journal | yes, journal | no, required item unreached |
| `hotspot_1c_puzzle_22_deepfake_foghorn_spectrogram` | yes, journal | yes, journal | no, required item unreached |
| `hotspot_1c_dialogue_guest_bedroom_basecamp` | yes, journal | yes, journal | yes, journal |
| `hotspot_1c_dialogue_phone_client_hospital_checkin` | yes, journal | yes, journal | yes, journal |
| `hotspot_1c_dialogue_phone_cousins_act1` | yes, journal | yes, journal | yes, journal |
| `hotspot_1c_dialogue_act3_wayfarer_lidar_breakthrough_call` | no, gated or retired on attempt | no, dialogue omitted from the playthrough route | no, required story flags unreached |
| `hotspot_1c_dialogue_act3_wayfarer_lidar_forensics_reveal` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, required story flags unreached |
| `hotspot_1c_dialogue_phone_brothers_act3_4` | yes, journal | yes, journal | no, required story flags unreached |
| `hotspot_1c_day_night_alarm_clock` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1c_day_night_alarm_clock_ready` | yes, journal | yes, journal | no, bark omitted from the playthrough route |
| `hotspot_1c_detective_trunk` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1c_forensics_workbench` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1c_side_alley_window` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_bedroom_alley_window_angle` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, required story flags unreached |
| `hotspot_forensic_lidar_tablet` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, required story flags unreached |
| `hotspot_1c_spectrogram_workbench` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, required item unreached |
| `hotspot_1c_to_1a_parlor` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route |
| `hotspot_1c_to_1b_turret_library` | yes, journal | yes, journal | yes, journal |

### zone_1d_cellar_workshop

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_1d_clue_knob_and_tube_wattage_tags` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route |
| `hotspot_1d_item_glass_fuses_set` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, item omitted from the playthrough route |
| `hotspot_1d_item_iron_sash_weights` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, item omitted from the playthrough route |
| `hotspot_1d_puzzle_15_stained_glass_transom` | yes, journal | yes, journal | yes, journal |
| `hotspot_1d_puzzle_01_victorian_fuse_box` | yes, journal | yes, journal | yes, journal |
| `hotspot_1d_puzzle_16_dumbwaiter_car` | no, puzzle omitted from the playthrough route | no, puzzle omitted from the playthrough route | no, puzzle omitted from the playthrough route |
| `hotspot_1d_dialogue_cellar_workshop_investigation` | yes, journal | yes, journal | yes, journal |
| `hotspot_1d_stained_glass_bench` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1d_porcelain_fuse_box` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1d_porcelain_fuse_box_solved` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1d_dumbwaiter_hoist` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1d_tradesman_door_sensor` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1d_to_1a_parlor` | yes, journal | yes, journal | yes, journal |
| `hotspot_1d_to_1e_hidden_staircase` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route |

### zone_1e_hidden_staircase

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_1e_clue_julian_salvage_pawn_receipt` | no, required story flags unreached | no, required story flags unreached | no, required story flags unreached |
| `hotspot_1e_clue_pythia_ai_archive_contract` | no, required story flags unreached | no, required story flags unreached | no, required story flags unreached |
| `hotspot_1e_clue_1864_ordnance_map_fragment` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route |
| `hotspot_1e_item_sf_clipper_transit_pass` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, item omitted from the playthrough route |
| `hotspot_1e_item_ordnance_map_half_a` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, item omitted from the playthrough route |
| `hotspot_1e_item_rolltop_desk_key` | no, required story flags unreached | no, required story flags unreached | no, required story flags unreached |
| `hotspot_1e_dialogue_hidden_staircase_snoop_sequence` | yes, journal | yes, journal | yes, journal |
| `hotspot_1e_spiral_servant_treads` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1e_eleanor_study_niche` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1e_dumbwaiter_call_bell` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1e_julian_blueprint_hatch` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_1e_to_1a_parlor` | yes, journal | yes, journal | yes, journal |
| `hotspot_1e_to_1d_cellar_workshop` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route |

### zone_2a_military_archive

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_2a_clue_wigwag_codeword_bastion` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route |
| `hotspot_2a_clue_scorched_1907_archive_scans` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route |
| `hotspot_2a_item_wigwag_cipher_disc` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, item omitted from the playthrough route |
| `hotspot_2a_item_fort_point_ordnance_pass` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, item omitted from the playthrough route |
| `hotspot_2a_item_crissy_field_ordnance_ledger_key` | no, required story flags unreached | no, required story flags unreached | no, required story flags unreached |
| `hotspot_2a_puzzle_07_presidio_wigwag_cipher` | yes, journal | yes, journal | yes, journal |
| `hotspot_2a_dialogue_act1_curator_interrogation` | yes, journal | yes, journal | yes, journal |
| `hotspot_2a_dialogue_act2_curator_followup` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route |
| `hotspot_2a_dialogue_act4_bunker_snoop` | yes, journal | yes, journal | no, required story flags unreached |
| `hotspot_2a_dialogue_phone_cousins_act4` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, required story flags unreached |
| `hotspot_2a_1864_harbor_relief_table` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_2a_telegraph_lightbox` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_2a_tessa_locked_desk_drawer` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_2a_wigwag_flag_exhibit` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_2a_gold_rush_ledger_case` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route |
| `hotspot_2a_transition_battery_overlook` | yes, journal | yes, journal | no, transition omitted from the playthrough route |
| `hotspot_2a_transit_victorian_parlor` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route |
| `hotspot_2a_transit_fort_courtyard` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route |
| `hotspot_2a_transit_lagoon_pavilion` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route |

### zone_2b_battery_overlook

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_2b_clue_battery_azimuth_plaque` | no, clue omitted from the playthrough route | yes, journal | no, zone unreached |
| `hotspot_2b_item_helmholtz_resonator_gauge` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_2b_puzzle_22_foghorn_reference_post` | no, puzzle omitted from the playthrough route | no, puzzle omitted from the playthrough route | no, zone unreached |
| `hotspot_2b_dialogue_act1_battery_survey` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_2b_dialogue_act2_battery_survey` | yes, journal | no, no selectable path found | no, zone unreached |
| `hotspot_2b_disappearing_gun_bolts` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_2b_golden_gate_narrows_view` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_2b_fort_point_trailhead` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_2b_eucalyptus_grove` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_2b_disappearing_carriage_bolts` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_2b_army_azimuth_plaque` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_2b_eucalyptus_windbreak` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_2b_transition_military_archive` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |
| `hotspot_2b_transition_plotting_bunker` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |
| `hotspot_2b_transition_fort_courtyard` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |

### zone_2c_plotting_bunker

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_2c_clue_presidio_bunker_embezzlement_audit` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, zone unreached |
| `hotspot_2c_item_1915_brass_exposition_chimes` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_2c_item_crissy_field_ordnance_ledger_key` | no, required story flags unreached | no, required story flags unreached | no, zone unreached |
| `hotspot_2c_dialogue_bunker_snoop_discovery` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_2c_steel_blast_door` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_2c_coastal_plotting_board` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_2c_stolen_archive_crates` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_2c_ordnance_crates` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_2c_artillery_plotting_table` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_2c_transition_battery_overlook` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |

### zone_3a_cable_turnaround

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_3a_powell_hyde_turntable` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3a_grip_workbench` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3a_substation_manhole_hatch` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3a_bell_contest_plaque` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3a_hyde_street_crossing` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3a_dialogue_otis_turnaround` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_3a_puzzle_cable_bell_rhythm` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_3a_item_substation_wrench` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_3a_item_brass_bell_charm` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_3a_to_3b_pier43_boardwalk` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_3a_to_3e_sheave_vault` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_3a_transit_to_1a_parlor` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |

### zone_3b_pier43_boardwalk

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_3b_sea_lion_floats` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3b_sourdough_oven_timer` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3b_matcha_order_rail` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3b_souvenir_snack_rack` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3b_staff_corkboard` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3b_alcatraz_telescope` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3b_pier43_fog_bell` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3b_vintage_shipping_crate` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3b_dialogue_dante_act2` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_3b_dialogue_dante_act5_alliance` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_3b_phone_cousins_act2` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_3b_phone_brothers_act5` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_3b_puzzle_chowder_matcha_rush` | no, puzzle omitted from the playthrough route | no, puzzle omitted from the playthrough route | no, zone unreached |
| `hotspot_3b_puzzle_midnight_radar_launch` | no, puzzle omitted from the playthrough route | no, puzzle omitted from the playthrough route | no, zone unreached |
| `hotspot_3b_item_coco_fog_crisp_bar` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_3b_item_silver_wharf_quarters` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_3b_clue_bay_shoal_radar_vectors` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, zone unreached |
| `hotspot_3b_clue_fog_bell_watch_cipher` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_3b_to_3a_cable_turnaround` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_3b_to_3c_penny_arcade` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_3b_to_3d_chandlery_office` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_3b_transit_to_7a_alcatraz` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |

### zone_3c_penny_arcade

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_3c_steam_calliope` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3c_cliff_house_mutoscope` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3c_oracle_glass_eye` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3c_floorboard_coax_cable` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_oracle_left_eye_pinhole` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_oracle_brass_cam_housing` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_oracle_restored_fortune_slot` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3c_dialogue_oracle_and_otis_act2` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_3c_dialogue_otis_1907_diary_act3` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_3c_dialogue_hacked_oracle_override_act3` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_3c_puzzle_hacked_golden_gate_oracle` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_3c_item_otis_cabinet_hex_key` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_3c_item_artifact_sea_cliff_ring` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_3c_clue_automaton_cloned_voice` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, zone unreached |
| `hotspot_3c_clue_oracle_edge_ai_board_serial` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, zone unreached |
| `hotspot_3c_to_3b_pier43_boardwalk` | yes, journal | yes, journal | no, zone unreached |

### zone_3d_chandlery_office

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_3d_chandlery_brass_deadbolt` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3d_frosted_porthole_window` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3d_flying_cloud_painting` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3d_ais_chart_plotter` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3d_dialogue_night_snoop_and_deepfake` | no, required story flags unreached | no, required story flags unreached | no, zone unreached |
| `hotspot_3d_dialogue_fail_wharf_snoop_caught` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_3d_puzzle_ais_spoof_trace` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_3d_puzzle_clipper_ship_safe` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_3d_item_cloned_voicemail_microcassette` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_3d_clue_ais_marina_sdr_spoofer_log` | no, required story flags unreached | no, required story flags unreached | no, zone unreached |
| `hotspot_3d_clue_ship_watch_bells_cipher` | no, required story flags unreached | no, required story flags unreached | no, zone unreached |
| `hotspot_3d_to_3b_pier43_boardwalk` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |
| `hotspot_3d_to_3e_sheave_vault_trapdoor` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |

### zone_3e_cable_sheave_vault

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_3e_twelve_foot_sheaves` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3e_600v_busbar_cage` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3e_parasitic_lora_tap` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3e_tidal_slip_trapdoor` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_3e_dialogue_vault_investigation` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_3e_dialogue_fail_600v_arc` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_3e_puzzle_substation_sheave_tensioner` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_3e_puzzle_midnight_radar_navigation` | no, puzzle omitted from the playthrough route | no, puzzle omitted from the playthrough route | no, zone unreached |
| `hotspot_3e_item_rogue_lora_transceiver` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_3e_item_pier43_fog_bell_mallet` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_3e_clue_substation_lora_wiretap` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, zone unreached |
| `hotspot_3e_to_3a_cable_turnaround_hatch` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |
| `hotspot_3e_to_3d_chandlery_office_trapdoor` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |
| `hotspot_3e_transit_to_7a_alcatraz_launch` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |

### zone_4a_fort_courtyard

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_4a_dialogue_courtyard_survey` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_4a_dialogue_phone_ordnance_trivia` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_4a_item_wooden_elevation_quoins` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_4a_puzzle_columbiad_boresight_target` | no, puzzle omitted from the playthrough route | no, puzzle omitted from the playthrough route | no, zone unreached |
| `hotspot_4a_oak_sally_port` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_4a_cannonball_pyramid` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_4a_overhead_bridge_arch` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_4a_transition_to_4b_powder_magazine` | no, transition omitted from the playthrough route | yes, journal | no, zone unreached |
| `hotspot_4a_transition_to_4c_barbette_roof` | yes, journal | no, no selectable path found | no, zone unreached |
| `hotspot_4a_transition_to_4d_counterscarp_gallery` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |
| `hotspot_4a_transition_to_2a_presidio_trail` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |

### zone_4b_powder_magazine

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_4b_dialogue_magazine_ambush` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_4b_dialogue_second_chance_clatter` | no, required story flags unreached | no, required story flags unreached | no, zone unreached |
| `hotspot_4b_item_civil_war_ramrod_hook_kit` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_4b_item_wooden_elevation_quoins` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_4b_puzzle_magazine_escape` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_4b_saltpetre_brickwork` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_4b_copper_powder_bench` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_4b_iron_munition_grate` | no, required story flags unreached | no, required story flags unreached | no, zone unreached |
| `hotspot_4b_transition_to_4a_fort_courtyard` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |
| `hotspot_4b_transition_to_4c_barbette_roof` | no, transition omitted from the playthrough route | yes, journal | no, zone unreached |

### zone_4c_barbette_roof

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_4c_dialogue_barbette_gun_tier` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_4c_puzzle_foghorn_rangefinder` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_4c_puzzle_columbiad_cannon_sight` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_4c_clue_foghorn_triangulation_bearing` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, zone unreached |
| `hotspot_4c_ten_inch_columbiad` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_4c_iron_traverse_arc` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_4c_transition_to_4a_fort_courtyard` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |
| `hotspot_4c_transition_to_4b_powder_magazine` | yes, journal | yes, journal | no, zone unreached |

### zone_4d_counterscarp_gallery

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_4d_dialogue_counterscarp_discovery` | no, zone unreached | no, zone unreached | no, zone unreached |
| `hotspot_4d_item_artifact_bastion_ring` | no, zone unreached | no, zone unreached | no, zone unreached |
| `hotspot_4d_clue_bastion_ring_tidal_coordinates` | no, zone unreached | no, zone unreached | no, zone unreached |
| `hotspot_4d_puzzle_counterscarp_trunnion_latch` | no, zone unreached | no, zone unreached | no, zone unreached |
| `hotspot_4d_harbor_mine_conduit` | no, zone unreached | no, zone unreached | no, zone unreached |
| `hotspot_4d_triad_ring_pedestal` | no, zone unreached | no, zone unreached | no, zone unreached |
| `hotspot_4d_transition_to_4a_fort_courtyard` | no, zone unreached | no, zone unreached | no, zone unreached |

### zone_5a1_lands_end_terrace

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_5a1_tide_table_plaque` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, zone unreached |
| `hotspot_5a1_rusted_valve_wheel` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_5a1_terrace_discovery_dialogue` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_5a1_phone_nate_consultation` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_lands_end_seal_rocks_overlook` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_lands_end_coin_binoculars` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_cliff_house_timeline_plaque` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_lands_end_wayfarer_curb` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_5a1_to_sutro_baths_stairs` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_5a1_transit_to_mansion` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |

### zone_5a2_sutro_baths_ruins

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_5a2_sutro_sluice_puzzle` | yes, journal | no, no selectable path found | no, zone unreached |
| `hotspot_5a2_sutro_sluice_dialogue` | no, dialogue omitted from the playthrough route | yes, journal | no, zone unreached |
| `hotspot_5a2_seawall_surge_fail_dialogue` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_sutro_sluice_gate_4_stem` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_sutro_west_seawall_weir` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_sutro_roman_tide_gauge` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_sutro_sea_cave_arch` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_sutro_rusted_truss_stumps` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_5a2_to_lands_end_terrace` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |
| `hotspot_5a2_to_basalt_sea_cave` | yes, journal | yes, journal | no, zone unreached |

### zone_5a3_basalt_sea_cave

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_5a3_ada_1907_diary` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, zone unreached |
| `hotspot_5a3_copper_stereoscope` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_5a3_sutro_sluice_drain_channel` | no, puzzle omitted from the playthrough route | no, puzzle omitted from the playthrough route | no, zone unreached |
| `hotspot_5a3_stereoscope_dialogue` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_seacave_1896_benchmark` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_seacave_copper_chest_latch` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_seacave_collapsed_1907_stair` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_seacave_west_surf_window` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_5a3_to_sutro_baths_ruins` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |
| `hotspot_5a3_flashback_to_1907_parlor` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |

### zone_5b1_1907_ocean_parlor

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_5b1_oracle_cam_ratios_clue` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, zone unreached |
| `hotspot_5b1_commutator_brush_set_item` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_5b1_oracle_1907_escapement` | no, puzzle omitted from the playthrough route | no, puzzle omitted from the playthrough route | no, zone unreached |
| `hotspot_5b1_parlor_arrival_dialogue` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_5b1_oracle_ring_hide_dialogue` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_west_veranda_shutters` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_hybrid_gasolier` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_drafting_trestle` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_brass_ncr_register` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_dray_wagon_tags` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_golden_gate_oracle` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_5b1_to_camera_obscura_stair` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_5b1_to_edison_dynamo_stair` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_5b1_return_to_2026_seacave` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |

### zone_5b2_1907_camera_obscura

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_5b2_cutter_semaphore_clue` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_5b2_sea_cliff_ring_item` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_5b2_camera_obscura_puzzle` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_5b2_pneumatic_hoist_receiver` | no, puzzle omitted from the playthrough route | no, puzzle omitted from the playthrough route | no, zone unreached |
| `hotspot_5b2_camera_obscura_dialogue` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_concave_projection_table` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_turret_mirror_crank` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_projected_cutter_horizon` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_periscope_ring_niche` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_turret_blackout_shutter` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_ada_engineering_ledger` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_5b2_to_ocean_parlor_stair` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |

### zone_5b3_1907_edison_dynamo

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_5b3_meniscus_lens_item` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_5b3_edison_dynamo_puzzle` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_5b3_edison_dynamo_dialogue` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_dynamo_b_commutator` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_marble_weston_gauges` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_pneumatic_lens_hoist` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_apprentice_chalk_slate` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_centrifugal_governor` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_1907_emergency_seacave_stair` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_5b3_to_ocean_parlor_stair` | yes, journal | yes, journal | no, zone unreached |

### zone_6a_lagoon_pavilion

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_6a_clue_maybeck_1915_color_notes` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, zone unreached |
| `hotspot_6a_clue_conspiracy_emails` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, zone unreached |
| `hotspot_6a_item_1915_scintillator_gobos` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_6a_puzzle_05_rgb_searchlight` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_6a_puzzle_23_tensor_firewall` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_6a_dialogue_keynote_founder` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_6a_dialogue_vip_terminal_snoop` | no, required story flags unreached | no, required story flags unreached | no, zone unreached |
| `hotspot_6a_dialogue_fail_drone_catch` | no, required story flags unreached | no, required story flags unreached | no, zone unreached |
| `hotspot_6a_dialogue_phone_partner_act4` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_6a_holo_1906_mesh` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_6a_ceremonial_matcha_bar` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_6a_rgb_searchlight_console` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_6a_maybeck_lighting_chart` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_6a_backstage_compute_terminal` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_6a_hidden_sdr_tripod` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_6a_marina_curb_zone` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_6a_drone_docking_case` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_6a_to_6b_whispering_rotunda` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_6a_transit_to_1a_parlor` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |
| `hotspot_6a_transit_to_2a_military_archive` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |

### zone_6b_whispering_rotunda

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_6b_clue_weeping_maiden_inscriptions` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, zone unreached |
| `hotspot_6b_puzzle_12_rotunda_resonance` | no, puzzle omitted from the playthrough route | no, puzzle omitted from the playthrough route | no, zone unreached |
| `hotspot_6b_dialogue_rotunda_acoustic_study` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_6b_octagonal_dome_vault` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_6b_weeping_maiden_plinth_north` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_6b_plinth_chime_socket` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_6b_monumental_urn_pedestal` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_6b_lagoon_water_edge` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_6b_to_6a_lagoon_pavilion` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |
| `hotspot_6b_to_6c_sub_plinth_chamber` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |

### zone_6c_sub_plinth_chamber

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_6c_item_artifact_sentinel_ring` | no, zone unreached | no, zone unreached | no, zone unreached |
| `hotspot_6c_1915_ge_transformer` | no, zone unreached | no, zone unreached | no, zone unreached |
| `hotspot_6c_sympathetic_reed_lock` | no, zone unreached | no, zone unreached | no, zone unreached |
| `hotspot_6c_hawthorne_triad_cradle` | no, zone unreached | no, zone unreached | no, zone unreached |
| `hotspot_6c_shattered_drone_prop` | no, zone unreached | no, zone unreached | no, zone unreached |
| `hotspot_6c_to_6b_whispering_rotunda` | no, zone unreached | no, zone unreached | no, zone unreached |

### zone_7a_alcatraz_powerhouse

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_7a_lighthouse_sweep` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_7a_culprit_speedboats` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_7a_400a_fuse_block` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_7a_westinghouse_synchroscope` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_7a_citadel_conduit_plaque` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_7a_item_synchroscope_fuse` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_7a_puzzle_24_radar_crossing` | no, puzzle omitted from the playthrough route | no, puzzle omitted from the playthrough route | no, zone unreached |
| `hotspot_7a_puzzle_06_powerhouse_manifold` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_7a_dialogue_radar_and_powerhouse` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_7a_dialogue_fail_radar_shoal` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_7a_dialogue_phone_cousins_finale` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_7a_transition_cellhouse_broadway` | yes, journal | yes, journal | no, zone unreached |

### zone_7b_cellhouse_broadway

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_7b_three_tier_gallery` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_7b_citadel_iron_grating` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_7b_broadway_painted_stencil` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_7b_cell_14d_bars` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_7b_item_citadel_hatch_key` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_7b_dialogue_broadway_double_cross` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_7b_utility_powerhouse_relay` | no, puzzle omitted from the playthrough route | no, puzzle omitted from the playthrough route | no, zone unreached |
| `hotspot_7b_transition_powerhouse` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |
| `hotspot_7b_transition_brick_citadel_vault` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |

### zone_7c_brick_citadel_vault

| Hotspot | Classic | Free Roam | Mobile case |
|---|---|---|---|
| `hotspot_7c_civil_war_masonry` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_7c_creeping_tidal_cistern` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_7c_1864_assay_plate` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_7c_octagonal_slug_casket` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_7c_triad_vault_door` | no, bark omitted from the playthrough route | no, bark omitted from the playthrough route | no, zone unreached |
| `hotspot_7c_union_reserve_alcove` | no, epilogue unreached | no, epilogue unreached | no, zone unreached |
| `hotspot_7c_clue_assay_specific_gravity_table` | no, clue omitted from the playthrough route | no, clue omitted from the playthrough route | no, zone unreached |
| `hotspot_7c_clue_triad_treasury_manifest` | no, epilogue unreached | no, epilogue unreached | no, zone unreached |
| `hotspot_7c_item_octagonal_gold_slugs` | no, item omitted from the playthrough route | no, item omitted from the playthrough route | no, zone unreached |
| `hotspot_7c_puzzle_13_assay_triad_vault` | no, puzzle omitted from the playthrough route | no, puzzle omitted from the playthrough route | no, zone unreached |
| `hotspot_7c_dialogue_citadel_vault_showdown` | yes, journal | yes, journal | no, zone unreached |
| `hotspot_7c_dialogue_fail_citadel_flood_trap` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_7c_dialogue_phone_dad_citadel` | no, dialogue omitted from the playthrough route | no, dialogue omitted from the playthrough route | no, zone unreached |
| `hotspot_7c_transition_cellhouse_broadway` | no, transition omitted from the playthrough route | no, transition omitted from the playthrough route | no, zone unreached |

## Dialogue trees

| Entry | Classic | Free Roam | Mobile case | Mobile puzzle lab |
|---|---|---|---|---|
| `act1_opening_case_desk_and_arrival` | [yes, tile 4](captures/sheet-classic-continues-1.webp) | [yes, tile 4](captures/sheet-free-cellar-lane-1.webp) | [yes, tile 4](captures/sheet-mobile-extended-1.webp) | no, outside lab scope |
| `act1_parlor_smashed_case_deduction` | [yes, tile 7](captures/sheet-classic-continues-1.webp) | [yes, tile 7](captures/sheet-free-cellar-lane-1.webp) | [yes, tile 6](captures/sheet-mobile-extended-1.webp) | no, outside lab scope |
| `act1_julian_parlor_interrogation` | [yes, tile 13](captures/sheet-classic-continues-1.webp) | [yes, tile 13](captures/sheet-free-cellar-lane-1.webp) | [yes, tile 12](captures/sheet-mobile-extended-1.webp) | no, outside lab scope |
| `act1_parlor_wainscot_passage_unlock` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `act1_turret_library_investigation` | [yes, tile 47](captures/sheet-classic-continues-2.webp) | [yes, tile 35](captures/sheet-free-cellar-lane-2.webp) | [yes, tile 39](captures/sheet-mobile-extended-2.webp) | no, outside lab scope |
| `act1_guest_bedroom_basecamp` | [yes, tile 23](captures/sheet-classic-continues-1.webp) | [yes, tile 21](captures/sheet-free-cellar-lane-1.webp) | [yes, tile 22](captures/sheet-mobile-extended-1.webp) | no, outside lab scope |
| `act1_cellar_workshop_investigation` | [yes, tile 53](captures/sheet-classic-continues-3.webp) | [yes, tile 41](captures/sheet-free-cellar-lane-2.webp) | [yes, tile 45](captures/sheet-mobile-extended-2.webp) | no, outside lab scope |
| `act1_hidden_staircase_snoop_sequence` | [yes, tile 66](captures/sheet-classic-continues-3.webp) | [yes, tile 5](captures/sheet-free-cellar-return-1.webp) | [yes, tile 58](captures/sheet-mobile-portrait-edge-3.webp) | no, outside lab scope |
| `act1_presidio_tessa_interrogation` | [yes, tile 95](captures/sheet-classic-continues-4.webp) | [yes, tile 43](captures/sheet-free-cellar-return-2.webp) | [yes, tile 87](captures/sheet-mobile-portrait-edge-4.webp) | no, outside lab scope |
| `act1_presidio_battery_and_bunker_survey` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `act2_presidio_battery_overlook_survey` | [yes, tile 103](captures/sheet-classic-continues-5.webp) | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `act2_wharf_dante_pier43` | [yes, tile 110](captures/sheet-classic-continues-5.webp) | [yes, tile 67](captures/sheet-free-cellar-return-3.webp) | no, beyond verified interactions | no, outside lab scope |
| `act2_penny_arcade_oracle_and_otis` | [yes, tile 135](captures/sheet-classic-continues-6.webp) | [yes, tile 79](captures/sheet-free-cellar-return-4.webp) | no, beyond verified interactions | no, outside lab scope |
| `act2_turnaround_otis_and_bell_rig` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `act2_substation_sheave_vault_investigation` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `act2_fort_point_courtyard_and_casemates` | [yes, tile 166](captures/sheet-classic-continues-7.webp) | [yes, tile 55](captures/sheet-free-hatch-3.webp) | no, beyond verified interactions | no, outside lab scope |
| `act2_fort_point_barbette_gun_tier` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `act2_fort_point_counterscarp_bastion_ring` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `act2_fort_point_powder_magazine_ambush` | [yes, tile 179](captures/sheet-classic-continues-8.webp) | [yes, tile 59](captures/sheet-free-east-tower-3.webp) | no, beyond verified interactions | no, outside lab scope |
| `act2_presidio_tessa_fort_point_followup` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `act3_lands_end_terrace_discovery` | [yes, tile 188](captures/sheet-classic-escape-8.webp) | [yes, tile 69](captures/sheet-free-east-tower-3.webp) | no, beyond verified interactions | no, outside lab scope |
| `act3_sutro_baths_sluice_sequence` | no, beyond verified interactions | [yes, tile 75](captures/sheet-free-east-tower-4.webp) | no, beyond verified interactions | no, outside lab scope |
| `act3_sea_cave_stereoscope_transition` | [yes, tile 200](captures/sheet-classic-escape-9.webp) | [yes, tile 81](captures/sheet-free-east-tower-4.webp) | no, beyond verified interactions | no, outside lab scope |
| `act3_1907_parlor_arrival_and_plan` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `act3_1907_edison_dynamo_gallery` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `act3_1907_camera_obscura_tower` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `act3_1907_oracle_ring_hide_and_exit` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `act3_otis_1907_diary_confrontation` | [yes, tile 238](captures/sheet-classic-escape-10.webp) | [yes, tile 115](captures/sheet-free-east-tower-5.webp) | no, beyond verified interactions | no, outside lab scope |
| `act3_hacked_oracle_ai_override` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `act3_wayfarer_lidar_breakthrough_call` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `act3_wayfarer_lidar_forensics_reveal` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `tree_act4_presidio_bunker_snoop` | [yes, tile 81](captures/sheet-classic-post-subpoena-4.webp) | [yes, tile 140](captures/sheet-free-east-tower-6.webp) | no, beyond verified interactions | no, outside lab scope |
| `tree_act4_wharf_night_snoop_and_deepfake` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `tree_act4_mira_lagoon_keynote` | [yes, tile 98](captures/sheet-classic-safe-5.webp) | [yes, tile 184](captures/sheet-free-east-tower-8.webp) | no, beyond verified interactions | no, outside lab scope |
| `tree_act4_vip_pavilion_terminal_snoop` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `tree_act4_whispering_rotunda_and_drone_escape` | [yes](captures/classic-safe-114-dialogue-tree_act4_whispering_rotunda_and_drone_escape-rotunda_acoustic_plinth_study.webp) | [yes, tile 199](captures/sheet-free-east-tower-9.webp) | no, beyond verified interactions | no, outside lab scope |
| `tree_act5_pier43_dante_alliance` | [yes, tile 124](captures/sheet-classic-safe-6.webp) | [yes, tile 209](captures/sheet-free-east-tower-9.webp) | no, beyond verified interactions | no, outside lab scope |
| `tree_act5_alcatraz_radar_and_powerhouse` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `tree_act5_broadway_double_cross` | [yes, tile 97](captures/sheet-classic-powerhouse-5.webp) | [yes, tile 3](captures/sheet-free-cellhouse-threshold-1.webp) | no, beyond verified interactions | no, outside lab scope |
| `tree_act5_citadel_vault_showdown` | [yes, tile 102](captures/sheet-classic-powerhouse-5.webp) | [yes, tile 8](captures/sheet-free-cellhouse-threshold-1.webp) | no, beyond verified interactions | no, outside lab scope |
| `tree_act5_sunny_alamo_epilogue` | [yes, tile 111](captures/sheet-classic-powerhouse-5.webp) | [yes, tile 17](captures/sheet-free-cellhouse-threshold-1.webp) | no, beyond verified interactions | no, outside lab scope |
| `tree_act5_fail_substation_600v_arc` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `tree_act5_fail_powder_magazine_clatter` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `tree_act5_fail_midnight_radar_shoal` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `tree_act5_fail_citadel_flood_trap` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `tree_act5_fail_cellar_fuse_arc` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `tree_act5_fail_sutro_seawall_surge` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `tree_act5_fail_wharf_snoop_caught` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `tree_act5_fail_palace_drone_catch` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `phone_dad_act1_2_counsel` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `phone_dad_act3_wayfarer_subpoena` | [yes, tile 2](captures/sheet-classic-post-subpoena-1.webp) | [yes, tile 129](captures/sheet-free-east-tower-6.webp) | no, beyond verified interactions | no, outside lab scope |
| `phone_dad_act4_5_shell_and_citadel` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `phone_nate_act1_victorian_and_wigwag` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `phone_nate_act2_fort_point_ordnance` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `phone_nate_act3_sutro_and_1907_engineering` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `phone_nate_act4_5_exposition_and_alcatraz` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `phone_cousins_act1_alamo_and_presidio` | [yes, tile 28](captures/sheet-classic-continues-2.webp) | [yes, tile 31](captures/sheet-free-cellar-lane-2.webp) | [yes, tile 35](captures/sheet-mobile-extended-2.webp) | no, outside lab scope |
| `phone_cousins_act2_wharf_and_fort_point` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `phone_cousins_act3_lands_end_and_lidar` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `phone_cousins_act4_marina_gala_and_forensics` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `phone_cousins_act5_alcatraz_midnight_finale` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `phone_brothers_act1_2_smuggling_file` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `phone_brothers_act3_4_syndicate_and_snoop` | [yes, tile 94](captures/sheet-classic-post-subpoena-4.webp) | [yes, tile 152](captures/sheet-free-east-tower-7.webp) | no, beyond verified interactions | no, outside lab scope |
| `phone_brothers_act5_alcatraz_tactics` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `phone_client_act1_hospital_checkin` | [yes, tile 38](captures/sheet-classic-continues-2.webp) | [yes, tile 26](captures/sheet-free-cellar-lane-2.webp) | [yes, tile 27](captures/sheet-mobile-extended-2.webp) | no, outside lab scope |
| `phone_client_act2_3_cloned_voice_and_1907` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |
| `phone_client_act4_5_betrayal_and_citadel` | no, beyond verified interactions | no, beyond verified interactions | no, beyond verified interactions | no, outside lab scope |

## Examine items

| Entry | Classic | Free Roam | Mobile case | Mobile puzzle lab |
|---|---|---|---|---|
| `item_silver_trident_cufflink` | [yes, tile 9](captures/sheet-classic-continues-1.webp) front, [back, tile 10](captures/sheet-classic-continues-1.webp) | [yes, tile 9](captures/sheet-free-cellar-lane-1.webp) front, [back, tile 10](captures/sheet-free-cellar-lane-1.webp) | [yes, tile 8](captures/sheet-mobile-extended-1.webp) front, [back, tile 9](captures/sheet-mobile-extended-1.webp) | no, outside lab scope |
| `item_glass_fuses_set` | [yes, tile 55](captures/sheet-classic-continues-3.webp) front, [back, tile 56](captures/sheet-classic-continues-3.webp) | [yes, tile 43](captures/sheet-free-cellar-lane-2.webp) front, [back, tile 44](captures/sheet-free-cellar-lane-2.webp) | [yes, tile 47](captures/sheet-mobile-extended-2.webp) front, [back, tile 48](captures/sheet-mobile-extended-2.webp) | no, outside lab scope |
| `item_iron_sash_weights` | [yes, tile 57](captures/sheet-classic-continues-3.webp) front, [back, tile 58](captures/sheet-classic-continues-3.webp) | [yes, tile 45](captures/sheet-free-cellar-lane-2.webp) front, [back, tile 46](captures/sheet-free-cellar-lane-2.webp) | [yes, tile 49](captures/sheet-mobile-extended-3.webp) front, [back, tile 50](captures/sheet-mobile-extended-3.webp) | no, outside lab scope |
| `item_rolltop_desk_key` | [yes, tile 73](captures/sheet-classic-continues-4.webp) front, [back, tile 74](captures/sheet-classic-continues-4.webp) | [yes, tile 14](captures/sheet-free-cellar-return-1.webp) front, [back, tile 15](captures/sheet-free-cellar-return-1.webp) | [yes, tile 65](captures/sheet-mobile-portrait-edge-3.webp) front, [back, tile 66](captures/sheet-mobile-portrait-edge-3.webp) | no, outside lab scope |
| `item_sf_clipper_transit_pass` | [yes, tile 69](captures/sheet-classic-continues-3.webp) front, [back, tile 70](captures/sheet-classic-continues-3.webp) | [yes, tile 10](captures/sheet-free-cellar-return-1.webp) front, [back, tile 11](captures/sheet-free-cellar-return-1.webp) | [yes, tile 61](captures/sheet-mobile-portrait-edge-3.webp) front, [back, tile 62](captures/sheet-mobile-portrait-edge-3.webp) | no, outside lab scope |
| `item_ordnance_map_half_a` | [yes, tile 71](captures/sheet-classic-continues-3.webp) front, [back, tile 72](captures/sheet-classic-continues-3.webp) | [yes, tile 12](captures/sheet-free-cellar-return-1.webp) front, [back, tile 13](captures/sheet-free-cellar-return-1.webp) | [yes, tile 63](captures/sheet-mobile-portrait-edge-3.webp) front, [back, tile 64](captures/sheet-mobile-portrait-edge-3.webp) | no, outside lab scope |
| `item_wigwag_cipher_disc` | [yes, tile 117](captures/sheet-classic-continues-5.webp) front, [back, tile 118](captures/sheet-classic-continues-5.webp) | [yes, tile 51](captures/sheet-free-cellar-return-3.webp) front, [back, tile 52](captures/sheet-free-cellar-return-3.webp) | no, acquired but Examine unverified | no, outside lab scope |
| `item_fort_point_ordnance_pass` | [yes, tile 119](captures/sheet-classic-continues-5.webp) front, [back, tile 120](captures/sheet-classic-continues-5.webp) | [yes, tile 53](captures/sheet-free-cellar-return-3.webp) front, [back, tile 54](captures/sheet-free-cellar-return-3.webp) | no, acquired but Examine unverified | no, outside lab scope |
| `item_silver_wharf_quarters` | [yes, tile 125](captures/sheet-classic-continues-6.webp) front, [back, tile 126](captures/sheet-classic-continues-6.webp) | [yes, tile 76](captures/sheet-free-cellar-return-4.webp) front, [back, tile 77](captures/sheet-free-cellar-return-4.webp) | no, item unreached | no, outside lab scope |
| `item_coco_fog_crisp_bar` | [yes, tile 123](captures/sheet-classic-continues-6.webp) front, [back, tile 124](captures/sheet-classic-continues-6.webp) | [yes, tile 74](captures/sheet-free-cellar-return-4.webp) front, [back, tile 75](captures/sheet-free-cellar-return-4.webp) | no, item unreached | no, outside lab scope |
| `item_brass_bell_charm` | [yes, tile 153](captures/sheet-classic-continues-7.webp) front, [back, tile 154](captures/sheet-classic-continues-7.webp) | [yes, tile 95](captures/sheet-free-cellar-return-4.webp) front, [back, tile 96](captures/sheet-free-cellar-return-4.webp) | no, item unreached | no, outside lab scope |
| `item_otis_substation_wrench` | [yes, tile 151](captures/sheet-classic-continues-7.webp) front, [back, tile 152](captures/sheet-classic-continues-7.webp) | [yes, tile 93](captures/sheet-free-cellar-return-4.webp) front, [back, tile 94](captures/sheet-free-cellar-return-4.webp) | no, item unreached | no, outside lab scope |
| `item_rogue_lora_transceiver` | [yes, tile 160](captures/sheet-classic-continues-7.webp) front, [back, tile 161](captures/sheet-classic-continues-7.webp) | [yes, tile 29](captures/sheet-free-east-tower-2.webp) front, [back, tile 30](captures/sheet-free-east-tower-2.webp) | no, item unreached | no, outside lab scope |
| `item_helmholtz_resonator_gauge` | [yes, tile 121](captures/sheet-classic-continues-6.webp) front, [back, tile 122](captures/sheet-classic-continues-6.webp) | [yes, tile 55](captures/sheet-free-cellar-return-3.webp) front, [back, tile 56](captures/sheet-free-cellar-return-3.webp) | no, item unreached | no, outside lab scope |
| `item_wooden_elevation_quoins` | [yes, tile 172](captures/sheet-classic-continues-8.webp) front, [back, tile 173](captures/sheet-classic-continues-8.webp) | [yes, tile 33](captures/sheet-free-east-tower-2.webp) front, [back, tile 34](captures/sheet-free-east-tower-2.webp) | no, item unreached | no, outside lab scope |
| `item_artifact_bastion_ring` | [yes, tile 183](captures/sheet-classic-escape-8.webp) front, [back, tile 184](captures/sheet-classic-escape-8.webp) | [yes, tile 63](captures/sheet-free-east-tower-3.webp) front, [back, tile 64](captures/sheet-free-east-tower-3.webp) | no, item unreached | no, outside lab scope |
| `item_civil_war_ramrod_hook_kit` | no, acquired but Examine unverified | no, acquired but Examine unverified | no, item unreached | no, outside lab scope |
| `item_rusted_sluice_valve_wheel` | no, acquired but Examine unverified | no, acquired but Examine unverified | no, item unreached | no, outside lab scope |
| `item_ada_copper_stereoscope` | [yes, tile 213](captures/sheet-classic-escape-9.webp) front, [back, tile 214](captures/sheet-classic-escape-9.webp) | [yes, tile 93](captures/sheet-free-east-tower-4.webp) front, [back, tile 94](captures/sheet-free-east-tower-4.webp) | no, item unreached | no, outside lab scope |
| `item_1907_commutator_brush_set` | no, acquired but Examine unverified | no, acquired but Examine unverified | no, item unreached | no, outside lab scope |
| `item_1907_meniscus_lens` | [yes, tile 215](captures/sheet-classic-escape-9.webp) front, [back, tile 216](captures/sheet-classic-escape-9.webp) | [yes, tile 95](captures/sheet-free-east-tower-4.webp) front, [back, tile 96](captures/sheet-free-east-tower-4.webp) | no, item unreached | no, outside lab scope |
| `item_1907_sea_cliff_ring` | [yes, tile 228](captures/sheet-classic-escape-10.webp) front, [back, tile 229](captures/sheet-classic-escape-10.webp) | [yes, tile 106](captures/sheet-free-east-tower-5.webp) front, [back, tile 107](captures/sheet-free-east-tower-5.webp) | no, item unreached | no, outside lab scope |
| `item_otis_cabinet_hex_key` | [yes, tile 149](captures/sheet-classic-continues-7.webp) front, [back, tile 150](captures/sheet-classic-continues-7.webp) | [yes, tile 91](captures/sheet-free-cellar-return-4.webp) front, [back, tile 92](captures/sheet-free-cellar-return-4.webp) | no, item unreached | no, outside lab scope |
| `item_infrared_prism_mirror` | [yes, tile 86](captures/sheet-classic-continues-4.webp) front, [back, tile 87](captures/sheet-classic-continues-4.webp) | [yes, tile 32](captures/sheet-free-cellar-return-2.webp) front, [back, tile 33](captures/sheet-free-cellar-return-2.webp) | [yes, tile 78](captures/sheet-mobile-portrait-edge-4.webp) front, [back, tile 79](captures/sheet-mobile-portrait-edge-4.webp) | no, outside lab scope |
| `item_artifact_sea_cliff_ring` | [yes, tile 244](captures/sheet-classic-escape-11.webp) front, [back, tile 245](captures/sheet-classic-escape-11.webp) | [yes, tile 121](captures/sheet-free-east-tower-6.webp) front, [back, tile 122](captures/sheet-free-east-tower-6.webp) | no, item unreached | no, outside lab scope |
| `item_wayfarer_lidar_capture_drive` | [yes, tile 39](captures/sheet-classic-post-subpoena-2.webp) front, [back, tile 40](captures/sheet-classic-post-subpoena-2.webp) | [yes, tile 132](captures/sheet-free-east-tower-6.webp) front, [back, tile 133](captures/sheet-free-east-tower-6.webp) | no, item unreached | no, outside lab scope |
| `item_crissy_field_ordnance_ledger_key` | [yes, tile 104](captures/sheet-classic-post-subpoena-5.webp) front, [back, tile 105](captures/sheet-classic-post-subpoena-5.webp) | [yes, tile 159](captures/sheet-free-east-tower-7.webp) front, [back, tile 160](captures/sheet-free-east-tower-7.webp) | no, item unreached | no, outside lab scope |
| `item_pier43_fog_bell_mallet` | [yes, tile 162](captures/sheet-classic-continues-7.webp) front, [back, tile 163](captures/sheet-classic-continues-7.webp) | [yes, tile 31](captures/sheet-free-east-tower-2.webp) front, [back, tile 32](captures/sheet-free-east-tower-2.webp) | no, item unreached | no, outside lab scope |
| `item_cloned_voicemail_microcassette` | [yes, tile 41](captures/sheet-classic-powerhouse-2.webp) front, [back, tile 42](captures/sheet-classic-powerhouse-2.webp) | [yes, tile 172](captures/sheet-free-east-tower-8.webp) front, [back, tile 173](captures/sheet-free-east-tower-8.webp) | no, item unreached | no, outside lab scope |
| `item_1915_scintillator_color_gobos` | no, acquired but Examine unverified | no, acquired but Examine unverified | no, item unreached | no, outside lab scope |
| `item_1915_brass_exposition_chimes` | [yes, tile 106](captures/sheet-classic-post-subpoena-5.webp) front, [back, tile 107](captures/sheet-classic-post-subpoena-5.webp) | [yes, tile 161](captures/sheet-free-east-tower-7.webp) front, [back, tile 162](captures/sheet-free-east-tower-7.webp) | no, item unreached | no, outside lab scope |
| `item_artifact_sentinel_ring` | [yes, tile 43](captures/sheet-classic-powerhouse-2.webp) front, [back, tile 44](captures/sheet-classic-powerhouse-2.webp) | [yes, tile 215](captures/sheet-free-east-tower-9.webp) front, [back, tile 216](captures/sheet-free-east-tower-9.webp) | no, item unreached | no, outside lab scope |
| `item_powerhouse_synchroscope_fuse` | [yes, tile 132](captures/sheet-classic-safe-6.webp) front, [back, tile 133](captures/sheet-classic-safe-6.webp) | [yes, tile 217](captures/sheet-free-east-tower-10.webp) front, [back, tile 218](captures/sheet-free-east-tower-10.webp) | no, item unreached | no, outside lab scope |
| `item_broadway_citadel_hatch_key` | no, acquired but Examine unverified | no, acquired but Examine unverified | no, item unreached | no, outside lab scope |
| `item_1854_octagonal_gold_slugs` | no, acquired but Examine unverified | no, acquired but Examine unverified | no, item unreached | no, outside lab scope |

## Examine documents

| Entry | Classic | Free Roam | Mobile case | Mobile puzzle lab |
|---|---|---|---|---|
| `doc_1854_white_squirrel_manifest` | no, document unreached | no, document unreached | no, available but Examine unverified | no, outside lab scope |
| `doc_1864_silas_triad_memorandum` | [yes, tile 75](captures/sheet-classic-continues-4.webp) front, [back, tile 76](captures/sheet-classic-continues-4.webp) | [yes, tile 16](captures/sheet-free-cellar-return-1.webp) front, [back, tile 17](captures/sheet-free-cellar-return-1.webp) | [yes, tile 67](captures/sheet-mobile-portrait-edge-3.webp) front, [back, tile 68](captures/sheet-mobile-portrait-edge-3.webp) | no, outside lab scope |
| `doc_1864_point_lobos_wigwag_telegram` | [yes, tile 127](captures/sheet-classic-continues-6.webp) front, [back, tile 128](captures/sheet-classic-continues-6.webp) | [yes, tile 57](captures/sheet-free-cellar-return-3.webp) front, [back, tile 58](captures/sheet-free-cellar-return-3.webp) | no, available but Examine unverified | no, outside lab scope |
| `doc_1864_coastal_artillery_azimuth_ledger` | [yes, tile 129](captures/sheet-classic-continues-6.webp) front, [back, tile 130](captures/sheet-classic-continues-6.webp) | [yes, tile 59](captures/sheet-free-cellar-return-3.webp) front, [back, tile 60](captures/sheet-free-cellar-return-3.webp) | no, document unreached | no, outside lab scope |
| `doc_1858_fort_point_counterscarp_blueprint` | [yes, tile 175](captures/sheet-classic-continues-8.webp) front, [back, tile 176](captures/sheet-classic-continues-8.webp) | [yes, tile 56](captures/sheet-free-east-tower-3.webp) front, [back, tile 57](captures/sheet-free-east-tower-3.webp) | no, document unreached | no, outside lab scope |
| `doc_1859_citadel_assay_displacement_plate` | no, available but Examine unverified | no, available but Examine unverified | no, document unreached | no, outside lab scope |
| `doc_1864_alcatraz_citadel_treasury_manifest` | no, available but Examine unverified | no, available but Examine unverified | no, document unreached | no, outside lab scope |
| `doc_1896_sutro_baths_sluice_diagram` | [yes, tile 196](captures/sheet-classic-escape-9.webp) front, [back, tile 197](captures/sheet-classic-escape-9.webp) | [yes, tile 78](captures/sheet-free-east-tower-4.webp) front, [back, tile 79](captures/sheet-free-east-tower-4.webp) | no, document unreached | no, outside lab scope |
| `doc_1907_ada_sea_cave_leather_diary` | [yes, tile 217](captures/sheet-classic-escape-10.webp) front, [back, tile 218](captures/sheet-classic-escape-10.webp) | [yes, tile 97](captures/sheet-free-east-tower-5.webp) front, [back, tile 98](captures/sheet-free-east-tower-5.webp) | no, document unreached | no, outside lab scope |
| `doc_1907_barbary_ring_extortion_note` | no, document unreached | no, document unreached | no, document unreached | no, outside lab scope |
| `doc_1907_edison_bipolar_dynamo_chart` | [yes, tile 219](captures/sheet-classic-escape-10.webp) front, [back, tile 220](captures/sheet-classic-escape-10.webp) | [yes, tile 99](captures/sheet-free-east-tower-5.webp) front, [back, tile 100](captures/sheet-free-east-tower-5.webp) | no, document unreached | no, outside lab scope |
| `doc_1907_camera_obscura_refraction_log` | [yes, tile 221](captures/sheet-classic-escape-10.webp) front, [back, tile 222](captures/sheet-classic-escape-10.webp) | [yes, tile 101](captures/sheet-free-east-tower-5.webp) front, [back, tile 102](captures/sheet-free-east-tower-5.webp) | no, document unreached | no, outside lab scope |
| `doc_1907_golden_gate_oracle_patent` | [yes, tile 230](captures/sheet-classic-escape-10.webp) front, [back, tile 231](captures/sheet-classic-escape-10.webp) | [yes, tile 108](captures/sheet-free-east-tower-5.webp) front, [back, tile 109](captures/sheet-free-east-tower-5.webp) | no, document unreached | no, outside lab scope |
| `doc_1907_scorched_pythia_ocr_reconstruction` | [yes, tile 131](captures/sheet-classic-continues-6.webp) front, [back, tile 132](captures/sheet-classic-continues-6.webp) | [yes, tile 61](captures/sheet-free-cellar-return-3.webp) front, [back, tile 62](captures/sheet-free-cellar-return-3.webp) | no, available but Examine unverified | no, outside lab scope |
| `doc_1915_maybeck_scintillator_and_rotunda_notes` | [yes, tile 65](captures/sheet-classic-powerhouse-3.webp) front, [back, tile 66](captures/sheet-classic-powerhouse-3.webp) | [yes, tile 193](captures/sheet-free-east-tower-9.webp) front, [back, tile 194](captures/sheet-free-east-tower-9.webp) | no, document unreached | no, outside lab scope |
| `doc_2026_eleanor_flight_summons_letter` | [yes, tile 11](captures/sheet-classic-continues-1.webp) front, [back, tile 12](captures/sheet-classic-continues-1.webp) | [yes, tile 11](captures/sheet-free-cellar-lane-1.webp) front, [back, tile 12](captures/sheet-free-cellar-lane-1.webp) | [yes, tile 10](captures/sheet-mobile-extended-1.webp) front, [back, tile 11](captures/sheet-mobile-extended-1.webp) | no, outside lab scope |
| `doc_2026_victorian_knob_and_tube_wiring_card` | [yes, tile 59](captures/sheet-classic-continues-3.webp) front, [back, tile 60](captures/sheet-classic-continues-3.webp) | [yes, tile 47](captures/sheet-free-cellar-lane-2.webp) front, [back, tile 48](captures/sheet-free-cellar-lane-2.webp) | [yes, tile 51](captures/sheet-mobile-portrait-edge-3.webp) front, [back, tile 52](captures/sheet-mobile-portrait-edge-3.webp) | no, outside lab scope |
| `doc_2026_julian_north_beach_pawn_and_arrears` | [yes, tile 77](captures/sheet-classic-continues-4.webp) front, [back, tile 78](captures/sheet-classic-continues-4.webp) | [yes, tile 22](captures/sheet-free-cellar-return-1.webp) front, [back, tile 23](captures/sheet-free-cellar-return-1.webp) | [yes, tile 69](captures/sheet-mobile-portrait-edge-3.webp) front, [back, tile 70](captures/sheet-mobile-portrait-edge-3.webp) | no, outside lab scope |
| `doc_2026_pythia_presidio_archive_contract` | [yes, tile 79](captures/sheet-classic-continues-4.webp) front, [back, tile 80](captures/sheet-classic-continues-4.webp) | [yes, tile 24](captures/sheet-free-cellar-return-1.webp) front, [back, tile 25](captures/sheet-free-cellar-return-2.webp) | [yes, tile 71](captures/sheet-mobile-portrait-edge-3.webp) front, [back, tile 72](captures/sheet-mobile-portrait-edge-3.webp) | no, outside lab scope |
| `doc_2026_alamo_square_wayfarer_neighborhood_log` | [yes, tile 81](captures/sheet-classic-continues-4.webp) front, [back, tile 82](captures/sheet-classic-continues-4.webp) | [yes, tile 26](captures/sheet-free-cellar-return-2.webp) front, [back, tile 27](captures/sheet-free-cellar-return-2.webp) | [yes, tile 73](captures/sheet-mobile-portrait-edge-4.webp) front, [back, tile 74](captures/sheet-mobile-portrait-edge-4.webp) | no, outside lab scope |
| `doc_2026_otis_substation_and_arcade_journal` | [yes, tile 155](captures/sheet-classic-continues-7.webp) front, [back, tile 156](captures/sheet-classic-continues-7.webp) | [yes, tile 97](captures/sheet-free-cellar-return-5.webp) front, [back, tile 98](captures/sheet-free-cellar-return-5.webp) | no, document unreached | no, outside lab scope |
| `doc_2026_oracle_edge_ai_board_teardown_memo` | [yes, tile 246](captures/sheet-classic-escape-11.webp) front, [back, tile 247](captures/sheet-classic-escape-11.webp) | [yes, tile 123](captures/sheet-free-east-tower-6.webp) front, [back, tile 124](captures/sheet-free-east-tower-6.webp) | no, document unreached | no, outside lab scope |
| `doc_2026_wayfarer_lidar_subpoena_report` | [yes, tile 75](captures/sheet-classic-post-subpoena-4.webp) front, [back, tile 76](captures/sheet-classic-post-subpoena-4.webp) | [yes, tile 134](captures/sheet-free-east-tower-6.webp) front, [back, tile 135](captures/sheet-free-east-tower-6.webp) | no, document unreached | no, outside lab scope |
| `doc_2026_presidio_ig_embezzlement_audit` | [yes, tile 108](captures/sheet-classic-post-subpoena-5.webp) front, [back, tile 109](captures/sheet-classic-post-subpoena-5.webp) | [yes, tile 163](captures/sheet-free-east-tower-7.webp) front, [back, tile 164](captures/sheet-free-east-tower-7.webp) | no, document unreached | no, outside lab scope |
| `doc_2026_tessa_antiquities_collector_correspondence` | no, document unreached | no, document unreached | no, document unreached | no, outside lab scope |
| `doc_2026_dante_pier43_ais_and_charter_log` | [yes, tile 110](captures/sheet-classic-post-subpoena-5.webp) front, [back, tile 111](captures/sheet-classic-post-subpoena-5.webp) | [yes, tile 165](captures/sheet-free-east-tower-7.webp) front, [back, tile 166](captures/sheet-free-east-tower-7.webp) | no, document unreached | no, outside lab scope |
| `doc_1851_flying_cloud_watch_bell_chart` | [yes, tile 112](captures/sheet-classic-post-subpoena-5.webp) front, [back, tile 113](captures/sheet-classic-post-subpoena-5.webp) | [yes, tile 167](captures/sheet-free-east-tower-7.webp) front, [back, tile 168](captures/sheet-free-east-tower-7.webp) | no, document unreached | no, outside lab scope |
| `doc_2026_pythia_voice_clone_and_spectrogram_report` | [yes, tile 89](captures/sheet-classic-powerhouse-4.webp) front, [back, tile 90](captures/sheet-classic-powerhouse-4.webp) | [yes, tile 174](captures/sheet-free-east-tower-8.webp) front, [back, tile 175](captures/sheet-free-east-tower-8.webp) | no, document unreached | no, outside lab scope |
| `doc_2026_pythia_series_b_panic_and_tessa_emails` | [yes, tile 91](captures/sheet-classic-powerhouse-4.webp) front, [back, tile 92](captures/sheet-classic-powerhouse-4.webp) | [yes, tile 196](captures/sheet-free-east-tower-9.webp) front, [back, tile 197](captures/sheet-free-east-tower-9.webp) | no, document unreached | no, outside lab scope |
| `doc_2026_dante_alcatraz_shoal_radar_chart` | [yes, tile 93](captures/sheet-classic-powerhouse-4.webp) front, [back, tile 94](captures/sheet-classic-powerhouse-4.webp) | [yes, tile 219](captures/sheet-free-east-tower-10.webp) front, [back, tile 220](captures/sheet-free-east-tower-10.webp) | no, document unreached | no, outside lab scope |
