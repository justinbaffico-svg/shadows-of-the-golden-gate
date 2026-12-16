# Palace of Fine Arts finds manifest and story timing

Round 4 standard (`docs/specs/hawthorne-finds-manifest.md`) applied to `level_6_palace` (zones 6a Lagoon Pavilion, 6b Whispering Rotunda, 6c Sub-Plinth Chamber), 2026-11-30. Coordinates are zone-local metres in each zone's legacy frame (6a is level space; in 6b true north is local +X).

## Where things live

| What | File |
|---|---|
| Shared story gates, the seven glb story nodes, every find (zone, aim, normal, support, line, gate) | `src/data/finds/palace.ts` (`PALACE_STORY_NODES`, `PALACE_FINDS`), registered as `storyNodes` in `src/levels/registry.ts` |
| The 40 painted signs and labels (one draw per zone and state) | `src/scenes/loc6_palace/PalaceFindCards.tsx` (`PALACE_CARDS`, atlas `/assets/art/clues/palace-decals.webp`, rects `src/data/finds/palace-atlas.json`) |
| Story-reactive 3D props (beams, hologram, urn, ring, rotor) | `src/scenes/loc6_palace/PalaceStoryProps.tsx` |
| The 18 close-ups | `src/data/examine/plates-palace.ts`, spread into `EVIDENCE_PLATES` |
| Hotspots and Classic stops | `src/scenes/loc6_palace/zone_6a_lagoon_pavilion.tsx`, `zone_6b_whispering_rotunda.tsx`, `zone_6c_sub_plinth_chamber.tsx` |
| The founder's two posts | `src/state/character-presence.ts`, `PALACE_PODIUM_MARK` staging in `src/scenes/CharacterStandees.tsx` |
| Puzzle follow-ups and the C9 claim trigger | `src/state/game-store.ts` (`SOLVE_FOLLOW_UPS`, dag-triggered authored nodes), `src/data/cinematics/C9.json` |
| The automated check | `tests/find-standard-palace.test.ts` |

## Shared gates

| Gate | Rule | Used by |
|---|---|---|
| `FROM_ARRIVAL` | none | public signs, exhibits, statues, terrace |
| `PALACE_NIGHT` | night, `act4_puzzle_22_deepfake_spectrogram` done | founder talk |
| `MIRA_OFFER` | `met_mira_bellamy`, meet node done (no night rule: rereadable later) | Maybeck chart card and clue |
| `GOBOS_AVAILABLE` | offer, until the gobos are acquired, retired by P05 | `PalaceGoboCrate` and its pickup |
| `P05_OPERABLE` | night, met, gobos held, chart clue, crate and chart beats done, not solved | searchlight panel |
| `P05_SOLVED_NIGHT` | P05 solved and night | coloured beams (white work light otherwise) |
| `VIP_GUARDED` | retired at P05 | `PalaceVipShutter`, `vip_guarded`, guarded-rack bark |
| `VIP_SNOOP` | night, rehearsal flag, not yet snooped, P05 node done | P23 keypad node and puzzle, `vip_active`, VIP curtain snoop, founder at the podium |
| `VIP_DECRYPTED` | P23 solved and snooped, P23 node done | `vip_decrypted`, emails clue |
| `PLINTH_MARKS` | `VIP_DECRYPTED` plus the emails clue | four plinth inscriptions, `PalaceAcousticCollars`, P12 socket node, chime-socket bark, acoustic memorandum |
| `P12_OPERABLE` | marks, night, chimes held, inscriptions clue, plinth beat done, not solved | north socket puzzle |
| `PASSAGE_OPEN` | passage flag, P12 node done | `PalaceChimesMounted`, parked urn, hatch sign, chamber plates |
| `RING_IN_CRADLE` | passage, until the ring is acquired, retired by the snatch or the recovery | `palace-sentinel-ring` and its take |
| `AMBUSH_AFTERMATH` | passage, claim node done (durable after Act V clears the snatch flag) | `palace-drone-wreck`, `chamber_scuffs`, empty-cradle and aftermath exhibits |

## Story beats changed

- `act4_palace_meet_mira_and_get_gobos` only sets `met_mira_bellamy` (the offer). Two new beats follow it: `act4_palace_collect_scintillator_gobos` (item pickup, the crate) and `act4_palace_inspect_maybeck_chart` (physical inspection, the chart). P05 requires both. Her dialogue choice no longer grants the crate or the chart.
- `act4_inspect_whispering_rotunda_plinths` is a physical inspection: only the inscribed north plinth completes it (the memorandum teaches the clue as a document clue).
- `reconcileProgress` credits the two new beats on saves past P05 without replaying them (the spent gobos stay spent). Saves between the meeting and P05 complete them by evidence.
- The rotunda chord resumes into the new `sub_plinth_urn_reveal` node (line `act4_rotunda_005`). A direct puzzle solve plays the same node once (`SOLVE_FOLLOW_UPS`). The P05 solve plays the mic handoff (`searchlight_rehearsal_trigger`) once the same way; that node no longer repeats P05's flags and item use.
- C9 starts only from the ring claim beat (`trigger: { kind: "dag", id: "act4_claim_sentinel_ring_and_drone_ambush" }`); the store runs its authored node, so the claim, the snatch, Act V and the move to Pier 43 happen once on play or skip. The autosave is skipped while it plays, so a reload resumes before the take. The urn is no longer a C9 prop cue (it was offset twice before); its parked pose follows `PASSAGE_OPEN`.
- The Sentinel Ring stays in `acquiredItemIds` after the snatch (orchestrator custody decision); the world ring is gone for good (`untilAcquired` and the snatch/recovery retire rules).

