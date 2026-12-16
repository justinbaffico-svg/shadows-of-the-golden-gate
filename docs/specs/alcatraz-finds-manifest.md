# Alcatraz finds manifest and story timing

Round 5 (2026-11-30), level 7 (`level_7_alcatraz`, zones 7a to 7c). Same standard as `hawthorne-finds-manifest.md` and `wharf-finds-manifest.md`, checked by `tests/find-standard-alcatraz.test.ts`. Inputs:

- the survey (`~/personal/nancy-drew-lanes-logs/alcatraz-survey/SURVEY.md`);
- the geometry lane (`~/personal/nancy-drew-lanes-logs/stills/alcatraz-geometry/HANDOFF.md`): 2 story nodes, ray-measured decal backings, the stepped chests I-IV;
- the art lane (`src/data/finds/alcatraz-atlas.json`, 13 tiles in `alcatraz-decals.webp`, 10 close-ups in `public/assets/art/clues/`).

## Where things live

| What | File |
|---|---|
| Story gates (`ARRIVAL_7A`, `POWERED`, `HATCH_OPEN`, `VAULT_OPEN`) and the glb story nodes | `src/data/finds/alcatraz.ts` (`ALCATRAZ_STORY_NODES`), registered as `storyNodes` in `src/levels/registry.ts` |
| Finds, story-state props and painted cards: zone, spot, support, words, gate | `src/scenes/loc7_alcatraz/AlcatrazFinds.tsx` (`ALCATRAZ_FINDS`, `ALCATRAZ_PROPS`, `alcatrazCards()`, `alcatrazFindAnchor()`) |
| Fuse, pilot lamps, door, bolts, water, casket and slugs, beam, panorama | `src/scenes/loc7_alcatraz/alcatraz_level_props.tsx` |
| The 10 painted close-ups | `src/data/examine/plates-alcatraz.ts`, spread into `EVIDENCE_PLATES` |
| Who stands where (Cell 14-D, the grate, the assay table) | `src/state/character-presence.ts` (`stand`), `src/scenes/CharacterStandees.tsx` |
| Snatched Sentinel Ring kept out of the satchel | `visibleInventory` / `isItemSnatched` in `src/state/items.ts` (tray, HUD, item cycling) |
| The automated check | `tests/find-standard-alcatraz.test.ts` (41 tests) |

## What the test checks

- **Manifest.** Every find, story prop and card names its zone, support, words and gate. Every support exists (a quoted object in the level script, a story node, or a named Alcatraz React mesh). All 13 atlas tiles are used once, at their pixel aspect. Both story nodes are registered with hotspots that exist. The nine retired hotspots are gone, and the five room barks are exhibits. The assay plate's title says 1864.
- **Story timing**, walking the whole story objective by objective:
  - no hotspot on a find or story node is live while the object is hidden;
  - the fuse, the slugs and the assay plate show only once their beat can start, and show when it is the objective;
  - every find, prop and card shows at some point;
  - the portcullis shows from the hatch to the vault and then lifts; the hoard shows only after the vault opens;
  - after the crossing the fuse lies on the dock, its hotspot live, until it is picked up; from Puzzle 06 it is seated;
  - saves made before the fuse split are credited with the new beat;
  - the snatched Sentinel Ring stays in `inventory` and `acquiredItemIds` (the DAG still requires it) but is hidden from the satchel until `recovered_snatched_sentinel_ring`.
- **Close-ups.** 10 plates (2 clues, 3 pickups, 5 exhibits), art on disk, no hardcoded cast names, both clues rereadable.
- **Geometry.** Each card's centre and four corners are ray-cast against `level_7_alcatraz.glb` on **Mobile, Laptop and Ultra** (tier nodes hidden per tier, story nodes as in the first state that shows the card). The door relief is probed against the React door disc. At most 12 mm proud or 4 mm in, parallel, on the named node or prop; the assay engraving must land on the vault brass. The dropped fuse's ferrules rest on the timber cap; the seated fuse clears the porcelain; the seven cradle slugs do not overlap; the counterfeit lies on the table. The bolts reach past the disc rim and draw 0.12 m in. Every hotspot marker is at least 15 mm outside every collider.
- **Reach.** Every Alcatraz hotspot is on screen from some Classic shot and in reach from some Free-Roam stance, with the documented exceptions below. The Classic road chain glides up and back, and each landing drops to Free-Roam within 1 m.
- **Staging.** T-STAGE-1 to T-STAGE-4 (below).

