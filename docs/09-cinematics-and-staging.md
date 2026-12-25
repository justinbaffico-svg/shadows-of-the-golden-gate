# 09 — Cinematics, Shot Lists & Character Staging Bible

**Stage 3.5B deliverable.** This is the implementation source of truth for the Cinematic Director, the storyboard panels, and the character standees in Step 3.5D, and for the story props in Steps 3.5C and 3.5E.

**Presentation decisions (approved):**
- **Characters in rooms:** painted, full-body, camera-facing **character standees**, in the same art style as the portraits. One textured quad each: alpha-tested, no shadows, 1 draw call.
- **Cutscenes:** **in-engine camera moves** through the real zones, plus **motion-comic storyboard panels** with a slow pan and zoom, **full-screen document inserts**, **title cards**, and the existing voiced lines.

**Hard rules:**
1. **Never add, remove, or rewrite a spoken line.** Every voiced moment syncs to an existing `lineId`, and `voiceMeta` stays locked. Wordless sequences use music, SFX, and title cards only.
2. **Never change story effects.** A node's `onEnterEffects` are committed to game state when the node starts, exactly as today. The Director may delay the *visual* zone swap until a fade shot. Skipping still applies every effect.
3. **GPU budgets still apply.** Panels, inserts, and cards are DOM overlays with zero 3D cost. Engine shots use each zone's existing lighting: no new shadow-casting lights, and `PointLight.castShadow` stays `false`. Standees are capped per tier (see §6).
4. **Exteriors are panels.** None of the 29 zones is an exterior of Alamo Square, Steiner Street, the #714 gate, the 1907 Cliff House, or the bay. Every establishing shot of those places is a storyboard panel.

---

## 1. Shot vocabulary (Director data model)

Each cinematic is a list of shots. A shot is one of four kinds:

