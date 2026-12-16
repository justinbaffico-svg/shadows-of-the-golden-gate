# Fisherman's Wharf finds manifest and story timing

Round 4 (2026-11-30), level 3 (`level_3_wharf`, zones 3a to 3e). Same standard as `hawthorne-finds-manifest.md`, checked by `tests/find-standard-wharf.test.ts`. Inputs: the geometry lane (`~/personal/nancy-drew-lanes-logs/stills/wharf-geometry/HANDOFF.md`: 11 story nodes, 35 measured flat supports), the art lane (`src/data/finds/wharf-atlas.json`, 18 close-ups in `public/assets/art/clues/`) and the survey (`~/personal/nancy-drew-lanes-logs/wharf-survey/SURVEY.md`).

## Where things live

| What | File |
|---|---|
| Finds and painted cards: zone, spot, support, words, story gate | `src/scenes/loc3_wharf/WharfFindCards.tsx` (`WHARF_FINDS`, `WHARF_CARDS`, `RADAR_CHART`) |
| glb story nodes and their gates | `src/data/finds/wharf.ts` (`WHARF_STORY_NODES`), registered as `storyNodes` in `src/levels/registry.ts` |
| The Oracle (drawer, ring, neural board, voice horn) | `src/scenes/loc3_wharf/WharfOracle.tsx` |
| The clipper painting, the wall safe and its tape; the vault's sheaves and busbar | `src/scenes/loc3_wharf/WharfStoryProps.tsx` |
| The 18 painted close-ups | `src/data/examine/plates-wharf.ts`, spread into `EVIDENCE_PLATES` |
| The chandlery's entry lock | `canEnterZone` in `src/state/progression.ts` |
| The automated check | `tests/find-standard-wharf.test.ts` |

## What the test checks

- **Manifest.** Every find and card names its zone, support, the line that names it and its gate. Every support exists: a quoted object in the level script, a story node, or a named Wharf React prop. All 21 atlas tiles are used. All 11 story nodes are registered with hotspots that exist.
- **Story timing**, walking the whole story objective by objective (75 steps):
  - no hotspot on a find or story node is live while the object is hidden;
  - a find revealed by a pickup or inspection beat shows only once that beat can start, and shows when it is the objective;
  - every find and card shows at some point, with one documented exception (below);
  - every story node with a beat gate is hidden at the start, and every node shows at some point;
  - every glb pickup is visible in the step before it is handed over, and gone after (an award made in the same step as a solve is never invisible);
  - the binder and the watch-bell frame appear with the snoop and stay after it ends, with their clues still clickable;
  - the watch-bell log is read inside the chandlery, not at the fog bell;
  - the chandlery stays bolted from the pier and from the vault stair until the snoop;
  - saves made before the two DAG splits are credited with the new beats.
- **Close-ups.** 18 plates (6 clues, 9 pickups, 3 exhibits), art on disk, no hardcoded names, all six Wharf clues rereadable once found.
- **Geometry.** Each card's centre and four corners are ray-cast against the Laptop-tier `level_3_wharf.glb` (plus the Oracle's neural board), in the first story state that shows the card: at most 12 mm proud or 4 mm in, no overhang, a parallel surface, the named story node or prop.
- **Reach.** Every Wharf hotspot is on screen from some Classic shot and in reach from some Free-Roam stance. None uses the legacy Classic fallback.

## Story nodes (glb)

