# Cliff House 1907 Finds & Story-Timing Manifest (`level_5b_cliff_house_1907`)

Round 5 upgrade of **Location 5b: 1907 Cliff House Throwback** (`zone_5b1_1907_ocean_parlor`, `zone_5b2_1907_camera_obscura`, `zone_5b3_1907_edison_dynamo`) to the Hawthorne / Presidio Round 4 find standard.

## 1. Story Flow, Exit Fix (P0-1) & Pickup Splits

- **Exit soft-lock fixed (P0-1):** `choice_1907_lock_ring_in_oracle_and_return` in `src/data/scripts/act3/cliff_house_1907_throwback.ts` no longer sets `time_is_day` or clears `era_is_1907` ahead of DAG completion, so `act3_exit_1907_to_present` completes cleanly, clears `throwback_1907` isolation, lands the player in `zone_5a3_basalt_sea_cave`, and unlocks `act3_confront_otis_family_secret`.
- **Stuck-save recovery:** `reconcileProgress` in `src/state/progression.ts` repairs older saves left stranded with `hid_1907_ring_in_oracle` set and `act3_exit_1907_to_present` incomplete, and backfills the three new 1907 pickup beats for pre-Round-5 saves.
- **Real 3D pickups (`throwback_1907` isolation expanded from 4 to 7 beats):**
  1. `act3_1907_collect_brushes` — pick up `item_1907_commutator_brush_set` from the walnut box on the 5b1 parlor trestle (`Cliff1907BrushBox`); required by Puzzle 04.
  2. `act3_1907_take_lens` — pick up `item_1907_meniscus_lens` from the arrived pneumatic carrier in 5b3 (`Cliff1907LensCarrierArrived`); required by Puzzle 11.
  3. `act3_1907_take_ring` — pick up `item_1907_sea_cliff_ring` from the unlatched azimuth niche in 5b2 (`seaCliffRingParts`); required by `act3_exit_1907_to_present`.
- **Puzzle gating & cleanup:** Retired `hotspot_5b2_pneumatic_hoist_receiver` (turret Puzzle 04 shortcut), `hotspot_5b1_oracle_1907_escapement` (2026 Puzzle 18 inside 1907), `hotspot_5b1_oracle_cam_ratios_clue` (unguarded exit workaround), and `hotspot_5b1_return_to_2026_seacave` (permanently locked floating exit). Added three exhibit hotspots (`hotspot_5b1_exhibit_barbary_note`, `hotspot_5b3_exhibit_dynamo_chart`, `hotspot_5b1_exhibit_oracle_schematic`).

## 2. GLB Story Nodes (`src/data/finds/cliff-house-1907.ts`)

All 11 single-material highlight nodes from `tools/blender/levels/cliff_house_1907_clues.py` are registered in `LEVEL_VISIBILITY.level_5b_cliff_house_1907.storyNodes`:

| GLB Node | Zone | Story Gate | Hotspots |
|---|---|---|---|
| `Cliff1907BrushBox` | 5b1 | `untilAcquired: item_1907_commutator_brush_set` | `hotspot_5b1_commutator_brush_set_item` |
| `Cliff1907OracleAlcoveTag` | 5b1 | `requiredNodeIds: [act3_enter_1907_throwback]` | `[]` |
| `Cliff1907ObscuraBlurred` | 5b2 | `retireWhen: [solved_puzzle_11_1907_camera_obscura]` | `hotspot_1907_concave_projection_table` |
| `Cliff1907ObscuraSharp` | 5b2 | `requiredNodeIds: [act3_1907_puzzle_11_camera_obscura]` | `hotspot_5b2_cutter_semaphore_clue`, `hotspot_1907_projected_cutter_horizon` |
| `Cliff1907NicheDoorClosed` | 5b2 | `retireWhen: [solved_puzzle_11_1907_camera_obscura]` | `hotspot_1907_periscope_ring_niche` |
| `Cliff1907NicheDoorOpen` | 5b2 | `requiredNodeIds: [act3_1907_puzzle_11_camera_obscura]` | `hotspot_5b2_sea_cliff_ring_item` |
| `Cliff1907LensCarrierStalled` | 5b3 | `retireWhen: [solved_puzzle_04_1907_edison_dynamo]` | `hotspot_1907_pneumatic_lens_hoist` |
| `Cliff1907LensCarrierArrived` | 5b3 | `requiredNodeIds: [act3_1907_puzzle_04_edison_dynamo]`, `untilAcquired: item_1907_meniscus_lens` | `hotspot_5b3_meniscus_lens_item` |
| `Cliff1907LensCarrierEmpty` | 5b3 | `requiredNodeIds: [act3_1907_take_lens]` | `[]` |
| `Cliff1907SwitchOpen` | 5b3 | `retireWhen: [solved_puzzle_04_1907_edison_dynamo]` | `[]` |
| `Cliff1907SwitchClosed` | 5b3 | `requiredNodeIds: [act3_1907_puzzle_04_edison_dynamo]` | `[]` |

