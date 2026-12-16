# Hawthorne House finds manifest and story timing

Round 4 (2026-11-28). This replaces the hand survey in `hawthorne-clue-hunt.md` with data that a test checks.

## Where things live

| What | File |
|---|---|
| Finds and painted cards: zone, position, support, words, story gate | `src/scenes/loc1_victorian/FindCards.tsx` (`HOUSE_FINDS`, `HOUSE_DETAILS`, `HOUSE_SMALL_PROPS`) |
| glb story-state nodes and their gates | `src/data/finds/hawthorne-house.ts` (`HAWTHORNE_STORY_NODES`), registered as `storyNodes` in `src/levels/registry.ts` |
| Hiding a story node while its gate is closed | `src/levels/LevelGeometry.tsx` (`useStoryHiddenNodes`) |
| One gate rule for cards, nodes and hotspots | `storyGateOpen` in `src/state/hotspots.ts` (`condition`, `retireWhen`, `requiredNodeIds`, `untilAcquired`) |
| The automated check | `tests/find-standard.test.ts` |

## The standard (from the Fable review, adopted)

1. Pick the representation by what the thing physically is. Painted cards only for flat things: paper, cards, photos, labels, plates, canvases, spines, flat glass. Anything with depth is geometry: level glb (static or a story node) or a small React prop.
2. Every flat find names a real support. Its centre and all four corners sit within 12 mm above or 4 mm into a parallel surface of that kind. No overhang.
3. One object, one representation: no card on top of a stand-in on top of a level mesh.
4. Words and world agree. A recorded line wins, so the room changes to match it.
5. The object matches the action: calls on the phone, reading on the paper, marker within about 5 cm of the object.
6. **Story timing (owner rule):** nothing is visible or clickable before the story reveals it. A card, the glb node it shows and every hotspot on it share one gate.

## What `tests/find-standard.test.ts` checks

- **Manifest:** every find and card declares zone, support, the line that names it, and a gate (`FROM_ARRIVAL` is written out explicitly). Every support exists in the level scripts, the story nodes or the house React props. No card sits on a find the level models in 3D.
- **Story timing:** walks the whole story, objective by objective, the same way checkpoints do.
  - No hotspot on a find or story node is live while that object is hidden.
  - No find revealed by a pickup or inspection beat shows before that beat can start.
  - Every such find is showing by the time its beat is the objective.
  - Every story node with a beat gate is hidden at the start, and every story node shows at some point.
- **Geometry:** each card's centre and four corners are ray-cast against the Laptop-tier level glb, with the story nodes of the first state that shows the card, plus the closet ledge and light-table props. The check fails on a float, a buried edge, an overhang, a surface at an angle, the wrong prop or node, or a canvas or spine card not on a painting or book. The Presidio probe checks all three graphics tiers, including the archive’s React reading tray.

## Story-timing audit

"Arrival" means from the first minute in the house (`act1_arrival_parlor` is the start node). Rows marked **changed** were visible or clickable too early before this round.

### 1a Parlor

| Find / hotspot | Object | Earliest reveal | Gate now |
|---|---|---|---|
| `hotspot_1a_clue_eleanor_flight_letter` | Letter card on the tea table | Arrival (`act1_opening_002`) | Arrival |
| `hotspot_1a_clue_smashed_case_plaque`, `_cleared` bark | Canvas plaque in `ParlorDisplayCase` (duplicate card cut) | Arrival / cufflink found | Unchanged |
| `hotspot_1a_item_silver_trident_cufflink` | 3D silver cufflink on the floor (was a tilted card) | Arrival (`bark_1a_smashed_display_case_initial`) | Until picked up |
| `hotspot_1a_cellar_stair_door` | glb `CellarDoorPadlock` | Arrival (`bark_1a_cellar_door_before_permission`) | Node and bark both retire at `cellar_access_granted_by_julian` |
| `hotspot_1a_brass_gasolier_sconces`, `_energized` | glb gas sconces on the board (static) | Arrival / `solved_puzzle_01_fuse_box` | Unchanged |
| `hotspot_1a_puzzle_16_gas_sconce_dumbwaiter_passage` | Middle glb sconce | `solved_puzzle_01_fuse_box` (energized bark) | Unchanged |
| Spirit level | glb (static set dressing) | Arrival | n/a |
| Pocket door, front stoop, Wayfarer curb barks | Room features | Arrival | Unchanged |
| Julian interrogation, wainscot unlock, Act V epilogue talks and barks | Characters, Act V room | `found_trident_cufflink`, `solved_puzzle_16`, `solved_puzzle_13` | Unchanged |

### 1b Turret library

| Find / hotspot | Object | Earliest reveal | Gate now |
|---|---|---|---|
| Three portrait exhibits | Canvas cards (resized to fit the canvas) | Arrival | Arrival |
| `hotspot_1b_heritage_bookshelves` | Monograph and two spine cards (moved onto the books) | Arrival | Arrival |
| `hotspot_1b_eleanor_rolltop_desk` | Keyhole on the lock rail; glb `RolltopShutter` | Arrival | Bark unchanged. Shutter and study label retire at `unlocked_turret_rolltop` |
| `hotspot_1b_unlock_rolltop` | Keyhole | `snooped_julian_blueprint_closet` + key | Unchanged |
| `hotspot_1b_clue_wayfarer_steiner_sighting` | Print card in a lower pigeonhole; glb `RolltopPigeonholes` | `unlocked_turret_rolltop` (`act1_turret_008`) | Card, gallery and hotspot share the flag |
| `hotspot_1b_item_infrared_prism_mirror` | glb `OpticalPrism` in the pigeonholes | `unlocked_turret_rolltop` | Node until the prism is picked up |
| `hotspot_1b_brass_observatory_lamp` | glb empty prism yoke (static) | Arrival | Unchanged |
| Bay window bark | Window | Arrival | Unchanged |

