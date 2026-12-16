import type { DialogueTree } from "../../../contracts/index.js";

/**
 * Act I — The Presidio Coastal Defense Archive, Fort Point Liaison Desk &
 * `{{suspects.suspect_presidio.fullName}}` (`suspect_presidio`) Branching Dialogues
 * across Zones 2A–2C (`zone_2a_military_archive`, `zone_2b_battery_overlook`, `zone_2c_plotting_bunker`).
 *
 * Aligns 1:1 with `src/data/story-dag.json` nodes:
 * - `act1_presidio_meet_tessa` (`zone_2a_military_archive`, sets `met_tessa_sterling`, grants `item_wigwag_cipher_disc`)
 * - `act1_puzzle_07_presidio_wigwag_cipher` (`zone_2a_military_archive`, triggers/completes `puzzle_07_presidio_wigwag_cipher`,
 *   sets `solved_puzzle_07_wigwag_cipher`, `act1_completed`, `act2_started`, grants `item_fort_point_ordnance_pass`,
 *   unlocks `clue_wigwag_codeword_bastion` & `clue_scorched_1907_archive_scans`)
 */

export const ACT1_PRESIDIO_TESSA_TREE: DialogueTree = {
  treeId: "act1_presidio_tessa_interrogation",
  act: 1,
  era: "2026",
  zoneId: "zone_2a_military_archive",
  primarySpeakerId: "suspect_presidio",
  entryNodeId: "tessa_archive_arrival",
  nodes: {
    tessa_archive_arrival: {
      nodeId: "tessa_archive_arrival",
      kind: "hub",
      onEnterEffects: {
        sfxCue: "music_stem_02_presidio_brass_archive",
      },
      lines: [
        {
          lineId: "act1_tessa_001",
          speakerId: "suspect_presidio",
          text: "White cotton gloves before touching any folio older than 1906, sign the federal register in black ink, and keep wet umbrellas off the 1864 harbor relief table. Can I help you, or did a {{seriesEasterEggs.autonomousTaxiBrand}} drop you at the wrong Presidio barracks?",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Crisp, brisk, slightly territorial museum curator speaking over rustling archival vellum",
            speakingRate: 1.05,
            roomImpulseReverb: "presidio_archive_hall",
            sfxCueBefore: "sfx_telegraph_paper_rustle",
            portraitEmotion: "neutral",
          },
        },
      ],
      choices: [
        {
          choiceId: "intro_eleanor_representative",
          text: "I'm {{protagonist.fullName}}, looking into last night's theft at {{hostClient.fullName}}'s house.",
          condition: {
            forbiddenFlags: ["met_tessa_sterling"],
          },
          playerLine: {
            lineId: "act1_tessa_002",
            speakerId: "sleuth",
            text: "I'm {{protagonist.fullName}}. {{hostClient.fullName}} asked me to investigate the 1864 Civil War quadrant stolen from her parlor last night.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Composed, collegial introduction meeting an intimidating curator",
              speakingRate: 1.0,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "determined",
            },
          },
          effects: {
            setFlags: ["met_tessa_sterling"],
          },
          nextNodeId: "tessa_intro_reaction_eleanor",
        },
        {
          choiceId: "intro_direct_curator_liaison",
          text: "You're {{suspects.suspect_presidio.fullName}}, Chief Curator and Fort Point Liaison?",
          condition: {
            forbiddenFlags: ["met_tessa_sterling"],
          },
          playerLine: {
            lineId: "act1_tessa_003",
            speakerId: "sleuth",
            text: "You must be {{suspects.suspect_presidio.fullName}}. I'm {{protagonist.fullName}}—tracking a missing 1864 Union Signal Corps sight and a set of burned 1907 Cliff House scans.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Direct, well-briefed investigator opening",
              speakingRate: 1.01,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "curious",
            },
          },
          effects: {
            setFlags: ["met_tessa_sterling"],
          },
          nextNodeId: "tessa_intro_reaction_direct",
        },
        {
          choiceId: "return_to_tessa_hub",
          text: "{{suspects.suspect_presidio.title}} {{suspects.suspect_presidio.lastName}}, do you have another moment?",
          condition: {
            requiredFlags: ["met_tessa_sterling"],
          },
          playerLine: {
            lineId: "act1_tessa_004",
            speakerId: "sleuth",
            text: "{{suspects.suspect_presidio.title}} {{suspects.suspect_presidio.lastName}}, I have another question about the coastal defense records.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Polite, persistent archival inquiry",
              speakingRate: 1.0,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "tessa_archive_hub",
        },
        {
          choiceId: "arrival_polite_exit",
          text: "Just browsing the public reading room—I'll keep my gloves on.",
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    tessa_intro_reaction_eleanor: {
      nodeId: "tessa_intro_reaction_eleanor",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_tessa_005",
          speakerId: "suspect_presidio",
          text: "Poor {{hostClient.firstName}}—I heard about her fall on the back stairs this morning. I warned her for years that keeping an uncataloged 1864 Columbiad sight behind sixteenth-inch parlor glass on Alamo Square was inviting disaster. Still, I expected San Francisco PD, not an independent sleuth.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Polished academic sympathy laced with subtle condescension toward civilian sleuthing",
            speakingRate: 1.02,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "neutral",
          },
        },
      ],
      autoAdvanceToNodeId: "tessa_archive_hub",
    },

    tessa_intro_reaction_direct: {
      nodeId: "tessa_intro_reaction_direct",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_tessa_006",
          speakerId: "suspect_presidio",
          text: "News travels fast through the fog. Yes, I oversee Golden Gate Military and Gold Rush Antiquities—which currently means doing the job of three archivists while Washington trims our Fort Point masonry budget. State your questions concisely, {{protagonist.firstName}}.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt: "Brisk, overworked authority, clipped consonants, zero wasted words",
            speakingRate: 1.04,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "defensive",
          },
        },
      ],
      autoAdvanceToNodeId: "tessa_archive_hub",
    },

    tessa_archive_hub: {
      nodeId: "tessa_archive_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act1_tessa_007",
          speakerId: "suspect_presidio",
          text: "What precisely are you hoping the Presidio's ordnance files can tell you?",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt: "Cool, watchful curator folded hands across her mahogany blotter",
            speakingRate: 1.01,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "neutral",
          },
        },
      ],
      choices: [
        {
          choiceId: "ask_columbiad_sight_and_triad",
          text: "Why would someone steal an 1864 Columbiad brass sight stamped with Signal Corps Key 'G'?",
          condition: {
            requiredClues: ["clue_smashed_case_plaque"],
          },
          playerLine: {
            lineId: "act1_tessa_008",
            speakerId: "sleuth",
            text: "Why break into a Victorian mansion solely for an 1864 Columbiad brass quadrant—especially one whose plaque lists Union Signal Corps Index Key 'G' and Colonel Silas {{hostClient.lastName}}'s Triad of the Gate?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Pointed historical question watching how she reacts to 'Triad of the Gate'",
              speakingRate: 1.0,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "tessa_dismisses_triad_folklore",
        },
        {
          choiceId: "request_fort_point_and_cipher_disc",
          text: "I need casemate access at Fort Point—and a look at your 1864 Signal Corps telegraph files.",
          playerLine: {
            lineId: "act1_tessa_009",
            speakerId: "sleuth",
            text: "You're the Fort Point liaison, {{suspects.suspect_presidio.title}} {{suspects.suspect_presidio.lastName}}. What would it take to get curatorial clearance onto Fort Point's upper barbette tier and inspect your 1864 Signal Corps dispatches?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Professional, constructive negotiation",
              speakingRate: 1.01,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "determined",
            },
          },
          effects: {
            grantItems: ["item_wigwag_cipher_disc"],
            sfxCue: "sfx_wigwag_disc_click",
          },
          nextNodeId: "tessa_cipher_test_bargain",
        },
        {
          choiceId: "confront_pythia_contract",
          text: "I saw your machine-vision contract with {{suspects.suspect_palace.fullName}} and {{suspects.suspect_palace.companyName}}.",
          condition: {
            requiredClues: ["clue_pythia_ai_archive_contract"],
          },
          playerLine: {
            lineId: "act1_tessa_010",
            speakerId: "sleuth",
            text: "You visited #714 {{hostClient.lastName}} House last Thursday with an engineer from {{suspects.suspect_palace.companyName}}—right after signing a contract with {{suspects.suspect_palace.fullName}} to run neural handwriting recovery on burned 1907 fragments.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Calm, probing confrontation linking the archive to the tech startup",
              speakingRate: 0.99,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "suspicious",
            },
          },
          nextNodeId: "tessa_defends_pythia_partnership",
        },
        {
          choiceId: "show_torn_1864_map",
          text: "Recognize this torn 1864 'Triangle of Fire' Harbor Defense Map from {{hostClient.firstName}}'s wall?",
          condition: {
            requiredClues: ["clue_1864_ordnance_map_fragment"],
            requiredItems: ["item_ordnance_map_half_a"],
          },
          playerLine: {
            lineId: "act1_tessa_011",
            speakerId: "sleuth",
            text: "Does this linen-backed 1864 chart look like 'campfire folklore' to you? Colonel Silas {{hostClient.lastName}} plotted three coastal bearings converging straight onto Fort Alcatraz's buried brick Citadel.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Unfolding Civil War linen chart onto the blotter, watching her eyes",
              speakingRate: 0.99,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "determined",
            },
          },
          sfxCue: "sfx_telegraph_paper_rustle",
          nextNodeId: "tessa_map_micro_reaction",
        },
        {
          choiceId: "ask_castellano_cufflink_opinion",
          text: "Do the {{suspects.suspect_wharf.lastName}}s at Fisherman's Wharf ever cross paths with stolen military brass?",
          condition: {
            requiredClues: ["clue_trident_cufflink_crest"],
          },
          playerLine: {
            lineId: "act1_tessa_012",
            speakerId: "sleuth",
            text: "I found a silver cufflink stamped with the {{suspects.suspect_wharf.lastName}} Bay Shipping crest beside {{hostClient.firstName}}'s smashed case. Ever run into {{suspects.suspect_wharf.fullName}} in antiquities circles?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Neutral, open-ended question testing how readily the curator blames the Wharf",
              speakingRate: 1.0,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "tessa_steers_blame_to_wharf",
        },
        {
          choiceId: "launch_wigwag_lightbox_puzzle",
          text: "Step over to the archive lightbox and decode the 1864 Point Lobos telegraph strips.",
          condition: {
            requiredFlags: ["met_tessa_sterling"],
            requiredItems: ["item_wigwag_cipher_disc", "item_ordnance_map_half_a"],
            requiredClues: ["clue_smashed_case_plaque", "clue_1864_ordnance_map_fragment"],
            forbiddenFlags: ["solved_puzzle_07_wigwag_cipher"],
          },
          playerLine: {
            lineId: "act1_tessa_013",
            speakerId: "sleuth",
            text: "I have your brass Wig-Wag cipher disc, the torn 1864 Harbor Map, and Signal Corps Key 'G' from {{hostClient.firstName}}'s display mount. Let's see what Point Lobos telegraphed in 1864.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Crisp, focused readiness stepping to the archive lightbox",
              speakingRate: 1.02,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "determined",
            },
          },
          effects: {
            triggerPuzzleId: "puzzle_07_presidio_wigwag_cipher",
            sfxCue: "sfx_wigwag_disc_click",
          },
          nextNodeId: null,
        },
        {
          choiceId: "present_decoded_bastion_cipher",
          text: "The 1864 telegraph tape decodes to 'BASTION-SOUTH-TIER'—about that Fort Point pass and the 1907 scans?",
          condition: {
            requiredFlags: ["solved_puzzle_07_wigwag_cipher"],
          },
          playerLine: {
            lineId: "act1_tessa_014",
            speakerId: "sleuth",
            text: "Your torn Point Lobos telegraph tape is reassembled and decoded via Index Key 'G': 'BASTION-SOUTH-TIER.' That points straight to Fort Point's upper Columbiad mount—and earns my Fort Point clearance pass.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Poised, quietly triumphant sleuth presenting an airtight translation",
              speakingRate: 1.01,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "amused",
            },
          },
          effects: {
            grantItems: ["item_fort_point_ordnance_pass"],
            unlockClues: [
              "clue_wigwag_codeword_bastion",
              "clue_scorched_1907_archive_scans",
            ],
            setFlags: ["act1_completed", "act2_started"],
            sfxCue: "sfx_notebook_pencil_jot",
          },
          nextNodeId: "tessa_grants_fort_point_pass_and_1907_scans",
        },
        {
          choiceId: "confront_lidar_presidio_suv",
          text: "A 905nm LiDAR scan caught a federal Presidio SUV rack outside {{hostClient.lastName}} House at 12:04 AM.",
          condition: {
            requiredClues: ["clue_lidar_planted_cufflink_proof"],
            forbiddenFlags: ["snooped_tessa_desk_and_bunker"],
          },
          playerLine: {
            lineId: "act1_tessa_015",
            speakerId: "sleuth",
            text: "Funny thing about fog, {{suspects.suspect_presidio.title}} {{suspects.suspect_presidio.lastName}}: {{seriesEasterEggs.autonomousTaxiBrand}}'s 905-nanometer laser LiDAR cuts right through it. Care to explain why a vehicle with a federal Presidio roof transponder picked up the burglar on Steiner Street?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Razor-sharp confrontation watching for a crack in her composure",
              speakingRate: 0.98,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "suspicious",
            },
          },
          nextNodeId: "tessa_stonewalls_suv_pool",
        },
        {
          choiceId: "tessa_polite_sign_off",
          text: "I'll leave you to your cataloging, {{suspects.suspect_presidio.title}} {{suspects.suspect_presidio.lastName}}.",
          playerLine: {
            lineId: "act1_tessa_016",
            speakerId: "sleuth",
            text: "I'll leave you to your cataloging for now, {{suspects.suspect_presidio.title}} {{suspects.suspect_presidio.lastName}}.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Polite, measured sign-off",
              speakingRate: 1.01,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    tessa_dismisses_triad_folklore: {
      nodeId: "tessa_dismisses_triad_folklore",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_tessa_017",
          speakerId: "suspect_presidio",
          text: "Because private militaria collectors pay forty thousand dollars on the black market for genuine 1864 Watervliet Arsenal brass! As for Silas {{hostClient.lastName}}'s 'Triad of the Gate'—every Civil War garrison from Fort Point to Alcatraz spun tall tales about vanished San Francisco Assay Office gold after the 1863 Chapman privateer scare.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Crisp, authoritative academic dismissal, almost too well-rehearsed",
            speakingRate: 1.03,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act1_tessa_018",
          speakerId: "suspect_presidio",
          text: "Union Signal Corps officers did stamp single-letter Myer Wig-Wag cipher keys onto coastal battery quadrants so Point Lobos, Fort Point, and Alcatraz could rotate flag codes weekly. Beyond that, {{protagonist.firstName}}, treasure rings belong in dime novels—not federal archives.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt: "Cool, lecturing cadence closing the subject firmly",
            speakingRate: 1.01,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "neutral",
          },
        },
      ],
      autoAdvanceToNodeId: "tessa_archive_hub",
    },

    tessa_cipher_test_bargain: {
      nodeId: "tessa_cipher_test_bargain",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_tessa_019",
          speakerId: "suspect_presidio",
          text: "Fort Point's Casemate Tier II and upper barbette roof are restricted for structural saltpetre stabilization—and with federal auditors combing every line of our endowment ledger next week, I cannot hand ordnance lanyards to every curious visitor.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Crisp bureaucratic refusal with a tight, involuntary micro-catch of financial panic on 'endowment ledger'",
            speakingRate: 1.03,
            pitchSemitones: 0.2,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "defensive",
          },
        },
        {
          lineId: "act1_tessa_020",
          speakerId: "suspect_presidio",
          text: "However, I am three weeks behind cataloging a tray of torn 1864 Point Lobos telegraph strips over on the lightbox. Take this Union Signal Corps Myer Wig-Wag brass cipher disc: if you can splice those fragile Morse tapes and translate the garrison dispatch accurately, I'll sign you in as a temporary research fellow with a Fort Point Casemate Pass.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Testing the sleuth with an academic challenge she doubts an outsider will solve",
            speakingRate: 1.01,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: "tessa_archive_hub",
    },

    tessa_defends_pythia_partnership: {
      nodeId: "tessa_defends_pythia_partnership",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_tessa_021",
          speakerId: "suspect_presidio",
          text: "Of course I signed it! When Congress freezes museum conservation grants, a curator gets resourceful. {{suspects.suspect_palace.fullName}} offered {{suspects.suspect_palace.companyName}}'s multi-spectral handwriting model pro bono so she could showcase reconstructed 1906 Earthquake and 1907 Cliff House Fire manuscripts at her Palace of Fine Arts keynote tomorrow night.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Brisk, practiced justification masking covert collusion",
            speakingRate: 1.04,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "defensive",
          },
        },
        {
          lineId: "act1_tessa_022",
          speakerId: "sleuth",
          text: "And the papers you scanned inside {{hostClient.firstName}}'s parlor last Thursday?",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Pinning down the exact timeline before the break-in",
            speakingRate: 1.0,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act1_tessa_023",
          speakerId: "suspect_presidio",
          text: "Soot-blackened 1907 Sutro estate electrical receipts—mostly illegible until {{suspects.suspect_palace.companyName}}'s optical pass finished yesterday afternoon. Silicon Valley founders mistake a scanning contract for co-ownership, {{protagonist.firstName}}—whereas federal preservation works like an 1860s coastal magazine: outside contractors calibrate the lock, and then the iron door closes behind sole government custody.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Ice-cool curatorial hauteur, slight involuntary relish on 'iron door closes behind sole government custody' before smoothing back into crisp academic poise",
            speakingRate: 1.0,
            pitchSemitones: -0.2,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "neutral",
          },
        },
      ],
      autoAdvanceToNodeId: "tessa_archive_hub",
    },

    tessa_map_micro_reaction: {
      nodeId: "tessa_map_micro_reaction",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_tessa_024",
          speakerId: "suspect_presidio",
          text: "Where did you—? Careful with the linen crease! That's Colonel Silas {{hostClient.lastName}}'s personal west-sheet triangulation draft from November 1864...",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Sharp, involuntary intake of breath—mask slipping for a split second before catching herself",
            speakingRate: 1.06,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act1_tessa_025",
          speakerId: "suspect_presidio",
          text: "Ahem. Remarkable draftsmanship, naturally, though purely theoretical harbor-mine geometry. The eastern half of that sheet vanished when the old downtown Army headquarters burned in April 1906. Keep it flat in a Mylar sleeve if you value {{hostClient.firstName}}'s blood pressure.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Throat-clearing recovery back into cool curatorial detachment",
            speakingRate: 1.0,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "defensive",
          },
        },
      ],
      autoAdvanceToNodeId: "tessa_archive_hub",
    },

    tessa_steers_blame_to_wharf: {
      nodeId: "tessa_steers_blame_to_wharf",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_tessa_026",
          speakerId: "suspect_presidio",
          text: "A {{suspects.suspect_wharf.lastName}} cufflink inside {{hostClient.firstName}}'s parlor? Well, there's your culprit gift-wrapped. Three generations of {{suspects.suspect_wharf.lastName}} charter boats have treated Golden Gate shipwrecks and coastal batteries like their personal salvage locker. I'd head straight down to Pier 43 before {{suspects.suspect_wharf.fullName}} melts that 1864 sight for scrap.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Smooth, calculated satisfaction steering the detective toward the planted Fisherman's Wharf lead",
            speakingRate: 1.02,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "suspicious",
          },
        },
      ],
      autoAdvanceToNodeId: "tessa_archive_hub",
    },

    tessa_grants_fort_point_pass_and_1907_scans: {
      nodeId: "tessa_grants_fort_point_pass_and_1907_scans",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_tessa_027",
          speakerId: "suspect_presidio",
          text: "'BASTION-SOUTH-TIER'... You actually aligned the inner Myer ring to Index Key 'G' and reconstructed the Point Lobos dispatch. I underestimated your archival eye, {{protagonist.firstName}}.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Stiff, guarded surprise concealing alarm that the sleuth is catching up",
            speakingRate: 0.98,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act1_tessa_028",
          speakerId: "suspect_presidio",
          text: "A bargain is a bargain. Here is a signed Federal Fort Point Casemate Clearance Pass—watch the wind under the Golden Gate Bridge girders on the barbette roof. And here is the {{suspects.suspect_palace.companyName}} OCR printout folder from those scorched September 6, 1907 Cliff House fragments.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt: "Crisp, formal handoff of credentials and archival printouts",
            speakingRate: 1.01,
            roomImpulseReverb: "presidio_archive_hall",
            sfxCueBefore: "sfx_telegraph_paper_rustle",
            portraitEmotion: "neutral",
          },
        },
        {
          lineId: "act1_tessa_029",
          speakerId: "sleuth",
          text: "Look at this reconstructed 1907 margin line: '{{throwbackProtagonist.fullName}}, Sutro Estate Electrical Drafter — wired escaped cam housing inside The Golden Gate Oracle prior to Cliff House fire, Sept 6, 1907.' Wait—didn't the surviving Cliff House penny-arcade machines move to Fisherman's Wharf?!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Electrified archival realization—sharp catch of breath at 'Wait—', linking 1864 Fort Point, 1907 Cliff House, and Fisherman's Wharf",
            speakingRate: 1.02,
            roomImpulseReverb: "presidio_archive_hall",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act1_tessa_030",
          speakerId: "suspect_presidio",
          text: "Right next to Pier 43, where {{suspects.suspect_cable.fullName}} tinkers with antique carnival clockwork and {{suspects.suspect_wharf.fullName}} docks his boats. Mind the fog down on the waterfront, detective—it rolls in fast.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Cool, faintly ominous parting warning echoing beneath the archive rafters",
            speakingRate: 0.97,
            roomImpulseReverb: "presidio_archive_hall",
            sfxCueAfter: "foghorn_gg_mid_span",
            portraitEmotion: "eerie",
          },
        },
      ],
      autoAdvanceToNodeId: "tessa_archive_hub",
    },

    tessa_stonewalls_suv_pool: {
      nodeId: "tessa_stonewalls_suv_pool",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_tessa_031",
          speakerId: "suspect_presidio",
          text: "Fourteen Presidio Trust utility SUVs carry that exact federal roof transponder rack, {{protagonist.firstName}}, and the motor-pool logbook stays locked in curatorial custody. Unless you have a federal warrant—or an actual archaeological emergency on park shoreline—this conversation is over.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Razor-cold bureaucratic stonewalling, inadvertently hinting what kind of shoreline emergency could pull her away from her desk",
            speakingRate: 1.03,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "defensive",
          },
        },
      ],
      autoAdvanceToNodeId: "tessa_archive_hub",
    },
  },
};

