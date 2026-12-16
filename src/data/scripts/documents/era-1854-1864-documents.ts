import type { InWorldDocument } from "./types.js";

/**
 * Era 1 (1854 Gold Rush & 1864 Civil War Citadel) Archival Records.
 *
 * Historically grounded San Francisco documents spanning the Commercial Street
 * U.S. Assay Office of Gold, Col. Silas {{hostClient.lastName}}'s "Triad of the Gate"
 * fortifications, Union Signal Corps Wig-Wag cryptography, Fort Point counterscarp
 * engineering, and the buried 1859 brick Citadel beneath Alcatraz Island.
 */
export const ERA_1854_1864_DOCUMENTS: readonly InWorldDocument[] = [
  {
    docId: "doc_1854_white_squirrel_manifest",
    title: "{{seriesEasterEggs.shippingCompany}} — 1854 Gold Rush Bullion & Assay Manifest",
    category: "ledger_receipt",
    era: "2026",
    zoneId: "zone_2a_military_archive",
    authorLabel:
      "Capt. Gideon Thorne, Master of Packet Brig Sea-Swallow ({{seriesEasterEggs.shippingCompany}})",
    dateLabel: "October 14, 1854 — Long Wharf, San Francisco",
    bodyMarkdown: `### PORT OF SAN FRANCISCO — COASTWISE BULLION & LIGHTERAGE MANIFEST
**Carrier:** {{seriesEasterEggs.shippingCompany}}, Pierhead #3, Commercial Street Long Wharf  
**Receiving Depository:** U.S. Assay Office of Gold, San Francisco (Brannan & Moffat Vault)  
**Tally Clerk Witness:** {{seriesEasterEggs.eccentricTempName}}, Acting Deputy Weigher  

---

Received aboard the copper-sheathed harbor lighter * Acorn* out of Sacramento River steamer *Antelope*, four iron-strapped oak chests of Mother Lode placer electrum from the Yuba and American River bars, refined and struck into octagonal fifty-dollar ingots bearing the eagle die **"U.S. ASSAY OFFICE OF GOLD SAN FRANCISCO — 880 THOUS. — 1854."**

| Lot Code | Stamp & Fineness | Ingot Count | Standard Dry Mass | Mean Specific Gravity | Custody Destination |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SF-1854-A** | 880 Thous. Native Electrum | 24 Octagonal Slugs | 83.5 g per slug | 17.4 g/cm³ (4.8 mL disp.) | Eastern Mail Steamer *Sonora* |
| **SF-1854-B** | 880 Thous. Native Electrum | 16 Octagonal Slugs | 83.5 g per slug | 17.4 g/cm³ (4.8 mL disp.) | Sub-Treasury Reserve Vault |
| **SF-1854-C** | 880 Thous. Native Electrum | 8 Calibration Slugs | 83.5 g per slug | 17.4 g/cm³ (4.8 mL disp.) | U.S. Corps of Engineers (Fort Alcatraz) |

> **Deputy Weigher's Margin Note ({{seriesEasterEggs.eccentricTempName}}):**  
> *Beware Barbary Coast coiners shaving edges and casting antimony-lead cores plated in thin Washoe gilt! An honest 1854 Commercial Street slug weighs 83.5 grams in dry air and displaces scarce 4.8 milliliters in clear bay cistern water; a base-metal core matched to the same scale beam must swell in bulk and push the meniscus past 7.4 milliliters.*

Delivered at slack flood tide to Brevet Maj. Silas {{hostClient.lastName}}, U.S. Engineers, at the Fort Alcatraz stone wharf under sealed Treasury warrant.`,
    spokenExcerpt: {
      lineId: "doc_1854_manifest_001",
      speakerId: "sleuth",
      text: "An 1854 {{seriesEasterEggs.shippingCompany}} manifest—eight octagonal fifty-dollar gold slugs went straight from the San Francisco Assay Office to Silas {{hostClient.lastName}} at Fort Alcatraz.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Intrigued archival discovery, measured investigative cadence, warm resonance",
        speakingRate: 0.99,
        roomImpulseReverb: "presidio_archive_hall",
        sfxCueBefore: "sfx_telegraph_paper_rustle",
        sfxCueAfter: "sfx_notebook_pencil_jot",
        portraitEmotion: "curious",
      },
    },
  },
  {
    docId: "doc_1864_silas_triad_memorandum",
    title: "Col. Silas {{hostClient.lastName}}'s Secret Memorandum: The Triad of the Gate",
    category: "letter",
    era: "2026",
    zoneId: "zone_1e_hidden_staircase",
    associatedItemIds: ["item_ordnance_map_half_a"],
    unlocksClueIds: ["clue_1864_ordnance_map_fragment"],
    condition: {
      requiredFlags: ["passage_1e_victorian_staircase_open"],
    },
    authorLabel: "Col. Silas {{hostClient.lastName}}, Chief Engineer of Pacific Coast Defenses",
    dateLabel: "November 19, 1864 — Headquarters, Harbor of San Francisco",
    bodyMarkdown: `### SECRET & CONFIDENTIAL — FOR THE SECRETARY OF WAR ALONE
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
**Silas {{hostClient.lastName}}**, Col., U.S. Corps of Engineers`,
    spokenExcerpt: {
      lineId: "doc_1864_triad_memo_001",
      speakerId: "sleuth",
      text: "Listen to this: in 1864, Colonel Silas {{hostClient.lastName}} sealed an emergency Union gold reserve beneath Alcatraz's brick Citadel and split the lock across three rings—Bastion, Sea-Cliff, and Sentinel.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Hushed awe inside a dusty hidden staircase, crisp emphasis on the three rings",
        speakingRate: 0.98,
        roomImpulseReverb: "narrow_wainscot_passage",
        sfxCueBefore: "sfx_telegraph_paper_rustle",
        sfxCueAfter: "sfx_notebook_pencil_jot",
        portraitEmotion: "determined",
      },
    },
  },
  {
    docId: "doc_1864_point_lobos_wigwag_telegram",
    title: "War Department Encrypted Wig-Wag & Morse Strip — Point Lobos Station",
    category: "telegram_1864",
    era: "2026",
    zoneId: "zone_2a_military_archive",
    associatedItemIds: ["item_wigwag_cipher_disc"],
    unlocksClueIds: ["clue_wigwag_codeword_bastion"],
    condition: {
      requiredFlags: ["met_tessa_sterling"],
    },
    authorLabel: "Lt. Caleb Mercer, U.S. Army Signal Corps (Point Lobos Lookout)",
    dateLabel: "December 3, 1864 — 04:40 PM (Heavy Coastal Fog)",
    bodyMarkdown: `### U.S. ARMY SIGNAL CORPS — FIELD TELEGRAPH & MYER DISC RECORD
**Origin:** Point Lobos Semaphore & Bain Chemical Telegraph Post  
**Recipient:** Chief Ordnance Clerk, Presidio Reading Barracks  
**Cipher Wheel Protocol:** Union Two-Ring Brass Wig-Wag Disc (Align Outer **A** to Quadrant Index Key)

---

#### I. Reassembled Paper Tape (American Morse & Myer Flag Numerals)
\`\`\`text
STRIP 1 (TORN LEFT):   -...  .-  ...  -  ..  ---  -.   [ENCIPHERED SHIFT +6: H G Y Z O U T]
STRIP 2 (CENTER):      --  ...  ---  ..-  -  ....      [WIG-WAG GROUPS: 2121 / 222 / 112 / 2 / 122]
STRIP 3 (TORN RIGHT):  -  ..  .  .-.                   [CHECKSUM: QUADRANT MOUNT LETTER = 'G']
\`\`\`

#### II. Signal Officer's Endorsement
> *Fog closed across the Golden Gate at three bells; flag torch invisible beyond Mile Rock. Transmitted Col. {{hostClient.lastName}}'s Bastion Ring casemate index by insulated subterranean gutta-percha wire. Set brass cipher ring Outer 'A' opposite the index letter stamped upon the Colonel's parlor Columbiad sight plaque (**G**), then read plaintext directly:*
>
> **DECODED DIRECTIVE:** \`BASTION-SOUTH-TIER\`

Present this decoded slip at the Fort Point sally port to inspect the upper barbette traverse rails.`,
    spokenExcerpt: {
      lineId: "doc_1864_wigwag_telegram_001",
      speakerId: "sleuth",
      text: "Aligning outer A to index key G on the Union Signal Corps disc decodes the torn Point Lobos telegraph tape right into plain English: BASTION-SOUTH-TIER.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Focused cryptographic breakthrough, brisk confident pacing",
        speakingRate: 1.02,
        roomImpulseReverb: "presidio_archive_hall",
        sfxCueBefore: "sfx_wigwag_disc_click",
        sfxCueAfter: "sfx_notebook_pencil_jot",
        portraitEmotion: "determined",
      },
    },
  },
  {
    docId: "doc_1864_coastal_artillery_azimuth_ledger",
    title: "Golden Gate Triangle of Fire — Azimuth & Acoustic Foghorn Table",
    category: "ledger_receipt",
    era: "2026",
    zoneId: "zone_2b_battery_overlook",
    associatedItemIds: ["item_helmholtz_resonator_gauge"],
    unlocksClueIds: ["clue_battery_azimuth_plaque"],
    authorLabel: "U.S. Coastal Artillery Survey, Presidio Battery Overlook",
    dateLabel: "December 11, 1864 (Acoustic Diaphone Revision, 1938)",
    bodyMarkdown: `### COASTAL ARTILLERY BORE-SIGHT & ZERO-VISIBILITY ACOUSTIC RANGE TABLE
**Station:** Presidio Concrete Battery Overlook -> Fort Point South Barbette Tier  
**Reference Weapon:** 10-Inch Rodman Smoothbore Columbiad (Barbette Pintle Mount #4)

---

#### Part I — Col. {{hostClient.lastName}}'s Counterscarp Pointer Calibration
To sight the movable granite ashlar block concealing the 1858 sea-wall counterscarp latch without firing live shot:
* **Iron Traverse Rail Azimuth:** \`312° NW\` (True Bearing across Golden Gate Narrows)
* **Breech Quoin Elevation:** \`+7.5°\` (Insert graded oak wedges \`5.0°\` + \`2.5°\` beneath breech)

#### Part II — Golden Gate Navigation Foghorn Acoustic Signatures
When summer or winter advection fog obscures Marin headlands, tune the brass **Helmholtz Acoustic Gauge** to isolate each station's fundamental pitch and time the masonry echo delay (*v_sound ≈ 1,105 ft/s in 52°F salt mist*):

| Fog Signal Station | Musical Pitch | Fundamental Hz | Blast Cadence | Cycle Period | Acoustic Note |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **South Tower Diaphone** | \`B♭1\` | \`58.27 Hz\` | \`2.0s ON\` / \`16.0s OFF\` | \`18.0s\` | Deep chest-rattling boom; mixes with eucalyptus wind at Presidio Overlook |
| **Mid-Span Channel Horn** | \`E♭2\` | \`77.78 Hz\` | \`1.0s ON, 1.0s OFF, 1.0s ON\` | \`20.0s\` | Signature double-blast directly overhead Fort Point barbette |
| **Lime Point Marin Horn** | \`G2\` | \`98.00 Hz\` | \`1.5s ON\` / \`13.5s OFF\` | \`15.0s\` | Higher cross-channel blast echoing sharply off north scarp masonry |
| **Alcatraz North Signal** | \`A1\` | \`55.00 Hz\` | \`1.2s ON\` / \`10.8s OFF\` | \`12.0s\` | Low island hazard horn audible from Pier 43 and Alcatraz dock |`,
    spokenExcerpt: {
      lineId: "doc_1864_azimuth_table_001",
      speakerId: "sleuth",
      text: "Every foghorn around the Golden Gate sings a different musical note—South Tower booms low B-flat at fifty-eight hertz, Mid-Span blasts twice in E-flat, and the Columbiad sights 312 degrees northwest at plus 7.5 degrees.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Brisk outdoor observation over coastal breeze, clear articulation of numbers",
        speakingRate: 1.0,
        roomImpulseReverb: "coastal_open_air_fog",
        sfxCueBefore: "sfx_notebook_pencil_jot",
        portraitEmotion: "curious",
      },
    },
  },
  {
    docId: "doc_1858_fort_point_counterscarp_blueprint",
    title: "Fort Point Sea-Wall Counterscarp & Casemate Ventilation Blueprint",
    category: "blueprint",
    era: "2026",
    zoneId: "zone_4d_counterscarp_gallery",
    associatedItemIds: ["item_artifact_bastion_ring"],
    unlocksClueIds: ["clue_foghorn_triangulation_bearing", "clue_bastion_ring_tidal_coordinates"],
    // It quotes the ring's engraving, so it surfaces only once the Bastion Ring is in hand (the
    // engraving is found on the ring first, never in the notebook first).
    condition: {
      requiredFlags: ["passage_4d_fort_counterscarp_open"],
      requiredItems: ["item_artifact_bastion_ring"],
    },
    authorLabel: "Col. Silas {{hostClient.lastName}}, U.S. Corps of Engineers",
    dateLabel: "August 22, 1864 — Fort Point Masonry Office",
    bodyMarkdown: `### ARCHITECTURAL SECTION — FORT POINT COUNTERSCARP & CASEMATE TIER II
**Drawing No.:** FP-1864-CS-09 (Linen Tracing in Waterproof India Ink)

---

\`\`\`text
  [BARBETTE ROOF: 10" COLUMBIAD]  ---- Sightline 312° NW / +7.5° ----> [CARVED ASHLAR KEYSTONE]
                |                                                                 |
  [CASEMATE TIER II POWDER MAGAZINE]                                   [1858 COUNTERSCARP GALLERY]
     +-- High Brick Ventilation Embrasure (7'6" Up)                       +-- Bastion Ring Niche
     +-- Exterior Iron Drop-Bar & Overhead Ringbolt                       +-- Harbor Mine Conduit
\`\`\`

#### Engineer's Security & Emergency Egress Notes
1. **Counterscarp Release:** Depressing the mason's compass-rose keystone pivots a balanced granite block inward on bronze trunnions, exposing the submarine cable gallery and the **Bastion Ring** reliquary.
2. **Magazine Grate Precaution:** The Casemate Tier II powder magazine is fitted with an exterior wrought-iron drop-bar to foil saboteurs. Should an ordnance officer ever be barred inside by accident or treachery, an **iron ringbolt** sits directly outside the upper brick ventilation embrasure: a sponge-ramrod lashed with copper percussion wire to a block hook and counterbalanced by a shot canister will draw the outer drop-bar silently upward.
3. **Second Ring Bearing (Etched Inside the Bastion Ring):**  
   *Seek the basalt sea-cavern beneath Point Lobos headland (\`37°46'49" N, 122°30'48" W\`) only when the **Sutro tidal catch-basins are sluiced below 1.5 feet**.*`,
    spokenExcerpt: {
      lineId: "doc_1858_counterscarp_plan_001",
      speakerId: "sleuth",
      text: "Look inside the Bastion Ring's rim—micro-engraved coordinates for the Point Lobos basalt sea-cave, warning that the tidal basins above it have to be drained below one-point-five feet.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Low echoing whisper inside damp Civil War masonry, excited discovery",
        speakingRate: 0.97,
        roomImpulseReverb: "fort_point_brick_casemate",
        sfxCueBefore: "sfx_telegraph_paper_rustle",
        portraitEmotion: "curious",
      },
    },
  },
  {
    docId: "doc_1859_citadel_assay_displacement_plate",
    title: "1864 Alcatraz Citadel Vault Plate: Archimedes Assay & 2:1 Triad Gear Ratio",
    category: "ledger_receipt",
    era: "2026",
    zoneId: "zone_7c_brick_citadel_vault",
    associatedItemIds: ["item_1854_octagonal_gold_slugs"],
    unlocksClueIds: ["clue_1854_assay_specific_gravity_table"],
    condition: {
      requiredFlags: ["passage_7b_alcatraz_citadel_hatch_open"],
    },
    authorLabel: "Col. Silas {{hostClient.lastName}} & U.S. Assay Office of Gold",
    dateLabel: "November 28, 1864 — Subterranean Citadel, Fort Alcatraz",
    bodyMarkdown: `### FORT ALCATRAZ CITADEL — COLUMBIAD TREASURY VAULT OPERATING PLATE
*(Engraved Naval Brass Plate Bolted Beside the Tidal Cistern Balance Beam)*

---

#### WARNING: TIDAL FLOOD-CISTERN DEADMAN INTERLOCK
Opening the outer Triad bezel engages the subterranean bay sluice timer. To arrest the floodgate and retract the seven bronze vault bolts, **seven genuine 1854 San Francisco Assay Office $50 octagonal slugs** must rest in the counterweight cradle—and **every base-metal forgery must be cast aside**.

#### Step I — Archimedes Hydrostatic Displacement Test
A syndicate lead-antimony or gilded base-core counterfeit may be filed to match an honest ingot's dry mass (\`83.5 grams\`) on the brass balance beam, **but it cannot falsify volume in water**:

| Ingot Composition | Dry Beam Mass | Specific Gravity (ρ) | Graduated Cylinder Displacement | Vault Action |
| :--- | :--- | :--- | :--- | :--- |
| **1854 Native Gold-Electrum (880 Fine)** | \`83.5 g\` | \`17.4 g/cm³\` | **\`4.8 mL\`** rise | **AUTHENTIC — SLOT IN CRADLE** |
| **Pure Fine Bullion Reference (999 Fine)** | \`83.5 g\` | \`19.3 g/cm³\` | \`4.3 mL\` rise | *(Mint Reference Only)* |
| **Gilded Lead-Antimony Counterfeit** | \`83.5 g\` | \`11.1 g/cm³\` | **\`7.5 mL\`** rise | **FORGERY — REJECT OR FLOOD!** |

#### Step II — Differential Triad Ring Coupling
Seat the **Bastion Ring** (Outer), **Sea-Cliff Ring** (Middle), and **Sentinel Ring** (Inner) onto the central Columbiad spindle. Note the hidden planetary pinion:
* Rotating **Outer Ring A** drives **Middle Ring B** at an exact **\`2:1\` gear ratio** (\`30°\` on Bastion advances Sea-Cliff by \`15°\`), while the **Sentinel Ring** decouples only when the Point Lobos horizon line bridges Fort Point to Alcatraz.`,
    spokenExcerpt: {
      lineId: "doc_1859_assay_plate_001",
      speakerId: "sleuth",
      text: "A lead-core counterfeit weighs the same 83.5 grams in air, but lead is way less dense than gold—so it'll displace 7.5 milliliters of water instead of 4.8! And the Triad rings turn on a two-to-one gear ratio.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Urgent high-stakes deduction over creeping bay tidewater, sharp focus",
        speakingRate: 1.05,
        roomImpulseReverb: "citadel_flooded_masonry",
        sfxCueBefore: "sfx_gold_slug_water_plunge",
        portraitEmotion: "urgent",
      },
    },
  },
  {
    docId: "doc_1864_alcatraz_citadel_treasury_manifest",
    title: "1864 Union Citadel Emergency Reserve & Submarine Harbor-Mine Ledger",
    category: "ledger_receipt",
    era: "2026",
    zoneId: "zone_7c_brick_citadel_vault",
    unlocksClueIds: ["clue_alcatraz_triad_treasury_manifest"],
    condition: {
      requiredFlags: ["solved_puzzle_13_assay_triad_vault"],
    },
    authorLabel: "Col. Silas {{hostClient.lastName}}, Chief Engineer, Pacific Division",
    dateLabel: "December 24, 1864 — Sealed Inside the Triad Treasury Vault",
    bodyMarkdown: `### INVENTORY OF THE GOLDEN GATE EMERGENCY RESERVE (SEALED DEC. 24, 1864)
**Repository:** Subterranean Brick Casemate Vault #1, 1859 Citadel, Alcatraz Island  
**Condition Upon Unsealing:** Intact — Dry Lime-Mortar Vaulting Unbreached for 162 Years

---

1. **Bullion Chests I–IV:** Uncirculated 1854 San Francisco Assay Office octagonal $50 gold plates, pioneer private mint dies (Kellogg & Co., Wass, Molitor & Co.), and Mother Lode quartz-gold specimens preserved as sovereign collateral for the Union Pacific coast.
2. **Ordnance Folio V:** Complete linen-backed blueprints of Col. Silas {{hostClient.lastName}}'s **Galvanic Submarine Harbor-Mine Network**, linking Fort Point, Lime Point, and Alcatraz via armored gutta-percha firing cables—verified de-energized and rendered inert upon Lee's surrender.
3. **Personal Codicil to the {{hostClient.lastName}} & {{throwbackProtagonist.lastName}} Custodians:**

> *To whichever descendant or faithful friend finally aligns the Bastion, Sea-Cliff, and Sentinel Rings:*  
> *Gold mined in panic buys cannon; history preserved in trust builds a city. Should San Francisco outlive the perils of our century, deliver these assay plates and engineering folios neither to speculators nor to private syndicates, but to a free public collection open to every citizen who looks out across the fog of the Golden Gate.*  
> — **Silas {{hostClient.lastName}}**, Christmas Eve, 1864`,
    spokenExcerpt: {
      lineId: "doc_1864_citadel_manifest_001",
      speakerId: "sleuth",
      text: "Here it is—Silas {{hostClient.lastName}}'s complete 1864 treasury manifest and harbor-mine blueprints, preserved untouched beneath Alcatraz for over a hundred and sixty years, dedicated to all of San Francisco.",
      voiceMeta: {
        googleVoicePreset: "nancy_sleuth_confident_alto",
        stylePrompt: "Warm triumphant wonder inside the vaulted brick chamber, reverent finish",
        speakingRate: 0.96,
        roomImpulseReverb: "citadel_flooded_masonry",
        sfxCueBefore: "sfx_triad_vault_interlock",
        portraitEmotion: "determined",
      },
    },
  },
];