| Node | Zone | Gate | Hotspot |
|---|---|---|---|
| `WharfSubstationWrench` | 3a | `met_otis_kowalski`, until the wrench is taken | `hotspot_3a_item_substation_wrench` |
| `WharfBellCharm` | 3a | Arrival, until taken | `hotspot_3a_item_brass_bell_charm` (from `met_otis_kowalski`) |
| `WharfOtisJournal` | 3a | `met_otis_kowalski` | `hotspot_3a_otis_substation_journal` |
| `WharfCocoFogBar` | 3b | Arrival, until taken | `hotspot_3b_item_coco_fog_crisp_bar` |
| `WharfQuarterRoll` | 3b | `act2_wharf_confront_dante` done, until taken | `hotspot_3b_item_silver_wharf_quarters` |
| `WharfChandleryDeadbolt` | 3b | Retires at `snoop_dante_fog_bell_active` or `snooped_dante_chandlery_office` | `hotspot_3b_chandlery_brass_deadbolt` |
| `WharfOtisHexKey` | 3c | `act2_puzzle_14_chowder_matcha_rush` done, until taken | `hotspot_3c_item_otis_cabinet_hex_key` |
| `WharfHarborBinder` | 3d | `act4_snoop_trigger_dante_fog_bell` done | `hotspot_3d_clue_ais_marina_sdr_spoofer_log` |
| `WharfWatchBellFrame` | 3d | `act4_snoop_trigger_dante_fog_bell` done | `hotspot_3d_clue_ship_watch_bells_cipher` |
| `WharfLoRaTransceiver` | 3e | `passage_3e_wharf_sheave_vault_open`, until taken | `hotspot_3e_item_rogue_lora_transceiver` |
| `WharfFogBellMallet` | 3e | `passage_3e_wharf_sheave_vault_open`, until taken | `hotspot_3e_item_pier43_fog_bell_mallet` |

Six of these are awarded in the same step that solves their puzzle or ends their conversation (Puzzle 03: wrench and charm; Puzzle 02: radio and mallet; the Oracle conversation: hex key; the confrontation: the bar). Each is staged from the beat that introduces it, so it is seen before it is handed over, and it leaves the world when taken. Clicking one early answers "can't touch that yet"; the bar and the hex key can be picked up early because their beat is a conversation, not a puzzle.

## Story changes (DAG)

