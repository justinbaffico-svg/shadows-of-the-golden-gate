# Examine hidden details: sources (slice E3)

Every hidden detail shipped in `src/data/examine/items.ts` and `src/data/examine/documents.ts`, with the existing line it restates. Rule (docs/12 section 1.4, owner decision D2): details are text only, restate or sharpen a fact already in the item's `inspectionDescription` or `displayName`, the linked document body, or a clue the story already grants, and never grant a clue, item or flag. The same source is written as a `// source:` comment above each detail in code.

- Counts: 134 details. 35 of 35 items and 27 of 30 documents have details. 12 subjects have a back face with details (8 items, 4 documents; list in `backs-needed.md`).
- Documents with no details: `doc_2026_oracle_edge_ai_board_teardown_memo`, `doc_2026_tessa_antiquities_collector_correspondence`, `doc_2026_pythia_series_b_panic_and_tessa_emails`.
- Gate: details that restate another document or a clue the player may not hold yet carry `condition.requiredClues`. They stay hidden until that clue is in the notebook. A gate only hides a detail; it grants nothing.
- Rects are `[x, y, w, h]` on the face in 0..1, origin top-left. Back rects are on the back face as the viewer sees it after Flip (not mirrored).
- Document source paths are short for `src/data/scripts/documents/<file>`. Document front rects were placed on the real plates in `public/assets/art/plates/docs/`.

## Painter notes for item fronts

Item art does not exist yet. Each rect marks where the feature must sit on the 1024x1024 painting (object in the central 80 percent). Paint these features in these places so the hot regions land on them. Lettering only where the note says, and then exactly as written.

| Item | Rect area | Paint there |
| :--- | :--- | :--- |
| cufflink | centre | Twin crossed tridents crest filling the face |
| glass fuses | middle band; lower band | Row of fuse caps with ratings 10A, 15A, 20A, 30A legible; brass screw threads below them |
| sash weights | top quarter; middle and lower | Stamped weight numbers on the cylinder tops (20, 15, 7 lb); the cast-iron cylinders themselves |
| rolltop desk key | lower left; upper right | Small paper tag tied to the key (writing may be illegible); Eastlake scrollwork on the bow |
| transit pass (sheet) | lower third | Cable car and EV icons along the bottom of the card |
| map half (sheet) | right edge strip; centre | Torn right (east) edge; pencilled bearing lines from a fort across the Golden Gate |
| wig-wag disc | top centre; disc body | Letter A on the outer ring at 12 o'clock; two concentric brass rings |
| Fort Point pass (sheet) | middle band | Printed access line for the upper barbette and magazine tiers |
| wharf quarters | centre | Paper-wrapped roll of quarters |
| snack bar | centre band | Wrapper, no legible brand name |
| bell charm | lower band; upper centre | Engraved tick marks around the rim; the small bell |
| substation wrench | top band; lower centre | Fiberglass-wrapped T-handle; socket end |
| LoRa transceiver | upper left; lower right | "915MHz" small on the matte-black case; spliced wire leads |
| Helmholtz gauge | centre | Brass cylinder with a tuning collar |
| elevation quoins | middle band; lower band | Half-degree graduation lines along the wedges; second wedge visible below |
| Bastion ring | top of band | Heavy gold-and-brass outer band |
| ramrod kit | upper right; lower left | Iron block hook lashed with copper wire; shot canister |
| sluice valve wheel | hub; top of rim | Square bore at the hub; salt crust on the rim |
| stereoscope | top; lower part | Twin eyepiece lenses; glass plate in the holder |
| commutator brushes | left and centre | Copper-plated carbon brushes |
| meniscus lens | top of rim | Brass lens rim |
| 1907 Sea-Cliff ring | top of band | Gold-and-brass band |
| cabinet hex key | centre column | Long brass shank |
| infrared prism | centre | Silvered 90-degree prism |
| 2026 Sea-Cliff ring | top of band | Gold-and-brass band |
| LiDAR drive | upper middle; lower middle | Label reading 00:04:18; drive body |
| bunker key tag (sheet) | upper; middle and lower | Stamped brass; key bit |
| fog-bell mallet | top | Leather-wrapped bronze head |
| microcassette | upper band | Cassette label (may be illegible) |
| gobos (sheet) | upper half; lower strip | Four coloured glass filters (red, amber, emerald, cobalt); crate edge |
| exposition chimes | top strip; body | Maker's stamp near the top of the tubes; four tubes |
| Sentinel ring | top of band | Gold-and-brass band |
| synchroscope fuse | top; lower middle | Copper ferrule; governor handle |
| citadel grate key | lower middle | Wrought-iron bit |
| gold slugs | top strip; upper middle; lower | Slug faces in the open casket, stamp legible as U.S. ASSAY OFFICE OF GOLD SAN FRANCISCO 1854; the eight octagonal slugs |

## Items