## Story nodes (glb)

| Node | Zone | Gate | Hotspots |
|---|---|---|---|
| `CitadelMoatPortcullis` | 7c | `passage_7b_alcatraz_citadel_hatch_open`, retires at `solved_puzzle_13_assay_triad_vault` | none |
| `TreasuryAlcoveHoard` (chests I-IV on stone steps, ledger, Folio V tube) | 7c | `solved_puzzle_13_assay_triad_vault` | `hotspot_7c_union_reserve_alcove`, `hotspot_7c_clue_triad_treasury_manifest` |

## Finds (hotspots on the objects)

Marker = aim point, zone-local. "Reach" is the interaction anchor when the object is beyond arm's reach of any stance.

| Find | Hotspot | Zone | Marker / facing | Gate | Support |
|---|---|---|---|---|---|
| `item_powerhouse_synchroscope_fuse` | `hotspot_7a_item_synchroscope_fuse` | 7a | (-1.6, 0.122, -10.5), [0, 0.6, 0.8] 80° | arrival, until taken | `dock_timber_cap` |
| `alcatraz_culprit_ribs` (exhibit) | `hotspot_7a_culprit_speedboats` | 7a | (-6.85, -0.40, -10.40), reach (-7.4, 0.4, -9.2) | arrival | `ribs` |
| `alcatraz_synchroscope` (exhibit) | `hotspot_7a_westinghouse_synchroscope` | 7a | (0, 3.15, 4.92), [0, 0, -1] 70° | arrival | `ph_machines` |
| `alcatraz_feeder_conduit_plaque` (exhibit) | `hotspot_7a_citadel_conduit_plaque` | 7a | (4.2, 1.4, 5.68), [0, 0, -1] 70° | arrival | `ph_machines` |
| `alcatraz_times_square_sign` (exhibit) | `hotspot_7b_broadway_painted_stencil` | 7b | (0, 3.9, 14.34), reach (0, 2.8, 12.8) | powered | `broadway_fittings` |
| `clue_1854_assay_specific_gravity_table` | `hotspot_7c_clue_assay_specific_gravity_table` | 7c | (-3.5, 1.14, 2.6), [0, 0.7, -0.7] 75° | hatch open | `assay` |
| `item_1854_octagonal_gold_slugs` | `hotspot_7c_item_octagonal_gold_slugs` | 7c | (-1.75, 1.30, 1.78), [0, 0.7, -0.7] 75° | hatch open, until taken | `gold-slug-casket` |
| `alcatraz_triad_door` (exhibit) | `hotspot_7c_triad_vault_door` | 7c | (0, 2.8, 7.95), [0, 0, -1] 70° | hatch open; hotspot closes with the vault | `triad-door-disc` |
| `clue_alcatraz_triad_treasury_manifest` | `hotspot_7c_clue_triad_treasury_manifest` | 7c | (0, 1.115, 11.3), reach (0.4, 1.2, 9.6), no facing (see open issues) | `TreasuryAlcoveHoard` | `TreasuryAlcoveHoard` |

Other re-anchored hotspots (barks, puzzles, talks): lighthouse (facing toward the light), the empty fuse clips (-2.2, 1.35, 5.10), Puzzle 06 on the centre panel (0, 1.45, 5.10), the tier-2 gallery rail (-2.15, 3.93, -4.0), the hatch lock (-0.6, 0.24, -1.72), Cell 14-D's bars (3.10, 1.45, -2.5), the casemate pier (3.78, 2.0, -3.15), the cistern water (-5.2, -0.05, -1.5), the lid of chest I (-1.05, 1.13, 9.9), the balance beam (-3.0, 1.72, 2.2). Talk anchors: double-cross (-1.35, 1.4, -1.2), showdown (-3.45, 1.4, 1.15). Transitions to and from the cellhouse face their doors.

