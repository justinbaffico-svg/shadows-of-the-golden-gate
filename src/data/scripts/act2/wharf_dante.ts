import type { DialogueTree } from "../../../contracts/index.js";

/**
 * Act II — Fisherman's Wharf (`zone_3b_pier43_boardwalk`)
 * Multi-hub branching interrogation & clue-gated confrontations with
 * `{{suspects.suspect_wharf.fullName}}` (`suspect_wharf`).
 *
 * Aligns with `src/data/story-dag.json`:
 * - `act2_wharf_confront_dante`: sets `met_dante_castellano`, `confronted_dante_cufflink`,
 *   grants `item_coco_fog_crisp_bar` (`{{seriesEasterEggs.collectibleSnack}}`).
 * - `act2_puzzle_14_chowder_matcha_rush`: triggers `puzzle_14_pier43_chowder_matcha_rush`.
 * - Clue-gated follow-ups for `clue_automaton_cloned_voice_warning`,
 *   `clue_substation_lora_wiretap`, and `escaped_fort_point_magazine`.
 */
export const ACT2_DANTE_PIER43_TREE: DialogueTree = {
  treeId: "act2_wharf_dante_pier43",
  act: 2,
  era: "2026",
  zoneId: "zone_3b_pier43_boardwalk",
  primarySpeakerId: "suspect_wharf",
  entryNodeId: "dante_entry",
  nodes: {
    dante_entry: {
      nodeId: "dante_entry",
      kind: "exchange",
      onEnterEffects: {
        setFlags: ["met_dante_castellano"],
      },
      lines: [
        {
          lineId: "act2_dante_001",
          speakerId: "suspect_wharf",
          text: "Unless you're booking the 2:15 bay cruise around Alcatraz, Pier 43's loading slip is crew-only. Watch the wet planks—fog makes 'em slicker than seal skin.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Smooth, street-smart waterfront boss coiling mooring line, wry warning tone",
            speakingRate: 1.0,
            roomImpulseReverb: "wharf_pier_boardwalk",
            sfxCueBefore: "foghorn_pier43_harbor_bell",
            portraitEmotion: "neutral",
          },
        },
      ],
      choices: [
        {
          choiceId: "dante_open_with_cufflink",
          text: "Funny how a {{suspects.suspect_wharf.lastName}} cufflink ended up next to a smashed heirloom case on Alamo Square.",
          playerLine: {
            lineId: "act2_dante_002",
            speakerId: "sleuth",
            text: "Funny how a {{suspects.suspect_wharf.lastName}} cufflink ended up next to a smashed heirloom case on Alamo Square.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Cool, pointed detective opener, steady eye contact over harbor wind",
              speakingRate: 1.0,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredClues: ["clue_trident_cufflink_crest"],
            requiredItems: ["item_silver_trident_cufflink"],
            forbiddenFlags: ["confronted_dante_cufflink"],
          },
          nextNodeId: "dante_cufflink_confrontation",
        },
        {
          choiceId: "dante_open_with_porch_argument",
          text: "{{suspects.suspect_victorian.fullName}} says you were arguing with Professor {{hostClient.lastName}} three days ago.",
          playerLine: {
            lineId: "act2_dante_003",
            speakerId: "sleuth",
            text: "{{suspects.suspect_victorian.fullName}} says you were arguing with Professor {{hostClient.lastName}} on her porch three days ago.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Direct, probing investigative tone",
              speakingRate: 1.02,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "suspicious",
            },
          },
          condition: {
            requiredFlags: ["confronted_julian_cufflink"],
          },
          nextNodeId: "dante_porch_argument_branch",
        },
        {
          choiceId: "dante_open_standard_checkin",
          text: "I'm {{protagonist.fullName}}. I'm looking into the break-in at {{hostClient.lastName}} House—got a minute?",
          playerLine: {
            lineId: "act2_dante_004",
            speakerId: "sleuth",
            text: "I'm {{protagonist.fullName}}. I'm looking into the break-in at {{hostClient.lastName}} House—got a minute?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Crisp, approachable, observant",
              speakingRate: 1.01,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "dante_intro_bridge",
        },
      ],
    },

    dante_intro_bridge: {
      nodeId: "dante_intro_bridge",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_dante_005",
          speakerId: "suspect_wharf",
          text: "Another investigator? Coast Guard, harbor patrol, and now {{hostClient.firstName}}'s private talent. Say your piece quick, {{protagonist.firstName}}—the crab boats are unloading and the lunch line is already backing up past the chowder kettles.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Sardonic, unhurried dockside swagger with an edge of wariness",
            speakingRate: 1.02,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "amused",
          },
        },
      ],
      autoAdvanceToNodeId: "dante_main_hub",
    },

    dante_main_hub: {
      nodeId: "dante_main_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act2_dante_006",
          speakerId: "suspect_wharf",
          text: "What else is on your manifest, detective? Tide's turning and these mooring lines don't coil themselves.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Measured, watchful, arms folded against the bay mist",
            speakingRate: 0.99,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "neutral",
          },
        },
      ],
      choices: [
        {
          choiceId: "hub_dante_cufflink",
          text: "Show him the silver twin-trident cufflink found beside {{hostClient.firstName}}'s smashed display case.",
          playerLine: {
            lineId: "act2_dante_007",
            speakerId: "sleuth",
            text: "Take a look at this cufflink. I found it in the glass beside {{hostClient.fullName}}'s pried Civil War display mount.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Firm, presenting hard physical evidence",
              speakingRate: 0.99,
              roomImpulseReverb: "wharf_pier_boardwalk",
              sfxCueBefore: "sfx_notebook_pencil_jot",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredClues: ["clue_trident_cufflink_crest"],
            requiredItems: ["item_silver_trident_cufflink"],
            forbiddenFlags: ["confronted_dante_cufflink"],
          },
          nextNodeId: "dante_cufflink_confrontation",
        },
        {
          choiceId: "hub_dante_porch_argument",
          text: "Ask why he argued with {{hostClient.firstName}} over 19th-century tidal-tunnel surveys.",
          playerLine: {
            lineId: "act2_dante_008",
            speakerId: "sleuth",
            text: "Word at Alamo Square is you were on {{hostClient.firstName}}'s porch three days ago arguing over an old harbor chart. What were you looking for?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Incisive, pressing on a witness statement",
              speakingRate: 1.01,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "suspicious",
            },
          },
          condition: {
            requiredFlags: ["confronted_julian_cufflink"],
          },
          nextNodeId: "dante_porch_argument_branch",
        },
        {
          choiceId: "hub_dante_family_and_chandlery",
          text: "Ask about {{suspects.suspect_wharf.lastName}} Bay Shipping's midnight runs and his locked chandlery office.",
          playerLine: {
            lineId: "act2_dante_009",
            speakerId: "sleuth",
            text: "Your family name comes up fast whenever missing maritime antiquities are mentioned. Where were your boats around midnight?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Direct but fair, testing his alibi",
              speakingRate: 1.0,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "dante_alibi_and_chandlery_branch",
        },
        {
          choiceId: "hub_dante_chowder_rush_chore",
          text: "Offer to help cover the Pier 43 Sourdough Chowder & Startup Matcha rush.",
          playerLine: {
            lineId: "act2_dante_010",
            speakerId: "sleuth",
            text: "Looks like your cousin's sourdough chowder and cold-brew counter is getting slammed. Need an extra pair of hands on the line?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Upbeat, classic game-ready resourcefulness",
              speakingRate: 1.04,
              roomImpulseReverb: "wharf_pier_boardwalk",
              sfxCueBefore: "sfx_sourdough_timer_ding",
              portraitEmotion: "amused",
            },
          },
          condition: {
            timeOfDay: "day",
          },
          nextNodeId: "dante_chowder_chore_branch",
        },
        {
          choiceId: "hub_dante_oracle_cloned_voice",
          text: "Tell him the 1907 Penny Arcade automaton just spoke in {{hostClient.fullName}}'s cloned voice.",
          playerLine: {
            lineId: "act2_dante_011",
            speakerId: "sleuth",
            text: "Inside the Penny Arcade, an antique Cliff House fortune-teller just tracked my face and warned me off—in an eerie clone of {{hostClient.fullName}}'s voice.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Urgent, watching closely for his reaction",
              speakingRate: 1.02,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "urgent",
            },
          },
          condition: {
            requiredClues: ["clue_automaton_cloned_voice_warning"],
          },
          nextNodeId: "dante_cloned_voice_reaction",
        },
        {
          choiceId: "hub_dante_lora_and_tidal_slip",
          text: "Confront him with the 600V substation LoRa wiretap and the hidden boat slip under Pier 43.",
          playerLine: {
            lineId: "act2_dante_012",
            speakerId: "sleuth",
            text: "I climbed into the cable vault under the turnaround. Care to explain the hidden rowboat slip beneath your chandlery—or this 915-megahertz radio tap?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Sharp, confronting suspect with technical and physical evidence",
              speakingRate: 1.01,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "suspicious",
            },
          },
          condition: {
            requiredClues: ["clue_substation_lora_wiretap"],
            requiredItems: ["item_rogue_lora_transceiver"],
          },
          nextNodeId: "dante_lora_slip_confrontation",
        },
        {
          choiceId: "hub_dante_fort_point_ambush",
          text: "Mention the lock-in ambush inside Fort Point's powder magazine and the Point Lobos tide clues.",
          playerLine: {
            lineId: "act2_dante_013",
            speakerId: "sleuth",
            text: "Someone trailed me into Fort Point's casemates and wedged the powder-magazine grate shut right after I found the Bastion Ring.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Steely, testing whether he flinches",
              speakingRate: 1.0,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredFlags: ["escaped_fort_point_magazine"],
            requiredClues: ["clue_bastion_ring_tidal_coordinates"],
          },
          nextNodeId: "dante_fort_point_followup",
        },
        {
          choiceId: "hub_dante_polite_signoff",
          text: "Stay out of the fog—I'll let you get back to your moorings.",
          playerLine: {
            lineId: "act2_dante_014",
            speakerId: "sleuth",
            text: "I'll let you get back to your moorings for now, {{suspects.suspect_wharf.firstName}}.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Polite, measured sign-off",
              speakingRate: 1.0,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    dante_cufflink_confrontation: {
      nodeId: "dante_cufflink_confrontation",
      kind: "exchange",
      onEnterEffects: {
        setFlags: ["confronted_dante_cufflink"],
        grantItems: ["item_coco_fog_crisp_bar"],
      },
      lines: [
        {
          lineId: "act2_dante_015",
          speakerId: "suspect_wharf",
          text: "Look at that. You didn't even order chowder before serving the subpoena. Let me see it.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Freezes for half a beat, then lets out a dry, sardonic laugh",
            speakingRate: 0.96,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act2_dante_016",
          speakerId: "suspect_wharf",
          text: "Sterling silver, 1998 harbor jubilee stamp. Yeah, my uncle handed two dozen of those out at a Maritime Museum dinner—half of which ended up in North Beach pawnshops ten years ago. If I broke into Professor {{hostClient.lastName}}'s parlor, detective, why not leave my business card and Social Security number too?",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Defensive heat under cool waterfront sarcasm, sharp emphasis on the last question",
            speakingRate: 1.03,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "defensive",
          },
        },
        {
          lineId: "act2_dante_017",
          speakerId: "sleuth",
          text: "Unless you dropped it scrambling out the tradesman's alley when {{hostClient.firstName}} woke up in the blackout.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Calm, testing his composure without backing down",
            speakingRate: 1.0,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act2_dante_018",
          speakerId: "suspect_wharf",
          text: "I wear oilskin cuffs on night charters, not dress silver. Somebody wants the police staring at Pier 43 so they don't look toward Pacific Heights or the Marina. Here—take a {{seriesEasterEggs.collectibleSnack}} off the counter rack on the house. Keep your blood sugar up while you figure out who's framing my family—and if you cross paths with old {{suspects.suspect_cable.fullName}} by the turntable, he practically trades wrenches for dark chocolate sourdough crunch.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Earnest frustration softening into dry dockside hospitality",
            speakingRate: 1.01,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "dante_main_hub",
    },

    dante_porch_argument_branch: {
      nodeId: "dante_porch_argument_branch",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_dante_019",
          speakerId: "suspect_wharf",
          text: "Damn right I was on her porch! Someone's been spoofing {{suspects.suspect_wharf.lastName}} Bay Shipping boat transponders in the Golden Gate shipping channel at two in the morning.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Heated, immediate candor—frustrated that nobody believed him",
            speakingRate: 1.05,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "defensive",
          },
        },
        {
          lineId: "act2_dante_020",
          speakerId: "suspect_wharf",
          text: "{{hostClient.firstName}} has 19th-century tidal-tunnel surveys nobody else owns—from Colonel Silas {{hostClient.lastName}}'s harbor defense files. I asked her which old coastal coves deep enough for a thirty-foot launch don't show up on modern NOAA charts. She promised to check her cellar safe... right before somebody robbed her.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Intense, lowering voice over the sound of gulls and harbor bells",
            speakingRate: 0.99,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act2_dante_021",
          speakerId: "sleuth",
          text: "How do you spoof a commercial boat transponder across the Golden Gate?",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Thoughtful, connecting tech capabilities with waterfront geography",
            speakingRate: 1.0,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act2_dante_022",
          speakerId: "suspect_wharf",
          text: "Software-defined radio. Standard marine AIS doesn't encrypt position packets—any tech kid with a directional antenna on the Marina shoreline can paint a ghost tugboat doing forty knots past Alcatraz. Dock rumor calls whoever's running the rig 'The Ferryman.' If the Coast Guard pulls our Pier 43 charter bond over those fake pings, my kid sister Rosa's UCSF medical tuition goes under with the dock.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt:
              "Grim, streetwise certainty dropping half a register with quiet, fiercely genuine older-brother protectiveness on 'Rosa's UCSF medical tuition'",
            speakingRate: 0.99,
            pitchSemitones: -0.4,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "suspicious",
          },
        },
      ],
      autoAdvanceToNodeId: "dante_main_hub",
    },

    dante_alibi_and_chandlery_branch: {
      nodeId: "dante_alibi_and_chandlery_branch",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_dante_023",
          speakerId: "suspect_wharf",
          text: "Seventy years ago my grandfather ran untaxed whiskey under these planks—just like {{suspects.suspect_palace.fullName}}'s great-grandfather ran Gold Rush clippers and Barbary Coast kickbacks before moving up to Pacific Heights and rebranding as 'venture capital.' Difference is, I run legal harbor tours and Dungeness crab manifests.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Bitter pride, sharp contrast between waterfront grit and Pacific Heights money",
            speakingRate: 1.01,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "defensive",
          },
        },
        {
          lineId: "act2_dante_024",
          speakerId: "sleuth",
          text: "And the {{suspects.suspect_wharf.lastName}} Maritime Chandlery office at the end of the pier? The brass latch is deadbolted.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Observant, casually testing why the office is locked",
            speakingRate: 1.0,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act2_dante_025",
          speakerId: "suspect_wharf",
          text: "And deadbolted it stays. My VHF dispatch logs, Coast Guard wake charts, and {{seriesEasterEggs.shippingCompany}} archive ledgers are in there—and with someone framing our hulls at two AM, nobody steps inside that chandlery without my say-so.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Protective, guarded pause when mentioning dispatch logs",
            speakingRate: 0.97,
            roomImpulseReverb: "wharf_pier_boardwalk",
            sfxCueAfter: "sfx_locked_latch_rattle",
            portraitEmotion: "suspicious",
          },
        },
      ],
      autoAdvanceToNodeId: "dante_main_hub",
    },

    dante_chowder_chore_branch: {
      nodeId: "dante_chowder_chore_branch",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_dante_026",
          speakerId: "suspect_wharf",
          text: "Ha! Welcome to 2026 San Francisco, {{protagonist.firstName}}. Half the line is crabbers off the dawn boat yelling for extra-hot sourdough clam chowder, and the other half is 'Cerebral Valley' AI founders ordering half-sweet ceremonial oat-matcha cold brews with zero chives.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Genuine laugh, lively Fisherman's Wharf banter",
            speakingRate: 1.05,
            roomImpulseReverb: "wharf_pier_boardwalk",
            sfxCueBefore: "sfx_sourdough_timer_ding",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act2_dante_027",
          speakerId: "suspect_wharf",
          text: "Hollow and toast the sourdough boules before you ladle, keep the startup modifiers straight, and you can keep a roll of vintage Wharf silver quarters out of the tip jar—handy if you're heading into the Penny Arcade or using the coastal binoculars.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Warm, brisk kitchen-captain coaching",
            speakingRate: 1.03,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "neutral",
          },
        },
      ],
      choices: [
        {
          choiceId: "dante_start_chowder_puzzle",
          text: "Tie on an apron and work the Pier 43 Chowder & Matcha Rush.",
          playerLine: {
            lineId: "act2_dante_028",
            speakerId: "sleuth",
            text: "Point me to the sourdough toaster and the matcha whisk—let's clear those tickets.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Cheerful, rolled-up-sleeves determination",
              speakingRate: 1.05,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "determined",
            },
          },
          effects: {
            triggerPuzzleId: "puzzle_14_pier43_chowder_matcha_rush",
            sfxCue: "sfx_sourdough_timer_ding",
          },
          nextNodeId: null,
        },
        {
          choiceId: "dante_defer_chowder_puzzle",
          text: "Hold that thought—I have one more question before jumping behind the counter.",
          playerLine: {
            lineId: "act2_dante_029",
            speakerId: "sleuth",
            text: "Give me two minutes—let me ask you one more thing before the next kettle comes up.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Conversational pivot back to questions",
              speakingRate: 1.02,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "dante_main_hub",
        },
      ],
    },

    dante_cloned_voice_reaction: {
      nodeId: "dante_cloned_voice_reaction",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_dante_030",
          speakerId: "suspect_wharf",
          text: "...Hold up. Say that again. That 1907 fortune-teller cabinet imitated Professor {{hostClient.lastName}}'s exact voice?",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt:
              "Sardonic Wharf charm vanishes instantly—sharp intake of breath, voice dropping low and dead-serious",
            speakingRate: 0.92,
            pitchSemitones: -0.3,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act2_dante_031",
          speakerId: "sleuth",
          text: "Cadence, breath pauses, everything—{{suspects.suspect_cable.firstName}} spotted an AI camera wired behind the mannequin's glass eye. You look like you've heard that voice too, {{suspects.suspect_wharf.firstName}}.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Quiet, unblinking detective precision locking onto a suspect's real emotion",
            speakingRate: 1.0,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act2_dante_032",
          speakerId: "suspect_wharf",
          text: "Because night before last at 1:30 AM, my kid sister's crew on the M/V Rosa del Mar got a frantic call from '{{hostClient.fullName}}' begging for an emergency pickup off Fort Point—the exact hour {{hostClient.firstName}} was strapped to a gurney heading to St. Mary's! Say whatever you want about me, detective, nobody uses fake voices to drag my sister's launch into a felony.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt:
              "Fierce, protective older-brother heat simmering beneath controlled waterfront grit, voice tightening on 'my sister's launch'",
            speakingRate: 1.04,
            pitchSemitones: -0.2,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act2_dante_033",
          speakerId: "sleuth",
          text: "Do you still have the recording of that 1:30 AM call?",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Eager forensic instinct leaning across the pier counter",
            speakingRate: 1.03,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act2_dante_034",
          speakerId: "suspect_wharf",
          text: "Locked in my clipper safe where Harbor Patrol can't twist it into an indictment before I prove that cufflink on Alamo Square was planted. Bring me hard proof clearing my family's name, {{protagonist.firstName}}, and we'll talk.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Guarded, firm boundary—respectful but unyielding",
            speakingRate: 0.98,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "defensive",
          },
        },
      ],
      autoAdvanceToNodeId: "dante_main_hub",
    },

    dante_lora_slip_confrontation: {
      nodeId: "dante_lora_slip_confrontation",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_dante_035",
          speakerId: "suspect_wharf",
          text: "Keep your voice down! Every hundred-year-old pier between Broadway and Aquatic Park has a Gold Rush tidal slip underneath—they built those trapdoors in the 1870s, long before my great-grandfather stepped off the boat. Doesn't mean I splice rogue radios onto 600-volt cable car busbars!",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Hushed, fierce pushback, glancing down the boardwalk",
            speakingRate: 1.05,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act2_dante_036",
          speakerId: "suspect_wharf",
          text: "Look at the patch antenna orientation on that black LoRa module you pulled. Pier 45 is behind us—that directional gain lobe was aimed dead west across Aquatic Park toward the Marina lagoon, right where {{suspects.suspect_palace.fullName}} is building her {{suspects.suspect_palace.companyName}} keynote dome.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Sharp mariner's eye for compass bearings, vindicated edge",
            speakingRate: 1.01,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "dante_main_hub",
    },

    dante_fort_point_followup: {
      nodeId: "dante_fort_point_followup",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_dante_037",
          speakerId: "suspect_wharf",
          text: "Someone barred you inside Fort Point's powder magazine? Listen to me—no Wharf skipper wanders onto Casemate Tier II without rangers swarming the courtyard. Whoever trailed you had federal Presidio keys or knew your exact clearance window.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Genuine alarm mixed with streetwise deduction",
            speakingRate: 1.02,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act2_dante_038",
          speakerId: "suspect_wharf",
          text: "And if those coordinates inside the ring are sending you out to Point Lobos and the Sutro Baths ruins, watch the Pacific surge. Once the ebb tide turns past Seal Rocks, that headland sea-cave fills faster than a leaky bilge.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Seasoned bay pilot warning a newcomer about real coastal danger",
            speakingRate: 0.98,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "neutral",
          },
        },
      ],
      autoAdvanceToNodeId: "dante_main_hub",
    },
  },
};
