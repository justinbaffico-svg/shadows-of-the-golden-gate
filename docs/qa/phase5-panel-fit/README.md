# Phase 5 panel fit: overflow before and after

Measured with `capture.mjs` (Playwright, each puzzle opened in its real frame, amateur case).
Laptop sizes: a puzzle counts when the stage scrolls in either direction by more than 1 px.
Phone: vertical scrolling of the stage is allowed; a puzzle counts for horizontal overflow, a control under 44 px, or a header/footer out of view.

| Size | Before | After |
| --- | --- | --- |
| 1280x720 | 13 of 24 | 0 of 24 |
| 1440x900 | 13 of 24 | 0 of 24 |
| 390x844 | 11 of 24 | 1 of 24 |

Master case at 1280x720 (different copy and instruments): 0 of 24 scroll.

## Per puzzle

| Puzzle | 1280x720 before | 1280x720 after | 1440x900 before | 1440x900 after | 390x844 before | 390x844 after |
| --- | --- | --- | --- | --- | --- | --- |
| 01_victorian_fuse_box | fits | fits | fits | fits | h+266 | fits width (v+120 scrolls) |
| 02_substation_sheave_tensioner | fits | fits | fits | fits | h+266 | fits width (v+120 scrolls) |
| 03_cable_car_bell_rhythm | fits | fits | fits | fits | h+266 | fits width (v+107 scrolls) |
| 04_1907_edison_dynamo_balancer | fits | fits | fits | fits | h+266 | fits width (v+121 scrolls) |
| 05_keynote_rgb_searchlight | fits | fits | fits | fits | h+266 | fits width (v+99 scrolls) |
| 06_alcatraz_powerhouse_manifold | fits | fits | fits | fits | h+266 | fits width (v+160 scrolls) |
| 07_presidio_wigwag_cipher | v+543 h+0 | fits | v+471 h+0 | fits | fits width (v+928 scrolls) | fits width (v+928 scrolls) |
| 08_foghorn_acoustic_rangefinder | v+630 h+0 | fits | v+558 h+0 | fits | fits width (v+1109 scrolls) | fits width (v+1109 scrolls) |
| 09_columbiad_cannon_sight | v+247 h+0 | fits | v+175 h+0 | fits | fits width (v+387 scrolls) | fits width (v+387 scrolls) |
| 10_powder_magazine_escape | v+322 h+0 | fits | v+228 h+0 | fits | fits width (v+515 scrolls) | fits width (v+515 scrolls) |
| 11_1907_camera_obscura_alignment | v+511 h+0 | fits | v+417 h+0 | fits | fits width (v+730 scrolls) | fits width (v+730 scrolls) |
| 12_whispering_rotunda_resonance | v+431 h+0 | fits | v+359 h+0 | fits | fits width (v+416 scrolls) | fits width (v+416 scrolls) |
| 13_assay_balance_triad_vault | v+933 h+0 | fits | v+861 h+0 | fits | fits width (v+1691 scrolls) | fits width (v+1691 scrolls) |
| 14_pier43_chowder_matcha_rush | fits | fits | fits | fits | h+266 | fits width (v+140 scrolls) |
| 15_stained_glass_transom | fits | fits | fits | fits | h+306 | 18 small (v+121 scrolls) |
| 16_gas_sconce_dumbwaiter_passage | fits | fits | fits | fits | h+266 | fits width (v+121 scrolls) |
| 17_sutro_tide_sluice_wheel | fits | fits | fits | fits | h+266 | fits width (v+80 scrolls) |
| 18_hacked_golden_gate_oracle | fits | fits | fits | fits | h+266 | fits width (v+120 scrolls) |
| 19_ais_transponder_spoof_trace | v+907 h+0 | fits | v+911 h+0 | fits | fits width (v+1182 scrolls) | fits width (v+1192 scrolls) |
| 20_wayfarer_lidar_forensics | v+411 h+0 | fits | v+339 h+0 | fits | fits width (v+942 scrolls) | fits width (v+951 scrolls) |
| 21_clipper_ship_safe | v+591 h+0 | fits | v+519 h+0 | fits | fits width (v+590 scrolls) | fits width (v+600 scrolls) |
| 22_deepfake_foghorn_spectrogram | v+793 h+0 | fits | v+739 h+0 | fits | fits width (v+1210 scrolls) | fits width (v+1211 scrolls) |
| 23_pythia_tensor_firewall | v+381 h+0 | fits | v+327 h+0 | fits | fits width (v+742 scrolls) | fits width (v+692 scrolls) |
| 24_midnight_bay_radar_navigation | v+686 h+0 | fits | v+704 h+0 | fits | fits width (v+650 scrolls) | fits width (v+659 scrolls) |

## Text size (laptop)

Text under 14 px outside the diorama boards: 0 elements at 1280x720 after. Engraved labels inside the electrical and city boards (`.tk-board`) scale with the board width and stay as drawn: 218 such elements at 1280x720.