**Retired (9):** `hotspot_7a_puzzle_24_radar_crossing` (played at Pier 43), `hotspot_7a_dialogue_fail_radar_shoal` and `hotspot_7c_dialogue_fail_citadel_flood_trap` (they play on a failed puzzle), `hotspot_7a_dialogue_phone_cousins_finale` and `hotspot_7c_dialogue_phone_dad_citadel` (phone UI), `hotspot_7b_item_citadel_hatch_key` (never live; handed over in the talk), `hotspot_7b_utility_powerhouse_relay` (second Puzzle 06 entry; its presentation anchor is gone too), `hotspot_7c_1864_assay_plate` and `hotspot_7c_octagonal_slug_casket` (barks stacked on the clue and the slugs; the slug bark is now the slugs' plate caption).

## Painted cards (13 tiles, `alcatraz-decals.webp`)

One merged draw per zone on every tier. 7a pays for it by merging the two lighthouse beam cones. The door relief is its own draw inside the swinging door leaf.

| Tile | Zone | Centre / normal | Support | Gate |
|---|---|---|---|---|
| T0 `conduit_plaque` | 7a | (4.2, 1.40, 5.70) / -z | `ph_machines` brass plate | arrival |
| T1 `aux_diesel_strip` (Laptop and Ultra) | 7a | (-1.943, 0.36, 5.238) / -z, 0.80 x 0.07 | `switchboard` Laptop brass strip | arrival |
| T2 `rib_number` | 7a | (-6.814, -0.63, -10.048) / yaw -2.3° | `ribs` RIB A console | arrival |
| T3 `cell_14d_plate` | 7b | (3.13, 2.49, -2.5) / -x | `cells` head rail | powered |
| T4 `times_square_sign` | 7b | (0, 3.90, 14.37) / -z | `broadway_fittings` board | powered |
| T5 `assay_plate` | 7c | (-3.5, 1.13, 2.6) / up | `assay` brass plate | hatch open |
| T6 `treasury_ledger` | 7c | (0, 1.10, 11.30) / up | `TreasuryAlcoveHoard` | vault open |
| T7 `folio_v_blueprint` | 7c | (0, 1.00, 10.98) / up | `treasury` plinth | vault open |
| T8a-d `chest_i` to `chest_iv` | 7c | (∓1.05, 0.84, 9.6), (∓1.05, 1.29, 10.3) / -z | `TreasuryAlcoveHoard` | vault open |
| T9 `door_relief_annulus` | 7c | (0, 2.8, 8.15) / -z, on the door leaf | `triad-door-disc` | hatch open |

## Story-state props (React)

| Prop | Mesh | Gate | Notes |
|---|---|---|---|
| Dropped fuse and exciter handle | `dropped-400a-fuse` | arrival, until taken | (-1.6, 0.122, -10.5), yaw 0.45, on the timber cap; ribbed black T-grip on a brass yoke |
| Seated fuse | `seated-400a-fuse` | powered | (-2.2, 1.35, 5.12) in its clips, handle out toward the hall; same two draws |
| Casket | `gold-slug-casket` | hatch open | moved to the table's front right (-1.75, ·, 1.78) and lowered to 14 cm: at the old spot it hid the counterweight cradle behind it (the test checks every pocket is in view from the table shot and from the table's edge) |
| Slugs in the casket | `gold-slugs` | hatch open, until taken | eight |
| Seated slugs | `gold-slugs-seated` | vault open | seven in the cradle pockets (x = -2.1125 + k·0.0875, y 1.15, z 2.72, turned π/8), counterfeit at (-2.55, 1.11, 1.75) |
| Recess bezels | `triad-door-disc` | always (7c) | the three big brass tori became dark cast-iron bezels in the disc's draw; no idle motion |
| Seven bronze bolts | `prop-triad_vault_bolts` / `triad-door-bolts` | always (7c) | thrown 0.1 m past the rim; 0.12 m in once the vault opens; the C10 `bolts_retract` cue sinks them into the leaf. Their own draw, so the cue moves only the bolts (the studs stay put) |
| Seated Triad rings | in `triad-door-studs` | vault open | r 0.20 / 0.15 / 0.10, tube 0.018, on the spindle boss. Studs, rings and bolts use a mostly diffuse bronze: the citadel has no sky reflection, so fully metallic brass rendered black |
| Water | `citadel-water` in `prop-cistern_water` | always (7c) | one draw: cistern and channel at -0.10 and a floor sheet at 0.02 while flooded; -0.52 and no sheet once the vault opens |

## Story changes (DAG and scripts)