- **Fog bell split.** `act4_snoop_trigger_dante_fog_bell` now only starts the snoop. The new `act4_read_flying_cloud_watch_bell_log` (physical inspection, 3d) unlocks `clue_ship_watch_bells_cipher` at the framed log. Puzzle 21 requires it.
- **Sea-Cliff Ring split.** Puzzle 18 no longer hands over the ring as it opens the drawer. The new `act3_take_sea_cliff_ring_from_oracle_drawer` (pickup, 3c) does, from the open velvet drawer. `act5_ally_with_dante_at_pier43` requires it (the story proof needs the ring's beat as an ancestor of the Alcatraz entry).
- **Old saves.** `reconcileProgress` credits a save that already holds the clue or the ring with the new beat.
- **The microcassette stays atomic.** Puzzle 21 hands over the tape as the safe opens, and the voicemail storyboard (C7) then moves the sleuth home. A separate pickup would strand the tape in the safe (QA-14 also pins the award). The open safe is shown empty afterwards; the tape mesh only shows in a state where the safe is solved and the tape not yet held. This is the one find the walk never shows.

## Story-timing audit

"Arrival" is the first Act II visit to the Wharf. **Changed** rows were visible or clickable too early, or never at all, before this round.

### 3a Cable car turnaround

| Hotspot | Object | Gate now |
|---|---|---|
| `hotspot_3a_bell_contest_plaque` | glb plaque over the prize case; painted card; now an exhibit (`wharf_bell_contest_plaque`, line `bark_act2_turnaround_004`) | Arrival. **Changed:** was a bark floating inside the kiosk |
| `hotspot_3a_item_brass_bell_charm` | glb `WharfBellCharm` | **Changed:** gated on the Puzzle 03 solve, which awards it, so it was never clickable |
| `hotspot_3a_item_substation_wrench` | glb `WharfSubstationWrench` | **Changed:** same as the charm |
| `hotspot_3a_otis_substation_journal` (new) | glb `WharfOtisJournal`, two page cards; exhibit `wharf_substation_wire_schedule` (`doc_2026_otis_journal_001`) | `met_otis_kowalski`. **Changed:** the journal was orphaned |
| `hotspot_3a_grip_workbench` | Pine brake blocks on the bench front | Arrival, now on the blocks, facing the plaza |
| `hotspot_3a_dialogue_otis_turnaround` | Standee | Unchanged; answers from the plaza side only |

### 3b Pier 43 boardwalk

| Hotspot | Object | Gate now |
|---|---|---|
| `hotspot_3b_item_coco_fog_crisp_bar` | glb `WharfCocoFogBar` on the counter tray | **Changed:** gated on `met_dante_castellano`, set by the beat that awards it |
| `hotspot_3b_item_silver_wharf_quarters` | glb `WharfQuarterRoll` by the tip cup | **Changed:** gated on the Puzzle 14 solve that awards it |
| `hotspot_3b_pier43_fog_bell` | Delivery plate card under the bell; exhibit `wharf_fog_bell_delivery_post` (`bark_act2_wharf_007`) | Arrival |
| `hotspot_3b_fog_bell_night_ring` (new) | The bronze bell | Night, holding the striker, after `act4_phone_brothers_syndicate_history`, until the snoop. Records `snoop_dante_fog_bell_active` |
| `hotspot_3b_clue_fog_bell_watch_cipher` | Retired | **Changed:** read the 1851 log outdoors before the office |
| `hotspot_3b_chandlery_brass_deadbolt` (moved from 3d) | glb `WharfChandleryDeadbolt` | Retires with the node. **Changed:** was only clickable from inside the office |
| `hotspot_3b_frosted_porthole_window` (moved from 3d) | Porthole beside the door | Arrival. **Changed:** same |
| `hotspot_3b_to_3d_chandlery_office` | Chandlery door | **Changed:** after the snoop beat (the door was unbolted in Act II) |
| `hotspot_3b_clue_bay_shoal_radar_vectors` | Laminated chart on the charter easel (every tier) | `dante_allied_for_alcatraz`. **Changed:** the chart hung on the booth's back wall from Act II on |
| Chowder stand barks | Oven labels, ticket rail, snack rack, cork board | Arrival, moved onto the objects, facing the boardwalk |
| `hotspot_3b_phone_cousins_act2`, `hotspot_3b_phone_brothers_act5` | Retired (the HUD phone calls every contact) | |

### 3c Penny arcade

| Hotspot | Object | Gate now |
|---|---|---|
| `hotspot_3c_item_otis_cabinet_hex_key` | glb `WharfOtisHexKey` on the stool | **Changed:** gated on the conversation that awards it, and floated in the air |
| `hotspot_3c_item_artifact_sea_cliff_ring` | Ring in the open velvet drawer (`WharfOracle`) | Puzzle 18 solved, until taken. **Changed:** never existed in 3D |
| `hotspot_3c_clue_oracle_edge_ai_board_serial` | Matte-black board bolted beside the cams, label card | Puzzle 18 solved. **Changed:** floated inside the closed apron |
| `hotspot_3c_clue_automaton_cloned_voice` | Brass voice horn at her throat, behind the glass | `witnessed_oracle_cloned_voice` |
| `hotspot_3c_oracle_glass_eye`, `hotspot_oracle_left_eye_pinhole` | Eyes; markers at the glass (z -2.54) | Unchanged gates. **Changed:** were unclickable in Free-Roam (markers 0.8 m inside the case) |
| `hotspot_3c_floorboard_coax_cable` | The coax on the floor behind the Oracle | **Changed:** sat 3 m from any cable |
| Calliope and mutoscope barks | On their nameplate and marquee | Arrival |

### 3d Chandlery office (reached only after `act4_snoop_trigger_dante_fog_bell`)

| Hotspot | Object | Gate now |
|---|---|---|
| `hotspot_3d_clue_ais_marina_sdr_spoofer_log` | glb `WharfHarborBinder` | Snoop beat done. **Changed:** vanished when the snoop flag cleared |
| `hotspot_3d_clue_ship_watch_bells_cipher` | glb `WharfWatchBellFrame`, log card | Snoop beat done; reading it is `act4_read_flying_cloud_watch_bell_log`. **Changed:** same |
| `hotspot_3d_flying_cloud_painting` | Hinged clipper canvas, shut over the safe | Retires once the log is read (the painting swings aside) |
| `hotspot_3d_puzzle_clipper_ship_safe` | Safe dial (painted face on Laptop and Ultra) | Snoop flag, charm, and the log read. Retires when solved |
| `hotspot_3d_item_cloned_voicemail_microcassette` | Tape on the open safe's shelf | Puzzle 21 solved, until taken (see above) |
| AIS chart | Painted chart card on the table glass | Snoop beat done |
| Deadbolt and porthole barks | Moved to 3b | |
| `hotspot_3d_dialogue_night_snoop_and_deepfake` | Retired: narrated the bell, the trapdoor, the safe and the bedroom spectrogram from mid-room | |
| `hotspot_3d_dialogue_fail_wharf_snoop_caught` | Retired: an unconditional fail scene by the door | |

### 3e Cable sheave vault

| Hotspot | Object | Gate now |
|---|---|---|
| `hotspot_3e_item_rogue_lora_transceiver` | glb `WharfLoRaTransceiver` on #402-DC | **Changed:** gated on the Puzzle 02 solve that awards it; the React box never left |
| `hotspot_3e_item_pier43_fog_bell_mallet` | glb `WharfFogBellMallet` on the quay crate | **Changed:** same; there was no mallet |
| `hotspot_3e_clue_substation_lora_wiretap` | The tap's splice on the #402-DC tag | Puzzle 02 solved. Now 16 cm from the radio, not on top of it |
| `hotspot_3e_600v_busbar_cage` | Danger sign on the cage | Until Puzzle 02 |
| `hotspot_3e_tidal_slip_trapdoor` | Trapdoor bark | Retires with the snoop |
| `hotspot_3e_to_3d_chandlery_office_trapdoor` | Trapdoor | **Changed:** after the snoop beat |
| `hotspot_3e_dialogue_vault_investigation` | Retired: handed out Puzzle 02's rewards without the puzzle | |
| `hotspot_3e_dialogue_fail_600v_arc` | Retired: an unconditional fail scene on the rack | |
| `hotspot_3e_parasitic_lora_tap` | Retired: a third hotspot on the radio; its line is the radio's plate | |
| `hotspot_3e_puzzle_midnight_radar_navigation`, `hotspot_3e_transit_to_7a_alcatraz_launch` | Retired: duplicates; the launch is moored at Pier 43 | |

## Painted cards (21 atlas tiles, one draw per zone on Laptop and Ultra, none on Mobile)

| Zone | Tiles |
|---|---|
| 3a | bell contest plaque, hatch collar plate, journal (two pages of one spread, read from the bench front), arcade south fascia |
| 3b | ferry arch, chowder menu, three order tickets, help-wanted card, fog-bell delivery plate, crate stencil, arcade east fascia, chandlery fascia; the radar chart is its own plate texture (every tier) |
| 3c | Oracle provenance plate, calliope nameplate, mutoscope marquee (kept above the viewer hood), pennant pitch marquee, neural board label |
| 3d | AIS chart, watch-bell log; the clipper canvas and the safe dial face are on the hinged props |
| 3e | busbar danger sign |

## GPU (verify:levels, Mobile)

| Zone | Before | After |
|---|---:|---:|
| 3a | 66 / 70 draws | 66 / 70 |
| 3b | 64 / 70 | 64 / 70 |
| 3c | 58 / 64 | 52 / 64 (the Oracle went from 15 batches to 9) |
| 3d | 60 / 64 | 59 / 64 |
| 3e | 37 / 64 | 34 / 64 |

## Navigation

- The Oracle eyes left `LEGACY_CLASSIC_HOTSPOTS`: their markers sit at the case glass and both have a clear Classic and Free-Roam sight line.
- `node_3e_lora_wiretap_closeup` is at `[-4.9, 1.42, -0.80]`, where the level markers already placed it.
- Classic neighbour links: the arcade door no longer steps one way to the calliope; the baseboard shot steps back north to the apron close-up; the LoRa close-up no longer steps one way to the gallery centre.