export const ACT1_PRESIDIO_BATTERY_OVERLOOK_TREE: DialogueTree = {
  treeId: "act1_presidio_battery_and_bunker_survey",
  act: 1,
  era: "2026",
  zoneId: "zone_2b_battery_overlook",
  primarySpeakerId: "sleuth",
  entryNodeId: "battery_overlook_hub",
  nodes: {
    battery_overlook_hub: {
      nodeId: "battery_overlook_hub",
      kind: "hub",
      onEnterEffects: {
        sfxCue: "amb_presidio_eucalyptus_wind_surf",
      },
      lines: [
        {
          lineId: "act1_battery_001",
          speakerId: "sleuth",
          text: "Eucalyptus mist and straight-off-the-Pacific wind. From this concrete gun pit on the Presidio bluff, you look right down onto Fort Point's brick ramparts tucked under the Golden Gate Bridge's south arch.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Breezy, open-air coastal delivery projecting gently over surf and eucalyptus wind",
            speakingRate: 0.99,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueAfter: "foghorn_gg_south_tower",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "inspect_azimuth_foghorn_plaque",
          text: "Read the weathered US Army Coastal Artillery azimuth & foghorn table on the parapet.",
          playerLine: {
            lineId: "act1_battery_002",
            speakerId: "sleuth",
            text: "There's a heavy brass US Army Coastal Artillery reference plate bolted to the concrete parapet.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Brushing salt spray off an outdoor brass military plaque",
              speakingRate: 1.0,
              roomImpulseReverb: "coastal_open_air_fog",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "battery_azimuth_plaque_readout",
        },
        {
          choiceId: "collect_helmholtz_and_azimuth_act2",
          text: "Log the 312° NW bearing and collect the brass Signal Corps Helmholtz gauge for Fort Point.",
          condition: {
            requiredFlags: ["act2_started"],
            requiredClues: ["clue_wigwag_codeword_bastion"],
          },
          playerLine: {
            lineId: "act1_battery_003",
            speakerId: "sleuth",
            text: "Now that 'BASTION-SOUTH-TIER' points straight down to Fort Point's Columbiad tier, I'll need both this 312-degree ordnance bearing and that tunable brass Helmholtz resonator cylinder.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Purposeful preparation before hiking down the coastal trail to Fort Point",
              speakingRate: 1.01,
              roomImpulseReverb: "coastal_open_air_fog",
              portraitEmotion: "determined",
            },
          },
          effects: {
            grantItems: ["item_helmholtz_resonator_gauge"],
            unlockClues: ["clue_battery_azimuth_plaque"],
            sfxCue: "sfx_notebook_pencil_jot",
          },
          nextNodeId: "battery_gauge_collected",
        },
        {
          choiceId: "leave_battery_overlook",
          text: "Head back along the eucalyptus bluff path.",
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    battery_azimuth_plaque_readout: {
      nodeId: "battery_azimuth_plaque_readout",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_battery_005",
          speakerId: "sleuth",
          text: "'Harbor Triangle Reference — Traverse 312 Degrees Northwest, Elevation Plus 7.5 Degrees. Zero-Visibility Acoustic Stations: South Tower Low B-Flat Single Blast; Mid-Span E-Flat Double Blast; Lime Point G.' Even in pea-soup fog, a trained ear can triangulate the Golden Gate by pitch alone!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Fascinated sleuth reading acoustic navigation specs as distant foghorns answer across the strait",
            speakingRate: 0.99,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueAfter: "foghorn_lime_point",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: "battery_overlook_hub",
    },

    battery_gauge_collected: {
      nodeId: "battery_gauge_collected",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_battery_006",
          speakerId: "sleuth",
          text: "Got the brass Helmholtz acoustic gauge and sketched the 312-degree NW / +7.5-degree elevation table into my notebook. With {{suspects.suspect_presidio.title}} {{suspects.suspect_presidio.lastName}}'s clearance lanyard, I'm ready for Fort Point whenever I head down the coastal trail.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Confident, ready-for-adventure outdoor cadence",
            speakingRate: 1.01,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "battery_overlook_hub",
    },
  },
};

/**
 * The sliding map rack at the back of the battery deck, before the curator's key opens it. These
 * two takes came from the retired room-wide survey (`act1_presidio_battery_and_bunker_survey`);
 * they keep their recordings and now play from the rack itself.
 */
export const ACT1_PRESIDIO_BATTERY_MAP_RACK_TREE: DialogueTree = {
  treeId: "act1_presidio_battery_map_rack",
  act: 1,
  era: "2026",
  zoneId: "zone_2b_battery_overlook",
  primarySpeakerId: "sleuth",
  entryNodeId: "battery_map_rack_blast_door",
  nodes: {
    battery_map_rack_blast_door: {
      nodeId: "battery_map_rack_blast_door",
      kind: "monologue",
      onEnterEffects: {
        sfxCue: "sfx_locked_latch_rattle",
      },
      lines: [
        {
          lineId: "act1_battery_004",
          speakerId: "sleuth",
          text: "Wait—this rusted battery map rack sits on greased rollers... and there's a steel Signal Corps blast door hidden right behind it!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Hushed discovery inside the concrete battery casemate alcove",
            speakingRate: 1.01,
            roomImpulseReverb: "concrete_bunker_echo",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act1_battery_007",
          speakerId: "sleuth",
          text: "{{protagonist.catchphrases.locked}} Heavy War Department brass pin-tumbler keyway—and look at the fresh brass filings on the sill. Somebody from the archive has been unlocking this Signal Corps Plotting Bunker very recently.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Low, echoing suspicion inside the concrete tunnel recess",
            speakingRate: 0.98,
            roomImpulseReverb: "concrete_bunker_echo",
            portraitEmotion: "suspicious",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};