## Story-timing audit

Rows marked **changed** were visible or clickable too early, floating, or on the wrong object before this round.

### 6a Lagoon Pavilion

| Hotspot / object | Representation | Gate now |
|---|---|---|
| `hotspot_6a_clue_maybeck_1915_color_notes` | Chart card in the sloped tray, rereadable close-up | **Changed:** `MIRA_OFFER`; one chart, one target (duplicate bark retired) |
| `hotspot_6a_item_1915_scintillator_gobos` | glb `PalaceGoboCrate` on the side shelf | **Changed:** `GOBOS_AVAILABLE` (crate was missing, the grant came from dialogue) |
| `hotspot_6a_puzzle_05_rgb_searchlight` | glb panel on the cabinet front | **Changed:** `P05_OPERABLE`; aim moved out of the console |
| `hotspot_6a_rgb_searchlight_console` | Exhibit on the Amber head label | Arrival, retired at P05 |
| Beams | Six merged cones, head to frieze target | **Changed:** white until P05 is solved at night (coloured from arrival before) |
| `hotspot_6a_backstage_compute_terminal` | Bark on `PalaceVipShutter` | **Changed:** `VIP_GUARDED`, on the shutter face |
| `hotspot_6a_puzzle_23_tensor_firewall` | glb keypad on the screen recess | **Changed:** `VIP_SNOOP` plus the board serial; aim on the screen (was inside the rack) |
| `hotspot_6a_clue_conspiracy_emails` | `vip_decrypted` card, rereadable close-up | **Changed:** `VIP_DECRYPTED`; was not rereadable |
| `hotspot_6a_dialogue_vip_terminal_snoop` | VIP curtain sign | **Changed:** `VIP_SNOOP`; the mic handoff also plays once on the P05 solve |
| `hotspot_6a_dialogue_keynote_founder` | Founder standee on the stage wing by her rack | **Changed:** `PALACE_NIGHT`; not present (not talkable) while she rehearses at the podium |
| Hologram, matcha, SDR, Unit Two dock, curb taxis | Exhibits with close-ups on their real faces | Arrival (SDR: the AIS spoofer clue) |
| Transit posts | Signs on the posts, both sides | Arrival; travel needs the pass |
| Retired | `hotspot_6a_maybeck_lighting_chart`, `hotspot_6a_dialogue_phone_partner_act4` (phone tree stays in the phone), `hotspot_6a_dialogue_fail_drone_catch` (S8 only on a real P23 failure) | |

### 6b Whispering Rotunda

| Hotspot / object | Representation | Gate now |
|---|---|---|
| `hotspot_6b_clue_weeping_maiden_inscriptions` | `rotunda_n` mark on the true-north plinth, rereadable close-up | **Changed:** `PLINTH_MARKS` (was inside the wrong plinth, any time after P23) |
| `hotspot_6b_puzzle_12_rotunda_resonance` | glb master socket beside the north mark | **Changed:** `P12_OPERABLE` (was on a diagonal plinth) |
| Four plinth marks, collars | Cards and `PalaceAcousticCollars` | **Changed:** `PLINTH_MARKS` (no marks existed) |
| `hotspot_6b_plinth_chime_socket` | South collar | **Changed:** `PLINTH_MARKS` until P12 |
| `hotspot_6b_octagonal_dome_vault` | Dome lectern exhibit | Arrival |
| `hotspot_6b_weeping_maiden_plinth_north` | South cardinal figure | Arrival, moved off the inscription |
| `hotspot_6b_monumental_urn_pedestal` | Urn seam exhibit | Arrival, retired at `PASSAGE_OPEN`; urn parks at local +x 0.75 |
| `hotspot_6b_lagoon_water_edge` | Terrace rail | Arrival (was inside a pier) |
| `PalaceChimesMounted`, `hatch_access` sign | glb tubes, card | `PASSAGE_OPEN` |
| Retired | `hotspot_6b_dialogue_rotunda_acoustic_study` (its lines play over the inscription and dome close-ups) | |

### 6c Sub-Plinth Chamber

| Hotspot / object | Representation | Gate now |
|---|---|---|
| `hotspot_6c_item_artifact_sentinel_ring` | `palace-sentinel-ring` on the glb velvet cradle (React cushion removed) | **Changed:** `RING_IN_CRADLE`; taking it starts C9 |
| `hotspot_6c_empty_sentinel_cradle` | New exhibit | `AMBUSH_AFTERMATH` |
| `hotspot_6c_shattered_drone_prop` | `palace-drone-wreck` and the scuffs card | **Changed:** `AMBUSH_AFTERMATH` (rotor was visible on first entry and lost its bark in Act V) |
| Transformer plate, reed lock, vault dedication | Exhibits on their faces | `PASSAGE_OPEN` |

## Classic navigation

New stops: `node_6a_precinct_gate`, `node_6b_precinct_gate`, `node_6b_true_north_plinth` (replaces the diagonal `node_6b_northeast_focal_plinth`). `node_6a_matcha_catering_tent` moved east of the tent so it frames both the menu and the receiver. All five Palace entries left the legacy Classic fallback list; the production zone load reports no Palace sight-line diagnostics.

## Documents

`doc_1915_maybeck_scintillator_and_rotunda_notes` is the chart only, with the live P05 columns (Terra Cotta Dawn I & VI, Lagoon Violet III & V, Gilded Ivory II & IV). The acoustic part is the new `doc_1915_rotunda_private_acoustic_memorandum` (plate from the art lane), readable once the emails name the rotunda, with the four cardinal sockets clockwise from true north. Its excerpt is one new line (`doc_1915_rotunda_memo_001`, pending synthesis).
