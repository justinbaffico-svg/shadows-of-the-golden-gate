import type { DialogueTree } from "../../../contracts/index.js";

/**
 * Act I — Opening Cinematic, Case Desk Letter Montage & Crime-Scene Assessment
 * (`docs/01-storyline-and-acts.md` & `docs/04-script-structure-and-sample-scenes.md` Scene 1).
 *
 * Aligns with `story-dag.json` nodes:
 * - `act1_arrival_parlor` (`zone_1a_parlor`, unlocks `clue_eleanor_flight_letter`)
 * - `act1_inspect_smashed_display_case` (`zone_1a_parlor`, sets `found_trident_cufflink`,
 *   grants `item_silver_trident_cufflink`, unlocks `clue_smashed_case_plaque` & `clue_trident_cufflink_crest`)
 */

export const ACT1_OPENING_ARRIVAL_TREE: DialogueTree = {
  treeId: "act1_opening_case_desk_and_arrival",
  act: 1,
  era: "2026",
  zoneId: "zone_1a_parlor",
  primarySpeakerId: "sleuth",
  entryNodeId: "opening_case_desk_letter",
  nodes: {
    opening_case_desk_letter: {
      nodeId: "opening_case_desk_letter",
      kind: "cinematic",
      onEnterEffects: {
        sfxCue: "music_stem_01_fog_over_alamo",
      },
      lines: [
        {
          lineId: "act1_opening_001",
          speakerId: "sleuth",
          text: "Case File Zero-One: San Francisco. Forty-eight hours ago, my desk back in {{protagonist.hometown}} was quiet... right until courier express dropped heavy cream stationery stamped from Alamo Square.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Close-mic detective case-desk voiceover, dryly observant noir warmth, natural beat before 'right until courier express'",
            speakingRate: 0.97,
            pitchSemitones: -0.2,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueBefore: "sfx_notebook_pencil_jot",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act1_opening_002",
          speakerId: "client",
          text: "Dear {{protagonist.firstName}}, if you are reading this on the flight west—thank goodness you came. For forty years I believed my great-grandfather Colonel Silas {{hostClient.lastName}}'s Triad of the Gate was nothing more than parlor folklore... until seismic retrofitting opened our chimney wall last Tuesday.",
          voiceMeta: {
            googleVoicePreset: "eleanor_client_patrician_alto",
            stylePrompt:
              "Cultured Bay Area historian reading an urgent handwritten letter, dignified composure with a faint tremor on 'thank goodness you came'",
            speakingRate: 0.94,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act1_opening_003",
          speakerId: "client",
          text: "Someone else already knows what Silas sealed beneath the bay in 1864. Keep your wits about you at #714 {{hostClient.lastName}} House... San Francisco's fog hides a great deal more than the Golden Gate.",
          voiceMeta: {
            googleVoicePreset: "eleanor_client_patrician_alto",
            stylePrompt:
              "Hushed, cautionary closing cadence, deliberate pause after 'House', trailing into distant bay wind",
            speakingRate: 0.93,
            pitchSemitones: -0.3,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueAfter: "foghorn_gg_south_tower",
            portraitEmotion: "eerie",
          },
        },
      ],
      autoAdvanceToNodeId: "opening_alamo_twilight_arrival",
    },

    opening_alamo_twilight_arrival: {
      nodeId: "opening_alamo_twilight_arrival",
      kind: "cinematic",
      onEnterEffects: {
        unlockClues: ["clue_eleanor_flight_letter"],
      },
      lines: [
        {
          lineId: "act1_opening_004",
          speakerId: "sleuth",
          text: "By the time my ride crested Steiner Street in the twilight mist, {{hostClient.fullName}} wasn't here to meet me. At midnight, somebody killed the house electricity, smashed a Civil War heirloom case, and sent {{hostClient.firstName}} to St. Mary's Hospital with a sprained wrist after she chased them down the back landing.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Steady, observant sleuth narration over rolling San Francisco fog, grounded urgency",
            speakingRate: 1.0,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act1_opening_005",
          speakerId: "sleuth",
          text: "Even out on the curb, San Francisco feels caught between two centuries—gaslit 1886 Queen Anne Painted Ladies on one side, and a silent white {{seriesEasterEggs.autonomousTaxiBrand}} cruiser gliding through the fog with its roof LiDAR spinning on the other.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Wry, appreciative observation of Victorian architecture meeting modern Silicon Valley tech",
            speakingRate: 1.01,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueAfter: "sfx_cable_car_bell_single",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: "opening_parlor_threshold_assessment",
    },

    opening_parlor_threshold_assessment: {
      nodeId: "opening_parlor_threshold_assessment",
      kind: "monologue",
      onEnterEffects: {
        sfxCue: "amb_victorian_parlor_clock_rain",
      },
      lines: [
        {
          lineId: "act1_opening_006",
          speakerId: "sleuth",
          text: "Inside #714 {{hostClient.lastName}} House. Old-growth redwood wainscoting, cold brass gasoliers, and beveled glass glittering all over the Eastlake parlor rug. Let's see where this trail starts.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Low, focused indoor tone stepping onto creaking Victorian parquet, ready to investigate",
            speakingRate: 1.0,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueBefore: "sfx_floorboard_creak_02",
            portraitEmotion: "determined",
          },
        },
      ],
      choices: [
        {
          choiceId: "focus_smashed_case",
          text: "Start with the shattered Civil War display case before anyone sweeps up the glass.",
          playerLine: {
            lineId: "act1_opening_007",
            speakerId: "sleuth",
            text: "First rule of a fresh break-in: read the glass and the latch before someone tidies up the evidence.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Crisp, methodical detective self-direction",
              speakingRate: 1.03,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "determined",
            },
          },
          sfxCue: "sfx_notebook_pencil_jot",
          nextNodeId: "opening_parlor_ready_exit",
        },
        {
          choiceId: "focus_contractor_and_layout",
          text: "Check who else is working inside the parlor and map the exits to the alley.",
          playerLine: {
            lineId: "act1_opening_008",
            speakerId: "sleuth",
            text: "Someone's already kneeling by that pocket door with a brass spirit level—must be {{hostClient.firstName}}'s live-in restoration contractor.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Alert, quietly sizing up the room's sole occupant",
              speakingRate: 1.02,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "suspicious",
            },
          },
          nextNodeId: "opening_parlor_ready_exit",
        },
      ],
    },

    opening_parlor_ready_exit: {
      nodeId: "opening_parlor_ready_exit",
      kind: "monologue",
      lines: [
        {
          lineId: "act1_opening_009",
          speakerId: "sleuth",
          text: "My luggage is upstairs in the guest bedroom whenever I'm ready to unpack my trunk and check in with {{hostClient.fullName}} at the hospital. Time to go to work.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Warm, resolute closing thought, slight breath beat before crisp 'Time to go to work'",
            speakingRate: 1.01,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT1_PARLOR_DISPLAY_CASE_TREE: DialogueTree = {
  treeId: "act1_parlor_smashed_case_deduction",
  act: 1,
  era: "2026",
  zoneId: "zone_1a_parlor",
  primarySpeakerId: "sleuth",
  entryNodeId: "case_closeup_hub",
  nodes: {
    case_closeup_hub: {
      nodeId: "case_closeup_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act1_parlor_case_001",
          speakerId: "sleuth",
          text: "This mahogany shadowbox held Colonel Silas {{hostClient.lastName}}'s 1864 Civil War artillery sight. Notice how most of the beveled glass fell inward—whoever pried the brass mortise lock braced the pane with a gloved palm so it wouldn't echo upstairs.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Keen forensic analysis at close range, measured and perceptive",
            speakingRate: 0.99,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "inspect_velvet_plaque",
          text: "Read the engraved brass museum plaque beneath the empty velvet mount.",
          playerLine: {
            lineId: "act1_parlor_case_002",
            speakerId: "sleuth",
            text: "Let's read the curator plate screwed into the velvet mount.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Focused, leaning closer to read tarnished brass engraving",
              speakingRate: 1.01,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "curious",
            },
          },
          effects: {
            unlockClues: ["clue_smashed_case_plaque"],
            sfxCue: "sfx_notebook_pencil_jot",
          },
          nextNodeId: "case_plaque_key_letter",
        },
        {
          choiceId: "inspect_glint_by_baseboard",
          text: "Check the silver glint wedged under the redwood baseboard beside the glass.",
          condition: {
            forbiddenFlags: ["found_trident_cufflink"],
          },
          playerLine: {
            lineId: "act1_parlor_case_003",
            speakerId: "sleuth",
            text: "{{protagonist.catchphrases.clueFound}} Something metallic rolled right against the heart-pine molding.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt:
                "Spark of classic sleuth discovery, slight intake of breath before 'look at that'",
              speakingRate: 1.02,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "curious",
            },
          },
          effects: {
            setFlags: ["found_trident_cufflink"],
            grantItems: ["item_silver_trident_cufflink"],
            unlockClues: ["clue_smashed_case_plaque", "clue_trident_cufflink_crest"],
            sfxCue: "sfx_notebook_pencil_jot",
          },
          nextNodeId: "case_recover_trident_cufflink",
        },
        {
          choiceId: "step_back_from_case",
          text: "Step back from the smashed display case for now.",
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    case_plaque_key_letter: {
      nodeId: "case_plaque_key_letter",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_parlor_case_004",
          speakerId: "sleuth",
          text: "'Ten-Inch Columbiad Brass Quadrant & Azimuth Sight — Fort Point & Alcatraz Harbor Defense, 1864. Union Signal Corps Index Key: Letter G.' That letter 'G' wasn't part of the gun sight—it's an offset key for a Civil War Myer Wig-Wag cipher disc!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Reading historic brass inscription aloud, then brightening as the cipher connection clicks",
            speakingRate: 1.0,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "case_closeup_hub",
    },

    case_recover_trident_cufflink: {
      nodeId: "case_recover_trident_cufflink",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_parlor_case_005",
          speakerId: "sleuth",
          text: "A heavy sterling silver cufflink—and the toggle clasp isn't even bent. It's stamped with crossed twin tridents over a harbor wave crest and '1998 Jubilee.' Somebody inside this house ought to recognize a San Francisco waterfront emblem like this.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Turning a piece of physical evidence in the light, suspicious that the clasp isn't broken",
            speakingRate: 0.99,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "suspicious",
          },
        },
      ],
      autoAdvanceToNodeId: "case_closeup_hub",
    },
  },
};
