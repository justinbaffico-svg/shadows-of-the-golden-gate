# Fort Point finds manifest and story timing

Round 4 standard (`docs/specs/hawthorne-finds-manifest.md`) applied to `level_4_fort_point` (zones 4a to 4d),
2026-11-30. Inputs: the read-only survey (`~/personal/nancy-drew-lanes-logs/fort-point-survey/SURVEY.md`), the
geometry lane's hand-off (`stills/fort-point-geometry/HANDOFF.md`) and the art lane's plates and atlas.

## Where things live

| What | File |
|---|---|
| Finds, painted decal cards, glb story nodes, gates, the story-held grate door | `src/data/finds/fort-point.ts` (`FORT_FINDS`, `FORT_DECALS`, `FORT_STORY_NODES`, `FORT_STORY_DOORS`) |
| Story nodes registered with the level; `gun` chunk casts shadows on the roof | `src/levels/registry.ts` (`level_4_fort_point`) |
| Story-reactive props (grate, rack quoins, reliquary) | `src/scenes/loc4_fort_point/FortStoryProps.tsx` |
| Painted decal cards (one atlas draw per zone, Laptop and Ultra only) | `src/scenes/loc4_fort_point/FortFinds.tsx`, atlas rects in `src/data/finds/fort-point-atlas.json` |
| Hotspots | `src/scenes/loc4_fort_point/zone_4*.tsx` (the `*.legacy.tsx` rooms share the same arrays) |
| Ten close-up plates | `src/data/examine/plates-fort-point.ts`, spread into `EVIDENCE_PLATES` |
| Grate solid held shut during the trap | `storyShutDoorStore` in `src/levels/runtime/level-driver.ts`, published by `src/state/game-store.ts` |
| The automated check | `tests/find-standard-fort-point.test.ts` |

## Story timing audit

"Arrival" is the first visit to the fort (the quoins beat is the objective). **Changed** marks what was visible,
clickable or spoken too early, or not at all, before this round.

### 4a Courtyard and sally port