| detailId | Face | minZoom | Rect [x, y, w, h] | Gate | Source |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `item_silver_trident_cufflink__crest` | front | 1 | 0.25, 0.25, 0.5, 0.5 |  | src/contracts/items.ts item_silver_trident_cufflink inspectionDescription |
| `item_silver_trident_cufflink__sterling_mark` | back | 2 | 0.35, 0.55, 0.3, 0.25 |  | src/contracts/items.ts item_silver_trident_cufflink inspectionDescription ("Sterling silver") |
| `item_glass_fuses_set__ratings` | front | 1.5 | 0.15, 0.3, 0.7, 0.3 |  | src/contracts/items.ts item_glass_fuses_set inspectionDescription |
| `item_glass_fuses_set__threads` | front | 2 | 0.15, 0.62, 0.7, 0.2 |  | src/contracts/items.ts item_glass_fuses_set inspectionDescription |
| `item_iron_sash_weights__balance` | front | 1 | 0.2, 0.45, 0.6, 0.4 |  | src/contracts/items.ts item_iron_sash_weights inspectionDescription |
| `item_iron_sash_weights__stamps` | front | 1.5 | 0.2, 0.12, 0.6, 0.25 | clue_knob_and_tube_wattage_tags | src/data/scripts/documents/era-2026-investigation-documents.ts doc_2026_victorian_knob_and_tube_wiring_card (Contractor Margin Note, Dumbwaiter Counterweight Balance) |
| `item_rolltop_desk_key__tag` | front | 1.5 | 0.15, 0.55, 0.45, 0.3 |  | src/contracts/items.ts item_rolltop_desk_key inspectionDescription |
| `item_rolltop_desk_key__bow` | front | 1 | 0.4, 0.1, 0.45, 0.35 |  | src/contracts/items.ts item_rolltop_desk_key inspectionDescription ("Small Eastlake brass key") |
| `item_sf_clipper_transit_pass__routes` | front | 1 | 0.08, 0.55, 0.84, 0.3 |  | src/contracts/items.ts item_sf_clipper_transit_pass inspectionDescription |
| `item_sf_clipper_transit_pass__all_access` | back | 1.5 | 0.1, 0.3, 0.8, 0.4 |  | src/contracts/items.ts item_sf_clipper_transit_pass inspectionDescription ("All-access transit card") |
| `item_ordnance_map_half_a__torn_edge` | front | 1 | 0.82, 0.05, 0.16, 0.9 |  | src/contracts/items.ts item_ordnance_map_half_a displayName ("Torn West Sheet") |
| `item_ordnance_map_half_a__bearings` | front | 2 | 0.2, 0.3, 0.5, 0.4 |  | src/contracts/items.ts item_ordnance_map_half_a inspectionDescription |
| `item_ordnance_map_half_a__linen` | back | 1 | 0.1, 0.1, 0.7, 0.8 |  | src/contracts/items.ts item_ordnance_map_half_a inspectionDescription ("Linen-backed Civil War chart") |
| `item_wigwag_cipher_disc__rings` | front | 1 | 0.15, 0.25, 0.7, 0.6 |  | src/contracts/items.ts item_wigwag_cipher_disc inspectionDescription |
| `item_wigwag_cipher_disc__outer_a` | front | 2 | 0.4, 0.05, 0.2, 0.15 |  | src/data/scripts/documents/era-1854-1864-documents.ts doc_1864_point_lobos_wigwag_telegram (Signal Officer's Endorsement) |
| `item_fort_point_ordnance_pass__tiers` | front | 1 | 0.1, 0.45, 0.8, 0.25 |  | src/contracts/items.ts item_fort_point_ordnance_pass inspectionDescription |
| `item_fort_point_ordnance_pass__signature` | back | 1.5 | 0.15, 0.6, 0.7, 0.2 |  | src/contracts/items.ts item_fort_point_ordnance_pass inspectionDescription ("Signed ... issued by") |
| `item_silver_wharf_quarters__roll` | front | 1 | 0.2, 0.2, 0.6, 0.6 |  | src/contracts/items.ts item_silver_wharf_quarters inspectionDescription |
| `item_coco_fog_crisp_bar__wrapper` | front | 1 | 0.1, 0.25, 0.8, 0.5 |  | src/contracts/items.ts item_coco_fog_crisp_bar inspectionDescription |
| `item_brass_bell_charm__rim` | front | 2 | 0.1, 0.65, 0.8, 0.25 |  | src/contracts/items.ts item_brass_bell_charm inspectionDescription |
| `item_brass_bell_charm__bell` | front | 1 | 0.25, 0.15, 0.5, 0.45 |  | src/contracts/items.ts item_brass_bell_charm inspectionDescription ("Miniature Gripman contest bell charm") |
| `item_otis_substation_wrench__grip` | front | 1 | 0.05, 0.05, 0.9, 0.2 |  | src/contracts/items.ts item_otis_substation_wrench inspectionDescription and displayName ("Insulated T-Handle") |
| `item_otis_substation_wrench__socket` | front | 1.5 | 0.35, 0.7, 0.3, 0.25 |  | src/contracts/items.ts item_otis_substation_wrench inspectionDescription |
| `item_rogue_lora_transceiver__frequency` | front | 2 | 0.15, 0.3, 0.4, 0.25 |  | src/contracts/items.ts item_rogue_lora_transceiver displayName and inspectionDescription |
| `item_rogue_lora_transceiver__splice` | front | 1.5 | 0.6, 0.55, 0.35, 0.3 |  | src/contracts/items.ts item_rogue_lora_transceiver inspectionDescription |
| `item_helmholtz_resonator_gauge__tuning` | front | 1.5 | 0.2, 0.25, 0.6, 0.45 |  | src/contracts/items.ts item_helmholtz_resonator_gauge inspectionDescription |
| `item_wooden_elevation_quoins__graduations` | front | 2 | 0.1, 0.3, 0.8, 0.3 |  | src/contracts/items.ts item_wooden_elevation_quoins inspectionDescription |
| `item_wooden_elevation_quoins__five_and_half` | front | 1.5 | 0.1, 0.65, 0.8, 0.22 | clue_battery_azimuth_plaque | src/data/scripts/documents/era-1854-1864-documents.ts doc_1864_coastal_artillery_azimuth_ledger (Part I, Breech Quoin Elevation) |
| `item_artifact_bastion_ring__band` | front | 1 | 0.2, 0.08, 0.6, 0.2 |  | src/contracts/items.ts item_artifact_bastion_ring inspectionDescription |
| `item_artifact_bastion_ring__inner_etching` | back | 2 | 0.3, 0.3, 0.4, 0.2 |  | src/contracts/items.ts item_artifact_bastion_ring inspectionDescription ("etched inside with Point Lobos low-tide coordinates") |
| `item_artifact_bastion_ring__tidal_warning` | back | 2.5 | 0.3, 0.52, 0.4, 0.2 | clue_bastion_ring_tidal_coordinates | src/data/scripts/documents/era-1854-1864-documents.ts doc_1858_fort_point_counterscarp_blueprint (note 3, Second Ring Bearing) and clue_bastion_ring_tidal_coordinates |
| `item_civil_war_ramrod_hook_kit__hook` | front | 1 | 0.6, 0.1, 0.3, 0.35 |  | src/data/scripts/documents/era-1854-1864-documents.ts doc_1858_fort_point_counterscarp_blueprint (note 2, Magazine Grate Precaution) and items.ts inspectionDescription |
| `item_civil_war_ramrod_hook_kit__canister` | front | 1 | 0.1, 0.55, 0.3, 0.35 |  | src/contracts/items.ts item_civil_war_ramrod_hook_kit inspectionDescription |
| `item_rusted_sluice_valve_wheel__square_bore` | front | 1.5 | 0.4, 0.4, 0.2, 0.2 |  | src/contracts/items.ts item_rusted_sluice_valve_wheel inspectionDescription |
| `item_rusted_sluice_valve_wheel__salt` | front | 1 | 0.1, 0.08, 0.8, 0.22 |  | src/contracts/items.ts item_rusted_sluice_valve_wheel inspectionDescription |
| `item_ada_copper_stereoscope__lenses` | front | 1 | 0.2, 0.12, 0.6, 0.25 |  | src/contracts/items.ts item_ada_copper_stereoscope inspectionDescription |
| `item_ada_copper_stereoscope__plate` | front | 1.5 | 0.15, 0.55, 0.7, 0.3 |  | src/contracts/items.ts item_ada_copper_stereoscope inspectionDescription |
| `item_1907_commutator_brush_set__brushes` | front | 1.5 | 0.1, 0.2, 0.6, 0.6 |  | src/contracts/items.ts item_1907_commutator_brush_set inspectionDescription |
| `item_1907_meniscus_lens__rim` | front | 1 | 0.1, 0.08, 0.8, 0.18 |  | src/contracts/items.ts item_1907_meniscus_lens inspectionDescription |
| `item_1907_sea_cliff_ring__band` | front | 1 | 0.2, 0.08, 0.6, 0.2 |  | src/contracts/items.ts item_1907_sea_cliff_ring inspectionDescription |
| `item_otis_cabinet_hex_key__shank` | front | 1 | 0.35, 0.2, 0.3, 0.65 |  | src/contracts/items.ts item_otis_cabinet_hex_key inspectionDescription |
| `item_infrared_prism_mirror__silvering` | front | 1.5 | 0.2, 0.2, 0.6, 0.6 |  | src/contracts/items.ts item_infrared_prism_mirror inspectionDescription |
| `item_artifact_sea_cliff_ring__band` | front | 1 | 0.2, 0.08, 0.6, 0.2 |  | src/contracts/items.ts item_artifact_sea_cliff_ring inspectionDescription |
| `item_artifact_sea_cliff_ring__interlock` | back | 1.5 | 0.25, 0.7, 0.5, 0.22 |  | src/contracts/items.ts item_artifact_sea_cliff_ring inspectionDescription ("Interlocking") |
| `item_artifact_sea_cliff_ring__middle_seat` | back | 2 | 0.3, 0.3, 0.4, 0.3 | clue_1854_assay_specific_gravity_table | src/data/scripts/documents/era-1854-1864-documents.ts doc_1859_citadel_assay_displacement_plate (Step II) and clue_1854_assay_specific_gravity_table |
| `item_wayfarer_lidar_capture_drive__label` | front | 1.5 | 0.15, 0.25, 0.7, 0.3 |  | src/contracts/items.ts item_wayfarer_lidar_capture_drive inspectionDescription |
| `item_wayfarer_lidar_capture_drive__encrypted` | front | 1 | 0.15, 0.6, 0.7, 0.25 |  | src/contracts/items.ts item_wayfarer_lidar_capture_drive inspectionDescription |
| `item_crissy_field_ordnance_ledger_key__war_department` | front | 1.5 | 0.15, 0.15, 0.7, 0.25 |  | src/contracts/items.ts item_crissy_field_ordnance_ledger_key inspectionDescription |
| `item_crissy_field_ordnance_ledger_key__blast_door` | front | 1 | 0.2, 0.5, 0.6, 0.35 |  | src/contracts/items.ts item_crissy_field_ordnance_ledger_key inspectionDescription |
| `item_pier43_fog_bell_mallet__head` | front | 1 | 0.25, 0.05, 0.5, 0.3 |  | src/contracts/items.ts item_pier43_fog_bell_mallet inspectionDescription |
| `item_cloned_voicemail_microcassette__label` | front | 1.5 | 0.15, 0.15, 0.7, 0.3 |  | src/contracts/items.ts item_cloned_voicemail_microcassette displayName and inspectionDescription |
| `item_cloned_voicemail_microcassette__order` | back | 1.5 | 0.15, 0.3, 0.7, 0.35 |  | src/contracts/items.ts item_cloned_voicemail_microcassette inspectionDescription |
| `item_1915_scintillator_color_gobos__colors` | front | 1 | 0.1, 0.1, 0.8, 0.5 |  | src/contracts/items.ts item_1915_scintillator_color_gobos inspectionDescription |
| `item_1915_scintillator_color_gobos__reproduction` | front | 2 | 0.1, 0.7, 0.8, 0.2 |  | src/contracts/items.ts item_1915_scintillator_color_gobos inspectionDescription |
| `item_1915_brass_exposition_chimes__stamp` | front | 2 | 0.2, 0.06, 0.6, 0.15 |  | src/contracts/items.ts item_1915_brass_exposition_chimes inspectionDescription |
| `item_1915_brass_exposition_chimes__tuning` | front | 1.5 | 0.1, 0.3, 0.8, 0.5 | clue_maybeck_1915_color_notes | src/data/scripts/documents/era-1907-cliff-house-documents.ts doc_1915_maybeck_scintillator_and_rotunda_notes (Part II) and clue_maybeck_1915_color_notes |
| `item_artifact_sentinel_ring__band` | front | 1 | 0.2, 0.08, 0.6, 0.2 |  | src/contracts/items.ts item_artifact_sentinel_ring inspectionDescription |
| `item_artifact_sentinel_ring__gear_train` | back | 2 | 0.3, 0.3, 0.4, 0.4 | clue_1864_ordnance_map_fragment | src/data/scripts/documents/era-1854-1864-documents.ts doc_1864_silas_triad_memorandum (item 3, The Sentinel Ring) and clue_1864_ordnance_map_fragment |
| `item_powerhouse_synchroscope_fuse__ferrule` | front | 1.5 | 0.2, 0.05, 0.6, 0.2 |  | src/contracts/items.ts item_powerhouse_synchroscope_fuse displayName and inspectionDescription |
| `item_powerhouse_synchroscope_fuse__handle` | front | 1 | 0.3, 0.55, 0.4, 0.4 |  | src/contracts/items.ts item_powerhouse_synchroscope_fuse inspectionDescription |
| `item_broadway_citadel_hatch_key__bit` | front | 1.5 | 0.3, 0.65, 0.4, 0.3 |  | src/contracts/items.ts item_broadway_citadel_hatch_key inspectionDescription |
| `item_1854_octagonal_gold_slugs__stamp` | front | 2 | 0.2, 0.2, 0.6, 0.3 |  | src/contracts/items.ts item_1854_octagonal_gold_slugs inspectionDescription |
| `item_1854_octagonal_gold_slugs__count` | front | 1 | 0.1, 0.55, 0.8, 0.35 |  | src/contracts/items.ts item_1854_octagonal_gold_slugs inspectionDescription |
| `item_1854_octagonal_gold_slugs__displacement` | front | 1.5 | 0.1, 0.05, 0.8, 0.13 | clue_1854_assay_specific_gravity_table | src/data/scripts/documents/era-1854-1864-documents.ts doc_1859_citadel_assay_displacement_plate (Step I table) and clue_1854_assay_specific_gravity_table |

## Documents

| detailId | Face | minZoom | Rect [x, y, w, h] | Gate | Source |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `doc_1854_white_squirrel_manifest__margin_note` | front | 1.5 | 0.05, 0.12, 0.21, 0.55 |  | era-1854-1864-documents.ts doc_1854_white_squirrel_manifest, Deputy Weigher's Margin Note |
| `doc_1854_white_squirrel_manifest__lot_c` | front | 1 | 0.04, 0.855, 0.92, 0.045 |  | era-1854-1864-documents.ts doc_1854_white_squirrel_manifest, table row SF-1854-C |
| `doc_1864_silas_triad_memorandum__alcatraz` | front | 1 | 0.72, 0.42, 0.14, 0.14 |  | era-1854-1864-documents.ts doc_1864_silas_triad_memorandum, paragraph on the 1859 Citadel |
| `doc_1864_silas_triad_memorandum__fort_point` | front | 1.5 | 0.42, 0.55, 0.1, 0.16 |  | era-1854-1864-documents.ts doc_1864_silas_triad_memorandum, item 1 (The Bastion Ring) |
| `doc_1864_silas_triad_memorandum__no_single_hand` | front | 1 | 0.04, 0.855, 0.92, 0.09 |  | era-1854-1864-documents.ts doc_1864_silas_triad_memorandum, closing line |
| `doc_1864_point_lobos_wigwag_telegram__cipher_disc` | front | 1 | 0.5, 0.04, 0.13, 0.15 |  | era-1854-1864-documents.ts doc_1864_point_lobos_wigwag_telegram, Signal Officer's Endorsement |
| `doc_1864_point_lobos_wigwag_telegram__tape` | front | 1.5 | 0.8, 0.3, 0.17, 0.5 |  | era-1854-1864-documents.ts doc_1864_point_lobos_wigwag_telegram, Reassembled Paper Tape (STRIP 3) |
| `doc_1864_point_lobos_wigwag_telegram__fog` | front | 1.5 | 0.08, 0.27, 0.34, 0.55 |  | era-1854-1864-documents.ts doc_1864_point_lobos_wigwag_telegram, Signal Officer's Endorsement |
| `doc_1864_coastal_artillery_azimuth_ledger__fort_point` | front | 1 | 0.38, 0.5, 0.14, 0.16 |  | era-1854-1864-documents.ts doc_1864_coastal_artillery_azimuth_ledger, Part I |
| `doc_1864_coastal_artillery_azimuth_ledger__quoins` | front | 1.5 | 0.04, 0.9, 0.92, 0.045 |  | era-1854-1864-documents.ts doc_1864_coastal_artillery_azimuth_ledger, Part I (Breech Quoin Elevation) |
| `doc_1864_coastal_artillery_azimuth_ledger__alcatraz_horn` | front | 1.5 | 0.72, 0.38, 0.13, 0.12 |  | era-1854-1864-documents.ts doc_1864_coastal_artillery_azimuth_ledger, Part II (Alcatraz North Signal row) |
| `doc_1858_fort_point_counterscarp_blueprint__keystone` | front | 2 | 0.44, 0.45, 0.08, 0.1 |  | era-1854-1864-documents.ts doc_1858_fort_point_counterscarp_blueprint, note 1 (Counterscarp Release) |
| `doc_1858_fort_point_counterscarp_blueprint__sightline` | front | 1 | 0.04, 0.855, 0.92, 0.09 |  | era-1854-1864-documents.ts doc_1858_fort_point_counterscarp_blueprint, section drawing sightline |
| `doc_1858_fort_point_counterscarp_blueprint__ringbolt` | front | 1.5 | 0.14, 0.12, 0.24, 0.3 |  | era-1854-1864-documents.ts doc_1858_fort_point_counterscarp_blueprint, note 2 (Magazine Grate Precaution) |
| `doc_1859_citadel_assay_displacement_plate__displacement` | front | 1 | 0.61, 0.16, 0.33, 0.52 |  | era-1854-1864-documents.ts doc_1859_citadel_assay_displacement_plate, Step I table |
| `doc_1859_citadel_assay_displacement_plate__seven_slugs` | front | 1.5 | 0.29, 0.16, 0.3, 0.52 |  | era-1854-1864-documents.ts doc_1859_citadel_assay_displacement_plate, Tidal Flood-Cistern Deadman Interlock |
| `doc_1859_citadel_assay_displacement_plate__gear_ratio` | front | 1 | 0.04, 0.855, 0.92, 0.09 |  | era-1854-1864-documents.ts doc_1859_citadel_assay_displacement_plate, Step II |
| `doc_1864_alcatraz_citadel_treasury_manifest__codicil` | front | 1 | 0.61, 0.16, 0.33, 0.52 |  | era-1854-1864-documents.ts doc_1864_alcatraz_citadel_treasury_manifest, item 3 (Personal Codicil) |
| `doc_1864_alcatraz_citadel_treasury_manifest__seal` | front | 1.5 | 0.76, 0.74, 0.12, 0.11 |  | era-1854-1864-documents.ts doc_1864_alcatraz_citadel_treasury_manifest, Condition Upon Unsealing |
| `doc_1896_sutro_baths_sluice_diagram__gate_four` | front | 1.5 | 0.43, 0.1, 0.17, 0.34 |  | era-1907-cliff-house-documents.ts doc_1896_sutro_baths_sluice_diagram, Critical Overflow Limit and step 1 |
| `doc_1896_sutro_baths_sluice_diagram__order` | front | 1 | 0.04, 0.9, 0.92, 0.045 |  | era-1907-cliff-house-documents.ts doc_1896_sutro_baths_sluice_diagram, Ebb-Tide Sea-Cave Inspection Sequence steps 1 to 3 |
| `doc_1896_sutro_baths_sluice_diagram__dog_shut` | front | 2 | 0.64, 0.45, 0.15, 0.2 |  | era-1907-cliff-house-documents.ts doc_1896_sutro_baths_sluice_diagram, step 4 |
| `doc_1907_ada_sea_cave_leather_diary__instruction` | front | 1 | 0.08, 0.27, 0.34, 0.55 |  | era-1907-cliff-house-documents.ts doc_1907_ada_sea_cave_leather_diary, opening instruction |
| `doc_1907_ada_sea_cave_leather_diary__oracle_plan` | front | 1.5 | 0.43, 0.27, 0.34, 0.55 |  | era-1907-cliff-house-documents.ts doc_1907_ada_sea_cave_leather_diary, item 3 |
| `doc_1907_ada_sea_cave_leather_diary__flyleaf_note` | back | 1.5 | 0.55, 0.25, 0.35, 0.45 |  | era-1907-cliff-house-documents.ts doc_1907_ada_sea_cave_leather_diary, italic header (inner flyleaf note); docs/09 panel P09 |
| `doc_1907_ada_sea_cave_leather_diary__morocco` | back | 1 | 0.1, 0.25, 0.35, 0.5 |  | era-1907-cliff-house-documents.ts doc_1907_ada_sea_cave_leather_diary, italic header ("salt-stained morocco leather") |
| `doc_1907_barbary_ring_extortion_note__deadline` | front | 1 | 0.04, 0.855, 0.92, 0.09 |  | era-1907-cliff-house-documents.ts doc_1907_barbary_ring_extortion_note, demand paragraph and signature |
| `doc_1907_barbary_ring_extortion_note__cut_wire` | front | 1.5 | 0.12, 0.1, 0.3, 0.3 |  | era-1907-cliff-house-documents.ts doc_1907_barbary_ring_extortion_note, first paragraph |
| `doc_1907_edison_bipolar_dynamo_chart__paralleling` | front | 1 | 0.04, 0.855, 0.92, 0.09 |  | era-1907-cliff-house-documents.ts doc_1907_edison_bipolar_dynamo_chart, table (Paralleling Rule) |
| `doc_1907_edison_bipolar_dynamo_chart__dynamo_two` | front | 1.5 | 0.64, 0.45, 0.15, 0.2 |  | era-1907-cliff-house-documents.ts doc_1907_edison_bipolar_dynamo_chart, table row Dynamo No. 2 |
| `doc_1907_edison_bipolar_dynamo_chart__caution` | front | 2 | 0.64, 0.7, 0.26, 0.14 |  | era-1907-cliff-house-documents.ts doc_1907_edison_bipolar_dynamo_chart, CAUTION |
| `doc_1907_camera_obscura_refraction_log__combination` | front | 1 | 0.04, 0.9, 0.92, 0.045 |  | era-1907-cliff-house-documents.ts doc_1907_camera_obscura_refraction_log, Master 1907 Combination |
| `doc_1907_camera_obscura_refraction_log__turret` | front | 2 | 0.12, 0.08, 0.1, 0.16 |  | era-1907-cliff-house-documents.ts doc_1907_camera_obscura_refraction_log, Turret Elevation and section I |
| `doc_1907_golden_gate_oracle_patent__fortune_cards` | front | 1 | 0.38, 0.52, 0.24, 0.2 |  | era-1907-cliff-house-documents.ts doc_1907_golden_gate_oracle_patent, Modification Endorsement (standard play) |
| `doc_1907_golden_gate_oracle_patent__cams` | front | 1 | 0.04, 0.9, 0.92, 0.045 |  | era-1907-cliff-house-documents.ts doc_1907_golden_gate_oracle_patent, Modification Endorsement (five prime cams) |
| `doc_1907_golden_gate_oracle_patent__drayage_tag` | back | 1.5 | 0.55, 0.15, 0.3, 0.35 |  | era-1907-cliff-house-documents.ts doc_1907_golden_gate_oracle_patent, Drayage Tag Attached |
| `doc_1907_golden_gate_oracle_patent__later_homes` | back | 2 | 0.55, 0.55, 0.35, 0.25 |  | era-1907-cliff-house-documents.ts doc_1907_golden_gate_oracle_patent, Drayage Tag Attached |
| `doc_1907_scorched_pythia_ocr_reconstruction__confidence` | front | 1 | 0.12, 0.2, 0.53, 0.42 |  | era-1907-cliff-house-documents.ts doc_1907_scorched_pythia_ocr_reconstruction, SWIR reconstruction header |
| `doc_1907_scorched_pythia_ocr_reconstruction__redaction` | front | 1.5 | 0.04, 0.9, 0.92, 0.045 |  | era-1907-cliff-house-documents.ts doc_1907_scorched_pythia_ocr_reconstruction, reconstructed text and redaction line |
| `doc_1907_scorched_pythia_ocr_reconstruction__sticky_note` | front | 1.5 | 0.78, 0.16, 0.2, 0.26 |  | era-1907-cliff-house-documents.ts doc_1907_scorched_pythia_ocr_reconstruction, Handwritten Sticky Note |
| `doc_1915_maybeck_scintillator_and_rotunda_notes__hues` | front | 1 | 0.04, 0.855, 0.92, 0.09 |  | era-1907-cliff-house-documents.ts doc_1915_maybeck_scintillator_and_rotunda_notes, Part I table |
| `doc_1915_maybeck_scintillator_and_rotunda_notes__focal_pairs` | front | 2 | 0.44, 0.45, 0.08, 0.1 |  | era-1907-cliff-house-documents.ts doc_1915_maybeck_scintillator_and_rotunda_notes, Part II |
| `doc_2026_eleanor_flight_summons_letter__plaque_key` | front | 1 | 0.04, 0.9, 0.92, 0.045 |  | era-2026-investigation-documents.ts doc_2026_eleanor_flight_summons_letter, Mounting Plaque Inscription |
| `doc_2026_eleanor_flight_summons_letter__wall_cavity` | front | 1.5 | 0.29, 0.16, 0.3, 0.52 |  | era-2026-investigation-documents.ts doc_2026_eleanor_flight_summons_letter, second paragraph |
| `doc_2026_eleanor_flight_summons_letter__appraisal_card` | back | 1.5 | 0.15, 0.2, 0.7, 0.45 |  | era-2026-investigation-documents.ts doc_2026_eleanor_flight_summons_letter, Attached Curatorial Appraisal Card |
| `doc_2026_eleanor_flight_summons_letter__alarm_clock` | back | 2 | 0.15, 0.7, 0.7, 0.15 |  | era-2026-investigation-documents.ts doc_2026_eleanor_flight_summons_letter, Guest Room Note |
| `doc_2026_victorian_knob_and_tube_wiring_card__dumbwaiter_branch` | front | 1 | 0.04, 0.855, 0.92, 0.09 |  | era-2026-investigation-documents.ts doc_2026_victorian_knob_and_tube_wiring_card, Branch D row and margin note |
| `doc_2026_victorian_knob_and_tube_wiring_card__counterweight` | front | 1.5 | 0.64, 0.45, 0.15, 0.2 |  | era-2026-investigation-documents.ts doc_2026_victorian_knob_and_tube_wiring_card, Dumbwaiter Counterweight Balance |
| `doc_2026_victorian_knob_and_tube_wiring_card__gasolier_angles` | front | 2 | 0.14, 0.12, 0.24, 0.3 |  | era-2026-investigation-documents.ts doc_2026_victorian_knob_and_tube_wiring_card, Dumbwaiter Counterweight Balance |
| `doc_2026_julian_north_beach_pawn_and_arrears__ticket_4510` | front | 1.5 | 0.61, 0.16, 0.33, 0.52 |  | era-2026-investigation-documents.ts doc_2026_julian_north_beach_pawn_and_arrears, ticket NB-4510 |
| `doc_2026_julian_north_beach_pawn_and_arrears__arrears` | front | 1 | 0.04, 0.855, 0.92, 0.09 |  | era-2026-investigation-documents.ts doc_2026_julian_north_beach_pawn_and_arrears, Past-Due Judgment |
| `doc_2026_julian_north_beach_pawn_and_arrears__sticky_note` | back | 1.5 | 0.3, 0.25, 0.4, 0.4 |  | era-2026-investigation-documents.ts doc_2026_julian_north_beach_pawn_and_arrears, Handwritten Sticky Note on Back of Ticket NB-4510 |
| `doc_2026_pythia_presidio_archive_contract__clause_4b` | front | 1.5 | 0.14, 0.62, 0.5, 0.16 |  | era-2026-investigation-documents.ts doc_2026_pythia_presidio_archive_contract, clause 2 (Clause 4B) |
| `doc_2026_pythia_presidio_archive_contract__margin` | front | 2 | 0.78, 0.16, 0.2, 0.26 |  | era-2026-investigation-documents.ts doc_2026_pythia_presidio_archive_contract, margin annotation |
| `doc_2026_alamo_square_wayfarer_neighborhood_log__three_point_turn` | front | 1 | 0.12, 0.2, 0.53, 0.42 |  | era-2026-investigation-documents.ts doc_2026_alamo_square_wayfarer_neighborhood_log, 00:04:18 row |
| `doc_2026_alamo_square_wayfarer_neighborhood_log__blackout` | front | 1.5 | 0.04, 0.855, 0.92, 0.045 |  | era-2026-investigation-documents.ts doc_2026_alamo_square_wayfarer_neighborhood_log, 00:01:44 row |
| `doc_2026_otis_substation_and_arcade_journal__safety_order` | front | 1 | 0.08, 0.27, 0.34, 0.55 |  | era-2026-investigation-documents.ts doc_2026_otis_substation_and_arcade_journal, Nov. 05 steps 1 and 2 |
| `doc_2026_otis_substation_and_arcade_journal__parasitic_tap` | front | 1.5 | 0.43, 0.27, 0.34, 0.55 |  | era-2026-investigation-documents.ts doc_2026_otis_substation_and_arcade_journal, Nov. 10 |
| `doc_2026_wayfarer_lidar_subpoena_report__dropped_cufflink` | front | 1 | 0.12, 0.2, 0.53, 0.42 |  | era-2026-investigation-documents.ts doc_2026_wayfarer_lidar_subpoena_report, Target Beta |
| `doc_2026_wayfarer_lidar_subpoena_report__fog_filter` | front | 1.5 | 0.04, 0.9, 0.92, 0.045 |  | era-2026-investigation-documents.ts doc_2026_wayfarer_lidar_subpoena_report, Sensor Physics Note |
| `doc_2026_wayfarer_lidar_subpoena_report__suv` | front | 1.5 | 0.78, 0.16, 0.2, 0.26 |  | era-2026-investigation-documents.ts doc_2026_wayfarer_lidar_subpoena_report, Target Gamma |
| `doc_2026_presidio_ig_embezzlement_audit__sally_port` | front | 1.5 | 0.61, 0.16, 0.33, 0.52 |  | era-2026-investigation-documents.ts doc_2026_presidio_ig_embezzlement_audit, Sally Port Log (second row) |
| `doc_2026_presidio_ig_embezzlement_audit__deficit` | front | 1 | 0.04, 0.855, 0.92, 0.09 |  | era-2026-investigation-documents.ts doc_2026_presidio_ig_embezzlement_audit, section 1 |
| `doc_2026_dante_pier43_ais_and_charter_log__impossible_speed` | front | 1 | 0.04, 0.9, 0.92, 0.045 |  | era-2026-investigation-documents.ts doc_2026_dante_pier43_ais_and_charter_log, section I and vessel header |
| `doc_2026_dante_pier43_ais_and_charter_log__triangulation` | front | 2 | 0.44, 0.45, 0.08, 0.1 |  | era-2026-investigation-documents.ts doc_2026_dante_pier43_ais_and_charter_log, section II |
| `doc_1851_flying_cloud_watch_bell_chart__safe_turns` | front | 1 | 0.04, 0.9, 0.92, 0.045 |  | era-2026-investigation-documents.ts doc_1851_flying_cloud_watch_bell_chart, chandlery note |
| `doc_1851_flying_cloud_watch_bell_chart__log_entry` | front | 1.5 | 0.61, 0.16, 0.33, 0.52 |  | era-2026-investigation-documents.ts doc_1851_flying_cloud_watch_bell_chart, log extract |
| `doc_2026_pythia_voice_clone_and_spectrogram_report__seams` | front | 1.5 | 0.14, 0.62, 0.5, 0.16 |  | era-2026-investigation-documents.ts doc_2026_pythia_voice_clone_and_spectrogram_report, Finding 1 |
| `doc_2026_pythia_voice_clone_and_spectrogram_report__foghorn` | front | 1.5 | 0.76, 0.52, 0.1, 0.28 |  | era-2026-investigation-documents.ts doc_2026_pythia_voice_clone_and_spectrogram_report, Finding 2 |
| `doc_2026_dante_alcatraz_shoal_radar_chart__crab_angle` | front | 1 | 0.04, 0.9, 0.92, 0.045 |  | era-2026-investigation-documents.ts doc_2026_dante_alcatraz_shoal_radar_chart, Helm Rules 1–3 |
