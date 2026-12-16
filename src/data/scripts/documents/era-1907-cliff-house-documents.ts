import type { InWorldDocument } from "./types.js";

/**
 * Era 2 (1896 Sutro Baths, September 6, 1907 Victorian Cliff House Throwback,
 * & 1915 Panama-Pacific International Exposition) Documents.
 */
export const ERA_1907_CLIFF_HOUSE_DOCUMENTS: readonly InWorldDocument[] = [
  {
    docId: "doc_1896_sutro_baths_sluice_diagram",
    title: "1896 Sutro Baths Basin Capacities & Point Lobos Sluice Schedule",
    category: "blueprint",
    era: "2026",
    zoneId: "zone_5a1_lands_end_terrace",
    associatedItemIds: ["item_rusted_sluice_valve_wheel"],
    unlocksClueIds: ["clue_sutro_1896_tide_table"],
    condition: {
      requiredFlags: ["act3_started"],
    },
    authorLabel: "Chief Hydraulic Engineer, Sutro Baths & Point Lobos Estate",
    dateLabel: "March 14, 1896 — Adolph Sutro's Lands End Baths",
    bodyMarkdown: `### SUTRO BATHS TIDAL CATCH-BASIN & SEA-CAVE SLUICE OPERATING DIAGRAM
**Total Reservoir Capacity:** 1,805,000 Gallons (Fed by Natural Pacific Wave Catch-Wall)  
**Critical Overflow Limit:** West Seawall Pool **MUST NOT EXCEED \`6.0 ft\`** (\`VI\` on Roman-numeral masonry gauge) or surf back-pressure will breach the outer cofferdam!

---

#### I. Four-Gate Sluice Manifold Geometry
\`\`\`text
 UPPER CATCH BASIN   (9.0 ft / cap 9.0 ft) -- Gate 1 --> WEST SEAWALL POOL (4.0 ft / cap 6.0 ft)
 MIDDLE THERMAL POOL (5.0 ft / cap 6.0 ft) -- Gate 2 --> WEST SEAWALL POOL
 CAVE THRESHOLD POOL (4.5 ft / cap 8.0 ft) -- Gate 3 --> MIDDLE THERMAL POOL
 WEST SEAWALL POOL                         -- Gate 4 --> PACIFIC EBB-TIDE OUTLET
\`\`\`

#### II. Ebb-Tide Sea-Cave Inspection Sequence
To expose the **Point Lobos Basalt Sea-Cave** archway (\`Threshold < 1.5 ft\`) for tunnel survey without overtopping the West Seawall:
1. Seat the removable cast-iron handwheel onto **Gate 4 (Ocean Outlet)** during falling ebb tide and **drain the West Seawall Pool** out to sea (\`4.0 ft -> 0.0 ft\`).
2. Open **Gate 2** to transfer the **Middle Thermal Pool** into the emptied West Seawall Pool (\`5.0 ft -> 0.0 ft\`).
3. Open **Gate 3** to draw down the **Cave Threshold Pool** into the Middle Basin until the basalt sill drops **below \`1.5 ft\`** (\`I-1/2\` mark).
4. Dog **Gate 4** shut before the next Pacific swell, then release the inspection latch.`,
    spokenExcerpt: {
      lineId: "doc_1896_sutro_sluice_001",
      speakerId: "sleuth",
      text: "According to this 1896 Sutro Baths diagram, if we dump water into the West Pool before emptying Gate 4 to the ocean first, it'll overtop the six-foot seawall—we have to drain from seaward back toward the cave.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Clear analytical outdoors voice over crashing Pacific surf, steady pacing",
        speakingRate: 1.01,
        roomImpulseReverb: "coastal_open_air_fog",
        sfxCueBefore: "sfx_sluice_wheel_groan",
        portraitEmotion: "curious",
      },
    },
  },
  {
    docId: "doc_1907_ada_sea_cave_leather_diary",
    title: "{{throwbackProtagonist.fullName}}'s Leather Engineering Diary (Sept 6, 1907)",
    category: "diary",
    era: "2026",
    zoneId: "zone_5a3_basalt_sea_cave",
    associatedItemIds: ["item_ada_copper_stereoscope"],
    unlocksClueIds: ["clue_ada_vance_1907_diary"],
    condition: {
      requiredFlags: ["passage_5a3_point_lobos_cave_open"],
    },
    authorLabel: "{{throwbackProtagonist.fullName}}, {{throwbackProtagonist.role}}",
    dateLabel: "September 6, 1907 — 11:00 PM (Point Lobos Headland)",
    bodyMarkdown: `### PRIVATE ENGINEERING JOURNAL OF {{throwbackProtagonist.fullName}}
*(Bound in salt-stained morocco leather inside a verdigris copper dispatch chest; inner flyleaf bears an October 2026 penciled note in {{suspects.suspect_cable.fullName}}'s hand: "Moved from Grandma Magda {{suspects.suspect_cable.lastName}}'s Cable Barn trunk back to the sea-cave niche—no Marina tech vultures touch Miss {{throwbackProtagonist.lastName}}'s trust.")*

---

**September 6th, 1907 — Eleven o'clock PM.**

If the {{hostClient.lastName}} family ever finds this chest, **look through the brass stereoscope glass—and trace every switch my hands touch tonight.**

Ever since last April's terrible Earthquake and Fire reduced downtown San Francisco's brick vaults to ash, the waterfront jackals calling themselves *The Barbary Ring* have hunted Colonel Silas {{hostClient.lastName}}'s coastal rings like bloodhounds. Two hours ago, my apprentice Magda {{suspects.suspect_cable.lastName}} slipped down the service stair white as chalk: the syndicate's men have bribed the night watchman on Point Lobos Road and mean to force the Cliff House shutters before midnight!

The entire eight-story gingerbread château is closed to the public for electrical rewiring, yet fortune leaves me three instruments:
1. Down in the cliffside machinery gallery, the **twin Edison bipolar DC dynamos** still turn on steam bypass—though storm surges threaten to arc the commutators unless fresh carbon brushes are seated and both Weston needles are balanced at **\`115 Volts\`** before throwing the paralleling blade.
2. Energizing that bus powers the pneumatic lens hoist up to the **Eighth-Story Turret Camera Obscura**, where Captain Forsyth aboard the U.S. Revenue Cutter *Bear* is flashing five prime cam-gear ratios from beyond Seal Rocks.
3. At dawn, dray movers are scheduled to cart the promenade's coin-operated fortune-teller—***"The Golden Gate Oracle"***—downtown for safe storage. None of the Barbary Ring's thugs will suspect a carnival mannequin! I shall lock the **Sea-Cliff Ring** inside her five-cam brass escapement and vanish down Mr. Sutro's basalt sea-cave before they breach the parlor doors.

Pray heaven this grand wooden castle survives the morning.`,
    spokenExcerpt: {
      lineId: "doc_1907_ada_diary_001",
      speakerId: "sleuth",
      text: "September 6th, 1907, eleven o'clock PM... 'If the {{hostClient.lastName}} family ever finds this chest, look through the glass—and trace every switch my hands touch tonight.' {{throwbackProtagonist.fullName}} wrote this the night before the Victorian Cliff House burned!",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Hushed breathless chills over echoing sea-cave surf, building into dramatic realization",
        speakingRate: 0.96,
        roomImpulseReverb: "basalt_sea_cave_surf",
        sfxCueBefore: "sfx_telegraph_paper_rustle",
        sfxCueAfter: "sfx_stereoscope_thunder_transition",
        portraitEmotion: "curious",
      },
    },
  },
  {
    docId: "doc_1907_barbary_ring_extortion_note",
    title: "Barbary Ring Midnight Demand Slipped Beneath the Cliff House Shutters",
    category: "letter",
    era: "1907",
    zoneId: "zone_5b1_1907_ocean_parlor",
    condition: {
      era: "1907",
      requiredFlags: ["era_is_1907"],
    },
    authorLabel: "The Harbor Factors (Barbary Coast Syndicate)",
    dateLabel: "September 6, 1907 — 10:15 PM",
    bodyMarkdown: `### UNSIGNED WARNING — PINNED BY CASE-KNIFE TO THE OCEAN PARLOR VESTIBULE

Miss {{throwbackProtagonist.lastName}},

Do not trouble yourself cranking the telephone magneto; the Point Lobos wire was clipped beside the Sutro depot twenty minutes ago, and your night watchman is drinking whiskey in our dray wagon.

When the City Hall hall-of-records burned last year, two waterfront houses—one from the Pacific Mail slips, one from the North Beach piers—paid good gold for the charred Presidio ordnance index. We know Colonel {{hostClient.lastName}} left the **Second Brass Circle** in care of the Point Lobos station, and we know it sits tonight under this roof.

Set the **Sea-Cliff Ring** upon the mahogany register counter and unbolt the east carriageway before **twelve strokes of midnight**. Try the upper Cliff Road, or meddle with those dynamo switches belowstairs, and neither you nor Mr. Sutro's painted matchbox palace will see the sun rise over Ocean Beach.

— **THE HARBOR FACTORS**`,
    spokenExcerpt: {
      lineId: "doc_1907_barbary_note_001",
      speakerId: "sleuth_1907",
      text: "They clipped the Point Lobos telephone wire and bought off the watchman... Well, gentlemen, I wired every circuit in this Cliff House myself, and you are not laying a finger on the Sea-Cliff Ring.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Poised 1907 electrical engineer, steely resolve beneath warm Victorian diction",
        speakingRate: 0.98,
        roomImpulseReverb: "cliff_house_1907_parlor",
        sfxCueBefore: "sfx_telegraph_paper_rustle",
        portraitEmotion: "determined",
      },
    },
  },
  {
    docId: "doc_1907_edison_bipolar_dynamo_chart",
    title: "Cliffside Edison Bipolar DC Switchboard & Paralleling Load Chart",
    category: "blueprint",
    era: "1907",
    zoneId: "zone_5b3_1907_edison_dynamo",
    associatedItemIds: ["item_1907_commutator_brush_set"],
    condition: {
      era: "1907",
      requiredFlags: ["era_is_1907"],
    },
    authorLabel: "{{throwbackProtagonist.fullName}}, Sutro Estate Electrical Drafter",
    dateLabel: "September 4, 1907 — Cliffside Machinery Gallery",
    bodyMarkdown: `### EDISON TYPE-H BIPOLAR DC DYNAMO PARALLELING INSTRUCTIONS (115V BUS)
**Switchboard Panel:** White Italian Marble Busbar — Cliffside Lower Gallery (Zone 5B-3)  
**Connected Critical Load:** Pneumatic Turret Hoist & Eighth-Story Periscope Arc Shutter (\`230 Amps @ 115V DC\`)

---

#### Operating Procedure During Coastal Storm Load Spikes
1. **Commutator Brush Replacement:** Dynamo B's carbon brushes wore down during Tuesday's gala test. Unlock the brush yoke and seat the fresh **copper-plated carbon commutator brushes** from the Ocean Parlor scaffolding before opening the steam throttle.
2. **Neutral-Plane Spark Suppression:** As upstairs promenade lamps flicker in the wind, rock each machine's **brush rocker lever** notch by notch until the blue commutator arcing ceases. The two machines run dark at different notches: find each one by its own sparks.
3. **Governor & Field Trim:** Balance steam governor speed against the shunt field rheostat until **both Weston Illuminated-Dial Voltmeters** settle on the red **\`115 V\`** index.

| Dynamo Unit | Armature Speed | Brushes | Paralleling Rule |
| :--- | :--- | :--- | :--- |
| **Dynamo A (No. 1, Seaward)** | \`1,150 RPM\` | Running set | Hold its needle on \`115 V\` alongside Dynamo B |
| **Dynamo B (No. 2, Landward)** | \`1,150 RPM\` | Fresh set from the parlor | Close center copper knife switch **ONLY** with both needles on \`115 V\` |

> **CAUTION:** Throwing the central marble paralleling switch while one machine lags below \`105V\` will motorize the weaker armature and trip the pneumatic hoist clutch!`,
    spokenExcerpt: {
      lineId: "doc_1907_dynamo_chart_001",
      speakerId: "sleuth_1907",
      text: "Seat the fresh carbon brushes on Dynamo Two, rock the brush yoke until the sparking stops, and hold both Weston voltmeters steady at 115 volts before throwing the main paralleling switch.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Crisp technical precision over humming 1907 DC machinery, calm under storm pressure",
        speakingRate: 1.01,
        roomImpulseReverb: "victorian_brick_cellar",
        sfxCueBefore: "sfx_knife_switch_clunk",
        portraitEmotion: "curious",
      },
    },
  },
  {
    docId: "doc_1907_camera_obscura_refraction_log",
    title: "Eighth-Story Turret Camera Obscura Optical & Revenue Cutter Log",
    category: "ledger_receipt",
    era: "1907",
    zoneId: "zone_5b2_1907_camera_obscura",
    associatedItemIds: ["item_1907_meniscus_lens"],
    unlocksClueIds: ["clue_1907_cutter_semaphore_coords"],
    condition: {
      era: "1907",
      requiredFlags: ["solved_puzzle_04_1907_edison_dynamo"],
    },
    authorLabel: "{{throwbackProtagonist.fullName}} — Cliff House Observation Turret",
    dateLabel: "September 6, 1907 — 11:25 PM",
    bodyMarkdown: `### TURRET CAMERA OBSCURA — OPTICAL CALIBRATION & CUTTER SEMAPHORE DISPATCH
**Turret Elevation:** 192 Feet Above Mean Tide (Eighth-Story Octagonal Cupola)  
**Offshore Vessel:** U.S. Revenue Cutter *Bear*, Hove-To 600 Yards West of Seal Rocks

---

#### I. Dual Meniscus Periscope Alignment
* Seat the hoisted **crown-glass meniscus objective lens** into Upper Tube Slot B.
* Rotate the overhead brass **45° roof mirror wheel** to Azimuth \`258° WSW\` (Seal Rocks Channel).
* Balance Upper Focal Vernier (\`+380 mm\`) against Lower Field Vernier (\`-190 mm\`) until the storm-tossed lantern flashes resolve sharply onto the concave white plaster projection table.

#### II. Recorded Cutter Shutter-Lantern Coordinates -> Prime Cam-Tooth Sequence
Captain Forsyth transmitted the five coastal grid intersections agreed upon with Professor {{hostClient.lastName}}'s father, mapping directly to the five prime-numbered brass cam gears prepared for the automaton lock:

| Flash Group | Projected Seal Rocks Grid | Encoded Prime Cam-Gear Tooth Count | Automaton Spindle |
| :---: | :---: | :---: | :---: |
| **1st Signal** | Sector **C-17** (North Rock Reef) | **\`17 Teeth\`** | Spindle I |
| **2nd Signal** | Sector **A-11** (Arch Rock Surge) | **\`11 Teeth\`** | Spindle II |
| **3rd Signal** | Sector **E-23** (Mile Rock Channel) | **\`23 Teeth\`** | Spindle III |
| **4th Signal** | Sector **B-13** (Sutro Catch-Wall) | **\`13 Teeth\`** | Spindle IV |
| **5th Signal** | Sector **D-19** (Basalt Cave Arch) | **\`19 Teeth\`** | Spindle V |

**Master 1907 Combination:** \`17 — 11 — 23 — 13 — 19\``,
    spokenExcerpt: {
      lineId: "doc_1907_obscura_log_001",
      speakerId: "sleuth_1907",
      text: "There's the revenue cutter's lantern right across the projection table! Seventeen, eleven, twenty-three, thirteen, nineteen—five prime cam gears that nobody can brute-force before dawn.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Hushed excitement inside a darkened wooden optical turret while rain lashes the glass",
        speakingRate: 1.0,
        roomImpulseReverb: "turret_camera_obscura_1907",
        sfxCueBefore: "sfx_camera_obscura_lens_slide",
        sfxCueAfter: "sfx_notebook_pencil_jot",
        portraitEmotion: "determined",
      },
    },
  },
  {
    docId: "doc_1907_golden_gate_oracle_patent",
    title: "Patent & 5-Cam Escapement Schematic: 'The Golden Gate Oracle' Automaton",
    category: "blueprint",
    era: "1907",
    zoneId: "zone_5b1_1907_ocean_parlor",
    associatedItemIds: ["item_1907_sea_cliff_ring"],
    unlocksClueIds: ["clue_1907_oracle_cam_tooth_ratios"],
    condition: {
      era: "1907",
      requiredFlags: ["solved_puzzle_11_1907_camera_obscura"],
    },
    authorLabel: "Pacific Novelty Works & {{throwbackProtagonist.fullName}} (Custom Escapement)",
    dateLabel: "June 12, 1904 / Modified September 6, 1907",
    bodyMarkdown: `### MECHANICAL SCHEMATIC — COIN-OPERATED FORTUNE AUTOMATON ("THE GOLDEN GATE ORACLE")
**Cabinet Serial:** PNW-1904-SUTRO-07 (Mahogany, Beveled Crown Glass & Porcelain Automaton Bust)  
**Drive Train:** 1904 1/8-HP Induction Motor + Five-Spindle Brass Geneva Escapement

---

\`\`\`text
   [NICKEL COIN CHUTE] ---> [PRIMARY WORM SHAFT]
                                    |
     +------------------------------+------------------------------+
     |              |               |               |              |
 [SPINDLE I]   [SPINDLE II]   [SPINDLE III]   [SPINDLE IV]    [SPINDLE V]
  (17-Tooth)    (11-Tooth)     (23-Tooth)      (13-Tooth)     (19-Tooth)
     \\              \\               |               /              /
      +--------------> [SECRET VELVET RELIQUARY DRAWER] <---------+
                        (Holds Triad #2: Sea-Cliff Ring)
\`\`\`

#### {{throwbackProtagonist.fullName}}'s Modification Endorsement (11:48 PM)
Standard five-cent play engages only the upper fortune-card fan and painted head nod. Only when a mechanic opens the lower mahogany maintenance apron with a long-shank cabinet hex wrench and meshes the **five prime brass cams in exact order (\`17 - 11 - 23 - 13 - 19\`)** do all five notch detents align on a single revolution—releasing the hidden velvet reliquary tray behind the fortune chute!

*Drayage Tag Attached:* Consigned 6:00 AM Sept. 7, 1907 (first dray wagon) to Sutro Estate Storage Barn (subsequently exhibited at Chutes-at-the-Beach / Playland, 1970s Cliff House Musée, and Pier 45 Fisherman's Wharf).`,
    spokenExcerpt: {
      lineId: "doc_1907_oracle_patent_001",
      speakerId: "sleuth_1907",
      text: "Normal nickels only trigger her fortune cards—unless someone opens the lower cabinet apron and meshes the five brass cams to 17, 11, 23, 13, and 19, the Sea-Cliff Ring will stay safe inside her clockwork for a hundred years.",
      voiceMeta: {
        googleVoicePreset: "ada_1907_victorian_mezzo",
        stylePrompt: "Clever quiet pride, intimate mechanical craftsmanship, gentle clockwork rhythm",
        speakingRate: 0.98,
        roomImpulseReverb: "cliff_house_1907_parlor",
        sfxCueBefore: "sfx_oracle_servo_whir",
        portraitEmotion: "amused",
      },
    },
  },
  {
    docId: "doc_1907_scorched_pythia_ocr_reconstruction",
    title: "{{suspects.suspect_palace.companyName}} Multispectral Scan — Scorched 1907 Cliff House Fire Fragment",
    category: "email_memo",
    era: "2026",
    zoneId: "zone_2a_military_archive",
    unlocksClueIds: ["clue_scorched_1907_archive_scans"],
    condition: {
      requiredFlags: ["solved_puzzle_07_wigwag_cipher"],
    },
    authorLabel:
      "{{suspects.suspect_palace.companyName}} Heritage Vision Pipeline (Curator Copy: {{suspects.suspect_presidio.fullName}})",
    dateLabel: "October 29, 2026 (Source Fragment: Sept 7, 1907)",
    bodyMarkdown: `### {{suspects.suspect_palace.companyName}} — SHORTWAVE-IR CARBONIZED INK RECOVERY REPORT
**Archive Lot:** Presidio Box 1907-C, Fragment #14 (*Salvaged from Point Lobos Flue-Fire Debris, Sept 7, 1907*)  
**Custodian Sign-Off:** {{suspects.suspect_presidio.fullName}} (Marked: *SUPPRESS FROM PUBLIC CATALOG*)

---

\`\`\`text
[SWIR 1450nm RECONSTRUCTION — CONFIDENCE 94.8%]
"...05:45 A.M., Sept. 7, 1907 — Cleared East Promenade before defect in kitchen chimney
ignited upper redwood mansard. Dray Wagon #4 hauled four coin-operated cabinets prior to
blaze, viz.: (1) Laughing Sailor, (2) Electric Grip Tester, (3) Sultan's Band, and
(4) 'THE GOLDEN GATE ORACLE' — personally bolted & sealed at midnight by Drafter
{{throwbackProtagonist.fullName}}..."
[REMAINDER OF PAGE MANUALLY REDACTED BY CURATOR ACCOUNT: ARCHIVE_CURATOR_{{suspects.suspect_presidio.lastName}}]
\`\`\`

#### Handwritten Sticky Note Clipped to Printout
> *{{suspects.suspect_palace.firstName}} — Your neural ink pass actually pulled '{{throwbackProtagonist.fullName}}' and 'Golden Gate Oracle' straight off blackened carbon! That cabinet wasn't destroyed in the 1907 Cliff House fire—it's sitting right down at the Fisherman's Wharf Penny Arcade under that stubborn retired gripman {{suspects.suspect_cable.fullName}}'s nose. Keep your edge-vision module watching the booth until we crack {{throwbackProtagonist.firstName}}'s cam ratios.*`,
    spokenExcerpt: {
      lineId: "doc_1907_scorched_ocr_001",
      speakerId: "sleuth",
      text: "Hold everything—{{suspects.suspect_palace.companyName}}'s infrared scan recovered a burned 1907 Cliff House fire fragment proving {{throwbackProtagonist.fullName}} sealed something inside 'The Golden Gate Oracle' right before the fire, and someone suppressed the page from the catalog!",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Sudden sharp realization in a quiet archive hall, hushed intensity",
        speakingRate: 1.03,
        roomImpulseReverb: "presidio_archive_hall",
        sfxCueBefore: "sfx_telegraph_paper_rustle",
        sfxCueAfter: "sfx_notebook_pencil_jot",
        portraitEmotion: "suspicious",
      },
    },
  },
  {
    docId: "doc_1915_maybeck_scintillator_and_rotunda_notes",
    title: "1915 Panama-Pacific Exposition Scintillator Color-Beam Chart",
    category: "blueprint",
    era: "2026",
    zoneId: "zone_6a_lagoon_pavilion",
    // The chart only: the rotunda's acoustic memorandum is its own page
    // (doc_1915_rotunda_private_acoustic_memorandum), readable once the decrypted emails name the rotunda.
    associatedItemIds: ["item_1915_scintillator_color_gobos"],
    unlocksClueIds: ["clue_maybeck_1915_color_notes"],
    condition: {
      requiredFlags: ["met_mira_bellamy"],
    },
    authorLabel: "Bernard Maybeck & Consulting Engineer {{throwbackProtagonist.fullName}} (P.P.I.E. Illumination)",
    dateLabel: "February 20, 1915 — Palace of Fine Arts Lagoon",
    bodyMarkdown: `### 1915 PANAMA-PACIFIC INTERNATIONAL EXPOSITION — NOCTURNAL ILLUMINATION
**Architectural Concept:** *"Melancholy Grandeur Reflected in Still Lagoon Water"* — Bernard Maybeck  
**Electrical Execution:** {{throwbackProtagonist.fullName}}, Consulting Illuminating Engineer

---

#### Additive Carbon-Arc Dichroic Searchlight Formulas (Lagoon Columns I–VI)
Unlike pigment paint, overlapping carbon-arc beams through stained crown-glass gobos **add spectral wavelengths**. Each hue is thrown onto a matched pair of the six Corinthian colonnade columns:

| Target 1915 Exposition Hue | Assigned Columns | Additive Dichroic Gobo Combination | Visual Character on Travertine |
| :--- | :---: | :--- | :--- |
| **Terra Cotta Dawn** | Columns **I & VI** | **Red** + **Amber** Beams | Warm Roman Pompeii ochre glow |
| **Lagoon Violet** | Columns **III & V** | **Red** + **Cobalt** Beams | Twilight mist reflection across water |
| **Gilded Ivory** | Columns **II & IV** | **Amber** + **Emerald** + **Cobalt** (Balanced) | Soft sunlit classical travertine white-gold |`,
    spokenExcerpt: {
      lineId: "doc_1915_maybeck_notes_001",
      speakerId: "sleuth",
      text: "An older {{throwbackProtagonist.fullName}} wired the 1915 World's Fair lighting right here at the Palace of Fine Arts! Red plus Amber makes Terra Cotta Dawn, Red plus Cobalt makes Lagoon Violet, and the inward-facing weeping maidens mark the diagonal acoustic mirrors.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Delighted admiration beneath the open night dome, clear melodic cadence",
        speakingRate: 1.0,
        roomImpulseReverb: "rotunda_whispering_dome",
        sfxCueBefore: "sfx_exposition_chime_harmonic",
        portraitEmotion: "curious",
      },
    },
  },
  {
    docId: "doc_1915_rotunda_private_acoustic_memorandum",
    title: "1915 Private Acoustic Memorandum on the Whispering Rotunda Chimes",
    category: "blueprint",
    era: "2026",
    zoneId: "zone_6b_whispering_rotunda",
    associatedItemIds: ["item_1915_brass_exposition_chimes"],
    unlocksClueIds: ["clue_weeping_maiden_plinth_inscriptions"],
    // Only once the decrypted emails have named the rotunda (the same reveal as the plinth marks).
    condition: {
      requiredFlags: ["solved_puzzle_23_pythia_firewall", "snooped_mira_compute_terminal"],
      requiredClues: ["clue_pythia_tessa_conspiracy_emails"],
    },
    authorLabel: "Consulting Engineer {{throwbackProtagonist.fullName}} (P.P.I.E. Illumination)",
    dateLabel: "February 20, 1915 — The Whispering Rotunda",
    bodyMarkdown: `### PRIVATE ACOUSTIC MEMORANDUM — THE WHISPERING ROTUNDA
**For the guardians of the gate.** {{throwbackProtagonist.fullName}}, Consulting Illuminating Engineer

---

> *Beneath the octagonal Whispering Rotunda dome, eight elevated colonnade planters bear sculpted weeping maidens. Only the **four cardinal maidens face inward** toward the dome's centre; the four between them gaze outward toward the Marina and take no chime.*  
> *Because the coffered ceiling forms a true paraboloid, a tuned bronze chime set in an inward plinth's collar focuses cleanly across the dome. Mount my four 1915 exposition chimes in ascending harmonic order, clockwise from **true north**: **North I: C4, East II: E4, South III: G4, West IV: C5**. Strike once at the master socket on the north plinth, and the chord vibrates open the sub-plinth transformer chamber where I have entrusted Colonel {{hostClient.lastName}}'s **Sentinel Ring**.*`,
    spokenExcerpt: {
      lineId: "doc_1915_rotunda_memo_001",
      speakerId: "sleuth",
      text: "{{throwbackProtagonist.firstName}}'s private memo! Four chimes on the four inward cardinal plinths, clockwise from true north: C4, E4, G4, C5. Then one strike at the north socket opens the chamber under the dome.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Hushed, fast realization reading an engineer's private note beneath the dome",
        speakingRate: 1.02,
        roomImpulseReverb: "rotunda_whispering_dome",
        sfxCueBefore: "sfx_notebook_pencil_jot",
        portraitEmotion: "determined",
      },
    },
  },
];