### 1c Guest bedroom

| Find / hotspot | Object | Earliest reveal | Gate now |
|---|---|---|---|
| St. Mary's card | Card on the glb blotter beside the cradle phone | Arrival in the bedroom (`check_hospital_phone_note` choice) | Arrival |
| `hotspot_1c_dialogue_phone_client_hospital_checkin` | The card | `act1_unlock_guest_bedroom_clock` (beat prerequisite; `act1_bedroom_002` puts the clock first) | **Changed:** now requires that node (an earlier call never completed the beat) |
| `hotspot_1c_dialogue_phone_cousins_act1` | Handset | `act1_phone_check_on_eleanor` + `act1_meet_julian_and_show_cufflink` | **Changed:** adds meeting Julian; retires at `solved_puzzle_20_wayfarer_lidar` |
| `hotspot_1c_dialogue_phone_brothers_act3_4` | Handset | `solved_puzzle_20_wayfarer_lidar` | Unchanged |
| Alarm clock barks | 3D clock | Arrival | Unchanged |
| `hotspot_1c_detective_trunk` | glb trunk (lid card cut) | Arrival | Arrival |
| Forensics workbench, alley window barks | Room | Arrival | Unchanged |
| Act III/IV LiDAR, spectrogram, drive, calls and barks | Tablet dock and bench (no cards) | Act III/IV flags | Unchanged |

### 1d Cellar workshop (reached only after `cellar_access_granted_by_julian`)

| Find / hotspot | Object | Earliest reveal | Gate now |
|---|---|---|---|
| `hotspot_1d_clue_knob_and_tube_wattage_tags` | glb `CellarWattageTags` | `act1_puzzle_15_stained_glass_chore` (`act1_cellar_003`) | **Changed:** was clickable (and the card visible) from cellar entry |
| `hotspot_1d_item_glass_fuses_set` | glb `SpareGlassFuses` in the static porcelain tray | `act1_puzzle_15_stained_glass_chore` (`act1_cellar_006`) | **Changed:** fuse card was always visible. Node until picked up |
| `hotspot_1d_item_iron_sash_weights` | Weights in the dumbwaiter locker (React) | `solved_puzzle_15_stained_glass` (locker opens) | **Changed:** was clickable through the closed locker |
| `hotspot_1d_tradesman_door_sensor` | glb `cellar_reed_sensor` (already tampered) | Cellar access | Access flag written out (same as zone access) |
| Fuse box barks | glb porcelain board (the single `PZLSTAND_puzzle_01_victorian_fuse_box`) | Cellar access / `solved_puzzle_01` | Unchanged; moved onto the board |
| Puzzle 15 and stained glass bark, glass cards | Light table | Cellar access | Unchanged |
| Puzzle 01, puzzle 16 car, hoist bark | Board, dumbwaiter | Fuses held / `solved_puzzle_01` / access | Unchanged |

### 1e Hidden staircase (reached only after `passage_1e_victorian_staircase_open`)

| Find / hotspot | Object | Earliest reveal | Gate now |
|---|---|---|---|
| `hotspot_1e_eleanor_study_niche` | Brick cavity; glb `ChamberCavityContents` | Passage open | **Changed:** moved onto the brick wall. No longer hidden during the snoop |
| Receipt card and clue | Card on the closet ledge (ledge moved flush to the doors) | `act1_snoop_trigger_julian_dumbwaiter_bell` | Unchanged |
| Contract card and clue | Card on the writing leaf | Snoop bell node | **Changed:** the card was visible before the snoop |
| Map half, transit pass | Cards on the writing leaf | Snoop bell node | **Changed:** cards were visible before the snoop. Until picked up |
| Rolltop key | 3D brass key (was a card) | Snoop bell node | **Changed:** was visible before the snoop. Until picked up |
| Bell cord bark, "CELLAR CALL BELL" plate | Bell pull, label card on the glb brass plate | Passage open | Unchanged |
| Blueprint hatch bark | Closet louvers (glb) | Passage open, until the snoop | Unchanged |

### Agreement with the geometry lane

Lane 1's node table (`~/personal/nancy-drew-lanes-logs/stills/hawthorne-clue-geometry/HANDOFF.md`, "Exported nodes and story timing") and `HAWTHORNE_STORY_NODES` give the same gate for all eight story nodes. One addition here: `CellarWattageTags` also hides while the live puzzle 01 box is mounted (`hiddenWhileMounted`), because the board it hangs from is hidden then.

### Other scene fixes this round

- The Classic camera `cellar_fuse_box_wall` sat 10 cm from the cellar's bare-bulb pendant. Its bright cord was the white diagonal streak across the fuse board (checkpoints 12 to 15). The camera moved to (1.65, 1.55, -1.05), same view direction.
- The study key is now modelled. It shares the brass draw of the dumbwaiter bell pull, so the open pocket-door sightline stays inside the parlor's Laptop budget.
- The street-sensor print lies in a lower pigeonhole, as `act1_turret_008` says ("Inside the pigeonholes").

## Presidio seating

The archive manifest lies flush with the sloped reading tray on the catalog desk. The federal audit notice rests on top of the audit file on the ledger crate. The detailed crate adds a 15 mm sheet to the stack on Laptop and Ultra.

The geometry test checks every Presidio painted solid on Mobile, Laptop and Ultra. For these two papers, it also checks that the centre and all four corners touch the named tray or top sheet to within 1 mm.
