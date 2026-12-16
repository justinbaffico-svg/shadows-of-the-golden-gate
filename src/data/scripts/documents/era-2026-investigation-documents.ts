import type { InWorldDocument } from "./types.js";

/**
 * Era 3 (2026 San Francisco Investigation) Documents.
 *
 * Covers {{hostClient.fullName}}'s flight summons & appraisal notes, 1894 knob-and-tube
 * wiring tags, {{suspects.suspect_victorian.fullName}}'s North Beach salvage pawn receipts,
 * the Presidio-{{suspects.suspect_palace.companyName}} contract, Alamo Square robotaxi logs,
 * {{suspects.suspect_cable.fullName}}'s 600V substation journal, edge-AI board teardown,
 * {{seriesEasterEggs.autonomousTaxiBrand}} 905nm LiDAR subpoena report, Presidio IG audit &
 * private collector escrow draft, Pier 43 AIS spoofing & Clipper watch-bell logs, deepfake
 * spectrogram analysis, {{suspects.suspect_palace.companyName}} Series B panic emails, and
 * {{suspects.suspect_wharf.fullName}}'s midnight Alcatraz radar shoal chart.
 */
export const ERA_2026_INVESTIGATION_DOCUMENTS: readonly InWorldDocument[] = [
  {
    docId: "doc_2026_eleanor_flight_summons_letter",
    title: "{{hostClient.fullName}}'s Urgent Summons Letter & Columbiad Sight Appraisal",
    category: "letter",
    era: "2026",
    zoneId: "zone_1a_parlor",
    unlocksClueIds: ["clue_eleanor_flight_letter", "clue_smashed_case_plaque"],
    authorLabel: "{{hostClient.fullName}}, Bay Heritage Historian (#714 {{hostClient.lastName}} House)",
    dateLabel: "November 9, 2026 — Alamo Square, San Francisco",
    bodyMarkdown: `### PERSONAL & CONFIDENTIAL — DELIVERED BY COURIER TO {{protagonist.hometown}}

Dear {{protagonist.firstName}},

If you're reading this on the flight west, thank goodness you came. Give your father {{phoneFriends.dad.firstName}} my warmest regards—he was right when he told me you have a sharper eye for cold trails than anyone in California.

For forty years I thought my great-grandfather **Colonel Silas {{hostClient.lastName}}'s "Triad of the Gate"** was nothing more than parlor folklore, Civil War family legend at best—until my live-in restoration contractor, **{{suspects.suspect_victorian.fullName}}**, opened the Eastlake parlor wall, our old chimney wall, during seismic retrofitting last Tuesday. Wedged behind the 1886 redwood lath was a sealed oilskin pouch linking my parlor centerpiece—Silas's **1864 Brass Columbiad Sight**—to a vanished wartime reserve beneath San Francisco Bay.

I foolishly mentioned the find to two people this week: **{{suspects.suspect_presidio.fullName}}** over at The Presidio Military Archive (who partnered with **{{suspects.suspect_palace.fullName}}**'s startup, **{{suspects.suspect_palace.companyName}}**, to scan our scorched 1907 papers), and **{{suspects.suspect_wharf.fullName}}** from Fisherman's Wharf, who came knocking on my porch asking for 19th-century coastal tunnel charts.

#### Attached Curatorial Appraisal Card — Item #1864-CS-G
* **Artifact:** U.S. Corps of Engineers 10-Inch Columbiad Brass Quadrant & Spirit Level (1864).
* **Mounting Plaque Inscription:** *"FORTRESS POINT — TRIANGLE OF FIRE — SIGNAL CORPS CIPHER INDEX KEY: **'G'**."*
* **Guest Room Note:** Make yourself at home in the upstairs **Guest Bedroom**; wind the antique brass alarm clock on the nightstand whenever you need to pace your schedule between daytime archive hours and foggy evening errands.

Someone else already knows what Silas sealed beneath the bay in 1864. Keep your wits about you at #714 {{hostClient.lastName}} House, {{protagonist.firstName}}. San Francisco's fog hides a great deal more than the Golden Gate.

Warmly,  
**{{hostClient.fullName}}**`,
    spokenExcerpt: {
      lineId: "doc_2026_eleanor_letter_001",
      speakerId: "client",
      text: "Dear {{protagonist.firstName}}, if you're reading this on the flight west, thank goodness you came. Keep your wits about you at {{hostClient.lastName}} House—San Francisco's fog hides a lot more than the Golden Gate.",
      voiceMeta: {
        googleVoicePreset: "eleanor_client_patrician_alto",
        stylePrompt: "Cultured warm San Francisco historian V.O., urgent concern beneath patrician poise",
        speakingRate: 0.96,
        roomImpulseReverb: "victorian_wood_parlor",
        sfxCueBefore: "sfx_telegraph_paper_rustle",
        portraitEmotion: "urgent",
      },
    },
  },
  {
    docId: "doc_2026_victorian_knob_and_tube_wiring_card",
    title: "1894 Knob-and-Tube 110V Circuit Directory & Dumbwaiter Sash-Weight Card",
    category: "blueprint",
    era: "2026",
    zoneId: "zone_1d_cellar_workshop",
    associatedItemIds: ["item_glass_fuses_set", "item_iron_sash_weights"],
    unlocksClueIds: ["clue_knob_and_tube_wattage_tags"],
    condition: {
      requiredFlags: ["cellar_access_granted_by_julian"],
    },
    authorLabel: "California Electric Light Co. (Annotated by {{suspects.suspect_victorian.fullName}})",
    dateLabel: "Original Panel: 1894 / Contractor Notes: Nov 2026",
    bodyMarkdown: `### #714 {{hostClient.lastName}} HOUSE — CELLAR PORCELAIN KNIFE-SWITCH & FUSE SCHEDULE
**Line Supply Voltage:** Historic Step-Down **\`110 Volts AC/DC\`** (*Compute Branch Current via Ohm's Law: \`I = P / V\`*)  
**Fuse Rule:** Seat an Edison brass-threaded glass plug fuse rated **strictly above steady branch amps** without starving adjacent heavy motors!

---

| Porcelain Switch Branch | Connected Victorian Load | Cloth Tag Wattage | Current @ 110V (\`I = P/V\`) | Required Edison Fuse |
| :--- | :--- | :---: | :---: | :---: |
| **Branch A — Turret & Hall** | Octagonal Observatory Lamp & Bell Transformer | \`550 W\` | \`5.0 Amps\` | **\`10A\`** Glass Plug |
| **Branch B — Butler Pantry** | Warming Plate & Cellar Work Sconces | \`1,210 W\` | \`11.0 Amps\` | **\`15A\`** Glass Plug |
| **Branch C — Eastlake Parlor** | Converted Brass Gasoliers & Picture Lamps | \`1,760 W\` | \`16.0 Amps\` | **\`20A\`** Glass Plug |
| **Branch D — Servant Hoist** | **1886 Dumbwaiter Induction Hoist Motor** (+Inrush) | **\`1,650 W\`** (+Surge) | **\`15.0 A\`** (24A Peak) | **\`30A\`** Dedicated Branch! |

#### Contractor Margin Note ({{suspects.suspect_victorian.firstName}}'s Pencil)
* **NEVER** gang the \`1,650W\` Dumbwaiter Motor onto the \`20A\` Parlor Chandelier branch (\`15A + 16A = 31A -> instant blown glass fuse!\`). Isolate the Dumbwaiter on the heavy **\`30A\`** copper knife switch!
* **Dumbwaiter Counterweight Balance:** Loading the **three stamped cast-iron sash weights (\`20 lb\`, \`15 lb\`, and \`7 lb\` — \`42 lbs total\`)** onto the lower shelf halts the car precisely mid-shaft between Cellar and Parlor—aligning its pass-through hatch with the hidden 1886 wainscoting pocket latch once the three parlor gasolier cocks match the upstairs ancestor portraits (\`45°\`, \`135°\`, \`270°\`).`,
    spokenExcerpt: {
      lineId: "doc_2026_wiring_tags_001",
      speakerId: "sleuth",
      text: "At 110 volts, the 1,650-watt dumbwaiter motor pulls fifteen amps before startup surge—so combining it with the sixteen-amp parlor sconces pops a twenty-amp glass fuse instantly. It needs the dedicated thirty-amp branch.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Practical electrical deduction in a brick cellar, crisp emphasis on wattage and amps",
        speakingRate: 1.01,
        roomImpulseReverb: "victorian_brick_cellar",
        sfxCueBefore: "sfx_knife_switch_clunk",
        sfxCueAfter: "sfx_notebook_pencil_jot",
        portraitEmotion: "determined",
      },
    },
  },
  {
    docId: "doc_2026_julian_north_beach_pawn_and_arrears",
    title: "{{suspects.suspect_victorian.fullName}}'s Salvage Pawn Tickets & Napa Seismic Arrears",
    category: "ledger_receipt",
    era: "2026",
    zoneId: "zone_1e_hidden_staircase",
    unlocksClueIds: ["clue_julian_salvage_pawn_receipt"],
    condition: {
      requiredFlags: ["snooped_julian_blueprint_closet"],
    },
    authorLabel: "Columbus Ave Architectural Salvage & Napa Valley Surety Corp.",
    dateLabel: "October 28 – November 10, 2026",
    bodyMarkdown: `### FINAL NOTICE OF CONTRACTOR BOND DEFAULT & SALVAGE CONSIGNMENT RECEIPTS
*(Hidden Inside {{suspects.suspect_victorian.fullName}}'s Locked Blueprint Tube in Zone 1E)*

---

#### 1. Napa Valley Heritage Surety — Past-Due Judgment
* **Debtor:** {{suspects.suspect_victorian.fullName}} Historic Millwork LLC
* **Default Balance Due Nov. 15, 2026:** **\`$84,500.00\`** (*Uninsured foundation underpinning overrun, St. Helena Villa*)
* **Warning:** Failure to wire \`$12,000\` installment by Friday triggers immediate suspension of California Contractor License #774109.

#### 2. Columbus Ave Architectural Exchange (North Beach) — Cash Tickets
| Ticket # | Timestamp | Consigned Item Description | Cash Paid | Seller Signature |
| :--- | :--- | :--- | :---: | :--- |
| **NB-4412** | Nov 03, 22:40 | 14 lin. ft. 1886 virgin heart-redwood egg-and-dart crown molding | \`$2,400\` | *{{suspects.suspect_victorian.fullName}}* |
| **NB-4489** | Nov 07, 23:15 | Pair of Eastlake cast-brass pocket-door escutcheons & etched globes | \`$3,150\` | *{{suspects.suspect_victorian.fullName}}* |
| **NB-4510** | **Nov 10, 21:45** | Unmounted Victorian rosewood newel cap *(Delivered ~2 hrs before Alamo Sq. blackout)* | \`$1,850\` | *{{suspects.suspect_victorian.fullName}}* |

> **Handwritten Sticky Note on Back of Ticket NB-4510:**  
> *Remember to unclip the cellar tradesman-door magnetic alarm reed before hauling the molding bundle out at 9:30 PM—and snap it back before putting headphones on at 10:00 PM so {{hostClient.firstName}} never notices the swap for reproduction trim!*`,
    spokenExcerpt: {
      lineId: "doc_2026_julian_pawn_001",
      speakerId: "sleuth",
      text: "Aha—{{suspects.suspect_victorian.fullName}} owes eighty-four thousand dollars on a botched Napa bid, and he unclipped {{hostClient.firstName}}'s cellar alarm sensor at nine-thirty PM to sneak antique redwood moldings to a North Beach salvage shop!",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Low 'aha, gotcha' whisper inside a tight hidden passage, wry detective satisfaction",
        speakingRate: 1.02,
        roomImpulseReverb: "narrow_wainscot_passage",
        sfxCueBefore: "sfx_telegraph_paper_rustle",
        sfxCueAfter: "sfx_notebook_pencil_jot",
        portraitEmotion: "suspicious",
      },
    },
  },
  {
    docId: "doc_2026_pythia_presidio_archive_contract",
    title: "Machine-Vision & Oral-History Scanning MOU: Presidio Archive & {{suspects.suspect_palace.companyName}}",
    category: "email_memo",
    era: "2026",
    zoneId: "zone_1e_hidden_staircase",
    unlocksClueIds: ["clue_pythia_ai_archive_contract"],
    condition: {
      requiredFlags: ["snooped_julian_blueprint_closet"],
    },
    authorLabel:
      "{{suspects.suspect_presidio.fullName}} (Presidio Archive) & {{suspects.suspect_palace.fullName}} ({{suspects.suspect_palace.companyName}})",
    dateLabel: "September 18, 2026",
    bodyMarkdown: `### MEMORANDUM OF UNDERSTANDING — HERITAGE AI PILOT ("PROJECT LIVING GATE")
**Parties:** Golden Gate Military Antiquities Archive (rep. by **{{suspects.suspect_presidio.fullName}}**), **{{suspects.suspect_palace.companyName}}** Inc. (rep. by CEO **{{suspects.suspect_palace.fullName}}**), and Advisory Donor **{{hostClient.fullName}}**.

---

#### Scope of Technical Access Granted to {{suspects.suspect_palace.companyName}}
1. **Multispectral Charred-Manuscript Recovery:** {{suspects.suspect_palace.companyName}} receives off-site Marina Pavilion lab custody of **Presidio Box 1906-EQ** and **Box 1907-C** (unindexed carbonized fragments salvaged from the 1906 Earthquake and September 7, 1907 Cliff House Fire) for proprietary neural ink reconstruction ahead of {{suspects.suspect_palace.firstName}}'s November keynote beneath the Palace of Fine Arts.
2. **48 kHz Acoustic Docent Corpus (Clause 4B — Fine Print):** Advisory Historian **{{hostClient.fullName}}** agrees to record **three hours of uncompressed 48 kHz studio narration** reading 19th-century San Francisco letters *"strictly for museum kiosk accessibility."* All neural prosody embeddings remain stored on {{suspects.suspect_palace.companyName}}'s Marina compute cluster.
3. **Embargo Provision:** Curatorial Liaison **{{suspects.suspect_presidio.fullName}}** retains sole authority to embargo any reconstructed geographic bearing pertaining to Fort Point, Point Lobos, or Alcatraz Island prior to public disclosure.

*(Margin annotation in {{hostClient.firstName}}'s fountain pen: "Why did {{suspects.suspect_presidio.firstName}} tell me Box 1907-C was illegible ash last week when {{suspects.suspect_palace.firstName}}'s engineers logged 94% OCR confidence?!")*`,
    spokenExcerpt: {
      lineId: "doc_2026_archive_contract_001",
      speakerId: "sleuth",
      text: "Look at Clause 4B in this {{suspects.suspect_palace.companyName}} contract—not only did {{suspects.suspect_palace.fullName}} and {{suspects.suspect_presidio.fullName}} scan the burned 1907 Cliff House files, they recorded three hours of {{hostClient.fullName}}'s voice at forty-eight kilohertz!",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Sharp connecting-the-dots realization, hushed suspense",
        speakingRate: 1.01,
        roomImpulseReverb: "narrow_wainscot_passage",
        sfxCueBefore: "sfx_telegraph_paper_rustle",
        sfxCueAfter: "sfx_notebook_pencil_jot",
        portraitEmotion: "suspicious",
      },
    },
  },
  {
    docId: "doc_2026_alamo_square_wayfarer_neighborhood_log",
    title: "Alamo Square Neighborhood Watch — Midnight Blackout & {{seriesEasterEggs.autonomousTaxiBrand}} Log",
    category: "email_memo",
    era: "2026",
    zoneId: "zone_1b_turret_library",
    associatedItemIds: ["item_rolltop_desk_key"],
    unlocksClueIds: ["clue_wayfarer_steiner_sighting"],
    authorLabel: "Alamo Square Historic Preservation Watch (Printed by {{hostClient.fullName}})",
    dateLabel: "November 11, 2026 — 01:12 AM",
    bodyMarkdown: `### AUTOMATED CURBSIDE INCIDENT DIGEST — 700 BLOCK OF STEINER STREET
**Weather Condition:** Dense Pacific Advection Fog ("Karl") — Optical Visibility \`< 18 ft\`  
** Substation Status:** Local Residential Knob-and-Tube Drop at #714 {{hostClient.lastName}} House Severed \`00:01:44 PST\`

---

| Timestamp (PST) | Sensor / Witness Source | Logged Event Summary |
| :---: | :--- | :--- |
| \`00:01:44\` | Smart-Meter #714-HAW | Main 110V service interrupted; porch & parlor security cameras offline |
| \`00:03:51\` | Neighbor Doorbell Cam #718 | Optical feed 100% white-out fog glare; audio catches hurried footsteps in tradesman alley |
| **\`00:04:18\`** | **Municipal Curbside UWB Beacon** | **{{seriesEasterEggs.autonomousTaxiBrand}} Fleet Cruiser \`#WF-905-SF\`** executes 3-point turn at Steiner & Hayes (\`14 mph -> 0 mph -> 9 mph\`), active **360° 905nm roof LiDAR** sweeping #714 tradesman gate & curb |
| \`00:05:02\` | Neighbor Doorbell Cam #718 | Unidentified heavy SUV departs north toward Divisadero & The Presidio |

> **Note Jotted Before Ambulance Arrival ({{hostClient.firstName}}'s shaky left hand, sprained right wrist):**  
> *Whoever knocked over the parlor case counted on the midnight fog blinding every camera on Alamo Square—they never noticed that silent white {{seriesEasterEggs.autonomousTaxiBrand}} cruiser turning around right behind them! Ask {{phoneFriends.dad.firstName}} if fleet telemetry preserves 3D laser scans!*`,
    spokenExcerpt: {
      lineId: "doc_2026_steiner_sighting_001",
      speakerId: "sleuth",
      text: "Normal doorbell cameras only caught white fog during the blackout, but a {{seriesEasterEggs.autonomousTaxiBrand}} cruiser with a 360-degree 905-nanometer LiDAR dome made a three-point turn outside #714 Steiner at 12:04 AM!",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Excited investigative breakthrough by the bay window, crisp energetic delivery",
        speakingRate: 1.03,
        roomImpulseReverb: "victorian_turret_glass",
        sfxCueBefore: "sfx_notebook_pencil_jot",
        portraitEmotion: "determined",
      },
    },
  },
  {
    docId: "doc_2026_otis_substation_and_arcade_journal",
    title: "{{suspects.suspect_cable.fullName}}'s 600V Substation & Penny-Arcade Maintenance Log",
    category: "diary",
    era: "2026",
    zoneId: "zone_3a_cable_turnaround",
    associatedItemIds: ["item_otis_substation_wrench", "item_rogue_lora_transceiver"],
    unlocksClueIds: ["clue_substation_lora_wiretap"],
    condition: {
      requiredFlags: ["met_otis_kowalski"],
    },
    authorLabel: "{{suspects.suspect_cable.fullName}}, Retired Master Grip-Mechanic",
    dateLabel: "October 19 – November 11, 2026",
    bodyMarkdown: `### POWELL-HYDE TURNAROUND VAULT & WHARF ARCADE — MECHANIC'S POCKET LOG
*(Oil-stained canvas notebook smelling of steel-rope pine tar and dark-chocolate sea-salt {{seriesEasterEggs.collectibleSnack}} wrappers)*

---

**Oct. 24:** Another driverless **{{seriesEasterEggs.autonomousTaxiBrand}}** pod froze dead across my Hyde Street slot rail because a seagull looked at its bumper funny. Give me 1873 cast iron and an honest pine-tarred steel cable over Silicon Valley code any day of the week!

**Nov. 05 — Underground Sheave Vault (#3E) Safety Reminder for Rookies:**  
If traction surge ever trips the Aquatic Park vault, **DO NOT YANK MAIN KNIFE DISCONNECT \`#402-DC\` UNDER LIVE 600-VOLT LOAD** unless you enjoy wearing your eyebrows on the ceiling!
1. Open **Auxiliary Feeder Relays 1, 2, and 3** in sequence until busbar ammeter drops to \`0 Amps\`, verifying return ground strap \`#118-GND\`.
2. Throw Main Disconnect \`#402-DC\` once de-energized.
3. Route the \`1.25-inch\` 6x19 steel haulage rope across grooved idler pulleys **A -> C -> E** and trim hydraulic counterweight until tension gauge locks dead on **\`14,500 lbs\`**.

**Nov. 10 — Something Rotten in the Penny Arcade:**  
Checked on Grandma Magda's favorite 1907 Cliff House machine, *The Golden Gate Oracle*, over at Pier 45. Ammeter on the subterranean traction conduit shows a sneaky **18-watt parasitic tap** running out of the cable vault straight into the arcade rafters on \`915 MHz\`! Worse, somebody pried open the Oracle's upper bezel and glued a tiny camera lens behind her left glass eye. Nobody messes with Miss {{throwbackProtagonist.lastName}}'s clockwork on my watch.`,
    spokenExcerpt: {
      lineId: "doc_2026_otis_journal_001",
      speakerId: "sleuth",
      text: "{{suspects.suspect_cable.fullName}}'s log spells out the exact 600-volt safety order—trip Feeder Relays 1, 2, and 3 before pulling Main Disconnect 402-DC, tension pulleys A, C, and E to 14,500 pounds, and trace that parasitic 915-megahertz tap.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Focused outdoor reading over cable-car rope hum, clear technical cadence",
        speakingRate: 1.01,
        roomImpulseReverb: "wharf_pier_boardwalk",
        sfxCueBefore: "sfx_telegraph_paper_rustle",
        portraitEmotion: "curious",
      },
    },
  },
  {
    docId: "doc_2026_oracle_edge_ai_board_teardown_memo",
    title: "Hardware Asset Tag & Firmware Dump — Retrofitted Edge-AI Module (#PY-EDGE-09)",
    category: "ledger_receipt",
    era: "2026",
    zoneId: "zone_3c_penny_arcade",
    associatedItemIds: ["item_otis_cabinet_hex_key", "item_infrared_prism_mirror"],
    unlocksClueIds: ["clue_oracle_edge_ai_board_serial"],
    condition: {
      requiredFlags: ["solved_puzzle_18_hacked_oracle"],
    },
    authorLabel: "{{suspects.suspect_palace.companyName}} Hardware Prototyping Lab (Recovered from Automaton)",
    dateLabel: "Firmware Build: November 2, 2026",
    bodyMarkdown: `### EDGE-INFERENCE & SOLENOID GATEKEEPER MODULE — HARDWARE INSPECTION CARD
**PCB Silkscreen Serial:** \`PY-EDGE-09-MARINA-LAB\` (*Property of {{suspects.suspect_palace.companyName}} Inc., Palace Lagoon Pavilion*)  
**Uplink Transport:** \`915 MHz\` LoRa Mesh <- Spliced to Powell-Hyde 600V Substation Conduit

---

#### Component & Firmware Manifest Extracted in \`MAINTENANCE BYPASS\`
* **Optical Trigger:** Miniature \`850nm\` IR pinhole time-of-flight camera mounted behind porcelain left iris *(blinded via 90° crown-glass optical prism reflection)*.
* **Voice Synthesis Weights:** \`client_docent_48k_zero_shot_v3.bin\` — fine-tuned directly from Presidio Oral-History Corpus Clause 4B!
* **Solenoid Guardrail Logic:** Blocks access to lower 1907 brass cam apron unless operator supplies Marina Lab cryptographic token—**OR** local historical-grounding LLM hits an unresolvable temporal contradiction (*Sept 6, 1907 Cliff House renovation vs. April 18, 1906 earthquake survival state*), forcing failsafe \`SOLENOID_OPEN\`.

\`\`\`text
[LAST LOGGED PACKET FROM MARINA MASTER NODE — 22:14 PST]
TARGET_WATCH: "{{protagonist.fullName}}" | ACTION: PLAY_DETERRENT_CLONE_04
NOTE: "Keep amateur sleuth away from 5-cam spindle until Ferryman clears Fort Point."
\`\`\``,
    spokenExcerpt: {
      lineId: "doc_2026_oracle_pcb_001",
      speakerId: "sleuth",
      text: "Gotcha—this neural circuit board pulled from the 1907 automaton is stamped right out of {{suspects.suspect_palace.companyName}}'s Marina lab, loaded with {{hostClient.fullName}}'s cloned voice model and orders from 'Ferryman'!",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Triumphant investigative snap over penny-arcade calliope murmur",
        speakingRate: 1.03,
        roomImpulseReverb: "penny_arcade_wooden_hall",
        sfxCueBefore: "sfx_oracle_servo_whir",
        sfxCueAfter: "sfx_notebook_pencil_jot",
        portraitEmotion: "determined",
      },
    },
  },
  {
    docId: "doc_2026_wayfarer_lidar_subpoena_report",
    title: "Subpoenaed {{seriesEasterEggs.autonomousTaxiBrand}} 905nm 3D LiDAR Forensic Packet",
    category: "email_memo",
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    associatedItemIds: ["item_wayfarer_lidar_capture_drive"],
    unlocksClueIds: ["clue_lidar_planted_cufflink_proof"],
    condition: {
      requiredFlags: ["subpoena_wayfarer_received"],
    },
    authorLabel:
      "{{seriesEasterEggs.autonomousTaxiBrand}} Legal Telemetry Response (Served by {{phoneFriends.dad.fullName}}, Esq.)",
    dateLabel: "November 12, 2026",
    bodyMarkdown: `### CIVIL PRESERVATION SUBPOENA PRODUCTION — 3D POINT-CLOUD TELEMETRY (#WF-905-SF)
**Producing Party:** {{seriesEasterEggs.autonomousTaxiBrand}} Inc., San Francisco Autonomous Operations  
**Subpoena Counsel:** {{phoneFriends.dad.fullName}}, Esq., Maritime & Civil Litigation  
**Capture Window:** Nov. 11, 2026, \`00:04:10.00\` – \`00:04:28.00 PST\` (700 Block Steiner St., Alamo Square)

---

#### I. Sensor Physics Note (Why 905nm LiDAR Pierced the Blackout Fog)
While passive RGB dashcams suffered complete contrast collapse in \`15 ft\` advection fog, Unit \`#WF-905-SF\`'s spinning roof turret emits **\`905nm\` near-infrared laser pulses** (\`1.28M points/sec\`, dual-return time-of-flight). Filtering low-intensity Mie water-droplet scatter (\`Intensity Threshold >= 0.62\`) isolates solid second-return geometry up to \`65 meters\` with \`±1.5 cm\` precision.

#### II. Verified 3D Point-Cloud Reconstruction (\`00:04:18.42 PST\`)
1. **Target Alpha (Alley Egress):** Single figure (\`173 cm\` height, tailored rain trench) exits #714 {{hostClient.lastName}} House tradesman gate clutching an **octagonal brass Columbiad case (\`28 x 28 x 14 cm\`)**.
2. **Target Beta (Deliberate Evidence Plant):** At \`00:04:18.42\`, Target Alpha pauses beside the Steiner St. curb, pulls a **small metallic cufflink** from a gloved coat pocket, and **deliberately drops it beside the storm grate** to stage a Wharf trail.
3. **Target Gamma (Getaway Vehicle ID):** Target Alpha boards a parked SUV bearing a **distinctive roof-mounted Federal Presidio Antiquities & Coastal Parks transponder bar**—**NOT** a {{suspects.suspect_wharf.lastName}} Bay Shipping harbor van!`,
    spokenExcerpt: {
      lineId: "doc_2026_lidar_subpoena_001",
      speakerId: "sleuth",
      text: "The 905-nanometer LiDAR cuts straight through the Alamo Square fog! At 12:04 and eighteen seconds, the thief deliberately drops the {{suspects.suspect_wharf.lastName}} cufflink by the curb and climbs into a federal Presidio SUV!",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Electrified alibi-breaking revelation in the quiet guest room, sharp clarity",
        speakingRate: 1.04,
        roomImpulseReverb: "victorian_wood_parlor",
        sfxCueBefore: "sfx_notebook_pencil_jot",
        portraitEmotion: "determined",
      },
    },
  },
  {
    docId: "doc_2026_presidio_ig_embezzlement_audit",
    title: "CONFIDENTIAL: Inspector General Endowment Audit & Fort Point Gate Overrides",
    category: "email_memo",
    era: "2026",
    zoneId: "zone_2c_plotting_bunker",
    associatedItemIds: ["item_crissy_field_ordnance_ledger_key"],
    unlocksClueIds: ["clue_presidio_bunker_embezzlement_audit"],
    condition: {
      requiredFlags: ["snooped_tessa_desk_and_bunker"],
    },
    authorLabel: "Office of the Inspector General, Western National Historic Trust",
    dateLabel: "November 4, 2026",
    bodyMarkdown: `### NOTICE OF FORENSIC AUDIT & ADMINISTRATIVE REFERRAL (CASE #IG-SF-2026-88)
**Subject Official:** {{suspects.suspect_presidio.fullName}}, Chief Curator of Golden Gate Military Antiquities  
**Audit Deadline:** Monday, November 16, 2026 — 09:00 AM PST

---

#### 1. Unreconciled Endowment Disbursements (\`$412,800.00\` Deficit)
Cross-examination of the **Fort Point Casemate Preservation Endowment** reveals nine wire transfers totaling **\`$412,800.00\`** authorized solely by **{{suspects.suspect_presidio.fullName}}** to *"Pacific Rim Brass Conservation Ltd."*—a Delaware shell entity with zero physical foundry address and corporate filings linked to offshore brokerage accounts. Unless full physical restitution or verified artifact collateral is produced by Nov. 16, criminal referral to the U.S. Attorney will proceed.

#### 2. Appended Security Anomaly — Fort Point Electronic Sally Port Log
| Badge Holder ID | Access Point | Timestamp | Clearance Mode |
| :--- | :--- | :---: | :--- |
| \`CURATOR_BADGE_01\` *(Issued to {{suspects.suspect_presidio.fullName}})* | Presidio Motor Pool SUV **#PRES-04** | Nov 10, \`23:42\` | After-Hours Override |
| \`CURATOR_BADGE_01\` *(Issued to {{suspects.suspect_presidio.fullName}})* | Fort Point Sally Port & Casemate Tier II | Nov 11, \`16:18\` | **Silent Maintenance Latch** *(8 min prior to Powder Magazine Grate Lock-In)* |`,
    spokenExcerpt: {
      lineId: "doc_2026_tessa_audit_001",
      speakerId: "sleuth",
      text: "A four-hundred-twelve-thousand-eight-hundred-dollar federal endowment deficit against {{suspects.suspect_presidio.fullName}}—and her own curatorial keycard overrode Fort Point's gate eight minutes before someone locked me inside the powder magazine!",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Hushed stunned realization inside an echoing concrete bunker, urgent edge",
        speakingRate: 1.03,
        roomImpulseReverb: "concrete_bunker_echo",
        sfxCueBefore: "sfx_telegraph_paper_rustle",
        sfxCueAfter: "sfx_notebook_pencil_jot",
        portraitEmotion: "suspicious",
      },
    },
  },
  {
    docId: "doc_2026_tessa_antiquities_collector_correspondence",
    title: "Private Collector Escrow Draft — Uncirculated 1854 San Francisco Assay Ingots",
    category: "letter",
    era: "2026",
    zoneId: "zone_2c_plotting_bunker",
    condition: {
      requiredFlags: ["snooped_tessa_desk_and_bunker"],
    },
    authorLabel: "Zurich-Geneva Maritime Numismatics & 'Ferryman' ({{suspects.suspect_presidio.fullName}})",
    dateLabel: "November 8, 2026 — Stashed in Plotting Bunker Crate",
    bodyMarkdown: `### ENCRYPTED ESCROW MEMORANDUM — PRIVATE TREATY SALE OF UNCATALOGED 1854 BULLION
**Seller Code:** \`FERRYMAN-SF\`  
**Buyer Syndicate:** Private Free-Port Vault #19, Geneva  
**Escrow Deposit Ready Upon Assay:** **\`$3,400,000 USD\`** (Wire Split: \`$450k\` Immediate Endowment Cure + Offshore Remainder)

---

Madam Curator,

Our principals confirm that uncirculated **1854 San Francisco Assay Office octagonal $50 gold slugs** bearing provenance from the unrecorded Fort Alcatraz Civil War reserve command upwards of \`$425,000\` apiece among private sovereign collectors—**provided zero publicity attaches to their recovery**.

> **{{suspects.suspect_presidio.fullName}}'s Handwritten Margin Plan:**  
> *{{suspects.suspect_palace.fullName}} is delusional if she thinks I'm letting her wave Colonel {{hostClient.lastName}}'s ingots under fifty tech-press cameras at her Palace of Fine Arts keynote! Let {{suspects.suspect_palace.firstName}}'s {{suspects.suspect_palace.companyName}} servers finish reconstructing the Whispering Rotunda cues—and once the third ring surfaces, I'll leave her locked in Cell 14-D on Cellhouse Broadway while I descend into the 1859 Citadel and our Geneva courier clears the Golden Gate.*  
> *Note: Keep one lead-antimony replica slug in my coat pocket in case the vault scale requires deadweight swap.*`,
    spokenExcerpt: {
      lineId: "doc_2026_tessa_collector_001",
      speakerId: "sleuth",
      text: "{{suspects.suspect_presidio.fullName}} is 'Ferryman'—and she's already planning to double-cross {{suspects.suspect_palace.fullName}} on Alcatraz so she can quietly sell the 1854 gold slugs to a private Geneva syndicate!",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Low urgent intensity inside the Signal Corps bunker, exposing the double-cross",
        speakingRate: 1.02,
        roomImpulseReverb: "concrete_bunker_echo",
        sfxCueBefore: "sfx_telegraph_paper_rustle",
        portraitEmotion: "urgent",
      },
    },
  },
  {
    docId: "doc_2026_dante_pier43_ais_and_charter_log",
    title: "Pier 43 Harbor Charter Log vs. Spoofed AIS VHF Track Comparison",
    category: "ledger_receipt",
    era: "2026",
    zoneId: "zone_3d_chandlery_office",
    associatedItemIds: ["item_rogue_lora_transceiver"],
    unlocksClueIds: ["clue_ais_marina_sdr_spoofer_log"],
    condition: {
      requiredFlags: ["snoop_dante_fog_bell_active"],
    },
    authorLabel: "{{suspects.suspect_wharf.fullName}}, {{suspects.suspect_wharf.lastName}} Bay Shipping",
    dateLabel: "November 7–11, 2026 — Pier 43 Chandlery Chart Table",
    bodyMarkdown: `### HARBOR ANOMALY BINDER — "WHO IS FRAMING {{suspects.suspect_wharf.lastName}} BAY SHIPPING?"
**Vessel MMSI Spoofed:** \`367994210\` — *M/V Rosa del Mar* (32-ft Diesel Harbor Launch, Max Hull Speed **\`14.5 Knots\`**)  
**VHF AIS Channel:** \`161.975 MHz\` (Unauthenticated Class-B Position Broadcasts)

---

#### I. Physical Coast Guard Buoy Wakes vs. Ghost AIS Satellite Tracks (Nov. 11, 02:00 AM)
| Time (PST) | Broadcast AIS Position | Implied Speed (\`d / Δt\`) | Coast Guard Physical Bell-Buoy Wake Sensor | Verdict |
| :---: | :--- | :---: | :--- | :--- |
| \`02:02:00\` | Pier 43 Outer Slip | \`11.2 kts\` *(Real Boat)* | Buoy #2 Wake: \`1.4 ft\` *(Lured out by 01:30 AM call)* | Authentic |
| \`02:06:00\` | Blossom Rock -> Alcatraz West | **\`42.0 Knots!\`** (\`2.8 NM / 4 min\`) | Buoy #7 Wake: **\`0.0 ft\` (Dead Flat)** | **SDR SPOOF!** |
| \`02:09:30\` | Fort Point Counterscarp Eddy | **\`42.0 Knots!\`** (\`2.45 NM / 3.5 min\`) | Lime Point Tide Gauge: **\`0.0 ft\`** | **SDR SPOOF!** |

#### II. Triangulation of Rogue Software-Defined Radio (SDR) Transmitter
Cross-referencing RSSI signal-strength circles logged by the **915 MHz Substation LoRa Relay**, Pier 43 Masthead, and Fort Mason Receiver:
* **Circle 1 (Turnaround Vault Relay):** \`1.85 miles W\`
* **Circle 2 (Pier 43 Masthead):** \`2.10 miles WSW\`
* **Circle 3 (Fort Mason Receiver):** \`0.95 miles W\`
* **Exact Intersection Point:** **Palace of Fine Arts Lagoon Pavilion** (*{{suspects.suspect_palace.companyName}} Keynote Rig!*)`,
    spokenExcerpt: {
      lineId: "doc_2026_dante_ais_log_001",
      speakerId: "sleuth",
      text: "{{suspects.suspect_wharf.fullName}} wasn't lying—no diesel harbor launch can jump across the bay in four minutes at forty-two knots! Those fake AIS tracks triangulate straight to the Palace of Fine Arts lagoon.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Hushed night-snooping discovery in a wood-paneled maritime office, brisk clarity",
        speakingRate: 1.02,
        roomImpulseReverb: "victorian_wood_parlor",
        sfxCueBefore: "sfx_notebook_pencil_jot",
        portraitEmotion: "curious",
      },
    },
  },
  {
    docId: "doc_1851_flying_cloud_watch_bell_chart",
    title: "1851 Clipper Ship Flying Cloud Watch-Bell Log & Safe Cipher",
    category: "ledger_receipt",
    era: "2026",
    zoneId: "zone_3d_chandlery_office",
    associatedItemIds: ["item_brass_bell_charm"],
    unlocksClueIds: ["clue_ship_watch_bells_cipher"],
    condition: {
      requiredFlags: ["snoop_dante_fog_bell_active"],
    },
    authorLabel: "Capt. Josiah Perkins Creesy (1851 Extract Framed by {{suspects.suspect_wharf.lastName}} Chandlery)",
    dateLabel: "August 31, 1851 — 89 Days, 8 Hours New York to San Francisco",
    bodyMarkdown: `### EXTRACT LOG OF EXTREME CLIPPER *FLYING CLOUD* — GOLDEN GATE ANCHORAGE
*(Framed Behind the Oil Painting Concealing the Brass Chandlery Wall Safe)*

---

> *"Aug. 31, 1851. Made the pilot boat off the Farallones at **Six Bells of the Middle Watch**. Crossed the Golden Gate bar in thick mist at **Four Bells of the Forenoon Watch**. Let go the larboard anchor off Clark's Point at **Four Bells of the First Watch**."*

#### Chandlery Note (Compare the Rim of the {{seriesEasterEggs.collectibleToken}})
*"By the ship's reckoning a bell is struck for every half-hour since the watch began. Take the hour by the ship's 24-hour clock, marked 0 through 23 on the brass. Read the entries in the order they were written. Put the dial to port, then starboard, then port again, and seat the tumbler at each hour."*

| Watch | Begins at |
| :--- | :---: |
| Middle | Midnight (\`00:00\`) |
| Forenoon | \`08:00\` |
| First | \`20:00\` |`,
    spokenExcerpt: {
      lineId: "doc_1851_watch_bells_001",
      speakerId: "sleuth",
      text: "My {{seriesEasterEggs.collectibleToken}} has the watches around the rim. If I count half an hour per bell from the start of each watch, I'll have the three hours for the safe. Port, starboard, port.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Quiet covert excitement while snooping behind an oil painting at night",
        speakingRate: 1.01,
        roomImpulseReverb: "victorian_wood_parlor",
        sfxCueBefore: "sfx_safe_tumbler_click",
        portraitEmotion: "determined",
      },
    },
  },
  {
    docId: "doc_2026_pythia_voice_clone_and_spectrogram_report",
    title: "Mel-Spectrogram Acoustic Forensics: 01:30 AM Harbor Dispatch Deepfake",
    category: "email_memo",
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    associatedItemIds: ["item_cloned_voicemail_microcassette"],
    unlocksClueIds: ["clue_spectrogram_presidio_foghorn_signature"],
    condition: {
      requiredFlags: ["solved_puzzle_21_clipper_safe"],
    },
    authorLabel: "Workbench Spectrogram Log — {{protagonist.fullName}} & {{phoneFriends.bestFriends.friendB.firstName}}",
    dateLabel: "November 12, 2026",
    bodyMarkdown: `### AUDIO FORENSIC REPORT — PIER 43 DISPATCH VOICEMAIL (\`NOV_11_0130AM.WAV\`)
**Claimed Speaker:** "{{hostClient.fullName}}" (*Ordering M/V Rosa del Mar past Fort Point at 02:00 AM*)  
**Medical Contradiction:** St. Mary's ER Triage Log confirms {{hostClient.fullName}} was under wrist X-ray sedation at \`01:30 AM\`.

---

#### Finding 1 — Synthetic Neural-Vocoder Seams (> \`8.0 kHz\` Band)
High-resolution Mel-spectrogram inspection exposes **three razor-straight vertical phase discontinuities at \`8.4 kHz\`** (\`t = 1.18s\`, \`t = 3.62s\`, \`t = 6.05s\`) where phoneme tokens \`"Fort"\`, \`"Point"\`, and \`"Pier"\` were stitched by **{{suspects.suspect_palace.companyName}}'s Diffusion-Vocoder v3**—identical to the model recovered inside the Wharf Penny Arcade!

#### Finding 2 — Background Acoustic Geolocation (\`+24 dB\` Notch Boost)
Isolating the 1.9-second breath pause before hang-up and applying a \`+24 dB\` sub-bass notch boost reveals live microphone bleed around whoever typed the prompt:
1. **Fundamental Diaphone Pitch:** **\`58.27 Hz\` (\`B♭1\`)** single **\`2.0-second\`** boom -> **Golden Gate South Tower Foghorn**.
2. **Secondary Canopy Rustle:** High-Q eucalyptus leaf broadband hiss (\`2.8–4.1 kHz\`) + \`0.82s\` Fort Point scarp slapback echo.
3. **Unique Acoustic Match:** Recorded outdoors at **The Presidio Concrete Battery Overlook (Zone 2B)**!`,
    spokenExcerpt: {
      lineId: "doc_2026_spectrogram_report_001",
      speakerId: "sleuth",
      text: "Three 8.4-kilohertz vocoder seams prove the 1:30 AM voicemail was synthesized with {{suspects.suspect_palace.companyName}}'s voice model—and boosting the background floor 24 decibels catches the 58.27-hertz B-flat foghorn from the Presidio Battery Overlook!",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Sharp forensic triumph at the bedroom workbench, clear technical precision",
        speakingRate: 1.02,
        roomImpulseReverb: "victorian_wood_parlor",
        sfxCueBefore: "sfx_notebook_pencil_jot",
        portraitEmotion: "determined",
      },
    },
  },
  {
    docId: "doc_2026_pythia_series_b_panic_and_tessa_emails",
    title: "Decrypted Thread: {{suspects.suspect_palace.companyName}} Series B Crisis & Alcatraz Pact",
    category: "email_memo",
    era: "2026",
    zoneId: "zone_6a_lagoon_pavilion",
    unlocksClueIds: ["clue_pythia_tessa_conspiracy_emails"],
    condition: {
      requiredFlags: ["solved_puzzle_23_pythia_firewall"],
    },
    authorLabel:
      "{{suspects.suspect_palace.fullName}} ({{suspects.suspect_palace.companyName}}) & {{suspects.suspect_presidio.fullName}}",
    dateLabel: "November 9–12, 2026 — Backstage Tensor Terminal",
    bodyMarkdown: `### DECRYPTED ENCLAVE LOGS — BACKSTAGE COMPUTE NODE (\`TENSOR-GATE-01\`)

---

#### [MSG 1/3] URGENT: Sand Hill Lead Auditor -> {{suspects.suspect_palace.fullName}} (\`Nov 09, 19:04\`)
> *{{suspects.suspect_palace.firstName}}, our technical diligence team just discovered that 70% of your 'zero-shot Latin & 1906 earthquake handwriting benchmarks' in the Series B deck were manually Mechanical-Turked in Manila. Unless your Palace of Fine Arts keynote unveils an indisputable, world-first physical historical discovery—AND you post $4M escrow liquidity by Monday—we are pulling the $60M term sheet and notifying the SEC.*

#### [MSG 2/3] INTERNAL WEIGHT REGISTRY — VOICE & SDR OPS (\`Nov 10, 14:22\`)
> *Compiled \`docent_oral_history_48k.pt\` from Presidio Clause 4B studio session (MOS realism score 4.91/5.0). Deployed edge inference build to Pier 45 Automaton Node #09 and armed Lagoon Pavilion SDR transceiver to ghost MMSI \`367994210\` ({{suspects.suspect_wharf.lastName}} launch) across Golden Gate shoals.*

#### [MSG 3/3] ENCRYPTED DM: {{suspects.suspect_palace.fullName}} <-> \`FERRYMAN\` ({{suspects.suspect_presidio.fullName}}) (\`Nov 12, 20:45\`)
* **{{suspects.suspect_palace.firstName}}:** {{protagonist.fullName}} is in the Marina pavilion right now! My strobe-drone rig is armed above the Whispering Rotunda—the second she vibrates open {{throwbackProtagonist.fullName}}'s 1915 sub-plinth vault, we snatch the **Sentinel Ring** and take the rib-hull speedboat straight to **Alcatraz Powerhouse Dock**.
* **{{suspects.suspect_presidio.firstName}} (\`FERRYMAN\`):** Bring your half of the 1864 Citadel chart and meet me at the Broadway floor grate at midnight, {{suspects.suspect_palace.firstName}}. You get your headline photo; I get my endowment cure. Don't be late.`,
    spokenExcerpt: {
      lineId: "doc_2026_pythia_emails_001",
      speakerId: "sleuth",
      text: "Everything's right here on {{suspects.suspect_palace.fullName}}'s decrypted terminal—{{suspects.suspect_palace.companyName}} faked its Series B benchmarks, cloned {{hostClient.firstName}}'s voice, spoofed {{suspects.suspect_wharf.firstName}}'s boat, and made a midnight pact with {{suspects.suspect_presidio.fullName}} to raid the Alcatraz Citadel!",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Breathless high-stakes backstage breakthrough over distant lagoon breeze, urgent pace",
        speakingRate: 1.05,
        roomImpulseReverb: "coastal_open_air_fog",
        sfxCueBefore: "sfx_notebook_pencil_jot",
        portraitEmotion: "urgent",
      },
    },
  },
  {
    docId: "doc_2026_dante_alcatraz_shoal_radar_chart",
    title: "Midnight Shoal & CRT Radar Blind-Spot Chart — Pier 43 to Alcatraz",
    category: "blueprint",
    era: "2026",
    zoneId: "zone_3b_pier43_boardwalk",
    unlocksClueIds: ["clue_bay_shoal_radar_vectors"],
    condition: {
      requiredFlags: ["dante_allied_for_alcatraz"],
    },
    authorLabel: "{{suspects.suspect_wharf.fullName}}, Master Mariner ({{suspects.suspect_wharf.lastName}} Bay Shipping)",
    dateLabel: "November 12, 2026 — 11:40 PM",
    bodyMarkdown: `### PILOTHOUSE CRT RADAR & TIDAL DRIFT VECTOR CARD — ALCATRAZ NIGHT APPROACH
**Vessel:** Darkened 32-ft Diesel Harbor Launch *M/V Rosa del Mar* — Running Lights Masked  
**Tidal Current:** \`EAST SET\` on the scope. The current carries the launch toward the eastern shoals.

---

\`\`\`text
  [PIER 43 TIDAL SLIP] --> B1 --> B2 --> B3 --> [POWERHOUSE SERVICE DOCK]
                        Port -10°  /  Throttle 4
\`\`\`

#### {{suspects.suspect_wharf.firstName}}'s Helm Rules for Pea-Soup Bay Fog
1. **Crab into the set.** From due north, take two five-degree clicks to port. Hold **\`Port -10°\` (west)** to counter the eastward drift.
2. **Keep your headway.** Run at **full \`Throttle 4\`** so the current doesn't push you out of the center lane. Keep the searchlight to the west and the patrol sweep to the east.
3. **Follow the center pings.** Clear bell buoys **B1, B2, and B3** in order, then hold the center line into the darkened Powerhouse Service Dock.`,
    spokenExcerpt: {
      lineId: "doc_2026_alcatraz_radar_chart_001",
      speakerId: "sleuth",
      text: "{{suspects.suspect_wharf.firstName}} marked a lane straight through the three bell buoys. With the current pushing east, I'll crab ten degrees to port and hold full throttle, notch four, all the way to the powerhouse dock.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Low determined midnight dockside briefing over harbor water lap",
        speakingRate: 1.02,
        roomImpulseReverb: "wharf_pier_boardwalk",
        sfxCueBefore: "sfx_radar_crt_ping",
        portraitEmotion: "determined",
      },
    },
  },
];