| Kind | Fields | Notes |
| :--- | :--- | :--- |
| `ENGINE` | `zoneId`, `cameraNode` (an existing `nodeId`), optional `yawDeg` / `pitchDeg` offset (clamped to that node's `panBounds`), `move`, `durationMs` or `"line"` | The real 3D zone renders behind letterbox bars |
| `PANEL` | `panelId` (see §5), `kenBurns: { from: {x,y,scale}, to: {x,y,scale} }`, `durationMs` or `"line"` | A full-screen painted storyboard image |
| `INSERT` | `docId` (an existing `IN_WORLD_DOCUMENTS` id), optional `highlight` (region to emphasize) | Full-screen parchment, letter, or screen document |
| `CARD` | `text` (supports `{{tokens}}`), `style: "act" \| "chapter" \| "location" \| "caseClosed"` | A title card over black or over a panel |

**Moves:**
- `cut`: instant
- `hold`: static
- `pan`: yaw/pitch change within `panBounds`
- `push`: dolly toward the look target by `meters`
- `pull`: dolly away from the look target
- `glide`: shortest-arc SLERP to another `cameraNode`, reusing the Classic-mode glide
- `drift`: very slow push, about 0.15 m over the shot

**Common fields:**
- `syncLineIds: string[]`: the shot stays up while these lines play. `"line"` duration means "until the last synced line ends, plus `holdAfterMs`".
- `letterbox: boolean`: defaults to `true` inside cinematics.
- `fadeIn` / `fadeOut`: `"black" | "white" | "flash" | "none"`, plus `ms`.
- `audioCue`: an existing cue id from `src/data/audio/sound-cue-manifest.json`.
- `propCues: { prop: "prop-<propId>", action: string }[]`: animate a named prop group. Any prop listed here must exist under that exact name (see §7).
- `standees: { characterId, pose, at: cameraNode \| hotspotId }[]`: who is visible during the shot.
- `effects: "theme:1907" | "theme:2026" | "theme:lidar_forensics" | "stereoscopeMask" | "lightning" | "strobe" | "shakeSmall"`.

**Accessibility:**
- With **Reduce Motion** on, `push`, `pull`, `glide`, and `drift` become crossfaded cuts, `shakeSmall` is dropped, and `strobe` and `lightning` become a single soft dim pulse.
- Subtitles always show.
- **Hold to skip** takes 0.8 s on any input: click/Space, touch-and-hold, or PS5 ○. A skip jumps to the handoff with all effects applied.

**Handoff:** the cinematic ends either by returning control to the player in a named `cameraNode`, or by handing off to the next node, such as the choice list of a monologue or hub. The first objective prompt shows as a toast right after handoff.

---

## 2. Title, act, and chapter cards (wordless)

| Card | Trigger | Text | Audio |
| :--- | :--- | :--- | :--- |
| Game title | New Case, before C1 | `{{meta.gameTitle}}` / `{{meta.seriesLabel}}` | `music_stem_01_fog_over_alamo` |
| Act I | Within C1, after the game title | "Act I — Fog Over Alamo Square" | (continues) |
| Act II | Flag `act2_started` set, played at the next zone entry | "Act II — The Triangle of Fire" | `music_stem_03_wharf_tide_and_bells` |
| Act III | `act3_started` | "Act III — Ghosts of Point Lobos" | `music_stem_04_fort_point_undertow` |
| 1907 chapter | Within C4 | "September 6, 1907 — The Cliff House" | `music_stem_05_1907_wax_cylinder_waltz` |
| Act IV | `act4_started` | "Act IV — Whispering Rotunda" | `music_stem_06_cerebral_valley_pulse` |
| Act V | Within C9, after the speedboat panel | "Act V — Beneath the Rock" | `music_stem_08_citadel_rising_tide` |
| Next morning | Within C10, before the epilogue | "The Next Morning — Alamo Square" | `music_stem_01_fog_over_alamo` |
| Case closed | End of C11 | "Case Closed" and then credits | `music_stem_01_fog_over_alamo` |

Act cards are 2.5 s, skippable, and play only once per save.

---

## 3. Story cinematics (shot lists)

> Line text is abbreviated here. The script files are authoritative. **Bold IDs** are existing `lineId`s.

### C1 — Opening: Case Desk, Letter, Arrival, Parlor Reveal
**Tree:** `act1_opening_case_desk_and_arrival` · **Nodes:** `opening_case_desk_letter` and `opening_alamo_twilight_arrival` play as cinematic shots; the reveal runs over `opening_parlor_threshold_assessment` until its choices appear.
**Goal:** before the player gets control, establish who Nancy is, why she came, the city between two centuries, the crime, the opened chimney wall, and Julian.

| # | Kind | Spec | Sync | Audio / FX |
| :--- | :--- | :--- | :--- | :--- |
| 1 | CARD | Game title, then "Act I — Fog Over Alamo Square" (2.5 s each), over black | — | `music_stem_01_fog_over_alamo` starts |
| 2 | PANEL | `P01_case_desk_riverview`: kenBurns slow push from wide desk to the cream envelope | **act1_opening_001** | `sfx_notebook_pencil_jot` (the line's `sfxCueBefore`) |
| 3 | INSERT | `doc_2026_eleanor_flight_summons_letter`, highlighting the "chimney wall" sentence during 002 and the "fog hides" sentence during 003 | **act1_opening_002**, **act1_opening_003** | Paper rustle (`sfx_telegraph_paper_rustle`) on insert |
| 4 | PANEL | `P02_aerial_fog_painted_ladies`: crane down through fog over the Alamo Square Painted Ladies, downtown skyline behind, twilight | — (3.0 s wordless) | Fog wind swell |
| 5 | PANEL | `P03_wayfarer_cresting_steiner`: robotaxi with roof LiDAR dome cresting Steiner Street in mist | **act1_opening_004** | — |
| 6 | PANEL | `P04_714_gate_twilight`: the wrought-iron gate of #714, police tape, gaslit porch. A white robotaxi glides silently past behind. Slow pan right | **act1_opening_005** | Gate creak at end, fade to black 400 ms |
| 7 | ENGINE | `zone_1a_parlor` · `parlor_entry_foyer` · `drift` | **act1_opening_006** (first half) | `amb_victorian_parlor_clock_rain`; `sfx_floorboard_creak_02` |
| 8 | ENGINE | `zone_1a_parlor` · `parlor_smashed_case` · `push 0.4 m` onto the shattered glass and empty velvet mount | **act1_opening_006** (second half) | propCue `prop-display_case_glass`: `glint` |
| 9 | ENGINE | `zone_1a_parlor` · `parlor_wainscot_sconces` · `pan` from the **opened chimney breast** (exposed brick, retrofit bracing) to the pocket door, where Julian kneels with a spirit level | `holdAfterMs: 1500` (wordless) | standee `suspect_victorian` · `julian_kneel_spirit_level` · at `hotspot_1a_wainscot_pocket_door` |
| 10 | Handoff | Letterbox retracts (500 ms). The camera settles on `parlor_center_rug`, and the existing choices of `opening_parlor_threshold_assessment` appear in the normal DialoguePanel | — | — |

**After `opening_parlor_ready_exit` (act1_opening_009):** the player has control at `parlor_center_rug`. First objective toast: "Inspect the smashed display case." Autosave.

### C2 — The Oracle Speaks (Act II)
**Tree:** `act2_penny_arcade_oracle_and_otis` · **Node:** `oracle_cloned_voice_warning`

| # | Kind | Spec | Sync | Audio / FX |
| :--- | :--- | :--- | :--- | :--- |
| 1 | ENGINE | `zone_3c_penny_arcade` · `node_3c_oracle_booth_front` · `push 0.5 m` | — (1.2 s) | `sfx_oracle_servo_whir`; propCue `prop-golden_gate_oracle`: `head_track_player` |
| 2 | ENGINE | Same node · `hold`, tight on the Oracle's face (pitch +4°) | **act2_oracle_005**, **act2_oracle_006** | Phone-speaker reverb on the automaton voice; propCue `prop-golden_gate_oracle`: `eyes_glow` |
| 3 | ENGINE | `node_3c_central_promenade` · `cut`, with Otis stomping in, grease rag in hand | **act2_oracle_007** | standee `suspect_cable` · `otis_grease_rag_agitated` · at `node_3c_central_promenade` |
| 4 | Handoff | → `otis_arcade_hub` choices. Otis stays visible | — | — |

### C3 — Ada's Copper Chest (Act III)
**Tree:** `act3_sea_cave_stereoscope_transition` · **Node:** `seacave_read_1907_diary`

| # | Kind | Spec | Sync | Audio / FX |
| :--- | :--- | :--- | :--- | :--- |
| 1 | ENGINE | `zone_5a3_basalt_sea_cave` · `node_5a3_stereoscope_shelf` · `push 0.3 m` onto the opened chest | **act3_seacave_006** | `amb_sea_cave_echoing_tide`; propCue `prop-copper_dispatch_chest`: `lid_open` |
| 2 | INSERT | `doc_1907_ada_sea_cave_leather_diary` | **act3_seacave_007** | Page rustle |
| 3 | PANEL | `P09_diary_inside_cover_otis_note`: modern block pencil inside the Morocco-leather cover | **act3_seacave_008** | — |
| 4 | Handoff | → back to the `seacave_chest_discovery` hub | — | — |

### C4 — Through the Stereoscope into 1907 (Act III)
**Tree:** `act3_sea_cave_stereoscope_transition` · **Node:** `seacave_thunder_dissolve_1907`. The era switches to 1907 here.

| # | Kind | Spec | Sync | Audio / FX |
| :--- | :--- | :--- | :--- | :--- |
| 1 | ENGINE | `node_5a3_stereoscope_shelf` · `push`, then `effects: stereoscopeMask` (twin-circle vignette closes in) | — (1.5 s) | propCue `prop-brass_stereoscope`: `raise_to_camera` |
| 2 | PANEL | `P10_1907_cliff_house_storm_plate` starts as a **monochrome silvered plate**, then blooms to full color over 2 s inside the stereoscope mask | **act3_seacave_009** | `sfx_stereoscope_thunder_transition` |
| 3 | CARD | "September 6, 1907 — The Cliff House" over the colored panel | — (2.5 s) | `music_stem_05_1907_wax_cylinder_waltz` |
| 4 | ENGINE | `effects: lightning, theme:1907` · `zone_5b1_1907_ocean_parlor` · `node_5b1_storm_bay_windows` · `cut` (white flash) | — | `amb_1907_cliff_house_thunder_gaslight` |
| 5 | ENGINE | `glide` → `node_5b1_parlor_entry` | **act3_1907_bridge_001** | Optional silhouettes of Barbary Ring prowlers at the storm windows: standee `prowler_silhouette` · `prowler_window` · at `node_5b1_storm_bay_windows` |
| 6 | Handoff | Player control as Ada at `node_5b1_parlor_entry`; the HUD switches to the `1907` theme | — | — |

### C5 — Hiding the Ring & Returning to 2026 (Act III)
**Tree:** `act3_1907_oracle_ring_hide_and_exit` · **Node:** `oracle_1907_seacave_farewell_cinematic`. The era switches back to 2026 here.

| # | Kind | Spec | Sync | Audio / FX |
| :--- | :--- | :--- | :--- | :--- |
| 1 | ENGINE | `zone_5b1_1907_ocean_parlor` · `node_5b1_oracle_alcove` · `push 0.3 m` | **act3_1907_arcade_004** | propCue `prop-golden_gate_oracle_1907`: `fortune_tray_click_shut`; `sfx_safe_tumbler_click` |
| 2 | PANEL | `P11_dray_wagons_predawn`: teamsters' dray wagons on Point Lobos Avenue in predawn mist | **act3_1907_arcade_005** (first half) | Hoofbeats under the music |
| 3 | PANEL | `P12_ada_seals_copper_chest`: Ada, seen from behind by lantern light, sealing the chest in the basalt tunnel | **act3_1907_arcade_005** (second half) | — |
| 4 | PANEL | *(optional, wordless, 3 s)* `P13_cliff_house_ablaze_dawn`: Sept 7, 1907, the Cliff House burning at dawn, seen from Ocean Beach | — | Low swell, distant bell |
| 5 | ENGINE | Reverse stereoscope: color drains to a silvered plate, mask opens · `effects: theme:2026` · `zone_5a3_basalt_sea_cave` · `node_5a3_stereoscope_shelf` | **act3_1907_arcade_006** | `sfx_stereoscope_thunder_transition` (reversed), `amb_sea_cave_echoing_tide` |
| 6 | Handoff | Nancy has control at `node_5a3_stereoscope_shelf`; the HUD returns to the `2026` theme | — | — |

### C6 — The LiDAR Breakthrough (Act III)
**Tree:** `act3_wayfarer_lidar_forensics_reveal` · **Node:** `lidar_breakthrough_deduction_scene`

| # | Kind | Spec | Sync | Audio / FX |
| :--- | :--- | :--- | :--- | :--- |
| 1 | PANEL | `effects: theme:lidar_forensics` · `P14_lidar_frame_041818`: cyan point-cloud figure leaving the tradesman alley with an octagonal case, dropping a cufflink at the curb. Push toward the cufflink. *If the Puzzle 20 viewer supports a scripted replay, render frame 00:04:18 live instead* | **act3_lidar_scrub_006** | `sfx_radar_crt_ping` |
| 2 | PANEL | `P15_lidar_suv_roof_rack`: point-cloud SUV with its distinctive roof-rack silhouette; the caller badge for `cousins_friend_b` overlays the corner | **act3_lidar_scrub_007** | Phone-speaker reverb |
| 3 | ENGINE | `effects: theme:2026` · `zone_1c_guest_bedroom` · `bedroom_forensics_workbench` · `push 0.3 m`, with a slow push on Tessa's portrait card (the portrait overlay, not a standee) | **act3_lidar_scrub_008** | Sting from `music_stem_07_snooping_in_the_dark` |
| 4 | Handoff | → back to `lidar_workbench_hub` | — | — |

### C7 — The Voicemail & the Foghorn in the Breath Gap (Act IV)
**Tree:** `tree_act4_wharf_night_snoop_and_deepfake` · **Node:** `voicemail_playback_and_spectrogram`. Its `transitionToZoneId: zone_1c_guest_bedroom` is committed at node start; the visual swap happens at shot 3.

| # | Kind | Spec | Sync | Audio / FX |
| :--- | :--- | :--- | :--- | :--- |
| 1 | ENGINE | `zone_3d_chandlery_office` · `node_3d_wall_safe_closeup` · `hold` | **act4_deepfake_005** | propCue `prop-flying_cloud_painting`: `swing_open` |
| 2 | CARD | Black screen with an animated voicemail waveform. Card text: "Voicemail — 1:30 AM" | **act4_deepfake_006** | Phone-speaker reverb |
| 3 | PANEL | Fade from black · `effects: theme:lidar_forensics` · `P16_mel_spectrogram_seams`: three vertical vocoder seams above 8 kHz, highlighted | **act4_deepfake_007** | — |
| 4 | PANEL | Same panel with the noise floor boosted; a foghorn harmonic band lights up | **act4_deepfake_008** | `foghorn_gg_south_tower` (faint, low-passed) |
| 5 | ENGINE | `effects: theme:2026` · `zone_1c_guest_bedroom` · `bedroom_side_alley_window` · `drift` | **act4_deepfake_009** | — |
| 6 | Handoff | Control at `bedroom_side_alley_window` | — | — |

### C8 — The Pact on Mira's Terminal (Act IV)
**Tree:** `tree_act4_vip_pavilion_terminal_snoop` · **Node:** `deepfake_pipeline_and_pact_reveal`

| # | Kind | Spec | Sync | Audio / FX |
| :--- | :--- | :--- | :--- | :--- |
| 1 | ENGINE | `zone_6a_lagoon_pavilion` · `node_6a_vip_backstage_rack` · `push 0.3 m`. Mira is visible far away on the lagoon podium | **act4_terminal_006** | standee `suspect_palace` · `mira_podium_spotlit` · at `node_6a_keynote_podium_bridge` |
| 2 | CARD | Glitch card "SYNTHETIC RENDER TEST 04" over a black-and-cyan frame | **act4_terminal_007** | `music_stem_06_cerebral_valley_pulse` stutter |
| 3 | INSERT | `doc_2026_pythia_series_b_panic_and_tessa_emails` | **act4_terminal_008**, **act4_terminal_009** | — |
| 4 | ENGINE | `glide` → `node_6a_rotunda_colonnade_arch`, looking up at the dome | **act4_terminal_010** | — |
| 5 | Handoff | Control at `node_6a_rotunda_colonnade_arch` | — | — |

### C9 — The Sentinel Ring & the Drone Ambush (Act IV → V)
**Tree:** `tree_act4_whispering_rotunda_and_drone_escape` · **Node:** `sub_plinth_sentinel_ring_and_drone_ambush`. Its effects (`act4_completed`, `act5_started`, and the transition to `zone_3b_pier43_boardwalk`) are committed at node start; the visual swap happens at shot 7.

| # | Kind | Spec | Sync | Audio / FX |
| :--- | :--- | :--- | :--- | :--- |
| 1 | ENGINE | `zone_6b_whispering_rotunda` · `node_6b_central_urn_plinth` · `pull 0.6 m` | **act4_rotunda_005** (first half) | propCue `prop-travertine_urn_pedestal`: `slide_aside`; `sfx_exposition_chime_harmonic` |
| 2 | ENGINE | `zone_6c_sub_plinth_chamber` · `node_6c_triad_time_capsule_cradle` · `push 0.4 m` | **act4_rotunda_005** (second half), **act4_rotunda_006** | — |
| 3 | ENGINE | `node_6c_ambush_stairwell_scorch` · `cut` · `effects: strobe, shakeSmall` | **act4_rotunda_007** | `sfx_drone_strobe_ambush` |
| 4 | ENGINE | Same node · `effects: strobe`, with a hooded figure in a federal slicker seizing the ring | **act4_rotunda_008** | standee `hooded_slicker` · `slicker_snatch` · at `node_6c_triad_time_capsule_cradle` |
| 5 | PANEL | `P17_speedboat_wakes_to_alcatraz`: twin outboard wakes tearing out of the Marina into the Alcatraz fog bank, searchlight sweep | **act4_rotunda_009** | Engines roar and fade |
| 6 | CARD | "Act V — Beneath the Rock" | — (2.5 s) | `music_stem_08_citadel_rising_tide` |
| 7 | ENGINE | `zone_3b_pier43_boardwalk` · `node_3b_fog_bell_slip` · `drift`, at night | — (2 s) | `foghorn_pier43_harbor_bell`; standee `suspect_wharf` · `dante_launch_ready` |
| 8 | Handoff | Control at `node_3b_fog_bell_slip` | — | — |

### C10 — The Treasury Opens (Act V)
**Tree:** `tree_act5_citadel_vault_showdown` · **Node:** `treasury_opened_and_culprits_arrested`

| # | Kind | Spec | Sync | Audio / FX |
| :--- | :--- | :--- | :--- | :--- |
| 1 | ENGINE | `zone_7c_brick_citadel_vault` · `node_7c_columbiad_triad_door` · `hold` | **act5_citadel_010** | propCue `prop-triad_vault_door`: `bolts_retract`; propCue `prop-cistern_water`: `drain`; `sfx_triad_vault_interlock` |
| 2 | ENGINE | `glide` → `node_7c_treasury_sanctum_alcove` with warm emissive gold | **act5_citadel_011** | — |
| 3 | ENGINE | `node_7c_ladder_landing` · `cut`, with Dante arriving and ranger flashlights on the ladder | **act5_citadel_012** | standee `suspect_wharf` · `dante_soaked_grin` · at `node_7c_ladder_landing` |
| 4 | ENGINE | `node_7c_treasury_sanctum_alcove` · `pull 1.0 m`, then fade to white | **act5_citadel_013** | — |
| 5 | CARD | "The Next Morning — Alamo Square" | — (2.5 s) | `music_stem_01_fog_over_alamo` |
| 6 | Handoff | → epilogue in `zone_1a_parlor` by day from `parlor_center_rug`, facing the host at the bay window (tree `tree_act5_sunny_alamo_epilogue`) | — | — |

### C11 — Closing the Casebook (Epilogue)
**Tree:** `tree_act5_sunny_alamo_epilogue` · **Node:** `epilogue_closing_casebook_monologue`

| # | Kind | Spec | Sync | Audio / FX |
| :--- | :--- | :--- | :--- | :--- |
| 1 | ENGINE | `zone_1a_parlor` · `parlor_bay_window` · `drift`, wide view of the reunited cast and morning sun from the entry side of the room | **act5_epilogue_020** (first half) | — |
| 2 | PANEL | `P18_sf_layers_triptych`: 1854 brick, then 1907 brass clockwork, then 2026 code and fog. Slow vertical pan | **act5_epilogue_020** (second half) | — |
| 3 | PANEL | `P19_cleared_cast_morning`: Dante, Otis, Julian, and Eleanor in the sunny parlor | **act5_epilogue_021** | — |
| 4 | PANEL | `P20_lighthouse_postscript`: a forwarded postscript envelope from a Pacific-coast lighthouse keeper | **act5_epilogue_022** | — |
| 5 | CARD | "Case Closed", then "Your theory" (how the prime suspect named in the Notebook held up, `src/state/theory.ts`), then the credits roll | — | `music_stem_01_fog_over_alamo` |
| 6 | Handoff | → Title Screen (the save is marked complete) | — | — |

---

## 4. Wordless bridges (no lines)

These cover story moments that currently have no cinematic node. All are skippable, play once per save unless noted, and add **no** lines.

| ID | Trigger | Shots | Audio |
| :--- | :--- | :--- | :--- |
| **B1 Transit vignettes** | Choosing a destination on the Transit Map (`TransitMapPanel`), or walking out a street / trail exit that crosses landmarks (not rooms or doors within one landmark; not the stereoscope). The map lists every open place; one with no painted route is a Wayfarer ride, or the launch when leaving Alcatraz. First ride per mode: 4 s. After that: 1.5 s, or off in Settings | Panel per mode: `P05_cable_car_hyde_descent` (cable car), `P06_wayfarer_backseat_fog` (Wayfarer EV), `P07_coastal_trail_eucalyptus` (coastal trail), `P21_launch_into_fog` (midnight launch) | `sfx_cable_car_bell_double` (cable car), `sfx_wayfarer_ev_glide` (Wayfarer EV), `sfx_coastal_trail_footsteps` (trail), `sfx_radar_crt_ping` (launch) |
| **B2 Fort Point ambush** | Flag `trapped_in_fort_point_magazine` set (DAG `act2_fort_magazine_ambush_trap`) | ENGINE `zone_4b_powder_magazine` · `node_4b_magazine_iron_grate` · `cut`, with a hooded silhouette beyond the grate (standee `hooded_slicker` · `slicker_slam_grate`). propCue `prop-magazine_iron_grate`: `slam`, `effects: shakeSmall`. Then hold 1 s and hand off at `node_4b_copper_ordnance_bench` | `sfx_munition_grate_slam` |
| **B3 Midnight crossing** | DAG `act5_ally_with_dante_at_pier43` completes, before Puzzle 24 | PANEL `P21_launch_into_fog` (Dante at the helm, Alcatraz searchlight ahead), 3 s, then ENGINE `zone_7a_alcatraz_powerhouse` · `node_7a_radar_helm` | `foghorn_alcatraz_north` |
| **B4 Night falls / day breaks** | The alarm clock toggles `time_is_day` ↔ `time_is_night` | 1.2 s fade through a `P08_alamo_dusk_or_dawn` panel. Repeatable, skippable | — |

---

## 5. Storyboard panel list (for image generation)

**Shared art direction:**
- Painterly, cinematic, inspired by classic point-and-click adventures.
- San Francisco fog as a constant character. Warm gaslight against cool fog blue. No text baked into the image.
- **Size:** 2560×1440. Keep subjects inside the central 2560×1100 band so 2.39:1 letterbox crops are safe, and inside the central 1600 px for the mobile portrait-safe crop.
- **Faces:** match the standee and portrait designs in `public/assets/art/portraits/`. When in doubt, show characters in silhouette or from behind.
- **Output:** `public/assets/art/storyboards/<panelId>.webp`, registered in `src/art/storyboards-manifest.ts`.

| panelId | Used in | Description |
| :--- | :--- | :--- |
| P01_case_desk_riverview | C1 | A detective's case desk on a rainy evening: notebook, magnifier, a cream envelope with an Alamo Square postmark |
| P02_aerial_fog_painted_ladies | C1 | Aerial at twilight, fog rolling over the Alamo Square Painted Ladies, downtown skyline and Golden Gate silhouette beyond |
| P03_wayfarer_cresting_steiner | C1 | A white autonomous robotaxi with a spinning roof LiDAR dome cresting steep Steiner Street in mist, Victorians on both sides |
| P04_714_gate_twilight | C1 | The wrought-iron gate of a Queen Anne Victorian marked #714, police tape, gaslit porch; a robotaxi passes behind |
| P05_cable_car_hyde_descent | B1 | A Powell-Hyde cable car descending toward the bay and Alcatraz in fog, bell rope swinging |
| P06_wayfarer_backseat_fog | B1 | The view from the back seat of a robotaxi: tablet glow, fog-smeared windshield, Victorian streets |
| P07_coastal_trail_eucalyptus | B1 | A coastal trail through dripping eucalyptus toward Fort Point under the bridge |
| P08_alamo_dusk_or_dawn | B4 | The Painted Ladies at dusk (night) and at dawn (day): two variants |
| P09_diary_inside_cover_otis_note | C3 | Close-up of an inside cover of Morocco leather stamped A. VANCE; a modern pencil note in block letters |
| P10_1907_cliff_house_storm_plate | C4 | The 8-story Victorian Gingerbread Cliff House on its cliff in a thunderstorm, gaslit windows, surf below. Deliver a **monochrome** variant and a **color** variant |
| P11_dray_wagons_predawn | C5 | 1907 teamsters' dray wagons on Point Lobos Avenue in predawn mist, crated arcade cabinets |
| P12_ada_seals_copper_chest | C5 | Ada Vance, seen from behind by lantern light, sealing a copper chest in a basalt sea tunnel |
| P13_cliff_house_ablaze_dawn | C5 (optional) | The Cliff House burning at dawn, seen from Ocean Beach, Sept 7, 1907 |
| P14_lidar_frame_041818 | C6 | A neon-cyan LiDAR point-cloud street scene: a figure leaving an alley with an octagonal case, a small object dropped at the curb, fog as sparse noise |
| P15_lidar_suv_roof_rack | C6 | A point-cloud SUV with a distinctive government roof rack |
| P16_mel_spectrogram_seams | C7 | A scientific mel-spectrogram with three bright vertical seams above 8 kHz and a faint low harmonic band |
| P17_speedboat_wakes_to_alcatraz | C9 | Night, twin speedboat wakes from the Marina into a fog bank, the Alcatraz searchlight sweeping |
| P18_sf_layers_triptych | C11 | A vertical triptych: 1854 brick vault, 1907 brass clockwork, 2026 glowing code over fog |
| P19_cleared_cast_morning | C11 | The sunlit Victorian parlor with the cleared cast gathered around a restored display case |
| P20_lighthouse_postscript | C11 | A weathered envelope from a Pacific-coast lighthouse, sealing wax, fog at the window |
| P21_launch_into_fog | B1, B3 | A small harbor launch leaving Pier 43 into fog, Alcatraz searchlight ahead, a figure at the helm |

---

## 6. Character staging (standees)

**Standee rules:**
- Each standee is a camera-facing quad with alpha test and `castShadow: false`, plus a soft blob contact shadow decal.
- Height comes from a per-character config.
- **Caps:** at most **3** visible per zone on Mobile, **5** on Laptop, and **6** on Ultra. Cinematic-only standees count against the cap while they're visible.
- **Dialogue binding:** a standee carries that character's **existing** dialogue hotspot. It never creates a new one.
- **One presence rule:** `src/state/character-presence.ts` decides who is where. The standee and the face-to-face talk hotspot both read it, so a character can never be talked to while absent. A hotspot's own condition may still keep a figure on stage silent until the story is ready. The table below mirrors that file.
- **Placement authority:** the dialogue hotspot that already exists in `src/scenes/<loc>/` decides where a character can be talked to. If this table disagrees with a hotspot, Step 3.5D **reports the mismatch** in `docs/qa/` and places the standee at the existing hotspot. It never moves dialogue on its own.

**Standee art:** `public/assets/art/standees/<characterId>__<pose>.webp`, full body on a transparent background, in the same style as the portraits.

| characterId | Poses |
| :--- | :--- |
| `suspect_victorian` (Julian) | `julian_kneel_spirit_level`, `julian_workbench_standing`, `julian_cellar_dumbwaiter`, `julian_epilogue_mahogany_case` |
| `suspect_presidio` (Tessa) | `tessa_desk_reading`, `tessa_broadway_confront`, `tessa_citadel_soaked` |
| `suspect_wharf` (Dante) | `dante_coiling_rope`, `dante_launch_ready`, `dante_soaked_grin`, `dante_epilogue_sourdough` |
| `suspect_palace` (Mira) | `mira_keynote_blazer`, `mira_podium_spotlit`, `mira_locked_casemate` |
| `suspect_cable` (Otis) | `otis_grease_rag_agitated`, `otis_kiosk_gripman`, `otis_epilogue_cheerful` |
| `client` (Eleanor) | `eleanor_epilogue_sling` |
| `hooded_slicker` (cinematic-only) | `slicker_slam_grate`, `slicker_snatch` (silhouette only, no face) |
| `prowler_silhouette` (1907, optional) | `prowler_window` |

Ada is the player during 1907 and has no standee. She appears only in panels.

"Before the epilogue" means neither `solved_puzzle_13_assay_triad_vault` nor `act5_epilogue_reached`.

| Zone | Character · pose | Anchor | Visible when | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `zone_1a_parlor` | Julian · `julian_kneel_spirit_level` | `hotspot_1a_wainscot_pocket_door` (dialogue `hotspot_1a_dialogue_julian_interrogation`) | not `met_julian_croft`, not `snoop_julian_cellar_active`, before the epilogue | The opening reveal |
| `zone_1a_parlor` | Julian · `julian_workbench_standing` | `parlor_workbench_east` | `met_julian_croft` and not `snoop_julian_cellar_active`, before the epilogue | Day and night: the contractor lives in |
| `zone_1d_cellar_workshop` | Julian · `julian_cellar_dumbwaiter` | `cellar_dumbwaiter_hoist` | `snoop_julian_cellar_active` | He was lured away, so the parlor is empty |
| `zone_2a_military_archive` | Tessa · `tessa_desk_reading` | `node_2a_curator_desk_view` | `act1_started` and not `snoop_tessa_crissy_field_active` and not `act4_completed` | Absent during her snoop window |
| `zone_3b_pier43_boardwalk` | Dante · `dante_coiling_rope` | `node_3b_charter_boat_booth` | `time_is_day` and not `act5_started` | The booth is shut at night |
| `zone_3b_pier43_boardwalk` | Dante · `dante_launch_ready` | `node_3b_fog_bell_slip` | `act5_started` and not `arrived_alcatraz_midnight`, before the epilogue | The Act V alliance |
| `zone_3c_penny_arcade` | Otis · `otis_grease_rag_agitated` | `node_3c_central_promenade` | `witnessed_oracle_cloned_voice`, before the epilogue | First appears in C2 |
| `zone_3a_cable_turnaround` | Otis · `otis_kiosk_gripman` | `node_3a_gripman_kiosk` | Before the epilogue | Bell-rhythm challenge and later questions: his talk spot stays live there |
| `zone_3d_chandlery_office` | (Dante absent) | — | `snoop_dante_fog_bell_active` | He's out on the berth; the snoop window is empty by design |
| `zone_6a_lagoon_pavilion` | Mira · `mira_keynote_blazer` | `node_6a_keynote_podium_bridge` | `act4_started` and not `snoop_mira_stage_rehearsal_active` and not `act4_completed` | — |
| `zone_6a_lagoon_pavilion` | Mira · `mira_podium_spotlit` | Distant lagoon podium (`node_6a_keynote_podium_bridge`) | `snoop_mira_stage_rehearsal_active` | Visible far away from the VIP rack, which sells the snoop |
| `zone_7a_alcatraz_powerhouse` | Dante · `dante_launch_ready` | `node_7a_dock_landing` | `arrived_alcatraz_midnight` and not `case_closed_golden_gate` | — |
| `zone_7b_cellhouse_broadway` | Tessa · `tessa_broadway_confront` | `node_7b_citadel_floor_grate` | DAG `act5_broadway_confrontation_and_hatch` active and not `confronted_tessa_at_citadel` | — |
| `zone_7c_brick_citadel_vault` | Tessa · `tessa_citadel_soaked` | `node_7c_assay_balance_table` | `confronted_tessa_at_citadel` and not `case_closed_golden_gate` | — |
| `zone_7c_brick_citadel_vault` | Mira · `mira_locked_casemate` | `node_7c_casemate_arch_gallery`, behind the bars | `arrived_alcatraz_midnight` and not `rescued_mira_from_casemate` | Double-crossed by Tessa |
| `zone_1a_parlor` (epilogue) | Eleanor · `eleanor_epilogue_sling`; Julian · `julian_epilogue_mahogany_case`; Dante · `dante_epilogue_sourdough`; Otis · `otis_epilogue_cheerful` | `parlor_bay_window`, `parlor_smashed_case`, `parlor_center_rug`, `parlor_entry_foyer` | `solved_puzzle_13_assay_triad_vault` (the epilogue talk opens) | 4 standees: within Laptop and Ultra caps. On Mobile, cap at 3 by hiding Otis outside his dialogue |
| Off-site | Eleanor (Acts I–V) | — | — | Phone only, at St. Mary's |

---

## 7. Prop cues the Director needs (feeds Steps 3.5C and 3.5E)

Each of these must exist as a named, animatable group `prop-<propId>` in the listed zone. Step 3.5C's set-dressing manifest must mark all of them `required: "story"`.

| propId | Zone | Actions | Why |
| :--- | :--- | :--- | :--- |
| `chimney_breast_opened` | `zone_1a_parlor` | static (exposed brick, retrofit bracing) | The opening letter's inciting event. **The script also places the 1886 secret staircase "inside the redwood chimney breast"** (Act I passage dialogue and the 1e bark), so the hidden-passage puzzle depends on it too |
| `display_case_glass` | `zone_1a_parlor` | `glint` | Shattered glass and the empty velvet mount in C1 |
| `pocket_door` | `zone_1a_parlor` | static; `slide` (used by Puzzle 16) | Julian kneels here in C1 |
| `grandfather_clock` | `zone_1a_parlor` | `tick` (pendulum) | Atmosphere from `docs/02`; plays with the parlor ambient loop |
| `golden_gate_oracle` | `zone_3c_penny_arcade` | `head_track_player`, `eyes_glow` | C2 |
| `copper_dispatch_chest` | `zone_5a3_basalt_sea_cave` | `lid_open` | C3 |
| `brass_stereoscope` | `zone_5a3_basalt_sea_cave` | `raise_to_camera` | C4 and C5 |
| `golden_gate_oracle_1907` | `zone_5b1_1907_ocean_parlor` | `fortune_tray_click_shut` | C5 |
| `flying_cloud_painting` | `zone_3d_chandlery_office` | `swing_open` | C7 |
| `travertine_urn_pedestal` | `zone_6b_whispering_rotunda` | `slide_aside` | C9 |
| `magazine_iron_grate` | `zone_4b_powder_magazine` | `slam` | B2 |
| `triad_vault_door` | `zone_7c_brick_citadel_vault` | `bolts_retract` | C10 |
| `cistern_water` | `zone_7c_brick_citadel_vault` | `drain` (lower the water plane) | C10 |

---

## 8. Second Chance stingers (8 fail gags)

**Pattern:**
1. One `ENGINE` shot at the hazard node, with the listed FX, while the gag lines play.
2. Then hand off to the existing `SecondChanceScreen`.

**Timing and rules:**
- No letterbox; these should feel immediate.
- No more than 6 s before the Second Chance screen appears.
- Skipping goes straight to the screen.

| Tree | Zone · cameraNode | Lines | FX |
| :--- | :--- | :--- | :--- |
| `tree_act5_fail_substation_600v_arc` | `zone_3e_cable_sheave_vault` · `node_3e_600v_busbar_rack` | act5_fail_substation_001–002 | `flash` white, `sfx_electric_arc_buzz`, `shakeSmall` |
| `tree_act5_fail_powder_magazine_clatter` | `zone_4b_powder_magazine` · `node_4b_magazine_iron_grate` | act5_fail_magazine_001–002 | `sfx_munition_grate_slam`, `shakeSmall` |
| `tree_act5_fail_midnight_radar_shoal` | `zone_7a_alcatraz_powerhouse` · `node_7a_radar_helm` | act5_fail_radar_001–002 | Searchlight wash (white flash), `sfx_radar_crt_ping` |
| `tree_act5_fail_citadel_flood_trap` | `zone_7c_brick_citadel_vault` · `node_7c_assay_balance_table` | act5_fail_citadel_001–002 | propCue `prop-cistern_water`: `surge`, `sfx_gold_slug_water_plunge` |
| `tree_act5_fail_cellar_fuse_arc` | `zone_1d_cellar_workshop` · `cellar_fuse_box_wall` | act5_fail_fuse_001–002 | `sfx_glass_fuse_blow`, fade to black |
| `tree_act5_fail_sutro_seawall_surge` | `zone_5a2_sutro_baths_ruins` · `node_5a2_west_seawall_weir` | act5_fail_sluice_001 | White-water flash, `sfx_sluice_wheel_groan` |
| `tree_act5_fail_wharf_snoop_caught` | `zone_3d_chandlery_office` · `node_3d_office_threshold` | act5_fail_wharfsnoop_001–002 | standee `suspect_wharf` · `dante_coiling_rope` in the doorway |
| `tree_act5_fail_palace_drone_catch` | `zone_6a_lagoon_pavilion` · `node_6a_vip_backstage_rack` | act5_fail_drone_001–002 | `strobe`, `sfx_drone_strobe_ambush`; standee `suspect_palace` · `mira_keynote_blazer` |

---

## 9. Implementation checklist for Step 3.5D

**Data:**
- [ ] `src/contracts/cinematics.ts` encodes §1 exactly (additive export).
- [ ] `src/data/cinematics/*.json` has one file per cinematic C1–C11, B1–B4, and the 8 stingers.

**Validation** (add to `npm run verify`): every `lineId`, `docId`, `cameraNode`, `zoneId`, `audioCue`, `panelId`, and `characterId/pose` resolves. Every `syncLineIds` entry belongs to the referenced node, and each node's lines are fully covered, in order.

**Routing:** every dialogue started with source `"cinematic"` goes through the Director. Nodes of kind `monologue` / `hub` / `exchange` / `phone_call` inside the same tree hand back to the normal DialoguePanel.

**Behavior:**
- [ ] Input is locked during shots. Hold-to-skip works on all 3 inputs. Skip applies all node effects and lands at the handoff state.
- [ ] Reduce Motion mapping (§1). Subtitles are always on.
- [ ] Autosave happens after every cinematic handoff.
- [ ] Standee caps per tier, `castShadow: false`, and 1 draw call each. `npm run verify:gpu` passes.

**Asset placeholders:** if a panel or standee asset is missing, show a neutral fog-gradient placeholder with the `panelId` in dev builds only. Cinematics must never crash or block.

**Nice-to-have:** a "Scenes" tab in the Detective Notebook to replay any cinematic the player has already seen.