- **Fuse split.** Puzzle 24 no longer grants `item_powerhouse_synchroscope_fuse`. The new `act5_recover_dropped_powerhouse_fuse` (pickup, 7a, night, isolation `alcatraz_endgame`, hint chain `hint_27_recover_dropped_powerhouse_fuse`) does, and Puzzle 06 requires it. The dock talk (`alcatraz_dock_landing`) also grants it, so "Got the 400-amp fuse" is always true. Its hotspot still waits for the solved crossing. The walkthrough has one more step: 76 steps, plus the checkpoint after the epilogue.
- **Old saves.** `reconcileProgress` credits the new beat to a save past the crossing that holds the fuse or has solved Puzzle 06.
- **Doc title.** `doc_1859_citadel_assay_displacement_plate` is now titled "1864 Alcatraz Citadel Vault Plate: Archimedes Assay & 2:1 Triad Gear Ratio" (the `docId` stays).
- **C10.** The "ranger-rescue" shot is from `node_7c_dry_moat_bridge` with `yawDeg: 180`, looking back at the landing where the mariner stands. That node's yaw range now covers a full turn, so the 180° is not clamped. `bolts_retract` now drives `prop-triad_vault_bolts` (new entry in `STORY_PROP_MANIFEST`). The door itself is `static`.

## Staging (the Broadway founder fix)

- `CharacterPost.stand` and `StandeeCue.stand` give a figure an exact zone-local spot that needs no nav floor. The figure still carries its talk hotspot.
- The founder stands in Cell 14-D at `CELL_14D_STAND` = (3.70, 0, -2.07), which is level (-35.70, 9.0, -63.93): 0.55 m behind the bars, in the middle of the free floor between the bunk and the side wall (ray-measured). Before the rescue she carries the double-cross talk; after it she waits there, silent. The 7c casemate post is gone.
- The curator stands at the hatch's east lip (talk anchor (-1.35, 1.4, -1.2), 0.89 m from the lock) and, in the citadel, at the assay table's south-west corner (-3.45, 1.4, 1.15).
- **T-STAGE-1:** during the double-cross the founder is in the cell bounds, at y 9.0, carrying the talk; the curator is within 1 m of the lock.
- **T-STAGE-2:** the founder is never present in 7c (walk and checkpoints).
- **T-STAGE-3:** every staged figure in every checkpoint stands inside its own zone's volumes.
- **T-STAGE-4:** no cinematic shot stands a figure within 0.5 m of its own camera. Two older shots elsewhere still do (B2 `grate-slam` at `node_4b_magazine_iron_grate`, S7 `hazard` at `node_3d_office_threshold`). They are pinned in the test for their owners.

## Classic road chain (7a)

`node_7a_cliff_guard_walk` → `node_7a_road_foot` → `node_7a_road_l1` → `node_7a_road_l2` → `node_7a_road_l3` → `node_7a_cellhouse_forecourt`, one per landing at the foot of flights f1 to f4. Each looks up the road. The cellhouse door is framed from the forecourt, so `hotspot_7a_transition_cellhouse_broadway` is off the legacy Classic list. 7a's curated camera range is now 6 to 12. The legacy 7a room has no road, so the legacy audits skip these five nodes (`LEVEL_ONLY_CAMERA_NODES`); this test drives them on the level.

## GPU (Mobile, `verify:gpu` accounting)

| Zone | Props draws before → after | Notes |
|---|---|---|
| 7a | 11 → 11 | beam cones 2 → 1, cards +1 (T0, T2), handle in the fuse draws |
| 7b | 8 → 7 | hatch key removed, cards +1, beam 2 → 1 |
| 7c | 14 → 13 | three ring meshes and two water planes gone; bolts, relief, cards and one water draw added |

No new lights; no point light casts shadows.

## Open issues for other lanes

1. **The treasury wall's collider closes the whole door opening.** `vault_wall_n_0_0` (level x -41.6 to -22.4, y 1.9 to 8.6, z -91.2 to -90.4) blocks every sight line into the alcove. The lid-of-chest-I bark and the manifest clue therefore have no `facing`, stay on `LEGACY_CLASSIC_HOTSPOTS` (Classic only), and cannot be clicked in Free-Roam. Fix in the geometry lane: drop the collider across the 3 m opening to the 0.8 m sill. Then add `facing` back and take both off the legacy list. The test pins the blocker.
2. `hotspot_7b_transition_brick_citadel_vault` still needs its legacy Classic interaction (it sits on the grate inside the hatch's solid).
3. B2 and S7 cinematic standees stand on their own camera nodes (T-STAGE-4 list).
4. The walkthrough gained one step (76 steps, 77 checkpoints with the one after the epilogue). Any brief or cheat sheet that counts saves needs the new number.