| Find / hotspot | Object | Gate now |
|---|---|---|
| `hotspot_4a_ashlar_masons_marks` (new) | Granite ashlar course round the keystone; plate `fort_ashlar_masons_marks` (act2_fort_003) | Arrival, retires when the passage opens (the keystone becomes the gallery door) |
| `hotspot_4a_keeper_plaque` (new) | Bronze plaque on the north range, decal tile 0; plate `fort_keeper_plaque` (silent caption) | Arrival |
| `hotspot_4a_oak_sally_port` | West gate leaf, thrown open (was a point floating mid-doorway) | Arrival, facing +x |
| `hotspot_4a_cannonball_pyramid` | South face of the shot pile (was inside its collider and dead in Free-Roam) | Arrival, facing +z; out of the legacy Classic list |
| Ordnance cart | **Changed:** its duplicate quoins are gone (the only set is on the Tier II rack) | n/a |
| Courtyard survey hub, floating phone point, cart quoins item, bore-sight puzzle shortcut | **Retired** (the HUD phone reaches Nate's Fort call; the puzzle is worked at the gun) | n/a |
| Decals: keeper plaque, sally-port tablet, trail sign, two lecterns | Tiles 0 to 4 | Arrival |

### 4b Casemate Tier II and powder magazine

| Find / hotspot | Object | Gate now |
|---|---|---|
| `item_wooden_elevation_quoins` | Nine oak wedges on the rack (top board 1.0 to 3.0 degrees, middle shelf 3.5 to 5.0), iron ring pulls, brass scale plates | **Changed:** shown and clickable once the overlook and sheave beats are done (`act2_inspect_presidio_battery_overlook`, `act2_puzzle_02_substation_sheave`), until taken |
| `item_civil_war_ramrod_hook_kit` | glb `FortMagazineRigKit` on the copper bench | **Changed:** shown from the ring claim until taken (the bench used to show a baked ramrod from arrival) |
| `hotspot_4b_dialogue_magazine_ambush` | The munition arch, from inside the chamber | **Changed:** only after the ring is claimed, never while trapped or after the escape (it spoke act2_fort_018 on any visit) |
| `hotspot_4b_puzzle_magazine_escape` | Chamber face under the vent | Trapped and holding the kit (unchanged), facing the chamber |
| `hotspot_4b_iron_munition_grate` | The shut grate, from inside | Trapped (unchanged), facing the chamber |
| `hotspot_4b_dropbar_scuffs` (new) | glb `FortDropBarScuffs` by the keepers; conversation `act2_fort_point_magazine_dropbar_scuffs` (act2_fort_020, act2_fort_024) | After the escape; node and hotspot share the gate |
| Saltpetre, copper bench | Re-anchored onto the saltpetre patch and the bare copper | Arrival |
| Second Chance clatter hotspot | **Retired**: Puzzle 10's failure plays `tree_act5_fail_powder_magazine_clatter` | n/a |
| Decal: magazine ledger | Tile 10 on the issue table | Arrival |

### 4c Barbette roof

| Find / hotspot | Object | Gate now |
|---|---|---|
| Roof Columbiad | **Changed:** glb `FortColumbiadStowed` (300 degrees, level) until Puzzle 9, then `FortColumbiadSighted` (312, +7.5, quoins seated). Exactly one is drawn in every story state | n/a |
| `hotspot_4c_puzzle_columbiad_cannon_sight` | Breech of the untrained gun (was floating over the gun) | Unchanged condition (lives on the stowed pose only) |
| `hotspot_4c_clue_foghorn_triangulation_bearing` | Brass bore-sight of the trained gun; plate (act2_fort_010) | Puzzle 9 solved, beat complete; rereadable |
| `hotspot_4c_ten_inch_columbiad`, `_sighted` (new) | Foundry stamp on the trunnion end, one hotspot and one decal card per pose; plate `fort_columbiad_stamp` (bark_act2_fort_007) | The pose's own gate |
| `hotspot_4c_iron_traverse_arc` | Chiselled notches on the granite traverse circle; plate `fort_traverse_graduations` (bark_act2_fort_008) | Arrival |
| `hotspot_4c_puzzle_foghorn_rangefinder` | Horn mouth, clear of the station collider | **Changed:** also needs the quoins beat (as Puzzle 8's beat does) |
| Gun-tier hub conversation | **Retired** (Puzzle 9's beat opens the passage and gives the clue) | n/a |
| Decals: foundry stamp (two poses), traverse numerals 300 to 320 | Tiles 5, 6 | Pose gates; arrival |

The traverse numerals are an arc strip of 16 segments on the curb (radius 3.05 m about the pintle, 2.98 to
3.12 m), so each painted degree lands on its chiselled notch (bearing 40 + (azimuth − 310) degrees). The reader
stands inboard by the gun: 300 reads on the left and the painted tick row lies along the notch ring.

### 4d Counterscarp gallery (reached only after Puzzle 9 opens the passage)

| Find / hotspot | Object | Gate now |
|---|---|---|
| Brass reliquary | **Changed:** closed under an unbroken red seal until the ring is taken; then opened for good, lid laid beside it with the seal snapped in two and wax chips on the cap (it used to vanish on pickup) | Sealed until the ring is acquired; opened once the ring beat is done |
| `hotspot_4d_reliquary_seal` (new) | The seal on the lid, decal tile 8 (0.08 m card on a 0.06 m 16-sided seal); plate (act2_fort_014) | Passage open, retires once the ring is held |
| `hotspot_4d_item_artifact_bastion_ring` | The sealed reliquary; plate (act2_fort_016) | Unchanged condition |
| `hotspot_4d_clue_bastion_ring_tidal_coordinates` | Front rim of the opened reliquary; plate (act2_fort_017) | **Changed:** only after the ring beat (it was live before the claim, and clicking it handed over the ring) |
| `hotspot_4d_triad_ring_pedestal` | War Department plate on the pedestal's visitor face, decal tile 7 | Ring held (unchanged) |
| `hotspot_4d_gallery_loophole` (new) | Seaward loophole by the chart table; conversation `act2_fort_point_counterscarp_bastion_ring` (act2_fort_013 only) | Zone access |
| Discovery hub; trunnion-latch puzzle shortcut | **Retired** (the latch stays in data with `retireWhen: [{}]` because the generated markers override it) | n/a |
| Decal: tide chart | Tile 9 on the chart table | Arrival |
| `doc_1858_fort_point_counterscarp_blueprint` | **Changed:** surfaces only once the ring is in hand (it quotes the ring's engraving) | Passage open and ring held |

## The magazine trap

- `FORT_STORY_DOORS` names `magazine_grate_4b` with the condition trapped and not escaped. The game store
  publishes the held doors whenever progress changes (a beat, a load, a rewind). Every level driver closes a held
  door at once (its solid returns before the animation runs), never reopens it on approach or from the dev API, and
  reopens it after release because it starts open. The glb door is an invisible pivot inside the cross wall; the
  visible grate is the React leaves, which follow the same flag.
- On trap entry (the ambush conversation or taking the rig first) the store hands the sleuth to
  `node_4b_ventilation_embrasure`, in the chamber under the vent. Loading a save made inside the trap does the same,
  whatever pose an older build recorded. Second Chance restores the pre-trap pose and the grate reopens.
- Checked by the new test: the trap world splits chamber and hall into two walk components (and nothing else is
  split), Classic glides from the chamber to every hall node are refused while held, and every trap-only hotspot has
  a Free-Roam stance inside the chamber.

## Dialogue moves

- `act2_fort_point_counterscarp_bastion_ring` is now the loophole conversation (act2_fort_013). Its other takes
  (014, 016, 017, 015) are kept unreached in `counterscarp_reliquary_record`; the plates play 014, 016 and 017.
- The ambush tree lost its post-escape branch: act2_fort_020 and act2_fort_024 moved, unchanged, into the new
  `act2_fort_point_magazine_dropbar_scuffs` tree. A save paused on the moved node resumes in the new tree
  (`MOVED_DIALOGUE_NODES`); a save paused at a hub that lost its choices starts clean.
- The courtyard and gun-tier trees are kept for their recorded takes but no hotspot opens them; the courtyard tree no
  longer grants the quoins.
- Puzzle 10's ramrod step reads "Seat ramrod" (the line says wooden sponge-ramrod).

## Departures from the survey and the brief

- **The quoins beat stays in zone 4a.** Moving `act2_fort_point_enter_and_search_casemate` to 4b leaves the
  courtyard with no beat, and the story-graph verifier (`src/contracts/story-graph-verifier.ts`) requires every
  zone to host one. The beat keeps its zone; the walkthrough already routes to the Tier II rack, and
  `tests/stage2c-scenes-gpu.test.ts` now wires a beat's item where the item is found. No save repair was needed.
- **No 3D ring on the pedestal.** The seal plate shows the reliquary closed and sealed; the ring plate shows it open
  with the seal broken. The story has no beat between opening and taking the ring, so taking it is the opening. A
  visible ring would need a new flag (for example the seal close-up recording `opened_bastion_reliquary`).
- **Six hotspots added, not five:** the foundry stamp has one per gun pose (the faces are 13 cm apart).
- Files touched outside the lane list: `src/data/scripts/act2/index.ts` (registers the new tree),
  `docs/master-script-reader.md` (regenerated), and tests whose counts the moves change.

## GPU (verifier totals, Mobile)

| Zone | Before (geometry lane) | After |
|---|---|---|
| 4a | 68,566 tris / 62 draws | 68,502 / 61 (cart quoins gone) |
| 4b | 58,906 / 51 | 59,634 / 52 (brass scale draw, ring pulls merged into the grate's iron) |
| 4c | 63,070 / 53 | 63,070 / 53 |
| 4d | 44,556 / 41 | 44,636 / 41 (reliquary states share the brass and wax draws) |

Laptop and Ultra add one decal draw per zone. `npm run verify:gpu` passes for all 29 zones at four presets.
