# *Shadows of the Golden Gate* — Master Script Reader & Continuity Compendium

> **Canonical Stage 1C Compilation (Full-Mystery Continuity, Red-Herring Subtlety & Voice Direction Polish)** — Generated directly from verified repository sources (`config/characters.json`, `src/contracts/`, `src/data/story-dag.json`, `src/data/scripts/{act1..act5,documents,phone_hints}/`, and `src/data/audio/`). All `{{...}}` character and brand tokens are resolved in this human-facing reader via `interpolateCharacterTokens()` while preserving 100% raw token discipline across `src/data/`.

## Table of Contents
1. [Executive Summary & Production Metrics](#1-executive-summary--production-metrics)
2. [Cast of Characters, Voice Direction & Fair-Play Culprit Continuity](#2-cast-of-characters-voice-direction--fair-play-culprit-continuity)
3. [Act I — Fog Over Alamo Square (2026)](#3-act-i--fog-over-alamo-square-2026)
4. [Act II — Ghosts on the Line (Wharf, Cable Car Barn & Fort Point)](#4-act-ii--ghosts-on-the-line-wharf-cable-car-barn--fort-point)
5. [Act III — The Night the Cliff Burned (Lands End, Sept 6, 1907 Throwback & 905nm LiDAR)](#5-act-iii--the-night-the-cliff-burned-lands-end-sept-6-1907-throwback--905nm-lidar)
6. [Act IV — Whispers Under the Rotunda (Night Forensics & Palace of Fine Arts)](#6-act-iv--whispers-under-the-rotunda-night-forensics--palace-of-fine-arts)
7. [Act V — The Citadel Beneath the Rock (Alcatraz Climax & Alamo Square Epilogue)](#7-act-v--the-citadel-beneath-the-rock-alcatraz-climax--alamo-square-epilogue)
8. [Complete In-World Lore Document Compendium (1854 / 1864 / 1907 / 2026)](#8-complete-in-world-lore-document-compendium-1854--1864--1907--2026)
9. [Progressive Phone Lifelines (Amateur 3-Tier Hints vs. Master Sleuth Lore)](#9-progressive-phone-lifelines-amateur-3-tier-hints-vs-master-sleuth-lore)
10. [Classic HeR Interactive "Second-Chance" Fail Gag Reel](#10-classic-her-interactive-second-chance-fail-gag-reel)
11. [San Francisco 29-Zone Soundscape, Foghorn Acoustics & Google AI TTS Summary](#11-san-francisco-29-zone-soundscape-foghorn-acoustics--google-ai-tts-summary)

---
## 1. Executive Summary & Production Metrics

| Deliverable / Metric | Verified Count / Status | Canonical Source |
| :--- | :--- | :--- |
| **Interactive `DialogueTree`s (Total)** | **70** (44 story + 8 Second-Chance + 18 phone) | `src/data/scripts/{act1..act5,phone_hints}/` |
| **Dialogue Nodes & Player Choices** | **372** nodes / **516** choices (73 clue-gated, 211 flag-gated) | `validateDialogueTreeAgainstConfig()` |
| **Environmental `INSPECTION_BARKS`** | **152** barks across Acts I–V (2026 + Sept 6, 1907) | `src/data/scripts/act{1..5}/` |
| **Readable `IN_WORLD_DOCUMENTS`** | **31** historical & modern lore documents | `src/data/scripts/documents/` |
| **Globally Unique `SpokenLine`s** | **1071** unique `lineId`s (187,343 interpolated chars; 0 raw Markdown tokens) | 100% `SpokenLineSchema` + acted `voiceMeta` |
| **Estimated 48 kHz Mono `.opus` Voice Bundle** | **34,573.1 KB (33.76 MB)** (0 live TTS calls; `--dry-run` Spend = **`$0.00`**) | `scripts/generate-voices.ts --dry-run` |
| **Clue & Lifeline Hint Coverage** | **32/32 clues unlocked** across scripts & docs; **24/24 puzzles** covered by 3-tier Amateur hints (41 T1 / 40 T2 / 40 T3) | `src/data/scripts/{act1..act5,documents,phone_hints}/` |
| **Canonical Zones & Acoustic Profiles** | **29 zones** (incl. 7 hidden passageways) — 100% soundscape & GPU-budget covered | `src/data/audio/zone-soundscape-manifest.json` |
| **Story DAG & No-Softlock Guarantee** | **61 nodes / 117 causal edges / 24 puzzles / 32 clues / 35 items / 84 flags** | `npm run verify:story` (Amateur & Master PASS) |
| **Character & Brand Token Discipline** | **58 token paths / 0 hardcoded names** across all `src/data/` lines, filenames & `stylePrompt`s | `validateTokenizedText()` == 0 issues |

---
## 2. Cast of Characters, Voice Direction & Fair-Play Culprit Continuity

### 2.1 Voice Cast & Google AI TTS Preset Distribution

| Speaker ID | Character / Persona | Google Voice Preset | Spoken Lines | Interpolated Chars |
| :--- | :--- | :--- | ---: | ---: |
| `sleuth` | Nancy Drew (2026 Sleuth) | `nancy_sleuth_confident_alto` | 606 | 87,929 |
| `sleuth_1907` | Ada Vance (1907 Sleuth) | `ada_1907_victorian_mezzo` | 54 | 8,746 |
| `dad` | Carson Drew (Dad) | `carson_dad_warm_baritone` | 26 | 6,103 |
| `partner` | Nate Nickels | `nate_partner_easygoing_tenor` | 43 | 9,239 |
| `cousins_friend_a` | Bea Marlowe | `bea_friend_bright_soprano` | 41 | 8,351 |
| `cousins_friend_b` | Frankie Fayne | `frankie_friend_crisp_contralto` | 96 | 21,205 |
| `brother_a` | Grant Harper | `grant_brother_earnest_tenor` | 14 | 2,941 |
| `brother_b` | Leo Harper | `leo_brother_wry_baritone` | 12 | 2,483 |
| `client` | Prof. Eleanor Hawthorne | `eleanor_client_patrician_alto` | 28 | 5,692 |
| `suspect_victorian` | Julian Croft | `julian_baritone_theatrical` | 22 | 5,935 |
| `suspect_presidio` | Dr. Tessa Sterling | `tessa_curator_clipped_mezzo` | 36 | 8,587 |
| `suspect_wharf` | Dante Castellano | `dante_wharf_husky_baritone` | 30 | 6,751 |
| `suspect_palace` | Mira Bellamy | `mira_founder_polished_alto` | 22 | 4,560 |
| `suspect_cable` | Otis 'Grip' Kowalski | `otis_gripman_gravelly_bass` | 33 | 7,809 |
| `automaton_oracle` | The Golden Gate Oracle (1907 Automaton) | `oracle_automaton_cloned_eleanor` | 8 | 1,012 |
| `narrator` | *(Archival Narrator)* | `narrator_archival_neutral` | 0 | 0 |

### 2.2 Two-Layer Culprit Twist & Red Herring Continuity (Stage 1C Verified)

- **Layer 1 Historical & Physical Mastermind — Dr. Tessa Sterling (`suspect_presidio`):** Facing an imminent federal Inspector General audit over a **`$412,800` Presidio coastal-preservation endowment shortfall** (`clue_presidio_bunker_embezzlement_audit`, `doc_2026_presidio_ig_embezzlement_audit`), Tessa slipped through Hawthorne House's unhooked cellar door at **00:04:18 AM** driving Presidio Motor Pool SUV **`#PRES-04`**, tripped the 110V fuses, stole Colonel Silas Hawthorne's **1864 brass Columbiad quadrant sight** (`clue_smashed_case_plaque`), planted a North Beach pawned **1998 Castellano twin-trident cufflink** to frame Dante Castellano (`clue_lidar_planted_cufflink_proof`), wedged the exterior wrought-iron drop-bar to trap Nancy Drew inside Fort Point's damp brick powder magazine, and ultimately double-crossed her tech accomplice inside **Alcatraz Cellhouse Broadway (Cell 14-D)** to claim the uncirculated **1854 San Francisco Assay Office octagonal $50 gold slugs** beneath the 1859 Civil War Citadel.
- **Layer 2 High-Tech Co-Conspirator — Mira Bellamy (`suspect_palace`, Founder & CEO of Pythia AI):** Desperate to survive a Sand Hill benchmark audit ahead of her **`$60M Series B`** close at the Palace of Fine Arts night keynote (`clue_pythia_tessa_conspiracy_emails`), Mira supplied the electronic haunting infrastructure in exchange for untraceable 1854 bullion collateral: retrofitting Edge-AI module **`#PY-EDGE-09`** and Prof. Eleanor Hawthorne's zero-shot Clause 4B voice clone into the 1907 *Golden Gate Oracle*, clamping a clandestine 915 MHz LoRa telemetry tap onto the 600V DC cable car traction vault, spoofing 42-knot VHF AIS marine tracks across the bay to frame Dante Castellano's launch, and generating the **01:30 AM deepfake harbor-dispatch voicemail**—fatally betrayed by `8.4 kHz` vocoder seams plus the **`58.27 Hz` (`Bb1`)** Golden Gate South Tower foghorn harmonic and Presidio eucalyptus wind bleeding through Tessa's open Battery Overlook recording (`clue_spectrogram_presidio_foghorn_signature`).
- **Exonerated Red Herrings (Every Motive & Timestamp Reconciled Across Acts I–V):**
  1. **Julian Croft (`suspect_victorian`):** Hounded by **`$84,000`** in Napa seismic-retrofit litigation arrears (`clue_julian_salvage_pawn_receipt`), Julian Croft unclipped the cellar tradesman magnetic reed at **9:30 PM** to haul three bundles of original 1886 heart-redwood crown molding to North Beach Architectural Salvage (Ticket **`#NB-4510`**, stamped **21:45**). He unwittingly left the alley entry vulnerable for Tessa two and a half hours later, but had zero involvement in the midnight theft.
  2. **Dante Castellano (`suspect_wharf`):** Argued on Eleanor's porch Tuesday trying to find Gold Rush tidal-slip surveys to rescue Pier 43 from drydock debt and pay his younger sister **Rosa's UCSF medical-school tuition**. Wayfarer Autonomous's subpoenaed **`905 nm` LiDAR** packet (`00:04:18 AM`) and Marina SDR AIS logs prove his **32-foot diesel harbor launch *M/V Rosa del Mar*** (max hull speed `14.5 knots`) never left Pier 43; cleared in Act IV, Dante pilots Nancy through pea-soup bay fog to Alcatraz in Act V.
  3. **Otis 'Grip' Kowalski (`suspect_cable`):** Fiercely guarded the underground 600V cable car sheave vault and the 1907 *Golden Gate Oracle* to honor a three-generation promise made by his grandmother **Magda Kowalski**—who served as Ada Vance's 1907 Cliff House electrical apprentice when **Captain Forsyth** of the Revenue Cutter *Bear* signaled the cam ratios before the Sept 7, 1907 fire.

### 2.3 Unified Character Voice Direction Matrix (Stage 1C Polish)

| Persona | Canonical Cadence & Linguistic Signature | TTS Acting Direction (`stylePrompt`, Pauses & Reverb Discipline) |
| :--- | :--- | :--- |
| **Nancy Drew** (`sleuth`) | Observant, dryly witty, unfailingly polite until catching a suspect in a provable contradiction; signature *"It's locked."* cadence on sealed doors and mechanisms. | Crisp breath pauses before physical-evidence reveals; rate shifts from `0.97x` investigative hush in hidden passages to `1.03x` steel-edged prosecutorial clarity during confrontations; zone-matched SF acoustic reverb across all outgoing 2026 phone lines. |
| **Julian Croft** (`suspect_victorian`) | Theatrical Victorian millwork snob scandalized by "Cerebral Valley" tech founders gutting 1880s Painted Ladies for espresso robots and RGB strips; hyper-defensive about pre-1906 knob-and-tube cellar wiring. | Resonant baritone with dramatic intakes of breath, outraged emphasis on architectural sacrilege (`1.06x`), collapsing into hushed, contrite rapid-fire confession (`0.96x`) when confronted with Ticket `#NB-4510`. |
| **Dr. Tessa Sterling** (`suspect_presidio`) | Crisp, patrician federal historian whose velvet academic composure masks rising panic over a `$412,800` Inspector General audit; treats private partners as disposable tools once a lock is calibrated. | Clipped mezzo-soprano at `0.98x–1.05x` in `presidio_archive_hall`, betrayed by half-beat micro-hesitations around wedged drop-bars and curatorial rack key tags, escalating to cold aristocratic triumph in `alcatraz_steel_cellhouse` and cornered fury in `citadel_flooded_masonry`. |
| **Dante Castellano** (`suspect_wharf`) | Sardonic Fisherman's Wharf charm, street-smart dockside cadence, prickly pride over the Castellano name, and fiercely genuine warmth whenever his sister Rosa's UCSF medical tuition comes up. | Husky dockside baritone over `wharf_pier_boardwalk` and `coastal_open_air_fog`; wry half-laughs at tourist clichés, dropping pitch (`-0.3st`) with quiet sincerity when discussing *M/V Rosa del Mar* and Rosa's future. |
| **Mira Bellamy** (`suspect_palace`) | Effortless "Cerebral Valley" founder fluency (*"ground-truth heritage models"*, *"multimodal provenance"*, ceremonial-grade Uji matcha) papering over `$60M Series B` benchmark desperation. | Glossy keynote alto (`1.03x`) with practiced founder pauses, fracturing into breathless, claustrophobic urgency (`1.07x–1.09x`) once locked behind Alcatraz Broadway steel in Cell 14-D. |
| **Otis 'Grip' Kowalski** (`suspect_cable`) | Salty third-generation SF gripman furious about "soulless lidar toasters" (robotaxis) and microchips soldered inside Grandma Magda's 1907 brass *Oracle*. | Gravelly chest-voice bass (`0.94x–0.98x`), percussive consonants over spinning haulage sheaves, softening into gruff reverence when honoring Ada Vance and Grandma Magda. |
| **Ada Vance** (`sleuth_1907`) | Poised, urgent 1907 electrical pioneer racing midnight thunder, a failing Edison bipolar bus, and the Barbary Ring hours before the Sept 7, 1907 Cliff House fire. | Period-authentic turn-of-the-century mezzo (`0.98x–1.05x`), breathless determination against `cliff_house_1907_parlor` storm acoustics and roaring `basalt_sea_cave_surf`. |

### 2.4 Dr. Tessa Sterling's Three Fair-Play Verbal Slips (Acts I–III)

Veteran mystery players receive **three subtle, fair-play verbal tells spoken directly by Dr. Tessa Sterling across Acts I, II, and III** that foreshadow her Act V Alcatraz Cellhouse Broadway double-cross without prematurely revealing the 1859 Citadel vault or her cellblock trap:

1. **Act I Slip — Outside Contractors & Sole Custody Behind an Iron Door** (`act1_presidio_tessa_interrogation` -> `tessa_defends_pythia_partnership`, line `act1_tessa_023`, spoken by `suspect_presidio`):  
   When pressed about the Pythia AI scanning contract, Tessa maintains her academic composure yet unconsciously describes Silicon Valley vendors with the exact lock-and-door betrayal she plans for Mira Bellamy:  
   > *"Soot-blackened 1907 Sutro estate electrical receipts—mostly illegible until Pythia AI's optical pass finished yesterday afternoon. Silicon Valley founders mistake a scanning contract for co-ownership, Nancy—whereas federal preservation works like an 1860s coastal magazine: outside contractors calibrate the lock, and then the iron door closes behind sole government custody."*  
   **Why it plays fair:** In Act I it sounds like stiff bureaucratic rank-pulling over coastal fortifications without naming an island or contradicting her denial of the Triad; in hindsight it outlines her exact plan to let Mira calibrate the lock and shut an iron door behind sole custody.
2. **Act II Slip — Unprompted Knowledge of the Wedged Fort Point Drop-Bar** (`act2_presidio_tessa_fort_point_followup` -> `tessa_magazine_deflection`, line `act2_tessa_007`, spoken by `suspect_presidio`):  
   Nancy reports only that someone *"locked me inside the powder magazine"* (`act2_tessa_002`)—never mentioning *how* the exterior door was barred—yet Tessa immediately blurts out the exact outer mechanism before catching herself mid-sentence:  
   > *"Wedged the outer wrought-iron drop-bar? Don't be melodramatic, Nancy—I mean, those 1861 munition hinges sag three-eighths of an inch whenever sea gusts funnel down the courtyard. One heavy draft slams the grate and drops the exterior bar by gravity."*  
   **Why it plays fair:** Because Tessa curates coastal fortifications, casual players chalk up *"wrought-iron drop-bar"* to architectural expertise, while sharp-eyed sleuths catch her first-hand guilty slip (*"—I mean,"*) before Act IV's Fort Point electronic gate log confirms her badge override.
3. **Act III Slip — Live Speakerphone Curatorial Rack-Tag Slip** (`act3_lands_end_terrace_discovery` -> `terrace_arrival_intro`, line `act3_terrace_002`, live incoming call answered at Lands End):  
   Calling Nancy live as her phone regains coastal signal at Lands End to revoke her Fort Point pass, Tessa excuses herself from the archive tonight while accidentally reading off the brass tag of the key she is signing out for Alcatraz:  
   > *"Nancy, glad I caught you on the line. Rangers noted fresh copper-wire marks on Fort Point's Tier II grate, so your temporary casemate pass is revoked effective immediately—and don't bother stopping by the archive tonight; I'm catching the park service evening launch to Alcatraz with the manual 1934 cell-detention key... sorry, reading the wrong brass tag off the curatorial rack—the hygrometer logger kit for our dampness audit. Stay off closed coastal masonry."*  
   **Why it plays fair:** During early Act III, a National Park Service curator taking an evening boat to Alcatraz for a dampness audit and misreading a neighboring brass rack tag sounds like routine museum clutter—and Nancy never over-explains it—yet it places on the fair-play record the exact manual 1934 cell-detention key Tessa uses to lock Mira inside Cell 14-D on Cellhouse Broadway in Act V.

---
## 3. Act I — Fog Over Alamo Square (2026)

Nancy Drew arrives at #714 Hawthorne House on Alamo Square after Prof. Eleanor Hawthorne's urgent courier letter, inspects the shattered 1864 Columbiad quadrant display case and planted twin-trident cufflink, restores the pre-1906 110V knob-and-tube fuse box, balances the `12 + 5 + 2 = 19 lb` (`55 lb` total) wainscot dumbwaiter passage, confronts Julian Croft over his `$84,000` Napa debt and `21:45` North Beach molding salvage receipt (`#NB-4510`), and travels to the Presidio Military Archive where Dr. Tessa Sterling tests her on the 1864 Point Lobos Wig-Wag cipher while planting her first fair-play verbal slip.

### Act 1 Dialogue Tree & DAG Continuity Index

| Tree ID | Era | Zone | Primary Speaker | Nodes / Lines | Clue Gates | Unlocks Clues / Flags / Puzzles |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- |
| `act1_opening_case_desk_and_arrival` | `2026` | `zone_1a_parlor` | Nancy Drew (2026 Sleuth) | 4 / 9 | — | Clue:`clue_eleanor_flight_letter` |
| `act1_parlor_smashed_case_deduction` | `2026` | `zone_1a_parlor` | Nancy Drew (2026 Sleuth) | 3 / 5 | — | Clue:`clue_smashed_case_plaque`, Clue:`clue_trident_cufflink_crest`, Item:`item_silver_trident_cufflink`, Flag:`found_trident_cufflink` |
| `act1_julian_parlor_interrogation` | `2026` | `zone_1a_parlor` | Julian Croft | 13 / 37 | `clue_trident_cufflink_crest`, `clue_hawthorne_family_portraits`, `clue_julian_salvage_pawn_receipt` | Flag:`met_julian_croft`, Flag:`confronted_julian_cufflink`, Flag:`cellar_access_granted_by_julian`, Flag:`confronted_julian_salvage_debt`, Puzzle:`puzzle_15_stained_glass_transom` |
| `act1_parlor_wainscot_passage_unlock` | `2026` | `zone_1a_parlor` | Nancy Drew (2026 Sleuth) | 1 / 3 | `clue_hawthorne_family_portraits` | Puzzle:`puzzle_16_gas_sconce_dumbwaiter_passage`, Flag:`passage_1e_victorian_staircase_open` |
| `act1_turret_library_investigation` | `2026` | `zone_1b_turret_library` | Nancy Drew (2026 Sleuth) | 4 / 9 | — | Clue:`clue_hawthorne_family_portraits`, Clue:`clue_wayfarer_steiner_sighting`, Item:`item_infrared_prism_mirror` |
| `act1_guest_bedroom_basecamp` | `2026` | `zone_1c_guest_bedroom` | Nancy Drew (2026 Sleuth) | 4 / 7 | — | Flag:`unlocked_alarm_clock_day_night` |
| `act1_cellar_workshop_investigation` | `2026` | `zone_1d_cellar_workshop` | Nancy Drew (2026 Sleuth) | 2 / 7 | `clue_knob_and_tube_wattage_tags`, `clue_hawthorne_family_portraits` | Puzzle:`puzzle_15_stained_glass_transom`, Clue:`clue_knob_and_tube_wattage_tags`, Item:`item_glass_fuses_set`, Item:`item_iron_sash_weights`, Flag:`stuck_on_victorian_fuse_box`, Puzzle:`puzzle_01_victorian_fuse_box`, +1 more |
| `act1_hidden_staircase_snoop_sequence` | `2026` | `zone_1e_hidden_staircase` | Nancy Drew (2026 Sleuth) | 4 / 9 | — | Flag:`snoop_julian_cellar_active`, Clue:`clue_julian_salvage_pawn_receipt`, Clue:`clue_pythia_ai_archive_contract`, Clue:`clue_1864_ordnance_map_fragment`, Item:`item_sf_clipper_transit_pass`, Item:`item_ordnance_map_half_a`, +2 more |
| `act1_presidio_tessa_interrogation` | `2026` | `zone_2a_military_archive` | Dr. Tessa Sterling | 11 / 31 | `clue_smashed_case_plaque`, `clue_pythia_ai_archive_contract`, `clue_1864_ordnance_map_fragment`, `clue_trident_cufflink_crest`, `clue_lidar_planted_cufflink_proof` | Flag:`met_tessa_sterling`, Item:`item_wigwag_cipher_disc`, Puzzle:`puzzle_07_presidio_wigwag_cipher`, Clue:`clue_wigwag_codeword_bastion`, Clue:`clue_scorched_1907_archive_scans`, Item:`item_fort_point_ordnance_pass`, +2 more |
| `act1_presidio_battery_and_bunker_survey` | `2026` | `zone_2b_battery_overlook` | Nancy Drew (2026 Sleuth) | 3 / 5 | `clue_wigwag_codeword_bastion` | Clue:`clue_battery_azimuth_plaque`, Item:`item_helmholtz_resonator_gauge` |
| `act1_presidio_battery_map_rack` | `2026` | `zone_2b_battery_overlook` | Nancy Drew (2026 Sleuth) | 1 / 2 | — | — |

### Act 1 Key Scene Annotated Transcripts

#### Scene Transcript: `act1_opening_case_desk_and_arrival`
- **Zone:** `zone_1a_parlor` (Hawthorne House — Eastlake Parlor & Entry Hall) | **Era:** `2026` | **Primary Speaker:** Nancy Drew (2026 Sleuth) | **Entry Node:** `opening_case_desk_letter`

##### Node `opening_case_desk_letter` (*cinematic*) — [SFX: `music_stem_01_fog_over_alamo`]
- **Nancy Drew (2026 Sleuth)** (`act1_opening_001`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.97x | pitch=-0.2st | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_notebook_pencil_jot` | style: "Close-mic detective case-desk voiceover, dryly observant noir warmth, natural beat before 'right until courier express'"]*  
  "Case File Zero-One: San Francisco. Forty-eight hours ago, my desk back in Riverview was quiet... right until courier express dropped heavy cream stationery stamped from Alamo Square."
- **Prof. Eleanor Hawthorne** (`act1_opening_002`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`urgent` | rate=0.94x | reverb=`victorian_wood_parlor` | style: "Cultured Bay Area historian reading an urgent handwritten letter, dignified composure with a faint tremor on 'thank goodness you came'"]*  
  "Dear Nancy, if you are reading this on the flight west—thank goodness you came. For forty years I believed my great-grandfather Colonel Silas Hawthorne's Triad of the Gate was nothing more than parlor folklore... until seismic retrofitting opened our chimney wall last Tuesday."
- **Prof. Eleanor Hawthorne** (`act1_opening_003`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`eerie` | rate=0.93x | pitch=-0.3st | reverb=`victorian_wood_parlor` | sfxAfter=`foghorn_gg_south_tower` | style: "Hushed, cautionary closing cadence, deliberate pause after 'House', trailing into distant bay wind"]*  
  "Someone else already knows what Silas sealed beneath the bay in 1864. Keep your wits about you at #714 Hawthorne House... San Francisco's fog hides a great deal more than the Golden Gate."
- *-> Auto-advances to `opening_alamo_twilight_arrival`*

##### Node `opening_alamo_twilight_arrival` (*cinematic*) — [Unlocks Clue: `clue_eleanor_flight_letter`]
- **Nancy Drew (2026 Sleuth)** (`act1_opening_004`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`coastal_open_air_fog` | style: "Steady, observant sleuth narration over rolling San Francisco fog, grounded urgency"]*  
  "By the time my ride crested Steiner Street in the twilight mist, Prof. Eleanor Hawthorne wasn't here to meet me. At midnight, somebody killed the house electricity, smashed a Civil War heirloom case, and sent Eleanor to St. Mary's Hospital with a sprained wrist after she chased them down the back landing."
- **Nancy Drew (2026 Sleuth)** (`act1_opening_005`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`coastal_open_air_fog` | sfxAfter=`sfx_cable_car_bell_single` | style: "Wry, appreciative observation of Victorian architecture meeting modern Silicon Valley tech"]*  
  "Even out on the curb, San Francisco feels caught between two centuries—gaslit 1886 Queen Anne Painted Ladies on one side, and a silent white Wayfarer Autonomous cruiser gliding through the fog with its roof LiDAR spinning on the other."
- *-> Auto-advances to `opening_parlor_threshold_assessment`*

##### Node `opening_parlor_threshold_assessment` (*monologue*) — [SFX: `amb_victorian_parlor_clock_rain`]
- **Nancy Drew (2026 Sleuth)** (`act1_opening_006`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_floorboard_creak_02` | style: "Low, focused indoor tone stepping onto creaking Victorian parquet, ready to investigate"]*  
  "Inside #714 Hawthorne House. Old-growth redwood wainscoting, cold brass gasoliers, and beveled glass glittering all over the Eastlake parlor rug. Let's see where this trail starts."
- **Player Choices:**
  - `focus_smashed_case`: **"Start with the shattered Civil War display case before anyone sweeps up the glass."** -> `opening_parlor_ready_exit` [SFX: `sfx_notebook_pencil_jot`]
    - **Nancy Drew (2026 Sleuth)** (`act1_opening_007`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.03x | reverb=`victorian_wood_parlor` | style: "Crisp, methodical detective self-direction"]*  
      "First rule of a fresh break-in: read the glass and the latch before someone tidies up the evidence."
  - `focus_contractor_and_layout`: **"Check who else is working inside the parlor and map the exits to the alley."** -> `opening_parlor_ready_exit`
    - **Nancy Drew (2026 Sleuth)** (`act1_opening_008`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Alert, quietly sizing up the room's sole occupant"]*  
      "Someone's already kneeling by that pocket door with a brass spirit level—must be Eleanor's live-in restoration contractor."

##### Node `opening_parlor_ready_exit` (*monologue*)
- **Nancy Drew (2026 Sleuth)** (`act1_opening_009`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Warm, resolute closing thought, slight breath beat before crisp 'Time to go to work'"]*  
  "My luggage is upstairs in the guest bedroom whenever I'm ready to unpack my trunk and check in with Prof. Eleanor Hawthorne at the hospital. Time to go to work."
- *-> [Scene Complete]*

#### Scene Transcript: `act1_julian_parlor_interrogation`
- **Zone:** `zone_1a_parlor` (Hawthorne House — Eastlake Parlor & Entry Hall) | **Era:** `2026` | **Primary Speaker:** Julian Croft | **Entry Node:** `julian_parlor_greeting`

##### Node `julian_parlor_greeting` (*hub*)
- **Julian Croft** (`act1_julian_001`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`flustered` | rate=1.04x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_floorboard_creak_02` | style: "Flustered, protective architectural snob, brisk pace, slight theatrical pause after 'Whoa'"]*  
  "Whoa—careful where you step! That's 1886 heart-pine parquet, not a bowling alley, and half the threshold brads are still unseated. You must be Prof. Eleanor Hawthorne's—'research assistant'?"
- **Player Choices:**
  - `intro_polite_sleuth`: **"I'm Nancy Drew. Eleanor asked me to look into last night's break-in."** -> `julian_intro_hush_permit` [Unless Flags: `met_julian_croft` | Sets Flag: `met_julian_croft`]
    - **Nancy Drew (2026 Sleuth)** (`act1_julian_002`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1x | reverb=`victorian_wood_parlor` | style: "Warm, poised introduction with quiet authority"]*  
      "I'm Nancy Drew. Eleanor asked me to look into last night's break-in while she recovers at St. Mary's."
  - `intro_direct_theft`: **"Actually, I'm investigating what was stolen from that display case."** -> `julian_intro_twelve_hours_late` [Unless Flags: `met_julian_croft` | Sets Flag: `met_julian_croft`]
    - **Nancy Drew (2026 Sleuth)** (`act1_julian_003`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Crisp, direct detective cadence testing his reaction"]*  
      "Actually, I'm investigating what was pried out of that Civil War display case—and how the thief bypassed the alarm."
  - `resume_questions_julian`: **"I have a few more questions about Hawthorne House, Julian."** -> `julian_main_hub` [Requires Flags: `met_julian_croft`]
    - **Nancy Drew (2026 Sleuth)** (`act1_julian_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Conversational yet probing follow-up tone"]*  
      "Got a second, Julian? A few details in the house still don't add up."
  - `greeting_sign_off`: **"I'll watch the floorboards and let you get back to your spirit level."** -> *[End Scene]*

##### Node `julian_intro_hush_permit` (*exchange*)
- **Julian Croft** (`act1_julian_005`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`defensive` | rate=1.05x | reverb=`victorian_wood_parlor` | style: "Hushed, exasperated whisper building into fussy craftsman indignation"]*  
  "Keep your voice down! If the Alamo Square preservation board hears the word 'break-in,' they'll freeze my seismic permit until next decade. I'm Julian Croft, lead restoration contractor—and the police already dusted everything, tracked wet fog grit across my freshly oiled dado rail, and left."
- *-> Auto-advances to `julian_main_hub`*

##### Node `julian_intro_twelve_hours_late` (*exchange*)
- **Julian Croft** (`act1_julian_006`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`suspicious` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Dry, dramatic appraisal, grudgingly impressed by the burglar's surgical target selection"]*  
  "Then you're twelve hours late. I'm Julian Croft, resident preservationist here at #714 Hawthorne House. Whoever smashed that shadowbox knew the exact brass mortise latch to pry—and didn't lay a finger on a single museum-grade Tiffany sconce on the wall."
- *-> Auto-advances to `julian_main_hub`*

##### Node `julian_main_hub` (*hub*)
- **Julian Croft** (`act1_julian_007`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`neutral` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Impatient craftsman adjusting brass calipers, brisk baritone"]*  
  "Make it quick, Nancy. Humidity off the Golden Gate swells redwood pocket doors by a sixteenth of an inch every afternoon."
- **Player Choices:**
  - `ask_midnight_timeline`: **"Walk me through everything that happened here last night."** -> `julian_blackout_account`
    - **Nancy Drew (2026 Sleuth)** (`act1_julian_008`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`victorian_wood_parlor` | style: "Steady, attentive interrogation cadence"]*  
      "Walk me through last night from the moment you locked up."
  - `ask_steiner_street_sightings`: **"Did you notice any unfamiliar cars or people lingering around Alamo Square?"** -> `julian_alamo_tech_rant`
    - **Nancy Drew (2026 Sleuth)** (`act1_julian_009`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Inquisitive, canvassing neighborhood details"]*  
      "Did you spot anyone casing the block yesterday—or any cars idling outside when the lights went out?"
  - `confront_trident_cufflink`: **"Did Eleanor have any visitors wearing silver twin-trident cufflinks?"** -> `julian_cufflink_identification` [Clue Gate: `clue_trident_cufflink_crest` | Requires Items: `item_silver_trident_cufflink` | Requires Flags: `found_trident_cufflink` | Sets Flag: `confronted_julian_cufflink` | SFX: `sfx_notebook_pencil_jot`]
    - **Nancy Drew (2026 Sleuth)** (`act1_julian_010`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=0.98x | reverb=`victorian_wood_parlor` | style: "Measured reveal of physical evidence, watching his eyes closely"]*  
      "Did Eleanor have any visitors wearing silver sea-serpent—or twin-trident—cufflinks? I found this wedged beside the shattered glass."
  - `bargain_cellar_access`: **"Mind if I inspect the cellar electrical panel myself?"** -> `julian_cellar_bargain` [Time: `day` | Requires Flags: `confronted_julian_cufflink` | Unless Flags: `cellar_access_granted_by_julian` | Sets Flag: `cellar_access_granted_by_julian`]
    - **Nancy Drew (2026 Sleuth)** (`act1_julian_011`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Casual, helpful request masking detective persistence"]*  
      "Mind if I head down and inspect the cellar fuse panel myself?"
  - `report_stained_glass_done`: **"Your 1886 stained-glass fanlight is assembled and leaded on the cellar bench."** -> `julian_stained_glass_praise` [Requires Flags: `solved_puzzle_15_stained_glass` | Unless Flags: `solved_puzzle_01_fuse_box`]
    - **Nancy Drew (2026 Sleuth)** (`act1_julian_012`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Lightly amused pride after finishing a tricky restoration chore"]*  
      "Your stained-glass fanlight is pieced together on the cellar light table—not a single ruby, amber, or emerald border clashing."
  - `ask_portraits_and_dumbwaiter`: **"Why do the 1886 turret portraits show these parlor gasolier valves turned to specific angles?"** -> `julian_wainscot_evasion` [Clue Gate: `clue_hawthorne_family_portraits` | Unless Flags: `passage_1e_victorian_staircase_open`]
    - **Nancy Drew (2026 Sleuth)** (`act1_julian_013`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=0.99x | reverb=`victorian_wood_parlor` | style: "Observant, testing whether the contractor knows about the hidden stair"]*  
      "I noticed the three 1886 Hawthorne portraits upstairs all paint the parlor gasolier keys at deliberate angles—and there's a cold draft coming right through this wainscoting."
  - `confront_salvage_receipts`: **"We need to talk about your Napa debt notices and those North Beach salvage receipts, Julian."** -> `julian_salvage_confession_part1` [Clue Gate: `clue_julian_salvage_pawn_receipt` | Requires Flags: `snooped_julian_blueprint_closet` | Unless Flags: `confronted_julian_salvage_debt` | Sets Flag: `confronted_julian_salvage_debt` | SFX: `sfx_notebook_pencil_jot`]
    - **Nancy Drew (2026 Sleuth)** (`act1_julian_014`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.98x | reverb=`victorian_wood_parlor` | style: "Firm, unmistakable detective confrontation backed by hard documentary proof"]*  
      "We need to talk about the Napa lawsuit arrears in your blueprint closet, Julian—and why North Beach Architectural Salvage paid you cash for 1886 redwood moldings on the exact night Eleanor's cellar sensor was unhooked."
  - `ask_presidio_curator_lead`: **"Tell me again about Dr. Tessa Sterling's visit with the Pythia AI engineer."** -> `julian_presidio_lead_details` [Requires Flags: `confronted_julian_salvage_debt`]
    - **Nancy Drew (2026 Sleuth)** (`act1_julian_015`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`victorian_wood_parlor` | style: "Focused follow-up pinning down the next lead"]*  
      "Tell me everything you remember about Dr. Tessa Sterling visiting the parlor with Pythia AI."
  - `hub_polite_sign_off`: **"I'll let you get back to your woodwork, Julian."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act1_julian_016`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Polite, brisk detective sign-off"]*  
      "I'll let you get back to your woodwork, Julian."

##### Node `julian_blackout_account` (*exchange*)
- **Julian Croft** (`act1_julian_017`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`neutral` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Over-rehearsed alibi with fussy millwork pride on 'hand-burnishing', slight defensive rush toward the end"]*  
  "I bolted the front vestibule at ten sharp, retreated to my drafting table in the carriage annex, and put noise-canceling headphones on while hand-burnishing copper transom cames. Right around midnight, every circuit in the main house blinked dead. Next thing I heard was Eleanor calling from the back landing—she'd tripped in the dark chasing whoever sprinted down the tradesman's alley."
- **Nancy Drew (2026 Sleuth)** (`act1_julian_018`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=0.99x | reverb=`victorian_wood_parlor` | style: "Polite surface smile over dry, surgical detective skepticism"]*  
  "Every circuit blinked out right before the perimeter alarm could trip? That's awfully polite timing for a random blackout."
- **Julian Croft** (`act1_julian_019`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`flustered` | rate=1.06x | pitch=+0.3st | reverb=`victorian_wood_parlor` | style: "Prickly, defensive flare-up over the basement wiring, sharp vocal stress on 'looked', voice rising half a step in theatrical bluster"]*  
  "Have you looked at that cellar panel?! Half this mansion still runs on cloth-wrapped knob-and-tube 110-volt wiring laid before the 1906 earthquake—and nobody touches my basement junction box without knowing Ohm's Law! Gang the dumbwaiter hoist and a parlor chandelier onto the wrong rail, and an Edison glass fuse pops like a flashbulb!"
- *-> Auto-advances to `julian_main_hub`*

##### Node `julian_alamo_tech_rant` (*exchange*)
- **Julian Croft** (`act1_julian_020`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`amused` | rate=1.06x | pitch=+0.4st | reverb=`victorian_wood_parlor` | style: "Full-throated Victorian millwork snob rant, dripping contempt on 'agentic hacker house' and 'espresso robot'"]*  
  "Unfamiliar people? Half of 'Cerebral Valley' treats Alamo Square like an open-air Series A pitch deck! Last month some twenty-four-year-old AI founder turned the 1889 Stick-Eastlake two doors down into an 'agentic hacker house'—ripped out hand-turned Honduras mahogany balusters for RGB strip lighting and an oat-milk espresso robot! It's architectural vandalism!"
- **Julian Croft** (`act1_julian_021`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`curious` | rate=0.98x | pitch=-0.2st | reverb=`victorian_wood_parlor` | style: "Sudden drop from theatrical bluster into a quieter, genuinely unsettled recollection after 'Though...'"]*  
  "Though... now that you ask, when I ran out to the curb waiting for Eleanor's ambulance just past midnight, one of those uncanny driverless white Wayfarer Autonomous EVs was finishing a three-point turn on Steiner Street in the pea-soup fog. Spinning laser crown whirring away, empty front seats."
- *-> Auto-advances to `julian_main_hub`*

##### Node `julian_cufflink_identification` (*exchange*)
- **Julian Croft** (`act1_julian_022`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`suspicious` | rate=0.97x | reverb=`victorian_wood_parlor` | style: "Squinting closely, hushed conspiratorial realization"]*  
  "Hold on—bring that under the bay window. That's not a sea serpent. That's the twin-trident harbor crest of Castellano Bay Shipping down at Fisherman's Wharf."
- **Nancy Drew (2026 Sleuth)** (`act1_julian_023`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Quick, pointed detective follow-up after a half-beat pause, dryly skeptical inflection on 'that fast?'"]*  
  "You recognize the crest that fast?"
- **Julian Croft** (`act1_julian_024`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`urgent` | rate=1.03x | reverb=`victorian_wood_parlor` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Eager gossip eager to point suspicion away from the house toward Fisherman's Wharf"]*  
  "Everyone in San Francisco knows that name. Half the waterfront swears the Castellano family ran rum and hot antiquities through Shanghaiing tunnels for seventy years; the other half buys sourdough clam chowder from them on Pier 43. Better yet—Dante Castellano stood right on Eleanor's front stoop three days ago arguing over some 19th-century tidal chart!"
- *-> Auto-advances to `julian_main_hub`*

##### Node `julian_cellar_bargain` (*exchange*)
- **Julian Croft** (`act1_julian_025`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`amused` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Haughty refusal pivoting smoothly into a calculating contractor's bargain"]*  
  "Normally I'd say over my dead body. However—my art-glass supplier dumped twenty unsorted ruby, amber, and emerald transom bevels onto the cellar light-table, and if that 1886 fanlight isn't leaded before the insurance adjuster arrives, my restoration bond is toast."
- **Julian Croft** (`act1_julian_026`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`curious` | rate=1x | reverb=`victorian_wood_parlor` | style: "Crisp, expectant challenge with an arched eyebrow"]*  
  "Tell you what, detective: piece that stained-glass fanlight frame together without letting two shards of the same color share an edge, and you have full run of the cellar workshop and fuse box. Deal?"
- **Player Choices:**
  - `accept_transom_chore_head_down`: **"Deal. I'll head down to the cellar workshop and tackle that fanlight right now."** -> *[End Scene]* [Triggers Puzzle: `puzzle_15_stained_glass_transom` | Transitions To: `zone_1d_cellar_workshop`]
    - **Nancy Drew (2026 Sleuth)** (`act1_julian_027`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.03x | reverb=`victorian_wood_parlor` | style: "Confident, game-for-anything sleuth enthusiasm"]*  
      "Deal. Show me twenty pieces of antique stained glass and a lightbox—I'll have your transom sorted in no time."
  - `accept_transom_chore_later`: **"Deal—let me ask you one more thing before I head downstairs."** -> `julian_main_hub`
    - **Nancy Drew (2026 Sleuth)** (`act1_julian_028`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Agreeable, organized sleuth pacing her investigation"]*  
      "You have a deal, Julian. Let me finish checking upstairs first, then I'll head down to the bench."

##### Node `julian_stained_glass_praise` (*exchange*)
- **Julian Croft** (`act1_julian_029`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`amused` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Genuine surprise softening into warm craftsman respect and practical electrical advice"]*  
  "Wait—already?! You actually balanced the emerald miters around the central amber sunburst without a single ruby border collision? Color me impressed, Nancy. Go ahead and examine the porcelain knife-switch box—just read the cloth 110-volt wattage tags before you throw anything, or you'll pop every spare glass fuse in the tray."
- *-> Auto-advances to `julian_main_hub`*

##### Node `julian_wainscot_evasion` (*exchange*)
- **Julian Croft** (`act1_julian_030`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`defensive` | rate=1.07x | reverb=`victorian_wood_parlor` | style: "Overly quick dismissal, voice tightening defensively around 'locked blueprint closet'"]*  
  "Artistic license! Victorian portrait painters posed sitters beside brass gasoliers for dramatic chiaroscuro—not secret codebooks. And that draft behind the wainscoting is just an old 1886 servant dumbwaiter flue next to my locked blueprint closet. Leave the gas valves alone unless you want the pocket door jamming off its rollers!"
- *-> Auto-advances to `julian_main_hub`*

##### Node `julian_salvage_confession_part1` (*exchange*)
- **Julian Croft** (`act1_julian_031`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`flustered` | rate=1.05x | pitch=+0.4st | reverb=`victorian_wood_parlor` | style: "Stammered gasp of shock collapsing into a hushed, mortified whisper"]*  
  "You—you went inside my blueprint closet?! Shh—keep your voice down! Okay, yes! That Napa vineyard seismic job bled my firm eighty-four thousand dollars into the red, and the surety receiver threatened to auction my chisels on Friday."
- **Nancy Drew (2026 Sleuth)** (`act1_julian_032`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=0.97x | pitch=-0.3st | reverb=`victorian_wood_parlor` | style: "Politeness gone—cool, unsparing steel catching a suspect dead to rights in a lie"]*  
  "Drop the preservationist speech, Julian. You unhooked Prof. Eleanor Hawthorne's cellar reed sensor yourself and hauled her 1886 moldings off to North Beach for cash."
- **Julian Croft** (`act1_julian_033`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`urgent` | rate=1.05x | reverb=`victorian_wood_parlor` | style: "Breathless, pleading confession, faltering into guilty quiet on 'and... I forgot'"]*  
  "Surplus attic offcuts! Only spare egg-and-dart moldings and an unmounted newel cap from the rafters—on a thirty-day buyback ticket so I could redeem every last inch once Eleanor's draw check cleared! I unclipped the cellar magnet at nine-thirty, ran the bundle to Columbus Avenue at nine-forty-five, and... I forgot to snap the reed contact back before putting my headphones on at ten."
- *-> Auto-advances to `julian_salvage_confession_part2`*

##### Node `julian_salvage_confession_part2` (*exchange*)
- **Julian Croft** (`act1_julian_034`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`flustered` | rate=0.97x | reverb=`victorian_wood_parlor` | style: "Genuine guilt and shaken sincerity, voice dropping low"]*  
  "I swear on every mortise joint in San Francisco, Nancy, I never cut those midnight fuses and I wouldn't know a Civil War Wig-Wag sight from a brass doorknob! Whoever slipped in at midnight got lucky because I left the tradesman's latch sensor dead—and I've been sick to my stomach ever since Eleanor got hurt."
- **Nancy Drew (2026 Sleuth)** (`act1_julian_035`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`victorian_wood_parlor` | style: "Firm accountability pivoting cleanly to the real conspiracy"]*  
  "You're telling Eleanor about every stick of trim you pawned the moment she's discharged. Right now, tell me who else knew what was inside that parlor display case—and inside the wall cavity."
- **Julian Croft** (`act1_julian_036`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`urgent` | rate=1.01x | reverb=`victorian_wood_parlor` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Earnest, eager to help make amends by delivering a vital investigative lead"]*  
  "Two people saw that cavity besides Eleanor and me. Last Thursday afternoon, Dr. Tessa Sterling—the Chief Curator over at The Presidio's Military Archive—came by with a tech specialist from Mira Bellamy's startup, Pythia AI. They photographed the 1864 Columbiad plaque and scanned charred 1907 papers Eleanor pulled from the niche!"
- *-> Auto-advances to `julian_main_hub`*

##### Node `julian_presidio_lead_details` (*exchange*)
- **Julian Croft** (`act1_julian_037`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`neutral` | rate=0.99x | reverb=`victorian_wood_parlor` | style: "Helpful, subdued, practical San Francisco transit guidance"]*  
  "Dr. Tessa Sterling keeps daytime hours at the red-brick Golden Gate Military Archive in The Presidio, right above Fort Point. If you found Eleanor's SF Bay Heritage Transit Pass in her study niche, tap it on the front stoop—it summons a Wayfarer Autonomous EV straight through the Presidio gates."
- *-> Auto-advances to `julian_main_hub`*

#### Scene Transcript: `act1_presidio_tessa_interrogation`
- **Zone:** `zone_2a_military_archive` (The Presidio — Golden Gate Military Archive & Reading Room) | **Era:** `2026` | **Primary Speaker:** Dr. Tessa Sterling | **Entry Node:** `tessa_archive_arrival`

##### Node `tessa_archive_arrival` (*hub*) — [SFX: `music_stem_02_presidio_brass_archive`]
- **Dr. Tessa Sterling** (`act1_tessa_001`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`neutral` | rate=1.05x | reverb=`presidio_archive_hall` | sfxBefore=`sfx_telegraph_paper_rustle` | style: "Crisp, brisk, slightly territorial museum curator speaking over rustling archival vellum"]*  
  "White cotton gloves before touching any folio older than 1906, sign the federal register in black ink, and keep wet umbrellas off the 1864 harbor relief table. Can I help you, or did a Wayfarer Autonomous drop you at the wrong Presidio barracks?"
- **Player Choices:**
  - `intro_eleanor_representative`: **"I'm Nancy Drew, looking into last night's theft at Prof. Eleanor Hawthorne's house."** -> `tessa_intro_reaction_eleanor` [Unless Flags: `met_tessa_sterling` | Sets Flag: `met_tessa_sterling`]
    - **Nancy Drew (2026 Sleuth)** (`act1_tessa_002`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`presidio_archive_hall` | style: "Composed, collegial introduction meeting an intimidating curator"]*  
      "I'm Nancy Drew. Prof. Eleanor Hawthorne asked me to investigate the 1864 Civil War quadrant stolen from her parlor last night."
  - `intro_direct_curator_liaison`: **"You're Dr. Tessa Sterling, Chief Curator and Fort Point Liaison?"** -> `tessa_intro_reaction_direct` [Unless Flags: `met_tessa_sterling` | Sets Flag: `met_tessa_sterling`]
    - **Nancy Drew (2026 Sleuth)** (`act1_tessa_003`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`presidio_archive_hall` | style: "Direct, well-briefed investigator opening"]*  
      "You must be Dr. Tessa Sterling. I'm Nancy Drew—tracking a missing 1864 Union Signal Corps sight and a set of burned 1907 Cliff House scans."
  - `return_to_tessa_hub`: **"Dr. Sterling, do you have another moment?"** -> `tessa_archive_hub` [Requires Flags: `met_tessa_sterling`]
    - **Nancy Drew (2026 Sleuth)** (`act1_tessa_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`presidio_archive_hall` | style: "Polite, persistent archival inquiry"]*  
      "Dr. Sterling, I have another question about the coastal defense records."
  - `arrival_polite_exit`: **"Just browsing the public reading room—I'll keep my gloves on."** -> *[End Scene]*

##### Node `tessa_intro_reaction_eleanor` (*exchange*)
- **Dr. Tessa Sterling** (`act1_tessa_005`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`neutral` | rate=1.02x | reverb=`presidio_archive_hall` | style: "Polished academic sympathy laced with subtle condescension toward civilian sleuthing"]*  
  "Poor Eleanor—I heard about her fall on the back stairs this morning. I warned her for years that keeping an uncataloged 1864 Columbiad sight behind sixteenth-inch parlor glass on Alamo Square was inviting disaster. Still, I expected San Francisco PD, not an independent sleuth."
- *-> Auto-advances to `tessa_archive_hub`*

##### Node `tessa_intro_reaction_direct` (*exchange*)
- **Dr. Tessa Sterling** (`act1_tessa_006`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`defensive` | rate=1.04x | reverb=`presidio_archive_hall` | style: "Brisk, overworked authority, clipped consonants, zero wasted words"]*  
  "News travels fast through the fog. Yes, I oversee Golden Gate Military and Gold Rush Antiquities—which currently means doing the job of three archivists while Washington trims our Fort Point masonry budget. State your questions concisely, Nancy."
- *-> Auto-advances to `tessa_archive_hub`*

##### Node `tessa_archive_hub` (*hub*)
- **Dr. Tessa Sterling** (`act1_tessa_007`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`neutral` | rate=1.01x | reverb=`presidio_archive_hall` | style: "Cool, watchful curator folded hands across her mahogany blotter"]*  
  "What precisely are you hoping the Presidio's ordnance files can tell you?"
- **Player Choices:**
  - `ask_columbiad_sight_and_triad`: **"Why would someone steal an 1864 Columbiad brass sight stamped with Signal Corps Key 'G'?"** -> `tessa_dismisses_triad_folklore` [Clue Gate: `clue_smashed_case_plaque`]
    - **Nancy Drew (2026 Sleuth)** (`act1_tessa_008`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`presidio_archive_hall` | style: "Pointed historical question watching how she reacts to 'Triad of the Gate'"]*  
      "Why break into a Victorian mansion solely for an 1864 Columbiad brass quadrant—especially one whose plaque lists Union Signal Corps Index Key 'G' and Colonel Silas Hawthorne's Triad of the Gate?"
  - `request_fort_point_and_cipher_disc`: **"I need casemate access at Fort Point—and a look at your 1864 Signal Corps telegraph files."** -> `tessa_cipher_test_bargain` [Grants Item: `item_wigwag_cipher_disc` | SFX: `sfx_wigwag_disc_click`]
    - **Nancy Drew (2026 Sleuth)** (`act1_tessa_009`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | reverb=`presidio_archive_hall` | style: "Professional, constructive negotiation"]*  
      "You're the Fort Point liaison, Dr. Sterling. What would it take to get curatorial clearance onto Fort Point's upper barbette tier and inspect your 1864 Signal Corps dispatches?"
  - `confront_pythia_contract`: **"I saw your machine-vision contract with Mira Bellamy and Pythia AI."** -> `tessa_defends_pythia_partnership` [Clue Gate: `clue_pythia_ai_archive_contract`]
    - **Nancy Drew (2026 Sleuth)** (`act1_tessa_010`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=0.99x | reverb=`presidio_archive_hall` | style: "Calm, probing confrontation linking the archive to the tech startup"]*  
      "You visited #714 Hawthorne House last Thursday with an engineer from Pythia AI—right after signing a contract with Mira Bellamy to run neural handwriting recovery on burned 1907 fragments."
  - `show_torn_1864_map`: **"Recognize this torn 1864 'Triangle of Fire' Harbor Defense Map from Eleanor's wall?"** -> `tessa_map_micro_reaction` [Clue Gate: `clue_1864_ordnance_map_fragment` | Requires Items: `item_ordnance_map_half_a` | SFX: `sfx_telegraph_paper_rustle`]
    - **Nancy Drew (2026 Sleuth)** (`act1_tessa_011`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.99x | reverb=`presidio_archive_hall` | style: "Unfolding Civil War linen chart onto the blotter, watching her eyes"]*  
      "Does this linen-backed 1864 chart look like 'campfire folklore' to you? Colonel Silas Hawthorne plotted three coastal bearings converging straight onto Fort Alcatraz's buried brick Citadel."
  - `ask_castellano_cufflink_opinion`: **"Do the Castellanos at Fisherman's Wharf ever cross paths with stolen military brass?"** -> `tessa_steers_blame_to_wharf` [Clue Gate: `clue_trident_cufflink_crest`]
    - **Nancy Drew (2026 Sleuth)** (`act1_tessa_012`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`presidio_archive_hall` | style: "Neutral, open-ended question testing how readily the curator blames the Wharf"]*  
      "I found a silver cufflink stamped with the Castellano Bay Shipping crest beside Eleanor's smashed case. Ever run into Dante Castellano in antiquities circles?"
  - `launch_wigwag_lightbox_puzzle`: **"Step over to the archive lightbox and decode the 1864 Point Lobos telegraph strips."** -> *[End Scene]* [Clue Gate: `clue_smashed_case_plaque`, `clue_1864_ordnance_map_fragment` | Requires Items: `item_wigwag_cipher_disc`, `item_ordnance_map_half_a` | Requires Flags: `met_tessa_sterling` | Unless Flags: `solved_puzzle_07_wigwag_cipher` | Triggers Puzzle: `puzzle_07_presidio_wigwag_cipher` | SFX: `sfx_wigwag_disc_click`]
    - **Nancy Drew (2026 Sleuth)** (`act1_tessa_013`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`presidio_archive_hall` | style: "Crisp, focused readiness stepping to the archive lightbox"]*  
      "I have your brass Wig-Wag cipher disc, the torn 1864 Harbor Map, and Signal Corps Key 'G' from Eleanor's display mount. Let's see what Point Lobos telegraphed in 1864."
  - `present_decoded_bastion_cipher`: **"The 1864 telegraph tape decodes to 'BASTION-SOUTH-TIER'—about that Fort Point pass and the 1907 scans?"** -> `tessa_grants_fort_point_pass_and_1907_scans` [Requires Flags: `solved_puzzle_07_wigwag_cipher` | Unlocks Clues: `clue_wigwag_codeword_bastion`, `clue_scorched_1907_archive_scans` | Grants Item: `item_fort_point_ordnance_pass` | Sets Flags: `act1_completed`, `act2_started` | SFX: `sfx_notebook_pencil_jot`]
    - **Nancy Drew (2026 Sleuth)** (`act1_tessa_014`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.01x | reverb=`presidio_archive_hall` | style: "Poised, quietly triumphant sleuth presenting an airtight translation"]*  
      "Your torn Point Lobos telegraph tape is reassembled and decoded via Index Key 'G': 'BASTION-SOUTH-TIER.' That points straight to Fort Point's upper Columbiad mount—and earns my Fort Point clearance pass."
  - `confront_lidar_presidio_suv`: **"A 905nm LiDAR scan caught a federal Presidio SUV rack outside Hawthorne House at 12:04 AM."** -> `tessa_stonewalls_suv_pool` [Clue Gate: `clue_lidar_planted_cufflink_proof` | Unless Flags: `snooped_tessa_desk_and_bunker`]
    - **Nancy Drew (2026 Sleuth)** (`act1_tessa_015`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=0.98x | reverb=`presidio_archive_hall` | style: "Razor-sharp confrontation watching for a crack in her composure"]*  
      "Funny thing about fog, Dr. Sterling: Wayfarer Autonomous's 905-nanometer laser LiDAR cuts right through it. Care to explain why a vehicle with a federal Presidio roof transponder picked up the burglar on Steiner Street?"
  - `tessa_polite_sign_off`: **"I'll leave you to your cataloging, Dr. Sterling."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act1_tessa_016`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1.01x | reverb=`presidio_archive_hall` | style: "Polite, measured sign-off"]*  
      "I'll leave you to your cataloging for now, Dr. Sterling."

##### Node `tessa_dismisses_triad_folklore` (*exchange*)
- **Dr. Tessa Sterling** (`act1_tessa_017`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`amused` | rate=1.03x | reverb=`presidio_archive_hall` | style: "Crisp, authoritative academic dismissal, almost too well-rehearsed"]*  
  "Because private militaria collectors pay forty thousand dollars on the black market for genuine 1864 Watervliet Arsenal brass! As for Silas Hawthorne's 'Triad of the Gate'—every Civil War garrison from Fort Point to Alcatraz spun tall tales about vanished San Francisco Assay Office gold after the 1863 Chapman privateer scare."
- **Dr. Tessa Sterling** (`act1_tessa_018`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`neutral` | rate=1.01x | reverb=`presidio_archive_hall` | style: "Cool, lecturing cadence closing the subject firmly"]*  
  "Union Signal Corps officers did stamp single-letter Myer Wig-Wag cipher keys onto coastal battery quadrants so Point Lobos, Fort Point, and Alcatraz could rotate flag codes weekly. Beyond that, Nancy, treasure rings belong in dime novels—not federal archives."
- *-> Auto-advances to `tessa_archive_hub`*

##### Node `tessa_cipher_test_bargain` (*exchange*)
- **Dr. Tessa Sterling** (`act1_tessa_019`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`defensive` | rate=1.03x | pitch=+0.2st | reverb=`presidio_archive_hall` | style: "Crisp bureaucratic refusal with a tight, involuntary micro-catch of financial panic on 'endowment ledger'"]*  
  "Fort Point's Casemate Tier II and upper barbette roof are restricted for structural saltpetre stabilization—and with federal auditors combing every line of our endowment ledger next week, I cannot hand ordnance lanyards to every curious visitor."
- **Dr. Tessa Sterling** (`act1_tessa_020`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`curious` | rate=1.01x | reverb=`presidio_archive_hall` | style: "Testing the sleuth with an academic challenge she doubts an outsider will solve"]*  
  "However, I am three weeks behind cataloging a tray of torn 1864 Point Lobos telegraph strips over on the lightbox. Take this Union Signal Corps Myer Wig-Wag brass cipher disc: if you can splice those fragile Morse tapes and translate the garrison dispatch accurately, I'll sign you in as a temporary research fellow with a Fort Point Casemate Pass."
- *-> Auto-advances to `tessa_archive_hub`*

##### Node `tessa_defends_pythia_partnership` (*exchange*)
- **Dr. Tessa Sterling** (`act1_tessa_021`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`defensive` | rate=1.04x | reverb=`presidio_archive_hall` | style: "Brisk, practiced justification masking covert collusion"]*  
  "Of course I signed it! When Congress freezes museum conservation grants, a curator gets resourceful. Mira Bellamy offered Pythia AI's multi-spectral handwriting model pro bono so she could showcase reconstructed 1906 Earthquake and 1907 Cliff House Fire manuscripts at her Palace of Fine Arts keynote tomorrow night."
- **Nancy Drew (2026 Sleuth)** (`act1_tessa_022`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1x | reverb=`presidio_archive_hall` | style: "Pinning down the exact timeline before the break-in"]*  
  "And the papers you scanned inside Eleanor's parlor last Thursday?"
- **Dr. Tessa Sterling** (`act1_tessa_023`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`neutral` | rate=1x | pitch=-0.2st | reverb=`presidio_archive_hall` | style: "Ice-cool curatorial hauteur, slight involuntary relish on 'iron door closes behind sole government custody' before smoothing back into crisp academic poise"]*  
  "Soot-blackened 1907 Sutro estate electrical receipts—mostly illegible until Pythia AI's optical pass finished yesterday afternoon. Silicon Valley founders mistake a scanning contract for co-ownership, Nancy—whereas federal preservation works like an 1860s coastal magazine: outside contractors calibrate the lock, and then the iron door closes behind sole government custody."
- *-> Auto-advances to `tessa_archive_hub`*

##### Node `tessa_map_micro_reaction` (*exchange*)
- **Dr. Tessa Sterling** (`act1_tessa_024`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`flustered` | rate=1.06x | reverb=`presidio_archive_hall` | style: "Sharp, involuntary intake of breath—mask slipping for a split second before catching herself"]*  
  "Where did you—? Careful with the linen crease! That's Colonel Silas Hawthorne's personal west-sheet triangulation draft from November 1864..."
- **Dr. Tessa Sterling** (`act1_tessa_025`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`defensive` | rate=1x | reverb=`presidio_archive_hall` | style: "Throat-clearing recovery back into cool curatorial detachment"]*  
  "Ahem. Remarkable draftsmanship, naturally, though purely theoretical harbor-mine geometry. The eastern half of that sheet vanished when the old downtown Army headquarters burned in April 1906. Keep it flat in a Mylar sleeve if you value Eleanor's blood pressure."
- *-> Auto-advances to `tessa_archive_hub`*

##### Node `tessa_steers_blame_to_wharf` (*exchange*)
- **Dr. Tessa Sterling** (`act1_tessa_026`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`suspicious` | rate=1.02x | reverb=`presidio_archive_hall` | style: "Smooth, calculated satisfaction steering the detective toward the planted Fisherman's Wharf lead"]*  
  "A Castellano cufflink inside Eleanor's parlor? Well, there's your culprit gift-wrapped. Three generations of Castellano charter boats have treated Golden Gate shipwrecks and coastal batteries like their personal salvage locker. I'd head straight down to Pier 43 before Dante Castellano melts that 1864 sight for scrap."
- *-> Auto-advances to `tessa_archive_hub`*

##### Node `tessa_grants_fort_point_pass_and_1907_scans` (*exchange*)
- **Dr. Tessa Sterling** (`act1_tessa_027`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`flustered` | rate=0.98x | reverb=`presidio_archive_hall` | style: "Stiff, guarded surprise concealing alarm that the sleuth is catching up"]*  
  "'BASTION-SOUTH-TIER'... You actually aligned the inner Myer ring to Index Key 'G' and reconstructed the Point Lobos dispatch. I underestimated your archival eye, Nancy."
- **Dr. Tessa Sterling** (`act1_tessa_028`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`neutral` | rate=1.01x | reverb=`presidio_archive_hall` | sfxBefore=`sfx_telegraph_paper_rustle` | style: "Crisp, formal handoff of credentials and archival printouts"]*  
  "A bargain is a bargain. Here is a signed Federal Fort Point Casemate Clearance Pass—watch the wind under the Golden Gate Bridge girders on the barbette roof. And here is the Pythia AI OCR printout folder from those scorched September 6, 1907 Cliff House fragments."
- **Nancy Drew (2026 Sleuth)** (`act1_tessa_029`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`presidio_archive_hall` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Electrified archival realization—sharp catch of breath at 'Wait—', linking 1864 Fort Point, 1907 Cliff House, and Fisherman's Wharf"]*  
  "Look at this reconstructed 1907 margin line: 'Ada Vance, Sutro Estate Electrical Drafter — wired escaped cam housing inside The Golden Gate Oracle prior to Cliff House fire, Sept 6, 1907.' Wait—didn't the surviving Cliff House penny-arcade machines move to Fisherman's Wharf?!"
- **Dr. Tessa Sterling** (`act1_tessa_030`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`eerie` | rate=0.97x | reverb=`presidio_archive_hall` | sfxAfter=`foghorn_gg_mid_span` | style: "Cool, faintly ominous parting warning echoing beneath the archive rafters"]*  
  "Right next to Pier 43, where Otis 'Grip' Kowalski tinkers with antique carnival clockwork and Dante Castellano docks his boats. Mind the fog down on the waterfront, detective—it rolls in fast."
- *-> Auto-advances to `tessa_archive_hub`*

##### Node `tessa_stonewalls_suv_pool` (*exchange*)
- **Dr. Tessa Sterling** (`act1_tessa_031`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`defensive` | rate=1.03x | reverb=`presidio_archive_hall` | style: "Razor-cold bureaucratic stonewalling, inadvertently hinting what kind of shoreline emergency could pull her away from her desk"]*  
  "Fourteen Presidio Trust utility SUVs carry that exact federal roof transponder rack, Nancy, and the motor-pool logbook stays locked in curatorial custody. Unless you have a federal warrant—or an actual archaeological emergency on park shoreline—this conversation is over."
- *-> Auto-advances to `tessa_archive_hub`*

### Act 1 Environmental Inspection Bark Highlights (38 Total in Act 1)

- **`bark_1a_smashed_display_case_initial`** (`zone_1a_parlor` • hotspot `hotspot_1a_smashed_civil_war_case` • era `2026`) [Unless Flags: `found_trident_cufflink`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_parlor_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`victorian_wood_parlor` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Close-up crime-scene curiosity, soft intake of breath spotting a hidden glint"]*  
    "Hmm... look at that. Beveled Victorian glass everywhere, an empty 1864 brass mount, and something silver glinting down against the redwood baseboard."
- **`bark_1a_smashed_display_case_cleared`** (`zone_1a_parlor` • hotspot `hotspot_1a_smashed_civil_war_case` • era `2026`) [Requires Flags: `found_trident_cufflink`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_parlor_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.99x | reverb=`victorian_wood_parlor` | style: "Reflective, recapping key cipher detail calmly"]*  
    "Colonel Silas Hawthorne's 1864 Columbiad sight is gone, leaving behind Union Signal Corps Index Key 'G' on the brass museum plate."
- **`bark_1a_parlor_gasolier_unpowered`** (`zone_1a_parlor` • hotspot `hotspot_1a_brass_gasolier_sconces` • era `2026`) [Unless Flags: `solved_puzzle_01_fuse_box`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_parlor_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_wigwag_disc_click` | style: "Tactile mechanical curiosity testing a brass valve"]*  
    "Three converted 1886 brass gasolier sconces—dead cold right now, though each brass stopcock turns smoothly through notched degree markings."
- **`bark_1a_parlor_gasolier_energized`** (`zone_1a_parlor` • hotspot `hotspot_1a_brass_gasolier_sconces` • era `2026`) [Requires Flags: `solved_puzzle_01_fuse_box` | Unless Flags: `passage_1e_victorian_staircase_open`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_parlor_004`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_electric_arc_buzz` | style: "Excited realization hearing a hidden electromagnetic latch"]*  
    "Now that cellar power is back on, a faint solenoid hums behind the redwood paneling whenever I turn these brass gasolier keys!"
- **`bark_1a_drafty_pocket_door_locked`** (`zone_1a_parlor` • hotspot `hotspot_1a_wainscot_pocket_door` • era `2026`) [Unless Flags: `passage_1e_victorian_staircase_open`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_parlor_005`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=0.99x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_locked_latch_rattle` | style: "Iconic crisp 'It's locked.' beat followed by a brief pause, then dryly intrigued close-mic observation"]*  
    "It's locked. Cold cellar air is whistling right through that Eastlake wainscoting seam—and there isn't a visible keyhole anywhere."
- **`bark_1a_cellar_door_before_permission`** (`zone_1a_parlor` • hotspot `hotspot_1a_cellar_stair_door` • era `2026`) [Unless Flags: `cellar_access_granted_by_julian`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_parlor_006`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1.01x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_locked_latch_rattle` | style: "Wry, cautious observation glancing back toward the contractor"]*  
    "Better not mess with that while someone's watching. Julian has a contractor padlock on the basement door—better talk him into letting me inspect the fuse panel."
- **`bark_1a_front_stoop_no_transit_pass`** (`zone_1a_parlor` • hotspot `hotspot_1a_alamo_front_stoop_transit` • era `2026`) [Unless Flags: `snooped_julian_blueprint_closet`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_parlor_007`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.98x | reverb=`victorian_wood_parlor` | style: "Atmospheric, wistful look through beveled vestibule glass into rolling mist"]*  
    "Thick Alamo Square fog out on Steiner Street—and a silent Wayfarer Autonomous EV gliding past the curb. Once I find Eleanor's transit pass, the whole city opens up."
- **`bark_1b_octagonal_fog_window`** (`zone_1b_turret_library` • hotspot `hotspot_1b_octagonal_bay_window` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_turret_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=0.98x | reverb=`victorian_turret_glass` | sfxAfter=`foghorn_gg_south_tower` | style: "Warm, appreciative traveler wonder inside a cozy glass turret"]*  
    "Locals aren't kidding about 'Karl the Fog.' Ribbons of silver mist are pouring straight through the Golden Gate and wrapping around the Painted Ladies like a wool scarf."
- **`bark_1b_ancestor_portrait_gallery`** (`zone_1b_turret_library` • hotspot `hotspot_1b_hawthorne_portraits` • era `2026`) [Unlocks Clue: `clue_hawthorne_family_portraits`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_turret_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.99x | reverb=`victorian_turret_glass` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Focused sleuth reading hidden angles off gilded Victorian portraits"]*  
    "Colonel Silas Hawthorne and his daughters, painted in 1886. Look closely at the background gasoliers—forty-five degrees, one hundred thirty-five degrees, and two hundred seventy degrees."
- **`bark_1b_rolltop_desk_locked`** (`zone_1b_turret_library` • hotspot `hotspot_1b_eleanor_rolltop_desk` • era `2026`) [Unless Flags: `snooped_julian_blueprint_closet`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_turret_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1.01x | reverb=`victorian_turret_glass` | sfxBefore=`sfx_locked_latch_rattle` | style: "Crisp locked-desk observation after testing the tambour slats"]*  
    "It's locked. Prof. Eleanor Hawthorne's Eastlake rolltop desk takes a small, ornate brass key, and it isn't anywhere on this desk. Eleanor must keep it hidden somewhere else in the house."
- **`bark_1b_vintage_observatory_lamp`** (`zone_1b_turret_library` • hotspot `hotspot_1b_brass_observatory_lamp` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_turret_004`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`victorian_turret_glass` | style: "Thoughtful admiration of a historian's optical tools"]*  
    "An antique brass optical reading lamp with a calibrated prism mount—Eleanor clearly uses crown-glass optics to examine faded 19th-century ink."
- **`bark_1b_bookshelf_bay_history`** (`zone_1b_turret_library` • hotspot `hotspot_1b_heritage_bookshelves` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_turret_005`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`victorian_turret_glass` | sfxBefore=`sfx_telegraph_paper_rustle` | style: "Browsing leather spines with growing intrigue"]*  
    "Floor-to-ceiling volumes on Fort Alcatraz's 1859 brick Citadel, Adolph Sutro's 1896 Cliff House, and a bookmarked monograph by Dr. Tessa Sterling."
- **`bark_1c_brass_alarm_clock_unwound`** (`zone_1c_guest_bedroom` • hotspot `hotspot_1c_day_night_alarm_clock` • era `2026`) [Unless Flags: `unlocked_alarm_clock_day_night` | Sets Flag: `unlocked_alarm_clock_day_night`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_bedroom_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.01x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_wigwag_disc_click` | style: "Cheerful, practical discovery winding a brass clock key"]*  
    "A twin-bell 1890s brass alarm clock—still accurate to the minute once wound. I can use this anytime to rest between foggy daytime and gaslit night!"
- **`bark_1c_brass_alarm_clock_ready`** (`zone_1c_guest_bedroom` • hotspot `hotspot_1c_day_night_alarm_clock` • era `2026`) [Requires Flags: `unlocked_alarm_clock_day_night`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_bedroom_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1x | reverb=`victorian_wood_parlor` | style: "Calm, assured check-in on the Day/Night clock"]*  
    "Ticking away steadily. Whenever a lead calls for daytime museum hours or a quiet midnight snoop, this alarm clock will shift my schedule."
- **`bark_1c_detective_trunk`** (`zone_1c_guest_bedroom` • hotspot `hotspot_1c_detective_trunk` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_bedroom_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Affectionate, nostalgic warmth toward her classic sleuthing gear"]*  
    "My trusty travel trunk from Riverview—magnifying loupe, brass calipers, spare notebook leads, and a rainproof trench coat built for San Francisco mist."
- **`bark_1c_forensics_workbench`** (`zone_1c_guest_bedroom` • hotspot `hotspot_1c_forensics_workbench` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_bedroom_004`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Competent, forward-looking tech-savvy sleuth"]*  
    "I've got my tablet dock and audio-spectrum analyzer set up right on the writing table—if we pull digital logs or recordings later, I can dissect them right here."
- **`bark_1c_side_alley_window`** (`zone_1c_guest_bedroom` • hotspot `hotspot_1c_side_alley_window` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_bedroom_005`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=0.98x | reverb=`victorian_wood_parlor` | style: "Quietly serious, peering down through rain-beaded sash glass"]*  
    "Down below is the narrow tradesman's alley where Eleanor heard footsteps vanish toward Steiner Street during last night's blackout."
- **`bark_1d_stained_glass_table_unsorted`** (`zone_1d_cellar_workshop` • hotspot `hotspot_1d_stained_glass_bench` • era `2026`) [Unless Flags: `solved_puzzle_15_stained_glass`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_cellar_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`victorian_brick_cellar` | style: "Sizing up an intricate stained-glass geometry puzzle"]*  
    "Twenty beveled ruby, amber, and emerald fanlight shards waiting on Julian's lightbox. No two matching colors can share a straight lead edge."
- **`bark_1d_knob_and_tube_panel_dead`** (`zone_1d_cellar_workshop` • hotspot `hotspot_1d_porcelain_fuse_box` • era `2026`) [Unless Flags: `solved_puzzle_01_fuse_box`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_cellar_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=0.99x | reverb=`victorian_brick_cellar` | sfxBefore=`sfx_knife_switch_clunk` | style: "Sharp electrical scrutiny inside the echoing brick cellar"]*  
    "Porcelain insulators, five double-throw copper knife switches, and six Edison glass fuse sockets rated for 110 volts. Whoever killed the house lights knew their way around antique wiring."
- **`bark_1d_knob_and_tube_panel_solved`** (`zone_1d_cellar_workshop` • hotspot `hotspot_1d_porcelain_fuse_box` • era `2026`) [Requires Flags: `solved_puzzle_01_fuse_box`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_cellar_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | reverb=`victorian_brick_cellar` | style: "Satisfied engineering pride listening to a steady electrical hum"]*  
    "Every branch circuit is balanced cleanly at 110 volts—not a single hot glass fuse, and both the parlor sconces and dumbwaiter hoist have live current."
- **`bark_1d_dumbwaiter_pulley_housing`** (`zone_1d_cellar_workshop` • hotspot `hotspot_1d_dumbwaiter_hoist` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_cellar_004`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`victorian_brick_cellar` | sfxBefore=`sfx_dumbwaiter_pulley_glide` | style: "Observant mechanical deduction examining iron pulleys, hemp rope, and stamped poundage"]*  
    "An 1886 servant dumbwaiter: an open car on hemp rope over a cast-iron pulley, balanced by a heavy counterweight. Load its shelf with just the right sash weights and the car should hang still between floors."
- **`bark_1d_tampered_reed_sensor`** (`zone_1d_cellar_workshop` • hotspot `hotspot_1d_tradesman_door_sensor` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_cellar_005`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.01x | reverb=`victorian_brick_cellar` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Pointed forensic catch spotting an inside job on the door sensor"]*  
    "Hmm... look at that. Look at the magnetic alarm contact above the cellar tradesman door—someone unclipped the brass reed bracket from the inside with a pocket screwdriver!"
- **`bark_1e_spiral_redwood_treads`** (`zone_1e_hidden_staircase` • hotspot `hotspot_1e_spiral_servant_treads` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_staircase_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=0.98x | reverb=`narrow_wainscot_passage` | sfxBefore=`sfx_floorboard_creak_02` | style: "Hushed, delighted whisper inside a cramped hidden passage"]*  
    "Unvarnished 1886 redwood treads spiraling behind the parlor chimney—every Victorian mansion in San Francisco really does keep a secret between its walls."
- **`bark_1e_eleanor_secret_niche`** (`zone_1e_hidden_staircase` • hotspot `hotspot_1e_eleanor_study_niche` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_staircase_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.97x | reverb=`narrow_wainscot_passage` | style: "Quiet reverence examining a 160-year-old time capsule niche"]*  
    "This is the brick wall cavity Prof. Eleanor Hawthorne uncovered during seismic retrofitting—lined with cedar tinware from Colonel Silas Hawthorne's Civil War papers."
- **`bark_1e_dumbwaiter_bell_cord`** (`zone_1e_hidden_staircase` • hotspot `hotspot_1e_dumbwaiter_call_bell` • era `2026`) [Sets Flag: `snoop_julian_cellar_active` | SFX: `sfx_cable_car_bell_single`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_staircase_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`narrow_wainscot_passage` | style: "Conspiratorial whisper sizing up a clever distraction tool"]*  
    "An antique mechanical call-bell wire running straight down the dumbwaiter shaft to the cellar. One tug rings loud enough to pull anyone out of the front hall."
- **`bark_1e_blueprint_closet_guarded`** (`zone_1e_hidden_staircase` • hotspot `hotspot_1e_julian_blueprint_hatch` • era `2026`) [Unless Flags: `snoop_julian_cellar_active`, `snooped_julian_blueprint_closet`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_staircase_004`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=0.96x | reverb=`narrow_wainscot_passage` | style: "Ultra-quiet stealth whisper holding still behind wooden slats"]*  
    "Better not mess with that while someone's watching. I can see Julian's boots right through the hallway louvers—I need to lure him downstairs first."
- **`bark_2a_harbor_relief_table`** (`zone_2a_military_archive` • hotspot `hotspot_2a_1864_harbor_relief_table` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_archive_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.99x | reverb=`presidio_archive_hall` | style: "Hushed museum awe tracing Civil War harbor crossfire geometry"]*  
    "A cast-bronze 1864 scale relief model of the Golden Gate narrows: Fort Point on the south bluff, Lime Point opposite, and Fort Alcatraz sitting dead-center like a lock in a keyhole."
- **`bark_2a_signal_corps_lightbox`** (`zone_2a_military_archive` • hotspot `hotspot_2a_telegraph_lightbox` • era `2026`) [Unless Flags: `solved_puzzle_07_wigwag_cipher`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_archive_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`presidio_archive_hall` | sfxBefore=`sfx_telegraph_paper_rustle` | style: "Focused archival puzzle assessment"]*  
    "Torn 1864 Point Lobos telegraph strips laid out over a warm archival lightbox. Once I align the paper fibers and apply the brass Wig-Wag cipher disc, that garrison message will read loud and clear."
- **`bark_2a_locked_ordnance_drawer`** (`zone_2a_military_archive` • hotspot `hotspot_2a_tessa_locked_desk_drawer` • era `2026`) [Unless Flags: `snoop_tessa_crissy_field_active`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_archive_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=0.98x | reverb=`presidio_archive_hall` | style: "Low, discreet murmur glancing toward the curator's desk"]*  
    "Better not mess with that while someone's watching. Dr. Tessa Sterling guards that mahogany pedestal drawer like a hawk whenever she's on duty."
- **`bark_2a_wigwag_signal_flags_case`** (`zone_2a_military_archive` • hotspot `hotspot_2a_wigwag_flag_exhibit` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_archive_004`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`presidio_archive_hall` | style: "Engaged historical appreciation reading a museum exhibit placard"]*  
    "Original 1862 Albert J. Myer Signal Corps Wig-Wag flags—crimson-and-white canvas squares big enough to spot through binoculars across two miles of Golden Gate surf."
- **`bark_2a_shipping_manifest_easter_egg`** (`zone_2a_military_archive` • hotspot `hotspot_2a_gold_rush_ledger_case` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_archive_005`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.01x | reverb=`presidio_archive_hall` | style: "Playful, knowing smile over old archival parchment, light pause before 'Some San Francisco quirks never change'"]*  
    "An 1854 Gold Rush harbor manifest from 'White Squirrel Maritime Co.'—complete with an ink sketch of an acorn on the customs stamp. Some San Francisco quirks never change."
- **`bark_2b_disappearing_carriage_pit`** (`zone_2b_battery_overlook` • hotspot `hotspot_2b_disappearing_gun_bolts` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_battery_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`coastal_open_air_fog` | style: "Brisk outdoor voice carried on cool eucalyptus-scented wind"]*  
    "Massive iron anchor bolts from an Endicott-era disappearing gun carriage—built so coastal artillery could drop out of sight behind concrete parapets between shots."
- **`bark_2b_golden_gate_foghorn_listen`** (`zone_2b_battery_overlook` • hotspot `hotspot_2b_golden_gate_narrows_view` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_battery_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.97x | reverb=`coastal_open_air_fog` | sfxBefore=`foghorn_gg_south_tower` | style: "Attentive, wind-brushed awe listening across the foggy Golden Gate"]*  
    "Listen to that deep B-flat boom echoing off the bridge's south tower, answered seconds later by the higher mid-span double blast. The whole strait is an acoustic map."
- **`bark_2b_coastal_trail_sign_locked`** (`zone_2b_battery_overlook` • hotspot `hotspot_2b_fort_point_trailhead` • era `2026`) [Unless Flags: `solved_puzzle_07_wigwag_cipher`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_battery_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`coastal_open_air_fog` | style: "Practical, forward-planning sleuth checking the coastal path"]*  
    "That cypress switchback drops straight down to Fort Point's sally port, though without Dr. Tessa Sterling's casemate clearance pass, the upper gun tiers will be locked tight."
- **`bark_2b_eucalyptus_windbreak`** (`zone_2b_battery_overlook` • hotspot `hotspot_2b_eucalyptus_grove` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_battery_004`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=0.99x | reverb=`coastal_open_air_fog` | style: "Sensory, observant note filing away the bluff's unique acoustic texture"]*  
    "Blue-gum eucalyptus planted by the US Army in the 1880s—the wet bark smells like camphor and sea salt, and the leaves hiss distinctly whenever a gust hits the bluff."
- **`bark_2c_blast_door_locked_act1`** (`zone_2c_plotting_bunker` • hotspot `hotspot_2c_steel_blast_door` • era `2026`) [Unless Flags: `passage_2c_presidio_bunker_open`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_bunker_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=0.98x | reverb=`concrete_bunker_echo` | sfxBefore=`sfx_locked_latch_rattle` | style: "Low, echoing suspicion testing a cold steel bunker latch"]*  
    "It's locked. I need the right key—or a very clever mechanism—to open this. That's a heavy War Department brass keyway—and the grease on the hinges isn't a week old."
- **`bark_2c_vintage_artillery_relays`** (`zone_2c_plotting_bunker` • hotspot `hotspot_2c_coastal_plotting_board` • era `2026`) [Requires Flags: `passage_2c_presidio_bunker_open`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_bunker_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1x | reverb=`concrete_bunker_echo` | style: "Tense, hushed discovery inside a covert concrete bunker"]*  
    "A preserved Signal Corps range-plotting board—except someone cleared the center table to stage modern pelican cases and Fort Point gate logs."
- **`bark_2c_stenciled_archive_crates`** (`zone_2c_plotting_bunker` • hotspot `hotspot_2c_stolen_archive_crates` • era `2026`) [Requires Flags: `passage_2c_presidio_bunker_open`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act1_bunker_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.99x | reverb=`concrete_bunker_echo` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Quietly damning forensic observation inside the hidden bunker"]*  
    "Wooden crates stenciled 'PANAMA-PACIFIC EXPOSITION — 1915 ACOUSTIC EXHIBITS' alongside Presidio endowment ledgers that never made it into the public catalog."

---
## 4. Act II — Ghosts on the Line (Wharf, Cable Car Barn & Fort Point)

Following the decoded Wig-Wag lead across Fisherman's Wharf, the Powell-Hyde cable car turnaround, and Civil War Fort Point beneath the Golden Gate Bridge, Nancy Drew spars with Dante Castellano over Pier 43 and his sister Rosa's UCSF tuition, witnesses the retrofitted 1907 *Golden Gate Oracle* speak in Prof. Eleanor Hawthorne's cloned voice, earns Otis 'Grip' Kowalski's grudging respect inside the 600V traction sheave vault, escapes a locked brick powder magazine via an overhead embrasure and shot counterweight, recovers the **Bastion Ring** from the 312° NW Columbiad casemate, and catches Dr. Tessa Sterling's unprompted *"wrought-iron drop-bar"* slip.

### Act 2 Dialogue Tree & DAG Continuity Index

| Tree ID | Era | Zone | Primary Speaker | Nodes / Lines | Clue Gates | Unlocks Clues / Flags / Puzzles |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- |
| `act2_presidio_battery_overlook_survey` | `2026` | `zone_2b_battery_overlook` | Nancy Drew (2026 Sleuth) | 3 / 7 | `clue_wigwag_codeword_bastion` | Clue:`clue_battery_azimuth_plaque`, Item:`item_helmholtz_resonator_gauge` |
| `act2_wharf_dante_pier43` | `2026` | `zone_3b_pier43_boardwalk` | Dante Castellano | 10 / 38 | `clue_trident_cufflink_crest`, `clue_automaton_cloned_voice_warning`, `clue_substation_lora_wiretap`, `clue_bastion_ring_tidal_coordinates` | Flag:`met_dante_castellano`, Item:`item_coco_fog_crisp_bar`, Flag:`confronted_dante_cufflink`, Puzzle:`puzzle_14_pier43_chowder_matcha_rush` |
| `act2_penny_arcade_oracle_and_otis` | `2026` | `zone_3c_penny_arcade` | The Golden Gate Oracle (1907 Automaton) | 7 / 21 | `clue_scorched_1907_archive_scans` | Clue:`clue_automaton_cloned_voice_warning`, Flag:`witnessed_oracle_cloned_voice`, Flag:`met_otis_kowalski`, Item:`item_otis_cabinet_hex_key` |
| `act2_turnaround_otis_and_bell_rig` | `2026` | `zone_3a_cable_turnaround` | Otis 'Grip' Kowalski | 8 / 19 | `clue_substation_lora_wiretap` | Flag:`shared_crisp_bar_with_otis`, Puzzle:`puzzle_03_cable_car_bell_rhythm`, Item:`item_otis_substation_wrench`, Item:`item_brass_bell_charm`, Flag:`passage_3e_wharf_sheave_vault_open` |
| `act2_substation_sheave_vault_investigation` | `2026` | `zone_3e_cable_sheave_vault` | Nancy Drew (2026 Sleuth) | 2 / 6 | — | Puzzle:`puzzle_02_substation_sheave_tensioner`, Clue:`clue_substation_lora_wiretap`, Item:`item_rogue_lora_transceiver`, Item:`item_pier43_fog_bell_mallet`, Flag:`saw_wiretap` |
| `act2_fort_point_courtyard_and_casemates` | `2026` | `zone_4a_fort_courtyard` | Nancy Drew (2026 Sleuth) | 3 / 6 | — | — |
| `act2_fort_point_barbette_gun_tier` | `2026` | `zone_4c_barbette_roof` | Nancy Drew (2026 Sleuth) | 2 / 6 | `clue_battery_azimuth_plaque` | Puzzle:`puzzle_08_foghorn_acoustic_rangefinder`, Puzzle:`puzzle_09_columbiad_cannon_sight`, Clue:`clue_foghorn_triangulation_bearing`, Flag:`passage_4d_fort_counterscarp_open` |
| `act2_fort_point_counterscarp_bastion_ring` | `2026` | `zone_4d_counterscarp_gallery` | Nancy Drew (2026 Sleuth) | 2 / 5 | — | — |
| `act2_fort_point_powder_magazine_ambush` | `2026` | `zone_4b_powder_magazine` | Nancy Drew (2026 Sleuth) | 2 / 5 | — | Item:`item_civil_war_ramrod_hook_kit`, Flag:`trapped_in_fort_point_magazine`, Puzzle:`puzzle_10_powder_magazine_escape` |
| `act2_fort_point_magazine_dropbar_scuffs` | `2026` | `zone_4b_powder_magazine` | Nancy Drew (2026 Sleuth) | 2 / 2 | — | Flag:`escaped_fort_point_magazine`, Flag:`act2_completed`, Flag:`act3_started` |
| `act2_presidio_tessa_fort_point_followup` | `2026` | `zone_2a_military_archive` | Dr. Tessa Sterling | 5 / 12 | `clue_automaton_cloned_voice_warning`, `clue_scorched_1907_archive_scans`, `clue_battery_azimuth_plaque`, `clue_substation_lora_wiretap` | — |

### Act 2 Key Scene Annotated Transcripts

#### Scene Transcript: `act2_wharf_dante_pier43`
- **Zone:** `zone_3b_pier43_boardwalk` (Pier 43 Boardwalk, Chowder & Startup Cold-Brew Stand) | **Era:** `2026` | **Primary Speaker:** Dante Castellano | **Entry Node:** `dante_entry`

##### Node `dante_entry` (*exchange*) — [Sets Flag: `met_dante_castellano`]
- **Dante Castellano** (`act2_dante_001`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`neutral` | rate=1x | reverb=`wharf_pier_boardwalk` | sfxBefore=`foghorn_pier43_harbor_bell` | style: "Smooth, street-smart waterfront boss coiling mooring line, wry warning tone"]*  
  "Unless you're booking the 2:15 bay cruise around Alcatraz, Pier 43's loading slip is crew-only. Watch the wet planks—fog makes 'em slicker than seal skin."
- **Player Choices:**
  - `dante_open_with_cufflink`: **"Funny how a Castellano cufflink ended up next to a smashed heirloom case on Alamo Square."** -> `dante_cufflink_confrontation` [Clue Gate: `clue_trident_cufflink_crest` | Requires Items: `item_silver_trident_cufflink` | Unless Flags: `confronted_dante_cufflink`]
    - **Nancy Drew (2026 Sleuth)** (`act2_dante_002`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`wharf_pier_boardwalk` | style: "Cool, pointed detective opener, steady eye contact over harbor wind"]*  
      "Funny how a Castellano cufflink ended up next to a smashed heirloom case on Alamo Square."
  - `dante_open_with_porch_argument`: **"Julian Croft says you were arguing with Professor Hawthorne three days ago."** -> `dante_porch_argument_branch` [Requires Flags: `confronted_julian_cufflink`]
    - **Nancy Drew (2026 Sleuth)** (`act2_dante_003`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.02x | reverb=`wharf_pier_boardwalk` | style: "Direct, probing investigative tone"]*  
      "Julian Croft says you were arguing with Professor Hawthorne on her porch three days ago."
  - `dante_open_standard_checkin`: **"I'm Nancy Drew. I'm looking into the break-in at Hawthorne House—got a minute?"** -> `dante_intro_bridge`
    - **Nancy Drew (2026 Sleuth)** (`act2_dante_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`wharf_pier_boardwalk` | style: "Crisp, approachable, observant"]*  
      "I'm Nancy Drew. I'm looking into the break-in at Hawthorne House—got a minute?"

##### Node `dante_intro_bridge` (*exchange*)
- **Dante Castellano** (`act2_dante_005`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`amused` | rate=1.02x | reverb=`wharf_pier_boardwalk` | style: "Sardonic, unhurried dockside swagger with an edge of wariness"]*  
  "Another investigator? Coast Guard, harbor patrol, and now Eleanor's private talent. Say your piece quick, Nancy—the crab boats are unloading and the lunch line is already backing up past the chowder kettles."
- *-> Auto-advances to `dante_main_hub`*

##### Node `dante_main_hub` (*hub*)
- **Dante Castellano** (`act2_dante_006`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`neutral` | rate=0.99x | reverb=`wharf_pier_boardwalk` | style: "Measured, watchful, arms folded against the bay mist"]*  
  "What else is on your manifest, detective? Tide's turning and these mooring lines don't coil themselves."
- **Player Choices:**
  - `hub_dante_cufflink`: **"Show him the silver twin-trident cufflink found beside Eleanor's smashed display case."** -> `dante_cufflink_confrontation` [Clue Gate: `clue_trident_cufflink_crest` | Requires Items: `item_silver_trident_cufflink` | Unless Flags: `confronted_dante_cufflink`]
    - **Nancy Drew (2026 Sleuth)** (`act2_dante_007`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.99x | reverb=`wharf_pier_boardwalk` | sfxBefore=`sfx_notebook_pencil_jot` | style: "Firm, presenting hard physical evidence"]*  
      "Take a look at this cufflink. I found it in the glass beside Prof. Eleanor Hawthorne's pried Civil War display mount."
  - `hub_dante_porch_argument`: **"Ask why he argued with Eleanor over 19th-century tidal-tunnel surveys."** -> `dante_porch_argument_branch` [Requires Flags: `confronted_julian_cufflink`]
    - **Nancy Drew (2026 Sleuth)** (`act2_dante_008`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.01x | reverb=`wharf_pier_boardwalk` | style: "Incisive, pressing on a witness statement"]*  
      "Word at Alamo Square is you were on Eleanor's porch three days ago arguing over an old harbor chart. What were you looking for?"
  - `hub_dante_family_and_chandlery`: **"Ask about Castellano Bay Shipping's midnight runs and his locked chandlery office."** -> `dante_alibi_and_chandlery_branch`
    - **Nancy Drew (2026 Sleuth)** (`act2_dante_009`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`wharf_pier_boardwalk` | style: "Direct but fair, testing his alibi"]*  
      "Your family name comes up fast whenever missing maritime antiquities are mentioned. Where were your boats around midnight?"
  - `hub_dante_chowder_rush_chore`: **"Offer to help cover the Pier 43 Sourdough Chowder & Startup Matcha rush."** -> `dante_chowder_chore_branch` [Time: `day`]
    - **Nancy Drew (2026 Sleuth)** (`act2_dante_010`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.04x | reverb=`wharf_pier_boardwalk` | sfxBefore=`sfx_sourdough_timer_ding` | style: "Upbeat, classic game-ready resourcefulness"]*  
      "Looks like your cousin's sourdough chowder and cold-brew counter is getting slammed. Need an extra pair of hands on the line?"
  - `hub_dante_oracle_cloned_voice`: **"Tell him the 1907 Penny Arcade automaton just spoke in Prof. Eleanor Hawthorne's cloned voice."** -> `dante_cloned_voice_reaction` [Clue Gate: `clue_automaton_cloned_voice_warning`]
    - **Nancy Drew (2026 Sleuth)** (`act2_dante_011`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.02x | reverb=`wharf_pier_boardwalk` | style: "Urgent, watching closely for his reaction"]*  
      "Inside the Penny Arcade, an antique Cliff House fortune-teller just tracked my face and warned me off—in an eerie clone of Prof. Eleanor Hawthorne's voice."
  - `hub_dante_lora_and_tidal_slip`: **"Confront him with the 600V substation LoRa wiretap and the hidden boat slip under Pier 43."** -> `dante_lora_slip_confrontation` [Clue Gate: `clue_substation_lora_wiretap` | Requires Items: `item_rogue_lora_transceiver`]
    - **Nancy Drew (2026 Sleuth)** (`act2_dante_012`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.01x | reverb=`wharf_pier_boardwalk` | style: "Sharp, confronting suspect with technical and physical evidence"]*  
      "I climbed into the cable vault under the turnaround. Care to explain the hidden rowboat slip beneath your chandlery—or this 915-megahertz radio tap?"
  - `hub_dante_fort_point_ambush`: **"Mention the lock-in ambush inside Fort Point's powder magazine and the Point Lobos tide clues."** -> `dante_fort_point_followup` [Clue Gate: `clue_bastion_ring_tidal_coordinates` | Requires Flags: `escaped_fort_point_magazine`]
    - **Nancy Drew (2026 Sleuth)** (`act2_dante_013`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`wharf_pier_boardwalk` | style: "Steely, testing whether he flinches"]*  
      "Someone trailed me into Fort Point's casemates and wedged the powder-magazine grate shut right after I found the Bastion Ring."
  - `hub_dante_polite_signoff`: **"Stay out of the fog—I'll let you get back to your moorings."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act2_dante_014`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1x | reverb=`wharf_pier_boardwalk` | style: "Polite, measured sign-off"]*  
      "I'll let you get back to your moorings for now, Dante."

##### Node `dante_cufflink_confrontation` (*exchange*) — [Grants Item: `item_coco_fog_crisp_bar` | Sets Flag: `confronted_dante_cufflink`]
- **Dante Castellano** (`act2_dante_015`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`amused` | rate=0.96x | reverb=`wharf_pier_boardwalk` | style: "Freezes for half a beat, then lets out a dry, sardonic laugh"]*  
  "Look at that. You didn't even order chowder before serving the subpoena. Let me see it."
- **Dante Castellano** (`act2_dante_016`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`defensive` | rate=1.03x | reverb=`wharf_pier_boardwalk` | style: "Defensive heat under cool waterfront sarcasm, sharp emphasis on the last question"]*  
  "Sterling silver, 1998 harbor jubilee stamp. Yeah, my uncle handed two dozen of those out at a Maritime Museum dinner—half of which ended up in North Beach pawnshops ten years ago. If I broke into Professor Hawthorne's parlor, detective, why not leave my business card and Social Security number too?"
- **Nancy Drew (2026 Sleuth)** (`act2_dante_017`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1x | reverb=`wharf_pier_boardwalk` | style: "Calm, testing his composure without backing down"]*  
  "Unless you dropped it scrambling out the tradesman's alley when Eleanor woke up in the blackout."
- **Dante Castellano** (`act2_dante_018`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`determined` | rate=1.01x | reverb=`wharf_pier_boardwalk` | style: "Earnest frustration softening into dry dockside hospitality"]*  
  "I wear oilskin cuffs on night charters, not dress silver. Somebody wants the police staring at Pier 43 so they don't look toward Pacific Heights or the Marina. Here—take a Coco Fog Sourdough Crisp Bar off the counter rack on the house. Keep your blood sugar up while you figure out who's framing my family—and if you cross paths with old Otis 'Grip' Kowalski by the turntable, he practically trades wrenches for dark chocolate sourdough crunch."
- *-> Auto-advances to `dante_main_hub`*

##### Node `dante_porch_argument_branch` (*exchange*)
- **Dante Castellano** (`act2_dante_019`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`defensive` | rate=1.05x | reverb=`wharf_pier_boardwalk` | style: "Heated, immediate candor—frustrated that nobody believed him"]*  
  "Damn right I was on her porch! Someone's been spoofing Castellano Bay Shipping boat transponders in the Golden Gate shipping channel at two in the morning."
- **Dante Castellano** (`act2_dante_020`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`urgent` | rate=0.99x | reverb=`wharf_pier_boardwalk` | style: "Intense, lowering voice over the sound of gulls and harbor bells"]*  
  "Eleanor has 19th-century tidal-tunnel surveys nobody else owns—from Colonel Silas Hawthorne's harbor defense files. I asked her which old coastal coves deep enough for a thirty-foot launch don't show up on modern NOAA charts. She promised to check her cellar safe... right before somebody robbed her."
- **Nancy Drew (2026 Sleuth)** (`act2_dante_021`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`wharf_pier_boardwalk` | style: "Thoughtful, connecting tech capabilities with waterfront geography"]*  
  "How do you spoof a commercial boat transponder across the Golden Gate?"
- **Dante Castellano** (`act2_dante_022`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`suspicious` | rate=0.99x | pitch=-0.4st | reverb=`wharf_pier_boardwalk` | style: "Grim, streetwise certainty dropping half a register with quiet, fiercely genuine older-brother protectiveness on 'Rosa's UCSF medical tuition'"]*  
  "Software-defined radio. Standard marine AIS doesn't encrypt position packets—any tech kid with a directional antenna on the Marina shoreline can paint a ghost tugboat doing forty knots past Alcatraz. Dock rumor calls whoever's running the rig 'The Ferryman.' If the Coast Guard pulls our Pier 43 charter bond over those fake pings, my kid sister Rosa's UCSF medical tuition goes under with the dock."
- *-> Auto-advances to `dante_main_hub`*

##### Node `dante_alibi_and_chandlery_branch` (*exchange*)
- **Dante Castellano** (`act2_dante_023`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`defensive` | rate=1.01x | reverb=`wharf_pier_boardwalk` | style: "Bitter pride, sharp contrast between waterfront grit and Pacific Heights money"]*  
  "Seventy years ago my grandfather ran untaxed whiskey under these planks—just like Mira Bellamy's great-grandfather ran Gold Rush clippers and Barbary Coast kickbacks before moving up to Pacific Heights and rebranding as 'venture capital.' Difference is, I run legal harbor tours and Dungeness crab manifests."
- **Nancy Drew (2026 Sleuth)** (`act2_dante_024`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`wharf_pier_boardwalk` | style: "Observant, casually testing why the office is locked"]*  
  "And the Castellano Maritime Chandlery office at the end of the pier? The brass latch is deadbolted."
- **Dante Castellano** (`act2_dante_025`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`suspicious` | rate=0.97x | reverb=`wharf_pier_boardwalk` | sfxAfter=`sfx_locked_latch_rattle` | style: "Protective, guarded pause when mentioning dispatch logs"]*  
  "And deadbolted it stays. My VHF dispatch logs, Coast Guard wake charts, and White Squirrel Maritime Co. archive ledgers are in there—and with someone framing our hulls at two AM, nobody steps inside that chandlery without my say-so."
- *-> Auto-advances to `dante_main_hub`*

##### Node `dante_chowder_chore_branch` (*exchange*)
- **Dante Castellano** (`act2_dante_026`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`amused` | rate=1.05x | reverb=`wharf_pier_boardwalk` | sfxBefore=`sfx_sourdough_timer_ding` | style: "Genuine laugh, lively Fisherman's Wharf banter"]*  
  "Ha! Welcome to 2026 San Francisco, Nancy. Half the line is crabbers off the dawn boat yelling for extra-hot sourdough clam chowder, and the other half is 'Cerebral Valley' AI founders ordering half-sweet ceremonial oat-matcha cold brews with zero chives."
- **Dante Castellano** (`act2_dante_027`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`neutral` | rate=1.03x | reverb=`wharf_pier_boardwalk` | style: "Warm, brisk kitchen-captain coaching"]*  
  "Hollow and toast the sourdough boules before you ladle, keep the startup modifiers straight, and you can keep a roll of vintage Wharf silver quarters out of the tip jar—handy if you're heading into the Penny Arcade or using the coastal binoculars."
- **Player Choices:**
  - `dante_start_chowder_puzzle`: **"Tie on an apron and work the Pier 43 Chowder & Matcha Rush."** -> *[End Scene]* [Triggers Puzzle: `puzzle_14_pier43_chowder_matcha_rush` | SFX: `sfx_sourdough_timer_ding`]
    - **Nancy Drew (2026 Sleuth)** (`act2_dante_028`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.05x | reverb=`wharf_pier_boardwalk` | style: "Cheerful, rolled-up-sleeves determination"]*  
      "Point me to the sourdough toaster and the matcha whisk—let's clear those tickets."
  - `dante_defer_chowder_puzzle`: **"Hold that thought—I have one more question before jumping behind the counter."** -> `dante_main_hub`
    - **Nancy Drew (2026 Sleuth)** (`act2_dante_029`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`wharf_pier_boardwalk` | style: "Conversational pivot back to questions"]*  
      "Give me two minutes—let me ask you one more thing before the next kettle comes up."

##### Node `dante_cloned_voice_reaction` (*exchange*)
- **Dante Castellano** (`act2_dante_030`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`flustered` | rate=0.92x | pitch=-0.3st | reverb=`wharf_pier_boardwalk` | style: "Sardonic Wharf charm vanishes instantly—sharp intake of breath, voice dropping low and dead-serious"]*  
  "...Hold up. Say that again. That 1907 fortune-teller cabinet imitated Professor Hawthorne's exact voice?"
- **Nancy Drew (2026 Sleuth)** (`act2_dante_031`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1x | reverb=`wharf_pier_boardwalk` | style: "Quiet, unblinking detective precision locking onto a suspect's real emotion"]*  
  "Cadence, breath pauses, everything—Otis spotted an AI camera wired behind the mannequin's glass eye. You look like you've heard that voice too, Dante."
- **Dante Castellano** (`act2_dante_032`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`urgent` | rate=1.04x | pitch=-0.2st | reverb=`wharf_pier_boardwalk` | style: "Fierce, protective older-brother heat simmering beneath controlled waterfront grit, voice tightening on 'my sister's launch'"]*  
  "Because night before last at 1:30 AM, my kid sister's crew on the M/V Rosa del Mar got a frantic call from 'Prof. Eleanor Hawthorne' begging for an emergency pickup off Fort Point—the exact hour Eleanor was strapped to a gurney heading to St. Mary's! Say whatever you want about me, detective, nobody uses fake voices to drag my sister's launch into a felony."
- **Nancy Drew (2026 Sleuth)** (`act2_dante_033`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.03x | reverb=`wharf_pier_boardwalk` | style: "Eager forensic instinct leaning across the pier counter"]*  
  "Do you still have the recording of that 1:30 AM call?"
- **Dante Castellano** (`act2_dante_034`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`defensive` | rate=0.98x | reverb=`wharf_pier_boardwalk` | style: "Guarded, firm boundary—respectful but unyielding"]*  
  "Locked in my clipper safe where Harbor Patrol can't twist it into an indictment before I prove that cufflink on Alamo Square was planted. Bring me hard proof clearing my family's name, Nancy, and we'll talk."
- *-> Auto-advances to `dante_main_hub`*

##### Node `dante_lora_slip_confrontation` (*exchange*)
- **Dante Castellano** (`act2_dante_035`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`flustered` | rate=1.05x | reverb=`wharf_pier_boardwalk` | style: "Hushed, fierce pushback, glancing down the boardwalk"]*  
  "Keep your voice down! Every hundred-year-old pier between Broadway and Aquatic Park has a Gold Rush tidal slip underneath—they built those trapdoors in the 1870s, long before my great-grandfather stepped off the boat. Doesn't mean I splice rogue radios onto 600-volt cable car busbars!"
- **Dante Castellano** (`act2_dante_036`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`determined` | rate=1.01x | reverb=`wharf_pier_boardwalk` | style: "Sharp mariner's eye for compass bearings, vindicated edge"]*  
  "Look at the patch antenna orientation on that black LoRa module you pulled. Pier 45 is behind us—that directional gain lobe was aimed dead west across Aquatic Park toward the Marina lagoon, right where Mira Bellamy is building her Pythia AI keynote dome."
- *-> Auto-advances to `dante_main_hub`*

##### Node `dante_fort_point_followup` (*exchange*)
- **Dante Castellano** (`act2_dante_037`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`urgent` | rate=1.02x | reverb=`wharf_pier_boardwalk` | style: "Genuine alarm mixed with streetwise deduction"]*  
  "Someone barred you inside Fort Point's powder magazine? Listen to me—no Wharf skipper wanders onto Casemate Tier II without rangers swarming the courtyard. Whoever trailed you had federal Presidio keys or knew your exact clearance window."
- **Dante Castellano** (`act2_dante_038`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`neutral` | rate=0.98x | reverb=`wharf_pier_boardwalk` | style: "Seasoned bay pilot warning a newcomer about real coastal danger"]*  
  "And if those coordinates inside the ring are sending you out to Point Lobos and the Sutro Baths ruins, watch the Pacific surge. Once the ebb tide turns past Seal Rocks, that headland sea-cave fills faster than a leaky bilge."
- *-> Auto-advances to `dante_main_hub`*

#### Scene Transcript: `act2_penny_arcade_oracle_and_otis`
- **Zone:** `zone_3c_penny_arcade` (Wharf Penny Arcade — Historic Cliff House Automaton Hall) | **Era:** `2026` | **Primary Speaker:** The Golden Gate Oracle (1907 Automaton) | **Entry Node:** `oracle_arcade_entry`

##### Node `oracle_arcade_entry` (*exchange*)
- **Nancy Drew (2026 Sleuth)** (`act2_oracle_001`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.98x | reverb=`penny_arcade_wooden_hall` | style: "Hushed fascination over distant calliope music, stepping closer to beveled glass"]*  
  "Hold on... brass plate on this mahogany booth reads 'SUTRO CLIFF HOUSE ARCADE — THE GOLDEN GATE ORACLE, 1907.' That's the exact machine from the scorched Presidio archive scans."
- **Player Choices:**
  - `oracle_step_up_first_time`: **"Step up to the beveled glass before inserting a Wharf silver quarter."** -> `oracle_cloned_voice_warning` [Unless Flags: `witnessed_oracle_cloned_voice`]
    - **Nancy Drew (2026 Sleuth)** (`act2_oracle_002`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`eerie` | rate=1.03x | reverb=`penny_arcade_wooden_hall` | sfxBefore=`sfx_oracle_servo_whir` | style: "Sudden chill, voice dropping to a startled whisper"]*  
      "Wait—I haven't even dropped a quarter in the slot. Why did her porcelain head just move?"
  - `oracle_return_to_otis_hub`: **"Check back in with Otis 'Grip' Kowalski beside the fortune-teller cabinet."** -> `otis_arcade_hub` [Requires Flags: `witnessed_oracle_cloned_voice`]
    - **Nancy Drew (2026 Sleuth)** (`act2_oracle_003`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`penny_arcade_wooden_hall` | style: "Friendly, conspiratorial check-in inside the wooden arcade hall"]*  
      "Otis, got another minute by the Oracle cabinet?"
  - `oracle_step_back_exit`: **"Step back from the mahogany booth for now."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act2_oracle_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1x | reverb=`penny_arcade_wooden_hall` | style: "Thoughtful, stepping back across wooden floorboards"]*  
      "I'll come back to this cabinet in a moment."

##### Node `oracle_cloned_voice_warning` (*cinematic*) — [Unlocks Clue: `clue_automaton_cloned_voice_warning` | Sets Flags: `witnessed_oracle_cloned_voice`, `met_otis_kowalski` | SFX: `sfx_oracle_servo_whir`]
- **The Golden Gate Oracle (1907 Automaton)** (`act2_oracle_005`)  
  *[Voice/Reverb/SFX: `oracle_automaton_cloned_eleanor` | emotion=`eerie` | rate=0.9x | pitch=-0.6st | reverb=`penny_arcade_wooden_hall` | sfxBefore=`sfx_oracle_servo_whir` | style: "Chilling neural-vocoder clone of a cultured patrician alto piped through a dusty 1907 brass horn; unnatural micro-pause before her name"]*  
  "Curiosity burned the Cliff House once, Nancy... Catch the next Wayfarer Autonomous back to the airport—before the tide comes in."
- **The Golden Gate Oracle (1907 Automaton)** (`act2_oracle_006`)  
  *[Voice/Reverb/SFX: `oracle_automaton_cloned_eleanor` | emotion=`eerie` | rate=0.88x | pitch=-1.1st | reverb=`penny_arcade_wooden_hall` | sfxAfter=`sfx_oracle_servo_whir` | style: "Hollow, unblinking synthetic calm with a faint metallic phase-shimmer on 'close behind you, too' before the wooden jaw clicks shut"]*  
  "Leave Colonel Silas Hawthorne's rings to the fog... or the Gate will close behind you, too."
- **Otis 'Grip' Kowalski** (`act2_oracle_007`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`flustered` | rate=1.05x | pitch=-0.4st | reverb=`penny_arcade_wooden_hall` | sfxBefore=`sfx_floorboard_creak_02` | style: "Salty old-school San Francisco cable-car gripman stomping over with a grease rag, gravelly outrage echoing off wooden arcade rafters"]*  
  "See?! Did you just hear that?! Thing gave two Des Moines tourists heart palpitations yesterday! Forty years in the Cliff House basement that lady ran on pure 1907 brass cams and honest grease—now some 'Cerebral Valley' hoodie rat hot-glues a blinking microchip behind her left eyeball!"
- *-> Auto-advances to `otis_arcade_hub`*

##### Node `otis_arcade_hub` (*hub*)
- **Otis 'Grip' Kowalski** (`act2_oracle_008`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`neutral` | rate=0.98x | reverb=`penny_arcade_wooden_hall` | style: "Gravelly San Francisco lifer wiping brass polish off his knuckles, gruffly curious"]*  
  "Name's Otis 'Grip' Kowalski. Thirty-two years pulling grip levers on the Powell-Hyde line, and ten years keeping these 1900s Cliff House beauties oiled—until the microchips invaded. What do you make of that racket, kid?"
- **Player Choices:**
  - `arcade_explain_voice_clone`: **"That wasn't a ghost, Otis—that was a real-time AI voice clone of Professor Hawthorne."** -> `otis_arcade_ai_rant`
    - **Nancy Drew (2026 Sleuth)** (`act2_oracle_009`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`penny_arcade_wooden_hall` | style: "Crisp, analytical deduction cutting through the spooky atmosphere"]*  
      "That wasn't a ghost, Otis—that was a real-time AI voice clone of Prof. Eleanor Hawthorne, triggered by a pinhole face-tracking camera."
  - `arcade_request_hex_key`: **"Let me under the cabinet apron. Whoever wired an AI camera into a 1907 Cliff House machine is guarding something inside it."** -> `otis_grants_cabinet_hex_key` [Unless Flags: `solved_puzzle_18_hacked_oracle`]
    - **Nancy Drew (2026 Sleuth)** (`act2_oracle_010`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`penny_arcade_wooden_hall` | style: "Persuasive, respectful of antique clockwork"]*  
      "Let me under the cabinet apron. Whoever wired an AI camera into a 1907 Cliff House machine is guarding something hidden inside it."
  - `arcade_ask_1907_fire_survival`: **"Ask how 'The Golden Gate Oracle' survived the September 1907 Cliff House fire."** -> `otis_1907_history_branch` [Clue Gate: `clue_scorched_1907_archive_scans`]
    - **Nancy Drew (2026 Sleuth)** (`act2_oracle_011`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.99x | reverb=`penny_arcade_wooden_hall` | style: "Curious historian tone, watching his eyes at the mention of 1907"]*  
      "Presidio scans show an electrical drafter named Ada Vance worked on this exact cabinet on September 6, 1907—the night before the Victorian Cliff House burned down. How did it survive?"
  - `arcade_inspect_apron_with_hex_key`: **"Peek inside the Oracle's lower maintenance apron with Otis's hex key."** -> `otis_apron_recon_branch` [Requires Items: `item_otis_cabinet_hex_key`]
    - **Nancy Drew (2026 Sleuth)** (`act2_oracle_012`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`penny_arcade_wooden_hall` | sfxBefore=`sfx_brass_key_unlock` | style: "Focused, careful mechanical inspection"]*  
      "Let's crack the lower maintenance apron a quarter-inch with your hex key and see what we're up against."
  - `arcade_polite_signoff`: **"I'll leave the old clockwork in peace for now—see you out on the Wharf, Otis."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act2_oracle_013`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1x | reverb=`penny_arcade_wooden_hall` | style: "Warm, polite detective sign-off with an appreciative nod toward the vintage brasswork"]*  
      "I'll leave the clockwork in peace for now. Catch you up by the turnaround, Otis."

##### Node `otis_arcade_ai_rant` (*exchange*)
- **Otis 'Grip' Kowalski** (`act2_oracle_014`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`flustered` | rate=1.04x | reverb=`penny_arcade_wooden_hall` | style: "Blustery, classic curmudgeon rant echoing off arcade rafters"]*  
  "Speak English, kid! I know cast iron, 600-volt cable relays, and brass escapements—not whatever haunted toaster code these Marina tech founders are cooking up!"
- **Otis 'Grip' Kowalski** (`act2_oracle_015`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`suspicious` | rate=1x | reverb=`penny_arcade_wooden_hall` | style: "Suspicious grumble, tapping his wrench handle against his palm"]*  
  "Two nights ago I caught someone in a tailored blazer poking around the back of Pier 45 after closing, smelling like expensive matcha and ozone. Next morning, three Cliff House cabinets are whispering riddles AND my Powell-Hyde cable car substation starts throwing phantom voltage spikes!"
- *-> Auto-advances to `otis_arcade_hub`*

##### Node `otis_grants_cabinet_hex_key` (*exchange*) — [Grants Item: `item_otis_cabinet_hex_key` | SFX: `sfx_brass_key_unlock`]
- **Otis 'Grip' Kowalski** (`act2_oracle_016`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`amused` | rate=1x | reverb=`penny_arcade_wooden_hall` | sfxBefore=`sfx_brass_key_unlock` | style: "Gruff generosity, handing over a prized vintage brass tool"]*  
  "Take my hex key—just don't strip the 1907 worm-gears! And if you find a microchip in there, toss it in the crab boiler for me."
- **Otis 'Grip' Kowalski** (`act2_oracle_017`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`determined` | rate=0.99x | reverb=`penny_arcade_wooden_hall` | style: "Matter-of-fact mechanical briefing, pointing thumb toward Hyde Street"]*  
  "Fair warning, though: whoever rigged that board wired an electric solenoid latch onto the inner 5-cam brass vault. Every time that pinhole lens spots a face—or gets fed a wrong voice prompt—it snaps the deadbolt tighter. Plus, I've got a stalled cable car up at the Aquatic Park turntable pulling weird current right now if you want to see where they're stealing their juice."
- *-> Auto-advances to `otis_arcade_hub`*

##### Node `otis_1907_history_branch` (*exchange*)
- **Otis 'Grip' Kowalski** (`act2_oracle_018`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`defensive` | rate=0.91x | reverb=`penny_arcade_wooden_hall` | style: "Sudden quiet respect and guarded family memory, slower pace"]*  
  "...Where'd you hear Ada Vance's name? Not many folks left in San Francisco remember who drew the Sutro switchboards."
- **Otis 'Grip' Kowalski** (`act2_oracle_019`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`neutral` | rate=0.96x | reverb=`penny_arcade_wooden_hall` | style: "Nostalgic old-SF storytelling with stubborn pride in 1907 craftsmanship"]*  
  "Cliff House was closed for rewiring that first week of September 1907. Dawn of the seventh, dray movers carted six arcade cabinets up Point Lobos Road two hours before the flue fire took all eight gingerbread stories down into the surf. This Oracle bounced from Playland-at-the-Beach back to the 1970s Musee Mecanique basement, and nobody ever cracked Ada's inner 5-cam housing. Still haven't."
- *-> Auto-advances to `otis_arcade_hub`*

##### Node `otis_apron_recon_branch` (*exchange*)
- **Nancy Drew (2026 Sleuth)** (`act2_oracle_020`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`penny_arcade_wooden_hall` | sfxBefore=`sfx_oracle_servo_whir` | style: "Intrigued detective inspecting layered clockwork and circuitry"]*  
  "Look inside the apron—two centuries of engineering stacked right on top of each other. Up top is a custom neural vision PCB with an 850-nanometer infrared LED ring, and underneath is a five-spindle 1907 brass cam-gear lock."
- **Otis 'Grip' Kowalski** (`act2_oracle_021`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`urgent` | rate=1.02x | reverb=`penny_arcade_wooden_hall` | style: "Aha-moment gruffness, tracing a rogue wire with his flashlight"]*  
  "And see that braided coaxial antenna lead snaking down through the pier floorboards? That thing isn't running on wall quarters—it's talking to a hidden radio relay somewhere under my cable car turnaround!"
- *-> Auto-advances to `otis_arcade_hub`*

#### Scene Transcript: `act2_turnaround_otis_and_bell_rig`
- **Zone:** `zone_3a_cable_turnaround` (Fisherman's Wharf — Wooden Cable Car Turnaround & Gripman Kiosk) | **Era:** `2026` | **Primary Speaker:** Otis 'Grip' Kowalski | **Entry Node:** `otis_turnaround_entry`

##### Node `otis_turnaround_entry` (*exchange*)
- **Otis 'Grip' Kowalski** (`act2_otis_001`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`flustered` | rate=1.02x | reverb=`wharf_pier_boardwalk` | sfxBefore=`sfx_cable_car_bell_single` | style: "Barking over the hum of underground steel haulage cables and bay wind"]*  
  "Mind your toes around the wooden turntable, Nancy! Nine-and-a-half-mile-an-hour steel rope hums right under that slot, and between a mysterious 600-volt substation drag and those confounded Wayfarer Autonomous robotaxis stalling in the Hyde Street fog, my blood pressure's hitting boiler limit."
- *-> Auto-advances to `otis_turnaround_hub`*

##### Node `otis_turnaround_hub` (*hub*)
- **Otis 'Grip' Kowalski** (`act2_otis_002`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`neutral` | rate=0.98x | reverb=`wharf_pier_boardwalk` | style: "Leaning on a heavy oak grip-lever trainer rig, gruffly attentive"]*  
  "What do you need at the Gripman kiosk, detective? Speak up over the sheave hum."
- **Player Choices:**
  - `otis_ask_substation_hatch`: **"Ask why the iron substation manhole hatch is locked and what stalled the Powell-Hyde cable."** -> `otis_substation_explanation`
    - **Nancy Drew (2026 Sleuth)** (`act2_otis_003`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`wharf_pier_boardwalk` | style: "Keen engineering curiosity"]*  
      "You mentioned a phantom load on the Powell-Hyde line. Is it coming from that locked iron manhole hatch beside the turntable?"
  - `otis_offer_coco_fog_crisp_bar`: **"Offer Otis the Coco Fog Sourdough Crisp Bar from Pier 43."** -> `otis_accepts_crisp_bar` [Requires Items: `item_coco_fog_crisp_bar` | Unless Flags: `shared_crisp_bar_with_otis`]
    - **Nancy Drew (2026 Sleuth)** (`act2_otis_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.02x | reverb=`wharf_pier_boardwalk` | style: "Warm, playful smile offering a classic local treat"]*  
      "Rumor down at Pier 43 is a veteran Gripman never turns down a Coco Fog Sourdough Crisp Bar on a foggy shift. Care to split one?"
  - `otis_start_bell_rhythm_challenge`: **"Step up to the cotton bell-cord rig for the SF Cable Car Bell Rhythm Challenge."** -> `otis_launch_bell_puzzle` [Requires Flags: `shared_crisp_bar_with_otis` | Unless Flags: `solved_puzzle_03_cable_bell_rhythm`]
    - **Nancy Drew (2026 Sleuth)** (`act2_otis_005`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.04x | reverb=`wharf_pier_boardwalk` | sfxBefore=`sfx_cable_car_bell_double` | style: "Confident, playful determination ready for a rhythm challenge"]*  
      "Put me on the bell cord, Otis. Call out your four Gripman passing signals and let's earn that substation wrench."
  - `otis_ask_bell_charm_lore`: **"Ask about the watch-bell markings engraved around the Brass Cable Car Bell Charm."** -> `otis_bell_charm_watch_lore` [Requires Flags: `solved_puzzle_03_cable_bell_rhythm`]
    - **Nancy Drew (2026 Sleuth)** (`act2_otis_006`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`wharf_pier_boardwalk` | sfxBefore=`sfx_cable_car_bell_single` | style: "Observant, turning a brass charm over in her gloved fingers"]*  
      "This Brass Cable Car Bell Charm you handed me has Roman numerals and ship's watch-bell notches engraved around the rim. What's the story?"
  - `otis_report_lora_wiretap`: **"Show Otis the parasitic 915MHz LoRa transceiver pulled from the 600V cable vault."** -> `otis_wiretap_confrontation` [Clue Gate: `clue_substation_lora_wiretap` | Requires Items: `item_rogue_lora_transceiver` | Requires Flags: `saw_wiretap`]
    - **Nancy Drew (2026 Sleuth)** (`act2_otis_007`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | reverb=`wharf_pier_boardwalk` | style: "Vindicated, holding out the matte-black radio wiretap"]*  
      "Your hunch was dead-on, Otis. Look what was clamped onto busbar #402-DC down in the sheave vault."
  - `otis_ask_robotaxis_and_alamo_square`: **"Ask what he's seen Wayfarer Autonomous EVs doing on foggy late-night runs."** -> `otis_robotaxi_lidar_grumble`
    - **Nancy Drew (2026 Sleuth)** (`act2_otis_008`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`wharf_pier_boardwalk` | style: "Casual question probing how SF's autonomous fleet operates in fog"]*  
      "You spend a lot of late nights maintaining track slots. Do those Wayfarer Autonomous cruisers really see through heavy bay fog?"
  - `otis_polite_signoff`: **"Keep the grip tight, Otis—I'll be back shortly."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act2_otis_009`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1x | reverb=`wharf_pier_boardwalk` | style: "Warm, upbeat farewell over the steady hum of the Powell-Hyde cable sheaves"]*  
      "Keep the cable humming, Otis. I'll check back with you soon."

##### Node `otis_substation_explanation` (*exchange*)
- **Otis 'Grip' Kowalski** (`act2_otis_010`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`determined` | rate=0.98x | reverb=`wharf_pier_boardwalk` | style: "Authoritative master mechanic proud of 19th-century San Francisco engineering"]*  
  "Bingo. Twelve feet under our boots sits a pair of cast-iron deflection sheaves hauling an endless inch-and-a-quarter steel cable at 14,500 pounds of tension, alongside a 600-volt DC traction feeder."
- **Otis 'Grip' Kowalski** (`act2_otis_011`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`amused` | rate=0.97x | reverb=`wharf_pier_boardwalk` | style: "Wry, gruff hint toward both his favorite snack and his Gripman bell test"]*  
  "My sciatica won't let me climb that iron ladder today, and I don't lend my insulated T-handle substation wrench to tourists who don't know a double-clang bell clearance from a dinner triangle. Plus—my stomach's been growling since five AM."
- *-> Auto-advances to `otis_turnaround_hub`*

##### Node `otis_accepts_crisp_bar` (*exchange*) — [Consumes: `item_coco_fog_crisp_bar` | Sets Flag: `shared_crisp_bar_with_otis`]
- **Otis 'Grip' Kowalski** (`act2_otis_012`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`amused` | rate=1.01x | reverb=`wharf_pier_boardwalk` | style: "Delighted gravelly chuckle, gruff exterior melting immediately"]*  
  "Well, I'll be—a genuine Coco Fog Sourdough Crisp Bar! Sea-salt sourdough crunch and dark chocolate... kid, you just moved ahead of ninety percent of City Hall in my book."
- **Otis 'Grip' Kowalski** (`act2_otis_013`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`determined` | rate=1.03x | reverb=`wharf_pier_boardwalk` | sfxAfter=`sfx_cable_car_bell_double` | style: "Enthusiastic coach demonstrating wrist snap on the bell cord"]*  
  "Alright, deal's a deal. Before you touch a 600-volt vault hatch, prove you've got true Gripman wrist rhythm on my trainer bell—short tap for a crisp single ding, hold-and-release for the double clang, ending on the classic Union Square 'Shave and a Haircut' harbor salute!"
- *-> Auto-advances to `otis_turnaround_hub`*

##### Node `otis_launch_bell_puzzle` (*exchange*) — [Triggers Puzzle: `puzzle_03_cable_car_bell_rhythm` | SFX: `sfx_cable_car_bell_single`]
- **Otis 'Grip' Kowalski** (`act2_otis_014`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`urgent` | rate=1.03x | reverb=`wharf_pier_boardwalk` | sfxBefore=`sfx_cable_car_bell_single` | style: "Energetic contest-judge bark followed by a dead-serious high-voltage safety warning"]*  
  "Eyes on the brass pendulum, ears on the cadence! Nail all four passing signals, and my insulated substation wrench—plus a champion's Brass Cable Car Bell Charm—are yours. And remember down below: isolate the feeder relays BEFORE you pull the main 600-volt knife switch!"
- *-> [Scene Complete]*

##### Node `otis_bell_charm_watch_lore` (*exchange*) — [Grants Items: `item_otis_substation_wrench`, `item_brass_bell_charm` | Sets Flag: `passage_3e_wharf_sheave_vault_open`]
- **Otis 'Grip' Kowalski** (`act2_otis_015`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`amused` | rate=0.97x | reverb=`wharf_pier_boardwalk` | sfxBefore=`sfx_cable_car_bell_single` | style: "Warm, lore-rich San Francisco maritime pride"]*  
  "Old waterfront Gripman tradition! Half the original 1880s cable-car gripmen were retired Gold Rush clipper sailors. On a four-hour ship's watch, every half-hour strikes one bell—so Six Bells of the Middle Watch is three AM, Four Bells of the Forenoon is ten AM. Hang onto that Brass Cable Car Bell Charm; nautical locks around this port still speak bell-time."
- *-> Auto-advances to `otis_turnaround_hub`*

##### Node `otis_wiretap_confrontation` (*exchange*)
- **Otis 'Grip' Kowalski** (`act2_otis_016`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`flustered` | rate=1.05x | reverb=`wharf_pier_boardwalk` | sfxBefore=`sfx_electric_arc_buzz` | style: "Explosive mechanical indignation, squinting at the matte-black transceiver"]*  
  "Son of a sea biscuit—spliced straight onto my #402-DC traction bus! Look at the stencil on the heat-sink: 915-megahertz LoRa mesh relay, encrypted uplink. Somebody turned city cable-car power into a pirate cell tower feeding those Penny Arcade automatons!"
- **Nancy Drew (2026 Sleuth)** (`act2_otis_017`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1x | reverb=`wharf_pier_boardwalk` | style: "Low, conspiratorial observation"]*  
  "And the vault doesn't end at the concrete wall—there's an 1850s tidal boat slip under Pier 43 with a rope ladder leading up to a trapdoor beneath Castellano's chandlery."
- **Otis 'Grip' Kowalski** (`act2_otis_018`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`determined` | rate=0.99x | reverb=`wharf_pier_boardwalk` | style: "Gruff fairness—distinguishing old-school Wharf secrets from high-tech Marina sabotage"]*  
  "Old Shanghaiing slip from the Barbary Coast days! Dante uses that harbor fog-bell code at night when crab boats drop off private manifests—but mark my words, kid, Dante couldn't solder a neural mesh transceiver if his life depended on it. That hardware smells like Marina venture money."
- *-> Auto-advances to `otis_turnaround_hub`*

##### Node `otis_robotaxi_lidar_grumble` (*exchange*)
- **Otis 'Grip' Kowalski** (`act2_otis_019`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`amused` | rate=1x | reverb=`wharf_pier_boardwalk` | style: "Grudging respect for laser engineering mixed with classic driver grumbling"]*  
  "Oh, they see through fog alright! Those spinning hockey-puck domes on top of every Wayfarer Autonomous roof shoot invisible infrared laser beams three hundred and sixty degrees—even when pea-soup mist blinds regular street cameras. Annoying as heck on the rails, though I reckon a lawyer with a subpoena could pull a mighty interesting 3D replay out of 'em."
- *-> Auto-advances to `otis_turnaround_hub`*

#### Scene Transcript: `act2_fort_point_powder_magazine_ambush`
- **Zone:** `zone_4b_powder_magazine` (Fort Point — Casemate Tier II & Powder Magazine) | **Era:** `2026` | **Primary Speaker:** Nancy Drew (2026 Sleuth) | **Entry Node:** `magazine_ambush_entry`

##### Node `magazine_ambush_entry` (*exchange*)
- **Nancy Drew (2026 Sleuth)** (`act2_fort_018`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.09x | pitch=+0.4st | reverb=`fort_point_brick_casemate` | sfxAfter=`sfx_munition_grate_slam` | style: "Startled breath turning into an urgent shout across echoing Civil War masonry, cut off mid-syllable by slamming iron"]*  
  "Hey—who's out there by the munition arch?! Wait—hold that grate—!"
- **Player Choices:**
  - `magazine_rattle_bars_and_gather_kit`: **"Test the wedged iron munition grate and search the magazine benches for leverage tools."** -> `magazine_assemble_rig_and_escape` [Requires Items: `item_artifact_bastion_ring` | Unless Flags: `escaped_fort_point_magazine`]
    - **Nancy Drew (2026 Sleuth)** (`act2_fort_019`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.03x | reverb=`fort_point_brick_casemate` | sfxBefore=`sfx_locked_latch_rattle` | style: "Iconic 'It's locked.' beat as iron bars rattle, brief breath pause, then cool-headed detective resolve under ambush pressure"]*  
      "It's locked. Somebody just wedged the outer iron drop-bar across the hasp—and seven feet of Civil War brick kills almost all my cell signal!"
  - `magazine_step_back_unconditional`: **"Keep moving carefully through Casemate Tier II."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act2_fort_021`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=0.99x | reverb=`fort_point_brick_casemate` | style: "Low, vigilant hush while listening for footsteps along the damp brick casemate"]*  
      "Eyes open around these blind brick corners."

##### Node `magazine_assemble_rig_and_escape` (*monologue*) — [Grants Item: `item_civil_war_ramrod_hook_kit` | Sets Flag: `trapped_in_fort_point_magazine` | Triggers Puzzle: `puzzle_10_powder_magazine_escape`]
- **Nancy Drew (2026 Sleuth)** (`act2_fort_022`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`fort_point_brick_casemate` | style: "Classic sleuth self-coaching under pressure, scanning the room fast"]*  
  "Okay, think like an 1864 ordnance engineer, Nancy. There's an open brick ventilation embrasure above the grate and an iron ringbolt in the outer arch."
- **Nancy Drew (2026 Sleuth)** (`act2_fort_023`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | reverb=`fort_point_brick_casemate` | style: "Low, methodical inventory under lock-in pressure, thoughtful pause at '...' before firm, resourceful resolve on 'lift that outer bar myself!'"]*  
  "A wooden sponge-ramrod, an iron block-and-tackle hook, copper percussion-cap wire, and a heavy canister shot on the cartridge bench... If I thread a counterweight rig cleanly without dropping the canister, I can lift that outer bar myself!"
- *-> [Scene Complete]*

#### Scene Transcript: `act2_presidio_tessa_fort_point_followup`
- **Zone:** `zone_2a_military_archive` (The Presidio — Golden Gate Military Archive & Reading Room) | **Era:** `2026` | **Primary Speaker:** Dr. Tessa Sterling | **Entry Node:** `tessa_act2_hub`

##### Node `tessa_act2_hub` (*hub*)
- **Dr. Tessa Sterling** (`act2_tessa_001`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`neutral` | rate=1.03x | reverb=`presidio_archive_hall` | style: "Crisp, hyper-organized museum curator peering over reading glasses, coolly impatient"]*  
  "Back from the headlands already, Nancy? Please don't drip salt mist onto the 1864 muster rolls—federal conservation humidity stays at forty-five percent in this room."
- **Player Choices:**
  - `tessa_confront_magazine_ambush`: **"Confront Dr. Tessa Sterling about being locked inside Fort Point's Tier II powder magazine."** -> `tessa_magazine_deflection` [Requires Flags: `escaped_fort_point_magazine`]
    - **Nancy Drew (2026 Sleuth)** (`act2_tessa_002`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=0.99x | reverb=`presidio_archive_hall` | style: "Measured, razor-sharp confrontation watching every micro-expression without revealing how the latch was barred"]*  
      "Funny thing happened on Casemate Tier II, Dr. Sterling. Someone followed me past your curatorial barrier and locked me inside the powder magazine."
  - `tessa_confront_oracle_voice_clone`: **"Ask how Prof. Eleanor Hawthorne's cloned voice ended up inside a 1907 Cliff House machine scanned by Pythia AI."** -> `tessa_pythia_deflection` [Clue Gate: `clue_automaton_cloned_voice_warning`, `clue_scorched_1907_archive_scans`]
    - **Nancy Drew (2026 Sleuth)** (`act2_tessa_003`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | reverb=`presidio_archive_hall` | style: "Direct, linking Presidio's contractor straight to the Wharf threat"]*  
      "Remember those scorched 1907 Cliff House fragments Pythia AI processed for you? Today 'The Golden Gate Oracle' at the Penny Arcade tracked my face and threatened me in Prof. Eleanor Hawthorne's synthesized voice."
  - `tessa_ask_battery_azimuth_plaque`: **"Ask about the 312 deg NW / +7.5 deg ordnance table on the Presidio Battery Overlook."** -> `tessa_azimuth_dismissal` [Clue Gate: `clue_battery_azimuth_plaque`]
    - **Nancy Drew (2026 Sleuth)** (`act2_tessa_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`presidio_archive_hall` | style: "Polite academic challenge backed by hard field data"]*  
      "Out on the Battery Overlook, an 1864 Signal Corps plaque lists a 312-degree traverse and plus-7.5-degree elevation labeled 'BASTION SOUTH TIER.' Still sure Colonel Silas Hawthorne's Triad is just folklore?"
  - `tessa_confront_lora_marina_link`: **"Mention the rogue 915MHz LoRa relay pointing from the Wharf substation toward the Marina."** -> `tessa_lora_brushoff` [Clue Gate: `clue_substation_lora_wiretap`]
    - **Nancy Drew (2026 Sleuth)** (`act2_tessa_005`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.01x | reverb=`presidio_archive_hall` | style: "Probing whether she cracks when her tech partner's turf is named"]*  
      "Somebody spliced an encrypted radio uplink into the Wharf cable-car vault aimed straight toward the Palace of Fine Arts lagoon—where your contractor Mira Bellamy is staging her keynote."
  - `tessa_act2_polite_signoff`: **"I'll let you get back to your cataloging, Dr. Sterling."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act2_tessa_006`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1x | reverb=`presidio_archive_hall` | style: "Crisp, polite professional exit"]*  
      "I'll let you get back to your cataloging, Dr. Sterling."

##### Node `tessa_magazine_deflection` (*exchange*)
- **Dr. Tessa Sterling** (`act2_tessa_007`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`defensive` | rate=1.05x | pitch=+0.2st | reverb=`presidio_archive_hall` | style: "Too-quick unguarded blurt naming the wedged outer drop-bar, sharp breath-catch on '—I mean,', snapping back into brisk curatorial authority"]*  
  "Wedged the outer wrought-iron drop-bar? Don't be melodramatic, Nancy—I mean, those 1861 munition hinges sag three-eighths of an inch whenever sea gusts funnel down the courtyard. One heavy draft slams the grate and drops the exterior bar by gravity."
- **Nancy Drew (2026 Sleuth)** (`act2_tessa_008`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1x | reverb=`presidio_archive_hall` | style: "Unblinking follow-up catching the flaw in her excuse"]*  
  "Gravity doesn't sprint down granite stairs when it hears me rattle the latch. Who else checked out a Casemate Tier II pass today?"
- **Dr. Tessa Sterling** (`act2_tessa_009`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`flustered` | rate=1.02x | reverb=`presidio_archive_hall` | sfxAfter=`sfx_telegraph_paper_rustle` | style: "Icy composure, smoothly redirecting blame back onto Fisherman's Wharf"]*  
  "Nobody on my ledger—though Pier 43 charter crews have been caught hopping the seawall chain twice this month. If Dante Castellano is shadowing you through federal monuments, take it to the Park Police instead of tracking brick dust across my reading room."
- *-> Auto-advances to `tessa_act2_hub`*

##### Node `tessa_pythia_deflection` (*exchange*)
- **Dr. Tessa Sterling** (`act2_tessa_010`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`defensive` | rate=1.04x | reverb=`presidio_archive_hall` | style: "Rehearsed bureaucratic precision, slightly too quick to mention the endowment"]*  
  "The Presidio Trust hired Pythia AI strictly for multispectral handwriting recovery on 1906 and 1907 fire fragments—at zero cost to our stretched endowment, I might add. What Mira Bellamy or some Wharf carnival prankster does with synthetic audio models has nothing to do with this archive."
- *-> Auto-advances to `tessa_act2_hub`*

##### Node `tessa_azimuth_dismissal` (*exchange*)
- **Dr. Tessa Sterling** (`act2_tessa_011`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`amused` | rate=1.01x | reverb=`presidio_archive_hall` | style: "Dry academic condescension, neatly stacking folders on her mahogany desk"]*  
  "312 degrees Northwest is simply the standard bore-sight calibration benchmark across the Golden Gate channel, Nancy. Every amateur treasure hunter mistakes routine Civil War artillery surveying for secret Gold Rush vaults."
- *-> Auto-advances to `tessa_act2_hub`*

##### Node `tessa_lora_brushoff` (*exchange*)
- **Dr. Tessa Sterling** (`act2_tessa_012`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`neutral` | rate=1.01x | pitch=-0.2st | reverb=`presidio_archive_hall` | style: "Dry, razor-edged curatorial disdain toward Silicon Valley vendors, clipped pause after 'perimeter fence'"]*  
  "Half the Marina District is packed with robotics founders chasing Series B headlines before Mira's showcase tomorrow night. Pythia AI's archive grant covered charred 1907 paper—once a private vendor delivers the readout, their clearance ends at the perimeter fence. Ask Mira Bellamy about her radio permits yourself after dark."
- *-> Auto-advances to `tessa_act2_hub`*

### Act 2 Environmental Inspection Bark Highlights (36 Total in Act 2)

- **`act2_bark_battery_carriage_bolts`** (`zone_2b_battery_overlook` • hotspot `hotspot_2b_disappearing_carriage_bolts` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_battery_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.99x | reverb=`coastal_open_air_fog` | style: "Curious historical observation in windswept coastal mist"]*  
    "Iron anchor bolts from an 1890s Buffington-Crozier disappearing gun carriage—built right over Colonel Silas Hawthorne's older Civil War earthworks."
- **`act2_bark_battery_azimuth_plaque`** (`zone_2b_battery_overlook` • hotspot `hotspot_2b_army_azimuth_plaque` • era `2026`) [Unlocks Clue: `clue_battery_azimuth_plaque` | SFX: `sfx_notebook_pencil_jot`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_battery_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`coastal_open_air_fog` | sfxBefore=`sfx_notebook_pencil_jot` | style: "Crisp note-taking tone over distant surf"]*  
    "Hmm... look at that. Brass Signal Corps table: 312 degrees Northwest traverse, plus 7.5 degrees elevation, calibrated to the Golden Gate foghorn intervals."
- **`act2_bark_battery_eucalyptus_fog`** (`zone_2b_battery_overlook` • hotspot `hotspot_2b_eucalyptus_windbreak` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_battery_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.97x | reverb=`coastal_open_air_fog` | sfxBefore=`foghorn_gg_south_tower` | style: "Reflective sensory observation, lingering slightly on the foghorn echo"]*  
    "Blue-gum eucalyptus dripping with salt fog, and that deep B-flat South Tower horn booming right below the bluff—you couldn't mistake the acoustics up here anywhere else on the Bay."
- **`act2_bark_turnaround_turntable`** (`zone_3a_cable_turnaround` • hotspot `hotspot_3a_powell_hyde_turntable` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_turnaround_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1x | reverb=`wharf_pier_boardwalk` | sfxBefore=`sfx_cable_car_bell_single` | style: "Warm appreciation for living San Francisco history"]*  
    "Since 1873, gripmen and conductors have spun twelve-ton wooden cable cars around by hand on this Douglas-fir turntable above Aquatic Park."
- **`act2_bark_turnaround_pine_brake_blocks`** (`zone_3a_cable_turnaround` • hotspot `hotspot_3a_grip_workbench` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_turnaround_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`wharf_pier_boardwalk` | style: "Delighted engineering geek-out"]*  
    "Smells like machine oil and toasted Monterey pine—cable cars press soft pine blocks straight onto the steel rails to stop on Hyde Street's twenty-one-percent grade!"
- **`act2_bark_turnaround_locked_manhole`** (`zone_3a_cable_turnaround` • hotspot `hotspot_3a_substation_manhole_hatch` • era `2026`) [Unless Flags: `passage_3e_wharf_sheave_vault_open`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_turnaround_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`wharf_pier_boardwalk` | sfxBefore=`sfx_locked_latch_rattle` | style: "Classic sleuth locked-hatch cadence with a tug on heavy cast iron"]*  
    "It's locked. Heavy pentagonal traction bolt—I need the right key—or a very clever mechanism—to open this."
- **`act2_bark_turnaround_bell_charm_display`** (`zone_3a_cable_turnaround` • hotspot `hotspot_3a_bell_contest_plaque` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_turnaround_004`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1x | reverb=`wharf_pier_boardwalk` | sfxAfter=`sfx_cable_car_bell_double` | style: "Impressed smile reading a weathered brass trophy plaque"]*  
    "Three-time Union Square Bell Ringing Champion: Otis 'Grip' Kowalski. Look at the prize case—a gleaming Brass Cable Car Bell Charm stamped with ship's watch-bell tallies."
- **`act2_bark_turnaround_wayfarer_stall`** (`zone_3a_cable_turnaround` • hotspot `hotspot_3a_hyde_street_crossing` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_turnaround_005`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`wharf_pier_boardwalk` | style: "Observant contrast between 1873 rails and 2026 autonomous tech"]*  
    "Another silent white Wayfarer Autonomous EV gliding past the cable-car slot, roof LiDAR dome spinning ninety miles a minute through the mist."
- **`act2_bark_wharf_sea_lions`** (`zone_3b_pier43_boardwalk` • hotspot `hotspot_3b_sea_lion_floats` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_wharf_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.01x | reverb=`wharf_pier_boardwalk` | style: "Warm, lighthearted grin looking out across the harbor slips"]*  
    "Listen to the Pier 39 sea lions barking their heads off over a sunny corner of the wooden float—loudest neighborhood watch on the waterfront."
- **`act2_bark_wharf_sourdough_timers`** (`zone_3b_pier43_boardwalk` • hotspot `hotspot_3b_sourdough_oven_timer` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_wharf_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.03x | reverb=`wharf_pier_boardwalk` | sfxBefore=`sfx_sourdough_timer_ding` | style: "Cheerful foodie enthusiasm over steaming bread and chowder"]*  
    "Crusty San Francisco sourdough boules coming straight out of the deck oven, and two brass kitchen timers dinging nonstop—no wonder Bea begged me to ship a loaf home to Riverview!"
- **`act2_bark_wharf_startup_matcha_tickets`** (`zone_3b_pier43_boardwalk` • hotspot `hotspot_3b_matcha_order_rail` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_wharf_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.02x | reverb=`wharf_pier_boardwalk` | style: "Wry, amused chuckle reading contrasting Wharf lunch tickets"]*  
    "Ticket #14: 'Double-ladle clam chowder in an extra-dark sourdough boule, splash of hot sauce.' Ticket #15: 'Ceremonial Uji oat-matcha nitro cold-brew, thirty-seven degrees, zero chives.' Only in San Francisco."
- **`act2_bark_wharf_coco_fog_snack_rack`** (`zone_3b_pier43_boardwalk` • hotspot `hotspot_3b_souvenir_snack_rack` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_wharf_004`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.01x | reverb=`wharf_pier_boardwalk` | style: "Warm, appreciative sweet-tooth grin inspecting a waterfront candy rack, dry chuckle on 'Classic Gripman fuel'"]*  
    "A whole display of Coco Fog Sourdough Crisp Bars—dark chocolate, flaky Pacific sea salt, and toasted sourdough crunch. Classic Gripman fuel."
- **`act2_bark_wharf_temp_worker_note`** (`zone_3b_pier43_boardwalk` • hotspot `hotspot_3b_staff_corkboard` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_wharf_005`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.04x | reverb=`wharf_pier_boardwalk` | style: "Delighted laugh reading a chaotic boardwalk help-wanted note, crisp comedic timing on 'Help wanted immediately!'"]*  
    "Pinned behind the register: 'Urgent—temp barista Sammy Moon quit mid-shift to audition a sea-lion jug band at Ghirardelli Square. Help wanted immediately!'"
- **`act2_bark_wharf_harbor_telescope`** (`zone_3b_pier43_boardwalk` • hotspot `hotspot_3b_alcatraz_telescope` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_wharf_006`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.97x | reverb=`wharf_pier_boardwalk` | sfxBefore=`foghorn_alcatraz_north` | style: "Quiet, ominous foreshadowing peering toward the Rock through mist"]*  
    "One mile straight across the whitecaps sits Alcatraz Island—and buried underneath that concrete cellhouse is the original 1859 Civil War brick Citadel Colonel Silas Hawthorne fortified."
- **`act2_bark_wharf_fog_bell_post`** (`zone_3b_pier43_boardwalk` • hotspot `hotspot_3b_pier43_fog_bell` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_wharf_007`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`wharf_pier_boardwalk` | style: "Sharp detective observation filing away a puzzle detail"]*  
    "An old bronze harbor delivery bell mounted at the end of Pier 43—its iron clapper has been unhooked so daytime tourists can't ring false dock signals."
- **`act2_bark_wharf_white_squirrel_crate`** (`zone_3b_pier43_boardwalk` • hotspot `hotspot_3b_vintage_shipping_crate` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_wharf_008`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`wharf_pier_boardwalk` | style: "Warm maritime nostalgia tracing stenciled cedar lettering, slight pause before 'That charter mark'"]*  
    "Weathered cedar cargo crate stenciled 'White Squirrel Maritime Co. — Pier 43, San Francisco.' That charter mark goes all the way back to the Clipper Ship era."
- **`act2_bark_arcade_calliope`** (`zone_3c_penny_arcade` • hotspot `hotspot_3c_steam_calliope` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_arcade_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.98x | reverb=`penny_arcade_wooden_hall` | style: "Wistful, slightly eerie tone inside an echoing wooden arcade"]*  
    "A 1903 perforated-paper-roll calliope wheezing waltzes from the old Cliff House promenade—half charming carnival, half ghost ship."
- **`act2_bark_arcade_mutoscope_reel`** (`zone_3c_penny_arcade` • hotspot `hotspot_3c_cliff_house_mutoscope` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_arcade_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`penny_arcade_wooden_hall` | sfxBefore=`sfx_coin_slot_clink` | style: "Fascinated, peering into a brass flip-card viewer"]*  
    "Hand-cranked flip-card mutoscope labeled 'SEAL ROCKS & SUTRO BATHS, 1905.' Look at the eight-story Victorian gingerbread towers that stood on Lands End before the 1907 fire!"
- **`act2_bark_arcade_oracle_pinhole_eye`** (`zone_3c_penny_arcade` • hotspot `hotspot_3c_oracle_glass_eye` • era `2026`) [Requires Flags: `witnessed_oracle_cloned_voice`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_arcade_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`eerie` | rate=0.99x | reverb=`penny_arcade_wooden_hall` | sfxBefore=`sfx_oracle_servo_whir` | style: "Hushed, analytical inspection of a creepy retrofitted mannequin"]*  
    "Right behind her painted left iris is a tiny 850-nanometer infrared camera lens. Until I bounce that beam back into itself with an optical prism AND learn Ada Vance's 1907 five-cam code, the inner vault stays deadbolted."
- **`act2_bark_arcade_spliced_conduit`** (`zone_3c_penny_arcade` • hotspot `hotspot_3c_floorboard_coax_cable` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_arcade_004`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1x | reverb=`penny_arcade_wooden_hall` | style: "Suspicious, crouching beside the arcade baseboard"]*  
    "Modern matte-black coaxial shielding tucked right behind 1900s cloth lamp cord—someone drilled straight down through the Pier 45 planks toward the cable-car vault."
- **`act2_bark_chandlery_locked_door`** (`zone_3d_chandlery_office` • hotspot `hotspot_3d_chandlery_brass_deadbolt` • era `2026`) [Unless Flags: `snoop_dante_fog_bell_active`, `snooped_dante_chandlery_office`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_wharf_009`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_locked_latch_rattle` | style: "Low, cautious sleuth whisper testing a heavy ship-brass deadbolt"]*  
    "It's locked. Better not mess with that while someone's watching. Dante has a clear sightline to this door from the Pier 43 slip during the day."
- **`act2_bark_chandlery_porthole_peek`** (`zone_3d_chandlery_office` • hotspot `hotspot_3d_frosted_porthole_window` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_wharf_010`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.99x | reverb=`victorian_wood_parlor` | style: "Intrigued, cupping hands to peer through salted glass"]*  
    "Through the frosted brass porthole I can just make out a backlit San Francisco Bay AIS chart table and an oil painting of an 1850s clipper ship."
- **`act2_bark_vault_spinning_sheaves`** (`zone_3e_cable_sheave_vault` • hotspot `hotspot_3e_twelve_foot_sheaves` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_vault_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`underground_cable_vault` | style: "Elevated voice over subterranean machinery hum, impressed and alert"]*  
    "Two twelve-foot cast-iron sheaves redirecting miles of braided steel cable back uphill toward Nob Hill—14,500 pounds of pure mechanical tension!"
- **`act2_bark_vault_live_busbar_warning`** (`zone_3e_cable_sheave_vault` • hotspot `hotspot_3e_600v_busbar_cage` • era `2026`) [Unless Flags: `solved_puzzle_02_substation_sheave`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_vault_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.03x | reverb=`underground_cable_vault` | sfxBefore=`sfx_electric_arc_buzz` | style: "Urgent self-warning with high-voltage respect"]*  
    "Danger: 600 Volts DC Traction Bus. Pulling that main copper knife switch before tripping the auxiliary feeder relays would draw an electric arc bright enough to weld my wrench!"
- **`act2_bark_vault_lora_node`** (`zone_3e_cable_sheave_vault` • hotspot `hotspot_3e_parasitic_lora_tap` • era `2026`) [Requires Flags: `solved_puzzle_02_substation_sheave`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_vault_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`underground_cable_vault` | style: "Sharp forensic certainty inside the vault"]*  
    "Custom 915-megahertz LoRa mesh relay—same clean matte-black solder mask as Silicon Valley hardware prototypes, aimed straight toward the Marina."
- **`act2_bark_vault_shanghai_trapdoor`** (`zone_3e_cable_sheave_vault` • hotspot `hotspot_3e_tidal_slip_trapdoor` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_vault_004`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`underground_cable_vault` | style: "Hushed, thrilled secret-passage discovery over lapping bay water"]*  
    "An 1850s tidal rowboat mooring tucked between redwood pilings, with iron rungs climbing straight to a bolted trapdoor under Castellano's chandlery floor!"
- **`act2_bark_fort_sally_port_gates`** (`zone_4a_fort_courtyard` • hotspot `hotspot_4a_oak_sally_port` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_fort_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.98x | reverb=`fort_point_brick_casemate` | style: "Reverent historical tone inside a stone sally port"]*  
    "Iron-studded white oak sally port doors built between 1853 and 1861 to guard Gold Rush San Francisco—the only Civil War masonry fort west of the Mississippi."
- **`act2_bark_fort_stacked_cannonballs`** (`zone_4a_fort_courtyard` • hotspot `hotspot_4a_cannonball_pyramid` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_fort_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1x | reverb=`fort_point_brick_casemate` | style: "Affectionate smile thinking of her partner's artillery trivia"]*  
    "Hundred-and-twenty-eight-pound solid cast-iron Columbiad shot stacked on a brass monkey ring—Nate could talk for an hour about Civil War smoothbore ballistics."
- **`act2_bark_fort_bridge_arch_overhead`** (`zone_4a_fort_courtyard` • hotspot `hotspot_4a_overhead_bridge_arch` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_fort_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.98x | reverb=`fort_point_brick_casemate` | style: "Looking straight up into swirling fog and International Orange girders"]*  
    "Chief Engineer Joseph Strauss redesigned the Golden Gate Bridge in the 1930s with this giant steel arch just to save Fort Point's brick masonry underneath."
- **`act2_bark_fort_saltpetre_arches`** (`zone_4b_powder_magazine` • hotspot `hotspot_4b_saltpetre_brickwork` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_fort_004`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`eerie` | rate=0.97x | reverb=`fort_point_brick_casemate` | style: "Quiet, atmospheric shiver in damp vaulted masonry"]*  
    "White saltpetre crystals weeping out of seven-foot-thick Civil War brick arches—chilly enough to see my breath even at noon."
- **`act2_bark_fort_copper_magazine_rules`** (`zone_4b_powder_magazine` • hotspot `hotspot_4b_copper_powder_bench` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_fort_005`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`fort_point_brick_casemate` | style: "Focused inspection of antique ordnance benches"]*  
    "Every hinge, hoop, and fuze wire inside this powder magazine was forged from non-sparking copper and bronze so a stray boot nail wouldn't ignite forty tons of black powder."
- **`act2_bark_fort_wedged_munition_grate`** (`zone_4b_powder_magazine` • hotspot `hotspot_4b_iron_munition_grate` • era `2026`) [Requires Flags: `trapped_in_fort_point_magazine`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_fort_006`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.03x | reverb=`fort_point_brick_casemate` | sfxBefore=`sfx_locked_latch_rattle` | style: "Urgent, determined problem-solving behind locked iron bars"]*  
    "It's locked. Wrought-iron bar wedged tight on the outside—I'll have to angle a ramrod-and-pulley rig through the upper ventilation embrasure to lift it."
- **`act2_bark_fort_columbiad_cannon`** (`zone_4c_barbette_roof` • hotspot `hotspot_4c_ten_inch_columbiad` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_fort_007`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`coastal_open_air_fog` | sfxBefore=`sfx_cannon_traverse_crank` | style: "Hands-on tactile admiration over wind and surf"]*  
    "Fifteen thousand pounds of cast-iron ten-inch Rodman Columbiad cannon, stamped 'FORT PITT FOUNDRY 1861'—still rolling smoothly on its eccentric iron traverse wheels."
- **`act2_bark_fort_vernier_traverse_rail`** (`zone_4c_barbette_roof` • hotspot `hotspot_4c_iron_traverse_arc` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_fort_008`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.99x | reverb=`coastal_open_air_fog` | style: "Observant close-up cadence, crisp note of discovery over salt wind as she traces chiseled degree notches"]*  
    "Faint degree notches are chiseled directly into the curved granite traverse circle beneath the iron rail—built for pinpoint harbor defense."
- **`act2_bark_fort_counterscarp_drain`** (`zone_4d_counterscarp_gallery` • hotspot `hotspot_4d_harbor_mine_conduit` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_fort_009`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`fort_point_brick_casemate` | style: "Hushed historical eureka inside a narrow hidden brick gallery"]*  
    "Gutta-percha insulated copper cable brackets from 1864! Colonel Silas Hawthorne tested his experimental electromagnetic harbor mines right through this sea-wall gallery."
- **`act2_bark_fort_counterscarp_niche`** (`zone_4d_counterscarp_gallery` • hotspot `hotspot_4d_triad_ring_pedestal` • era `2026`) [Requires Items: `item_artifact_bastion_ring`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act2_fort_010`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.99x | reverb=`fort_point_brick_casemate` | style: "Resolute detective summing up the trail ahead"]*  
    "One Triad ring recovered, two still hidden across San Francisco—and the Bastion Ring's low-tide bearing points straight to Adolph Sutro's sea-cave at Point Lobos."

---
## 5. Act III — The Night the Cliff Burned (Lands End, Sept 6, 1907 Throwback & 905nm LiDAR)

Guided by coordinates etched inside the Bastion Ring—and interrupted at Lands End by Dr. Tessa Sterling's live speakerphone call where she slips while reading off a `manual 1934 cell-detention key` rack tag—Nancy Drew drains the 1896 Sutro Baths tidal catch-basins below `1.5 ft` to enter the Point Lobos basalt sea-cave and open Ada Vance's copper dispatch chest. Looking through the brass stereoscope launches the playable **September 6, 1907** flashback inside the eight-story Victorian Cliff House château on the eve of its historic fire: as Ada Vance, the player balances twin 115V Edison bipolar dynamos, sights Captain Forsyth's Revenue Cutter *Bear* through the turret Camera Obscura (`258° WSW`), and locks the **Sea-Cliff Ring** inside *The Golden Gate Oracle*'s five-cam escapement (`17-11-23-13-19`). Returning to 2026, Nancy Drew extracts the ring and Edge-AI module `#PY-EDGE-09` from the arcade cabinet and reconstructs Wayfarer Autonomous's subpoenaed `905 nm` LiDAR point cloud—proving Presidio Motor Pool SUV `#PRES-04` staged the cufflink at `00:04:18 AM`.

### Act 3 Dialogue Tree & DAG Continuity Index

| Tree ID | Era | Zone | Primary Speaker | Nodes / Lines | Clue Gates | Unlocks Clues / Flags / Puzzles |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- |
| `act3_lands_end_terrace_discovery` | `2026` | `zone_5a1_lands_end_terrace` | Nancy Drew (2026 Sleuth) | 5 / 13 | `clue_sutro_1896_tide_table` | Flag:`used_lands_end_coin_binoculars` |
| `act3_sutro_baths_sluice_sequence` | `2026` | `zone_5a2_sutro_baths_ruins` | Nancy Drew (2026 Sleuth) | 3 / 6 | — | — |
| `act3_sea_cave_stereoscope_transition` | `2026` | `zone_5a3_basalt_sea_cave` | Nancy Drew (2026 Sleuth) | 5 / 12 | `clue_ada_vance_1907_diary`, `clue_1907_oracle_cam_tooth_ratios` | Flag:`opened_sea_cave_copper_chest`, Flag:`act3_1907_started`, Flag:`era_is_1907` |
| `act3_1907_parlor_arrival_and_plan` | `1907` | `zone_5b1_1907_ocean_parlor` | Ada Vance (1907 Sleuth) | 5 / 13 | — | Item:`item_1907_commutator_brush_set` |
| `act3_1907_edison_dynamo_gallery` | `1907` | `zone_5b3_1907_edison_dynamo` | Ada Vance (1907 Sleuth) | 3 / 6 | — | Puzzle:`puzzle_04_1907_edison_dynamo_balancer`, Item:`item_1907_meniscus_lens` |
| `act3_1907_camera_obscura_tower` | `1907` | `zone_5b2_1907_camera_obscura` | Ada Vance (1907 Sleuth) | 3 / 7 | `clue_1907_cutter_semaphore_coords` | Puzzle:`puzzle_11_1907_camera_obscura_alignment`, Item:`item_1907_sea_cliff_ring` |
| `act3_1907_oracle_ring_hide_and_exit` | `1907` | `zone_5b1_1907_ocean_parlor` | Ada Vance (1907 Sleuth) | 2 / 6 | `clue_1907_cutter_semaphore_coords` | Clue:`clue_1907_oracle_cam_tooth_ratios`, Flag:`hid_1907_ring_in_oracle`, Flag:`act3_1907_completed`, Flag:`finished_1907_throwback` |
| `act3_otis_1907_diary_confrontation` | `2026` | `zone_3c_penny_arcade` | Otis 'Grip' Kowalski | 6 / 18 | `clue_ada_vance_1907_diary`, `clue_1907_oracle_cam_tooth_ratios`, `clue_oracle_edge_ai_board_serial` | — |
| `act3_hacked_oracle_ai_override` | `2026` | `zone_3c_penny_arcade` | The Golden Gate Oracle (1907 Automaton) | 3 / 7 | `clue_1907_oracle_cam_tooth_ratios`, `clue_automaton_cloned_voice_warning`, `clue_oracle_edge_ai_board_serial` | Puzzle:`puzzle_18_hacked_golden_gate_oracle` |
| `act3_wayfarer_lidar_breakthrough_call` | `2026` | `zone_1c_guest_bedroom` | Frankie Fayne | 4 / 11 | `clue_oracle_edge_ai_board_serial` | Item:`item_wayfarer_lidar_capture_drive`, Flag:`subpoena_wayfarer_requested`, Flag:`subpoena_wayfarer_received` |
| `act3_wayfarer_lidar_forensics_reveal` | `2026` | `zone_1c_guest_bedroom` | Nancy Drew (2026 Sleuth) | 3 / 8 | `clue_wayfarer_steiner_sighting`, `clue_lidar_planted_cufflink_proof` | Puzzle:`puzzle_20_wayfarer_lidar_forensics` |

### Act 3 Key Scene Annotated Transcripts

#### Scene Transcript: `act3_lands_end_terrace_discovery`
- **Zone:** `zone_5a1_lands_end_terrace` (Lands End Observation Terrace & Cliffside Facade) | **Era:** `2026` | **Primary Speaker:** Nancy Drew (2026 Sleuth) | **Entry Node:** `terrace_arrival_intro`

##### Node `terrace_arrival_intro` (*exchange*)
- **Nancy Drew (2026 Sleuth)** (`act3_terrace_001`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`coastal_open_air_fog` | sfxAfter=`sfx_phone_ring_vintage` | style: "Brisk Pacific wind in her hair, determined sleuth checking her ring bearing, sudden beat before 'hold on' as her phone buzzes in hand"]*  
  "So this is Lands End. Inside the Bastion Ring's bevel, Colonel Silas Hawthorne's micro-engraving says the Point Lobos sea-cave sill only opens below one-point-five feet—hold on, my phone just caught coastal signal and Dr. Tessa Sterling is calling live."
- **Dr. Tessa Sterling** (`act3_terrace_002`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`defensive` | rate=1.03x | pitch=-0.2st | reverb=`phone_speaker_filter` | style: "Brisk, clipped live speakerphone call—unguarded slip on 'manual 1934 cell-detention key...', quick flustered beat before 'sorry', snapping back into icy federal authority"]*  
  "Nancy, glad I caught you on the line. Rangers noted fresh copper-wire marks on Fort Point's Tier II grate, so your temporary casemate pass is revoked effective immediately—and don't bother stopping by the archive tonight; I'm catching the park service evening launch to Alcatraz with the manual 1934 cell-detention key... sorry, reading the wrong brass tag off the curatorial rack—the hygrometer logger kit for our dampness audit. Stay off closed coastal masonry."
- *-> Auto-advances to `terrace_survey_hub`*

##### Node `terrace_survey_hub` (*hub*)
- **Nancy Drew (2026 Sleuth)** (`act3_terrace_003`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`coastal_open_air_fog` | style: "Observant outdoor sleuth cadence over distant Pacific surf, steady pause after 'seawall' before scanning the cliffside overlook"]*  
  "Two hundred feet below this cypress rail sit the flooded 1896 Sutro Baths basins, with the Point Lobos surf pounding right against the outer seawall. Let's take a look around the terrace."
- **Player Choices:**
  - `choice_terrace_use_coin_binoculars`: **"Feed a Wharf silver quarter into the cliffside binoculars and scan the headland."** -> `terrace_binoculars_view` [Clue Gate: `clue_sutro_1896_tide_table` | Requires Items: `item_silver_wharf_quarters` | Unless Flags: `used_lands_end_coin_binoculars` | Sets Flag: `used_lands_end_coin_binoculars` | SFX: `sfx_coin_slot_clink`]
    - **Nancy Drew (2026 Sleuth)** (`act3_terrace_005`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.03x | reverb=`coastal_open_air_fog` | sfxBefore=`sfx_coin_slot_clink` | style: "Wry, pleased with her resourcefulness, slotting a heavy quarter"]*  
      "Good thing I earned a roll of silver quarters slinging chowder on Pier 43. Let's take a closer look at that basalt headland."
  - `choice_terrace_exit_to_ruins`: **"Step back from the parapet and head down toward the tidal ruins."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act3_terrace_007`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`coastal_open_air_fog` | style: "Crisp, decisive sign-off before descending stone stairs"]*  
      "Time to get down to sea level while the ebb tide is working in my favor."

##### Node `terrace_plaque_examined` (*exchange*)
- **Nancy Drew (2026 Sleuth)** (`act3_terrace_004`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`coastal_open_air_fog` | style: "Inquisitive historian tone, leaning in to read weathered bronze"]*  
  "Let's see how Adolph Sutro engineered these tidal pools back in 1896."
- **Nancy Drew (2026 Sleuth)** (`act3_terrace_008`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`coastal_open_air_fog` | style: "Impressed by 19th-century coastal engineering, clear cadence"]*  
  "Incredible. Sutro's 1896 bathhouse used ocean swells to fill seven giant pools at high tide, then drained them through four interconnected cast-iron sluice gates during the ebb."
- **Nancy Drew (2026 Sleuth)** (`act3_terrace_009`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.04x | reverb=`coastal_open_air_fog` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Sudden realization connecting the Presidio fire scans to the physical cliffside"]*  
  "And look at the historic photo beside it: the towering eight-story Victorian Gingerbread Cliff House perched right above this ledge until it burned on September 7th, 1907—the exact morning after Ada Vance wired the Golden Gate Oracle!"
- *-> [Scene Complete]*

##### Node `terrace_binoculars_view` (*exchange*)
- **Nancy Drew (2026 Sleuth)** (`act3_terrace_010`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.03x | reverb=`coastal_open_air_fog` | style: "Excited discovery while tracking through heavy brass binoculars"]*  
  "Okay, shutters open... Past the middle concrete basin, cut straight into the black Point Lobos basalt—there's the 1896 intake tunnel!"
- **Nancy Drew (2026 Sleuth)** (`act3_terrace_011`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1x | reverb=`coastal_open_air_fog` | style: "Observant, narrowing eyes as she spots the missing sluice wheel"]*  
  "Green surge water is still sloshing four feet up the tunnel arch, and Gate Four down on the seawall is missing its cast-iron handwheel. Somebody didn't want casual hikers draining that threshold."
- **Nancy Drew (2026 Sleuth)** (`act3_terrace_006`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`coastal_open_air_fog` | style: "Alert, spotting hidden hardware off the tourist path"]*  
  "Hold on—something heavy and cast-iron is half-buried in the ice plant beside the lower steps."
- *-> Auto-advances to `terrace_survey_hub`*

##### Node `terrace_wheel_recovered` (*exchange*)
- **Nancy Drew (2026 Sleuth)** (`act3_terrace_012`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.98x | reverb=`coastal_open_air_fog` | style: "Slight physical effort lifting heavy iron wheel, satisfied grin"]*  
  "Oof—solid 1896 foundry iron, stamped 'SUTRO GATE NO. 4' around the hub, with a square center socket that isn't rusted through."
- **Nancy Drew (2026 Sleuth)** (`act3_terrace_013`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`coastal_open_air_fog` | style: "Sharp forensic deduction, eager to test the valve"]*  
  "Notice the fresh brass-brush marks on the collar? Otis—or whoever maintains that hidden cache—stashed this wheel up here out of the surf. Let's take it down to the sluice pools."
- *-> [Scene Complete]*

#### Scene Transcript: `act3_sea_cave_stereoscope_transition`
- **Zone:** `zone_5a3_basalt_sea_cave` (Point Lobos Basalt Sea-Cave) | **Era:** `2026` | **Primary Speaker:** Nancy Drew (2026 Sleuth) | **Entry Node:** `seacave_chest_discovery`

##### Node `seacave_chest_discovery` (*hub*)
- **Nancy Drew (2026 Sleuth)** (`act3_seacave_005`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1x | reverb=`basalt_sea_cave_surf` | style: "Practical, checking her footing on slick basalt"]*  
  "I'd better keep an eye on the tide line outside before the Pacific starts reclaiming the basin."
- **Player Choices:**
  - `choice_seacave_pry_copper_chest`: **"Unlatch the copper dispatch box and inspect Ada Vance's 1907 contents."** -> `seacave_read_1907_diary` [Requires Items: `item_artifact_bastion_ring` | Unless Flags: `opened_sea_cave_copper_chest` | Sets Flag: `opened_sea_cave_copper_chest`]
    - **Nancy Drew (2026 Sleuth)** (`act3_seacave_002`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.99x | reverb=`basalt_sea_cave_surf` | sfxBefore=`sfx_brass_key_unlock` | style: "Reverent, careful handling of a century-old time capsule"]*  
      "The Bastion Ring's outer keyway matches the recessed bronze toggle on this lid. Let's open it carefully."
  - `choice_seacave_peer_into_stereoscope`: **"Slide the 1907 Cliff House glass plate into the brass stereoscope and look through the lenses."** -> `seacave_thunder_dissolve_1907` [Clue Gate: `clue_ada_vance_1907_diary` | Requires Items: `item_ada_copper_stereoscope` | Unless Flags: `act3_1907_started`, `finished_1907_throwback` | Sets Flags: `act3_1907_started`, `era_is_1907` | Transitions To: `zone_5b1_1907_ocean_parlor` | SFX: `sfx_stereoscope_thunder_transition`]
    - **Nancy Drew (2026 Sleuth)** (`act3_seacave_003`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.96x | reverb=`basalt_sea_cave_surf` | style: "Intense, spellbound anticipation raising the brass viewer to her eyes"]*  
      "'Look through the glass—and trace every switch my hands touch tonight.' Let's step into September 6th, 1907, Ada."
  - `choice_seacave_post_1907_reflection`: **"Review Ada Vance's 5-cam combination after returning from 1907."** -> `seacave_return_to_wharf_plan` [Clue Gate: `clue_1907_oracle_cam_tooth_ratios` | Requires Flags: `finished_1907_throwback`]
    - **Nancy Drew (2026 Sleuth)** (`act3_seacave_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.04x | reverb=`basalt_sea_cave_surf` | style: "Breathless exhilaration returning to 2026 with the missing combination"]*  
      "Seventeen, eleven, twenty-three, thirteen, nineteen—and the Sea-Cliff Ring has been riding inside the Golden Gate Oracle's brass escapement for over a century!"
  - `choice_seacave_leave_chest`: **"Step back toward the sea-cave mouth."** -> *[End Scene]*

##### Node `seacave_opening_chest` (*monologue*)
- **Nancy Drew (2026 Sleuth)** (`act3_seacave_001`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.98x | reverb=`basalt_sea_cave_surf` | style: "Hushed awe inside a booming sea cave, voice echoing off wet basalt"]*  
  "Hmm... look at that. Wedged behind this dry basalt masonry course—high above the winter storm line—is a verdigris-covered copper dispatch chest sealed with paraffin and marine grease."
- *-> [Scene Complete]*

##### Node `seacave_read_1907_diary` (*cinematic*)
- **Nancy Drew (2026 Sleuth)** (`act3_seacave_006`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.98x | reverb=`basalt_sea_cave_surf` | sfxBefore=`sfx_telegraph_paper_rustle` | style: "Soft, thrilled discovery, turning crisp preserved pages"]*  
  "Inside Cedar wool padding: a twin-lens Victorian brass stereoscope, a silvered glass plate of the eight-story Cliff House, and a Morocco-leather engineering diary stamped 'Ada Vance — September 6, 1907.'"
- **Nancy Drew (2026 Sleuth)** (`act3_seacave_007`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=0.95x | reverb=`basalt_sea_cave_surf` | style: "Reading aloud with growing dramatic gravity as distant thunder seems to answer"]*  
  "'September 6th, 1907. Eleven o'clock PM. If the Hawthorne family ever finds this chest, look through the glass—and trace every switch my hands touch tonight. The Barbary Ring's men have bribed the night watchman above...'"
- **Nancy Drew (2026 Sleuth)** (`act3_seacave_008`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.02x | reverb=`basalt_sea_cave_surf` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Sharp surprise at the modern note, followed by keen focus on the stereoscope"]*  
  "Wait—there's a penciled note inside the cover in modern block handwriting: 'Kept dry out of reach of Marina tech vultures. — Otis.' Otis 'Grip' Kowalski hid this chest here! First, let's see what Ada saw through this stereoscope."
- *-> Auto-advances to `seacave_chest_discovery`*

##### Node `seacave_thunder_dissolve_1907` (*cinematic*)
- **Nancy Drew (2026 Sleuth)** (`act3_seacave_009`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`eerie` | rate=0.91x | pitch=-0.2st | reverb=`basalt_sea_cave_surf` | sfxAfter=`sfx_stereoscope_thunder_transition` | style: "Hushed, spellbound awe inside the echoing sea cave, slowing on 'flickering', trailing straight into a rolling thunderclap"]*  
  "The twin glass plates align... Eight stories of Victorian gingerbread turrets, warm amber gasoliers flickering two hundred feet above foaming breakers, storm rain lashing stained glass—"
- **Ada Vance (1907 Sleuth)** (`act3_1907_bridge_001`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`urgent` | rate=1x | pitch=+0.2st | reverb=`cliff_house_1907_parlor` | style: "Poised, urgent 1907 early-electrical pioneer stepping seamlessly out of the thunderclap, breathless resolve steadying into crisp precision"]*  
  "—and not five minutes to spare before those Barbary Ring prowlers force the west veranda latch! Steady hands, Ada—if the Cliff House burns by morning, our circuits must outlive the ash."
- *-> [Scene Complete]*

##### Node `seacave_return_to_wharf_plan` (*monologue*)
- **Nancy Drew (2026 Sleuth)** (`act3_seacave_010`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.03x | reverb=`basalt_sea_cave_surf` | style: "Admiring, energized, connecting 1907 ingenuity to 2026 Fisherman's Wharf"]*  
  "Ada Vance was a genius. She knew the Barbary Ring would ransack the Cliff House—and even when fire took all eight stories the next morning, the Golden Gate Oracle was already rolling downtown on a mover's dray wagon!"
- **Nancy Drew (2026 Sleuth)** (`act3_seacave_011`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`basalt_sea_cave_surf` | style: "Crisp, purposeful detective momentum over echoing sea-cave surf, brief breaths ticking off each step, resolute landing on 'claim the Sea-Cliff Ring'"]*  
  "I need to get straight back to the Wharf Penny Arcade, talk to Otis about his family's link to Ada, blind that rogue Pythia AI camera with Eleanor's optical prism, and claim the Sea-Cliff Ring."
- *-> [Scene Complete]*

#### Scene Transcript: `act3_1907_parlor_arrival_and_plan`
- **Zone:** `zone_5b1_1907_ocean_parlor` (1907 Victorian Cliff House — Grand Ocean Parlor & Arcade Promenade) | **Era:** `1907` | **Primary Speaker:** Ada Vance (1907 Sleuth) | **Entry Node:** `parlor_1907_title_monologue`

##### Node `parlor_1907_title_monologue` (*monologue*)
- **Ada Vance (1907 Sleuth)** (`act3_1907_parlor_001`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`urgent` | rate=0.99x | reverb=`cliff_house_1907_parlor` | sfxBefore=`sfx_locked_latch_rattle` | style: "Poised 1907 early-electrical pioneer speaking in hushed, steel-nerved urgency over lashing rain and rattling shutters"]*  
  "Eleven o'clock on September sixth—the rewiring crew left both Edison dynamos idling in the lower gallery, smell of hot pitch in the flue, and Barbary Ring thugs already prying at the ocean shutters."
- **Ada Vance (1907 Sleuth)** (`act3_1907_parlor_002`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=1.01x | reverb=`cliff_house_1907_parlor` | style: "Crisp, articulate Edwardian engineering poise racing a ticking storm clock, gaslight flickering across redwood scaffolding"]*  
  "Before I slip out through Mr. Sutro's sea-cave tunnel, I must read Captain Forsyth's cutter signal through the Eighth-Story Camera Obscura—and seal Colonel Silas Hawthorne's Sea-Cliff Ring inside 'The Golden Gate Oracle' before the dawn wagons roll!"
- *-> Auto-advances to `parlor_1907_tactical_hub`*

##### Node `parlor_1907_tactical_hub` (*hub*)
- **Ada Vance (1907 Sleuth)** (`act3_1907_parlor_003`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=0.98x | reverb=`cliff_house_1907_parlor` | style: "Composed Victorian engineer taking command of her workshop under siege"]*  
  "The oak storm-bar on the west veranda will hold those hired crowbars for twenty minutes, no longer. Every circuit in this chateau has to answer to me first."
- **Player Choices:**
  - `choice_1907_check_scaffolding_brushes`: **"Check the electrical renovation scaffolding for spare carbon commutator brushes."** -> `parlor_1907_brushes_checked` [Grants Item: `item_1907_commutator_brush_set`]
    - **Ada Vance (1907 Sleuth)** (`act3_1907_parlor_004`)  
      *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`curious` | rate=1x | reverb=`cliff_house_1907_parlor` | sfxBefore=`sfx_floorboard_creak_02` | style: "Observant, briskly inspecting wooden scaffolding"]*  
      "Foreman Grady left the copper-plated carbon brushes on the scaffold trestle when the squall blew in."
  - `choice_1907_inspect_arcade_promenade`: **"Inspect 'The Golden Gate Oracle' and the dawn mover's crates along the Sutro Arcade Gallery."** -> `parlor_1907_arcade_survey`
    - **Ada Vance (1907 Sleuth)** (`act3_1907_parlor_005`)  
      *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`curious` | rate=0.99x | reverb=`cliff_house_1907_parlor` | style: "Measured, calculating safe passage for a priceless artifact"]*  
      "Let me examine the Sutro Mechanical Arcade Promenade and make certain the Oracle's mahogany cabinet is tagged for the first dray wagon."
  - `choice_1907_listen_at_barricaded_shutters`: **"Listen at the rain-lashed ocean parlor shutters."** -> `parlor_1907_syndicate_at_shutters`
    - **Ada Vance (1907 Sleuth)** (`act3_1907_parlor_006`)  
      *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`suspicious` | rate=0.96x | reverb=`cliff_house_1907_parlor` | sfxBefore=`sfx_locked_latch_rattle` | style: "Low, tense whisper near rattling stained-glass shutters"]*  
      "Quiet—someone just whistled from the carriage sweep above the terrace."
  - `choice_1907_proceed_into_chateau`: **"Step away from the parlor scaffolding and move toward the lower dynamo stair."** -> *[End Scene]*
    - **Ada Vance (1907 Sleuth)** (`act3_1907_parlor_007`)  
      *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=1.01x | reverb=`cliff_house_1907_parlor` | style: "Decisive Victorian mezzo, gathering her leather drafting satchel"]*  
      "Down to the cliffside Edison gallery first—without a balanced 115-volt bus, the turret lens hoist won't budge an inch."

##### Node `parlor_1907_brushes_checked` (*exchange*)
- **Ada Vance (1907 Sleuth)** (`act3_1907_parlor_008`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`neutral` | rate=1x | reverb=`cliff_house_1907_parlor` | style: "Practiced electrical intuition, tucking precision brushes into her kit"]*  
  "Here they are—fresh copper-plated carbon commutator brushes and the brass switchgear key. Dynamo Number Two has been spitting blue sparks ever since the lightning hit Point Lobos."
- **Ada Vance (1907 Sleuth)** (`act3_1907_parlor_009`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`amused` | rate=0.98x | reverb=`cliff_house_1907_parlor` | style: "Warm fondness for her young apprentice amid mounting storm danger"]*  
  "My junior wire-apprentice, young Magda Kowalski, oiled the pneumatic lens tube before I sent her safely home on the last steam tram. Now it's up to me to steady the generators."
- *-> Auto-advances to `parlor_1907_tactical_hub`*

##### Node `parlor_1907_arcade_survey` (*exchange*)
- **Ada Vance (1907 Sleuth)** (`act3_1907_parlor_010`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`curious` | rate=0.99x | reverb=`cliff_house_1907_parlor` | sfxBefore=`sfx_oracle_servo_whir` | style: "Quiet pride in her intricate brass clockwork craftsmanship"]*  
  "Even half-crated under drop cloths, the Sutro Mechanical Arcade Gallery is a marvel—penny calliopes, clockwork regattas, and right at the center, my custom-wired fortune teller: 'The Golden Gate Oracle.'"
- **Ada Vance (1907 Sleuth)** (`act3_1907_parlor_011`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=1.01x | reverb=`cliff_house_1907_parlor` | style: "Clever, audacious strategist relishing outsmarting waterfront thieves"]*  
  "Behind her beveled glass apron sits a five-spindle prime-tooth cam lock. Once the offshore revenue cutter flashes tonight's cipher sequence into the Camera Obscura, I can lock the Sea-Cliff Ring inside her escapement—and the Barbary Ring will let a 'harmless carnival toy' roll right past them at daybreak!"
- *-> Auto-advances to `parlor_1907_tactical_hub`*

##### Node `parlor_1907_syndicate_at_shutters` (*exchange*)
- **Ada Vance (1907 Sleuth)** (`act3_1907_parlor_012`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`urgent` | rate=1.02x | reverb=`cliff_house_1907_parlor` | sfxBefore=`sfx_locked_latch_rattle` | style: "Chilled realization foreshortening tomorrow's historic Cliff House fire"]*  
  "Three lanterns moving along the north porte-cochere—and they smell of coal oil and turpentine! Since last year's earthquake fire, half the waterfront syndicates settle old scores with a struck match when they can't crack a safe."
- **Ada Vance (1907 Sleuth)** (`act3_1907_parlor_013`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=1.03x | reverb=`cliff_house_1907_parlor` | style: "Poised, urgent early-electrical pioneer—steely pause after 'survive', crisp decisive momentum on 'solid basalt sea-cave!'"]*  
  "If those men set this timber palace ablaze, nothing left in the office safe will survive. All the more reason the ring goes into the downtown-bound automaton—and my stereoscope diary goes into the solid basalt sea-cave!"
- *-> Auto-advances to `parlor_1907_tactical_hub`*

#### Scene Transcript: `act3_1907_edison_dynamo_gallery`
- **Zone:** `zone_5b3_1907_edison_dynamo` (1907 Victorian Cliff House — Cliffside Edison Dynamo & Pneumatics Room) | **Era:** `1907` | **Primary Speaker:** Ada Vance (1907 Sleuth) | **Entry Node:** `dynamo_1907_hub`

##### Node `dynamo_1907_hub` (*hub*)
- **Ada Vance (1907 Sleuth)** (`act3_1907_dynamo_001`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`curious` | rate=1x | reverb=`victorian_brick_cellar` | sfxBefore=`sfx_electric_arc_buzz` | style: "Focused 1907 electrical engineer diagnosing live DC machinery in a brick vault"]*  
  "Hear that uneven whine off the brass flywheels? Every time lightning lashes the cliffside feeder, the upstairs arc lamps surge and pull Dynamo B ten volts out of phase with Dynamo A."
- **Player Choices:**
  - `choice_1907_seat_brushes_and_balance`: **"Seat the carbon commutator brushes and balance both Edison DC dynamos at 115 Volts."** -> `dynamo_1907_puzzle_engage` [Requires Items: `item_1907_commutator_brush_set` | Requires Flags: `era_is_1907` | Unless Flags: `solved_puzzle_04_1907_edison_dynamo` | Triggers Puzzle: `puzzle_04_1907_edison_dynamo_balancer` | SFX: `sfx_knife_switch_clunk`]
    - **Ada Vance (1907 Sleuth)** (`act3_1907_dynamo_002`)  
      *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=1x | reverb=`victorian_brick_cellar` | sfxBefore=`sfx_knife_switch_clunk` | style: "Precise, authoritative hands-on engineering cadence"]*  
      "First isolate the brush rig, seat the fresh copper-carbon blocks, then trim the field rheostats and steam governors until both Weston needles hold steady on 115 volts."
  - `choice_1907_retrieve_hoisted_meniscus_lens`: **"Verify the pneumatic turret hoist delivery and take the ground meniscus lens."** -> `dynamo_1907_ascend_to_turret` [Requires Flags: `solved_puzzle_04_1907_edison_dynamo` | Grants Item: `item_1907_meniscus_lens` | Transitions To: `zone_5b2_1907_camera_obscura`]
    - **Ada Vance (1907 Sleuth)** (`act3_1907_dynamo_003`)  
      *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`amused` | rate=1.02x | reverb=`victorian_brick_cellar` | sfxBefore=`sfx_dumbwaiter_pulley_glide` | style: "Relieved, brisk satisfaction as the pneumatic carrier arrives with a soft hiss"]*  
      "Both generators humming in sweet parallel harmony—and the pneumatic carrier just delivered the brass-rimmed meniscus lens from the lower optical vault!"
  - `choice_1907_leave_dynamo_room`: **"Step back from the marble switchboard."** -> *[End Scene]*
    - **Ada Vance (1907 Sleuth)** (`act3_1907_dynamo_004`)  
      *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`neutral` | rate=0.99x | reverb=`victorian_brick_cellar` | style: "Wry safety reminder to herself before stepping back"]*  
      "Mind the uninsulated copper busbars—115 volts DC bites harder in damp sea air."

##### Node `dynamo_1907_puzzle_engage` (*monologue*)
- **Ada Vance (1907 Sleuth)** (`act3_1907_dynamo_005`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=1.02x | reverb=`victorian_brick_cellar` | sfxAfter=`sfx_knife_switch_clunk` | style: "High-focus electrical concentration over spinning brass flywheels"]*  
  "Watch the commutator lead angle—zero sparking at the brush line, match the voltages across the marble bridge, and throw the central knife switch clean!"
- *-> [Scene Complete]*

##### Node `dynamo_1907_ascend_to_turret` (*monologue*)
- **Ada Vance (1907 Sleuth)** (`act3_1907_dynamo_006`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`urgent` | rate=1.03x | reverb=`victorian_brick_cellar` | style: "Urgent upward momentum, skirts rustling up narrow wooden stairs"]*  
  "Crown glass unmarked by salt spray. Up the spiral service stair to the Eighth-Story Camera Obscura—Captain Forsyth's revenue cutter won't hold station off Seal Rocks in this gale forever!"
- *-> [Scene Complete]*

#### Scene Transcript: `act3_1907_camera_obscura_tower`
- **Zone:** `zone_5b2_1907_camera_obscura` (1907 Victorian Cliff House — Eighth-Story Turret Camera Obscura) | **Era:** `1907` | **Primary Speaker:** Ada Vance (1907 Sleuth) | **Entry Node:** `obscura_1907_hub`

##### Node `obscura_1907_hub` (*hub*)
- **Ada Vance (1907 Sleuth)** (`act3_1907_obscura_001`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`curious` | rate=0.97x | reverb=`turret_camera_obscura_1907` | style: "Intimate, hushed wonder inside a darkened optical chamber buffeted by ocean wind"]*  
  "Two hundred feet above the Pacific inside the eighth-story turret, the wind makes the whole timber tower hum like a cello. Once the shutter closes, the roof periscope turns this white concave table into a living window onto the storm."
- **Player Choices:**
  - `choice_1907_align_camera_obscura`: **"Mount the brass meniscus lens and focus the Camera Obscura onto Seal Rocks."** -> `obscura_1907_puzzle_launch` [Requires Items: `item_1907_meniscus_lens` | Requires Flags: `solved_puzzle_04_1907_edison_dynamo` | Unless Flags: `solved_puzzle_11_1907_camera_obscura` | Triggers Puzzle: `puzzle_11_1907_camera_obscura_alignment` | SFX: `sfx_camera_obscura_lens_slide`]
    - **Ada Vance (1907 Sleuth)** (`act3_1907_obscura_002`)  
      *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=0.99x | reverb=`turret_camera_obscura_1907` | sfxBefore=`sfx_camera_obscura_lens_slide` | style: "Delicate optical precision, sliding brass tubes in the dark"]*  
      "Let's thread the secondary meniscus lens into the brass vernier tube and sweep the roof mirror toward the outer reef."
  - `choice_1907_record_cutter_semaphore_and_ring`: **"Record the Revenue Cutter's 5-cam tooth dispatch and claim the Sea-Cliff Ring."** -> `obscura_1907_ring_secured` [Clue Gate: `clue_1907_cutter_semaphore_coords` | Requires Flags: `solved_puzzle_11_1907_camera_obscura` | Grants Item: `item_1907_sea_cliff_ring` | Transitions To: `zone_5b1_1907_ocean_parlor`]
    - **Ada Vance (1907 Sleuth)** (`act3_1907_obscura_003`)  
      *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=1.03x | reverb=`turret_camera_obscura_1907` | sfxBefore=`sfx_safe_tumbler_click` | style: "Breathless triumph decoding flashing semaphore light on the darkened table"]*  
      "There's the cutter's shuttered bull's-eye lantern cutting cleanly across the coastal grid! Seventeen... eleven... twenty-three... thirteen... nineteen!"
  - `choice_1907_step_away_from_table`: **"Step back from the optical projection table."** -> *[End Scene]*
    - **Ada Vance (1907 Sleuth)** (`act3_1907_obscura_004`)  
      *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`neutral` | rate=0.98x | reverb=`turret_camera_obscura_1907` | style: "Careful optical discipline, checking the velvet blackout curtain"]*  
      "Not a glimmer of stray gaslight can leak into this turret while I'm reading offshore flashes."

##### Node `obscura_1907_puzzle_launch` (*monologue*)
- **Ada Vance (1907 Sleuth)** (`act3_1907_obscura_005`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`curious` | rate=0.98x | reverb=`turret_camera_obscura_1907` | sfxAfter=`sfx_camera_obscura_lens_slide` | style: "Quiet, absorbed optical tuning as brass lens rings glide"]*  
  "Balance both focal verniers until the whitecaps off Seal Rocks snap into razor relief against the stenciled azimuth rings."
- *-> [Scene Complete]*

##### Node `obscura_1907_ring_secured` (*monologue*)
- **Ada Vance (1907 Sleuth)** (`act3_1907_obscura_006`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`curious` | rate=0.97x | reverb=`turret_camera_obscura_1907` | style: "Hushed, reverent awe holding the heavy 1864 gold-and-brass second Triad ring against storm thunder"]*  
  "And from the concealed azimuth collar beneath the periscope column—the Sea-Cliff Ring itself, heavy 1864 California gold and ordnance brass!"
- **Ada Vance (1907 Sleuth)** (`act3_1907_obscura_007`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`urgent` | rate=1.06x | reverb=`turret_camera_obscura_1907` | sfxBefore=`sfx_locked_latch_rattle` | style: "Sudden sharp alarm pivoting immediately into cool-headed action"]*  
  "Wait—glass just shattered down on the mezzanine! Those Barbary Ring men are inside the upper hall. Back down to the Arcade Promenade—now!"
- *-> [Scene Complete]*

#### Scene Transcript: `act3_1907_oracle_ring_hide_and_exit`
- **Zone:** `zone_5b1_1907_ocean_parlor` (1907 Victorian Cliff House — Grand Ocean Parlor & Arcade Promenade) | **Era:** `1907` | **Primary Speaker:** Ada Vance (1907 Sleuth) | **Entry Node:** `oracle_1907_finale_hub`

##### Node `oracle_1907_finale_hub` (*hub*)
- **Ada Vance (1907 Sleuth)** (`act3_1907_arcade_001`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`urgent` | rate=1.02x | reverb=`cliff_house_1907_parlor` | sfxBefore=`sfx_floorboard_creak_02` | style: "Breathless, taut suspense beside the gleaming 1907 Golden Gate Oracle cabinet"]*  
  "Heavy boots on the grand gallery above—and outside on Point Lobos Avenue, I can already hear the teamsters' dray wagons rattling up through the predawn mist for the arcade crates."
- **Player Choices:**
  - `choice_1907_lock_ring_in_oracle_and_return`: **"Set the 17-11-23-13-19 cam gears, hide the Sea-Cliff Ring inside 'The Golden Gate Oracle', and escape via the sea-cave."** -> `oracle_1907_seacave_farewell_cinematic` [Clue Gate: `clue_1907_cutter_semaphore_coords` | Requires Items: `item_1907_sea_cliff_ring` | Requires Flags: `solved_puzzle_11_1907_camera_obscura` | Unlocks Clue: `clue_1907_oracle_cam_tooth_ratios` | Consumes: `item_1907_sea_cliff_ring` | Sets Flags: `hid_1907_ring_in_oracle`, `act3_1907_completed`, `finished_1907_throwback` | Transitions To: `zone_5a3_basalt_sea_cave` | SFX: `sfx_stereoscope_thunder_transition`]
    - **Ada Vance (1907 Sleuth)** (`act3_1907_arcade_002`)  
      *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=0.98x | reverb=`cliff_house_1907_parlor` | sfxBefore=`sfx_oracle_servo_whir` | style: "Poignant, triumphant whisper locking the brass escapement as thunder rolls"]*  
      "Five prime brass cams: seventeen, eleven, twenty-three, thirteen, nineteen. Guard Colonel Silas Hawthorne's secret well, my clockwork lady—wherever San Francisco carries you next!"
  - `choice_1907_arcade_wait_moment`: **"Check the parlor corridor one more time before sealing the automaton."** -> *[End Scene]*
    - **Ada Vance (1907 Sleuth)** (`act3_1907_arcade_003`)  
      *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`neutral` | rate=1x | reverb=`cliff_house_1907_parlor` | style: "Methodical, composed check under extreme pressure"]*  
      "Let me make certain every schematic scrap is in my leather satchel before I bolt the cabinet apron."

##### Node `oracle_1907_seacave_farewell_cinematic` (*cinematic*)
- **Ada Vance (1907 Sleuth)** (`act3_1907_arcade_004`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`amused` | rate=0.99x | reverb=`cliff_house_1907_parlor` | sfxBefore=`sfx_safe_tumbler_click` | style: "Quiet satisfaction latching the mahogany apron and backing toward the service stair"]*  
  "The spring-loaded fortune tray clicks shut without a seam showing. By sunrise the draymen will haul these arcade machines safely to Market Street—far beyond the Barbary Ring's torches."
- **Ada Vance (1907 Sleuth)** (`act3_1907_arcade_005`)  
  *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=0.94x | pitch=-0.2st | reverb=`basalt_sea_cave_surf` | sfxAfter=`sfx_stereoscope_thunder_transition` | style: "Breathless, deeply moving Edwardian farewell echoing down into the sea cave, soft pause before 'whoever opens this box'"]*  
  "Now down the cliffside stair into the Point Lobos basalt tunnel to seal this stereoscope and diary inside the copper dispatch chest—and leave the spare cabinet wrench in young Magda Kowalski's keeping. Even if flames take every tower tomorrow... whoever opens this box for the Hawthorne heirs, finish what we guarded."
- **Nancy Drew (2026 Sleuth)** (`act3_1907_arcade_006`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`basalt_sea_cave_surf` | style: "Moved, awestruck return to 2026 inside the booming basalt sea cave, snapping into crisp detective resolve"]*  
  "Whoa... Lowering the brass stereoscope feels like surfacing from deep water. Thank you, Ada Vance—I know every gear tooth inside 'The Golden Gate Oracle', and I know exactly who kept your chest safe."
- *-> [Scene Complete]*

#### Scene Transcript: `act3_hacked_oracle_ai_override`
- **Zone:** `zone_3c_penny_arcade` (Wharf Penny Arcade — Historic Cliff House Automaton Hall) | **Era:** `2026` | **Primary Speaker:** The Golden Gate Oracle (1907 Automaton) | **Entry Node:** `oracle_override_entry_hub`

##### Node `oracle_override_entry_hub` (*hub*)
- **The Golden Gate Oracle (1907 Automaton)** (`act3_oracle_001`)  
  *[Voice/Reverb/SFX: `oracle_automaton_cloned_eleanor` | emotion=`eerie` | rate=0.93x | reverb=`penny_arcade_wooden_hall` | sfxBefore=`sfx_oracle_servo_whir` | style: "Uncanny synthetic voice-clone of an older patrician historian with subtle metallic cabinet resonance and eerie calm"]*  
  "Unidentified visitor at cabinet apron. Turn back, Nancy—Colonel Silas Hawthorne's tide has already risen past your ankles."
- **Player Choices:**
  - `choice_oracle_engage_prism_and_cam_override`: **"Unbolt the maintenance apron, blind the infrared AI eye with the optical prism, and dial 17-11-23-13-19."** -> `oracle_override_bypass_sequence` [Clue Gate: `clue_1907_oracle_cam_tooth_ratios`, `clue_automaton_cloned_voice_warning` | Requires Items: `item_otis_cabinet_hex_key`, `item_infrared_prism_mirror` | Requires Flags: `finished_1907_throwback` | Unless Flags: `solved_puzzle_18_hacked_oracle` | Triggers Puzzle: `puzzle_18_hacked_golden_gate_oracle` | SFX: `sfx_oracle_servo_whir`]
    - **Nancy Drew (2026 Sleuth)** (`act3_oracle_002`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.03x | reverb=`penny_arcade_wooden_hall` | sfxBefore=`sfx_brass_key_unlock` | style: "Fearless, witty sleuth turning the machine's sensor trick back on itself"]*  
      "Nice try, silicon impostor—let's see how your facial tracker likes its own 850-nanometer infrared beam reflected straight back through Eleanor's crown-glass prism!"
  - `choice_oracle_inspect_post_solve_ring`: **"Inspect the recovered Sea-Cliff Ring and the detached Pythia AI vision board."** -> `oracle_post_solve_summary` [Clue Gate: `clue_oracle_edge_ai_board_serial` | Requires Items: `item_artifact_sea_cliff_ring` | Requires Flags: `solved_puzzle_18_hacked_oracle`]
    - **Nancy Drew (2026 Sleuth)** (`act3_oracle_003`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`penny_arcade_wooden_hall` | style: "Quiet awe holding both 1864 gold and 2026 silicon side by side"]*  
      "One hundred and nineteen years after Ada Vance slipped it behind those five brass cams, the Sea-Cliff Ring is right in my palm—along with Pythia AI's prototype board."
  - `choice_oracle_step_back`: **"Step away from the fortune-teller booth."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act3_oracle_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.02x | reverb=`penny_arcade_wooden_hall` | style: "Cool, wry parting quip stepping out of the camera cone"]*  
      "Keep staring with that glass eye all you want—you're out of quarters and out of tricks."

##### Node `oracle_override_bypass_sequence` (*exchange*)
- **The Golden Gate Oracle (1907 Automaton)** (`act3_oracle_005`)  
  *[Voice/Reverb/SFX: `oracle_automaton_cloned_eleanor` | emotion=`eerie` | rate=0.96x | reverb=`penny_arcade_wooden_hall` | sfxBefore=`sfx_oracle_servo_whir` | style: "Glitching synthetic cadence stuttering between patrician alto and robotic guardrail prompt"]*  
  "Optical occlusion detected... Verifying custodian ground-truth: state the morning the eight-story Cliff House fell to the Great 1906 Earthquake."
- **Nancy Drew (2026 Sleuth)** (`act3_oracle_006`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.05x | reverb=`penny_arcade_wooden_hall` | sfxAfter=`sfx_safe_tumbler_click` | style: "Crisp, triumphant historical rebuttal as brass cams click into place"]*  
  "Trick question! The Victorian Cliff House survived the April 1906 earthquake—it burned on September 7th, 1907! Force maintenance bypass and mesh cams 17, 11, 23, 13, and 19!"
- *-> [Scene Complete]*

##### Node `oracle_post_solve_summary` (*monologue*)
- **Nancy Drew (2026 Sleuth)** (`act3_oracle_007`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.03x | reverb=`penny_arcade_wooden_hall` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Energized momentum connecting the arcade breakthrough to the pending robotaxi subpoena"]*  
  "Two of Colonel Silas Hawthorne's three Triad rings recovered: the Bastion Ring and the Sea-Cliff Ring. Now I should head back to Hawthorne House and check in with Dad and Frankie on that Steiner Street Wayfarer Autonomous subpoena!"
- *-> [Scene Complete]*

#### Scene Transcript: `act3_wayfarer_lidar_forensics_reveal`
- **Zone:** `zone_1c_guest_bedroom` (Hawthorne House — Sleuth's Guest Bedroom) | **Era:** `2026` | **Primary Speaker:** Nancy Drew (2026 Sleuth) | **Entry Node:** `lidar_workbench_hub`

##### Node `lidar_workbench_hub` (*hub*)
- **Nancy Drew (2026 Sleuth)** (`act3_lidar_scrub_001`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Quiet, electric anticipation booting the 3D point-cloud viewer"]*  
  "The subpoenaed Wayfarer Autonomous capture is loaded on the workbench: Steiner & Hayes, timestamp 00:04:00 to 00:04:30. On the RGB dashcam it's pure pea-soup whiteout—let's switch to 905-nanometer 3D LiDAR."
- **Player Choices:**
  - `choice_lidar_run_point_cloud_scrub`: **"Scrub the 00:04:18 3D LiDAR point-cloud and filter out the Alamo Square fog."** -> `lidar_scrub_puzzle_engage` [Clue Gate: `clue_wayfarer_steiner_sighting` | Requires Items: `item_wayfarer_lidar_capture_drive` | Requires Flags: `subpoena_wayfarer_received` | Unless Flags: `solved_puzzle_20_wayfarer_lidar` | Triggers Puzzle: `puzzle_20_wayfarer_lidar_forensics`]
    - **Nancy Drew (2026 Sleuth)** (`act3_lidar_scrub_002`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.04x | reverb=`victorian_wood_parlor` | style: "Sudden sharp intake of breath as a 3D silhouette materializes out of the mist"]*  
      "Filtering out low-intensity fog scatter... Wait—look at the tradesman's alley gate at 00:04:18!"
  - `choice_lidar_review_shattered_alibi`: **"Review the three tagged 3D LiDAR captures with Frankie."** -> `lidar_breakthrough_deduction_scene` [Clue Gate: `clue_lidar_planted_cufflink_proof` | Requires Flags: `solved_puzzle_20_wayfarer_lidar`]
    - **Nancy Drew (2026 Sleuth)** (`act3_lidar_scrub_003`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.05x | reverb=`victorian_wood_parlor` | style: "Exhilarated forensic breakthrough leaning close to her laptop mic, breathless beat after 'screen share?'"]*  
      "Frankie, are you seeing my screen share? That three-point turn caught the entire frame-up in millimeter 3D!"
  - `choice_lidar_step_away_from_desk`: **"Close the forensic viewer for a moment."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act3_lidar_scrub_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1x | reverb=`victorian_wood_parlor` | style: "Prudent detective caution"]*  
      "Let me lock the screen so Julian doesn't wander past the hall door and spot fleet telemetry."

##### Node `lidar_scrub_puzzle_engage` (*monologue*)
- **Nancy Drew (2026 Sleuth)** (`act3_lidar_scrub_005`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Laser-focused forensic analysis"]*  
  "Every laser pulse maps exact millimeter geometry through the mist: tag the stolen brass sight case, trace what the burglar drops at the curb, and read the rooftop silhouette on that waiting getaway SUV!"
- *-> [Scene Complete]*

##### Node `lidar_breakthrough_deduction_scene` (*cinematic*)
- **Nancy Drew (2026 Sleuth)** (`act3_lidar_scrub_006`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | pitch=-0.2st | reverb=`victorian_wood_parlor` | style: "Riveting, close-mic forensic narration, quiet beat after '00:04:18...', sharp icy emphasis on 'deliberately'"]*  
  "Frame 00:04:18... The intruder slips out of Hawthorne House's tradesman alley carrying the octagonal 1864 Columbiad sight case under one arm—stops right beside the curb, reaches into a coat pocket, and deliberately drops the Castellano twin-trident cufflink!"
- **Frankie Fayne** (`act3_lidar_scrub_007`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`urgent` | rate=1.06x | pitch=+0.3st | reverb=`phone_speaker_filter` | style: "Audible gasp of astonishment over speakerphone, rapid-fire hardware-hacker excitement"]*  
  "Dante Castellano was telling the truth—somebody staged that cufflink to send everyone chasing Wharf ghosts! And look at the getaway SUV's roof rack at 00:04:24: dual survey beacon mounts and a federal Presidio Coastal Defense transponder housing!"
- **Nancy Drew (2026 Sleuth)** (`act3_lidar_scrub_008`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.03x | reverb=`victorian_wood_parlor` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Electrified breakthrough conviction—sharp flash of recognition on her name, brief pause after 'daylight—', building into unstoppable momentum"]*  
  "Dr. Tessa Sterling! She had federal vehicle access, she knew Fort Point's powder magazine layout, and she signed the archive scanning contract with Mira Bellamy's Pythia AI! First we snoop Tessa's locked Presidio desk while it's still daylight—and tonight, we crash Pythia AI's keynote under the Palace of Fine Arts!"
- *-> [Scene Complete]*

### Act 3 Environmental Inspection Bark Highlights (36 Total in Act 3 — 2026 & 1907)

- **`bark_act3_2026_terrace_seal_rocks`** (`zone_5a1_lands_end_terrace` • hotspot `hotspot_lands_end_seal_rocks_overlook` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`coastal_open_air_fog` | style: "Breezy coastal observation over distant crashing surf"]*  
    "Seal Rocks right out in the whitewater—no wonder 19th-century ships needed Point Lobos semaphore lookouts in this fog."
- **`bark_act3_2026_terrace_binoculars_unpaid`** (`zone_5a1_lands_end_terrace` • hotspot `hotspot_lands_end_coin_binoculars` • era `2026`) [Unless Flags: `used_lands_end_coin_binoculars`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.02x | reverb=`coastal_open_air_fog` | sfxBefore=`sfx_locked_latch_rattle` | style: "Lightly wry observation tapping a coin-operated viewer"]*  
    "Heavy brass coastal binoculars—and the shutter's down until I feed it a twenty-five-cent piece."
- **`bark_act3_2026_terrace_cliff_house_history`** (`zone_5a1_lands_end_terrace` • hotspot `hotspot_cliff_house_timeline_plaque` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.99x | reverb=`coastal_open_air_fog` | style: "Absorbed historical interest, connecting archive clues"]*  
    "Adolph Sutro's eight-story Victorian chateau survived the 1906 earthquake intact—only to burn down during electrical renovations on September 7th, 1907."
- **`bark_act3_2026_terrace_wayfarer_dropoff`** (`zone_5a1_lands_end_terrace` • hotspot `hotspot_lands_end_wayfarer_curb` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_004`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`coastal_open_air_fog` | style: "Observant, noting the spinning roof sensor in the fog"]*  
    "Even out here at the edge of the Pacific, Wayfarer Autonomous cruisers glide through the mist with those roof LiDAR domes spinning nonstop."
- **`bark_act3_2026_sutro_gate4_missing_wheel`** (`zone_5a2_sutro_baths_ruins` • hotspot `hotspot_sutro_sluice_gate_4_stem` • era `2026`) [Unless Flags: `solved_puzzle_17_sutro_sluice`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_005`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | reverb=`coastal_open_air_fog` | sfxBefore=`sfx_locked_latch_rattle` | style: "Practical sleuth tugging a stubborn iron valve stem"]*  
    "I need the right key—or a very clever mechanism—to open this. Gate Four's square valve stem is stripped bare—I can't turn that rusted worm-screw by hand."
- **`bark_act3_2026_sutro_west_seawall`** (`zone_5a2_sutro_baths_ruins` • hotspot `hotspot_sutro_west_seawall_weir` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_006`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`coastal_open_air_fog` | style: "Careful hydraulic deduction studying mossy concrete watermarks"]*  
    "The west concrete seawall is notched at five feet—if I transfer too much water into this basin at once, the ocean swell will wash right back over it."
- **`bark_act3_2026_sutro_roman_tide_marks`** (`zone_5a2_sutro_baths_ruins` • hotspot `hotspot_sutro_roman_tide_gauge` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_007`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`coastal_open_air_fog` | style: "Crisp, observant tone reading barnacle-rimmed depth carvings"]*  
    "Carved Roman numerals in the 1896 masonry—mark 'I' sits just below the iron grate of the Point Lobos intake tunnel."
- **`bark_act3_2026_sutro_flooded_cave_mouth`** (`zone_5a2_sutro_baths_ruins` • hotspot `hotspot_sutro_sea_cave_arch` • era `2026`) [Unless Flags: `passage_5a3_point_lobos_cave_open`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_008`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1x | reverb=`coastal_open_air_fog` | style: "Cautious respect for icy Northern California surf"]*  
    "Cold Pacific surge is still chest-deep across that basalt tunnel entrance. I have to drop the threshold pool below a foot and a half first."
- **`bark_act3_2026_sutro_glass_roof_ironwork`** (`zone_5a2_sutro_baths_ruins` • hotspot `hotspot_sutro_rusted_truss_stumps` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_009`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=0.97x | reverb=`coastal_open_air_fog` | style: "Reflective, atmospheric wonder amid coastal ruins"]*  
    "Hard to believe three acres of stained glass and ten thousand bathers once echoed right above these mossy foundations."
- **`bark_act3_2026_seacave_survey_benchmark`** (`zone_5a3_basalt_sea_cave` • hotspot `hotspot_seacave_1896_benchmark` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_010`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.98x | reverb=`basalt_sea_cave_surf` | style: "Hushed, echoing discovery tracing carved stone letters"]*  
    "Hmm... look at that. Chiseled straight into the black basalt: 'SUTRO TUNNEL DATUM 1896 — A. Vance, ELEC. ENG. 1907.'"
- **`bark_act3_2026_seacave_locked_copper_box`** (`zone_5a3_basalt_sea_cave` • hotspot `hotspot_seacave_copper_chest_latch` • era `2026`) [Unless Flags: `act3_1907_started`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_011`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=0.99x | reverb=`basalt_sea_cave_surf` | sfxBefore=`sfx_locked_latch_rattle` | style: "Intrigued low voice inside a resonant sea tunnel"]*  
    "It's locked. Green verdigris outside, fresh cable-car axle grease on the hinges—someone checked on this dispatch chest recently."
- **`bark_act3_2026_seacave_collapsed_cliff_stair`** (`zone_5a3_basalt_sea_cave` • hotspot `hotspot_seacave_collapsed_1907_stair` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_012`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`basalt_sea_cave_surf` | style: "Keen architectural observation shining her flashlight upward"]*  
    "Charred iron stair brackets leading straight up into collapsed rubble—that used to be the emergency service stair into the 1907 Cliff House dynamo room!"
- **`bark_act3_2026_seacave_ocean_blowhole`** (`zone_5a3_basalt_sea_cave` • hotspot `hotspot_seacave_west_surf_window` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_013`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1x | reverb=`basalt_sea_cave_surf` | style: "Respectful urgency listening to booming ocean acoustics"]*  
    "Every seventh swell turns the west opening of this tunnel into a natural pipe organ. Better finish my work before high tide returns."
- **`bark_act3_2026_arcade_pinhole_ir_glint`** (`zone_3c_penny_arcade` • hotspot `hotspot_oracle_left_eye_pinhole` • era `2026`) [Requires Flags: `finished_1907_throwback` | Unless Flags: `solved_puzzle_18_hacked_oracle`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_014`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.01x | reverb=`penny_arcade_wooden_hall` | sfxBefore=`sfx_oracle_servo_whir` | style: "Sharp close-up tech inspection over arcade calliope hum"]*  
    "Right behind the fortune-teller's painted porcelain iris is a faint ruby glint—an 850-nanometer infrared emitter wired to an edge-AI camera."
- **`bark_act3_2026_arcade_1907_cam_spindles`** (`zone_3c_penny_arcade` • hotspot `hotspot_oracle_brass_cam_housing` • era `2026`) [Requires Flags: `finished_1907_throwback`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_015`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`penny_arcade_wooden_hall` | style: "Thrilled recognition bridging 1907 memory and 2026 reality"]*  
    "Look at the tiny 'A.V. 1907' punch mark on the fifth cam spindle—the exact brass escapement I set as Ada Vance!"
- **`bark_act3_2026_arcade_restored_oracle`** (`zone_3c_penny_arcade` • hotspot `hotspot_oracle_restored_fortune_slot` • era `2026`) [Requires Flags: `solved_puzzle_18_hacked_oracle`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_016`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1x | reverb=`penny_arcade_wooden_hall` | sfxBefore=`sfx_coin_slot_clink` | style: "Warm, satisfied smile admiring restored antique machinery"]*  
    "With Pythia AI's spy board unplugged, she's back to dealing honest paper fortunes on pure 1907 clockwork."
- **`bark_act3_2026_bedroom_steiner_alley_sightline`** (`zone_1c_guest_bedroom` • hotspot `hotspot_bedroom_alley_window_angle` • era `2026`) [Requires Flags: `subpoena_wayfarer_received`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_017`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`victorian_wood_parlor` | style: "Analytical geometry check out the Victorian bay window"]*  
    "Looking down at Steiner Street from here, a Wayfarer Autonomous EV turning at the corner had an unobstructed laser line-of-sight straight into that alley mouth."
- **`bark_act3_2026_bedroom_lidar_drive_status`** (`zone_1c_guest_bedroom` • hotspot `hotspot_forensic_lidar_tablet` • era `2026`) [Requires Flags: `solved_puzzle_20_wayfarer_lidar`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act3_sutro_018`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Crisp, ironclad forensic certainty"]*  
    "Signed SHA-256 fleet telemetry doesn't lie: planted Castellano cufflink at the curb, federal Presidio roof rack on the getaway SUV."
- **`bark_act3_1907_parlor_storm_shutters`** (`zone_5b1_1907_ocean_parlor` • hotspot `hotspot_1907_west_veranda_shutters` • era `1907`)
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_001`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`urgent` | rate=0.99x | reverb=`cliff_house_1907_parlor` | sfxBefore=`sfx_locked_latch_rattle` | style: "Poised, steel-spined 1907 electrical drafter whispering near rattling shutters"]*  
    "Iron jimmy-bars scraping at the redwood casement—the Barbary Ring's men think an empty resort after midnight means an unguarded prize."
- **`bark_act3_1907_parlor_gas_and_arc_clash`** (`zone_5b1_1907_ocean_parlor` • hotspot `hotspot_1907_hybrid_gasolier` • era `1907`)
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_002`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`amused` | rate=0.98x | reverb=`cliff_house_1907_parlor` | style: "Affectionate professional pride in early electrical engineering"]*  
    "Amber Welsbach gas mantles side by side with my new 115-volt Edison incandescent loops—two centuries sharing one brass chandelier."
- **`bark_act3_1907_parlor_renovation_blueprints`** (`zone_5b1_1907_ocean_parlor` • hotspot `hotspot_1907_drafting_trestle` • era `1907`)
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_003`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`suspicious` | rate=1x | reverb=`cliff_house_1907_parlor` | sfxBefore=`sfx_telegraph_paper_rustle` | style: "Fastidious Victorian drafter noting a real historical fire hazard"]*  
    "My linen feeder schematics for the Sutro estate—every conduit neatly sleeved in porcelain tubes, though the chimney masons left tar buckets far too close to the flue."
- **`bark_act3_1907_parlor_cash_register`** (`zone_5b1_1907_ocean_parlor` • hotspot `hotspot_1907_brass_ncr_register` • era `1907`)
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_004`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`amused` | rate=0.99x | reverb=`cliff_house_1907_parlor` | style: "Dry, clever composure amidst rising coastal storm tension"]*  
    "Empty till drawers set open for the renovation closure. Let those waterfront thieves waste ten minutes prying at the dining-room safe."
- **`bark_act3_1907_arcade_dray_manifest`** (`zone_5b1_1907_ocean_parlor` • hotspot `hotspot_1907_dray_wagon_tags` • era `1907`)
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_005`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=1x | reverb=`cliff_house_1907_parlor` | style: "Quietly triumphant planner checking her escape logistics"]*  
    "Shipping tag signed for six o'clock tomorrow morning: 'Lot 4 — Sutro Mechanical Arcade Automatons to Market Street Storage.' Right out from under the syndicate's noses."
- **`bark_act3_1907_arcade_oracle_cabinet_unsealed`** (`zone_5b1_1907_ocean_parlor` • hotspot `hotspot_1907_golden_gate_oracle` • era `1907`) [Unless Flags: `solved_puzzle_11_1907_camera_obscura`]
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_006`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`curious` | rate=0.98x | reverb=`cliff_house_1907_parlor` | sfxBefore=`sfx_oracle_servo_whir` | style: "Thoughtful precision inspecting gleaming beveled glass and mahogany"]*  
    "'The Golden Gate Oracle'—her five brass cam spindles are oiled and waiting, but I cannot lock the escapement until I read the cutter's prime-tooth code from the turret."
- **`bark_act3_1907_dynamo_sparking_commutator`** (`zone_5b3_1907_edison_dynamo` • hotspot `hotspot_1907_dynamo_b_commutator` • era `1907`) [Unless Flags: `solved_puzzle_04_1907_edison_dynamo`]
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_007`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`urgent` | rate=1.02x | reverb=`victorian_brick_cellar` | sfxBefore=`sfx_electric_arc_buzz` | style: "Sharp electrical diagnosis over humming bipolar generators"]*  
    "Worn carbon brushes chattering against the copper commutator bars—if I throw the paralleling switch like that, the reverse current will weld the knife blades shut!"
- **`bark_act3_1907_dynamo_weston_voltmeters`** (`zone_5b3_1907_edison_dynamo` • hotspot `hotspot_1907_marble_weston_gauges` • era `1907`)
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_008`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`curious` | rate=0.99x | reverb=`victorian_brick_cellar` | style: "Clear, authoritative technical precision"]*  
    "Twin Weston illuminated-dial DC voltmeters mounted on Vermont marble. Both needles must settle squarely on 115 volts before the turret hoist circuit can close."
- **`bark_act3_1907_dynamo_pneumatic_hoist_unpowered`** (`zone_5b3_1907_edison_dynamo` • hotspot `hotspot_1907_pneumatic_lens_hoist` • era `1907`) [Unless Flags: `solved_puzzle_04_1907_edison_dynamo`]
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_009`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=1x | reverb=`victorian_brick_cellar` | sfxBefore=`sfx_locked_latch_rattle` | style: "Focused problem-solving tapping a silent brass pneumatic tube"]*  
    "The brass carrier holding the Camera Obscura meniscus lens is stalled halfway up the tube—no blower pressure until the parallel DC bus is live."
- **`bark_act3_1907_dynamo_magda_chalk_slate`** (`zone_5b3_1907_edison_dynamo` • hotspot `hotspot_1907_apprentice_chalk_slate` • era `1907`)
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_010`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`amused` | rate=0.98x | reverb=`victorian_brick_cellar` | style: "Warm mentor pride reading a neat slate board"]*  
    "Young Magda Kowalski's neat chalk log: 'Blower packed with whale-oil tallow, 5:30 PM.' Best apprentice on the Pacific coast."
- **`bark_act3_1907_dynamo_steam_governor`** (`zone_5b3_1907_edison_dynamo` • hotspot `hotspot_1907_centrifugal_governor` • era `1907`)
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_011`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`curious` | rate=1x | reverb=`victorian_brick_cellar` | style: "Attentive mechanical ear listening to smooth brass rotation"]*  
    "Spinning brass flyball governor—every ocean gust down the boiler stack nudges the RPM unless the field rheostat compensates."
- **`bark_act3_1907_dynamo_seacave_escape_door`** (`zone_5b3_1907_edison_dynamo` • hotspot `hotspot_1907_emergency_seacave_stair` • era `1907`) [Unless Flags: `solved_puzzle_11_1907_camera_obscura`]
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_012`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=1.01x | reverb=`victorian_brick_cellar` | style: "Resolute discipline refusing to flee before her duty is finished"]*  
    "My escape stair down into Mr. Sutro's basalt sea-cave. I dare not bolt that iron door behind me until the Sea-Cliff Ring is safely hidden upstairs!"
- **`bark_act3_1907_obscura_concave_table`** (`zone_5b2_1907_camera_obscura` • hotspot `hotspot_1907_concave_projection_table` • era `1907`) [Unless Flags: `solved_puzzle_11_1907_camera_obscura`]
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_013`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`curious` | rate=0.97x | reverb=`turret_camera_obscura_1907` | style: "Hushed optical assessment in the darkened circular turret"]*  
    "Without the secondary meniscus lens seated overhead, the storm breakers and lantern flashes are just blurred ribbons of silver across the plaster."
- **`bark_act3_1907_obscura_periscope_wheel`** (`zone_5b2_1907_camera_obscura` • hotspot `hotspot_1907_turret_mirror_crank` • era `1907`)
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_014`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`curious` | rate=0.98x | reverb=`turret_camera_obscura_1907` | sfxBefore=`sfx_camera_obscura_lens_slide` | style: "Quiet admiration for precision Victorian optics"]*  
    "Turning this brass bevel wheel sweeps the rooftop mirror three hundred and sixty degrees from Mile Rock Lighthouse to the Golden Gate narrows."
- **`bark_act3_1907_obscura_seal_rocks_projection`** (`zone_5b2_1907_camera_obscura` • hotspot `hotspot_1907_projected_cutter_horizon` • era `1907`) [Requires Flags: `solved_puzzle_11_1907_camera_obscura`]
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_015`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=1x | reverb=`turret_camera_obscura_1907` | style: "Warm relief watching the live projected ship turn safely seaward"]*  
    "Crystal clear even through driving rain—Captain Forsyth's cutter just dipped her bow lantern twice to confirm receipt!"
- **`bark_act3_1907_obscura_azimuth_niche_locked`** (`zone_5b2_1907_camera_obscura` • hotspot `hotspot_1907_periscope_ring_niche` • era `1907`) [Unless Flags: `solved_puzzle_11_1907_camera_obscura`]
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_016`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`suspicious` | rate=0.98x | reverb=`turret_camera_obscura_1907` | sfxBefore=`sfx_locked_latch_rattle` | style: "Poised, secretive whisper checking the brass collar"]*  
    "The azimuth collar hiding the Sea-Cliff Ring only unlatches when the turret mirror locks onto the true offshore semaphore bearing."
- **`bark_act3_1907_obscura_stained_glass_gale`** (`zone_5b2_1907_camera_obscura` • hotspot `hotspot_1907_turret_blackout_shutter` • era `1907`)
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_017`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`eerie` | rate=0.96x | reverb=`turret_camera_obscura_1907` | style: "Evocative, atmospheric hush high in the storm-swept tower"]*  
    "Listen to that gale howling past the eighth-story spire—two hundred feet straight down into foaming surf if a shingle lets go."
- **`bark_act3_1907_obscura_sketchbook_notes`** (`zone_5b2_1907_camera_obscura` • hotspot `hotspot_1907_ada_engineering_ledger` • era `1907`)
  - **Ada Vance (1907 Sleuth)** (`bark_act3_1907_cliff_018`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=0.98x | reverb=`turret_camera_obscura_1907` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Foresighted, quietly resolute archivist"]*  
    "Every wire gauge and prime gear ratio logged in waterproof India ink—so even if this chateau falls tomorrow, a sharp mind can follow my trail."

---
## 6. Act IV — Whispers Under the Rotunda (Night Forensics & Palace of Fine Arts)

Under cover of San Francisco's night fog, Nancy Drew snoops the Signal Corps Plotting Bunker to uncover Dr. Tessa Sterling's `$412,800` Inspector General audit crisis and Geneva bullion escrow plan, exposes the 01:30 AM harbor-dispatch voicemail as a Pythia AI diffusion-vocoder fake (`8.4 kHz` seams + `58.27 Hz` South Tower foghorn bleed from Battery Overlook), triangulates the spoofed `42-knot` AIS tracks back to Mira Bellamy's Palace of Fine Arts Lagoon Pavilion, cracks Pythia AI's backstage tensor firewall to expose the `$60M Series B` benchmark fraud and Alcatraz pact, and unlocks Ada Vance's 1915 sub-plinth chamber beneath the Whispering Rotunda.

### Act 4 Dialogue Tree & DAG Continuity Index

| Tree ID | Era | Zone | Primary Speaker | Nodes / Lines | Clue Gates | Unlocks Clues / Flags / Puzzles |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- |
| `tree_act4_presidio_bunker_snoop` | `2026` | `zone_2a_military_archive` | Dr. Tessa Sterling | 4 / 12 | `clue_lidar_planted_cufflink_proof` | Flag:`snoop_tessa_crissy_field_active`, Item:`item_crissy_field_ordnance_ledger_key`, Flag:`passage_2c_presidio_bunker_open` |
| `tree_act4_presidio_bunker_discovery` | `2026` | `zone_2c_plotting_bunker` | Nancy Drew (2026 Sleuth) | 1 / 3 | — | Clue:`clue_presidio_bunker_embezzlement_audit`, Item:`item_1915_brass_exposition_chimes`, Flag:`snooped_tessa_desk_and_bunker` |
| `tree_act4_wharf_night_snoop_and_deepfake` | `2026` | `zone_3d_chandlery_office` | Nancy Drew (2026 Sleuth) | 2 / 9 | `clue_substation_lora_wiretap` | Clue:`clue_ship_watch_bells_cipher`, Flag:`time_is_night`, Flag:`snoop_dante_fog_bell_active`, Puzzle:`puzzle_21_clipper_ship_safe` |
| `tree_act4_mira_lagoon_keynote` | `2026` | `zone_6a_lagoon_pavilion` | Mira Bellamy | 9 / 26 | `clue_pythia_ai_archive_contract`, `clue_scorched_1907_archive_scans`, `clue_oracle_edge_ai_board_serial`, `clue_ais_marina_sdr_spoofer_log`, `clue_lidar_planted_cufflink_proof`, `clue_spectrogram_presidio_foghorn_signature`, `clue_pythia_tessa_conspiracy_emails` | Flag:`met_mira_bellamy` |
| `tree_act4_vip_pavilion_terminal_snoop` | `2026` | `zone_6a_lagoon_pavilion` | Nancy Drew (2026 Sleuth) | 2 / 10 | `clue_oracle_edge_ai_board_serial` | Puzzle:`puzzle_23_pythia_tensor_firewall` |
| `tree_act4_whispering_rotunda_and_drone_escape` | `2026` | `zone_6b_whispering_rotunda` | Nancy Drew (2026 Sleuth) | 3 / 9 | `clue_weeping_maiden_plinth_inscriptions` | Clue:`clue_weeping_maiden_plinth_inscriptions`, Puzzle:`puzzle_12_whispering_rotunda_resonance`, Item:`item_artifact_sentinel_ring`, Flag:`culprit_snatched_sentinel_ring_at_palace`, Flag:`act4_completed`, Flag:`act5_started` |

### Act 4 Key Scene Annotated Transcripts

#### Scene Transcript: `tree_act4_presidio_bunker_snoop`
- **Zone:** `zone_2a_military_archive` (The Presidio — Golden Gate Military Archive & Reading Room) | **Era:** `2026` | **Primary Speaker:** Dr. Tessa Sterling | **Entry Node:** `archive_post_lidar_hub`

##### Node `archive_post_lidar_hub` (*hub*)
- **Dr. Tessa Sterling** (`act4_bunker_001`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`suspicious` | rate=1.04x | reverb=`presidio_archive_hall` | style: "Brisk, guarded museum curator keeping a tight rein on impatience"]*  
  "Back again, Nancy? Unless you brought fresh Signal Corps provenance notes, my afternoon is spoken for by federal inventory."
- **Player Choices:**
  - `probe_presidio_fleet_suvs`: **"Do Presidio curatorial staff sign out federal roof-rack SUVs after midnight?"** -> `tessa_suv_deflection` [Clue Gate: `clue_lidar_planted_cufflink_proof`]
    - **Nancy Drew (2026 Sleuth)** (`act4_bunker_002`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`presidio_archive_hall` | style: "Calm, surgical detective testing a suspect's composure"]*  
      "Quick procedural question, Dr. Sterling—do curatorial staff ever sign out Presidio Trust SUVs with ordnance roof racks after midnight?"
  - `ask_about_1915_exposition_crates`: **"Did the archive ever store 1915 Panama-Pacific acoustic chimes from the Palace of Fine Arts?"** -> `tessa_chimes_denial`
    - **Nancy Drew (2026 Sleuth)** (`act4_bunker_003`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`presidio_archive_hall` | style: "Inquisitive historical researcher tone"]*  
      "When the War Department ceded the Marina fairgrounds after 1915, did the Signal Corps archive Ada Vance's tuned brass exposition chimes?"
  - `trigger_crissy_field_shell_decoy`: **"[Signal Bea & Frankie] Phone in the bogus Crissy Field Civil War shell discovery."** -> `tessa_lured_to_crissy_field` [Time: `day` | Clue Gate: `clue_lidar_planted_cufflink_proof` | Requires Items: `item_sf_clipper_transit_pass` | Requires Flags: `act4_started` | Unless Flags: `snooped_tessa_desk_and_bunker` | SFX: `sfx_phone_ring_vintage`]
    - **Nancy Drew (2026 Sleuth)** (`act4_bunker_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`presidio_archive_hall` | style: "Hushed, conspiratorial whisper into her phone behind the archive bookstack, subtle pause after 'we're set—'"]*  
      "Bea & Frankie, we're set—cue that Crissy Field beach-jogger call right now."
  - `leave_archive_politely`: **"I'll let you finish your federal inventory."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act4_bunker_005`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1x | reverb=`presidio_archive_hall` | style: "Polite, composed sign-off"]*  
      "I'll let you get back to your federal inventory, Dr. Sterling."

##### Node `tessa_suv_deflection` (*exchange*)
- **Dr. Tessa Sterling** (`act4_bunker_006`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`defensive` | rate=1.05x | reverb=`presidio_archive_hall` | style: "Micro-pause of alarm masked by icy bureaucratic precision"]*  
  "Half a dozen park rangers, coastal engineers, and Fort Point contractors share that motor pool. Unless you have a license plate—which San Francisco fog tends to swallow whole—you're chasing taillights."
- **Nancy Drew (2026 Sleuth)** (`act4_bunker_007`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=0.98x | reverb=`presidio_archive_hall` | style: "Low, sotto voce detective aside—thoughtful pause after 'Interesting...', sharp quiet certainty on 'midnight'"]*  
  "Interesting... Her left hand went straight to that locked center desk drawer the moment I said 'midnight.'"
- *-> Auto-advances to `archive_post_lidar_hub`*

##### Node `tessa_chimes_denial` (*exchange*)
- **Dr. Tessa Sterling** (`act4_bunker_008`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`neutral` | rate=1.03x | reverb=`presidio_archive_hall` | style: "Cool, dismissive academic condescension—clipped scoff on 'novelty brass?', micro-pause before 'Hardly coastal artillery' while keeping her gaze off the Battery map rack"]*  
  "World's Fair novelty brass? Hardly coastal artillery, Nancy. Anything left over from the 1915 Exposition was either melted for scrap or sealed in the Battery storage vaults decades ago."
- *-> Auto-advances to `archive_post_lidar_hub`*

##### Node `tessa_lured_to_crissy_field` (*exchange*) — [Sets Flag: `snoop_tessa_crissy_field_active` | SFX: `sfx_phone_ring_vintage`]
- **Dr. Tessa Sterling** (`act4_bunker_009`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`urgent` | rate=1.08x | reverb=`presidio_archive_hall` | sfxBefore=`sfx_phone_ring_vintage` | style: "Startled professional urgency answering a desk phone"]*  
  "Golden Gate Curatorial Desk, Sterling speaking... What? A rusted ten-inch Parrott shell rolled up in the Crissy Field kelp line near kids and off-leash dogs?!"
- **Dr. Tessa Sterling** (`act4_bunker_010`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`flustered` | rate=1.12x | reverb=`presidio_archive_hall` | style: "Flustered haste, grabbing keys and rushing toward the exit"]*  
  "Nobody touch the fuse plug—I'm bringing the ordnance containment case right now! Out of the reading room, Nancy, I'm locking up... Right after I grab my field boots."
- **Nancy Drew (2026 Sleuth)** (`act4_bunker_011`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.04x | reverb=`presidio_archive_hall` | sfxAfter=`music_stem_07_snooping_in_the_dark` | style: "Playful grin shifting into brisk stealth urgency"]*  
  "Bea deserves an Academy Award for that panicked dog-walker voice. Tessa left her center desk latch half-turned—time to snoop fast!"
- **Player Choices:**
  - `search_the_archivist_drawer`: **"Look in the pedestal drawer."** -> *[End Scene]*
  - `open_desk_and_plotting_bunker`: **"Take the War Department bunker key and slip behind the Battery map rack."** -> *[End Scene]* [Requires Flags: `passage_2c_presidio_bunker_open` | Grants Item: `item_crissy_field_ordnance_ledger_key` | Sets Flag: `passage_2c_presidio_bunker_open` | Transitions To: `zone_2c_plotting_bunker`]
    - **Nancy Drew (2026 Sleuth)** (`act4_bunker_012`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | reverb=`presidio_archive_hall` | sfxBefore=`sfx_brass_key_unlock` | style: "Hushed, focused close-mic whisper lifting a heavy brass key from the drawer, taut pause after '2C.'"]*  
      "Heavy brass key stamped 'SIGNAL CORPS PLOTTING BUNKER—2C.' Let's see what Dr. Tessa Sterling is hiding behind the Battery map rack."

#### Scene Transcript: `tree_act4_presidio_bunker_discovery`
- **Zone:** `zone_2c_plotting_bunker` (Signal Corps Plotting Bunker) | **Era:** `2026` | **Primary Speaker:** Nancy Drew (2026 Sleuth) | **Entry Node:** `bunker_discovery_reveal`

##### Node `bunker_discovery_reveal` (*monologue*) — [Unlocks Clue: `clue_presidio_bunker_embezzlement_audit` | Grants Item: `item_1915_brass_exposition_chimes` | Sets Flag: `snooped_tessa_desk_and_bunker` | Clears Flags: `snoop_tessa_crissy_field_active`]
- **Nancy Drew (2026 Sleuth)** (`act4_bunker_013`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`concrete_bunker_echo` | sfxBefore=`sfx_notebook_pencil_jot` | style: "Hushed, sharp intake of breath inside the echoing concrete bunker, low whistle of astonishment on the exact deficit figure"]*  
  "Hmm... look at that. An Inspector General federal audit notice! Dr. Tessa Sterling diverted four hundred twelve thousand eight hundred dollars from the Fort Point Coastal Endowment—and her repayment deadline is Monday morning!"
- **Nancy Drew (2026 Sleuth)** (`act4_bunker_014`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.02x | reverb=`concrete_bunker_echo` | sfxAfter=`sfx_exposition_chime_harmonic` | style: "Mounting realization piecing together the betrayal"]*  
  "Even worse: here's a covert gate-override log for Fort Point's powder magazine at the exact minute someone locked me inside, sitting right next to a crate of four 1915 Panama-Pacific brass chimes stamped by Ada Vance!"
- **Nancy Drew (2026 Sleuth)** (`act4_bunker_015`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`concrete_bunker_echo` | style: "Low, resolute whisper inside the echoing bunker, steady pause after 'nightfall,' locking in her two-stop night plan"]*  
  "I'd better get back to Hawthorne House, wind the bedroom clock to nightfall, and check both Pier 43 and Pythia AI's Palace of Fine Arts keynote under cover of darkness."
- *-> [Scene Complete]*

#### Scene Transcript: `tree_act4_wharf_night_snoop_and_deepfake`
- **Zone:** `zone_3d_chandlery_office` (Castellano Maritime Chandlery Office) | **Era:** `2026` | **Primary Speaker:** Nancy Drew (2026 Sleuth) | **Entry Node:** `pier43_fog_bell_snoop_entry`

##### Node `pier43_fog_bell_snoop_entry` (*monologue*) — [Unlocks Clue: `clue_ship_watch_bells_cipher` | Sets Flags: `time_is_night`, `snoop_dante_fog_bell_active` | Clears Flags: `time_is_day` | SFX: `foghorn_pier43_harbor_bell`]
- **Nancy Drew (2026 Sleuth)** (`act4_deepfake_001`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.98x | reverb=`wharf_pier_boardwalk` | sfxBefore=`foghorn_pier43_harbor_bell` | sfxAfter=`music_stem_07_snooping_in_the_dark` | style: "Low, breathless night-stealth voice over lapping pier water"]*  
  "Two slow strikes and one brisk ring on the Pier 43 bronze fog-bell... There goes Dante out onto the outer berth with a flashlight to check for a night barge."
- **Nancy Drew (2026 Sleuth)** (`act4_deepfake_002`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_floorboard_creak_02` | style: "Quiet excitement upon slipping through a hidden trapdoor"]*  
  "Up through the tidal-slip trapdoor and into the Castellano chandlery! Look behind that oil painting of the 1851 clipper Flying Cloud—a brass wall safe paired with a harbor watch-bell log, right beside Dante's backlit SF Bay AIS chart."
- **Player Choices:**
  - `trace_spoofed_ais_and_crack_safe`: **"Cross-check the AIS bay chart against the rogue LoRa node, then dial the Clipper safe."** -> `voicemail_playback_and_spectrogram` [Clue Gate: `clue_substation_lora_wiretap` | Requires Items: `item_rogue_lora_transceiver`, `item_brass_bell_charm` | Requires Flags: `solved_puzzle_19_ais_spoof_trace` | Triggers Puzzle: `puzzle_21_clipper_ship_safe`]
    - **Nancy Drew (2026 Sleuth)** (`act4_deepfake_003`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`victorian_wood_parlor` | sfxAfter=`sfx_safe_tumbler_click` | style: "Methodical forensic focus while snooping"]*  
      "First let's overlay Coast Guard buoy wakes onto these impossible forty-two-knot GPS tracks—then translate the ship's watch bells onto that brass dial."
  - `slip_back_down_trapdoor`: **"Slip quietly back down the tidal-slip trapdoor for now."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act4_deepfake_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.04x | reverb=`victorian_wood_parlor` | style: "Cautious whisper retreating down ladder"]*  
      "Footsteps on the pier planks—better duck back down the trapdoor before Dante turns around."

##### Node `voicemail_playback_and_spectrogram` (*cinematic*) — [Clears Flags: `snoop_dante_fog_bell_active` | Transitions To: `zone_1c_guest_bedroom`]
- **Nancy Drew (2026 Sleuth)** (`act4_deepfake_005`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Hushed, triumphant whispered breakthrough inside the darkened chandlery office, crisp diction"]*  
  "Dante wasn't lying! His charter boat was moored dead-still by the wake sensor while a software-defined radio transmitter on the Palace of Fine Arts lagoon spoofed his AIS track across the Golden Gate."
- **The Golden Gate Oracle (1907 Automaton)** (`act4_deepfake_006`)  
  *[Voice/Reverb/SFX: `oracle_automaton_cloned_eleanor` | emotion=`eerie` | rate=0.95x | pitch=-0.5st | reverb=`phone_speaker_filter` | sfxBefore=`sfx_oracle_servo_whir` | sfxDuring=`foghorn_gg_south_tower` | style: "Chillingly realistic AI voice-clone of an older patrician professor over crackly marine VHF static, unnatural breathless splice before 'Tell no one'"]*  
  "Castellano Charter Dispatch—this is Prof. Eleanor Hawthorne. Bring your thirty-two-foot launch, the M/V Rosa del Mar, under Fort Point at two o'clock sharp. Tell no one, or my family's survey charts go to the federal marshal."
- **Nancy Drew (2026 Sleuth)** (`act4_deepfake_007`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.01x | reverb=`victorian_wood_parlor` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Quiet, involuntary shudder on 'Chills...', snapping into razor-sharp audio-forensic precision"]*  
  "Chills... At 1:30 AM, the real Prof. Eleanor Hawthorne was sedated at St. Mary's Hospital! Look at the Mel-spectrogram above eight kilohertz—three vertical neural-vocoder phase seams identical to Pythia AI's voice synthesis model."
- **Nancy Drew (2026 Sleuth)** (`act4_deepfake_008`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.03x | reverb=`victorian_wood_parlor` | sfxBefore=`foghorn_gg_south_tower` | style: "Hushed pause after 'decibels...' as she listens on headphones, then an electrifying eureka breakthrough"]*  
  "And when I boost that breath gap by plus twenty-four decibels... listen! That's the low B-flat Golden Gate South Tower diaphone mixed with rustling eucalyptus wind—recorded straight off the Presidio Battery Overlook!"
- **Nancy Drew (2026 Sleuth)** (`act4_deepfake_009`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.99x | reverb=`victorian_wood_parlor` | style: "Cool, steely resolve heading into the lion's den"]*  
  "Two suspects, one pipeline: Presidio access and Marina AI. Next stop—Mira Bellamy's night keynote under the Palace of Fine Arts dome."
- *-> [Scene Complete]*

#### Scene Transcript: `tree_act4_mira_lagoon_keynote`
- **Zone:** `zone_6a_lagoon_pavilion` (Palace of Fine Arts — Lagoon Walkway & Pythia AI Pavilion) | **Era:** `2026` | **Primary Speaker:** Mira Bellamy | **Entry Node:** `keynote_lagoon_arrival`

##### Node `keynote_lagoon_arrival` (*exchange*) — [Sets Flag: `met_mira_bellamy` | SFX: `music_stem_06_cerebral_valley_pulse`]
- **Mira Bellamy** (`act4_mira_001`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`amused` | rate=1.01x | reverb=`coastal_open_air_fog` | sfxBefore=`music_stem_06_cerebral_valley_pulse` | style: "Effortless 'Cerebral Valley' AI founder keynote cadence beside the misty lagoon, velvet contralto resonance on 'ground-truth heritage models'"]*  
  "Picture San Francisco on April seventeenth, nineteen-oh-six—not as faded sepia static, but as a living trillion-point spatial mesh powered by our ground-truth heritage models. Welcome to Pythia AI: where civic memory meets foundation scale."
- **Mira Bellamy** (`act4_mira_002`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`curious` | rate=1.04x | reverb=`coastal_open_air_fog` | style: "Effortlessly cool pivot from stage projection to warm, assessing conversational charm"]*  
  "...Cut the lagoon teleprompter, crew, our lighting bus is still washing out the travertine urns. Oh! Look who traded cable cars for Cerebral Valley. You must be Prof. Eleanor Hawthorne's analog detective—Nancy Drew, right?"
- **Player Choices:**
  - `intro_direct_investigator`: **"You already know my name, Mira. Does Pythia AI track every visitor in San Francisco?"** -> `mira_intro_repartee`
    - **Nancy Drew (2026 Sleuth)** (`act4_mira_003`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1x | reverb=`coastal_open_air_fog` | style: "Wry, unflappable sleuth meeting a slick tech CEO"]*  
      "You already know my name, Mira. Should I be flattered, or does Pythia AI run facial recognition on half of San Francisco?"
  - `intro_admire_rotunda_rig`: **"Impressive setup—mixing 1915 World's Fair floodlights with cyan LiDAR beams."** -> `mira_intro_repartee`
    - **Nancy Drew (2026 Sleuth)** (`act4_mira_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`coastal_open_air_fog` | style: "Observant, conversational opening gambit"]*  
      "Quite a stage rig—pairing Bernard Maybeck's 1915 Greco-Roman colonnade with cyan LiDAR projectors across the lagoon."

##### Node `mira_intro_repartee` (*exchange*)
- **Mira Bellamy** (`act4_mira_005`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`amused` | rate=1.05x | reverb=`coastal_open_air_fog` | style: "Breezy founder hospitality masking sharp calculation"]*  
  "Relax, Nancy—Dr. Tessa Sterling mentioned an inquisitive houseguest was poking through our Presidio archive scans. Ceremonial oat-matcha? It's single-cultivar Uji, whisked to sixty-five degrees—keeps the team vertical before investor night."
- *-> Auto-advances to `mira_main_interrogation_hub`*

##### Node `mira_main_interrogation_hub` (*hub*)
- **Mira Bellamy** (`act4_mira_006`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`neutral` | rate=1.02x | reverb=`coastal_open_air_fog` | style: "Polished, slightly teasing confidence"]*  
  "I have fifteen minutes before my VC board arrives for dress rehearsal under the dome. Ask your analog questions—I genuinely love watching classic deduction work."
- **Player Choices:**
  - `ask_scintillator_searchlight_chore`: **"Need a hand calibrating those 1915 Scintillator searchlights across the lagoon?"** -> `mira_grants_scintillator_gobos` [Unless Flags: `solved_puzzle_05_keynote_searchlight`]
    - **Nancy Drew (2026 Sleuth)** (`act4_mira_007`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`coastal_open_air_fog` | style: "Helpful, practical offer designed to draw the founder out onto the stage"]*  
      "Your crew looks swamped, and those six Corinthian columns are still throwing raw white glare. Want me to align the 1915 Scintillator color filters so you can run rehearsal?"
  - `ask_manuscript_training_and_valuation`: **"Let's talk about Pythia AI's Presidio manuscript scans—and your Series B valuation crisis."** -> `mira_valuation_and_manuscripts` [Clue Gate: `clue_pythia_ai_archive_contract`, `clue_scorched_1907_archive_scans`]
    - **Nancy Drew (2026 Sleuth)** (`act4_mira_008`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`coastal_open_air_fog` | style: "Direct, incisive detective connecting motive to timing"]*  
      "Your model reconstructed burned 1907 Cliff House pages for Dr. Tessa Sterling hours before Hawthorne House was robbed—right as tech blogs say Pythia AI's Series B audit is imploding."
  - `confront_oracle_pcb_serial`: **"[Clue: Neural PCB] Explain why a prototype Pythia AI vision board was hot-glued inside a 1907 Penny Arcade machine."** -> `mira_confront_oracle_board` [Clue Gate: `clue_oracle_edge_ai_board_serial`]
    - **Nancy Drew (2026 Sleuth)** (`act4_mira_009`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.01x | reverb=`coastal_open_air_fog` | style: "Sharp confrontation holding up hard physical hardware evidence"]*  
      "Care to explain why this edge-AI camera board—stamped with Pythia AI's Marina lab asset tag—was wired behind the glass eye of the 1907 Golden Gate Oracle at Fisherman's Wharf?"
  - `confront_bellamy_castellano_spoof`: **"[Clues: SDR Spoofer & LiDAR] Someone here spoofed Castellano boats while a Presidio SUV planted their cufflink."** -> `mira_confront_syndicate_and_lidar` [Clue Gate: `clue_ais_marina_sdr_spoofer_log`, `clue_lidar_planted_cufflink_proof`]
    - **Nancy Drew (2026 Sleuth)** (`act4_mira_010`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | reverb=`coastal_open_air_fog` | style: "Relentless prosecutorial cadence laying out overlapping technical proofs"]*  
      "A 905-nanometer Wayfarer Autonomous LiDAR scan proved the Castellano cufflink at Hawthorne House was planted—and the rogue radio spoofing Dante's boats broadcasts straight from this lagoon. Old Bellamy family grudge?"
  - `confront_deepfake_spectrogram`: **"[Clue: Spectrogram] The 1:30 AM 'Eleanor' voicemail carries Pythia AI vocoder seams over Presidio foghorns."** -> `mira_confront_deepfake_audio` [Clue Gate: `clue_spectrogram_presidio_foghorn_signature`]
    - **Nancy Drew (2026 Sleuth)** (`act4_mira_011`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.99x | reverb=`coastal_open_air_fog` | style: "Ice-cold, unblinking forensic confrontation, deliberate pause before 'layered over Presidio Battery foghorns'"]*  
      "I ran a Mel-spectrogram on the 1:30 AM harbor dispatch call that lured Dante's crew. Eight-kilohertz neural vocoder seams from Pythia AI's acoustic engine—layered over Presidio Battery foghorns."
  - `confront_terminal_conspiracy_pact`: **"[Clue: Decrypted Emails] Your firewall is down, Mira. I read your Alcatraz pact with Dr. Tessa Sterling."** -> `mira_mask_cracks_warning` [Clue Gate: `clue_pythia_tessa_conspiracy_emails`]
    - **Nancy Drew (2026 Sleuth)** (`act4_mira_012`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.03x | reverb=`coastal_open_air_fog` | style: "Commanding, urgent confrontation after breaching the terminal"]*  
      "Drop the keynote spin, Mira. I read the encrypted thread on your terminal—the faked Series B benchmarks, the offshore gold-slug buyers, and your midnight rendezvous with Dr. Tessa Sterling at the Alcatraz Citadel."
  - `sign_off_mira_lagoon`: **"Break a leg with keynote prep. I'll look around the colonnade."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act4_mira_013`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=1x | reverb=`coastal_open_air_fog` | style: "Crisp, polite detective exit"]*  
      "I'll let you prep for your board, Mira. Those weeping-maiden acoustics under the rotunda are calling my name."

##### Node `mira_grants_scintillator_gobos` (*exchange*)
- **Mira Bellamy** (`act4_mira_014`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`curious` | rate=1.05x | reverb=`coastal_open_air_fog` | style: "Genuine surprise mixed with opportunistic relief"]*  
  "Wait—you actually read Bernard Maybeck's 1915 Panama-Pacific lighting specs? My stage tech quit at six to join an autonomous drone seed round in SOMA."
- **Mira Bellamy** (`act4_mira_015`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`determined` | rate=1.04x | reverb=`coastal_open_air_fog` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Brisk executive delegation handing over equipment"]*  
  "Here's the crate of reproduction Red, Amber, Emerald, and Cobalt carbon-arc glass gobos, plus Maybeck's original Scintillator color chart—Terra Cotta Dawn, Lagoon Violet, and Gilded Ivory. Lock all six columns in, and I'll step straight out onto the lagoon stage for a full mic run."
- *-> Auto-advances to `mira_main_interrogation_hub`*

##### Node `mira_valuation_and_manuscripts` (*exchange*)
- **Mira Bellamy** (`act4_mira_016`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`defensive` | rate=1.05x | pitch=+0.2st | reverb=`coastal_open_air_fog` | style: "Effortless Silicon Valley buzzword polish ('ground-truth heritage model', 'multimodal weights') betraying a tight, brittle edge on 'Series B close'"]*  
  "Tech blogs love blood in the water, Nancy. Every frontier lab burns compute cash before a sixty-million-dollar Series B close! Our Presidio partnership was pure ground-truth heritage model training—aligning multimodal weights on charred 1906 earthquake and 1907 Cliff House vellum."
- **Nancy Drew (2026 Sleuth)** (`act4_mira_017`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1x | reverb=`coastal_open_air_fog` | style: "Coolly pressing the weak spot in her story"]*  
  "Except those 'charred vellum' pages contained Colonel Silas Hawthorne's cipher for a buried 1864 Gold Rush treasury—pretty tempting collateral when investors start auditing your demo."
- **Mira Bellamy** (`act4_mira_018`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`amused` | rate=1.02x | reverb=`coastal_open_air_fog` | style: "Silky, plausible counter-question with a thin smile"]*  
  "If our neural net surfaced a real Civil War discovery, announcing it onstage tonight would triple our valuation legally. Why on earth would I smash display glass in Alamo Square?"
- *-> Auto-advances to `mira_main_interrogation_hub`*

##### Node `mira_confront_oracle_board` (*exchange*)
- **Mira Bellamy** (`act4_mira_019`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`flustered` | rate=1.06x | reverb=`coastal_open_air_fog` | style: "Half-beat freeze before pivoting smoothly into corporate plausible deniability"]*  
  "Ah—one of our early Marina edge-inference dev kits! Look at the rev stamp: we donated two dozen beta boards to Bay Area museum fellowships and university hackathons last winter."
- **Mira Bellamy** (`act4_mira_020`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`amused` | rate=1x | reverb=`coastal_open_air_fog` | style: "Unable to hide a flash of vain creator's pride"]*  
  "Though I have to admit... wiring modern computer vision onto Ada Vance's 1907 brass cam-gears? Whoever built that hybrid lock has exquisite taste in San Francisco engineering."
- *-> Auto-advances to `mira_main_interrogation_hub`*

##### Node `mira_confront_syndicate_and_lidar` (*exchange*)
- **Mira Bellamy** (`act4_mira_021`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`suspicious` | rate=1.03x | reverb=`coastal_open_air_fog` | style: "Startled respect, eyes narrowing as her mental calculus shifts"]*  
  "You pulled a raw Wayfarer Autonomous 905-nanometer point-cloud? Okay, color me impressed—most detectives wouldn't know time-of-flight laser scatter from fog drizzle."
- **Mira Bellamy** (`act4_mira_022`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`defensive` | rate=1.01x | reverb=`coastal_open_air_fog` | style: "Sharp, calculated pivot subtly throwing her co-conspirator toward the spotlight"]*  
  "As for the Castellanos, my great-grandfather's Pacific Heights steamships stopped feuding with Pier 43 rum-runners before the Golden Gate Bridge had paint on it. And if your LiDAR caught a federal Presidio SUV rack... shouldn't you be asking Dr. Tessa Sterling who drove it?"
- *-> Auto-advances to `mira_main_interrogation_hub`*

##### Node `mira_confront_deepfake_audio` (*exchange*)
- **Mira Bellamy** (`act4_mira_023`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`defensive` | rate=1.04x | reverb=`coastal_open_air_fog` | style: "Lowered voice, tense and defensive beside the dark water"]*  
  "Careful, Nancy. Half of Pythia AI's heritage pitch is synthesizing historical voices for museum audio tours—which means Dr. Tessa Sterling had full API credentials to our acoustic sandbox at The Presidio."
- **Nancy Drew (2026 Sleuth)** (`act4_mira_024`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.98x | reverb=`coastal_open_air_fog` | style: "Quietly locking eyes, letting the silence hang"]*  
  "You're awfully quick to point at Tessa—considering your backstage compute rack is ten yards behind that curtain."
- *-> Auto-advances to `mira_main_interrogation_hub`*

##### Node `mira_mask_cracks_warning` (*exchange*)
- **Mira Bellamy** (`act4_mira_025`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`flustered` | rate=1.07x | pitch=+0.4st | reverb=`coastal_open_air_fog` | style: "Stunned silence before '...' then a hushed, rattled whisper—effortless Cerebral Valley buzzword armor shattering into raw Series B panic"]*  
  "...You bypassed a custom silicon XOR firewall in under nine moves? Do you want a principal security grant, or are you determined to torch my sixty-million-dollar Series B before midnight?!"
- **Mira Bellamy** (`act4_mira_026`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`urgent` | rate=1.09x | pitch=+0.3st | reverb=`coastal_open_air_fog` | style: "Breathless, genuinely frightened warning glancing up toward the dark coffered dome, sharp pause before 'watch the sky!'"]*  
  "Listen to me—I set down the ceremonial matcha when things turned physical! I only built the digital smoke screen; Tessa holds the federal Alcatraz keys, and she's already circling this rotunda waiting for the third ring. If you open Ada Vance's vault under the dome... watch the sky!"
- *-> [Scene Complete]*

#### Scene Transcript: `tree_act4_whispering_rotunda_and_drone_escape`
- **Zone:** `zone_6b_whispering_rotunda` (Palace of Fine Arts — The Great Whispering Rotunda) | **Era:** `2026` | **Primary Speaker:** Nancy Drew (2026 Sleuth) | **Entry Node:** `rotunda_acoustic_plinth_study`

##### Node `rotunda_acoustic_plinth_study` (*monologue*) — [Unlocks Clue: `clue_weeping_maiden_plinth_inscriptions`]
- **Nancy Drew (2026 Sleuth)** (`act4_rotunda_001`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.96x | reverb=`rotunda_whispering_dome` | sfxBefore=`sfx_floorboard_creak_02` | style: "Hushed, reverent voice echoing inside the vast Greco-Roman rotunda"]*  
  "Listen to the slapback echo under this octagonal coffered dome... Even my footsteps focus cleanly onto the opposite diagonal arch a hundred twenty feet away."
- **Nancy Drew (2026 Sleuth)** (`act4_rotunda_002`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | reverb=`rotunda_whispering_dome` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Excited whisper tracing carved travertine inscriptions"]*  
  "Hmm... look at that. Four of the weeping-maiden planter sculptures face inward toward the center travertine urn, and Ada Vance chiseled tiny Roman numerals along their plinth moldings in 1915!"
- **Player Choices:**
  - `mount_and_strike_1915_brass_chimes`: **"Mount the four 1915 Panama-Pacific brass chimes along the diagonal focal plinths and strike Chime I."** -> `sub_plinth_urn_reveal` [Clue Gate: `clue_weeping_maiden_plinth_inscriptions` | Requires Items: `item_1915_brass_exposition_chimes` | Triggers Puzzle: `puzzle_12_whispering_rotunda_resonance`]
    - **Nancy Drew (2026 Sleuth)** (`act4_rotunda_003`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.99x | reverb=`rotunda_whispering_dome` | sfxAfter=`sfx_exposition_chime_harmonic` | style: "Poised anticipation raising the chime striker beneath the dome"]*  
      "Four tuned 1915 bronze-brass tubes set along the inward parabolic diagonals. Let's see if Ada Vance's century-old acoustic lock still sings."
  - `step_back_from_plinths`: **"Study the eight weeping-maiden sightlines a moment longer."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act4_rotunda_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.98x | reverb=`rotunda_whispering_dome` | style: "Thoughtful acoustic calculation"]*  
      "One wrong pedestal will scatter the harmonic wave into the lagoon—let me verify each diagonal pair first."

##### Node `sub_plinth_urn_reveal` (*monologue*)
- **Nancy Drew (2026 Sleuth)** (`act4_rotunda_005`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1x | reverb=`concrete_bunker_echo` | sfxBefore=`sfx_exposition_chime_harmonic` | style: "Breathless wonder descending stone steps into a forgotten 1915 vault"]*  
  "Four pure harmonic bounces across the dome—and the giant travertine urn pedestal just slid aside! Look at this 1915 Panama-Pacific transformer vault... 'Ada Vance, Chief Illumination Drafter.'"
- *-> [Scene Complete]*

##### Node `sub_plinth_sentinel_ring_and_drone_ambush` (*cinematic*) — [Grants Item: `item_artifact_sentinel_ring` | Sets Flags: `culprit_snatched_sentinel_ring_at_palace`, `act4_completed`, `act5_started` | Transitions To: `zone_3b_pier43_boardwalk` | SFX: `sfx_drone_strobe_ambush`]
- **Nancy Drew (2026 Sleuth)** (`act4_rotunda_006`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.07x | pitch=+0.3st | reverb=`concrete_bunker_echo` | sfxAfter=`sfx_drone_strobe_ambush` | style: "Warm triumph cut short mid-sentence after 'finally—', dropping to a tense whisper before rising into sharp alarm"]*  
  "Got it—Triad Artifact Number Three: the Sentinel Ring! All three 1864 azimuth rings are finally—wait... What is that high-pitched rotor whine above the stairwell?!"
- **The Golden Gate Oracle (1907 Automaton)** (`act4_rotunda_007`)  
  *[Voice/Reverb/SFX: `oracle_automaton_cloned_eleanor` | emotion=`eerie` | rate=1.01x | pitch=-0.6st | reverb=`concrete_bunker_echo` | sfxBefore=`sfx_drone_strobe_ambush` | style: "Chillingly polite cloned patrician voice blasting from a hovering quadcopter speaker over rotor wash, cold pause before 'Surrender the ring'"]*  
  "Perimeter Drone Override: Thank you for solving Ada's acoustics, Nancy... Surrender the ring."
- **Nancy Drew (2026 Sleuth)** (`act4_rotunda_008`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`flustered` | rate=1.12x | reverb=`rotunda_whispering_dome` | sfxBefore=`sfx_drone_strobe_ambush` | style: "Sharp, startled gasp on 'Gah—', breathless urgent shout over whipping quadcopter rotor wash, fierce clarity on 'wrenched the Sentinel Ring'"]*  
  "Gah—blinding tactical strobes! Hey! Someone in a hooded federal slicker just wrenched the Sentinel Ring right out of the sub-plinth cradle—and locked Mira's own drone swarm behind them!"
- **Nancy Drew (2026 Sleuth)** (`act4_rotunda_009`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.1x | reverb=`coastal_open_air_fog` | style: "Breathless, adrenaline-charged sprint along the Marina waterfront"]*  
  "Two twin-outboard wakes tearing out of the Marina yacht harbor straight into the Alcatraz fog bank—and Mira's stage podium is empty! Only one captain in San Francisco knows those midnight shoals well enough to catch them: Dante Castellano at Pier 43!"
- *-> [Scene Complete]*

### Act 4 Environmental Inspection Bark Highlights (22 Total in Act 4)

- **`act4_bark_lagoon_holo_1906`** (`zone_6a_lagoon_pavilion` • hotspot `hotspot_6a_holo_1906_mesh` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1x | reverb=`coastal_open_air_fog` | style: "Curious admiration shifting into sharp skeptical realization"]*  
    "A floating cyan LiDAR hologram of 1906 Market Street... Wait—if you look closely at the loop, three blocks are duplicated. Pythia AI padded their live demo!"
- **`act4_bark_lagoon_matcha_bar`** (`zone_6a_lagoon_pavilion` • hotspot `hotspot_6a_ceremonial_matcha_bar` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.01x | reverb=`coastal_open_air_fog` | style: "Dryly amused detective commentary"]*  
    "Bamboo matcha whisks, single-origin oat milk, and pitch decks stamped 'CONFIDENTIAL—SERIES B BRIDGE.' Definitely a Cerebral Valley crowd."
- **`act4_bark_lagoon_searchlight_rig_unsolved`** (`zone_6a_lagoon_pavilion` • hotspot `hotspot_6a_rgb_searchlight_console` • era `2026`) [Unless Flags: `solved_puzzle_05_keynote_searchlight`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`coastal_open_air_fog` | style: "Observant engineering assessment"]*  
    "Six carbon-arc and laser projector mounts aimed across the lagoon, but the filter wheels are empty. I'll need Bernard Maybeck's 1915 color notes and glass gobos."
- **`act4_bark_lagoon_maybeck_notes`** (`zone_6a_lagoon_pavilion` • hotspot `hotspot_6a_maybeck_lighting_chart` • era `2026`) [Unlocks Clue: `clue_maybeck_1915_color_notes`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_004`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.99x | reverb=`coastal_open_air_fog` | sfxBefore=`sfx_notebook_pencil_jot` | style: "Warm appreciation for San Francisco architectural history"]*  
    "Hmm... look at that. Bernard Maybeck's 1915 Scintillator palette—he wanted the colonnade bathed in Terra Cotta Dawn, Lagoon Violet, and Gilded Ivory so visitors felt peaceful melancholy."
- **`act4_bark_vip_terminal_guarded`** (`zone_6a_lagoon_pavilion` • hotspot `hotspot_6a_backstage_compute_terminal` • era `2026`) [Unless Flags: `snoop_mira_stage_rehearsal_active`, `snooped_mira_compute_terminal`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_005`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.02x | reverb=`coastal_open_air_fog` | style: "Cautious under-breath warning"]*  
    "Better not mess with that while someone's watching. Mira has a clear sightline to her VIP server rack until keynote rehearsal pulls her onto the lagoon podium."
- **`act4_bark_lagoon_sdr_antenna`** (`zone_6a_lagoon_pavilion` • hotspot `hotspot_6a_hidden_sdr_tripod` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_006`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`coastal_open_air_fog` | style: "Sharp, quiet vindication spotting hidden radio gear"]*  
    "Tucked right behind the catering tent: a directional VHF marine antenna aimed straight across the Golden Gate shipping lane. Here's our Pier 43 boat spoofer!"
- **`act4_bark_lagoon_wayfarer_dropoff`** (`zone_6a_lagoon_pavilion` • hotspot `hotspot_6a_marina_curb_zone` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_007`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=0.99x | reverb=`coastal_open_air_fog` | style: "Fond, wry observation of modern foggy SF"]*  
    "Three silent Wayfarer Autonomous EVs lined up nose-to-tail in the fog, spinning their roof LiDAR domes at the swans. Only in San Francisco."
- **`act4_bark_lagoon_drone_charging_pad`** (`zone_6a_lagoon_pavilion` • hotspot `hotspot_6a_drone_docking_case` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_008`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1x | reverb=`coastal_open_air_fog` | style: "Uneasy foreboding inspecting security hardware"]*  
    "Autonomous perimeter quadcopters fitted with high-lumen strobe arrays... Wait—Unit Two's telemetry tether was manually overridden onto a private radio channel."
- **`act4_bark_rotunda_dome_echo`** (`zone_6b_whispering_rotunda` • hotspot `hotspot_6b_octagonal_dome_vault` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_009`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.97x | reverb=`rotunda_whispering_dome` | style: "Hushed marvel inside a resonant stone dome"]*  
    "What an extraordinary ceiling—snap your fingers beside one Corinthian pilaster and the coffered dome focuses the sound straight into the diagonal corner opposite."
- **`act4_bark_rotunda_weeping_maidens_inward`** (`zone_6b_whispering_rotunda` • hotspot `hotspot_6b_weeping_maiden_plinth_north` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_010`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.98x | reverb=`rotunda_whispering_dome` | style: "Thoughtful art-historical detective observation"]*  
    "Ulric Ellerhusen's famous 'weeping maidens' leaning over the giant colonnade planters... Notice how half face inward to guard the art, while the rest gaze out into the fog."
- **`act4_bark_rotunda_chime_socket_empty`** (`zone_6b_whispering_rotunda` • hotspot `hotspot_6b_plinth_chime_socket` • era `2026`) [Unless Flags: `solved_puzzle_12_rotunda_resonance`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_011`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`rotunda_whispering_dome` | sfxBefore=`sfx_locked_latch_rattle` | style: "Tactile inspection of hidden brass sockets"]*  
    "I need the right key—or a very clever mechanism—to open this. Four threaded bronze sockets hidden along the octagonal plinth collars—sized for tuned 1915 exposition chimes."
- **`act4_bark_rotunda_central_urn_locked`** (`zone_6b_whispering_rotunda` • hotspot `hotspot_6b_monumental_urn_pedestal` • era `2026`) [Unless Flags: `passage_6c_palace_sub_plinth_open`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_012`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`rotunda_whispering_dome` | sfxBefore=`sfx_locked_latch_rattle` | style: "Close inspection tapping hollow stone masonry"]*  
    "It's locked. Hairline scrape marks on the travertine base show this urn pedestal slides sideways, but there's no external keyhole—only an acoustic reed inside the seam."
- **`act4_bark_rotunda_lagoon_reflection`** (`zone_6b_whispering_rotunda` • hotspot `hotspot_6b_lagoon_water_edge` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_013`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=0.95x | reverb=`rotunda_whispering_dome` | style: "Soft, atmospheric appreciation of night fog on the lagoon"]*  
    "Golden 1915 travertine arches shimmering upside-down in black lagoon water while Golden Gate fog curls through the columns... No wonder San Francisco refused to tear this place down."
- **`act4_bark_sub_plinth_1915_transformer`** (`zone_6c_sub_plinth_chamber` • hotspot `hotspot_6c_1915_ge_transformer` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_014`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=0.99x | reverb=`concrete_bunker_echo` | style: "Warm, reverent connection across a century as she traces the 1915 drafter's signature"]*  
    "An original 1915 General Electric illumination step-down transformer! Ada Vance signed the copper inspection plate in neat drafter's script eight years after the Cliff House fire."
- **`act4_bark_sub_plinth_tuning_fork_latch`** (`zone_6c_sub_plinth_chamber` • hotspot `hotspot_6c_sympathetic_reed_lock` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_015`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`concrete_bunker_echo` | sfxBefore=`sfx_exposition_chime_harmonic` | style: "Delighted respect for antique acoustic engineering"]*  
    "Pure mechanical brilliance—four sympathetic steel tuning forks coupled to a counterweighted brass pawl. Only the exact four-bounce rotunda chord could trip all four forks in order."
- **`act4_bark_sub_plinth_time_capsule_plaque`** (`zone_6c_sub_plinth_chamber` • hotspot `hotspot_6c_hawthorne_triad_cradle` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_016`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.95x | reverb=`concrete_bunker_echo` | style: "Solemn, resonant reading in the subterranean vault"]*  
    "Engraved in brass beneath the velvet ring cradle: 'FOR THE GUARDIANS OF THE GATE—LEST GOLD OUTWEIGH HONOR. A.V., PANAMA-PACIFIC EXPOSITION, 1915.'"
- **`act4_bark_sub_plinth_strobe_scorch`** (`zone_6c_sub_plinth_chamber` • hotspot `hotspot_6c_shattered_drone_prop` • era `2026`) [Requires Flags: `culprit_snatched_sentinel_ring_at_palace`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_017`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.06x | reverb=`concrete_bunker_echo` | style: "Tight, urgent determination"]*  
    "A snapped carbon-fiber drone propeller and fresh rubber boot scuffs heading toward the Marina yacht slips. They already have a head start toward Alcatraz!"
- **`act4_bark_bunker_stolen_crates`** (`zone_2c_plotting_bunker` • hotspot `hotspot_2c_ordnance_crates` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_018`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1x | reverb=`concrete_bunker_echo` | style: "Low, indignant whistle inside the concrete plotting bunker"]*  
    "Unlogged Presidio museum crates marked 'DEACCESSIONED WATER-DAMAGE'—except everything inside is bone-dry 19th-century brass."
- **`act4_bark_bunker_plotting_board`** (`zone_2c_plotting_bunker` • hotspot `hotspot_2c_artillery_plotting_table` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_019`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`concrete_bunker_echo` | sfxBefore=`sfx_notebook_pencil_jot` | style: "Focused realization over a military plotting table"]*  
    "Someone traced red grease-pencil vectors from Fort Point and Lands End straight onto the center of Alcatraz Island's parade ground."
- **`act4_bark_chandlery_clipper_painting`** (`zone_3d_chandlery_office` • hotspot `hotspot_3d_flying_cloud_painting` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_020`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_floorboard_creak_02` | style: "Hushed, delighted sleuth satisfaction spotting brass piano hinges behind an oil portrait"]*  
    "An oil painting of the 1851 Gold Rush clipper Flying Cloud rounding Fort Point—mounted on brass piano hinges! Definitely hiding a wall safe."
- **`act4_bark_chandlery_ais_table`** (`zone_3d_chandlery_office` • hotspot `hotspot_3d_ais_chart_plotter` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_021`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.99x | reverb=`victorian_wood_parlor` | style: "Sympathetic, quiet reassessment of a former prime suspect"]*  
    "Dante has been logging every phantom night run pinned on Castellano boats for weeks—trying to clear his sister's crew himself."
- **`act4_bark_guest_room_spectrogram_rig`** (`zone_1c_guest_bedroom` • hotspot `hotspot_1c_spectrogram_workbench` • era `2026`) [Requires Items: `item_cloned_voicemail_microcassette`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act4_palace_022`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Crisp acoustic-forensics resolve at the bedroom workbench"]*  
    "Human vocal cords don't stitch phonemes with ruler-straight eight-kilohertz phase cuts. Let's put this 1:30 AM voicemail under the Mel-spectrogram."

---
## 7. Act V — The Citadel Beneath the Rock (Alcatraz Climax & Alamo Square Epilogue)

Allied with an exonerated Dante Castellano aboard the darkened 32-foot *M/V Rosa del Mar*, Nancy Drew uses CRT radar to compensate for the east-setting current and reach Alcatraz's brick Powerhouse Dock, restores three-phase powerhouse bus pressure to energize Cellhouse **Broadway**, confronts a betrayed Mira Bellamy locked inside Cell 14-D and intercepts Dr. Tessa Sterling at the floor hatch, descends into the flooded 1859 Civil War brick Citadel, and outwits Tessa on Colonel Silas Hawthorne's Archimedes assay balance (`4.8 mL` pure gold vs. `7.5 mL` lead-core decoy, `2:1` Triad gear ratio) before returning to a sunlit Alamo Square epilogue.

### Act 5 Dialogue Tree & DAG Continuity Index (Story Scenes)

| Tree ID | Era | Zone | Primary Speaker | Nodes / Lines | Clue Gates | Unlocks Clues / Flags / Puzzles |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- |
| `tree_act5_pier43_dante_alliance` | `2026` | `zone_3b_pier43_boardwalk` | Dante Castellano | 3 / 9 | `clue_lidar_planted_cufflink_proof`, `clue_spectrogram_presidio_foghorn_signature`, `clue_pythia_tessa_conspiracy_emails` | Clue:`clue_bay_shoal_radar_vectors`, Flag:`dante_allied_for_alcatraz`, Puzzle:`puzzle_24_midnight_bay_radar_navigation` |
| `tree_act5_alcatraz_radar_and_powerhouse` | `2026` | `zone_7a_alcatraz_powerhouse` | Nancy Drew (2026 Sleuth) | 2 / 6 | — | Item:`item_powerhouse_synchroscope_fuse`, Puzzle:`puzzle_06_alcatraz_powerhouse_manifold` |
| `tree_act5_broadway_double_cross` | `2026` | `zone_7b_cellhouse_broadway` | Dr. Tessa Sterling | 4 / 14 | — | Item:`item_broadway_citadel_hatch_key`, Flag:`rescued_mira_from_casemate`, Flag:`confronted_tessa_at_citadel`, Flag:`recovered_snatched_sentinel_ring`, Flag:`passage_7b_alcatraz_citadel_hatch_open` |
| `tree_act5_citadel_vault_showdown` | `2026` | `zone_7c_brick_citadel_vault` | Dr. Tessa Sterling | 4 / 13 | `clue_presidio_bunker_embezzlement_audit`, `clue_lidar_planted_cufflink_proof`, `clue_spectrogram_presidio_foghorn_signature`, `clue_1854_assay_specific_gravity_table` | Clue:`clue_1854_assay_specific_gravity_table`, Item:`item_1854_octagonal_gold_slugs`, Puzzle:`puzzle_13_assay_balance_triad_vault` |
| `tree_act5_sunny_alamo_epilogue` | `2026` | `zone_1a_parlor` | Prof. Eleanor Hawthorne | 6 / 22 | — | Flag:`time_is_day`, Flag:`act5_epilogue_reached`, Flag:`case_closed_golden_gate` |

### Act 5 Key Scene Annotated Transcripts

#### Scene Transcript: `tree_act5_pier43_dante_alliance`
- **Zone:** `zone_3b_pier43_boardwalk` (Pier 43 Boardwalk, Chowder & Startup Cold-Brew Stand) | **Era:** `2026` | **Primary Speaker:** Dante Castellano | **Entry Node:** `pier43_midnight_arrival`

##### Node `pier43_midnight_arrival` (*hub*)
- **Dante Castellano** (`act5_alliance_001`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`curious` | rate=1.04x | reverb=`wharf_pier_boardwalk` | sfxBefore=`foghorn_pier43_harbor_bell` | style: "Startled, alert dockside urgency in thick midnight fog"]*  
  "Whoa—easy on the wet planks, detective! You look like you just outran a Marina yacht-club regatta—and a swarm of angry floodlights."
- **Player Choices:**
  - `present_full_exoneration_and_ask_for_launch`: **"[Clues: LiDAR, Deepfake & Emails] I can clear Castellano Bay Shipping completely—if you run me out to Alcatraz right now!"** -> `dante_vindicated_and_preps_launch` [Time: `night` | Clue Gate: `clue_lidar_planted_cufflink_proof`, `clue_spectrogram_presidio_foghorn_signature`, `clue_pythia_tessa_conspiracy_emails` | Requires Items: `item_artifact_bastion_ring`, `item_artifact_sea_cliff_ring`, `item_artifact_sentinel_ring` | Requires Flags: `act5_started`, `cleared_dante_via_lidar` | Unlocks Clue: `clue_bay_shoal_radar_vectors` | Sets Flag: `dante_allied_for_alcatraz`]
    - **Nancy Drew (2026 Sleuth)** (`act5_alliance_002`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.08x | reverb=`wharf_pier_boardwalk` | style: "Breathless, rapid-fire urgency laying every card on the table"]*  
      "Dante, I have everything: 905-nanometer Wayfarer Autonomous LiDAR proving your uncle's cufflink was planted from a Presidio SUV, a Mel-spectrogram proving 'Eleanor's' 1:30 AM call to your sister was a Pythia AI deepfake, and emails showing Dr. Tessa Sterling and Mira Bellamy are heading to Alcatraz right now!"
  - `ask_about_channel_fog_conditions`: **"Did two high-speed launches just cut across the Golden Gate channel toward The Rock?"** -> `dante_spotted_phantom_wakes`
    - **Nancy Drew (2026 Sleuth)** (`act5_alliance_003`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.05x | reverb=`wharf_pier_boardwalk` | style: "Taut, breathless dockside check"]*  
      "Did you hear twin outboards tearing out of the Marina slips toward Alcatraz five minutes ago?"
  - `hold_off_boarding_momentarily`: **"Give me thirty seconds to check my gear before we cast off."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act5_alliance_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`wharf_pier_boardwalk` | style: "Quick, focused preparation"]*  
      "Hold that mooring line thirty seconds, Dante—let me double-check my notebook before we cast off."

##### Node `dante_spotted_phantom_wakes` (*exchange*)
- **Dante Castellano** (`act5_alliance_005`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`suspicious` | rate=1.02x | reverb=`wharf_pier_boardwalk` | sfxAfter=`foghorn_alcatraz_north` | style: "Grim waterfront mariner squinting into thick bay fog"]*  
  "Heard 'em AND clocked 'em on my handheld radar. Running dark for Alcatraz's old powerhouse cove with an east set that could put a tourist boat on the shoals."
- *-> Auto-advances to `pier43_midnight_arrival`*

##### Node `dante_vindicated_and_preps_launch` (*exchange*)
- **Dante Castellano** (`act5_alliance_006`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`determined` | rate=0.96x | pitch=-0.3st | reverb=`wharf_pier_boardwalk` | style: "Stunned beat of silence before '...', then a low, dangerous rumble of protective older-brother anger thawing into profound relief"]*  
  "...A Bellamy heiress and The Presidio's own chief curator. They faked Prof. Eleanor Hawthorne's voice to set my kid sister's crew on the M/V Rosa del Mar up as the fall guy—and planted my family's crest on Alamo Square?"
- **Dante Castellano** (`act5_alliance_007`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`determined` | rate=1.06x | reverb=`wharf_pier_boardwalk` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Fierce, loyal camaraderie throwing off mooring lines"]*  
  "I owe you a lifetime supply of sourdough chowder, Nancy. Come on—my muffled thirty-two-footer, the M/V Rosa del Mar, is warm in the Gold Rush slip under the cable vault. Take my annotated shoal-and-radar chart; you steer the green CRT pings between the bell buoys while I work the twin throttles!"
- **Nancy Drew (2026 Sleuth)** (`act5_alliance_008`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.04x | reverb=`wharf_pier_boardwalk` | style: "Decisive captain-to-ally command over lapping water"]*  
  "Once you drop me on Alcatraz's powerhouse dock, get on VHF Channel 16 with your LiDAR and spectrogram copies—bring the Coast Guard and federal park rangers right behind us!"
- **Player Choices:**
  - `launch_midnight_crossing_to_alcatraz`: **"Take the helm and navigate the midnight fog radar run to Alcatraz!"** -> *[End Scene]* [Triggers Puzzle: `puzzle_24_midnight_bay_radar_navigation` | Transitions To: `zone_7a_alcatraz_powerhouse`]
    - **Nancy Drew (2026 Sleuth)** (`act5_alliance_009`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.05x | reverb=`wharf_pier_boardwalk` | sfxAfter=`sfx_radar_crt_ping` | style: "Hushed, adrenaline-charged resolve stepping aboard at Pier 43, crisp pause after 'CRT radar live.' before 'Let's thread the Rock!'"]*  
      "Running lights off, CRT radar live. Let's thread the Rock!"

#### Scene Transcript: `tree_act5_alcatraz_radar_and_powerhouse`
- **Zone:** `zone_7a_alcatraz_powerhouse` (Alcatraz Island — Boat Dock & Coastal Powerhouse) | **Era:** `2026` | **Primary Speaker:** Nancy Drew (2026 Sleuth) | **Entry Node:** `alcatraz_dock_landing`

##### Node `alcatraz_dock_landing` (*exchange*) — [Grants Item: `item_powerhouse_synchroscope_fuse` | SFX: `sfx_radar_crt_ping`]
- **Dante Castellano** (`act5_powerhouse_001`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`amused` | rate=1.03x | reverb=`coastal_open_air_fog` | sfxBefore=`sfx_radar_crt_ping` | sfxDuring=`foghorn_alcatraz_north` | style: "Hushed, impressed whisper idling the boat against Alcatraz's concrete dock"]*  
  "Three bell buoys in that soup without scraping a single barnacle. Otis wasn't kidding, kid. You've got salt water in your veins!"
- **Dante Castellano** (`act5_powerhouse_002`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`urgent` | rate=1.04x | reverb=`coastal_open_air_fog` | style: "Low tactical warning pointing through swirling beacon fog"]*  
  "See those two black ribs tied off past the coal chute? Both Mira and Tessa are already up inside the cellhouse. Watch your step—somebody dropped a heavy 400-amp copper cartridge fuse right on the dock timbers in their hurry!"
- **Nancy Drew (2026 Sleuth)** (`act5_powerhouse_003`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.04x | reverb=`underground_cable_vault` | style: "Steely midnight whisper leaping onto the powerhouse landing"]*  
  "Got the 400-amp fuse and exciter handle! Pull back outside the searchlight sweep and hail the Coast Guard, Dante—I'm bringing Alcatraz's 1939 powerhouse back online."
- **Player Choices:**
  - `synchronize_three_phase_powerhouse`: **"Seat the 400A cartridge fuse, balance manifold pressure, and close the synchroscope at 12 o'clock."** -> `powerhouse_energized_transition` [Requires Items: `item_powerhouse_synchroscope_fuse` | Triggers Puzzle: `puzzle_06_alcatraz_powerhouse_manifold`]
    - **Nancy Drew (2026 Sleuth)** (`act5_powerhouse_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.05x | reverb=`underground_cable_vault` | sfxAfter=`sfx_synchroscope_breaker_lock` | style: "Split-second engineering precision inside the echoing powerhouse"]*  
      "Auxiliary diesel bus live... Wait for the rotating phase needle to kiss twelve o'clock straight up—NOW!"
  - `inspect_switchgear_first`: **"Check the corroded three-phase busbars before throwing the main breaker."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act5_powerhouse_005`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.99x | reverb=`underground_cable_vault` | style: "Careful industrial inspection"]*  
      "Sixty years of salt air on three-phase copper—better trace the manifold valves before closing that breaker."

##### Node `powerhouse_energized_transition` (*monologue*) — [Transitions To: `zone_7b_cellhouse_broadway`]
- **Nancy Drew (2026 Sleuth)** (`act5_powerhouse_006`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.03x | reverb=`underground_cable_vault` | sfxBefore=`sfx_synchroscope_breaker_lock` | style: "Thrilled urgency as heavy industrial transformers hum to life"]*  
  "Phase-lock! Hear that deep sixty-hertz hum climbing the cliffside conduit? Both the Main Cellhouse cages on Broadway AND the buried 1859 Citadel circuit below it just came alive!"
- *-> [Scene Complete]*

#### Scene Transcript: `tree_act5_broadway_double_cross`
- **Zone:** `zone_7b_cellhouse_broadway` (Alcatraz Main Cellhouse ('Broadway') & Citadel Floor Hatch) | **Era:** `2026` | **Primary Speaker:** Dr. Tessa Sterling | **Entry Node:** `broadway_mira_locked_in_cell`

##### Node `broadway_mira_locked_in_cell` (*exchange*)
- **Mira Bellamy** (`act5_broadway_001`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`flustered` | rate=1.09x | pitch=+0.4st | reverb=`alcatraz_steel_cellhouse` | sfxBefore=`sfx_munition_grate_slam` | style: "Raw, humiliated shout rattling iron bars inside a cavernous concrete cellblock, sharp breath break after 'Somebody—wait...'"]*  
  "Hello?! Somebody—wait... Nancy?! Over here, Cell Fourteen-D on Broadway! Don't look so smug—your prim, tweed-jacketed Presidio curator just slammed a 1934 steel bar-lock on me!"
- **Nancy Drew (2026 Sleuth)** (`act5_broadway_002`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=0.99x | reverb=`alcatraz_steel_cellhouse` | style: "Dry, bone-clean detective wit echoing down deserted Cellhouse Broadway, slight pause before the devastating callback"]*  
  "Mira Bellamy—locked inside an Alcatraz solitary cell in a bespoke keynote blazer. Let me guess: your 'ground-truth heritage partnership' didn't survive the boat ride?"
- **Mira Bellamy** (`act5_broadway_003`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`defensive` | rate=1.07x | pitch=+0.3st | reverb=`alcatraz_steel_cellhouse` | style: "Bitter, breathless fury—all Cerebral Valley polish stripped away behind cold 1930s steel"]*  
  "Tessa hijacked my own security quadcopter at the Palace sub-plinth, snatched the Sentinel Ring, and marched me in here at flare-pistol point the second I handed over our OCR translation of Colonel Hawthorne's vault!"
- *-> Auto-advances to `broadway_interrogate_mira_hub`*

##### Node `broadway_interrogate_mira_hub` (*hub*)
- **Mira Bellamy** (`act5_broadway_004`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`urgent` | rate=1.06x | reverb=`alcatraz_steel_cellhouse` | style: "Urgent, cornered co-conspirator bargaining from behind bars"]*  
  "Look down the center aisle—Tessa's right by the iron Citadel floor grating trying to force the 1859 lock! What else do you need to hear before she floods half the Rock?"
- **Player Choices:**
  - `press_mira_on_tech_hauntings`: **"Admit your half first: the hacked Penny Arcade Oracle, the 600V wiretap, and cloning Eleanor's voice."** -> `mira_confesses_layer_two`
    - **Nancy Drew (2026 Sleuth)** (`act5_broadway_005`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | reverb=`alcatraz_steel_cellhouse` | style: "Firm, uncompromising investigator locking down a full confession"]*  
      "For the record, Mira: you wired edge-AI cameras and Prof. Eleanor Hawthorne's cloned voice into Otis's 1907 Penny Arcade machine, tapped the 600-volt cable vault, and spoofed Dante's boats."
  - `confront_tessa_at_broadway_hatch`: **"Release the emergency cell safety latch and confront Dr. Tessa Sterling at the Broadway floor hatch!"** -> `tessa_broadway_confrontation` [Requires Flags: `solved_puzzle_06_alcatraz_powerhouse`, `culprit_snatched_sentinel_ring_at_palace` | Grants Item: `item_broadway_citadel_hatch_key` | Sets Flags: `rescued_mira_from_casemate`, `confronted_tessa_at_citadel`, `recovered_snatched_sentinel_ring`, `passage_7b_alcatraz_citadel_hatch_open` | Clears Flags: `culprit_snatched_sentinel_ring_at_palace`]
    - **Nancy Drew (2026 Sleuth)** (`act5_broadway_006`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.04x | reverb=`alcatraz_steel_cellhouse` | style: "Commanding shout echoing down the three-tier concrete cellblock"]*  
      "Powerhouse bus is live—I'll pop your cell's fire-egress latch once Dr. Tessa Sterling is away from that Citadel grate. Step away from the hatch, Dr. Sterling!"
  - `step_back_down_aisle`: **"Stay quiet behind the cellblock pillar and observe Tessa first."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act5_broadway_007`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=0.98x | reverb=`alcatraz_steel_cellhouse` | style: "Hushed tactical whisper behind the steel cellblock pillar, eyes locked on the hatch"]*  
      "Keep your voice down a second—let me see what Tessa is doing at that floor grating."

##### Node `mira_confesses_layer_two` (*exchange*)
- **Mira Bellamy** (`act5_broadway_008`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`flustered` | rate=1.05x | reverb=`alcatraz_steel_cellhouse` | style: "Exhausted exhale on 'Fine—yes!', then a raw, unvarnished founder confession echoing off cellhouse iron"]*  
  "Fine—yes! Pythia AI's ground-truth heritage model hallucinated half our investor demo until it hit Ada Vance's real 1907 Cliff House scraps! I needed a live treasure miracle to save our sixty-million-dollar Series B, so I turned the Wharf's antique Oracle into our encrypted dead-drop and synthesized that 1:30 AM harbor call."
- **Mira Bellamy** (`act5_broadway_009`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`urgent` | rate=1.07x | reverb=`alcatraz_steel_cellhouse` | style: "Urgent warning pointing toward the floor grating"]*  
  "But I never set foot inside Hawthorne House, and I never locked you in Fort Point! That was all Tessa—and she brought a forged lead-cored 1854 gold slug down there to cheat the treasury scale!"
- *-> Auto-advances to `broadway_interrogate_mira_hub`*

##### Node `tessa_broadway_confrontation` (*exchange*)
- **Dr. Tessa Sterling** (`act5_broadway_010`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`defensive` | rate=0.99x | pitch=-0.3st | reverb=`alcatraz_steel_cellhouse` | style: "Ice-cold academic mask dropping completely—taut pause after her name, venomous precision echoing down the cellblock"]*  
  "You synchronized the 1939 powerhouse?! Honestly, Nancy... you are the most maddeningly persistent amateur who ever set foot in my archive."
- **Nancy Drew (2026 Sleuth)** (`act5_broadway_011`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.99x | reverb=`alcatraz_steel_cellhouse` | style: "Calm, fearless command holding up the two interlocking gold-and-brass rings"]*  
  "It's over, Dr. Tessa Sterling. You stole only ONE ring at the Palace—I still hold the Bastion Ring from Fort Point and Ada Vance's Sea-Cliff Ring from the 1907 Oracle. Without all three Triad rings, you can't open Colonel Hawthorne's door."
- **Dr. Tessa Sterling** (`act5_broadway_012`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`urgent` | rate=1.1x | reverb=`alcatraz_steel_cellhouse` | sfxAfter=`sfx_brass_key_unlock` | style: "Desperate, ruthless gamble—sharp breathless snap before 'Stay back—', urgent scramble echoing down the iron ladder"]*  
  "Who said I needed the outer rings when a hydraulic spreader and a counterweight slug will trip the inner bolt?! Stay back—once I drop the Citadel moat gate from below, nobody reaches that vault until my buyer clears the Golden Gate!"
- **Nancy Drew (2026 Sleuth)** (`act5_broadway_013`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.07x | reverb=`alcatraz_steel_cellhouse` | sfxBefore=`sfx_brass_key_unlock` | sfxAfter=`music_stem_08_citadel_rising_tide` | style: "Fast, breathless triumph after 'grate bar—', pivoting into urgent command echoing up the steel cellblock tiers"]*  
  "She caught her coat on the Broadway grate bar—dropped both the snatched Sentinel Ring AND the 1859 wrought-iron Citadel hatch key! Hold tight on the upper tier, Mira—Coast Guard cutters are inbound, and I have to stop Tessa before she trips a Civil War flood-trap!"
- **Player Choices:**
  - `descend_into_1859_brick_citadel`: **"Unlock the Broadway floor grating and descend into the buried 1859 Civil War Brick Citadel!"** -> *[End Scene]* [Transitions To: `zone_7c_brick_citadel_vault`]
    - **Nancy Drew (2026 Sleuth)** (`act5_broadway_014`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`citadel_flooded_masonry` | style: "Quiet, steely satisfaction on 'Three rings united at last', pause, then fearless finale resolve descending the iron rungs"]*  
      "Three rings united at last. Down into the 1859 Citadel!"

#### Scene Transcript: `tree_act5_citadel_vault_showdown`
- **Zone:** `zone_7c_brick_citadel_vault` (The 1859 Civil War Brick Citadel & Triad Treasury Vault) | **Era:** `2026` | **Primary Speaker:** Dr. Tessa Sterling | **Entry Node:** `citadel_antechamber_descent`

##### Node `citadel_antechamber_descent` (*exchange*) — [Unlocks Clue: `clue_1854_assay_specific_gravity_table` | Grants Item: `item_1854_octagonal_gold_slugs` | SFX: `music_stem_08_citadel_rising_tide`]
- **Nancy Drew (2026 Sleuth)** (`act5_citadel_001`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.99x | reverb=`citadel_flooded_masonry` | sfxBefore=`music_stem_08_citadel_rising_tide` | style: "Breathtaking awe echoing across subterranean flooded brick arches"]*  
  "Incredible... An entire 1859 red-brick Civil War fortress preserved whole underneath the concrete prison floor—complete with a dry moat, iron gunports, and Colonel Silas Hawthorne's 1864 Columbiad Treasury Door!"
- **Dr. Tessa Sterling** (`act5_citadel_002`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`urgent` | rate=1.09x | reverb=`citadel_flooded_masonry` | sfxBefore=`sfx_sluice_wheel_groan` | style: "Panicked mastermind pinned inside the side casemate arch as dark bay water rises"]*  
  "Don't touch another step, Nancy! Something's wrong with Hawthorne's cursed counterweight rack—the moment I touched the assay casket, the outer moat portcullis dropped on my sleeve and bay tidewater started pouring into the cistern!"
- **Nancy Drew (2026 Sleuth)** (`act5_citadel_003`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.04x | reverb=`citadel_flooded_masonry` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Commanding clarity over rushing subterranean tidewater"]*  
  "Because Colonel Hawthorne was a Union Chief Ordnance Engineer, Tessa! Look at this 1864 brass specific-gravity plate beside the eight octagonal $50 gold slugs—you mixed your buyer's lead-cored counterfeit into the casket, and only disarming the true Triad lock will shut the tidal sluice!"
- *-> Auto-advances to `citadel_mastermind_reckoning_hub`*

##### Node `citadel_mastermind_reckoning_hub` (*hub*)
- **Dr. Tessa Sterling** (`act5_citadel_004`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`flustered` | rate=1.1x | reverb=`citadel_flooded_masonry` | style: "Shrill desperation echoing off wet Civil War brickwork"]*  
  "The water's already over my ankles! Open the treasury door first and we can argue provenance on dry ground!"
- **Player Choices:**
  - `expose_full_two_layer_plot`: **"[Clues: Audit, LiDAR & Spectrogram] Confess how you framed the Castellanos, robbed Hawthorne House, and locked me in Fort Point!"** -> `tessa_full_mastermind_confession` [Clue Gate: `clue_presidio_bunker_embezzlement_audit`, `clue_lidar_planted_cufflink_proof`, `clue_spectrogram_presidio_foghorn_signature`]
    - **Nancy Drew (2026 Sleuth)** (`act5_citadel_005`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`citadel_flooded_masonry` | style: "Unshakeable climax indictment—measured, rhythmic precision cutting cleanly through the roar of rising bay water"]*  
      "While I calibrate this balance beam, let's get the truth on tape: you embezzled four hundred twelve thousand eight hundred dollars from the Fort Point endowment, used Pythia AI's 1907 OCR breakthrough, cut Hawthorne House's power, and planted a pawnshop Castellano cufflink—right in front of a Wayfarer Autonomous 905-nanometer LiDAR scanner!"
  - `solve_assay_and_triad_vault_finale`: **"Weigh the 1854 octagonal $50 gold slugs by water displacement and interlock all three Triad Rings!"** -> `treasury_opened_and_culprits_arrested` [Clue Gate: `clue_1854_assay_specific_gravity_table` | Requires Items: `item_1854_octagonal_gold_slugs`, `item_artifact_bastion_ring`, `item_artifact_sea_cliff_ring`, `item_artifact_sentinel_ring` | Requires Flags: `recovered_snatched_sentinel_ring` | Triggers Puzzle: `puzzle_13_assay_balance_triad_vault`]
    - **Nancy Drew (2026 Sleuth)** (`act5_citadel_006`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.04x | reverb=`citadel_flooded_masonry` | sfxBefore=`sfx_gold_slug_water_plunge` | sfxAfter=`sfx_triad_vault_interlock` | style: "Triumphant scientific precision under high-stakes rising-tide tension"]*  
      "Archimedes never lies: a lead-or-tungsten core that matches fifty dollars of 1854 California gold in air has lower density—so it displaces extra milliliters in the cylinder! Out goes the fake slug, and in go the Bastion, Sea-Cliff, and Sentinel Rings!"
  - `examine_assay_table_carefully`: **"Double-check the 1864 specific-gravity & 2:1 gear-ratio plate before slotting a slug."** -> *[End Scene]*
    - **Nancy Drew (2026 Sleuth)** (`act5_citadel_007`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`citadel_flooded_masonry` | style: "Taut, measured focus over rushing bay water, deliberate pause after 'flood-gate—' before checking the brass plate"]*  
      "One wrong ingot drops the flood-gate—let me verify the 1864 displacement markings first."

##### Node `tessa_full_mastermind_confession` (*exchange*)
- **Dr. Tessa Sterling** (`act5_citadel_008`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`defensive` | rate=1.06x | pitch=+0.4st | reverb=`citadel_flooded_masonry` | style: "Explosive, long-repressed academic bitterness cracking wide open across wet subterranean brickwork"]*  
  "Do you have any idea how insultingly little a federal curator makes while tech founders like Mira Bellamy raise sixty million on a slide deck?! For twenty years I guarded rusted ordnance while Washington let Fort Point crumble into the surf!"
- **Dr. Tessa Sterling** (`act5_citadel_009`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`urgent` | rate=1.11x | pitch=+0.6st | reverb=`citadel_flooded_masonry` | sfxAfter=`sfx_sluice_wheel_groan` | style: "Breathless, defiant confession breaking into raw, shivering panic on 'Now STOP THE WATER!' as icy bay tidewater surges"]*  
  "When Pythia AI's scan reconstructed Ada Vance's burned 1907 notes, I saw unminted 1854 San Francisco Assay slugs that weren't on a single government ledger! Yes—I took the Presidio SUV to Alamo Square, I recorded Mira's voice-clone prompt on the Battery Overlook, and I wedged that Fort Point magazine drop-bar to buy twelve hours! Now STOP THE WATER!"
- *-> Auto-advances to `citadel_mastermind_reckoning_hub`*

##### Node `treasury_opened_and_culprits_arrested` (*cinematic*) — [Transitions To: `zone_1a_parlor`]
- **Nancy Drew (2026 Sleuth)** (`act5_citadel_010`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1x | reverb=`citadel_flooded_masonry` | sfxBefore=`sfx_triad_vault_interlock` | style: "Exhilarated awe as a 160-year-old vault door swings ponderously open"]*  
  "Seven genuine 1854 octagonal gold slugs balanced—and Bastion, Sea-Cliff, and Sentinel aligned across the Golden Gate relief! Listen to those 1864 bronze bolts retract... and the tidal flood-sluice is draining right back into the bay!"
- **Nancy Drew (2026 Sleuth)** (`act5_citadel_011`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.98x | reverb=`citadel_flooded_masonry` | style: "Breathless, reverent wonder stepping up to the unsealed 1864 brick chamber, soft pause after 'magazine:', warm awe on 'original Triad Treasury Manifest!'"]*  
  "Look inside the masonry magazine: stacks of unminted 1854 San Francisco Assay plates gleaming like the day the Union sealed them, Colonel Silas Hawthorne's electromagnetic harbor-mine blueprints, and the original Triad Treasury Manifest!"
- **Dante Castellano** (`act5_citadel_012`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`amused` | rate=1.04x | reverb=`citadel_flooded_masonry` | style: "Booming, triumphant waterfront satisfaction arriving down the iron stairs"]*  
  "Coast Guard and National Park Service rangers coming down the Broadway ladder right behind me, Nancy! Keep your soggy hands where the marshals can see 'em, Dr. Sterling—Mira's already upstairs singing like a Pier 39 sea lion for a plea deal!"
- **Nancy Drew (2026 Sleuth)** (`act5_citadel_013`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.97x | reverb=`citadel_flooded_masonry` | style: "Warm, triumphant resolution as dawn approaches over the Bay"]*  
  "One hundred sixty years of Golden Gate fog, two eras of fearless women engineers, and not a single missing ingot. Let's bring Prof. Eleanor Hawthorne the good news in the morning."
- *-> [Scene Complete]*

#### Scene Transcript: `tree_act5_sunny_alamo_epilogue`
- **Zone:** `zone_1a_parlor` (Hawthorne House — Eastlake Parlor & Entry Hall) | **Era:** `2026` | **Primary Speaker:** Prof. Eleanor Hawthorne | **Entry Node:** `epilogue_sunlit_parlor_reunion`

##### Node `epilogue_sunlit_parlor_reunion` (*exchange*) — [Sets Flag: `time_is_day` | Clears Flags: `time_is_night` | SFX: `music_stem_01_fog_over_alamo`]
- **Prof. Eleanor Hawthorne** (`act5_epilogue_001`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`amused` | rate=0.98x | reverb=`victorian_wood_parlor` | sfxBefore=`music_stem_01_fog_over_alamo` | style: "Warm, radiant relief back home in her sunlit Victorian parlor"]*  
  "Look at the morning sun streaming through those stained-glass transoms, Nancy! For the first time all week, Karl the Fog has rolled clear back past the Golden Gate towers."
- **Nancy Drew (2026 Sleuth)** (`act5_epilogue_002`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1x | reverb=`victorian_wood_parlor` | style: "Affectionate, sunlit morning warmth across the Eastlake parlor, gentle pause after her client's name before smiling into 'How's the sprained wrist holding up?'"]*  
  "Welcome home from St. Mary's, Prof. Eleanor Hawthorne. How's the sprained wrist holding up?"
- **Prof. Eleanor Hawthorne** (`act5_epilogue_003`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`curious` | rate=0.96x | reverb=`victorian_wood_parlor` | style: "Deeply moved historian honoring a century-old family promise"]*  
  "Mending twice as fast now that my great-grandfather Silas's 1864 Columbiad Sight—and all three rings of the Triad of the Gate—are resting safely before my eyes! Seeing Ada Vance's 1907 diary beside Silas's Alcatraz Citadel manifest brought tears to my eyes."
- *-> Auto-advances to `epilogue_celebration_hub`*

##### Node `epilogue_celebration_hub` (*hub*)
- **Prof. Eleanor Hawthorne** (`act5_epilogue_004`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`amused` | rate=0.98x | reverb=`victorian_wood_parlor` | style: "Gracious, celebratory hostess pouring morning tea"]*  
  "Half of San Francisco has been ringing our parlor bell or phoning since dawn to thank you, my dear. What would you like to catch up on before your flight home to Riverview?"
- **Player Choices:**
  - `epilogue_fate_of_culprits_and_treasure`: **"What happens now to Dr. Tessa Sterling, Mira Bellamy, and the 1859 Citadel collection?"** -> `epilogue_culprits_and_antiquities_fate`
    - **Nancy Drew (2026 Sleuth)** (`act5_epilogue_005`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`victorian_wood_parlor` | style: "Interested, satisfied investigator following up on justice served"]*  
      "Any word from the U.S. Attorney's office on Dr. Tessa Sterling and Mira Bellamy—and where the 1854 Gold Rush reserve will be displayed?"
  - `epilogue_check_wharf_cable_and_victorian_cast`: **"Check in with Dante, Otis, and Julian here in the parlor."** -> `epilogue_cleared_suspects_reunion`
    - **Nancy Drew (2026 Sleuth)** (`act5_epilogue_006`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Warm laugh greeting the cleared suspects"]*  
      "Looks like Fisherman's Wharf, the Cable Car Barn, and Alamo Square all declared a truce in your entryway!"
  - `epilogue_answer_speakerphone_friends`: **"Answer the ringing parlor speakerphone—it's Carson, Nate, Bea & Frankie, and Grant & Leo Harper!"** -> `epilogue_phone_friends_celebration`
    - **Nancy Drew (2026 Sleuth)** (`act5_epilogue_007`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.03x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_phone_ring_vintage` | style: "Delighted, beaming affection picking up the phone"]*  
      "That vintage brass ringer hasn't stopped chiming—let's put the whole home team on speaker!"
  - `epilogue_close_casebook_finale`: **"Step out to the sunlit bay window and close Case File #01."** -> `epilogue_closing_casebook_monologue` [Sets Flags: `act5_epilogue_reached`, `case_closed_golden_gate`, `time_is_day` | Clears Flags: `time_is_night` | SFX: `sfx_notebook_pencil_jot`]
    - **Nancy Drew (2026 Sleuth)** (`act5_epilogue_008`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.99x | reverb=`victorian_wood_parlor` | style: "Warm, unhurried detective sign-off, soft pause after her client's name before quiet pride on 'final page in my casebook'"]*  
      "Thank you for trusting me with your family's history, Eleanor. Time to write the final page in my casebook."

##### Node `epilogue_culprits_and_antiquities_fate` (*exchange*)
- **Prof. Eleanor Hawthorne** (`act5_epilogue_009`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`determined` | rate=0.99x | reverb=`victorian_wood_parlor` | style: "Crisp, dignified patrician finality—measured breath pause after 'Alcatraz Citadel.', quiet satisfaction on 'hit the docket'"]*  
  "Federal marshals arraigned Dr. Tessa Sterling this morning on endowment embezzlement, burglary, and unlawful entry of the Alcatraz Citadel. And Pythia AI's board froze every account the hour Mira Bellamy's faked Series B benchmarks and voice-cloning logs hit the docket."
- **Prof. Eleanor Hawthorne** (`act5_epilogue_010`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`amused` | rate=0.98x | reverb=`victorian_wood_parlor` | style: "Glowing historical pride, warm pause at the dash before 'honoring both', lifting joyfully on the 1907 pioneer's name"]*  
  "Best of all, the National Park Service is opening a permanent joint exhibit across Fort Point and Alcatraz—honoring both Colonel Silas Hawthorne and the brilliant 1907 electrical engineer who outfoxed a syndicate, Ada Vance!"
- *-> Auto-advances to `epilogue_celebration_hub`*

##### Node `epilogue_cleared_suspects_reunion` (*exchange*)
- **Dante Castellano** (`act5_epilogue_011`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`amused` | rate=1.01x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_sourdough_timer_ding` | style: "Easygoing, genuinely grateful grin, weight of the family name finally lifted"]*  
  "Brought hot Pier 43 sourdough boules for the whole house, Nancy. Coast Guard officially expunged every spoofed night citation against Castellano Bay Shipping—and the Maritime Museum just hired my sister's crew to run the official Alcatraz Citadel history launch!"
- **Otis 'Grip' Kowalski** (`act5_epilogue_012`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`amused` | rate=0.98x | reverb=`victorian_wood_parlor` | sfxAfter=`sfx_cable_car_bell_double` | style: "Hearty, gruff pride clinking a brass cable-car bell"]*  
  "And I spent six glorious hours at dawn yanking every last Silicon Valley camera board and LoRa wiretap out of the Wharf Penny Arcade! The 1907 Golden Gate Oracle runs on pure brass cams and grease again—just the way Ada Vance and my grandma intended."
- **Julian Croft** (`act5_epilogue_013`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`flustered` | rate=1.03x | reverb=`victorian_wood_parlor` | style: "Chastened, sheepish dignity reverting instantly to fussy woodworking pride"]*  
  "Yes, well... Prof. Eleanor Hawthorne has graciously agreed not to press charges over those salvaged moldings—provided I hand-craft a museum-grade beveled mahogany case here in the parlor pro bono. Do try not to set chowder bowls directly on the heart-pine dado!"
- *-> Auto-advances to `epilogue_celebration_hub`*

##### Node `epilogue_phone_friends_celebration` (*phone_call*)
- **Carson Drew (Dad)** (`act5_epilogue_014`)  
  *[Voice/Reverb/SFX: `carson_dad_warm_baritone` | emotion=`amused` | rate=0.97x | reverb=`phone_speaker_filter` | style: "Warm, proud fatherly chuckle over parlor speakerphone"]*  
  "Nancy, I just saw the morning San Francisco wire! Only my daughter could turn a Victorian parlor break-in into a Civil War treasury recovery under Alcatraz. Come home in one piece—dinner's on me in Riverview."
- **Nate Nickels** (`act5_epilogue_015`)  
  *[Voice/Reverb/SFX: `nate_partner_easygoing_tenor` | emotion=`amused` | rate=1.03x | reverb=`phone_speaker_filter` | style: "Affectionate, enthusiastic awe over speakerphone"]*  
  "Seriously—an 1861 Columbiad bore-sight, two 1907 Edison bipolar dynamos, AND a buried 1859 brick Citadel? Save every sketch in your notebook for me, Nancy!"
- **Bea Marlowe** (`act5_epilogue_016`)  
  *[Voice/Reverb/SFX: `bea_friend_bright_soprano` | emotion=`amused` | rate=1.06x | reverb=`phone_speaker_filter` | style: "Bubbly, celebratory best-friend banter over speakerphone, playful mock-ultimatum pause after 'sketches—' and bright laugh on 'carry-on!'"]*  
  "Forget engineering sketches—Frankie and I demand at least four Coco Fog Sourdough Crisp Bars in your carry-on!"
- **Frankie Fayne** (`act5_epilogue_017`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`amused` | rate=1.04x | reverb=`phone_speaker_filter` | style: "Wry, triumphant hardware-hacker grin cutting in warmly, crisp pause at the dash before proud emphasis on '905-nanometer'"]*  
  "Speak for yourself, Bea—I framed a screenshot of that 905-nanometer Wayfarer Autonomous LiDAR bust above my router!"
- **Grant Harper** (`act5_epilogue_018`)  
  *[Voice/Reverb/SFX: `grant_brother_earnest_tenor` | emotion=`determined` | rate=1.02x | reverb=`phone_speaker_filter` | style: "Earnest, upbeat fellow-detective gratitude over speakerphone, slight pause before 'your terminal dump' and energized lift on 'since Seattle!'"]*  
  "Leo Harper and I owe you one too, Nancy—your terminal dump from the Palace just cracked three West Coast antiquities shell buyers we've been chasing since Seattle!"
- **Leo Harper** (`act5_epilogue_019`)  
  *[Voice/Reverb/SFX: `leo_brother_wry_baritone` | emotion=`amused` | rate=1.01x | reverb=`phone_speaker_filter` | style: "Dry, teasing brotherly chuckle, deadpan pause after 'though,' and affectionate stress on 'BEFORE you jump on the dock!'"]*  
  "Next time you're racing a midnight launch toward an island prison in pea-soup fog, though, maybe text us BEFORE you jump on the dock!"
- *-> Auto-advances to `epilogue_celebration_hub`*

##### Node `epilogue_closing_casebook_monologue` (*cinematic*)
- **Nancy Drew (2026 Sleuth)** (`act5_epilogue_020`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=0.96x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_notebook_pencil_jot` | sfxDuring=`sfx_cable_car_bell_single` | style: "Warm, reflective detective casebook closing voiceover, gentle linger on 'layers' as distant cable-car bells chime outside"]*  
  "San Francisco is a city built in layers—1854 Gold Rush brick beneath concrete cellblocks, 1907 brass clockwork ticking underneath Silicon Valley code, and fog that remembers every secret."
- **Nancy Drew (2026 Sleuth)** (`act5_epilogue_021`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=0.98x | reverb=`victorian_wood_parlor` | style: "Confident, satisfied smile stamping a leather casebook shut"]*  
  "With Dr. Tessa Sterling and Mira Bellamy in federal custody, Dante Castellano's family name cleared, and Ada Vance's Triad of the Gate finally shining in the light, I can officially stamp Case File #01—Shadows of the Golden Gate—closed."
- **Nancy Drew (2026 Sleuth)** (`act5_epilogue_022`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.99x | reverb=`victorian_wood_parlor` | sfxAfter=`foghorn_gg_south_tower` | style: "Spark of irrepressible curiosity teasing the next mystery"]*  
  "Well... right after I look at this curious postscript White Squirrel Maritime Co. just forwarded from a lighthouse keeper up the Pacific coast. After all, the fog never stays gone for long."
- *-> [Scene Complete]*

### Act 5 Environmental Inspection Bark Highlights (20 Total in Act 5)

- **`act5_bark_dock_beacon_fog`** (`zone_7a_alcatraz_powerhouse` • hotspot `hotspot_7a_lighthouse_sweep` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.96x | reverb=`coastal_open_air_fog` | sfxBefore=`foghorn_alcatraz_north` | style: "Hushed, atmospheric awe on a fog-swept island dock"]*  
    "Alcatraz Light cutting white blades through midnight Golden Gate fog every five seconds—and the mainland looks a hundred miles away."
- **`act5_bark_dock_black_ribs`** (`zone_7a_alcatraz_powerhouse` • hotspot `hotspot_7a_culprit_speedboats` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_002`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | reverb=`coastal_open_air_fog` | style: "Low tactical observation"]*  
    "Two rigid-hull inflatables tied off behind the coal dock—one marked with Marina yacht-club numbers, the other carrying federal Presidio dry-bags."
- **`act5_bark_powerhouse_empty_fuse_clip`** (`zone_7a_alcatraz_powerhouse` • hotspot `hotspot_7a_400a_fuse_block` • era `2026`) [Unless Flags: `solved_puzzle_06_alcatraz_powerhouse`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_003`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`underground_cable_vault` | sfxBefore=`sfx_locked_latch_rattle` | style: "Focused electrical inspection inside the rusting brick powerhouse"]*  
    "I need the right key—or a very clever mechanism—to open this. The auxiliary diesel busbar is missing its four-hundred-amp copper-ferrule cartridge fuse."
- **`act5_bark_powerhouse_synchroscope_dial`** (`zone_7a_alcatraz_powerhouse` • hotspot `hotspot_7a_westinghouse_synchroscope` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_004`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`underground_cable_vault` | style: "Respectful caution inspecting heavy three-phase switchgear"]*  
    "A 1939 industrial rotary synchroscope—close that breaker anywhere off twelve o'clock phase-zero and the generator torque will buck like a mule."
- **`act5_bark_powerhouse_1859_feeder_conduit`** (`zone_7a_alcatraz_powerhouse` • hotspot `hotspot_7a_citadel_conduit_plaque` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_005`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`underground_cable_vault` | style: "Intrigued historical discovery"]*  
    "Stamped into the cast-iron conduit collar: 'LOWER CITADEL SUMP & BROADWAY HOIST—U.S. ARMY QUARTERMASTER.' Even the Bureau of Prisons tapped the 1859 fortress wiring!"
- **`act5_bark_broadway_cellblock_tiers`** (`zone_7b_cellhouse_broadway` • hotspot `hotspot_7b_three_tier_gallery` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_006`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`eerie` | rate=0.95x | reverb=`alcatraz_steel_cellhouse` | sfxBefore=`sfx_floorboard_creak_02` | style: "Eerie, hushed whisper inside the cavernous penitentiary aisle"]*  
    "Walking down deserted Cellhouse Broadway at midnight... Every footstep rings off three tiers of cold steel bars."
- **`act5_bark_broadway_floor_hatch_locked`** (`zone_7b_cellhouse_broadway` • hotspot `hotspot_7b_citadel_iron_grating` • era `2026`) [Unless Flags: `passage_7b_alcatraz_citadel_hatch_open`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_007`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`alcatraz_steel_cellhouse` | sfxBefore=`sfx_locked_latch_rattle` | style: "Hushed excitement peering through iron floor bars"]*  
    "It's locked. Right in the center of concrete Broadway sits a wrought-iron floor grating older than the penitentiary itself—looking straight down into 1859 red brick!"
- **`act5_bark_broadway_times_square_sign`** (`zone_7b_cellhouse_broadway` • hotspot `hotspot_7b_broadway_painted_stencil` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_008`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`neutral` | rate=0.98x | reverb=`alcatraz_steel_cellhouse` | style: "Quiet observational note"]*  
    "Faded stencil paint where Broadway meets 'Times Square'—right above the original Civil War sally-port stairs."
- **`act5_bark_broadway_mira_cell_14d`** (`zone_7b_cellhouse_broadway` • hotspot `hotspot_7b_cell_14d_bars` • era `2026`) [Requires Flags: `rescued_mira_from_casemate`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_009`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1x | reverb=`alcatraz_steel_cellhouse` | style: "Wry, dryly amused detective remark"]*  
    "Cell Fourteen-D—guess Mira Bellamy got an early preview of federal hospitality courtesy of her own partner."
- **`act5_bark_citadel_brick_arches`** (`zone_7c_brick_citadel_vault` • hotspot `hotspot_7c_civil_war_masonry` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_010`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.99x | reverb=`citadel_flooded_masonry` | style: "Fascinated awe echoing across damp subterranean brickwork"]*  
    "Hand-laid 1859 Army brick arches and curved iron cannon-truck tracks—when they built the prison in 1909, they shaved off the top stories and used the Citadel as the basement!"
- **`act5_bark_citadel_dry_moat_cistern`** (`zone_7c_brick_citadel_vault` • hotspot `hotspot_7c_creeping_tidal_cistern` • era `2026`) [Unless Flags: `solved_puzzle_13_assay_triad_vault`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_011`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.05x | reverb=`citadel_flooded_masonry` | sfxBefore=`sfx_sluice_wheel_groan` | style: "Taut urgency watching dark water lap over brick mortar"]*  
    "Icy San Francisco Bay water is creeping up through the 1859 moat sluices inch by inch. Better not dawdle at the assay scale!"
- **`act5_bark_citadel_specific_gravity_plate`** (`zone_7c_brick_citadel_vault` • hotspot `hotspot_7c_1864_assay_plate` • era `2026`) [Unlocks Clue: `clue_1854_assay_specific_gravity_table`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_012`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`citadel_flooded_masonry` | sfxBefore=`sfx_notebook_pencil_jot` | style: "Sharp eureka clarity reading engraved Civil War brass"]*  
    "Hmm... look at that. Colonel Silas Hawthorne's 1864 ordnance plate: genuine 1854 California gold-electrum slugs displace exact milliliter marks, while inner ring B turns at a two-to-one gear ratio!"
- **`act5_bark_citadel_gold_slug_casket`** (`zone_7c_brick_citadel_vault` • hotspot `hotspot_7c_octagonal_slug_casket` • era `2026`)
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_013`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1x | reverb=`citadel_flooded_masonry` | style: "Close forensic scrutiny hefting Gold Rush bullion"]*  
    "Eight heavy octagonal fifty-dollar ingots stamped 'U.S. ASSAY OFFICE OF GOLD SAN FRANCISCO 1854'—and one of them has fresh tool scratches around its milled edge!"
- **`act5_bark_citadel_columbiad_treasury_door`** (`zone_7c_brick_citadel_vault` • hotspot `hotspot_7c_triad_vault_door` • era `2026`) [Unless Flags: `solved_puzzle_13_assay_triad_vault`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_014`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.98x | reverb=`citadel_flooded_masonry` | style: "Solemn, climactic resolve before the grand vault"]*  
    "Colonel Hawthorne's monumental 1864 Brass-and-Iron Columbiad Treasury Door—three concentric azimuth recesses waiting for the Bastion, Sea-Cliff, and Sentinel Rings."
- **`act5_bark_citadel_open_treasury_interior`** (`zone_7c_brick_citadel_vault` • hotspot `hotspot_7c_union_reserve_alcove` • era `2026`) [Requires Flags: `solved_puzzle_13_assay_triad_vault`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_015`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=0.96x | reverb=`citadel_flooded_masonry` | style: "Quiet, triumphant reverence"]*  
    "Sealed during the Civil War to keep San Francisco Bay out of privateer hands—and preserved without a scratch for a hundred sixty-two years."
- **`act5_bark_epilogue_restored_display_case`** (`zone_1a_parlor` • hotspot `hotspot_1a_epilogue_triad_display` • era `2026`) [Time: `day` | Requires Flags: `solved_puzzle_13_assay_triad_vault`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_016`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=0.99x | reverb=`victorian_wood_parlor` | style: "Bright, warm morning satisfaction in the sunlit parlor"]*  
    "All three interlocking rings of the Triad of the Gate gleaming beside Colonel Silas Hawthorne's 1864 Columbiad Sight in the morning sun—before the Park Service armor car escorts them to Fort Point."
- **`act5_bark_epilogue_sunlit_alamo_window`** (`zone_1a_parlor` • hotspot `hotspot_1a_epilogue_bay_window` • era `2026`) [Time: `day` | Requires Flags: `solved_puzzle_13_assay_triad_vault`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_017`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1x | reverb=`victorian_wood_parlor` | sfxAfter=`sfx_cable_car_bell_single` | style: "Cheerful, affectionate smile looking out over sunny San Francisco"]*  
    "Blue sky over Alamo Square, Painted Ladies shining like jewel boxes, and a Wayfarer Autonomous cruiser politely yielding to a Powell-Hyde cable car."
- **`act5_bark_epilogue_sourdough_and_snacks`** (`zone_1a_parlor` • hotspot `hotspot_1a_epilogue_tea_tray` • era `2026`) [Time: `day` | Requires Flags: `solved_puzzle_13_assay_triad_vault`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_018`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Warm, lighthearted delight"]*  
    "Steaming Pier 43 sourdough chowder, Eleanor's Earl Grey, and a whole ribbon-tied box of Coco Fog Sourdough Crisp Bars from Otis. Best case wrap-up ever."
- **`act5_bark_epilogue_ada_vance_tribute`** (`zone_1a_parlor` • hotspot `hotspot_1a_epilogue_1907_stereoscope` • era `2026`) [Time: `day` | Requires Flags: `solved_puzzle_13_assay_triad_vault`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_019`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.96x | reverb=`victorian_wood_parlor` | style: "Gentle, heartfelt kinship across time"]*  
    "Ada Vance's 1907 brass stereoscope and leather Cliff House diary—across a hundred nineteen years, she really was the best partner a detective could ask for."
- **`act5_bark_epilogue_julian_workbench`** (`zone_1a_parlor` • hotspot `hotspot_1a_epilogue_julian_dado` • era `2026`) [Time: `day` | Requires Flags: `solved_puzzle_13_assay_triad_vault`]
  - **Nancy Drew (2026 Sleuth)** (`bark_act5_alcatraz_020`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Playful, fond chuckle watching a humbled craftsman at work"]*  
    "Julian's French-polishing the parlor dado rail with three coats of shellac—under Eleanor's eagle eye."

---
## 8. Complete In-World Lore Document Compendium (1854 / 1864 / 1907 / 2026)

### Document `doc_1854_white_squirrel_manifest` — White Squirrel Maritime Co. — 1854 Gold Rush Bullion & Assay Manifest
- **Author:** Capt. Gideon Thorne, Master of Packet Brig Sea-Swallow (White Squirrel Maritime Co.) | **Date:** October 14, 1854 — Long Wharf, San Francisco | **Era:** `2026` | **Category:** `ledger_receipt` | **Zone:** `zone_2a_military_archive`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_1854_manifest_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.99x | reverb=`presidio_archive_hall` | sfxBefore=`sfx_telegraph_paper_rustle` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Intrigued archival discovery, measured investigative cadence, warm resonance"]*  
    "An 1854 White Squirrel Maritime Co. manifest—eight octagonal fifty-dollar gold slugs went straight from the San Francisco Assay Office to Silas Hawthorne at Fort Alcatraz."

```markdown
### PORT OF SAN FRANCISCO — COASTWISE BULLION & LIGHTERAGE MANIFEST
**Carrier:** White Squirrel Maritime Co., Pierhead #3, Commercial Street Long Wharf  
**Receiving Depository:** U.S. Assay Office of Gold, San Francisco (Brannan & Moffat Vault)  
**Tally Clerk Witness:** Sammy Moon, Acting Deputy Weigher  

---

Received aboard the copper-sheathed harbor lighter * Acorn* out of Sacramento River steamer *Antelope*, four iron-strapped oak chests of Mother Lode placer electrum from the Yuba and American River bars, refined and struck into octagonal fifty-dollar ingots bearing the eagle die **"U.S. ASSAY OFFICE OF GOLD SAN FRANCISCO — 880 THOUS. — 1854."**

| Lot Code | Stamp & Fineness | Ingot Count | Standard Dry Mass | Mean Specific Gravity | Custody Destination |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SF-1854-A** | 880 Thous. Native Electrum | 24 Octagonal Slugs | 83.5 g per slug | 17.4 g/cm³ (4.8 mL disp.) | Eastern Mail Steamer *Sonora* |
| **SF-1854-B** | 880 Thous. Native Electrum | 16 Octagonal Slugs | 83.5 g per slug | 17.4 g/cm³ (4.8 mL disp.) | Sub-Treasury Reserve Vault |
| **SF-1854-C** | 880 Thous. Native Electrum | 8 Calibration Slugs | 83.5 g per slug | 17.4 g/cm³ (4.8 mL disp.) | U.S. Corps of Engineers (Fort Alcatraz) |

> **Deputy Weigher's Margin Note (Sammy Moon):**  
> *Beware Barbary Coast coiners shaving edges and casting antimony-lead cores plated in thin Washoe gilt! An honest 1854 Commercial Street slug weighs 83.5 grams in dry air and displaces scarce 4.8 milliliters in clear bay cistern water; a base-metal core matched to the same scale beam must swell in bulk and push the meniscus past 7.4 milliliters.*

Delivered at slack flood tide to Brevet Maj. Silas Hawthorne, U.S. Engineers, at the Fort Alcatraz stone wharf under sealed Treasury warrant.
```

### Document `doc_1864_silas_triad_memorandum` — Col. Silas Hawthorne's Secret Memorandum: The Triad of the Gate
- **Author:** Col. Silas Hawthorne, Chief Engineer of Pacific Coast Defenses | **Date:** November 19, 1864 — Headquarters, Harbor of San Francisco | **Era:** `2026` | **Category:** `letter` | **Zone:** `zone_1e_hidden_staircase` | **Associated Items:** `item_ordnance_map_half_a` | **Unlocks Clues:** `clue_1864_ordnance_map_fragment` | **Condition:** Requires Flags: `passage_1e_victorian_staircase_open`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_1864_triad_memo_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.98x | reverb=`narrow_wainscot_passage` | sfxBefore=`sfx_telegraph_paper_rustle` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Hushed awe inside a dusty hidden staircase, crisp emphasis on the three rings"]*  
    "Listen to this: in 1864, Colonel Silas Hawthorne sealed an emergency Union gold reserve beneath Alcatraz's brick Citadel and split the lock across three rings—Bastion, Sea-Cliff, and Sentinel."

```markdown
### SECRET & CONFIDENTIAL — FOR THE SECRETARY OF WAR ALONE
**Subject:** Emergency Custody of the Pacific Bullion Reserve & Submarine Torpedo Charts ("The Triangle of Fire")

Sir,

Since the seizure of the Confederate schooner *J. M. Chapman* in this harbor last spring, our provost marshals have uncovered fresh designs by Knights of the Golden Circle sympathizers to bribe night watchmen at the Custom House and intercept the Panama bullion steamers outside the Heads. Should San Francisco's gold shipments falter for sixty days, Union credit upon the Atlantic seaboard must suffer grievously.

By secret nocturnal lighter, I have transferred the Treasury's emergency unminted reserve—together with my complete galvanic submarine harbor-mine schematics spanning the Golden Gate narrows—into the flood-proof subterranean brick casemate beneath **Fort Alcatraz's 1859 Citadel**.

To guarantee that neither treason within a single garrison nor coercion of my own person may ever surrender that vault, I have forged a three-part mechanical cipher upon the inner Columbiad Treasury Door, styled **The Triad of the Gate**:

1. **The Bastion Ring (First Circle):** Concealed behind the movable granite ashlar of the sea-wall counterscarp at **Fort Point**, sighted only by the southern barbette 10-inch Columbiad.
2. **The Sea-Cliff Ring (Second Circle):** Entrusted to the U.S. Signal Corps lookouts upon **Point Lobos** above the Seal Rocks surf, keyed to the ebb-tide basalt cavern below the headland.
3. **The Sentinel Ring (Third Circle):** Retained within the **Presidio** coastal signal depot, governing the inner 2:1 differential gear train of the vault lock.

Until peace is restored—or my descendants receive lawful order from the Republic—no single hand shall turn the Triad alone.

Respectfully submitted,  
**Silas Hawthorne**, Col., U.S. Corps of Engineers
```

### Document `doc_1864_point_lobos_wigwag_telegram` — War Department Encrypted Wig-Wag & Morse Strip — Point Lobos Station
- **Author:** Lt. Caleb Mercer, U.S. Army Signal Corps (Point Lobos Lookout) | **Date:** December 3, 1864 — 04:40 PM (Heavy Coastal Fog) | **Era:** `2026` | **Category:** `telegram_1864` | **Zone:** `zone_2a_military_archive` | **Associated Items:** `item_wigwag_cipher_disc` | **Unlocks Clues:** `clue_wigwag_codeword_bastion` | **Condition:** Requires Flags: `met_tessa_sterling`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_1864_wigwag_telegram_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`presidio_archive_hall` | sfxBefore=`sfx_wigwag_disc_click` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Focused cryptographic breakthrough, brisk confident pacing"]*  
    "Aligning outer A to index key G on the Union Signal Corps disc decodes the torn Point Lobos telegraph tape right into plain English: BASTION-SOUTH-TIER."

```markdown
### U.S. ARMY SIGNAL CORPS — FIELD TELEGRAPH & MYER DISC RECORD
**Origin:** Point Lobos Semaphore & Bain Chemical Telegraph Post  
**Recipient:** Chief Ordnance Clerk, Presidio Reading Barracks  
**Cipher Wheel Protocol:** Union Two-Ring Brass Wig-Wag Disc (Align Outer **A** to Quadrant Index Key)

---

#### I. Reassembled Paper Tape (American Morse & Myer Flag Numerals)
```text
STRIP 1 (TORN LEFT):   -...  .-  ...  -  ..  ---  -.   [ENCIPHERED SHIFT +6: H G Y Z O U T]
STRIP 2 (CENTER):      --  ...  ---  ..-  -  ....      [WIG-WAG GROUPS: 2121 / 222 / 112 / 2 / 122]
STRIP 3 (TORN RIGHT):  -  ..  .  .-.                   [CHECKSUM: QUADRANT MOUNT LETTER = 'G']
```

#### II. Signal Officer's Endorsement
> *Fog closed across the Golden Gate at three bells; flag torch invisible beyond Mile Rock. Transmitted Col. Hawthorne's Bastion Ring casemate index by insulated subterranean gutta-percha wire. Set brass cipher ring Outer 'A' opposite the index letter stamped upon the Colonel's parlor Columbiad sight plaque (**G**), then read plaintext directly:*
>
> **DECODED DIRECTIVE:** `BASTION-SOUTH-TIER`

Present this decoded slip at the Fort Point sally port to inspect the upper barbette traverse rails.
```

### Document `doc_1864_coastal_artillery_azimuth_ledger` — Golden Gate Triangle of Fire — Azimuth & Acoustic Foghorn Table
- **Author:** U.S. Coastal Artillery Survey, Presidio Battery Overlook | **Date:** December 11, 1864 (Acoustic Diaphone Revision, 1938) | **Era:** `2026` | **Category:** `ledger_receipt` | **Zone:** `zone_2b_battery_overlook` | **Associated Items:** `item_helmholtz_resonator_gauge` | **Unlocks Clues:** `clue_battery_azimuth_plaque`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_1864_azimuth_table_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`coastal_open_air_fog` | sfxBefore=`sfx_notebook_pencil_jot` | style: "Brisk outdoor observation over coastal breeze, clear articulation of numbers"]*  
    "Every foghorn around the Golden Gate sings a different musical note—South Tower booms low B-flat at fifty-eight hertz, Mid-Span blasts twice in E-flat, and the Columbiad sights 312 degrees northwest at plus 7.5 degrees."

```markdown
### COASTAL ARTILLERY BORE-SIGHT & ZERO-VISIBILITY ACOUSTIC RANGE TABLE
**Station:** Presidio Concrete Battery Overlook -> Fort Point South Barbette Tier  
**Reference Weapon:** 10-Inch Rodman Smoothbore Columbiad (Barbette Pintle Mount #4)

---

#### Part I — Col. Hawthorne's Counterscarp Pointer Calibration
To sight the movable granite ashlar block concealing the 1858 sea-wall counterscarp latch without firing live shot:
* **Iron Traverse Rail Azimuth:** `312° NW` (True Bearing across Golden Gate Narrows)
* **Breech Quoin Elevation:** `+7.5°` (Insert graded oak wedges `5.0°` + `2.5°` beneath breech)

#### Part II — Golden Gate Navigation Foghorn Acoustic Signatures
When summer or winter advection fog obscures Marin headlands, tune the brass **Helmholtz Acoustic Gauge** to isolate each station's fundamental pitch and time the masonry echo delay (*v_sound ≈ 1,105 ft/s in 52°F salt mist*):

| Fog Signal Station | Musical Pitch | Fundamental Hz | Blast Cadence | Cycle Period | Acoustic Note |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **South Tower Diaphone** | `B♭1` | `58.27 Hz` | `2.0s ON` / `16.0s OFF` | `18.0s` | Deep chest-rattling boom; mixes with eucalyptus wind at Presidio Overlook |
| **Mid-Span Channel Horn** | `E♭2` | `77.78 Hz` | `1.0s ON, 1.0s OFF, 1.0s ON` | `20.0s` | Signature double-blast directly overhead Fort Point barbette |
| **Lime Point Marin Horn** | `G2` | `98.00 Hz` | `1.5s ON` / `13.5s OFF` | `15.0s` | Higher cross-channel blast echoing sharply off north scarp masonry |
| **Alcatraz North Signal** | `A1` | `55.00 Hz` | `1.2s ON` / `10.8s OFF` | `12.0s` | Low island hazard horn audible from Pier 43 and Alcatraz dock |
```

### Document `doc_1858_fort_point_counterscarp_blueprint` — Fort Point Sea-Wall Counterscarp & Casemate Ventilation Blueprint
- **Author:** Col. Silas Hawthorne, U.S. Corps of Engineers | **Date:** August 22, 1864 — Fort Point Masonry Office | **Era:** `2026` | **Category:** `blueprint` | **Zone:** `zone_4d_counterscarp_gallery` | **Associated Items:** `item_artifact_bastion_ring` | **Unlocks Clues:** `clue_foghorn_triangulation_bearing`, `clue_bastion_ring_tidal_coordinates` | **Condition:** Requires Items: `item_artifact_bastion_ring`, Requires Flags: `passage_4d_fort_counterscarp_open`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_1858_counterscarp_plan_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.97x | reverb=`fort_point_brick_casemate` | sfxBefore=`sfx_telegraph_paper_rustle` | style: "Low echoing whisper inside damp Civil War masonry, excited discovery"]*  
    "Look inside the Bastion Ring's rim—micro-engraved coordinates for the Point Lobos basalt sea-cave, warning that the tidal basins above it have to be drained below one-point-five feet."

```markdown
### ARCHITECTURAL SECTION — FORT POINT COUNTERSCARP & CASEMATE TIER II
**Drawing No.:** FP-1864-CS-09 (Linen Tracing in Waterproof India Ink)

---

```text
  [BARBETTE ROOF: 10" COLUMBIAD]  ---- Sightline 312° NW / +7.5° ----> [CARVED ASHLAR KEYSTONE]
                |                                                                 |
  [CASEMATE TIER II POWDER MAGAZINE]                                   [1858 COUNTERSCARP GALLERY]
     +-- High Brick Ventilation Embrasure (7'6" Up)                       +-- Bastion Ring Niche
     +-- Exterior Iron Drop-Bar & Overhead Ringbolt                       +-- Harbor Mine Conduit
```

#### Engineer's Security & Emergency Egress Notes
1. **Counterscarp Release:** Depressing the mason's compass-rose keystone pivots a balanced granite block inward on bronze trunnions, exposing the submarine cable gallery and the **Bastion Ring** reliquary.
2. **Magazine Grate Precaution:** The Casemate Tier II powder magazine is fitted with an exterior wrought-iron drop-bar to foil saboteurs. Should an ordnance officer ever be barred inside by accident or treachery, an **iron ringbolt** sits directly outside the upper brick ventilation embrasure: a sponge-ramrod lashed with copper percussion wire to a block hook and counterbalanced by a shot canister will draw the outer drop-bar silently upward.
3. **Second Ring Bearing (Etched Inside the Bastion Ring):**  
   *Seek the basalt sea-cavern beneath Point Lobos headland (`37°46'49" N, 122°30'48" W`) only when the **Sutro tidal catch-basins are sluiced below 1.5 feet**.*
```

### Document `doc_1859_citadel_assay_displacement_plate` — 1864 Alcatraz Citadel Vault Plate: Archimedes Assay & 2:1 Triad Gear Ratio
- **Author:** Col. Silas Hawthorne & U.S. Assay Office of Gold | **Date:** November 28, 1864 — Subterranean Citadel, Fort Alcatraz | **Era:** `2026` | **Category:** `ledger_receipt` | **Zone:** `zone_7c_brick_citadel_vault` | **Associated Items:** `item_1854_octagonal_gold_slugs` | **Unlocks Clues:** `clue_1854_assay_specific_gravity_table` | **Condition:** Requires Flags: `passage_7b_alcatraz_citadel_hatch_open`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_1859_assay_plate_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.05x | reverb=`citadel_flooded_masonry` | sfxBefore=`sfx_gold_slug_water_plunge` | style: "Urgent high-stakes deduction over creeping bay tidewater, sharp focus"]*  
    "A lead-core counterfeit weighs the same 83.5 grams in air, but lead is way less dense than gold—so it'll displace 7.5 milliliters of water instead of 4.8! And the Triad rings turn on a two-to-one gear ratio."

```markdown
### FORT ALCATRAZ CITADEL — COLUMBIAD TREASURY VAULT OPERATING PLATE
*(Engraved Naval Brass Plate Bolted Beside the Tidal Cistern Balance Beam)*

---

#### WARNING: TIDAL FLOOD-CISTERN DEADMAN INTERLOCK
Opening the outer Triad bezel engages the subterranean bay sluice timer. To arrest the floodgate and retract the seven bronze vault bolts, **seven genuine 1854 San Francisco Assay Office $50 octagonal slugs** must rest in the counterweight cradle—and **every base-metal forgery must be cast aside**.

#### Step I — Archimedes Hydrostatic Displacement Test
A syndicate lead-antimony or gilded base-core counterfeit may be filed to match an honest ingot's dry mass (`83.5 grams`) on the brass balance beam, **but it cannot falsify volume in water**:

| Ingot Composition | Dry Beam Mass | Specific Gravity (ρ) | Graduated Cylinder Displacement | Vault Action |
| :--- | :--- | :--- | :--- | :--- |
| **1854 Native Gold-Electrum (880 Fine)** | `83.5 g` | `17.4 g/cm³` | **`4.8 mL`** rise | **AUTHENTIC — SLOT IN CRADLE** |
| **Pure Fine Bullion Reference (999 Fine)** | `83.5 g` | `19.3 g/cm³` | `4.3 mL` rise | *(Mint Reference Only)* |
| **Gilded Lead-Antimony Counterfeit** | `83.5 g` | `11.1 g/cm³` | **`7.5 mL`** rise | **FORGERY — REJECT OR FLOOD!** |

#### Step II — Differential Triad Ring Coupling
Seat the **Bastion Ring** (Outer), **Sea-Cliff Ring** (Middle), and **Sentinel Ring** (Inner) onto the central Columbiad spindle. Note the hidden planetary pinion:
* Rotating **Outer Ring A** drives **Middle Ring B** at an exact **`2:1` gear ratio** (`30°` on Bastion advances Sea-Cliff by `15°`), while the **Sentinel Ring** decouples only when the Point Lobos horizon line bridges Fort Point to Alcatraz.
```

### Document `doc_1864_alcatraz_citadel_treasury_manifest` — 1864 Union Citadel Emergency Reserve & Submarine Harbor-Mine Ledger
- **Author:** Col. Silas Hawthorne, Chief Engineer, Pacific Division | **Date:** December 24, 1864 — Sealed Inside the Triad Treasury Vault | **Era:** `2026` | **Category:** `ledger_receipt` | **Zone:** `zone_7c_brick_citadel_vault` | **Unlocks Clues:** `clue_alcatraz_triad_treasury_manifest` | **Condition:** Requires Flags: `solved_puzzle_13_assay_triad_vault`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_1864_citadel_manifest_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=0.96x | reverb=`citadel_flooded_masonry` | sfxBefore=`sfx_triad_vault_interlock` | style: "Warm triumphant wonder inside the vaulted brick chamber, reverent finish"]*  
    "Here it is—Silas Hawthorne's complete 1864 treasury manifest and harbor-mine blueprints, preserved untouched beneath Alcatraz for over a hundred and sixty years, dedicated to all of San Francisco."

```markdown
### INVENTORY OF THE GOLDEN GATE EMERGENCY RESERVE (SEALED DEC. 24, 1864)
**Repository:** Subterranean Brick Casemate Vault #1, 1859 Citadel, Alcatraz Island  
**Condition Upon Unsealing:** Intact — Dry Lime-Mortar Vaulting Unbreached for 162 Years

---

1. **Bullion Chests I–IV:** Uncirculated 1854 San Francisco Assay Office octagonal $50 gold plates, pioneer private mint dies (Kellogg & Co., Wass, Molitor & Co.), and Mother Lode quartz-gold specimens preserved as sovereign collateral for the Union Pacific coast.
2. **Ordnance Folio V:** Complete linen-backed blueprints of Col. Silas Hawthorne's **Galvanic Submarine Harbor-Mine Network**, linking Fort Point, Lime Point, and Alcatraz via armored gutta-percha firing cables—verified de-energized and rendered inert upon Lee's surrender.
3. **Personal Codicil to the Hawthorne & Vance Custodians:**

> *To whichever descendant or faithful friend finally aligns the Bastion, Sea-Cliff, and Sentinel Rings:*  
> *Gold mined in panic buys cannon; history preserved in trust builds a city. Should San Francisco outlive the perils of our century, deliver these assay plates and engineering folios neither to speculators nor to private syndicates, but to a free public collection open to every citizen who looks out across the fog of the Golden Gate.*  
> — **Silas Hawthorne**, Christmas Eve, 1864
```

### Document `doc_1896_sutro_baths_sluice_diagram` — 1896 Sutro Baths Basin Capacities & Point Lobos Sluice Schedule
- **Author:** Chief Hydraulic Engineer, Sutro Baths & Point Lobos Estate | **Date:** March 14, 1896 — Adolph Sutro's Lands End Baths | **Era:** `2026` | **Category:** `blueprint` | **Zone:** `zone_5a1_lands_end_terrace` | **Associated Items:** `item_rusted_sluice_valve_wheel` | **Unlocks Clues:** `clue_sutro_1896_tide_table` | **Condition:** Requires Flags: `act3_started`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_1896_sutro_sluice_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`coastal_open_air_fog` | sfxBefore=`sfx_sluice_wheel_groan` | style: "Clear analytical outdoors voice over crashing Pacific surf, steady pacing"]*  
    "According to this 1896 Sutro Baths diagram, if we dump water into the West Pool before emptying Gate 4 to the ocean first, it'll overtop the six-foot seawall—we have to drain from seaward back toward the cave."

```markdown
### SUTRO BATHS TIDAL CATCH-BASIN & SEA-CAVE SLUICE OPERATING DIAGRAM
**Total Reservoir Capacity:** 1,805,000 Gallons (Fed by Natural Pacific Wave Catch-Wall)  
**Critical Overflow Limit:** West Seawall Pool **MUST NOT EXCEED `6.0 ft`** (`VI` on Roman-numeral masonry gauge) or surf back-pressure will breach the outer cofferdam!

---

#### I. Four-Gate Sluice Manifold Geometry
```text
 UPPER CATCH BASIN   (9.0 ft / cap 9.0 ft) -- Gate 1 --> WEST SEAWALL POOL (4.0 ft / cap 6.0 ft)
 MIDDLE THERMAL POOL (5.0 ft / cap 6.0 ft) -- Gate 2 --> WEST SEAWALL POOL
 CAVE THRESHOLD POOL (4.5 ft / cap 8.0 ft) -- Gate 3 --> MIDDLE THERMAL POOL
 WEST SEAWALL POOL                         -- Gate 4 --> PACIFIC EBB-TIDE OUTLET
```

#### II. Ebb-Tide Sea-Cave Inspection Sequence
To expose the **Point Lobos Basalt Sea-Cave** archway (`Threshold < 1.5 ft`) for tunnel survey without overtopping the West Seawall:
1. Seat the removable cast-iron handwheel onto **Gate 4 (Ocean Outlet)** during falling ebb tide and **drain the West Seawall Pool** out to sea (`4.0 ft -> 0.0 ft`).
2. Open **Gate 2** to transfer the **Middle Thermal Pool** into the emptied West Seawall Pool (`5.0 ft -> 0.0 ft`).
3. Open **Gate 3** to draw down the **Cave Threshold Pool** into the Middle Basin until the basalt sill drops **below `1.5 ft`** (`I-1/2` mark).
4. Dog **Gate 4** shut before the next Pacific swell, then release the inspection latch.
```

### Document `doc_1907_ada_sea_cave_leather_diary` — Ada Vance's Leather Engineering Diary (Sept 6, 1907)
- **Author:** Ada Vance, Electrical Drafter & Sutro Estate Archivist | **Date:** September 6, 1907 — 11:00 PM (Point Lobos Headland) | **Era:** `2026` | **Category:** `diary` | **Zone:** `zone_5a3_basalt_sea_cave` | **Associated Items:** `item_ada_copper_stereoscope` | **Unlocks Clues:** `clue_ada_vance_1907_diary` | **Condition:** Requires Flags: `passage_5a3_point_lobos_cave_open`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_1907_ada_diary_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=0.96x | reverb=`basalt_sea_cave_surf` | sfxBefore=`sfx_telegraph_paper_rustle` | sfxAfter=`sfx_stereoscope_thunder_transition` | style: "Hushed breathless chills over echoing sea-cave surf, building into dramatic realization"]*  
    "September 6th, 1907, eleven o'clock PM... 'If the Hawthorne family ever finds this chest, look through the glass—and trace every switch my hands touch tonight.' Ada Vance wrote this the night before the Victorian Cliff House burned!"

```markdown
### PRIVATE ENGINEERING JOURNAL OF Ada Vance
*(Bound in salt-stained morocco leather inside a verdigris copper dispatch chest; inner flyleaf bears an October 2026 penciled note in Otis 'Grip' Kowalski's hand: "Moved from Grandma Magda Kowalski's Cable Barn trunk back to the sea-cave niche—no Marina tech vultures touch Miss Vance's trust.")*

---

**September 6th, 1907 — Eleven o'clock PM.**

If the Hawthorne family ever finds this chest, **look through the brass stereoscope glass—and trace every switch my hands touch tonight.**

Ever since last April's terrible Earthquake and Fire reduced downtown San Francisco's brick vaults to ash, the waterfront jackals calling themselves *The Barbary Ring* have hunted Colonel Silas Hawthorne's coastal rings like bloodhounds. Two hours ago, my apprentice Magda Kowalski slipped down the service stair white as chalk: the syndicate's men have bribed the night watchman on Point Lobos Road and mean to force the Cliff House shutters before midnight!

The entire eight-story gingerbread château is closed to the public for electrical rewiring, yet fortune leaves me three instruments:
1. Down in the cliffside machinery gallery, the **twin Edison bipolar DC dynamos** still turn on steam bypass—though storm surges threaten to arc the commutators unless fresh carbon brushes are seated and both Weston needles are balanced at **`115 Volts`** before throwing the paralleling blade.
2. Energizing that bus powers the pneumatic lens hoist up to the **Eighth-Story Turret Camera Obscura**, where Captain Forsyth aboard the U.S. Revenue Cutter *Bear* is flashing five prime cam-gear ratios from beyond Seal Rocks.
3. At dawn, dray movers are scheduled to cart the promenade's coin-operated fortune-teller—***"The Golden Gate Oracle"***—downtown for safe storage. None of the Barbary Ring's thugs will suspect a carnival mannequin! I shall lock the **Sea-Cliff Ring** inside her five-cam brass escapement and vanish down Mr. Sutro's basalt sea-cave before they breach the parlor doors.

Pray heaven this grand wooden castle survives the morning.
```

### Document `doc_1907_barbary_ring_extortion_note` — Barbary Ring Midnight Demand Slipped Beneath the Cliff House Shutters
- **Author:** The Harbor Factors (Barbary Coast Syndicate) | **Date:** September 6, 1907 — 10:15 PM | **Era:** `1907` | **Category:** `letter` | **Zone:** `zone_5b1_1907_ocean_parlor` | **Condition:** Era: `1907`, Requires Flags: `era_is_1907`
- **Spoken Read-Aloud Excerpt:**
  - **Ada Vance (1907 Sleuth)** (`doc_1907_barbary_note_001`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=0.98x | reverb=`cliff_house_1907_parlor` | sfxBefore=`sfx_telegraph_paper_rustle` | style: "Poised 1907 electrical engineer, steely resolve beneath warm Victorian diction"]*  
    "They clipped the Point Lobos telephone wire and bought off the watchman... Well, gentlemen, I wired every circuit in this Cliff House myself, and you are not laying a finger on the Sea-Cliff Ring."

```markdown
### UNSIGNED WARNING — PINNED BY CASE-KNIFE TO THE OCEAN PARLOR VESTIBULE

Miss Vance,

Do not trouble yourself cranking the telephone magneto; the Point Lobos wire was clipped beside the Sutro depot twenty minutes ago, and your night watchman is drinking whiskey in our dray wagon.

When the City Hall hall-of-records burned last year, two waterfront houses—one from the Pacific Mail slips, one from the North Beach piers—paid good gold for the charred Presidio ordnance index. We know Colonel Hawthorne left the **Second Brass Circle** in care of the Point Lobos station, and we know it sits tonight under this roof.

Set the **Sea-Cliff Ring** upon the mahogany register counter and unbolt the east carriageway before **twelve strokes of midnight**. Try the upper Cliff Road, or meddle with those dynamo switches belowstairs, and neither you nor Mr. Sutro's painted matchbox palace will see the sun rise over Ocean Beach.

— **THE HARBOR FACTORS**
```

### Document `doc_1907_edison_bipolar_dynamo_chart` — Cliffside Edison Bipolar DC Switchboard & Paralleling Load Chart
- **Author:** Ada Vance, Sutro Estate Electrical Drafter | **Date:** September 4, 1907 — Cliffside Machinery Gallery | **Era:** `1907` | **Category:** `blueprint` | **Zone:** `zone_5b3_1907_edison_dynamo` | **Associated Items:** `item_1907_commutator_brush_set` | **Condition:** Era: `1907`, Requires Flags: `era_is_1907`
- **Spoken Read-Aloud Excerpt:**
  - **Ada Vance (1907 Sleuth)** (`doc_1907_dynamo_chart_001`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`curious` | rate=1.01x | reverb=`victorian_brick_cellar` | sfxBefore=`sfx_knife_switch_clunk` | style: "Crisp technical precision over humming 1907 DC machinery, calm under storm pressure"]*  
    "Seat the fresh carbon brushes on Dynamo Two, rock the brush yoke until the sparking stops, and hold both Weston voltmeters steady at 115 volts before throwing the main paralleling switch."

```markdown
### EDISON TYPE-H BIPOLAR DC DYNAMO PARALLELING INSTRUCTIONS (115V BUS)
**Switchboard Panel:** White Italian Marble Busbar — Cliffside Lower Gallery (Zone 5B-3)  
**Connected Critical Load:** Pneumatic Turret Hoist & Eighth-Story Periscope Arc Shutter (`230 Amps @ 115V DC`)

---

#### Operating Procedure During Coastal Storm Load Spikes
1. **Commutator Brush Replacement:** Dynamo B's carbon brushes wore down during Tuesday's gala test. Unlock the brush yoke and seat the fresh **copper-plated carbon commutator brushes** from the Ocean Parlor scaffolding before opening the steam throttle.
2. **Neutral-Plane Spark Suppression:** As upstairs promenade lamps flicker in the wind, rock each machine's **brush rocker lever** notch by notch until the blue commutator arcing ceases. The two machines run dark at different notches: find each one by its own sparks.
3. **Governor & Field Trim:** Balance steam governor speed against the shunt field rheostat until **both Weston Illuminated-Dial Voltmeters** settle on the red **`115 V`** index.

| Dynamo Unit | Armature Speed | Brushes | Paralleling Rule |
| :--- | :--- | :--- | :--- |
| **Dynamo A (No. 1, Seaward)** | `1,150 RPM` | Running set | Hold its needle on `115 V` alongside Dynamo B |
| **Dynamo B (No. 2, Landward)** | `1,150 RPM` | Fresh set from the parlor | Close center copper knife switch **ONLY** with both needles on `115 V` |

> **CAUTION:** Throwing the central marble paralleling switch while one machine lags below `105V` will motorize the weaker armature and trip the pneumatic hoist clutch!
```

### Document `doc_1907_camera_obscura_refraction_log` — Eighth-Story Turret Camera Obscura Optical & Revenue Cutter Log
- **Author:** Ada Vance — Cliff House Observation Turret | **Date:** September 6, 1907 — 11:25 PM | **Era:** `1907` | **Category:** `ledger_receipt` | **Zone:** `zone_5b2_1907_camera_obscura` | **Associated Items:** `item_1907_meniscus_lens` | **Unlocks Clues:** `clue_1907_cutter_semaphore_coords` | **Condition:** Era: `1907`, Requires Flags: `solved_puzzle_04_1907_edison_dynamo`
- **Spoken Read-Aloud Excerpt:**
  - **Ada Vance (1907 Sleuth)** (`doc_1907_obscura_log_001`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`determined` | rate=1x | reverb=`turret_camera_obscura_1907` | sfxBefore=`sfx_camera_obscura_lens_slide` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Hushed excitement inside a darkened wooden optical turret while rain lashes the glass"]*  
    "There's the revenue cutter's lantern right across the projection table! Seventeen, eleven, twenty-three, thirteen, nineteen—five prime cam gears that nobody can brute-force before dawn."

```markdown
### TURRET CAMERA OBSCURA — OPTICAL CALIBRATION & CUTTER SEMAPHORE DISPATCH
**Turret Elevation:** 192 Feet Above Mean Tide (Eighth-Story Octagonal Cupola)  
**Offshore Vessel:** U.S. Revenue Cutter *Bear*, Hove-To 600 Yards West of Seal Rocks

---

#### I. Dual Meniscus Periscope Alignment
* Seat the hoisted **crown-glass meniscus objective lens** into Upper Tube Slot B.
* Rotate the overhead brass **45° roof mirror wheel** to Azimuth `258° WSW` (Seal Rocks Channel).
* Balance Upper Focal Vernier (`+380 mm`) against Lower Field Vernier (`-190 mm`) until the storm-tossed lantern flashes resolve sharply onto the concave white plaster projection table.

#### II. Recorded Cutter Shutter-Lantern Coordinates -> Prime Cam-Tooth Sequence
Captain Forsyth transmitted the five coastal grid intersections agreed upon with Professor Hawthorne's father, mapping directly to the five prime-numbered brass cam gears prepared for the automaton lock:

| Flash Group | Projected Seal Rocks Grid | Encoded Prime Cam-Gear Tooth Count | Automaton Spindle |
| :---: | :---: | :---: | :---: |
| **1st Signal** | Sector **C-17** (North Rock Reef) | **`17 Teeth`** | Spindle I |
| **2nd Signal** | Sector **A-11** (Arch Rock Surge) | **`11 Teeth`** | Spindle II |
| **3rd Signal** | Sector **E-23** (Mile Rock Channel) | **`23 Teeth`** | Spindle III |
| **4th Signal** | Sector **B-13** (Sutro Catch-Wall) | **`13 Teeth`** | Spindle IV |
| **5th Signal** | Sector **D-19** (Basalt Cave Arch) | **`19 Teeth`** | Spindle V |

**Master 1907 Combination:** `17 — 11 — 23 — 13 — 19`
```

### Document `doc_1907_golden_gate_oracle_patent` — Patent & 5-Cam Escapement Schematic: 'The Golden Gate Oracle' Automaton
- **Author:** Pacific Novelty Works & Ada Vance (Custom Escapement) | **Date:** June 12, 1904 / Modified September 6, 1907 | **Era:** `1907` | **Category:** `blueprint` | **Zone:** `zone_5b1_1907_ocean_parlor` | **Associated Items:** `item_1907_sea_cliff_ring` | **Unlocks Clues:** `clue_1907_oracle_cam_tooth_ratios` | **Condition:** Era: `1907`, Requires Flags: `solved_puzzle_11_1907_camera_obscura`
- **Spoken Read-Aloud Excerpt:**
  - **Ada Vance (1907 Sleuth)** (`doc_1907_oracle_patent_001`)  
    *[Voice/Reverb/SFX: `ada_1907_victorian_mezzo` | emotion=`amused` | rate=0.98x | reverb=`cliff_house_1907_parlor` | sfxBefore=`sfx_oracle_servo_whir` | style: "Clever quiet pride, intimate mechanical craftsmanship, gentle clockwork rhythm"]*  
    "Normal nickels only trigger her fortune cards—unless someone opens the lower cabinet apron and meshes the five brass cams to 17, 11, 23, 13, and 19, the Sea-Cliff Ring will stay safe inside her clockwork for a hundred years."

```markdown
### MECHANICAL SCHEMATIC — COIN-OPERATED FORTUNE AUTOMATON ("THE GOLDEN GATE ORACLE")
**Cabinet Serial:** PNW-1904-SUTRO-07 (Mahogany, Beveled Crown Glass & Porcelain Automaton Bust)  
**Drive Train:** 1904 1/8-HP Induction Motor + Five-Spindle Brass Geneva Escapement

---

```text
   [NICKEL COIN CHUTE] ---> [PRIMARY WORM SHAFT]
                                    |
     +------------------------------+------------------------------+
     |              |               |               |              |
 [SPINDLE I]   [SPINDLE II]   [SPINDLE III]   [SPINDLE IV]    [SPINDLE V]
  (17-Tooth)    (11-Tooth)     (23-Tooth)      (13-Tooth)     (19-Tooth)
     \              \               |               /              /
      +--------------> [SECRET VELVET RELIQUARY DRAWER] <---------+
                        (Holds Triad #2: Sea-Cliff Ring)
```

#### Ada Vance's Modification Endorsement (11:48 PM)
Standard five-cent play engages only the upper fortune-card fan and painted head nod. Only when a mechanic opens the lower mahogany maintenance apron with a long-shank cabinet hex wrench and meshes the **five prime brass cams in exact order (`17 - 11 - 23 - 13 - 19`)** do all five notch detents align on a single revolution—releasing the hidden velvet reliquary tray behind the fortune chute!

*Drayage Tag Attached:* Consigned 6:00 AM Sept. 7, 1907 (first dray wagon) to Sutro Estate Storage Barn (subsequently exhibited at Chutes-at-the-Beach / Playland, 1970s Cliff House Musée, and Pier 45 Fisherman's Wharf).
```

### Document `doc_1907_scorched_pythia_ocr_reconstruction` — Pythia AI Multispectral Scan — Scorched 1907 Cliff House Fire Fragment
- **Author:** Pythia AI Heritage Vision Pipeline (Curator Copy: Dr. Tessa Sterling) | **Date:** October 29, 2026 (Source Fragment: Sept 7, 1907) | **Era:** `2026` | **Category:** `email_memo` | **Zone:** `zone_2a_military_archive` | **Unlocks Clues:** `clue_scorched_1907_archive_scans` | **Condition:** Requires Flags: `solved_puzzle_07_wigwag_cipher`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_1907_scorched_ocr_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.03x | reverb=`presidio_archive_hall` | sfxBefore=`sfx_telegraph_paper_rustle` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Sudden sharp realization in a quiet archive hall, hushed intensity"]*  
    "Hold everything—Pythia AI's infrared scan recovered a burned 1907 Cliff House fire fragment proving Ada Vance sealed something inside 'The Golden Gate Oracle' right before the fire, and someone suppressed the page from the catalog!"

```markdown
### Pythia AI — SHORTWAVE-IR CARBONIZED INK RECOVERY REPORT
**Archive Lot:** Presidio Box 1907-C, Fragment #14 (*Salvaged from Point Lobos Flue-Fire Debris, Sept 7, 1907*)  
**Custodian Sign-Off:** Dr. Tessa Sterling (Marked: *SUPPRESS FROM PUBLIC CATALOG*)

---

```text
[SWIR 1450nm RECONSTRUCTION — CONFIDENCE 94.8%]
"...05:45 A.M., Sept. 7, 1907 — Cleared East Promenade before defect in kitchen chimney
ignited upper redwood mansard. Dray Wagon #4 hauled four coin-operated cabinets prior to
blaze, viz.: (1) Laughing Sailor, (2) Electric Grip Tester, (3) Sultan's Band, and
(4) 'THE GOLDEN GATE ORACLE' — personally bolted & sealed at midnight by Drafter
Ada Vance..."
[REMAINDER OF PAGE MANUALLY REDACTED BY CURATOR ACCOUNT: ARCHIVE_CURATOR_Sterling]
```

#### Handwritten Sticky Note Clipped to Printout
> *Mira — Your neural ink pass actually pulled 'Ada Vance' and 'Golden Gate Oracle' straight off blackened carbon! That cabinet wasn't destroyed in the 1907 Cliff House fire—it's sitting right down at the Fisherman's Wharf Penny Arcade under that stubborn retired gripman Otis 'Grip' Kowalski's nose. Keep your edge-vision module watching the booth until we crack Ada's cam ratios.*
```

### Document `doc_1915_maybeck_scintillator_and_rotunda_notes` — 1915 Panama-Pacific Exposition Scintillator Color-Beam Chart
- **Author:** Bernard Maybeck & Consulting Engineer Ada Vance (P.P.I.E. Illumination) | **Date:** February 20, 1915 — Palace of Fine Arts Lagoon | **Era:** `2026` | **Category:** `blueprint` | **Zone:** `zone_6a_lagoon_pavilion` | **Associated Items:** `item_1915_scintillator_color_gobos` | **Unlocks Clues:** `clue_maybeck_1915_color_notes` | **Condition:** Requires Flags: `met_mira_bellamy`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_1915_maybeck_notes_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`rotunda_whispering_dome` | sfxBefore=`sfx_exposition_chime_harmonic` | style: "Delighted admiration beneath the open night dome, clear melodic cadence"]*  
    "An older Ada Vance wired the 1915 World's Fair lighting right here at the Palace of Fine Arts! Red plus Amber makes Terra Cotta Dawn, Red plus Cobalt makes Lagoon Violet, and the inward-facing weeping maidens mark the diagonal acoustic mirrors."

```markdown
### 1915 PANAMA-PACIFIC INTERNATIONAL EXPOSITION — NOCTURNAL ILLUMINATION
**Architectural Concept:** *"Melancholy Grandeur Reflected in Still Lagoon Water"* — Bernard Maybeck  
**Electrical Execution:** Ada Vance, Consulting Illuminating Engineer

---

#### Additive Carbon-Arc Dichroic Searchlight Formulas (Lagoon Columns I–VI)
Unlike pigment paint, overlapping carbon-arc beams through stained crown-glass gobos **add spectral wavelengths**. Each hue is thrown onto a matched pair of the six Corinthian colonnade columns:

| Target 1915 Exposition Hue | Assigned Columns | Additive Dichroic Gobo Combination | Visual Character on Travertine |
| :--- | :---: | :--- | :--- |
| **Terra Cotta Dawn** | Columns **I & VI** | **Red** + **Amber** Beams | Warm Roman Pompeii ochre glow |
| **Lagoon Violet** | Columns **III & V** | **Red** + **Cobalt** Beams | Twilight mist reflection across water |
| **Gilded Ivory** | Columns **II & IV** | **Amber** + **Emerald** + **Cobalt** (Balanced) | Soft sunlit classical travertine white-gold |
```

### Document `doc_1915_rotunda_private_acoustic_memorandum` — 1915 Private Acoustic Memorandum on the Whispering Rotunda Chimes
- **Author:** Consulting Engineer Ada Vance (P.P.I.E. Illumination) | **Date:** February 20, 1915 — The Whispering Rotunda | **Era:** `2026` | **Category:** `blueprint` | **Zone:** `zone_6b_whispering_rotunda` | **Associated Items:** `item_1915_brass_exposition_chimes` | **Unlocks Clues:** `clue_weeping_maiden_plinth_inscriptions` | **Condition:** Clue Gate: `clue_pythia_tessa_conspiracy_emails`, Requires Flags: `solved_puzzle_23_pythia_firewall`, `snooped_mira_compute_terminal`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_1915_rotunda_memo_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`rotunda_whispering_dome` | sfxBefore=`sfx_notebook_pencil_jot` | style: "Hushed, fast realization reading an engineer's private note beneath the dome"]*  
    "Ada's private memo! Four chimes on the four inward cardinal plinths, clockwise from true north: C4, E4, G4, C5. Then one strike at the north socket opens the chamber under the dome."

```markdown
### PRIVATE ACOUSTIC MEMORANDUM — THE WHISPERING ROTUNDA
**For the guardians of the gate.** Ada Vance, Consulting Illuminating Engineer

---

> *Beneath the octagonal Whispering Rotunda dome, eight elevated colonnade planters bear sculpted weeping maidens. Only the **four cardinal maidens face inward** toward the dome's centre; the four between them gaze outward toward the Marina and take no chime.*  
> *Because the coffered ceiling forms a true paraboloid, a tuned bronze chime set in an inward plinth's collar focuses cleanly across the dome. Mount my four 1915 exposition chimes in ascending harmonic order, clockwise from **true north**: **North I: C4, East II: E4, South III: G4, West IV: C5**. Strike once at the master socket on the north plinth, and the chord vibrates open the sub-plinth transformer chamber where I have entrusted Colonel Hawthorne's **Sentinel Ring**.*
```

### Document `doc_2026_eleanor_flight_summons_letter` — Prof. Eleanor Hawthorne's Urgent Summons Letter & Columbiad Sight Appraisal
- **Author:** Prof. Eleanor Hawthorne, Bay Heritage Historian (#714 Hawthorne House) | **Date:** November 9, 2026 — Alamo Square, San Francisco | **Era:** `2026` | **Category:** `letter` | **Zone:** `zone_1a_parlor` | **Unlocks Clues:** `clue_eleanor_flight_letter`, `clue_smashed_case_plaque`
- **Spoken Read-Aloud Excerpt:**
  - **Prof. Eleanor Hawthorne** (`doc_2026_eleanor_letter_001`)  
    *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`urgent` | rate=0.96x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_telegraph_paper_rustle` | style: "Cultured warm San Francisco historian V.O., urgent concern beneath patrician poise"]*  
    "Dear Nancy, if you're reading this on the flight west, thank goodness you came. Keep your wits about you at Hawthorne House—San Francisco's fog hides a lot more than the Golden Gate."

```markdown
### PERSONAL & CONFIDENTIAL — DELIVERED BY COURIER TO Riverview

Dear Nancy,

If you're reading this on the flight west, thank goodness you came. Give your father Carson my warmest regards—he was right when he told me you have a sharper eye for cold trails than anyone in California.

For forty years I thought my great-grandfather **Colonel Silas Hawthorne's "Triad of the Gate"** was nothing more than parlor folklore, Civil War family legend at best—until my live-in restoration contractor, **Julian Croft**, opened the Eastlake parlor wall, our old chimney wall, during seismic retrofitting last Tuesday. Wedged behind the 1886 redwood lath was a sealed oilskin pouch linking my parlor centerpiece—Silas's **1864 Brass Columbiad Sight**—to a vanished wartime reserve beneath San Francisco Bay.

I foolishly mentioned the find to two people this week: **Dr. Tessa Sterling** over at The Presidio Military Archive (who partnered with **Mira Bellamy**'s startup, **Pythia AI**, to scan our scorched 1907 papers), and **Dante Castellano** from Fisherman's Wharf, who came knocking on my porch asking for 19th-century coastal tunnel charts.

#### Attached Curatorial Appraisal Card — Item #1864-CS-G
* **Artifact:** U.S. Corps of Engineers 10-Inch Columbiad Brass Quadrant & Spirit Level (1864).
* **Mounting Plaque Inscription:** *"FORTRESS POINT — TRIANGLE OF FIRE — SIGNAL CORPS CIPHER INDEX KEY: **'G'**."*
* **Guest Room Note:** Make yourself at home in the upstairs **Guest Bedroom**; wind the antique brass alarm clock on the nightstand whenever you need to pace your schedule between daytime archive hours and foggy evening errands.

Someone else already knows what Silas sealed beneath the bay in 1864. Keep your wits about you at #714 Hawthorne House, Nancy. San Francisco's fog hides a great deal more than the Golden Gate.

Warmly,  
**Prof. Eleanor Hawthorne**
```

### Document `doc_2026_victorian_knob_and_tube_wiring_card` — 1894 Knob-and-Tube 110V Circuit Directory & Dumbwaiter Sash-Weight Card
- **Author:** California Electric Light Co. (Annotated by Julian Croft) | **Date:** Original Panel: 1894 / Contractor Notes: Nov 2026 | **Era:** `2026` | **Category:** `blueprint` | **Zone:** `zone_1d_cellar_workshop` | **Associated Items:** `item_glass_fuses_set`, `item_iron_sash_weights` | **Unlocks Clues:** `clue_knob_and_tube_wattage_tags` | **Condition:** Requires Flags: `cellar_access_granted_by_julian`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_2026_wiring_tags_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | reverb=`victorian_brick_cellar` | sfxBefore=`sfx_knife_switch_clunk` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Practical electrical deduction in a brick cellar, crisp emphasis on wattage and amps"]*  
    "At 110 volts, the 1,650-watt dumbwaiter motor pulls fifteen amps before startup surge—so combining it with the sixteen-amp parlor sconces pops a twenty-amp glass fuse instantly. It needs the dedicated thirty-amp branch."

```markdown
### #714 Hawthorne HOUSE — CELLAR PORCELAIN KNIFE-SWITCH & FUSE SCHEDULE
**Line Supply Voltage:** Historic Step-Down **`110 Volts AC/DC`** (*Compute Branch Current via Ohm's Law: `I = P / V`*)  
**Fuse Rule:** Seat an Edison brass-threaded glass plug fuse rated **strictly above steady branch amps** without starving adjacent heavy motors!

---

| Porcelain Switch Branch | Connected Victorian Load | Cloth Tag Wattage | Current @ 110V (`I = P/V`) | Required Edison Fuse |
| :--- | :--- | :---: | :---: | :---: |
| **Branch A — Turret & Hall** | Octagonal Observatory Lamp & Bell Transformer | `550 W` | `5.0 Amps` | **`10A`** Glass Plug |
| **Branch B — Butler Pantry** | Warming Plate & Cellar Work Sconces | `1,210 W` | `11.0 Amps` | **`15A`** Glass Plug |
| **Branch C — Eastlake Parlor** | Converted Brass Gasoliers & Picture Lamps | `1,760 W` | `16.0 Amps` | **`20A`** Glass Plug |
| **Branch D — Servant Hoist** | **1886 Dumbwaiter Induction Hoist Motor** (+Inrush) | **`1,650 W`** (+Surge) | **`15.0 A`** (24A Peak) | **`30A`** Dedicated Branch! |

#### Contractor Margin Note (Julian's Pencil)
* **NEVER** gang the `1,650W` Dumbwaiter Motor onto the `20A` Parlor Chandelier branch (`15A + 16A = 31A -> instant blown glass fuse!`). Isolate the Dumbwaiter on the heavy **`30A`** copper knife switch!
* **Dumbwaiter Counterweight Balance:** Loading the **three stamped cast-iron sash weights (`20 lb`, `15 lb`, and `7 lb` — `42 lbs total`)** onto the lower shelf halts the car precisely mid-shaft between Cellar and Parlor—aligning its pass-through hatch with the hidden 1886 wainscoting pocket latch once the three parlor gasolier cocks match the upstairs ancestor portraits (`45°`, `135°`, `270°`).
```

### Document `doc_2026_julian_north_beach_pawn_and_arrears` — Julian Croft's Salvage Pawn Tickets & Napa Seismic Arrears
- **Author:** Columbus Ave Architectural Salvage & Napa Valley Surety Corp. | **Date:** October 28 – November 10, 2026 | **Era:** `2026` | **Category:** `ledger_receipt` | **Zone:** `zone_1e_hidden_staircase` | **Unlocks Clues:** `clue_julian_salvage_pawn_receipt` | **Condition:** Requires Flags: `snooped_julian_blueprint_closet`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_2026_julian_pawn_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.02x | reverb=`narrow_wainscot_passage` | sfxBefore=`sfx_telegraph_paper_rustle` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Low 'aha, gotcha' whisper inside a tight hidden passage, wry detective satisfaction"]*  
    "Aha—Julian Croft owes eighty-four thousand dollars on a botched Napa bid, and he unclipped Eleanor's cellar alarm sensor at nine-thirty PM to sneak antique redwood moldings to a North Beach salvage shop!"

```markdown
### FINAL NOTICE OF CONTRACTOR BOND DEFAULT & SALVAGE CONSIGNMENT RECEIPTS
*(Hidden Inside Julian Croft's Locked Blueprint Tube in Zone 1E)*

---

#### 1. Napa Valley Heritage Surety — Past-Due Judgment
* **Debtor:** Julian Croft Historic Millwork LLC
* **Default Balance Due Nov. 15, 2026:** **`$84,500.00`** (*Uninsured foundation underpinning overrun, St. Helena Villa*)
* **Warning:** Failure to wire `$12,000` installment by Friday triggers immediate suspension of California Contractor License #774109.

#### 2. Columbus Ave Architectural Exchange (North Beach) — Cash Tickets
| Ticket # | Timestamp | Consigned Item Description | Cash Paid | Seller Signature |
| :--- | :--- | :--- | :---: | :--- |
| **NB-4412** | Nov 03, 22:40 | 14 lin. ft. 1886 virgin heart-redwood egg-and-dart crown molding | `$2,400` | *Julian Croft* |
| **NB-4489** | Nov 07, 23:15 | Pair of Eastlake cast-brass pocket-door escutcheons & etched globes | `$3,150` | *Julian Croft* |
| **NB-4510** | **Nov 10, 21:45** | Unmounted Victorian rosewood newel cap *(Delivered ~2 hrs before Alamo Sq. blackout)* | `$1,850` | *Julian Croft* |

> **Handwritten Sticky Note on Back of Ticket NB-4510:**  
> *Remember to unclip the cellar tradesman-door magnetic alarm reed before hauling the molding bundle out at 9:30 PM—and snap it back before putting headphones on at 10:00 PM so Eleanor never notices the swap for reproduction trim!*
```

### Document `doc_2026_pythia_presidio_archive_contract` — Machine-Vision & Oral-History Scanning MOU: Presidio Archive & Pythia AI
- **Author:** Dr. Tessa Sterling (Presidio Archive) & Mira Bellamy (Pythia AI) | **Date:** September 18, 2026 | **Era:** `2026` | **Category:** `email_memo` | **Zone:** `zone_1e_hidden_staircase` | **Unlocks Clues:** `clue_pythia_ai_archive_contract` | **Condition:** Requires Flags: `snooped_julian_blueprint_closet`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_2026_archive_contract_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.01x | reverb=`narrow_wainscot_passage` | sfxBefore=`sfx_telegraph_paper_rustle` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Sharp connecting-the-dots realization, hushed suspense"]*  
    "Look at Clause 4B in this Pythia AI contract—not only did Mira Bellamy and Dr. Tessa Sterling scan the burned 1907 Cliff House files, they recorded three hours of Prof. Eleanor Hawthorne's voice at forty-eight kilohertz!"

```markdown
### MEMORANDUM OF UNDERSTANDING — HERITAGE AI PILOT ("PROJECT LIVING GATE")
**Parties:** Golden Gate Military Antiquities Archive (rep. by **Dr. Tessa Sterling**), **Pythia AI** Inc. (rep. by CEO **Mira Bellamy**), and Advisory Donor **Prof. Eleanor Hawthorne**.

---

#### Scope of Technical Access Granted to Pythia AI
1. **Multispectral Charred-Manuscript Recovery:** Pythia AI receives off-site Marina Pavilion lab custody of **Presidio Box 1906-EQ** and **Box 1907-C** (unindexed carbonized fragments salvaged from the 1906 Earthquake and September 7, 1907 Cliff House Fire) for proprietary neural ink reconstruction ahead of Mira's November keynote beneath the Palace of Fine Arts.
2. **48 kHz Acoustic Docent Corpus (Clause 4B — Fine Print):** Advisory Historian **Prof. Eleanor Hawthorne** agrees to record **three hours of uncompressed 48 kHz studio narration** reading 19th-century San Francisco letters *"strictly for museum kiosk accessibility."* All neural prosody embeddings remain stored on Pythia AI's Marina compute cluster.
3. **Embargo Provision:** Curatorial Liaison **Dr. Tessa Sterling** retains sole authority to embargo any reconstructed geographic bearing pertaining to Fort Point, Point Lobos, or Alcatraz Island prior to public disclosure.

*(Margin annotation in Eleanor's fountain pen: "Why did Tessa tell me Box 1907-C was illegible ash last week when Mira's engineers logged 94% OCR confidence?!")*
```

### Document `doc_2026_alamo_square_wayfarer_neighborhood_log` — Alamo Square Neighborhood Watch — Midnight Blackout & Wayfarer Autonomous Log
- **Author:** Alamo Square Historic Preservation Watch (Printed by Prof. Eleanor Hawthorne) | **Date:** November 11, 2026 — 01:12 AM | **Era:** `2026` | **Category:** `email_memo` | **Zone:** `zone_1b_turret_library` | **Associated Items:** `item_rolltop_desk_key` | **Unlocks Clues:** `clue_wayfarer_steiner_sighting`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_2026_steiner_sighting_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.03x | reverb=`victorian_turret_glass` | sfxBefore=`sfx_notebook_pencil_jot` | style: "Excited investigative breakthrough by the bay window, crisp energetic delivery"]*  
    "Normal doorbell cameras only caught white fog during the blackout, but a Wayfarer Autonomous cruiser with a 360-degree 905-nanometer LiDAR dome made a three-point turn outside #714 Steiner at 12:04 AM!"

```markdown
### AUTOMATED CURBSIDE INCIDENT DIGEST — 700 BLOCK OF STEINER STREET
**Weather Condition:** Dense Pacific Advection Fog ("Karl") — Optical Visibility `< 18 ft`  
** Substation Status:** Local Residential Knob-and-Tube Drop at #714 Hawthorne House Severed `00:01:44 PST`

---

| Timestamp (PST) | Sensor / Witness Source | Logged Event Summary |
| :---: | :--- | :--- |
| `00:01:44` | Smart-Meter #714-HAW | Main 110V service interrupted; porch & parlor security cameras offline |
| `00:03:51` | Neighbor Doorbell Cam #718 | Optical feed 100% white-out fog glare; audio catches hurried footsteps in tradesman alley |
| **`00:04:18`** | **Municipal Curbside UWB Beacon** | **Wayfarer Autonomous Fleet Cruiser `#WF-905-SF`** executes 3-point turn at Steiner & Hayes (`14 mph -> 0 mph -> 9 mph`), active **360° 905nm roof LiDAR** sweeping #714 tradesman gate & curb |
| `00:05:02` | Neighbor Doorbell Cam #718 | Unidentified heavy SUV departs north toward Divisadero & The Presidio |

> **Note Jotted Before Ambulance Arrival (Eleanor's shaky left hand, sprained right wrist):**  
> *Whoever knocked over the parlor case counted on the midnight fog blinding every camera on Alamo Square—they never noticed that silent white Wayfarer Autonomous cruiser turning around right behind them! Ask Carson if fleet telemetry preserves 3D laser scans!*
```

### Document `doc_2026_otis_substation_and_arcade_journal` — Otis 'Grip' Kowalski's 600V Substation & Penny-Arcade Maintenance Log
- **Author:** Otis 'Grip' Kowalski, Retired Master Grip-Mechanic | **Date:** October 19 – November 11, 2026 | **Era:** `2026` | **Category:** `diary` | **Zone:** `zone_3a_cable_turnaround` | **Associated Items:** `item_otis_substation_wrench`, `item_rogue_lora_transceiver` | **Unlocks Clues:** `clue_substation_lora_wiretap` | **Condition:** Requires Flags: `met_otis_kowalski`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_2026_otis_journal_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`wharf_pier_boardwalk` | sfxBefore=`sfx_telegraph_paper_rustle` | style: "Focused outdoor reading over cable-car rope hum, clear technical cadence"]*  
    "Otis 'Grip' Kowalski's log spells out the exact 600-volt safety order—trip Feeder Relays 1, 2, and 3 before pulling Main Disconnect 402-DC, tension pulleys A, C, and E to 14,500 pounds, and trace that parasitic 915-megahertz tap."

```markdown
### POWELL-HYDE TURNAROUND VAULT & WHARF ARCADE — MECHANIC'S POCKET LOG
*(Oil-stained canvas notebook smelling of steel-rope pine tar and dark-chocolate sea-salt Coco Fog Sourdough Crisp Bar wrappers)*

---

**Oct. 24:** Another driverless **Wayfarer Autonomous** pod froze dead across my Hyde Street slot rail because a seagull looked at its bumper funny. Give me 1873 cast iron and an honest pine-tarred steel cable over Silicon Valley code any day of the week!

**Nov. 05 — Underground Sheave Vault (#3E) Safety Reminder for Rookies:**  
If traction surge ever trips the Aquatic Park vault, **DO NOT YANK MAIN KNIFE DISCONNECT `#402-DC` UNDER LIVE 600-VOLT LOAD** unless you enjoy wearing your eyebrows on the ceiling!
1. Open **Auxiliary Feeder Relays 1, 2, and 3** in sequence until busbar ammeter drops to `0 Amps`, verifying return ground strap `#118-GND`.
2. Throw Main Disconnect `#402-DC` once de-energized.
3. Route the `1.25-inch` 6x19 steel haulage rope across grooved idler pulleys **A -> C -> E** and trim hydraulic counterweight until tension gauge locks dead on **`14,500 lbs`**.

**Nov. 10 — Something Rotten in the Penny Arcade:**  
Checked on Grandma Magda's favorite 1907 Cliff House machine, *The Golden Gate Oracle*, over at Pier 45. Ammeter on the subterranean traction conduit shows a sneaky **18-watt parasitic tap** running out of the cable vault straight into the arcade rafters on `915 MHz`! Worse, somebody pried open the Oracle's upper bezel and glued a tiny camera lens behind her left glass eye. Nobody messes with Miss Vance's clockwork on my watch.
```

### Document `doc_2026_oracle_edge_ai_board_teardown_memo` — Hardware Asset Tag & Firmware Dump — Retrofitted Edge-AI Module (#PY-EDGE-09)
- **Author:** Pythia AI Hardware Prototyping Lab (Recovered from Automaton) | **Date:** Firmware Build: November 2, 2026 | **Era:** `2026` | **Category:** `ledger_receipt` | **Zone:** `zone_3c_penny_arcade` | **Associated Items:** `item_otis_cabinet_hex_key`, `item_infrared_prism_mirror` | **Unlocks Clues:** `clue_oracle_edge_ai_board_serial` | **Condition:** Requires Flags: `solved_puzzle_18_hacked_oracle`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_2026_oracle_pcb_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.03x | reverb=`penny_arcade_wooden_hall` | sfxBefore=`sfx_oracle_servo_whir` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Triumphant investigative snap over penny-arcade calliope murmur"]*  
    "Gotcha—this neural circuit board pulled from the 1907 automaton is stamped right out of Pythia AI's Marina lab, loaded with Prof. Eleanor Hawthorne's cloned voice model and orders from 'Ferryman'!"

```markdown
### EDGE-INFERENCE & SOLENOID GATEKEEPER MODULE — HARDWARE INSPECTION CARD
**PCB Silkscreen Serial:** `PY-EDGE-09-MARINA-LAB` (*Property of Pythia AI Inc., Palace Lagoon Pavilion*)  
**Uplink Transport:** `915 MHz` LoRa Mesh <- Spliced to Powell-Hyde 600V Substation Conduit

---

#### Component & Firmware Manifest Extracted in `MAINTENANCE BYPASS`
* **Optical Trigger:** Miniature `850nm` IR pinhole time-of-flight camera mounted behind porcelain left iris *(blinded via 90° crown-glass optical prism reflection)*.
* **Voice Synthesis Weights:** `client_docent_48k_zero_shot_v3.bin` — fine-tuned directly from Presidio Oral-History Corpus Clause 4B!
* **Solenoid Guardrail Logic:** Blocks access to lower 1907 brass cam apron unless operator supplies Marina Lab cryptographic token—**OR** local historical-grounding LLM hits an unresolvable temporal contradiction (*Sept 6, 1907 Cliff House renovation vs. April 18, 1906 earthquake survival state*), forcing failsafe `SOLENOID_OPEN`.

```text
[LAST LOGGED PACKET FROM MARINA MASTER NODE — 22:14 PST]
TARGET_WATCH: "Nancy Drew" | ACTION: PLAY_DETERRENT_CLONE_04
NOTE: "Keep amateur sleuth away from 5-cam spindle until Ferryman clears Fort Point."
```
```

### Document `doc_2026_wayfarer_lidar_subpoena_report` — Subpoenaed Wayfarer Autonomous 905nm 3D LiDAR Forensic Packet
- **Author:** Wayfarer Autonomous Legal Telemetry Response (Served by Carson Drew, Esq.) | **Date:** November 12, 2026 | **Era:** `2026` | **Category:** `email_memo` | **Zone:** `zone_1c_guest_bedroom` | **Associated Items:** `item_wayfarer_lidar_capture_drive` | **Unlocks Clues:** `clue_lidar_planted_cufflink_proof` | **Condition:** Requires Flags: `subpoena_wayfarer_received`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_2026_lidar_subpoena_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.04x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_notebook_pencil_jot` | style: "Electrified alibi-breaking revelation in the quiet guest room, sharp clarity"]*  
    "The 905-nanometer LiDAR cuts straight through the Alamo Square fog! At 12:04 and eighteen seconds, the thief deliberately drops the Castellano cufflink by the curb and climbs into a federal Presidio SUV!"

```markdown
### CIVIL PRESERVATION SUBPOENA PRODUCTION — 3D POINT-CLOUD TELEMETRY (#WF-905-SF)
**Producing Party:** Wayfarer Autonomous Inc., San Francisco Autonomous Operations  
**Subpoena Counsel:** Carson Drew, Esq., Maritime & Civil Litigation  
**Capture Window:** Nov. 11, 2026, `00:04:10.00` – `00:04:28.00 PST` (700 Block Steiner St., Alamo Square)

---

#### I. Sensor Physics Note (Why 905nm LiDAR Pierced the Blackout Fog)
While passive RGB dashcams suffered complete contrast collapse in `15 ft` advection fog, Unit `#WF-905-SF`'s spinning roof turret emits **`905nm` near-infrared laser pulses** (`1.28M points/sec`, dual-return time-of-flight). Filtering low-intensity Mie water-droplet scatter (`Intensity Threshold >= 0.62`) isolates solid second-return geometry up to `65 meters` with `±1.5 cm` precision.

#### II. Verified 3D Point-Cloud Reconstruction (`00:04:18.42 PST`)
1. **Target Alpha (Alley Egress):** Single figure (`173 cm` height, tailored rain trench) exits #714 Hawthorne House tradesman gate clutching an **octagonal brass Columbiad case (`28 x 28 x 14 cm`)**.
2. **Target Beta (Deliberate Evidence Plant):** At `00:04:18.42`, Target Alpha pauses beside the Steiner St. curb, pulls a **small metallic cufflink** from a gloved coat pocket, and **deliberately drops it beside the storm grate** to stage a Wharf trail.
3. **Target Gamma (Getaway Vehicle ID):** Target Alpha boards a parked SUV bearing a **distinctive roof-mounted Federal Presidio Antiquities & Coastal Parks transponder bar**—**NOT** a Castellano Bay Shipping harbor van!
```

### Document `doc_2026_presidio_ig_embezzlement_audit` — CONFIDENTIAL: Inspector General Endowment Audit & Fort Point Gate Overrides
- **Author:** Office of the Inspector General, Western National Historic Trust | **Date:** November 4, 2026 | **Era:** `2026` | **Category:** `email_memo` | **Zone:** `zone_2c_plotting_bunker` | **Associated Items:** `item_crissy_field_ordnance_ledger_key` | **Unlocks Clues:** `clue_presidio_bunker_embezzlement_audit` | **Condition:** Requires Flags: `snooped_tessa_desk_and_bunker`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_2026_tessa_audit_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.03x | reverb=`concrete_bunker_echo` | sfxBefore=`sfx_telegraph_paper_rustle` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Hushed stunned realization inside an echoing concrete bunker, urgent edge"]*  
    "A four-hundred-twelve-thousand-eight-hundred-dollar federal endowment deficit against Dr. Tessa Sterling—and her own curatorial keycard overrode Fort Point's gate eight minutes before someone locked me inside the powder magazine!"

```markdown
### NOTICE OF FORENSIC AUDIT & ADMINISTRATIVE REFERRAL (CASE #IG-SF-2026-88)
**Subject Official:** Dr. Tessa Sterling, Chief Curator of Golden Gate Military Antiquities  
**Audit Deadline:** Monday, November 16, 2026 — 09:00 AM PST

---

#### 1. Unreconciled Endowment Disbursements (`$412,800.00` Deficit)
Cross-examination of the **Fort Point Casemate Preservation Endowment** reveals nine wire transfers totaling **`$412,800.00`** authorized solely by **Dr. Tessa Sterling** to *"Pacific Rim Brass Conservation Ltd."*—a Delaware shell entity with zero physical foundry address and corporate filings linked to offshore brokerage accounts. Unless full physical restitution or verified artifact collateral is produced by Nov. 16, criminal referral to the U.S. Attorney will proceed.

#### 2. Appended Security Anomaly — Fort Point Electronic Sally Port Log
| Badge Holder ID | Access Point | Timestamp | Clearance Mode |
| :--- | :--- | :---: | :--- |
| `CURATOR_BADGE_01` *(Issued to Dr. Tessa Sterling)* | Presidio Motor Pool SUV **#PRES-04** | Nov 10, `23:42` | After-Hours Override |
| `CURATOR_BADGE_01` *(Issued to Dr. Tessa Sterling)* | Fort Point Sally Port & Casemate Tier II | Nov 11, `16:18` | **Silent Maintenance Latch** *(8 min prior to Powder Magazine Grate Lock-In)* |
```

### Document `doc_2026_tessa_antiquities_collector_correspondence` — Private Collector Escrow Draft — Uncirculated 1854 San Francisco Assay Ingots
- **Author:** Zurich-Geneva Maritime Numismatics & 'Ferryman' (Dr. Tessa Sterling) | **Date:** November 8, 2026 — Stashed in Plotting Bunker Crate | **Era:** `2026` | **Category:** `letter` | **Zone:** `zone_2c_plotting_bunker` | **Condition:** Requires Flags: `snooped_tessa_desk_and_bunker`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_2026_tessa_collector_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.02x | reverb=`concrete_bunker_echo` | sfxBefore=`sfx_telegraph_paper_rustle` | style: "Low urgent intensity inside the Signal Corps bunker, exposing the double-cross"]*  
    "Dr. Tessa Sterling is 'Ferryman'—and she's already planning to double-cross Mira Bellamy on Alcatraz so she can quietly sell the 1854 gold slugs to a private Geneva syndicate!"

```markdown
### ENCRYPTED ESCROW MEMORANDUM — PRIVATE TREATY SALE OF UNCATALOGED 1854 BULLION
**Seller Code:** `FERRYMAN-SF`  
**Buyer Syndicate:** Private Free-Port Vault #19, Geneva  
**Escrow Deposit Ready Upon Assay:** **`$3,400,000 USD`** (Wire Split: `$450k` Immediate Endowment Cure + Offshore Remainder)

---

Madam Curator,

Our principals confirm that uncirculated **1854 San Francisco Assay Office octagonal $50 gold slugs** bearing provenance from the unrecorded Fort Alcatraz Civil War reserve command upwards of `$425,000` apiece among private sovereign collectors—**provided zero publicity attaches to their recovery**.

> **Dr. Tessa Sterling's Handwritten Margin Plan:**  
> *Mira Bellamy is delusional if she thinks I'm letting her wave Colonel Hawthorne's ingots under fifty tech-press cameras at her Palace of Fine Arts keynote! Let Mira's Pythia AI servers finish reconstructing the Whispering Rotunda cues—and once the third ring surfaces, I'll leave her locked in Cell 14-D on Cellhouse Broadway while I descend into the 1859 Citadel and our Geneva courier clears the Golden Gate.*  
> *Note: Keep one lead-antimony replica slug in my coat pocket in case the vault scale requires deadweight swap.*
```

### Document `doc_2026_dante_pier43_ais_and_charter_log` — Pier 43 Harbor Charter Log vs. Spoofed AIS VHF Track Comparison
- **Author:** Dante Castellano, Castellano Bay Shipping | **Date:** November 7–11, 2026 — Pier 43 Chandlery Chart Table | **Era:** `2026` | **Category:** `ledger_receipt` | **Zone:** `zone_3d_chandlery_office` | **Associated Items:** `item_rogue_lora_transceiver` | **Unlocks Clues:** `clue_ais_marina_sdr_spoofer_log` | **Condition:** Requires Flags: `snoop_dante_fog_bell_active`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_2026_dante_ais_log_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_notebook_pencil_jot` | style: "Hushed night-snooping discovery in a wood-paneled maritime office, brisk clarity"]*  
    "Dante Castellano wasn't lying—no diesel harbor launch can jump across the bay in four minutes at forty-two knots! Those fake AIS tracks triangulate straight to the Palace of Fine Arts lagoon."

```markdown
### HARBOR ANOMALY BINDER — "WHO IS FRAMING Castellano BAY SHIPPING?"
**Vessel MMSI Spoofed:** `367994210` — *M/V Rosa del Mar* (32-ft Diesel Harbor Launch, Max Hull Speed **`14.5 Knots`**)  
**VHF AIS Channel:** `161.975 MHz` (Unauthenticated Class-B Position Broadcasts)

---

#### I. Physical Coast Guard Buoy Wakes vs. Ghost AIS Satellite Tracks (Nov. 11, 02:00 AM)
| Time (PST) | Broadcast AIS Position | Implied Speed (`d / Δt`) | Coast Guard Physical Bell-Buoy Wake Sensor | Verdict |
| :---: | :--- | :---: | :--- | :--- |
| `02:02:00` | Pier 43 Outer Slip | `11.2 kts` *(Real Boat)* | Buoy #2 Wake: `1.4 ft` *(Lured out by 01:30 AM call)* | Authentic |
| `02:06:00` | Blossom Rock -> Alcatraz West | **`42.0 Knots!`** (`2.8 NM / 4 min`) | Buoy #7 Wake: **`0.0 ft` (Dead Flat)** | **SDR SPOOF!** |
| `02:09:30` | Fort Point Counterscarp Eddy | **`42.0 Knots!`** (`2.45 NM / 3.5 min`) | Lime Point Tide Gauge: **`0.0 ft`** | **SDR SPOOF!** |

#### II. Triangulation of Rogue Software-Defined Radio (SDR) Transmitter
Cross-referencing RSSI signal-strength circles logged by the **915 MHz Substation LoRa Relay**, Pier 43 Masthead, and Fort Mason Receiver:
* **Circle 1 (Turnaround Vault Relay):** `1.85 miles W`
* **Circle 2 (Pier 43 Masthead):** `2.10 miles WSW`
* **Circle 3 (Fort Mason Receiver):** `0.95 miles W`
* **Exact Intersection Point:** **Palace of Fine Arts Lagoon Pavilion** (*Pythia AI Keynote Rig!*)
```

### Document `doc_1851_flying_cloud_watch_bell_chart` — 1851 Clipper Ship Flying Cloud Watch-Bell Log & Safe Cipher
- **Author:** Capt. Josiah Perkins Creesy (1851 Extract Framed by Castellano Chandlery) | **Date:** August 31, 1851 — 89 Days, 8 Hours New York to San Francisco | **Era:** `2026` | **Category:** `ledger_receipt` | **Zone:** `zone_3d_chandlery_office` | **Associated Items:** `item_brass_bell_charm` | **Unlocks Clues:** `clue_ship_watch_bells_cipher` | **Condition:** Requires Flags: `snoop_dante_fog_bell_active`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_1851_watch_bells_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_safe_tumbler_click` | style: "Quiet covert excitement while snooping behind an oil painting at night"]*  
    "My Brass Cable Car Bell Charm has the watches around the rim. If I count half an hour per bell from the start of each watch, I'll have the three hours for the safe. Port, starboard, port."

```markdown
### EXTRACT LOG OF EXTREME CLIPPER *FLYING CLOUD* — GOLDEN GATE ANCHORAGE
*(Framed Behind the Oil Painting Concealing the Brass Chandlery Wall Safe)*

---

> *"Aug. 31, 1851. Made the pilot boat off the Farallones at **Six Bells of the Middle Watch**. Crossed the Golden Gate bar in thick mist at **Four Bells of the Forenoon Watch**. Let go the larboard anchor off Clark's Point at **Four Bells of the First Watch**."*

#### Chandlery Note (Compare the Rim of the Brass Cable Car Bell Charm)
*"By the ship's reckoning a bell is struck for every half-hour since the watch began. Take the hour by the ship's 24-hour clock, marked 0 through 23 on the brass. Read the entries in the order they were written. Put the dial to port, then starboard, then port again, and seat the tumbler at each hour."*

| Watch | Begins at |
| :--- | :---: |
| Middle | Midnight (`00:00`) |
| Forenoon | `08:00` |
| First | `20:00` |
```

### Document `doc_2026_pythia_voice_clone_and_spectrogram_report` — Mel-Spectrogram Acoustic Forensics: 01:30 AM Harbor Dispatch Deepfake
- **Author:** Workbench Spectrogram Log — Nancy Drew & Frankie | **Date:** November 12, 2026 | **Era:** `2026` | **Category:** `email_memo` | **Zone:** `zone_1c_guest_bedroom` | **Associated Items:** `item_cloned_voicemail_microcassette` | **Unlocks Clues:** `clue_spectrogram_presidio_foghorn_signature` | **Condition:** Requires Flags: `solved_puzzle_21_clipper_safe`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_2026_spectrogram_report_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_notebook_pencil_jot` | style: "Sharp forensic triumph at the bedroom workbench, clear technical precision"]*  
    "Three 8.4-kilohertz vocoder seams prove the 1:30 AM voicemail was synthesized with Pythia AI's voice model—and boosting the background floor 24 decibels catches the 58.27-hertz B-flat foghorn from the Presidio Battery Overlook!"

```markdown
### AUDIO FORENSIC REPORT — PIER 43 DISPATCH VOICEMAIL (`NOV_11_0130AM.WAV`)
**Claimed Speaker:** "Prof. Eleanor Hawthorne" (*Ordering M/V Rosa del Mar past Fort Point at 02:00 AM*)  
**Medical Contradiction:** St. Mary's ER Triage Log confirms Prof. Eleanor Hawthorne was under wrist X-ray sedation at `01:30 AM`.

---

#### Finding 1 — Synthetic Neural-Vocoder Seams (> `8.0 kHz` Band)
High-resolution Mel-spectrogram inspection exposes **three razor-straight vertical phase discontinuities at `8.4 kHz`** (`t = 1.18s`, `t = 3.62s`, `t = 6.05s`) where phoneme tokens `"Fort"`, `"Point"`, and `"Pier"` were stitched by **Pythia AI's Diffusion-Vocoder v3**—identical to the model recovered inside the Wharf Penny Arcade!

#### Finding 2 — Background Acoustic Geolocation (`+24 dB` Notch Boost)
Isolating the 1.9-second breath pause before hang-up and applying a `+24 dB` sub-bass notch boost reveals live microphone bleed around whoever typed the prompt:
1. **Fundamental Diaphone Pitch:** **`58.27 Hz` (`B♭1`)** single **`2.0-second`** boom -> **Golden Gate South Tower Foghorn**.
2. **Secondary Canopy Rustle:** High-Q eucalyptus leaf broadband hiss (`2.8–4.1 kHz`) + `0.82s` Fort Point scarp slapback echo.
3. **Unique Acoustic Match:** Recorded outdoors at **The Presidio Concrete Battery Overlook (Zone 2B)**!
```

### Document `doc_2026_pythia_series_b_panic_and_tessa_emails` — Decrypted Thread: Pythia AI Series B Crisis & Alcatraz Pact
- **Author:** Mira Bellamy (Pythia AI) & Dr. Tessa Sterling | **Date:** November 9–12, 2026 — Backstage Tensor Terminal | **Era:** `2026` | **Category:** `email_memo` | **Zone:** `zone_6a_lagoon_pavilion` | **Unlocks Clues:** `clue_pythia_tessa_conspiracy_emails` | **Condition:** Requires Flags: `solved_puzzle_23_pythia_firewall`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_2026_pythia_emails_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.05x | reverb=`coastal_open_air_fog` | sfxBefore=`sfx_notebook_pencil_jot` | style: "Breathless high-stakes backstage breakthrough over distant lagoon breeze, urgent pace"]*  
    "Everything's right here on Mira Bellamy's decrypted terminal—Pythia AI faked its Series B benchmarks, cloned Eleanor's voice, spoofed Dante's boat, and made a midnight pact with Dr. Tessa Sterling to raid the Alcatraz Citadel!"

```markdown
### DECRYPTED ENCLAVE LOGS — BACKSTAGE COMPUTE NODE (`TENSOR-GATE-01`)

---

#### [MSG 1/3] URGENT: Sand Hill Lead Auditor -> Mira Bellamy (`Nov 09, 19:04`)
> *Mira, our technical diligence team just discovered that 70% of your 'zero-shot Latin & 1906 earthquake handwriting benchmarks' in the Series B deck were manually Mechanical-Turked in Manila. Unless your Palace of Fine Arts keynote unveils an indisputable, world-first physical historical discovery—AND you post $4M escrow liquidity by Monday—we are pulling the $60M term sheet and notifying the SEC.*

#### [MSG 2/3] INTERNAL WEIGHT REGISTRY — VOICE & SDR OPS (`Nov 10, 14:22`)
> *Compiled `docent_oral_history_48k.pt` from Presidio Clause 4B studio session (MOS realism score 4.91/5.0). Deployed edge inference build to Pier 45 Automaton Node #09 and armed Lagoon Pavilion SDR transceiver to ghost MMSI `367994210` (Castellano launch) across Golden Gate shoals.*

#### [MSG 3/3] ENCRYPTED DM: Mira Bellamy <-> `FERRYMAN` (Dr. Tessa Sterling) (`Nov 12, 20:45`)
* **Mira:** Nancy Drew is in the Marina pavilion right now! My strobe-drone rig is armed above the Whispering Rotunda—the second she vibrates open Ada Vance's 1915 sub-plinth vault, we snatch the **Sentinel Ring** and take the rib-hull speedboat straight to **Alcatraz Powerhouse Dock**.
* **Tessa (`FERRYMAN`):** Bring your half of the 1864 Citadel chart and meet me at the Broadway floor grate at midnight, Mira. You get your headline photo; I get my endowment cure. Don't be late.
```

### Document `doc_2026_dante_alcatraz_shoal_radar_chart` — Midnight Shoal & CRT Radar Blind-Spot Chart — Pier 43 to Alcatraz
- **Author:** Dante Castellano, Master Mariner (Castellano Bay Shipping) | **Date:** November 12, 2026 — 11:40 PM | **Era:** `2026` | **Category:** `blueprint` | **Zone:** `zone_3b_pier43_boardwalk` | **Unlocks Clues:** `clue_bay_shoal_radar_vectors` | **Condition:** Requires Flags: `dante_allied_for_alcatraz`
- **Spoken Read-Aloud Excerpt:**
  - **Nancy Drew (2026 Sleuth)** (`doc_2026_alcatraz_radar_chart_001`)  
    *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`wharf_pier_boardwalk` | sfxBefore=`sfx_radar_crt_ping` | style: "Low determined midnight dockside briefing over harbor water lap"]*  
    "Dante marked a lane straight through the three bell buoys. With the current pushing east, I'll crab ten degrees to port and hold full throttle, notch four, all the way to the powerhouse dock."

```markdown
### PILOTHOUSE CRT RADAR & TIDAL DRIFT VECTOR CARD — ALCATRAZ NIGHT APPROACH
**Vessel:** Darkened 32-ft Diesel Harbor Launch *M/V Rosa del Mar* — Running Lights Masked  
**Tidal Current:** `EAST SET` on the scope. The current carries the launch toward the eastern shoals.

---

```text
  [PIER 43 TIDAL SLIP] --> B1 --> B2 --> B3 --> [POWERHOUSE SERVICE DOCK]
                        Port -10°  /  Throttle 4
```

#### Dante's Helm Rules for Pea-Soup Bay Fog
1. **Crab into the set.** From due north, take two five-degree clicks to port. Hold **`Port -10°` (west)** to counter the eastward drift.
2. **Keep your headway.** Run at **full `Throttle 4`** so the current doesn't push you out of the center lane. Keep the searchlight to the west and the patrol sweep to the east.
3. **Follow the center pings.** Clear bell buoys **B1, B2, and B3** in order, then hold the center line into the darkened Powerhouse Service Dock.
```

---
## 9. Progressive Phone Lifelines (Amateur 3-Tier Hints vs. Master Sleuth Lore)

Players can call five lifeline contacts from Nancy's smartphone in any `2026` zone (with outgoing `sleuthReverb` dynamically matched to Nancy's active San Francisco landmark—including past-tense sea-cave diary consultations on `basalt_sea_cave_surf` for the `1907` puzzles and `underground_cable_vault` inside the Alcatraz Powerhouse):
- **Amateur Sleuth Mode (`sleuthMode: "amateur"`):** Exposes progressive 3-tier hint branches (`phoneHintTier: 1` Subtle Nudge -> `phoneHintTier: 2` Directional Clue -> `phoneHintTier: 3` Explicit Solution Step) across all 24 canonical puzzles—never leaking exact Tier 3 solution angles or numbers inside Tier 1 or Tier 2.
- **Master Sleuth Mode (`sleuthMode: "master"`):** Strictly suppresses every `phoneHintTier` choice (`100%` gated by `sleuthMode: "amateur"`) while stripping puzzle-mechanism, plot-twist, and hidden-location spoilers from all shared lore/banter nodes.

### 9.1 Stage 1C Amateur vs. Master Sleuth Fairness Audit

- **Amateur Tier Alignment Against Canonical Documents:** Reconciled every Tier 1 -> Tier 2 -> Tier 3 chain word-for-word against puzzle models and physical clue documents (`20A Riser A / 30A Riser B` Victorian fuses, portrait-matched gasolier valves + `12 + 5 + 2 = 19 lbs` added dumbwaiter sash weights reserved for Tier 3, `Outer "A" over Inner "G"` 3-strip Wig-Wag, `Relays 1->2->3 / #402-DC / Pulleys A->C->E + 5,000 lb counterweight` 600V substation, `58.27 / 77.78 / 98.00 Hz` foghorns + mason's compass-rose keystone, `Gate 4 -> 2 -> 3 -> close 4 + cave latch` Sutro sluice, `258° WSW / +380 mm / -190 mm` + `C-17, A-11, E-23, B-13, D-19` Camera Obscura, `Port-3 / Starboard-10 / Port-22` 24-hour clipper safe, `18 kt` hull cap vs. `00:14` `Bell A -> Shoal B` `42-kt` AIS hop triangulated via `Fort / North / Pier` receivers to `(50, 65)`, `1.2s/9.0 kHz, 2.8s/10.0 kHz, 4.4s/11.0 kHz` vocoder seams + `+24 dB / 200 Hz` `58.27 Hz` Battery Overlook bleed, `Columns I & VI / II & IV / III & V` Scintillator, `B1 -> B2 -> B3` + `Port -10°` east-set radar crab, and `4.8 mL` vs. `7.5 mL` `Slug F` + `2:1` Triad gear ratio).
- **Master Sleuth Zero-Spoiler Sweep:** Audited every Master-reachable node across all 18 phone trees (`cousins_act1_society_lore`, `nate_combination_fixtures_lore`, `brothers_master_clipper_lore`, `brothers_feud_dossier`, `brothers_double_cross_warning`, `client_moved_by_ada_1907`, `cousins_act4_master_forensics_lore`, `cousins_act5_citadel_slug_lore`, and `client_flood_cistern_warning`) so Master players never receive unprompted puzzle solutions, premature AIS/conspiracy reveals, or unvisited vault spoilers.

| Phone Tree ID | Contact | Act | Primary Speaker | Nodes / Lines | Tier 1 / 2 / 3 Hint Choices |
| :--- | :--- | :---: | :--- | :---: | :---: |
| `phone_dad_act1_2_counsel` | `dad` | Act 1 | Carson Drew (Dad) | 6 / 13 | 0 / 0 / 0 |
| `phone_dad_act3_wayfarer_subpoena` | `dad` | Act 3 | Carson Drew (Dad) | 6 / 11 | 1 / 1 / 1 |
| `phone_dad_act4_5_shell_and_citadel` | `dad` | Act 5 | Carson Drew (Dad) | 6 / 11 | 1 / 1 / 1 |
| `phone_nate_act1_victorian_and_wigwag` | `partner` | Act 1 | Nate Nickels | 7 / 12 | 1 / 1 / 1 |
| `phone_nate_act2_fort_point_ordnance` | `partner` | Act 2 | Nate Nickels | 9 / 16 | 2 / 2 / 2 |
| `phone_nate_act3_sutro_and_1907_engineering` | `partner` | Act 3 | Nate Nickels | 11 / 21 | 3 / 3 / 3 |
| `phone_nate_act4_5_exposition_and_alcatraz` | `partner` | Act 4 | Nate Nickels | 12 / 21 | 3 / 3 / 3 |
| `phone_cousins_act1_alamo_and_presidio` | `cousins` | Act 1 | Bea Marlowe | 17 / 39 | 5 / 4 / 4 |
| `phone_cousins_act2_wharf_and_fort_point` | `cousins` | Act 2 | Frankie Fayne | 23 / 50 | 6 / 6 / 6 |
| `phone_cousins_act3_lands_end_and_lidar` | `cousins` | Act 3 | Frankie Fayne | 18 / 41 | 5 / 5 / 5 |
| `phone_cousins_act4_marina_gala_and_forensics` | `cousins` | Act 4 | Bea Marlowe | 25 / 55 | 7 / 7 / 7 |
| `phone_cousins_act5_alcatraz_midnight_finale` | `cousins` | Act 5 | Frankie Fayne | 12 / 27 | 3 / 3 / 3 |
| `phone_brothers_act1_2_smuggling_file` | `brothers` | Act 2 | Grant Harper | 4 / 8 | 0 / 0 / 0 |
| `phone_brothers_act3_4_syndicate_and_snoop` | `brothers` | Act 4 | Grant Harper | 9 / 18 | 2 / 2 / 2 |
| `phone_brothers_act5_alcatraz_tactics` | `brothers` | Act 5 | Leo Harper | 6 / 10 | 1 / 1 / 1 |
| `phone_client_act1_hospital_checkin` | `client` | Act 1 | Prof. Eleanor Hawthorne | 8 / 15 | 1 / 1 / 1 |
| `phone_client_act2_3_cloned_voice_and_1907` | `client` | Act 3 | Prof. Eleanor Hawthorne | 4 / 9 | 0 / 0 / 0 |
| `phone_client_act4_5_betrayal_and_citadel` | `client` | Act 5 | Prof. Eleanor Hawthorne | 3 / 5 | 0 / 0 / 0 |

### Representative Phone Lifeline Transcripts (All 5 Contacts)

#### Scene Transcript: `phone_dad_act1_2_counsel`
- **Zone:** `zone_1c_guest_bedroom` (Hawthorne House — Sleuth's Guest Bedroom) | **Era:** `2026` | **Primary Speaker:** Carson Drew (Dad) | **Entry Node:** `dad_act1_greeting`

##### Node `dad_act1_greeting` (*phone_call*)
- **Carson Drew (Dad)** (`phone_dad_013`)  
  *[Voice/Reverb/SFX: `carson_dad_warm_baritone` | emotion=`amused` | rate=0.96x | reverb=`phone_speaker_filter` | sfxBefore=`sfx_phone_ring_vintage` | style: "Warm protective baritone father, gentle humor mixed with genuine concern"]*  
  "Nancy! Everything's quiet back here in Riverview, aside from me watching the San Francisco fog forecast every twenty minutes. Tell me honestly—did you get settled safely at Hawthorne House?"
- **Nancy Drew (2026 Sleuth)** (`phone_dad_014`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1x | reverb=`victorian_wood_parlor` | style: "Affectionate daughter reassuring her dad while laying out the case"]*  
  "Safe and sound in the Alamo Square guest room, Dad—though someone cut the mansion's 110-volt power right before I arrived and stole Colonel Silas Hawthorne's 1864 Columbiad sight."
- *-> Auto-advances to `dad_act1_hub`*

##### Node `dad_act1_hub` (*hub*)
- **Carson Drew (Dad)** (`phone_dad_015`)  
  *[Voice/Reverb/SFX: `carson_dad_warm_baritone` | emotion=`curious` | rate=0.96x | reverb=`phone_speaker_filter` | style: "Seasoned maritime and land-grant attorney leaning into his desk mic"]*  
  "An 1864 Corps of Engineers sight? That pulls straight on old War Department jurisdiction. What angle of California law can I pull from the law library for you?"
- **Player Choices:**
  - `ask_land_grants_war_dept`: **"How could one Civil War officer hide artifacts across Fort Point, Point Lobos, The Presidio, and Alcatraz?"** -> `dad_war_dept_sovereignty`
    - **Nancy Drew (2026 Sleuth)** (`phone_dad_016`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Curious historical-legal question"]*  
      "How did Silas Hawthorne have legal access to Fort Point, Point Lobos, The Presidio, AND Alcatraz all at once in 1864?"
  - `ask_salvage_pawn_law`: **"What happens if a restoration contractor secretly pawns 1886 moldings out of a client's Victorian?"** -> `dad_julian_arrears_take` [Clue Gate: `clue_julian_salvage_pawn_receipt`]
    - **Nancy Drew (2026 Sleuth)** (`phone_dad_017`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Wry investigative tone testing a red-herring motive"]*  
      "Hypothetically, Dad—if Julian Croft owes eighty-four grand in Napa and has been pawning Eleanor's redwood moldings in North Beach, how much trouble is he in?"
  - `ask_mou_clause_4b`: **"Can an AI startup legally clone a historian's voice under a museum 'accessibility' clause?"** -> `dad_mou_voice_rights` [Clue Gate: `clue_pythia_ai_archive_contract`]
    - **Nancy Drew (2026 Sleuth)** (`phone_dad_018`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Pointed concern over fine-print legal abuse"]*  
      "I found a contract between Dr. Tessa Sterling and Pythia AI with a sneaky Clause 4B recording three hours of Prof. Eleanor Hawthorne's voice."
  - `ask_master_land_grant_lore`: **"Tell me more about 1850s San Francisco maritime title fights and Gold Rush assay law."** -> `dad_master_assay_lore` [Sleuth Mode: `master`]
  - `dad_act1_sign_off`: **"Thanks, Dad—I'll keep my scarf buttoned and call you after my Presidio visit."** -> *[End Scene]*

##### Node `dad_war_dept_sovereignty` (*phone_call*)
- **Carson Drew (Dad)** (`phone_dad_019`)  
  *[Voice/Reverb/SFX: `carson_dad_warm_baritone` | emotion=`amused` | rate=0.97x | reverb=`phone_speaker_filter` | style: "Enthusiastic legal historian sharing a favorite California precedent"]*  
  "President Millard Fillmore's Executive Order of November 6, 1850! Right after California statehood, speculators tried claiming Alcatraz and Point Lobos under Mexican Alcalde land grants."
- **Carson Drew (Dad)** (`phone_dad_020`)  
  *[Voice/Reverb/SFX: `carson_dad_warm_baritone` | emotion=`determined` | rate=0.95x | reverb=`phone_speaker_filter` | style: "Authoritative baritone gravitas, clear narrative pacing"]*  
  "Fillmore swept every headland of the Golden Gate—Alcatraz, Fort Point, The Presidio, and Lime Point—under exclusive U.S. War Department sovereignty. As Chief Pacific Ordnance Engineer, Silas Hawthorne held master keys to every brick casemate on the bay without answering to city politicians."
- *-> Auto-advances to `dad_act1_hub`*

##### Node `dad_julian_arrears_take` (*phone_call*)
- **Carson Drew (Dad)** (`phone_dad_021`)  
  *[Voice/Reverb/SFX: `carson_dad_warm_baritone` | emotion=`amused` | rate=0.97x | reverb=`phone_speaker_filter` | style: "Dry lawyerly chuckle followed by sober caution"]*  
  "Embezzlement by bailee and contractor bond default—plenty to make a desperate carpenter unclip a basement alarm reed at nine-thirty PM!"
- **Carson Drew (Dad)** (`phone_dad_022`)  
  *[Voice/Reverb/SFX: `carson_dad_warm_baritone` | emotion=`curious` | rate=0.96x | reverb=`phone_speaker_filter` | style: "Astute investigative counsel, warm steady cadence"]*  
  "Still, look closely at his timestamps, Nancy. Petty molding theft pays off surety sharks two thousand dollars at a time—it doesn't hire high-tech sabotage or crack 1864 Signal Corps ciphers. Press him hard, then see who walked through the door he left unguarded."
- *-> Auto-advances to `dad_act1_hub`*

##### Node `dad_mou_voice_rights` (*phone_call*)
- **Carson Drew (Dad)** (`phone_dad_023`)  
  *[Voice/Reverb/SFX: `carson_dad_warm_baritone` | emotion=`determined` | rate=0.98x | reverb=`phone_speaker_filter` | style: "Indignant protective attorney defending a family friend"]*  
  "Not a chance under California's right-of-publicity and digital voice-replica statutes! Recording oral history for a museum kiosk never authorizes cloning someone's voice to impersonate them over phone lines or carnival speakers."
- **Carson Drew (Dad)** (`phone_dad_024`)  
  *[Voice/Reverb/SFX: `carson_dad_warm_baritone` | emotion=`determined` | rate=0.96x | reverb=`phone_speaker_filter` | style: "Resolute legal promise, warm fatherly support"]*  
  "Hang onto that contract, sweetheart. If you find physical hardware linking Pythia AI or The Presidio to last night's break-in, I'll have probable cause to wake up a San Francisco Superior Court judge for emergency telemetry subpoenas."
- *-> Auto-advances to `dad_act1_hub`*

##### Node `dad_master_assay_lore` (*phone_call*)
- **Carson Drew (Dad)** (`phone_dad_025`)  
  *[Voice/Reverb/SFX: `carson_dad_warm_baritone` | emotion=`amused` | rate=0.96x | reverb=`phone_speaker_filter` | style: "Warm storytelling baritone, fond chuckle over heavy 1854 octagonal Gold Rush ingots"]*  
  "Back in 1854, San Francisco didn't have a full federal branch mint up to capacity yet, so merchants traded heavy octagonal fifty-dollar gold ingots stamped on Commercial Street—locals called them 'slugs.' Drop one on an oak counter and you knew instantly why pioneers sewed double canvas into their coat pockets!"
- *-> Auto-advances to `dad_act1_hub`*

#### Scene Transcript: `phone_nate_act1_victorian_and_wigwag`
- **Zone:** `zone_1c_guest_bedroom` (Hawthorne House — Sleuth's Guest Bedroom) | **Era:** `2026` | **Primary Speaker:** Nate Nickels | **Entry Node:** `nate_act1_greeting`

##### Node `nate_act1_greeting` (*phone_call*)
- **Nate Nickels** (`phone_nate_055`)  
  *[Voice/Reverb/SFX: `nate_partner_easygoing_tenor` | emotion=`amused` | rate=1.01x | reverb=`phone_speaker_filter` | sfxBefore=`sfx_phone_ring_vintage` | style: "Affectionate easygoing tenor, warm smile audible in every word"]*  
  "Hey, my favorite fog-city detective! Tell me the truth—have you ridden on the outside footboard of a Powell-Hyde cable car yet, or are you already knee-deep in 19th-century cobwebs?"
- **Nancy Drew (2026 Sleuth)** (`phone_nate_056`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`amused` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Playful affectionate banter with her partner"]*  
  "Knee-deep in 1894 knob-and-tube wiring and Civil War Signal Corps ciphers so far, Nate—which means you're officially in heaven."
- *-> Auto-advances to `nate_act1_hub`*

##### Node `nate_act1_hub` (*hub*)
- **Nate Nickels** (`phone_nate_057`)  
  *[Voice/Reverb/SFX: `nate_partner_easygoing_tenor` | emotion=`curious` | rate=1x | reverb=`phone_speaker_filter` | style: "Warm supportive partner ready to dig into history"]*  
  "Guilty as charged! I've got my Civil War engineering manuals spread right across the kitchen table—what are we looking at?"
- **Player Choices:**
  - `ask_myer_wigwag_lore`: **"How did Union Army Wig-Wag signalmen send messages across foggy San Francisco headlands?"** -> `nate_wigwag_history`
  - `ask_victorian_gasolier_lore`: **"Why would an 1886 Alamo Square mansion have both brass gas valves AND electric fuses?"** -> `nate_combination_fixtures_lore`
  - `ask_nate_p07_wigwag_t1`: **"[Hint] How do I decode these torn 1864 Point Lobos telegraph strips?"** -> `nate_p07_wigwag_tier1` [Hint Tier 1 | Sleuth Mode: `amateur` | Requires Flags: `met_tessa_sterling` | Unless Flags: `solved_puzzle_07_wigwag_cipher`]
    - **Nancy Drew (2026 Sleuth)** (`phone_nate_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`presidio_archive_hall` | style: "Thoughtful detective asking a phone lifeline for an initial nudge"]*  
      "Nate, Dr. Tessa Sterling handed me torn Civil War paper telegraph strips and a two-ring brass Wig-Wag disc—where do I begin?"
  - `nate_act1_sign_off`: **"Miss you, Nate—save me a seat at the diner when I'm back in Riverview!"** -> *[End Scene]*

##### Node `nate_wigwag_history` (*phone_call*)
- **Nate Nickels** (`phone_nate_058`)  
  *[Voice/Reverb/SFX: `nate_partner_easygoing_tenor` | emotion=`amused` | rate=1.02x | reverb=`phone_speaker_filter` | style: "Animated storytelling tenor, genuine historical passion"]*  
  "Army surgeon Albert J. Myer invented it right before the Civil War! One four-foot flag—or a kerosene flying-torch at night—waved left or right could spell anything across miles of water."
- **Nate Nickels** (`phone_nate_059`)  
  *[Voice/Reverb/SFX: `nate_partner_easygoing_tenor` | emotion=`curious` | rate=1x | reverb=`phone_speaker_filter` | style: "Engaging historical detail, warm appreciative cadence describing fog-bound signalmen"]*  
  "Because Confederate sympathizers in San Francisco owned telescopes too, Signal Corps officers used two-ring brass cipher discs to scramble every letter—and whenever Karl the Fog rolled in thick, they switched the exact same numeric code onto paper telegraph strips!"
- *-> Auto-advances to `nate_act1_hub`*

##### Node `nate_combination_fixtures_lore` (*phone_call*)
- **Nate Nickels** (`phone_nate_060`)  
  *[Voice/Reverb/SFX: `nate_partner_easygoing_tenor` | emotion=`amused` | rate=1x | reverb=`phone_speaker_filter` | style: "Delighted Victorian engineering trivia, warm conversational tenor with a fond grin"]*  
  "Those are called 'combination electroliers'! In the 1890s nobody trusted early 110-volt city dynamos not to blink out twice a week, so wealthy San Franciscans kept working coal-gas valves on the exact same brass wall sconces as their new Edison bulbs."
- *-> Auto-advances to `nate_act1_hub`*

##### Node `nate_p07_wigwag_tier1` (*phone_call*)
- **Nate Nickels** (`phone_nate_001`)  
  *[Voice/Reverb/SFX: `nate_partner_easygoing_tenor` | emotion=`amused` | rate=1.01x | reverb=`phone_speaker_filter` | style: "Enthusiastic history-buff boyfriend, warm encouraging tenor"]*  
  "Ooh, a genuine Albert J. Myer Signal Corps disc! Start on the archive lightbox: match the diagonal torn paper fibers first so the Morse dot-and-dash groups read left to right without gaps."
- **Player Choices:**
  - `ask_nate_p07_wigwag_t2`: **"Can you give me a slightly clearer pointer on that?"** -> `nate_p07_wigwag_tier2` [Hint Tier 2 | Sleuth Mode: `amateur` | Unless Flags: `solved_puzzle_07_wigwag_cipher`]
    - **Nancy Drew (2026 Sleuth)** (`phone_nate_005`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`presidio_archive_hall` | style: "Curious follow-up over the phone, piecing mechanics together"]*  
      "Okay, I see the general idea—can you narrow down the next step just a little more?"
  - `back_hub_from_nate_p07_wigwag_t1`: **"Got it—let me try working it out from that clue first."** -> `nate_act1_hub`

##### Node `nate_p07_wigwag_tier2` (*phone_call*)
- **Nate Nickels** (`phone_nate_002`)  
  *[Voice/Reverb/SFX: `nate_partner_easygoing_tenor` | emotion=`curious` | rate=1x | reverb=`phone_speaker_filter` | style: "Clear helpful engineering clue connection"]*  
  "Once you transcribe the letters off the tape, you need the index offset for the two concentric brass rings. Check your notes from Hawthorne House's smashed parlor case—the empty brass plaque stamped Signal Corps Index Key 'G'!"
- **Player Choices:**
  - `ask_nate_p07_wigwag_t3`: **"Walk me through the exact sequence so I don't miss a detail."** -> `nate_p07_wigwag_tier3` [Hint Tier 3 | Sleuth Mode: `amateur` | Unless Flags: `solved_puzzle_07_wigwag_cipher`]
    - **Nancy Drew (2026 Sleuth)** (`phone_nate_006`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`presidio_archive_hall` | style: "Determined sleuth ready for concrete step-by-step confirmation"]*  
      "Give me the exact step-by-step—I want to nail this cleanly on the next try."
  - `back_hub_from_nate_p07_wigwag_t2`: **"That's the missing piece—let me go test it right now."** -> `nate_act1_hub`

##### Node `nate_p07_wigwag_tier3` (*phone_call*)
- **Nate Nickels** (`phone_nate_003`)  
  *[Voice/Reverb/SFX: `nate_partner_easygoing_tenor` | emotion=`determined` | rate=1.01x | reverb=`phone_speaker_filter` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Crisp step-by-step walkthrough with affectionate pride"]*  
  "Rotate the brass cipher disc until Outer 'A' lines up directly over Inner 'G', then translate each enciphered group—it spells out BASTION-SOUTH-TIER, pointing straight to Fort Point's upper cannon tier!"
- **Player Choices:**
  - `back_hub_from_nate_p07_wigwag_t3`: **"Crystal clear—let me ask you about one more thing before I go."** -> `nate_act1_hub`
  - `hangup_after_nate_p07_wigwag_t3`: **"Lifesaver! I'm heading right back to crack it now."** -> *[End Scene]*

#### Scene Transcript: `phone_cousins_act1_alamo_and_presidio`
- **Zone:** `zone_1c_guest_bedroom` (Hawthorne House — Sleuth's Guest Bedroom) | **Era:** `2026` | **Primary Speaker:** Bea Marlowe | **Entry Node:** `cousins_act1_greeting`

##### Node `cousins_act1_greeting` (*phone_call*)
- **Bea Marlowe** (`phone_cousins_early_070`)  
  *[Voice/Reverb/SFX: `bea_friend_bright_soprano` | emotion=`amused` | rate=1.04x | reverb=`phone_speaker_filter` | sfxBefore=`sfx_phone_ring_vintage` | style: "Bubbly, affectionate best-friend greeting over speakerphone"]*  
  "Nancy! Tell me you're calling from a Powell-Hyde cable car right this second with a sourdough bread bowl in one hand and a dark-chocolate square in the other!"
- *-> Auto-advances to `cousins_act1_hub`*

##### Node `cousins_act1_hub` (*hub*)
- **Frankie Fayne** (`phone_cousins_early_071`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`curious` | rate=1.01x | reverb=`phone_speaker_filter` | style: "Wry, pragmatic tech-best-friend check-in"]*  
  "Bea and I have you on speaker while I'm soldering a directional antenna onto my router—what's the latest at Hawthorne House?"
- **Player Choices:**
  - `ask_cousins_act1_background_check`: **"Can you look up 'Castellano Bay Shipping' and 'Mira Bellamy's Pythia AI'?"** -> `cousins_act1_background_check` [Requires Flags: `found_trident_cufflink`]
    - **Nancy Drew (2026 Sleuth)** (`phone_cousins_early_072`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Focused sleuth sharing initial leads with her best friends"]*  
      "Someone cut the Victorian's power and stole an 1864 brass sight built by Colonel Silas Hawthorne. Can you dig into 'Castellano Bay Shipping' and 'Mira Bellamy's Pythia AI'?"
  - `ask_cousins_act1_wayfarer_sighting`: **"A Wayfarer Autonomous robotaxi turned around outside Hawthorne House during the blackout!"** -> `cousins_act1_wayfarer_sighting` [Clue Gate: `clue_wayfarer_steiner_sighting`]
    - **Nancy Drew (2026 Sleuth)** (`phone_cousins_early_073`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Excited forensic hunch"]*  
      "A neighborhood log shows a Wayfarer Autonomous EV doing a three-point turn on Steiner Street at 12:04 AM right when the parlor fuses blew."
  - `ask_cousins_act1_society_and_victorian_lore`: **"What's the local San Francisco scoop on Alamo Square's Painted Ladies and the Presidio?"** -> `cousins_act1_society_lore`
  - `ask_cousins_act1_stuck_fuse_shortcut`: **"I keep popping glass fuses on that antique cellar panel—any electrical pointers?"** -> `cousins_p01_fuse_box_tier1` [Hint Tier 1 | Sleuth Mode: `amateur` | Requires Flags: `stuck_on_victorian_fuse_box` | Unless Flags: `solved_puzzle_01_fuse_box`]
    - **Nancy Drew (2026 Sleuth)** (`phone_cousins_early_074`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Wryly asking her tech-savvy friend for an electrical sanity check"]*  
      "Frankie, that pre-1906 knob-and-tube fuse box in the cellar keeps popping glass fuses whenever I throw the dumbwaiter switch."
  - `ask_cousins_p15_stained_glass_t1`: **"Any tips on piecing Julian's stained-glass transom together?"** -> `cousins_p15_stained_glass_tier1` [Hint Tier 1 | Sleuth Mode: `amateur` | Requires Flags: `cellar_access_granted_by_julian` | Unless Flags: `solved_puzzle_15_stained_glass`]
    - **Nancy Drew (2026 Sleuth)** (`phone_cousins_early_005`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Thoughtful detective asking a phone lifeline for an initial nudge"]*  
      "Julian won't let me near the fuse panel until I assemble twenty ruby, amber, and emerald glass shards into an 1886 fanlight frame."
  - `ask_cousins_p01_fuse_box_t1`: **"Can you help me make sense of this antique cellar knob-and-tube fuse panel?"** -> `cousins_p01_fuse_box_tier1` [Hint Tier 1 | Sleuth Mode: `amateur` | Requires Flags: `cellar_access_granted_by_julian` | Unless Flags: `solved_puzzle_01_fuse_box`, `stuck_on_victorian_fuse_box`]
    - **Nancy Drew (2026 Sleuth)** (`phone_cousins_early_012`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`victorian_brick_cellar` | style: "Thoughtful detective asking a phone lifeline for an initial nudge"]*  
      "I'm staring at glass plug fuses, two vertical risers, and five double-throw copper knife switches in Hawthorne House's cellar, and every overload blows a fuse."
  - `ask_cousins_p16_wainscot_passage_t1`: **"The parlor power is back on, but I still haven't found the secret wall cavity!"** -> `cousins_p16_wainscot_passage_tier1` [Hint Tier 1 | Sleuth Mode: `amateur` | Requires Flags: `solved_puzzle_01_fuse_box` | Unless Flags: `solved_puzzle_16_wainscot_passage`]
    - **Nancy Drew (2026 Sleuth)** (`phone_cousins_early_019`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Thoughtful detective asking a phone lifeline for an initial nudge"]*  
      "Prof. Eleanor Hawthorne's letter said seismic work exposed a hidden cavity behind the Eastlake parlor wainscoting, and there's a draft near the brass gas sconces."
  - `ask_cousins_p07_wigwag_cipher_t1`: **"I'm at the Presidio archive with torn 1864 telegraph strips and a brass cipher disc."** -> `cousins_p07_wigwag_cipher_tier1` [Hint Tier 1 | Sleuth Mode: `amateur` | Requires Flags: `met_tessa_sterling` | Unless Flags: `solved_puzzle_07_wigwag_cipher`]
    - **Nancy Drew (2026 Sleuth)** (`phone_cousins_early_026`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`presidio_archive_hall` | style: "Thoughtful detective asking a phone lifeline for an initial nudge"]*  
      "Dr. Tessa Sterling let me examine torn 1864 Point Lobos telegraph strips on a lightbox alongside a Union Signal Corps Wig-Wag disc."
  - `cousins_act1_sign_off`: **"Talk soon, Bea & Frankie—time to poke around Hawthorne House!"** -> *[End Scene]*

##### Node `cousins_act1_background_check` (*phone_call*)
- **Frankie Fayne** (`phone_cousins_early_075`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`curious` | rate=1.02x | reverb=`phone_speaker_filter` | style: "Rapid keyboard clacking and crisp investigative summary"]*  
  "Typing now... Okay, Castellano Bay Shipping operates out of Pier 43 at Fisherman's Wharf. Coast Guard fined the old guard five years ago for unlogged night runs near Angel Island, though Dante Castellano hasn't had a single citation since taking over the helm."
- **Bea Marlowe** (`phone_cousins_early_076`)  
  *[Voice/Reverb/SFX: `bea_friend_bright_soprano` | emotion=`suspicious` | rate=1.05x | reverb=`phone_speaker_filter` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Breathless society-and-startup gossip scoop, stressing her name and 'panicking'"]*  
  "Wait—Mira Bellamy?! Founder of Pythia AI?! She's all over Pacific Heights society pages and Cerebral Valley tech blogs! Old shipping money turned AI visionary—she's hosting a massive night keynote under the Palace of Fine Arts dome tomorrow, and rumor on TechMeme is her Series B investors are panicking over a benchmark audit!"
- *-> Auto-advances to `cousins_act1_hub`*

##### Node `cousins_act1_wayfarer_sighting` (*phone_call*)
- **Frankie Fayne** (`phone_cousins_early_077`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`determined` | rate=1.03x | reverb=`phone_speaker_filter` | style: "Electrified hardware-hacker realization"]*  
  "Hold everything—Wayfarer Autonomous cars don't just run optical dashcams! That spinning crown on the roof fires 905-nanometer near-infrared LiDAR pulses 360 degrees around the street, slicing straight through coastal fog!"
- **Bea Marlowe** (`phone_cousins_early_078`)  
  *[Voice/Reverb/SFX: `bea_friend_bright_soprano` | emotion=`amused` | rate=1.03x | reverb=`phone_speaker_filter` | style: "Warm collaborative excitement"]*  
  "Ooh, and your dad knows half the maritime and transit compliance counsel in California! Once you have solid proof the break-in ties to a wider conspiracy, get Carson to subpoena that robotaxi's midnight telemetry packet!"
- *-> Auto-advances to `cousins_act1_hub`*

##### Node `cousins_act1_society_lore` (*phone_call*)
- **Bea Marlowe** (`phone_cousins_early_079`)  
  *[Voice/Reverb/SFX: `bea_friend_bright_soprano` | emotion=`amused` | rate=1.02x | reverb=`phone_speaker_filter` | style: "Vivid San Francisco architectural storytelling, warm and enthusiastic"]*  
  "Those 1880s Alamo Square Painted Ladies survived the 1906 earthquake because old-growth Mendocino redwood flexes instead of snapping! Gilded Age builders went all-out on Sunburst stained-glass transoms, Lincrusta dado panels, and hand-turned Eastlake spindles."
- **Frankie Fayne** (`phone_cousins_early_080`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`curious` | rate=1x | reverb=`phone_speaker_filter` | style: "Atmospheric coastal-defense historical storytelling, steady contralto"]*  
  "And out in the Presidio, the red-brick Montgomery Street barracks sit right above the Golden Gate narrows where Union Army signalmen flashed kerosene wig-wag torches between Point Lobos, Fort Point, and Alcatraz in 1864."
- *-> Auto-advances to `cousins_act1_hub`*

##### Node `cousins_p15_stained_glass_tier1` (*phone_call*)
- **Bea Marlowe** (`phone_cousins_early_001`)  
  *[Voice/Reverb/SFX: `bea_friend_bright_soprano` | emotion=`amused` | rate=1.03x | reverb=`phone_speaker_filter` | style: "Delighted design-savvy encouragement over speakerphone"]*  
  "Ooh, authentic Eastlake stained glass! Treat it like a Victorian dressmaker's color wheel, Nancy—no two shards of the same jewel tone can touch along a shared lead-came seam."
- **Player Choices:**
  - `ask_cousins_p15_stained_glass_t2`: **"Where should I anchor the pattern so I don't paint myself into a corner?"** -> `cousins_p15_stained_glass_tier2` [Hint Tier 2 | Sleuth Mode: `amateur` | Unless Flags: `solved_puzzle_15_stained_glass`]
    - **Nancy Drew (2026 Sleuth)** (`phone_cousins_early_006`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Curious follow-up over the phone, piecing mechanics together"]*  
      "Okay, I see the general idea—can you narrow down the next step just a little more?"
  - `back_hub_from_cousins_p15_stained_glass_t1`: **"Got it—let me try working it out from that clue first."** -> `cousins_act1_hub`

##### Node `cousins_p15_stained_glass_tier2` (*phone_call*)
- **Frankie Fayne** (`phone_cousins_early_002`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`curious` | rate=1.01x | reverb=`phone_speaker_filter` | style: "Crisp analytical puzzle breakdown, upbeat contralto"]*  
  "It's a classic graph-coloring constraint! Start at the three-way lead junctions around the inner semi-circular arch—anywhere three panes meet at a single vertex, you're forced to use one ruby, one amber, and one emerald."
- **Player Choices:**
  - `ask_cousins_p15_stained_glass_t3`: **"Walk me through seating and rotating the tricky outer wedges."** -> `cousins_p15_stained_glass_tier3` [Hint Tier 3 | Sleuth Mode: `amateur` | Unless Flags: `solved_puzzle_15_stained_glass`]
    - **Nancy Drew (2026 Sleuth)** (`phone_cousins_early_007`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Determined sleuth ready for concrete step-by-step confirmation"]*  
      "Give me the exact step-by-step—I want to nail this cleanly on the next try."
  - `back_hub_from_cousins_p15_stained_glass_t2`: **"That's the missing piece—let me go test it right now."** -> `cousins_act1_hub`

##### Node `cousins_p15_stained_glass_tier3` (*phone_call*)
- **Bea Marlowe** (`phone_cousins_early_003`)  
  *[Voice/Reverb/SFX: `bea_friend_bright_soprano` | emotion=`determined` | rate=1.01x | reverb=`phone_speaker_filter` | style: "Warm step-by-step visual guidance"]*  
  "Seat the curved outer arch bevels first by matching each arc to the semicircular redwood border—rotate any misaligned glass piece in 90-degree quarter-turns until its flat lead edges sit flush."
- **Frankie Fayne** (`phone_cousins_early_004`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`determined` | rate=1.02x | reverb=`phone_speaker_filter` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Confident concluding step-by-step confirmation"]*  
  "Around the central Amber sunburst rosette, place Ruby, Emerald, and Ruby across the three inner wedges, then alternate Emerald and Ruby along the four outer arch segments so not a single shared edge matches!"
- **Player Choices:**
  - `back_hub_from_cousins_p15_stained_glass_t3`: **"Crystal clear—let me ask you about one more thing before I go."** -> `cousins_act1_hub`
  - `hangup_after_cousins_p15_stained_glass_t3`: **"Lifesaver! I'm heading right back to crack it now."** -> *[End Scene]*

##### Node `cousins_p01_fuse_box_tier1` (*phone_call*)
- **Frankie Fayne** (`phone_cousins_early_008`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`curious` | rate=1.01x | reverb=`phone_speaker_filter` | style: "Enthusiastic electrical-hacker warning over speakerphone"]*  
  "Ooh, pre-1906 porcelain knob-and-tube! Don't guess with the switches, Nancy—check the faded cloth wattage tags tied beneath each copper throw and remember the house runs at 110 volts."
- **Player Choices:**
  - `ask_cousins_p01_fuse_box_t2`: **"How do the wattage tags split across Riser A and Riser B?"** -> `cousins_p01_fuse_box_tier2` [Hint Tier 2 | Sleuth Mode: `amateur` | Unless Flags: `solved_puzzle_01_fuse_box`]
    - **Nancy Drew (2026 Sleuth)** (`phone_cousins_early_013`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`victorian_brick_cellar` | style: "Curious follow-up over the phone, piecing mechanics together"]*  
      "Okay, I see the general idea—can you narrow down the next step just a little more?"
  - `back_hub_from_cousins_p01_fuse_box_t1`: **"Got it—let me try working it out from that clue first."** -> `cousins_act1_hub`

##### Node `cousins_p01_fuse_box_tier2` (*phone_call*)
- **Frankie Fayne** (`phone_cousins_early_009`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`determined` | rate=1x | reverb=`phone_speaker_filter` | style: "Clear practical Ohm's-law explanation, landing 'pop!' with playful snap"]*  
  "Use amps equals watts divided by volts! At 110 volts, the 1,650-watt dumbwaiter motor pulls 15 amps and its hoist brake coil must share the exact same riser—so pair them on your heaviest glass fuse, and group the parlor lights on the second riser without exceeding either rating, or pop!"
- **Player Choices:**
  - `ask_cousins_p01_fuse_box_t3`: **"Give me the exact fuse ratings and knife-switch throws so nothing blows."** -> `cousins_p01_fuse_box_tier3` [Hint Tier 3 | Sleuth Mode: `amateur` | Unless Flags: `solved_puzzle_01_fuse_box`]
    - **Nancy Drew (2026 Sleuth)** (`phone_cousins_early_014`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`victorian_brick_cellar` | style: "Determined sleuth ready for concrete step-by-step confirmation"]*  
      "Give me the exact step-by-step—I want to nail this cleanly on the next try."
  - `back_hub_from_cousins_p01_fuse_box_t2`: **"That's the missing piece—let me go test it right now."** -> `cousins_act1_hub`

##### Node `cousins_p01_fuse_box_tier3` (*phone_call*)
- **Frankie Fayne** (`phone_cousins_early_010`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`determined` | rate=0.99x | reverb=`phone_speaker_filter` | style: "Crisp circuit-by-circuit walk-through, stressing each amperage rating clearly"]*  
  "Screw the 20A glass fuse into Riser A and throw both parlor switches upward onto Riser A: Parlor Sconces (1,100W = 10A) plus Parlor Chandelier (880W = 8A) totals a safe 18 amps."
- **Frankie Fayne** (`phone_cousins_early_011`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`amused` | rate=1.01x | reverb=`phone_speaker_filter` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Upbeat decisive wrap-up, stressing '30A'"]*  
  "Then screw the heavy 30A glass fuse into Riser B and throw the remaining three copper switches downward onto Riser B—Dumbwaiter Motor (1,650W = 15A), Hoist Brake Coil (770W = 7A), and Back Hall Lamps (330W = 3A) hold steady at 25 amps!"
- **Player Choices:**
  - `back_hub_from_cousins_p01_fuse_box_t3`: **"Crystal clear—let me ask you about one more thing before I go."** -> `cousins_act1_hub`
  - `hangup_after_cousins_p01_fuse_box_t3`: **"Lifesaver! I'm heading right back to crack it now."** -> *[End Scene]*

##### Node `cousins_p16_wainscot_passage_tier1` (*phone_call*)
- **Bea Marlowe** (`phone_cousins_early_015`)  
  *[Voice/Reverb/SFX: `bea_friend_bright_soprano` | emotion=`curious` | rate=1.03x | reverb=`phone_speaker_filter` | style: "Bright conspiratorial gasp of insight, stressing 'loved'"]*  
  "Wait—didn't you mention a gallery of 1886 Hawthorne ancestor oil portraits upstairs in the Turret Library? Rich Victorians loved hiding mechanical clues inside family paintings!"
- **Player Choices:**
  - `ask_cousins_p16_wainscot_passage_t2`: **"I checked the portraits—how do they connect to the cellar dumbwaiter?"** -> `cousins_p16_wainscot_passage_tier2` [Hint Tier 2 | Sleuth Mode: `amateur` | Unless Flags: `solved_puzzle_16_wainscot_passage`]
    - **Nancy Drew (2026 Sleuth)** (`phone_cousins_early_020`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Curious follow-up over the phone, piecing mechanics together"]*  
      "Okay, I see the general idea—can you narrow down the next step just a little more?"
  - `back_hub_from_cousins_p16_wainscot_passage_t1`: **"Got it—let me try working it out from that clue first."** -> `cousins_act1_hub`

##### Node `cousins_p16_wainscot_passage_tier2` (*phone_call*)
- **Frankie Fayne** (`phone_cousins_early_016`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`determined` | rate=1x | reverb=`phone_speaker_filter` | style: "Clear, pragmatic mechanical synthesis over speakerphone, slight pause before 'then load iron sash weights'"]*  
  "Each of those three portraits paints a brass parlor gasolier stopcock turned to its own distinct notch—set the real parlor sconces to match the paintings left-to-right, then load iron sash weights onto the cellar dumbwaiter until the carriage plus weights reach the exact balance mark!"
- **Player Choices:**
  - `ask_cousins_p16_wainscot_passage_t3`: **"Walk me through the exact valve angles and dumbwaiter sash-weight load."** -> `cousins_p16_wainscot_passage_tier3` [Hint Tier 3 | Sleuth Mode: `amateur` | Unless Flags: `solved_puzzle_16_wainscot_passage`]
    - **Nancy Drew (2026 Sleuth)** (`phone_cousins_early_021`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Determined sleuth ready for concrete step-by-step confirmation"]*  
      "Give me the exact step-by-step—I want to nail this cleanly on the next try."
  - `back_hub_from_cousins_p16_wainscot_passage_t2`: **"That's the missing piece—let me go test it right now."** -> `cousins_act1_hub`

##### Node `cousins_p16_wainscot_passage_tier3` (*phone_call*)
- **Frankie Fayne** (`phone_cousins_early_017`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`determined` | rate=0.99x | reverb=`phone_speaker_filter` | style: "Measured step-by-step mechanical guidance"]*  
  "First, rotate the three parlor brass gas-sconce valves left-to-right to 45 degrees, 135 degrees, and 270 degrees until you hear the pneumatic tube hiss behind the redwood paneling."
- **Bea Marlowe** (`phone_cousins_early_018`)  
  *[Voice/Reverb/SFX: `bea_friend_bright_soprano` | emotion=`amused` | rate=1.03x | reverb=`phone_speaker_filter` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Excited treasure-hunter encouragement"]*  
  "Then head to the dumbwaiter balance shelf: the empty carriage already weighs 36 pounds toward the 55-pound mark, so load the 12-pound, 5-pound, and 2-pound iron sash weights for 19 pounds added, and pull the hoist latch—the hidden staircase door will rumble right open!"
- **Player Choices:**
  - `back_hub_from_cousins_p16_wainscot_passage_t3`: **"Crystal clear—let me ask you about one more thing before I go."** -> `cousins_act1_hub`
  - `hangup_after_cousins_p16_wainscot_passage_t3`: **"Lifesaver! I'm heading right back to crack it now."** -> *[End Scene]*

##### Node `cousins_p07_wigwag_cipher_tier1` (*phone_call*)
- **Frankie Fayne** (`phone_cousins_early_022`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`curious` | rate=1x | reverb=`phone_speaker_filter` | style: "Focused archival forensics tip"]*  
  "Reassemble the three torn paper strips over the lightbox first, Nancy—match the diagonal fiber slant and timestamp borders before you touch the brass rings, or your Morse and flag groups will be scrambled."
- **Player Choices:**
  - `ask_cousins_p07_wigwag_cipher_t2`: **"The paper tape is lined up, but what key letter sets the two brass rings?"** -> `cousins_p07_wigwag_cipher_tier2` [Hint Tier 2 | Sleuth Mode: `amateur` | Unless Flags: `solved_puzzle_07_wigwag_cipher`]
    - **Nancy Drew (2026 Sleuth)** (`phone_cousins_early_027`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`presidio_archive_hall` | style: "Curious follow-up over the phone, piecing mechanics together"]*  
      "Okay, I see the general idea—can you narrow down the next step just a little more?"
  - `back_hub_from_cousins_p07_wigwag_cipher_t1`: **"Got it—let me try working it out from that clue first."** -> `cousins_act1_hub`

##### Node `cousins_p07_wigwag_cipher_tier2` (*phone_call*)
- **Bea Marlowe** (`phone_cousins_early_023`)  
  *[Voice/Reverb/SFX: `bea_friend_bright_soprano` | emotion=`curious` | rate=1.03x | reverb=`phone_speaker_filter` | style: "Eager lightbulb-moment reminder"]*  
  "Oooh, check your Detective Notebook from the crime scene at Hawthorne House! Didn't the empty velvet mount under the stolen Columbiad sight have a single Union Signal Corps index letter engraved on its brass plaque?"
- **Player Choices:**
  - `ask_cousins_p07_wigwag_cipher_t3`: **"Give me the exact ring alignment and how to read the Wig-Wag strips."** -> `cousins_p07_wigwag_cipher_tier3` [Hint Tier 3 | Sleuth Mode: `amateur` | Unless Flags: `solved_puzzle_07_wigwag_cipher`]
    - **Nancy Drew (2026 Sleuth)** (`phone_cousins_early_028`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`presidio_archive_hall` | style: "Determined sleuth ready for concrete step-by-step confirmation"]*  
      "Give me the exact step-by-step—I want to nail this cleanly on the next try."
  - `back_hub_from_cousins_p07_wigwag_cipher_t2`: **"That's the missing piece—let me go test it right now."** -> `cousins_act1_hub`

##### Node `cousins_p07_wigwag_cipher_tier3` (*phone_call*)
- **Frankie Fayne** (`phone_cousins_early_024`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`determined` | rate=0.99x | reverb=`phone_speaker_filter` | style: "Exact cipher-disc alignment instruction"]*  
  "Rotate the concentric brass Myer Wig-Wag disc until Outer 'A' clicks directly opposite Inner Quadrant Key 'G' from Colonel Hawthorne's parlor plaque."
- **Frankie Fayne** (`phone_cousins_early_025`)  
  *[Voice/Reverb/SFX: `frankie_friend_crisp_contralto` | emotion=`determined` | rate=1.01x | reverb=`phone_speaker_filter` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Triumphant codebreaking finish, enunciating 'BASTION-SOUTH-TIER' clearly"]*  
  "Now translate the reassembled three-strip Point Lobos tape across that +6 ring offset—it decodes straight into 'BASTION-SOUTH-TIER', pointing directly to Fort Point's upper cannon tier!"
- **Player Choices:**
  - `back_hub_from_cousins_p07_wigwag_cipher_t3`: **"Crystal clear—let me ask you about one more thing before I go."** -> `cousins_act1_hub`
  - `hangup_after_cousins_p07_wigwag_cipher_t3`: **"Lifesaver! I'm heading right back to crack it now."** -> *[End Scene]*

#### Scene Transcript: `phone_brothers_act1_2_smuggling_file`
- **Zone:** `zone_1c_guest_bedroom` (Hawthorne House — Sleuth's Guest Bedroom) | **Era:** `2026` | **Primary Speaker:** Grant Harper | **Entry Node:** `brothers_act2_greeting`

##### Node `brothers_act2_greeting` (*phone_call*)
- **Leo Harper** (`phone_brothers_020`)  
  *[Voice/Reverb/SFX: `leo_brother_wry_baritone` | emotion=`amused` | rate=1.05x | reverb=`phone_speaker_filter` | sfxBefore=`sfx_phone_ring_vintage` | style: "Wry spirited baritone brother jumping onto speakerphone first"]*  
  "Nancy! Quick, settle a bet before Grant Harper pulls rank—if we fly out to San Francisco, is Dungeness crab cioppino better than sourdough clam chowder?"
- **Grant Harper** (`phone_brothers_021`)  
  *[Voice/Reverb/SFX: `grant_brother_earnest_tenor` | emotion=`curious` | rate=1.01x | reverb=`phone_speaker_filter` | style: "Earnest responsible older brother taking the phone, warm camaraderie"]*  
  "Hand me the phone! Sorry about Leo Harper, Nancy—we've been staked out in a coastal customs warehouse since dawn tracking West Coast antiquities fences. Tell us you didn't stumble into the old San Francisco harbor syndicates!"
- *-> Auto-advances to `brothers_act2_hub`*

##### Node `brothers_act2_hub` (*hub*)
- **Grant Harper** (`phone_brothers_022`)  
  *[Voice/Reverb/SFX: `grant_brother_earnest_tenor` | emotion=`determined` | rate=1x | reverb=`phone_speaker_filter` | style: "Focused detective colleague ready to share intel"]*  
  "We've got thirty years of Pacific maritime smuggling files open right in front of us—whose name popped up?"
- **Player Choices:**
  - `ask_castellano_cufflink_check`: **"What do your smuggling files say about Dante Castellano and a 1998 Castellano cufflink?"** -> `brothers_cufflink_skepticism` [Clue Gate: `clue_trident_cufflink_crest`]
    - **Nancy Drew (2026 Sleuth)** (`phone_brothers_023`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Comparing physical crime-scene evidence with fellow detectives"]*  
      "Someone left a sterling silver 1998 Castellano Bay Shipping cufflink beside Prof. Eleanor Hawthorne's smashed Civil War case—is Dante back in the family smuggling business?"
  - `ask_west_coast_bullion_fences`: **"Have you heard any chatter on the antiquities black market about 1854 Gold Rush ingots?"** -> `brothers_antiquities_chatter`
  - `brothers_act2_sign_off`: **"Stay safe on stakeout, you two—and cioppino wins by a nose!"** -> *[End Scene]*

##### Node `brothers_cufflink_skepticism` (*phone_call*)
- **Grant Harper** (`phone_brothers_024`)  
  *[Voice/Reverb/SFX: `grant_brother_earnest_tenor` | emotion=`suspicious` | rate=1x | reverb=`phone_speaker_filter` | style: "Thoughtful skeptical analysis of an obvious frame-up"]*  
  "Hold on—that smells way too neat. Old-timers in the Castellano clan ran Prohibition launches in the 1930s, sure, and an uncle caught a Coast Guard fine five years back."
- **Leo Harper** (`phone_brothers_025`)  
  *[Voice/Reverb/SFX: `leo_brother_wry_baritone` | emotion=`determined` | rate=1.03x | reverb=`phone_speaker_filter` | style: "Sharp streetwise observation, lively baritone"]*  
  "Yeah, and ever since Dante Castellano took over Pier 43, he's been audited sideways trying to go 100% legit! Plus, our North Beach pawn index shows at least nine pairs of those 1998 jubilee cufflinks sold over the counter on Columbus Avenue—anybody with three hundred bucks could buy one to plant at a crime scene!"
- *-> Auto-advances to `brothers_act2_hub`*

##### Node `brothers_antiquities_chatter` (*phone_call*)
- **Grant Harper** (`phone_brothers_026`)  
  *[Voice/Reverb/SFX: `grant_brother_earnest_tenor` | emotion=`urgent` | rate=1.02x | reverb=`phone_speaker_filter` | style: "Excited investigative breakthrough connecting cases"]*  
  "Funny you ask! Three days ago our customs contact flagged an encrypted broker handle—'FERRYMAN-SF'—shopping uncirculated 1854 San Francisco Assay Office octagonal $50 gold slugs to a private free-port vault in Geneva!"
- **Leo Harper** (`phone_brothers_027`)  
  *[Voice/Reverb/SFX: `leo_brother_wry_baritone` | emotion=`suspicious` | rate=1.01x | reverb=`phone_speaker_filter` | style: "Serious protective warning beneath wry charm"]*  
  "Whoever 'Ferryman' is, they aren't a rusty Wharf dock boss—they speak fluent museum provenance and offshore wire compliance. Watch your back around the white-collar crowd, Nancy!"
- *-> Auto-advances to `brothers_act2_hub`*

#### Scene Transcript: `phone_brothers_act3_4_syndicate_and_snoop`
- **Zone:** `zone_1c_guest_bedroom` (Hawthorne House — Sleuth's Guest Bedroom) | **Era:** `2026` | **Primary Speaker:** Grant Harper | **Entry Node:** `brothers_act4_hub`

##### Node `brothers_act4_hub` (*hub*)
- **Grant Harper** (`phone_brothers_028`)  
  *[Voice/Reverb/SFX: `grant_brother_earnest_tenor` | emotion=`determined` | rate=1.02x | reverb=`phone_speaker_filter` | style: "Eager late-night case collaboration over speakerphone, crisp focused tenor"]*  
  "We've got the 1907 harbor inquest archives and Pier 43 charts open right here, Nancy—what angle are we checking next?"
- **Player Choices:**
  - `ask_castellano_bellamy_feud`: **"Give me the full history on the Castellano–Bellamy waterfront rivalry!"** -> `brothers_feud_dossier` [Clue Gate: `clue_presidio_bunker_embezzlement_audit`]
    - **Nancy Drew (2026 Sleuth)** (`phone_brothers_029`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Connecting 1907 syndicate history to 2026 suspects"]*  
      "How do Dante Castellano's family at Fisherman's Wharf and Mira Bellamy's Pacific Heights dynasty connect back to 1907?"
  - `ask_master_barbary_coast_lore`: **"Tell me about 1851 Clipper ships and those old Barbary Coast pier trapdoors."** -> `brothers_master_clipper_lore` [Sleuth Mode: `master`]
  - `ask_brothers_h26_dante_snoop_t1`: **"[Hint] How can I slip into Dante's Pier 43 chandlery office unseen?"** -> `brothers_h26_dante_snoop_tier1` [Hint Tier 1 | Sleuth Mode: `amateur` | Clue Gate: `clue_presidio_bunker_embezzlement_audit` | Unless Flags: `snooped_dante_chandlery_office`]
    - **Nancy Drew (2026 Sleuth)** (`phone_brothers_005`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`wharf_pier_boardwalk` | style: "Thoughtful detective asking a phone lifeline for an initial nudge"]*  
      "Grant & Leo Harper, Pier 43 is crawling with chowder tourists all afternoon—how do I get a clean look inside Dante's locked chandlery?"
  - `ask_brothers_p21_clipper_safe_t1`: **"[Hint] How do I crack the clipper-ship wall safe in Dante's office?"** -> `brothers_p21_clipper_safe_tier1` [Hint Tier 1 | Sleuth Mode: `amateur` | Requires Flags: `solved_puzzle_19_ais_spoof_trace` | Unless Flags: `solved_puzzle_21_clipper_safe`]
    - **Nancy Drew (2026 Sleuth)** (`phone_brothers_011`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Thoughtful detective asking a phone lifeline for an initial nudge"]*  
      "I found a brass wall safe behind the 1851 clipper Flying Cloud painting in Dante's office—how do ship's watch bells turn into dial numbers?"
  - `brothers_act4_sign_off`: **"Huge help, Grant & Leo Harper—time for a little Pier 43 night recon!"** -> *[End Scene]*

##### Node `brothers_feud_dossier` (*phone_call*)
- **Grant Harper** (`phone_brothers_030`)  
  *[Voice/Reverb/SFX: `grant_brother_earnest_tenor` | emotion=`determined` | rate=1x | reverb=`phone_speaker_filter` | style: "Gripping historical crime-family exposition, crisp tenor"]*  
  "Back in 1907, the 'Barbary Ring' that cornered Ada Vance at the Cliff House was bankrolled by two partners: a Pacific Mail lighterage baron named Bellamy and a North Beach tug captain named Castellano."
- **Leo Harper** (`phone_brothers_031`)  
  *[Voice/Reverb/SFX: `leo_brother_wry_baritone` | emotion=`suspicious` | rate=1.03x | reverb=`phone_speaker_filter` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Indignant street-smart insight connecting the 1907 double-cross to Pier 43"]*  
  "When the Cliff House burned empty-handed, the Bellamy branch testified against the dockworkers, laundered their fortune up into Pacific Heights society, and left the Castellanos holding the smuggling rap for a hundred years! Before you write Dante off, check Pier 43's night dispatch records yourself—someone with a long memory might be recycling an old family scapegoat."
- *-> Auto-advances to `brothers_act4_hub`*

##### Node `brothers_master_clipper_lore` (*phone_call*)
- **Grant Harper** (`phone_brothers_032`)  
  *[Voice/Reverb/SFX: `grant_brother_earnest_tenor` | emotion=`amused` | rate=1x | reverb=`phone_speaker_filter` | style: "Warm, spirited maritime storytelling with genuine awe for Cape Horn seamanship"]*  
  "In 1851, the Flying Cloud's celebrated Marblehead navigator guided the extreme clipper around freezing Cape Horn from New York to San Francisco in 89 days and 8 hours—a sailing record that stood for over a century! Half the old Wharf families still toast her chartwork whenever the fog rolls in."
- *-> Auto-advances to `brothers_act4_hub`*

##### Node `brothers_h26_dante_snoop_tier1` (*phone_call*)
- **Grant Harper** (`phone_brothers_001`)  
  *[Voice/Reverb/SFX: `grant_brother_earnest_tenor` | emotion=`determined` | rate=1.01x | reverb=`phone_speaker_filter` | style: "Earnest methodical older-brother detective advice"]*  
  "Rule one of waterfront surveillance, Nancy: never work a busy pier in daylight! Head back to your Victorian guest room first and wind that brass alarm clock forward to Gaslit Night."
- **Leo Harper** (`phone_brothers_002`)  
  *[Voice/Reverb/SFX: `leo_brother_wry_baritone` | emotion=`amused` | rate=1.05x | reverb=`phone_speaker_filter` | style: "Wry playful younger-brother quip over speakerphone"]*  
  "Plus everything looks cooler in midnight fog anyway—just saying!"
- **Player Choices:**
  - `ask_brothers_h26_dante_snoop_t2`: **"Can you give me a slightly clearer pointer on that?"** -> `brothers_h26_dante_snoop_tier2` [Hint Tier 2 | Sleuth Mode: `amateur` | Unless Flags: `snooped_dante_chandlery_office`]
    - **Nancy Drew (2026 Sleuth)** (`phone_brothers_006`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`wharf_pier_boardwalk` | style: "Curious follow-up over the phone, piecing mechanics together"]*  
      "Okay, I see the general idea—can you narrow down the next step just a little more?"
  - `back_hub_from_brothers_h26_dante_snoop_t1`: **"Got it—let me try working it out from that clue first."** -> `brothers_act4_hub`

##### Node `brothers_h26_dante_snoop_tier2` (*phone_call*)
- **Leo Harper** (`phone_brothers_003`)  
  *[Voice/Reverb/SFX: `leo_brother_wry_baritone` | emotion=`curious` | rate=1.03x | reverb=`phone_speaker_filter` | style: "Street-smart covert snooping tip, upbeat energy"]*  
  "Remember that leather-wrapped bronze fog-bell striker you spotted down by the underground rowboat slip beneath the cable sheaves? Harbor crews use Pier 43's bronze bell post to signal late-night deliveries!"
- **Player Choices:**
  - `ask_brothers_h26_dante_snoop_t3`: **"Walk me through the exact sequence so I don't miss a detail."** -> `brothers_h26_dante_snoop_tier3` [Hint Tier 3 | Sleuth Mode: `amateur` | Unless Flags: `snooped_dante_chandlery_office`]
    - **Nancy Drew (2026 Sleuth)** (`phone_brothers_007`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`wharf_pier_boardwalk` | style: "Determined sleuth ready for concrete step-by-step confirmation"]*  
      "Give me the exact step-by-step—I want to nail this cleanly on the next try."
  - `back_hub_from_brothers_h26_dante_snoop_t2`: **"That's the missing piece—let me go test it right now."** -> `brothers_act4_hub`

##### Node `brothers_h26_dante_snoop_tier3` (*phone_call*)
- **Grant Harper** (`phone_brothers_004`)  
  *[Voice/Reverb/SFX: `grant_brother_earnest_tenor` | emotion=`determined` | rate=1.01x | reverb=`phone_speaker_filter` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Crisp tactical coordination, clear step-by-step plan"]*  
  "Once it's night, strike the Pier 43 bronze fog-bell on the boardwalk to draw Dante out onto the outer slip—then duck down into the underground sheave vault and climb straight up the old Gold Rush tidal-slip trapdoor into his office!"
- **Player Choices:**
  - `back_hub_from_brothers_h26_dante_snoop_t3`: **"Crystal clear—let me ask you about one more thing before I go."** -> `brothers_act4_hub`
  - `hangup_after_brothers_h26_dante_snoop_t3`: **"Lifesaver! I'm heading right back to crack it now."** -> *[End Scene]*

##### Node `brothers_p21_clipper_safe_tier1` (*phone_call*)
- **Grant Harper** (`phone_brothers_008`)  
  *[Voice/Reverb/SFX: `grant_brother_earnest_tenor` | emotion=`curious` | rate=1.01x | reverb=`phone_speaker_filter` | style: "Earnest sharp-eyed clue synthesis"]*  
  "Check the framed 1851 Flying Cloud harbor log right behind that painting, Nancy—and compare it against the engraved rim of the Brass Cable Car Bell Charm you won from Otis!"
- **Player Choices:**
  - `ask_brothers_p21_clipper_safe_t2`: **"Can you give me a slightly clearer pointer on that?"** -> `brothers_p21_clipper_safe_tier2` [Hint Tier 2 | Sleuth Mode: `amateur` | Unless Flags: `solved_puzzle_21_clipper_safe`]
    - **Nancy Drew (2026 Sleuth)** (`phone_brothers_012`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Curious follow-up over the phone, piecing mechanics together"]*  
      "Okay, I see the general idea—can you narrow down the next step just a little more?"
  - `back_hub_from_brothers_p21_clipper_safe_t1`: **"Got it—let me try working it out from that clue first."** -> `brothers_act4_hub`

##### Node `brothers_p21_clipper_safe_tier2` (*phone_call*)
- **Leo Harper** (`phone_brothers_009`)  
  *[Voice/Reverb/SFX: `leo_brother_wry_baritone` | emotion=`amused` | rate=1.03x | reverb=`phone_speaker_filter` | style: "Brisk clever nautical-watch math breakdown with wry confidence"]*  
  "Old Gold Rush mariners split the day into four-hour watches, striking one bell every thirty minutes! On that 24-hour brass dial numbered zero through twenty-three, add half an hour per bell to each watch's starting hour, follow the Port-Left and Starboard-Right directions, and seat each tumbler!"
- **Player Choices:**
  - `ask_brothers_p21_clipper_safe_t3`: **"Walk me through the exact sequence so I don't miss a detail."** -> `brothers_p21_clipper_safe_tier3` [Hint Tier 3 | Sleuth Mode: `amateur` | Unless Flags: `solved_puzzle_21_clipper_safe`]
    - **Nancy Drew (2026 Sleuth)** (`phone_brothers_013`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Determined sleuth ready for concrete step-by-step confirmation"]*  
      "Give me the exact step-by-step—I want to nail this cleanly on the next try."
  - `back_hub_from_brothers_p21_clipper_safe_t2`: **"That's the missing piece—let me go test it right now."** -> `brothers_act4_hub`

##### Node `brothers_p21_clipper_safe_tier3` (*phone_call*)
- **Grant Harper** (`phone_brothers_010`)  
  *[Voice/Reverb/SFX: `grant_brother_earnest_tenor` | emotion=`determined` | rate=1.01x | reverb=`phone_speaker_filter` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Decisive clear safe-cracking sequence"]*  
  "Translate all three Flying Cloud watch-log entries in order: spin Port-Left to 3 (Six Bells of the Middle Watch, 00:00 plus three hours), Starboard-Right to 10 (Four Bells of the Forenoon Watch, 08:00 plus two hours), and Port-Left to 22 (Four Bells of the First Watch, 20:00 plus two hours), seating the tumbler after each stop!"
- **Player Choices:**
  - `back_hub_from_brothers_p21_clipper_safe_t3`: **"Crystal clear—let me ask you about one more thing before I go."** -> `brothers_act4_hub`
  - `hangup_after_brothers_p21_clipper_safe_t3`: **"Lifesaver! I'm heading right back to crack it now."** -> *[End Scene]*

#### Scene Transcript: `phone_client_act1_hospital_checkin`
- **Zone:** `zone_1c_guest_bedroom` (Hawthorne House — Sleuth's Guest Bedroom) | **Era:** `2026` | **Primary Speaker:** Prof. Eleanor Hawthorne | **Entry Node:** `client_act1_greeting`

##### Node `client_act1_greeting` (*phone_call*)
- **Prof. Eleanor Hawthorne** (`phone_client_007`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`amused` | rate=0.94x | reverb=`phone_speaker_filter` | sfxBefore=`sfx_phone_ring_vintage` | style: "Warm patrician alto, brave aristocratic humor despite a painful sprain"]*  
  "Nancy, my dear! Forgive the hospital monitor beeping in the background—St. Mary's nurses wrapped my right wrist in enough plaster to retrofit the Golden Gate Bridge."
- **Nancy Drew (2026 Sleuth)** (`phone_client_008`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`victorian_wood_parlor` | style: "Warm empathetic sleuth checking on her injured client"]*  
  "I'm just relieved it was only a sprained wrist, Prof. Eleanor Hawthorne! Can you tell me everything you remember from the midnight break-in?"
- *-> Auto-advances to `client_act1_hub`*

##### Node `client_act1_hub` (*hub*)
- **Prof. Eleanor Hawthorne** (`phone_client_009`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`neutral` | rate=0.95x | reverb=`phone_speaker_filter` | style: "Poised, sharp-minded San Francisco historian"]*  
  "Ask away before the orthopedist confiscates my telephone, Nancy."
- **Player Choices:**
  - `ask_midnight_intruder`: **"What did you see when the parlor lights went out at midnight?"** -> `client_intruder_account` [Clue Gate: `clue_eleanor_flight_letter`]
    - **Nancy Drew (2026 Sleuth)** (`phone_client_010`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1x | reverb=`victorian_wood_parlor` | style: "Gentle focused witness interview"]*  
      "Did you catch a glimpse of whoever smashed the Civil War display case before you fell?"
  - `ask_silas_hawthorne_lore`: **"Tell me about Colonel Silas Hawthorne and why he forged the Triad of the Gate."** -> `client_silas_family_lore`
  - `ask_visitors_before_heist`: **"Who knew about the 1864 Columbiad sight before last night?"** -> `client_suspect_visitors`
  - `ask_client_act1_orientation_t1`: **"[Hint] Where in Hawthorne House did Silas hide his private papers?"** -> `client_act1_orientation_tier1` [Hint Tier 1 | Sleuth Mode: `amateur` | Unless Flags: `passage_1e_victorian_staircase_open`]
    - **Nancy Drew (2026 Sleuth)** (`phone_client_004`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Thoughtful detective asking a phone lifeline for an initial nudge"]*  
      "Eleanor, once I get the parlor lights back up, where should I look for the hidden study niche you mentioned in your letter?"
  - `client_act1_sign_off`: **"Get some rest, Eleanor—I'll guard Hawthorne House and report back soon."** -> *[End Scene]*

##### Node `client_intruder_account` (*phone_call*)
- **Prof. Eleanor Hawthorne** (`phone_client_011`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`urgent` | rate=0.95x | reverb=`phone_speaker_filter` | style: "Vivid tense recollection, measured cadence"]*  
  "At two minutes past midnight, the hall sconces died completely. I heard beveled glass shatter downstairs, grabbed a brass candlestick, and hurried toward the back landing—just in time to see a figure in a dark rain trench bolt out the tradesman's alley."
- **Prof. Eleanor Hawthorne** (`phone_client_012`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`suspicious` | rate=0.94x | reverb=`phone_speaker_filter` | style: "Troubled scholarly insight, quiet gravity"]*  
  "What chilled me, Nancy, was how purposeful they were. They didn't touch the sterling tea service—they went straight for Silas's 1864 Columbiad quadrant and knew the exact index plaque to pry free."
- *-> Auto-advances to `client_act1_hub`*

##### Node `client_silas_family_lore` (*phone_call*)
- **Prof. Eleanor Hawthorne** (`phone_client_013`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`determined` | rate=0.94x | reverb=`phone_speaker_filter` | style: "Proud family historian recounting 1864 San Francisco heritage"]*  
  "Silas engineered masonry casemates across San Francisco Bay during the darkest months of the Civil War, when Confederate privateers plotted to raid our Gold Rush bullion steamers. He believed no single officer—not even himself—should hold unchecked power over a public treasury."
- **Prof. Eleanor Hawthorne** (`phone_client_014`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`curious` | rate=0.94x | reverb=`phone_speaker_filter` | style: "Warm nostalgic reverence recalling an early San Francisco electrical pioneer"]*  
  "When San Francisco burned in 1906, his granddaughter entrusted the second ring's defense to her dearest friend—brilliant electrical drafter Ada Vance out at Adolph Sutro's Cliff House."
- *-> Auto-advances to `client_act1_hub`*

##### Node `client_suspect_visitors` (*phone_call*)
- **Prof. Eleanor Hawthorne** (`phone_client_015`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`suspicious` | rate=0.95x | reverb=`phone_speaker_filter` | style: "Measured thoughtful suspect rundown, fair-minded yet wary"]*  
  "Three people saw that case up close this week: Julian Croft, who's been living downstairs restoring my redwood woodwork; Dr. Tessa Sterling, who insisted Mira Bellamy's Pythia AI scan our burned 1907 papers; and young Dante Castellano, who argued on my porch Tuesday begging for 19th-century harbor tunnel maps."
- *-> Auto-advances to `client_act1_hub`*

##### Node `client_act1_orientation_tier1` (*phone_call*)
- **Prof. Eleanor Hawthorne** (`phone_client_001`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`curious` | rate=0.95x | reverb=`phone_speaker_filter` | style: "Cultured patrician historian speaking from hospital bed, conspiratorial warmth"]*  
  "Great-Grandfather Silas never trusted wall safes in plain sight, Nancy. He built a narrow servant and smuggler stair right behind the Eastlake parlor wainscoting, linked to the cellar dumbwaiter shaft."
- **Player Choices:**
  - `ask_client_act1_orientation_t2`: **"Can you give me a slightly clearer pointer on that?"** -> `client_act1_orientation_tier2` [Hint Tier 2 | Sleuth Mode: `amateur` | Unless Flags: `passage_1e_victorian_staircase_open`]
    - **Nancy Drew (2026 Sleuth)** (`phone_client_005`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`curious` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Curious follow-up over the phone, piecing mechanics together"]*  
      "Okay, I see the general idea—can you narrow down the next step just a little more?"
  - `back_hub_from_client_act1_orientation_t1`: **"Got it—let me try working it out from that clue first."** -> `client_act1_hub`

##### Node `client_act1_orientation_tier2` (*phone_call*)
- **Prof. Eleanor Hawthorne** (`phone_client_002`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`determined` | rate=0.95x | reverb=`phone_speaker_filter` | style: "Gentle encouraging mentor pointing toward family portraits"]*  
  "First convince Julian to let you into the cellar fuse room so the dumbwaiter motor has power again—then study our three 1886 family portraits upstairs in the Turret Library very closely."
- **Player Choices:**
  - `ask_client_act1_orientation_t3`: **"Walk me through the exact sequence so I don't miss a detail."** -> `client_act1_orientation_tier3` [Hint Tier 3 | Sleuth Mode: `amateur` | Unless Flags: `passage_1e_victorian_staircase_open`]
    - **Nancy Drew (2026 Sleuth)** (`phone_client_006`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.02x | reverb=`victorian_wood_parlor` | style: "Determined sleuth ready for concrete step-by-step confirmation"]*  
      "Give me the exact step-by-step—I want to nail this cleanly on the next try."
  - `back_hub_from_client_act1_orientation_t2`: **"That's the missing piece—let me go test it right now."** -> `client_act1_hub`

##### Node `client_act1_orientation_tier3` (*phone_call*)
- **Prof. Eleanor Hawthorne** (`phone_client_003`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`amused` | rate=0.96x | reverb=`phone_speaker_filter` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Clear precise recollection of family architectural secret"]*  
  "Each ancestor portrait shows a parlor brass gasolier cock set to a deliberate angle—45, 135, and 270 degrees. Match those three valves in the parlor and balance the iron sash weights on the cellar dumbwaiter shelf, and the wainscoting pocket door will unlatch!"
- **Player Choices:**
  - `back_hub_from_client_act1_orientation_t3`: **"Crystal clear—let me ask you about one more thing before I go."** -> `client_act1_hub`
  - `hangup_after_client_act1_orientation_t3`: **"Lifesaver! I'm heading right back to crack it now."** -> *[End Scene]*

#### Scene Transcript: `phone_client_act2_3_cloned_voice_and_1907`
- **Zone:** `zone_1c_guest_bedroom` (Hawthorne House — Sleuth's Guest Bedroom) | **Era:** `2026` | **Primary Speaker:** Prof. Eleanor Hawthorne | **Entry Node:** `client_act3_hub`

##### Node `client_act3_hub` (*hub*)
- **Prof. Eleanor Hawthorne** (`phone_client_016`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`curious` | rate=0.96x | reverb=`phone_speaker_filter` | style: "Alert patrician alto, eager for investigative updates"]*  
  "Nancy, my dear—tell me what else you've uncovered out in the San Francisco fog."
- **Player Choices:**
  - `report_cloned_oracle_voice`: **"An antique 1907 fortune-teller at the Wharf Penny Arcade just threatened me—in YOUR voice!"** -> `client_horrified_at_voice_clone` [Requires Flags: `witnessed_oracle_cloned_voice`]
    - **Nancy Drew (2026 Sleuth)** (`phone_client_017`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.03x | reverb=`victorian_wood_parlor` | style: "Urgent unsettled report of the haunted automaton"]*  
      "Eleanor, brace yourself—'The Golden Gate Oracle' down at the Wharf Penny Arcade tracked my face and warned me off the case using an eerie clone of your exact voice!"
  - `share_ada_vance_1907_diary`: **"I found Ada Vance's 1907 sea-cave diary—and retraced how she saved the Sea-Cliff Ring!"** -> `client_moved_by_ada_1907` [Requires Flags: `finished_1907_throwback`]
    - **Nancy Drew (2026 Sleuth)** (`phone_client_018`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`determined` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Warm moved excitement sharing a century-old family triumph"]*  
      "Eleanor, I drained the Sutro Baths cave and found Ada Vance's copper chest from September 6, 1907—she hid the Sea-Cliff Ring inside the Golden Gate Oracle hours before the Cliff House burned!"
  - `verify_130am_hospital_alibi`: **"Did you phone Pier 43 at 1:30 AM the night of the break-in to order a harbor boat?"** -> `client_denies_130am_call` [Requires Flags: `met_dante_castellano`]
    - **Nancy Drew (2026 Sleuth)** (`phone_client_019`)  
      *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`suspicious` | rate=1.01x | reverb=`victorian_wood_parlor` | style: "Sharp alibi verification question"]*  
      "Quick verification, Eleanor: Dante says someone with your voice phoned Pier 43 at 1:30 AM ordering an emergency boat run past Fort Point."
  - `client_act3_sign_off`: **"Rest easy, Eleanor—we're closing in on whoever hijacked your voice."** -> *[End Scene]*

##### Node `client_horrified_at_voice_clone` (*phone_call*)
- **Prof. Eleanor Hawthorne** (`phone_client_020`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`flustered` | rate=0.98x | reverb=`phone_speaker_filter` | style: "Shocked patrician indignation after a sharp intake of breath, rising into fierce aristocratic anger"]*  
  "Good heavens... Clause 4B! Last month Mira Bellamy and Dr. Tessa Sterling sat me before a studio condenser microphone for three hours reading 1890s Cliff House letters, swearing it was strictly for museum accessibility headsets!"
- **Prof. Eleanor Hawthorne** (`phone_client_021`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`determined` | rate=0.97x | reverb=`phone_speaker_filter` | style: "Fierce patrician outrage hardening into commanding resolve, sharp crisp consonants on 'Tear that circuit board out'"]*  
  "They twisted a public accessibility release into a zero-shot vocal puppet—and wired my own voice inside an antique Cliff House cabinet to frighten you off Silas's trail! Tear that circuit board out by the roots, Nancy!"
- *-> Auto-advances to `client_act3_hub`*

##### Node `client_moved_by_ada_1907` (*phone_call*)
- **Prof. Eleanor Hawthorne** (`phone_client_022`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`amused` | rate=0.92x | reverb=`phone_speaker_filter` | style: "Deeply moved, soft emotional catch in her cultured voice"]*  
  "Oh, brilliant, fearless Ada Vance... My grandmother used to tell me how Ada walked out of Point Lobos soaked in sea spray with soot on her cuffs and a secret smile she kept until 1915."
- **Prof. Eleanor Hawthorne** (`phone_client_023`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`determined` | rate=0.98x | reverb=`phone_speaker_filter` | sfxAfter=`sfx_notebook_pencil_jot` | style: "Sudden electrifying historical connection after 'Wait—1915!', warm patrician pride"]*  
  "Wait—1915! Before Ada Vance retired, Bernard Maybeck hired her to wire the night-illumination transformers and acoustic gallery at the Palace of Fine Arts for the Panama-Pacific Exposition! Whatever Ada touched in this city, she signed in brass."
- *-> Auto-advances to `client_act3_hub`*

##### Node `client_denies_130am_call` (*phone_call*)
- **Prof. Eleanor Hawthorne** (`phone_client_024`)  
  *[Voice/Reverb/SFX: `eleanor_client_patrician_alto` | emotion=`defensive` | rate=0.97x | reverb=`phone_speaker_filter` | style: "Firm unequivocal refutation with a flash of dry San Francisco wit"]*  
  "Impossible! At 1:30 AM I was flat on a gurney in St. Mary's radiology wing under mild sedation while two paramedics argued over Giants pitching! Whoever phoned Castellano's dock used that synthetic voice model to lure a Wharf boat into a frame-up."
- *-> Auto-advances to `client_act3_hub`*

---
## 10. Classic HeR Interactive "Second-Chance" Fail Gag Reel

Hazardous puzzles and stealth snoops never cause permanent game-overs or unwinnable states; instead, they trigger a voiced "Second-Chance" gag vignette and immediately rewind to the clean pre-hazard checkpoint.

| Hazardous Puzzle ID | Puzzle Title | Mapped Second-Chance Fail Tree | Rewind Checkpoint Zone |
| :--- | :--- | :--- | :--- |
| `puzzle_01_victorian_fuse_box` | Victorian Knob-and-Tube Fuse & Knife-Switch Box | `tree_act5_fail_cellar_fuse_arc` | `zone_1d_cellar_workshop` (Pre-overload panel state) |
| `puzzle_02_substation_sheave_tensioner` | 600V DC Cable Car Substation & Spinning Sheave Tensioner | `tree_act5_fail_substation_600v_arc` | `zone_3e_cable_sheave_vault` (Pre-disconnect relay state) |
| `puzzle_10_powder_magazine_escape` | Fort Point Powder Magazine Lock-In Escape | `tree_act5_fail_powder_magazine_clatter` | `zone_4b_powder_magazine` (Pre-rigged counterweight state) |
| `puzzle_13_assay_balance_triad_vault` | 1854 Gold Rush Assay Balance & Triad Vault Finale | `tree_act5_fail_citadel_flood_trap` | `zone_7c_brick_citadel_vault` (Pre-flood balance state) |
| `puzzle_17_sutro_tide_sluice_wheel` | Sutro Baths Tide-Table & Sluice Wheel Puzzle | `tree_act5_fail_sutro_seawall_surge` | `zone_5a2_sutro_baths_ruins` (Pre-overflow sluice state) |
| `puzzle_23_pythia_tensor_firewall` | Pythia AI Compute Terminal & Tensor Routing Firewall | `tree_act5_fail_palace_drone_catch` | `zone_6a_lagoon_pavilion` (Pre-alert terminal state) |
| `puzzle_24_midnight_bay_radar_navigation` | Midnight Bay Fog Radar & Buoy Navigation | `tree_act5_fail_midnight_radar_shoal` | `zone_7a_alcatraz_powerhouse` (Pier 43 approach vector) |

#### Scene Transcript: `tree_act5_fail_substation_600v_arc`
- **Zone:** `zone_3e_cable_sheave_vault` (Underground Cable Sheave Vault & Gold Rush Tidal Slip) | **Era:** `2026` | **Primary Speaker:** Nancy Drew (2026 Sleuth) | **Entry Node:** `fail_substation_arc`

##### Node `fail_substation_arc` (*cinematic*) — [Node SFX Hooks: `sfx_knife_switch_clunk`@before_line, `sfx_electric_arc_buzz`@during_line]
- **Nancy Drew (2026 Sleuth)** (`act5_fail_substation_001`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`flustered` | rate=1.12x | reverb=`underground_cable_vault` | sfxBefore=`sfx_knife_switch_clunk` | sfxDuring=`sfx_electric_arc_buzz` | style: "Startled gasp jumping back from a dazzling electrical arc"]*  
  "Whoa—blue lightning! I just pulled the main six-hundred-volt traction disconnect while the Powell-Hyde haulage bus was still under full load!"
- **Otis 'Grip' Kowalski** (`act5_fail_substation_002`)  
  *[Voice/Reverb/SFX: `otis_gripman_gravelly_bass` | emotion=`flustered` | rate=1.07x | reverb=`underground_cable_vault` | style: "Gruff, exasperated mechanic hollering down an iron manhole shaft"]*  
  "HEY! Did you just weld my primary busbar down there, kid?! Trip the feeder relays FIRST unless you want your eyebrows toasted to North Beach!"
- *-> [Scene Complete]*

#### Scene Transcript: `tree_act5_fail_powder_magazine_clatter`
- **Zone:** `zone_4b_powder_magazine` (Fort Point — Casemate Tier II & Powder Magazine) | **Era:** `2026` | **Primary Speaker:** Nancy Drew (2026 Sleuth) | **Entry Node:** `fail_magazine_drop`

##### Node `fail_magazine_drop` (*cinematic*) — [Node SFX Hooks: `sfx_munition_grate_slam`@before_line]
- **Nancy Drew (2026 Sleuth)** (`act5_fail_magazine_001`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`flustered` | rate=1.09x | reverb=`fort_point_brick_casemate` | sfxBefore=`sfx_munition_grate_slam` | style: "Wincing in an echoing brick casemate as heavy iron clatters"]*  
  "No, no, no—the copper wire slipped! That cast-iron shot canister just crashed straight onto the granite threshold and wedged the outer drop-bar twice as tight!"
- **Nancy Drew (2026 Sleuth)** (`act5_fail_magazine_002`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`urgent` | rate=1.05x | reverb=`fort_point_brick_casemate` | sfxBefore=`sfx_floorboard_creak_02` | style: "Hushed, wincing whisper after 'Uh-oh...', holding her breath as boots echo closer down the brick stair before a rueful undertone on 'a whole lot quieter'"]*  
  "Uh-oh... heavy footsteps coming right back down the casemate stairs! Let's try rigging that counterweight a whole lot quieter."
- *-> [Scene Complete]*

#### Scene Transcript: `tree_act5_fail_midnight_radar_shoal`
- **Zone:** `zone_7a_alcatraz_powerhouse` (Alcatraz Island — Boat Dock & Coastal Powerhouse) | **Era:** `2026` | **Primary Speaker:** Dante Castellano | **Entry Node:** `fail_radar_crossing`

##### Node `fail_radar_crossing` (*cinematic*) — [Node SFX Hooks: `sfx_radar_crt_ping`@before_line, `sfx_drone_strobe_ambush`@during_line]
- **Dante Castellano** (`act5_fail_radar_001`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`urgent` | rate=1.12x | reverb=`coastal_open_air_fog` | sfxBefore=`sfx_radar_crt_ping` | sfxDuring=`sfx_drone_strobe_ambush` | style: "Urgent boat-captain shout over the engine as the launch turns back"]*  
  "Watch that east set, Nancy! It'll shove us right out of the buoy lane. We've got to turn back!"
- **Nancy Drew (2026 Sleuth)** (`act5_fail_radar_002`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`flustered` | rate=1.04x | reverb=`coastal_open_air_fog` | sfxAfter=`foghorn_alcatraz_north` | style: "Breathless, wind-whipped self-correction over roaring bay chop, with a beat after the siren before the helm settings"]*  
  "There goes the harbor siren! Next pass, ten degrees to port and throttle at four. Keep all three buoy pings down the middle of the scope."
- *-> [Scene Complete]*

#### Scene Transcript: `tree_act5_fail_citadel_flood_trap`
- **Zone:** `zone_7c_brick_citadel_vault` (The 1859 Civil War Brick Citadel & Triad Treasury Vault) | **Era:** `2026` | **Primary Speaker:** Nancy Drew (2026 Sleuth) | **Entry Node:** `fail_citadel_assay_trap`

##### Node `fail_citadel_assay_trap` (*cinematic*) — [Node SFX Hooks: `sfx_gold_slug_water_plunge`@before_line, `sfx_sluice_wheel_groan`@during_line]
- **Nancy Drew (2026 Sleuth)** (`act5_fail_citadel_001`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`flustered` | rate=1.11x | reverb=`citadel_flooded_masonry` | sfxBefore=`sfx_gold_slug_water_plunge` | sfxAfter=`sfx_munition_grate_slam` | style: "Sharp gasp of horror as bronze trap gears shear loose"]*  
  "Wait—that octagonal slug sank to the wrong balance notch! I just slotted the lead-cored counterfeit into Colonel Hawthorne's 1864 counterweight rack!"
- **Dr. Tessa Sterling** (`act5_fail_citadel_002`)  
  *[Voice/Reverb/SFX: `tessa_curator_clipped_mezzo` | emotion=`urgent` | rate=1.12x | reverb=`citadel_flooded_masonry` | sfxBefore=`sfx_sluice_wheel_groan` | style: "Sarcastic panic scrambling up wet iron rungs over roaring bay water"]*  
  "Brilliant deduction, detective—you just opened the main San Francisco Bay cistern flood-gate on BOTH of us! Climb the Broadway ladder before we swim to Marin!"
- *-> [Scene Complete]*

#### Scene Transcript: `tree_act5_fail_cellar_fuse_arc`
- **Zone:** `zone_1d_cellar_workshop` (Hawthorne House — Cellar Workshop & Knob-and-Tube Fuse Room) | **Era:** `2026` | **Primary Speaker:** Nancy Drew (2026 Sleuth) | **Entry Node:** `fail_cellar_fuse`

##### Node `fail_cellar_fuse` (*cinematic*)
- **Nancy Drew (2026 Sleuth)** (`act5_fail_fuse_001`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`flustered` | rate=1.07x | reverb=`victorian_brick_cellar` | sfxBefore=`sfx_glass_fuse_blow` | sfxDuring=`sfx_electric_arc_buzz` | style: "Startled comedic wince in sudden pitch darkness right after a sharp glass fuse pop, rueful breath before 'Yikes'"]*  
  "POP! Yikes—routing the 1,650-watt dumbwaiter motor and parlor sconces onto a tiny ten-amp Edison glass fuse just plunged the whole Victorian back into midnight!"
- **Julian Croft** (`act5_fail_fuse_002`)  
  *[Voice/Reverb/SFX: `julian_baritone_theatrical` | emotion=`flustered` | rate=1.09x | reverb=`victorian_brick_cellar` | style: "Theatrical horror echoing down the wooden cellar stairs"]*  
  "WHAT did you just do to my pre-1906 porcelain panel?! Do you have any idea what hand-blown Edison plug fuses cost on eBay?!"
- *-> [Scene Complete]*

#### Scene Transcript: `tree_act5_fail_sutro_seawall_surge`
- **Zone:** `zone_5a2_sutro_baths_ruins` (Sutro Baths Ruins & Tidal Sluice Pools) | **Era:** `2026` | **Primary Speaker:** Nancy Drew (2026 Sleuth) | **Entry Node:** `fail_sutro_sluice_overflow`

##### Node `fail_sutro_sluice_overflow` (*cinematic*)
- **Nancy Drew (2026 Sleuth)** (`act5_fail_sluice_001`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`flustered` | rate=1.08x | reverb=`coastal_open_air_fog` | sfxBefore=`sfx_sluice_wheel_groan` | style: "Shivering comedic dismay after getting drenched by cold Pacific spray"]*  
  "Uh-oh—opening the upper basin before draining the West Pool just sent a six-foot Pacific swell straight over the crumbling seawall! Brrr—fifty-two-degree ocean water in my boots!"
- *-> [Scene Complete]*

#### Scene Transcript: `tree_act5_fail_wharf_snoop_caught`
- **Zone:** `zone_3d_chandlery_office` (Castellano Maritime Chandlery Office) | **Era:** `2026` | **Primary Speaker:** Dante Castellano | **Entry Node:** `fail_wharf_snoop`

##### Node `fail_wharf_snoop` (*cinematic*)
- **Dante Castellano** (`act5_fail_wharfsnoop_001`)  
  *[Voice/Reverb/SFX: `dante_wharf_husky_baritone` | emotion=`suspicious` | rate=0.99x | reverb=`victorian_wood_parlor` | sfxBefore=`sfx_locked_latch_rattle` | style: "Dangerous sardonic calm catching an intruder red-handed in his office"]*  
  "False alarm on the fog-bell—hey! Who left my clipper painting swung open?! Well, well, detective... lose your way to the sourdough counter?"
- **Nancy Drew (2026 Sleuth)** (`act5_fail_wharfsnoop_002`)  
  *[Voice/Reverb/SFX: `nancy_sleuth_confident_alto` | emotion=`flustered` | rate=1.05x | reverb=`victorian_wood_parlor` | style: "Sheepish, under-her-breath aside after a tiny wince, wry pause after 'Note to self:' and crisp stress on 'AND'"]*  
  "Note to self: close the safe AND swing the Flying Cloud painting flat before Dante walks back off the pier!"
- *-> [Scene Complete]*

#### Scene Transcript: `tree_act5_fail_palace_drone_catch`
- **Zone:** `zone_6a_lagoon_pavilion` (Palace of Fine Arts — Lagoon Walkway & Pythia AI Pavilion) | **Era:** `2026` | **Primary Speaker:** Mira Bellamy | **Entry Node:** `fail_palace_snoop_drone`

##### Node `fail_palace_snoop_drone` (*cinematic*)
- **The Golden Gate Oracle (1907 Automaton)** (`act5_fail_drone_001`)  
  *[Voice/Reverb/SFX: `oracle_automaton_cloned_eleanor` | emotion=`eerie` | rate=1.04x | reverb=`phone_speaker_filter` | sfxBefore=`sfx_drone_strobe_ambush` | style: "Crisp, clipped automated security announcement over hovering quadcopter rotor whine, slight pause after 'Alert:'"]*  
  "VIP Pavilion Alert: Unauthorized tensor move-budget exceeded. Deploying stage perimeter strobe."
- **Mira Bellamy** (`act5_fail_drone_002`)  
  *[Voice/Reverb/SFX: `mira_founder_polished_alto` | emotion=`defensive` | rate=1.05x | reverb=`coastal_open_air_fog` | style: "Icy Silicon Valley executive displeasure striding backstage—brisk snap to security, clipped pause before 'Honestly', mock-affronted lift on 'NDA?'"]*  
  "Security, escort our analog guest back to the Marina curb! Honestly, Nancy—poking into proprietary Series B weights without signing an NDA?"
- *-> [Scene Complete]*

---
## 11. San Francisco 29-Zone Soundscape, Foghorn Acoustics & Google AI TTS Summary

### 11.1 Authentic Golden Gate & Bay Foghorn Acoustic Signatures

| Foghorn Cue ID | Station Name | Pitch / Fundamental Hz | Cycle Period | Blast Pattern | Spectrogram & Puzzle Role |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `foghorn_gg_south_tower` | Golden Gate Bridge South Tower Diaphone | `Bb1` (`58.27 Hz`) | 18s | `on:2s -> off:16s` | Deep 58.27 Hz Bb1 single 2.0s diaphone boom on an 18.0s cycle; exhibits a 1.38s Fort Point south scarp slapback in Puzzle 08 and a telltale Presidio eucalyptus-filtered harmonic tail when boosted +24 dB in Puzzle 22's deepfake voicemail spectrogram. |
| `foghorn_gg_mid_span` | Golden Gate Bridge Mid-Span Navigation Horn | `Eb2` (`77.78 Hz`) | 20s | `on:1s -> off:1s -> on:1s -> off:17s` | Distinctive 77.78 Hz Eb2 twin-blast center-channel horn (1.0s on, 1.0s off, 1.0s on every 20.0s) suspended beneath the main span; primary second-leg Helmholtz resonator reference for 312 deg NW cannon triangulation in Puzzle 08. |
| `foghorn_lime_point` | Lime Point Marin North Anchorage Horn | `G2` (`98 Hz`) | 15s | `on:1.5s -> off:13.5s` | Higher 98.0 Hz G2 Marin headland horn (1.5s blast on a 15.0s cycle) attenuated above 1.4 kHz by Golden Gate marine fog; provides the cross-strait echo delay off Fort Point's north granite seawall in Puzzle 08. |
| `foghorn_alcatraz_north` | Alcatraz Northwest Fog Signal | `A1` (`55 Hz`) | 12s | `on:1.2s -> off:10.8s` | Sub-bass 55.0 Hz A1 island hazard horn (1.2s blast every 12.0s) sweeping across Alcatraz shoal currents; anchors midnight harbor launch drift compensation between CRT radar sweeps in Puzzle 24. |
| `foghorn_pier43_harbor_bell` | Pier 43 Freight Slip Bronze Fog Bell | `F4` (`349.23 Hz`) | 8s | `on:0.4s -> off:0.4s -> on:0.4s -> off:6.8s` | Metallic 349.23 Hz F4 cast-bronze double-strike fog bell (0.4s-0.4s-0.4s on an 8.0s cycle) mounted beside the historic Pier 43 ferry arch; cross-referenced with Coast Guard wake logs in Puzzle 19 and rung manually to clear the chandlery office. |

### 11.2 Web Audio Bus & Voice-Ducking Architecture

| Bus ID | Default Gain (dB) | Ducked Under `voice` Bus (dB) | Spatial 3D Panner? |
| :--- | :---: | :---: | :---: |
| `voice` | 0 dB | 0 dB | No |
| `ambient_3d` | -4 dB | -5 dB | Yes |
| `foley_sfx` | -1.5 dB | -2 dB | Yes |
| `music` | -6 dB | -5 dB | No |

### 11.3 Canonical 29-Zone Soundscape & Reverb Coverage

| Zone ID | Landmark & Display Title | Era | Hidden Passage? | Default Reverb Impulse | Primary Ambient Loop | Exploration Music Stem |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| `zone_1a_parlor` | Hawthorne House — Eastlake Parlor & Entry Hall | `2026` | No | `victorian_wood_parlor` | `amb_victorian_parlor_clock_rain` | `music_stem_01_fog_over_alamo` |
| `zone_1b_turret_library` | Hawthorne House — Turret Library & Bay Observatory | `2026` | No | `victorian_turret_glass` | `amb_victorian_turret_fog_wind` | `music_stem_01_fog_over_alamo` |
| `zone_1c_guest_bedroom` | Hawthorne House — Sleuth's Guest Bedroom | `2026` | No | `victorian_wood_parlor` | `amb_victorian_parlor_clock_rain` | `music_stem_01_fog_over_alamo` |
| `zone_1d_cellar_workshop` | Hawthorne House — Cellar Workshop & Knob-and-Tube Fuse Room | `2026` | No | `victorian_brick_cellar` | `amb_victorian_cellar_hum` | `music_stem_01_fog_over_alamo` |
| `zone_1e_hidden_staircase` | The 1886 Servant & Smuggler Staircase | `2026` | Yes | `narrow_wainscot_passage` | `amb_victorian_turret_fog_wind` | `music_stem_07_snooping_in_the_dark` |
| `zone_2a_military_archive` | The Presidio — Golden Gate Military Archive & Reading Room | `2026` | No | `presidio_archive_hall` | `amb_presidio_archive_quiet` | `music_stem_02_presidio_brass_archive` |
| `zone_2b_battery_overlook` | The Presidio — Concrete Coastal Battery Overlook | `2026` | No | `coastal_open_air_fog` | `amb_presidio_eucalyptus_wind_surf` | `music_stem_02_presidio_brass_archive` |
| `zone_2c_plotting_bunker` | Signal Corps Plotting Bunker | `2026` | Yes | `concrete_bunker_echo` | `amb_presidio_archive_quiet` | `music_stem_07_snooping_in_the_dark` |
| `zone_3a_cable_turnaround` | Fisherman's Wharf — Wooden Cable Car Turnaround & Gripman Kiosk | `2026` | No | `wharf_pier_boardwalk` | `amb_cable_turnaround_rope_hum` | `music_stem_03_wharf_tide_and_bells` |
| `zone_3b_pier43_boardwalk` | Pier 43 Boardwalk, Chowder & Startup Cold-Brew Stand | `2026` | No | `wharf_pier_boardwalk` | `amb_wharf_boardwalk_sealions_chowder` | `music_stem_03_wharf_tide_and_bells` |
| `zone_3c_penny_arcade` | Wharf Penny Arcade — Historic Cliff House Automaton Hall | `2026` | No | `penny_arcade_wooden_hall` | `amb_penny_arcade_calliope_murmur` | `music_stem_06_cerebral_valley_pulse` |
| `zone_3d_chandlery_office` | Castellano Maritime Chandlery Office | `2026` | No | `victorian_wood_parlor` | `amb_wharf_boardwalk_sealions_chowder` | `music_stem_07_snooping_in_the_dark` |
| `zone_3e_cable_sheave_vault` | Underground Cable Sheave Vault & Gold Rush Tidal Slip | `2026` | Yes | `underground_cable_vault` | `amb_underground_sheave_machinery` | `music_stem_07_snooping_in_the_dark` |
| `zone_4a_fort_courtyard` | Fort Point — Courtyard & Sally Port | `2026` | No | `fort_point_brick_casemate` | `amb_fort_point_bridge_girders_surf` | `music_stem_04_fort_point_undertow` |
| `zone_4b_powder_magazine` | Fort Point — Casemate Tier II & Powder Magazine | `2026` | No | `fort_point_brick_casemate` | `amb_fort_point_bridge_girders_surf` | `music_stem_04_fort_point_undertow` |
| `zone_4c_barbette_roof` | Fort Point — Barbette Roof Tier & Columbiad Cannon Mount | `2026` | No | `coastal_open_air_fog` | `amb_fort_point_bridge_girders_surf` | `music_stem_04_fort_point_undertow` |
| `zone_4d_counterscarp_gallery` | Sea-Wall Counterscarp Gallery | `2026` | Yes | `fort_point_brick_casemate` | `amb_fort_point_bridge_girders_surf` | `music_stem_04_fort_point_undertow` |
| `zone_5a1_lands_end_terrace` | Lands End Observation Terrace & Cliffside Facade | `2026` | No | `coastal_open_air_fog` | `amb_sutro_ruins_pacific_swells` | `music_stem_04_fort_point_undertow` |
| `zone_5a2_sutro_baths_ruins` | Sutro Baths Ruins & Tidal Sluice Pools | `2026` | No | `coastal_open_air_fog` | `amb_sutro_ruins_pacific_swells` | `music_stem_04_fort_point_undertow` |
| `zone_5a3_basalt_sea_cave` | Point Lobos Basalt Sea-Cave | `2026` | Yes | `basalt_sea_cave_surf` | `amb_sea_cave_echoing_tide` | `music_stem_04_fort_point_undertow` |
| `zone_5b1_1907_ocean_parlor` | 1907 Victorian Cliff House — Grand Ocean Parlor & Arcade Promenade | `1907` | No | `cliff_house_1907_parlor` | `amb_1907_cliff_house_thunder_gaslight` | `music_stem_05_1907_wax_cylinder_waltz` |
| `zone_5b2_1907_camera_obscura` | 1907 Victorian Cliff House — Eighth-Story Turret Camera Obscura | `1907` | No | `turret_camera_obscura_1907` | `amb_1907_cliff_house_thunder_gaslight` | `music_stem_05_1907_wax_cylinder_waltz` |
| `zone_5b3_1907_edison_dynamo` | 1907 Victorian Cliff House — Cliffside Edison Dynamo & Pneumatics Room | `1907` | No | `victorian_brick_cellar` | `amb_1907_edison_dynamo_whine` | `music_stem_05_1907_wax_cylinder_waltz` |
| `zone_6a_lagoon_pavilion` | Palace of Fine Arts — Lagoon Walkway & Pythia AI Pavilion | `2026` | No | `coastal_open_air_fog` | `amb_palace_lagoon_night_breeze` | `music_stem_06_cerebral_valley_pulse` |
| `zone_6b_whispering_rotunda` | Palace of Fine Arts — The Great Whispering Rotunda | `2026` | No | `rotunda_whispering_dome` | `amb_palace_lagoon_night_breeze` | `music_stem_06_cerebral_valley_pulse` |
| `zone_6c_sub_plinth_chamber` | 1915 Exposition Sub-Plinth Chamber | `2026` | Yes | `concrete_bunker_echo` | `amb_palace_lagoon_night_breeze` | `music_stem_07_snooping_in_the_dark` |
| `zone_7a_alcatraz_powerhouse` | Alcatraz Island — Boat Dock & Coastal Powerhouse | `2026` | No | `underground_cable_vault` | `amb_alcatraz_midnight_fog_cistern` | `music_stem_08_citadel_rising_tide` |
| `zone_7b_cellhouse_broadway` | Alcatraz Main Cellhouse ('Broadway') & Citadel Floor Hatch | `2026` | Yes | `alcatraz_steel_cellhouse` | `amb_alcatraz_midnight_fog_cistern` | `music_stem_08_citadel_rising_tide` |
| `zone_7c_brick_citadel_vault` | The 1859 Civil War Brick Citadel & Triad Treasury Vault | `2026` | No | `citadel_flooded_masonry` | `amb_alcatraz_midnight_fog_cistern` | `music_stem_08_citadel_rising_tide` |

### 11.4 Stage 1C Automated Verification Sign-Off

- `npm run typecheck` — **PASS** (`0` TypeScript errors across strict ESM project)
- `npm run verify:contracts` — **PASS** (58 character tokens, 29 zones, 24 puzzles, 35 items, 32 clues, 84 state flags, 13 JSON Schemas, GPU & `PointLight.castShadow = false` budgets)
- `npm run verify:story` — **PASS** (Amateur & Master Sleuth forward reachability, zero unwinnable states across Day->Night, 1907 throwback, and Alcatraz endgame isolation regions)
- `npm test` — **PASS** (Vitest contract, story-DAG, Stage 1B, and Stage 1C continuity/fairness/voice-polish suites green)
- `npx tsx scripts/generate-voices.ts --dry-run --check` — **PASS** (**1071** spoken lines discovered, interpolated, SHA-256 hashed; **0 HTTP requests**; **`$0.00` API spend**)