## 3. React Story Props & Flat Painted Cards (`Cliff1907Finds.tsx`, `kit_1907_gingerbread.tsx`)

- **1907 Oracle booth (`kit_1907_gingerbread.tsx`):** Remodeled to match the Edwardian lady fortune-teller (pinned dark hair, brass collar, throat voice horn — no moustache or turban), with folded draw batches to preserve 5b1 Mobile draw headroom; closed mahogany maintenance apron before Puzzle 11, open apron after Puzzle 11 revealing five prime brass cams (`17, 11, 23, 13, 19`), crimson velvet tray, and schematic face; plus parlor counter leather satchel and vestibule case-knife.
- **Turret & cellar props:** Removed the pre-existing React lens disc at `(4.5, 1.38, -2.7)` that covered the GLB carriers; gated the cutter flash spot (`(-0.38, 1.0165, -0.42)`) to Puzzle 11 inside the sharp projection cutout; added reactive 3D Sea-Cliff Ring at `(0, 1.22, -1.52)` (`P11 + untilAcquired`) and periscope lens in Slot B after Puzzle 11; paired twin Weston voltmeter casings with dead/live disc dial cards.
- **Painted cards (all 22 atlas tiles in `cliff1907-decals.webp`, 1 merged draw per zone on every tier):** `barbary-note`, `trestle-blueprint`, `dray-tag` (×2), `oracle-dray-tag`, `register-left/right`, `register-no-sale`, `plate-tower-stair`, `plate-engine-stair`, `oracle-marquee`, `sketchbook-left/right`, `azimuth-arc`, `table-signal-grid` (disc UVs with flash-spot hole), `dynamo-chart` (moved bench `(7.51, 0.92, 4.34)`), `magda-slate`, `switch-nameplate`, `weston-dial-dead/live` (×2 each, disc UVs), `dynamo-plate-no1/no2`, `seacave-board`.

## 4. Evidence Plates & Documents (`plates-cliff-house-1907.ts`, `era-1907-cliff-house-documents.ts`)

- **13 painted close-ups wired:** `clue_1907_cutter_semaphore_coords`, `clue_1907_oracle_cam_tooth_ratios`, `item_1907_commutator_brush_set`, `item_1907_meniscus_lens`, `item_1907_sea_cliff_ring`, `cliff1907_barbary_note`, `cliff1907_dynamo_chart`, `cliff1907_dray_tag`, `cliff1907_chalk_slate`, `cliff1907_blueprints`, `cliff1907_sketchbook`, `cliff1907_oracle_apron`, `cliff1907_dynamo_gauges`. Both 1907 clues are rereadable once found.
- **Documents reconciled:** Removed contradictory trim/band numbers from `doc_1907_edison_bipolar_dynamo_chart` and aligned Dynamo A/B naming; aligned the Oracle patent drayage tag consignment time to `6:00 AM` (`six o'clock`); updated zoom rects in `src/data/examine/documents.ts` for the three repainted 1907 document plates.

## 5. Automated Verification (`tests/find-standard-cliff-house-1907.test.ts`)

31 checks covering manifest completeness, all 22 atlas tiles, 11 GLB story nodes, 13 evidence plates, full-story timing across all 7 1907 beats, Mobile/Laptop/Ultra 5-point GLB ray-casts of every painted card, Classic & Free-Roam reachability, P0-1 exit completion & stuck-save repair, and retired Puzzle 04 turret / Puzzle 18 1907 hotspots.
