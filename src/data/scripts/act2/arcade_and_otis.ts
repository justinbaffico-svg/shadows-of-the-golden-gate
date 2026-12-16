import type { DialogueTree } from "../../../contracts/index.js";

/**
 * Act II — Wharf Penny Arcade (`zone_3c_penny_arcade`), Cable Car Turnaround (`zone_3a_cable_turnaround`),
 * and Underground Cable Sheave Vault (`zone_3e_cable_sheave_vault`).
 *
 * Covers:
 * 1. First eerie encounter with the hacked 1907 Cliff House automaton *"The Golden Gate Oracle"*
 *    (`automaton_oracle`, `oracle_automaton_cloned_eleanor`) + `{{suspects.suspect_cable.fullName}}`
 *    stomping over with his grease rag (`docs/04` Scene 5, `act2_penny_arcade_haunted_oracle`).
 * 2. Multi-hub dialogues with `{{suspects.suspect_cable.fullName}}` (`suspect_cable`) at the
 *    Powell-Hyde Cable Car Turnaround (`act2_puzzle_03_cable_bell_rhythm`) and post-wiretap confrontation.
 * 3. Underground 600V Substation & Gold Rush Tidal Slip investigation (`act2_puzzle_02_substation_sheave`).
 */

export const ACT2_PENNY_ARCADE_ORACLE_TREE: DialogueTree = {
  treeId: "act2_penny_arcade_oracle_and_otis",
  act: 2,
  era: "2026",
  zoneId: "zone_3c_penny_arcade",
  primarySpeakerId: "automaton_oracle",
  entryNodeId: "oracle_arcade_entry",
  nodes: {
    oracle_arcade_entry: {
      nodeId: "oracle_arcade_entry",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_oracle_001",
          speakerId: "sleuth",
          text: "Hold on... brass plate on this mahogany booth reads 'SUTRO CLIFF HOUSE ARCADE — THE GOLDEN GATE ORACLE, 1907.' That's the exact machine from the scorched Presidio archive scans.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Hushed fascination over distant calliope music, stepping closer to beveled glass",
            speakingRate: 0.98,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "oracle_step_up_first_time",
          text: "Step up to the beveled glass before inserting a Wharf silver quarter.",
          playerLine: {
            lineId: "act2_oracle_002",
            speakerId: "sleuth",
            text: "Wait—I haven't even dropped a quarter in the slot. Why did her porcelain head just move?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Sudden chill, voice dropping to a startled whisper",
              speakingRate: 1.03,
              roomImpulseReverb: "penny_arcade_wooden_hall",
              sfxCueBefore: "sfx_oracle_servo_whir",
              portraitEmotion: "eerie",
            },
          },
          condition: {
            forbiddenFlags: ["witnessed_oracle_cloned_voice"],
          },
          nextNodeId: "oracle_cloned_voice_warning",
        },
        {
          choiceId: "oracle_return_to_otis_hub",
          text: "Check back in with {{suspects.suspect_cable.fullName}} beside the fortune-teller cabinet.",
          playerLine: {
            lineId: "act2_oracle_003",
            speakerId: "sleuth",
            text: "{{suspects.suspect_cable.firstName}}, got another minute by the Oracle cabinet?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Friendly, conspiratorial check-in inside the wooden arcade hall",
              speakingRate: 1.0,
              roomImpulseReverb: "penny_arcade_wooden_hall",
              portraitEmotion: "curious",
            },
          },
          condition: {
            requiredFlags: ["witnessed_oracle_cloned_voice"],
          },
          nextNodeId: "otis_arcade_hub",
        },
        {
          choiceId: "oracle_step_back_exit",
          text: "Step back from the mahogany booth for now.",
          playerLine: {
            lineId: "act2_oracle_004",
            speakerId: "sleuth",
            text: "I'll come back to this cabinet in a moment.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Thoughtful, stepping back across wooden floorboards",
              speakingRate: 1.0,
              roomImpulseReverb: "penny_arcade_wooden_hall",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    oracle_cloned_voice_warning: {
      nodeId: "oracle_cloned_voice_warning",
      kind: "cinematic",
      onEnterEffects: {
        setFlags: ["witnessed_oracle_cloned_voice", "met_otis_kowalski"],
        unlockClues: ["clue_automaton_cloned_voice_warning"],
        sfxCue: "sfx_oracle_servo_whir",
      },
      lines: [
        {
          lineId: "act2_oracle_005",
          speakerId: "automaton_oracle",
          text: "Curiosity burned the Cliff House once, {{protagonist.firstName}}... Catch the next {{seriesEasterEggs.autonomousTaxiBrand}} back to the airport—before the tide comes in.",
          voiceMeta: {
            googleVoicePreset: "oracle_automaton_cloned_eleanor",
            stylePrompt:
              "Chilling neural-vocoder clone of a cultured patrician alto piped through a dusty 1907 brass horn; unnatural micro-pause before her name",
            speakingRate: 0.9,
            pitchSemitones: -0.6,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            sfxCueBefore: "sfx_oracle_servo_whir",
            portraitEmotion: "eerie",
          },
        },
        {
          lineId: "act2_oracle_006",
          speakerId: "automaton_oracle",
          text: "Leave Colonel Silas {{hostClient.lastName}}'s rings to the fog... or the Gate will close behind you, too.",
          voiceMeta: {
            googleVoicePreset: "oracle_automaton_cloned_eleanor",
            stylePrompt:
              "Hollow, unblinking synthetic calm with a faint metallic phase-shimmer on 'close behind you, too' before the wooden jaw clicks shut",
            speakingRate: 0.88,
            pitchSemitones: -1.1,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            sfxCueAfter: "sfx_oracle_servo_whir",
            portraitEmotion: "eerie",
          },
        },
        {
          lineId: "act2_oracle_007",
          speakerId: "suspect_cable",
          text: "See?! Did you just hear that?! Thing gave two Des Moines tourists heart palpitations yesterday! Forty years in the Cliff House basement that lady ran on pure 1907 brass cams and honest grease—now some 'Cerebral Valley' hoodie rat hot-glues a blinking microchip behind her left eyeball!",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt:
              "Salty old-school San Francisco cable-car gripman stomping over with a grease rag, gravelly outrage echoing off wooden arcade rafters",
            speakingRate: 1.05,
            pitchSemitones: -0.4,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            sfxCueBefore: "sfx_floorboard_creak_02",
            portraitEmotion: "flustered",
          },
        },
      ],
      autoAdvanceToNodeId: "otis_arcade_hub",
    },

    otis_arcade_hub: {
      nodeId: "otis_arcade_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act2_oracle_008",
          speakerId: "suspect_cable",
          text: "Name's {{suspects.suspect_cable.fullName}}. Thirty-two years pulling grip levers on the Powell-Hyde line, and ten years keeping these 1900s Cliff House beauties oiled—until the microchips invaded. What do you make of that racket, kid?",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Gravelly San Francisco lifer wiping brass polish off his knuckles, gruffly curious",
            speakingRate: 0.98,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "neutral",
          },
        },
      ],
      choices: [
        {
          choiceId: "arcade_explain_voice_clone",
          text: "That wasn't a ghost, {{suspects.suspect_cable.firstName}}—that was a real-time AI voice clone of Professor {{hostClient.lastName}}.",
          playerLine: {
            lineId: "act2_oracle_009",
            speakerId: "sleuth",
            text: "That wasn't a ghost, {{suspects.suspect_cable.firstName}}—that was a real-time AI voice clone of {{hostClient.fullName}}, triggered by a pinhole face-tracking camera.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Crisp, analytical deduction cutting through the spooky atmosphere",
              speakingRate: 1.02,
              roomImpulseReverb: "penny_arcade_wooden_hall",
              portraitEmotion: "determined",
            },
          },
          nextNodeId: "otis_arcade_ai_rant",
        },
        {
          choiceId: "arcade_request_hex_key",
          text: "Let me under the cabinet apron. Whoever wired an AI camera into a 1907 Cliff House machine is guarding something inside it.",
          playerLine: {
            lineId: "act2_oracle_010",
            speakerId: "sleuth",
            text: "Let me under the cabinet apron. Whoever wired an AI camera into a 1907 Cliff House machine is guarding something hidden inside it.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Persuasive, respectful of antique clockwork",
              speakingRate: 1.0,
              roomImpulseReverb: "penny_arcade_wooden_hall",
              portraitEmotion: "determined",
            },
          },
          condition: {
            forbiddenFlags: ["solved_puzzle_18_hacked_oracle"],
          },
          nextNodeId: "otis_grants_cabinet_hex_key",
        },
        {
          choiceId: "arcade_ask_1907_fire_survival",
          text: "Ask how 'The Golden Gate Oracle' survived the September 1907 Cliff House fire.",
          playerLine: {
            lineId: "act2_oracle_011",
            speakerId: "sleuth",
            text: "Presidio scans show an electrical drafter named {{throwbackProtagonist.fullName}} worked on this exact cabinet on September 6, 1907—the night before the Victorian Cliff House burned down. How did it survive?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Curious historian tone, watching his eyes at the mention of 1907",
              speakingRate: 0.99,
              roomImpulseReverb: "penny_arcade_wooden_hall",
              portraitEmotion: "curious",
            },
          },
          condition: {
            requiredClues: ["clue_scorched_1907_archive_scans"],
          },
          nextNodeId: "otis_1907_history_branch",
        },
        {
          choiceId: "arcade_inspect_apron_with_hex_key",
          text: "Peek inside the Oracle's lower maintenance apron with {{suspects.suspect_cable.firstName}}'s hex key.",
          playerLine: {
            lineId: "act2_oracle_012",
            speakerId: "sleuth",
            text: "Let's crack the lower maintenance apron a quarter-inch with your hex key and see what we're up against.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Focused, careful mechanical inspection",
              speakingRate: 1.0,
              roomImpulseReverb: "penny_arcade_wooden_hall",
              sfxCueBefore: "sfx_brass_key_unlock",
              portraitEmotion: "curious",
            },
          },
          condition: {
            requiredItems: ["item_otis_cabinet_hex_key"],
          },
          nextNodeId: "otis_apron_recon_branch",
        },
        {
          choiceId: "arcade_polite_signoff",
          text: "I'll leave the old clockwork in peace for now—see you out on the Wharf, {{suspects.suspect_cable.firstName}}.",
          playerLine: {
            lineId: "act2_oracle_013",
            speakerId: "sleuth",
            text: "I'll leave the clockwork in peace for now. Catch you up by the turnaround, {{suspects.suspect_cable.firstName}}.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Warm, polite detective sign-off with an appreciative nod toward the vintage brasswork",
              speakingRate: 1.0,
              roomImpulseReverb: "penny_arcade_wooden_hall",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    otis_arcade_ai_rant: {
      nodeId: "otis_arcade_ai_rant",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_oracle_014",
          speakerId: "suspect_cable",
          text: "Speak English, kid! I know cast iron, 600-volt cable relays, and brass escapements—not whatever haunted toaster code these Marina tech founders are cooking up!",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Blustery, classic curmudgeon rant echoing off arcade rafters",
            speakingRate: 1.04,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act2_oracle_015",
          speakerId: "suspect_cable",
          text: "Two nights ago I caught someone in a tailored blazer poking around the back of Pier 45 after closing, smelling like expensive matcha and ozone. Next morning, three Cliff House cabinets are whispering riddles AND my Powell-Hyde cable car substation starts throwing phantom voltage spikes!",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Suspicious grumble, tapping his wrench handle against his palm",
            speakingRate: 1.0,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "suspicious",
          },
        },
      ],
      autoAdvanceToNodeId: "otis_arcade_hub",
    },

    otis_grants_cabinet_hex_key: {
      nodeId: "otis_grants_cabinet_hex_key",
      kind: "exchange",
      onEnterEffects: {
        grantItems: ["item_otis_cabinet_hex_key"],
        sfxCue: "sfx_brass_key_unlock",
      },
      lines: [
        {
          lineId: "act2_oracle_016",
          speakerId: "suspect_cable",
          text: "Take my hex key—just don't strip the 1907 worm-gears! And if you find a microchip in there, toss it in the crab boiler for me.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Gruff generosity, handing over a prized vintage brass tool",
            speakingRate: 1.0,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            sfxCueBefore: "sfx_brass_key_unlock",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act2_oracle_017",
          speakerId: "suspect_cable",
          text: "Fair warning, though: whoever rigged that board wired an electric solenoid latch onto the inner 5-cam brass vault. Every time that pinhole lens spots a face—or gets fed a wrong voice prompt—it snaps the deadbolt tighter. Plus, I've got a stalled cable car up at the Aquatic Park turntable pulling weird current right now if you want to see where they're stealing their juice.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Matter-of-fact mechanical briefing, pointing thumb toward Hyde Street",
            speakingRate: 0.99,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "otis_arcade_hub",
    },

    otis_1907_history_branch: {
      nodeId: "otis_1907_history_branch",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_oracle_018",
          speakerId: "suspect_cable",
          text: "...Where'd you hear {{throwbackProtagonist.fullName}}'s name? Not many folks left in San Francisco remember who drew the Sutro switchboards.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Sudden quiet respect and guarded family memory, slower pace",
            speakingRate: 0.91,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "defensive",
          },
        },
        {
          lineId: "act2_oracle_019",
          speakerId: "suspect_cable",
          text: "Cliff House was closed for rewiring that first week of September 1907. Dawn of the seventh, dray movers carted six arcade cabinets up Point Lobos Road two hours before the flue fire took all eight gingerbread stories down into the surf. This Oracle bounced from Playland-at-the-Beach back to the 1970s Musee Mecanique basement, and nobody ever cracked {{throwbackProtagonist.firstName}}'s inner 5-cam housing. Still haven't.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Nostalgic old-SF storytelling with stubborn pride in 1907 craftsmanship",
            speakingRate: 0.96,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "neutral",
          },
        },
      ],
      autoAdvanceToNodeId: "otis_arcade_hub",
    },

    otis_apron_recon_branch: {
      nodeId: "otis_apron_recon_branch",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_oracle_020",
          speakerId: "sleuth",
          text: "Look inside the apron—two centuries of engineering stacked right on top of each other. Up top is a custom neural vision PCB with an 850-nanometer infrared LED ring, and underneath is a five-spindle 1907 brass cam-gear lock.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Intrigued detective inspecting layered clockwork and circuitry",
            speakingRate: 1.0,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            sfxCueBefore: "sfx_oracle_servo_whir",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act2_oracle_021",
          speakerId: "suspect_cable",
          text: "And see that braided coaxial antenna lead snaking down through the pier floorboards? That thing isn't running on wall quarters—it's talking to a hidden radio relay somewhere under my cable car turnaround!",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Aha-moment gruffness, tracing a rogue wire with his flashlight",
            speakingRate: 1.02,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: "otis_arcade_hub",
    },
  },
};

export const ACT2_OTIS_TURNAROUND_TREE: DialogueTree = {
  treeId: "act2_turnaround_otis_and_bell_rig",
  act: 2,
  era: "2026",
  zoneId: "zone_3a_cable_turnaround",
  primarySpeakerId: "suspect_cable",
  entryNodeId: "otis_turnaround_entry",
  nodes: {
    otis_turnaround_entry: {
      nodeId: "otis_turnaround_entry",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_otis_001",
          speakerId: "suspect_cable",
          text: "Mind your toes around the wooden turntable, {{protagonist.firstName}}! Nine-and-a-half-mile-an-hour steel rope hums right under that slot, and between a mysterious 600-volt substation drag and those confounded {{seriesEasterEggs.autonomousTaxiBrand}} robotaxis stalling in the Hyde Street fog, my blood pressure's hitting boiler limit.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Barking over the hum of underground steel haulage cables and bay wind",
            speakingRate: 1.02,
            roomImpulseReverb: "wharf_pier_boardwalk",
            sfxCueBefore: "sfx_cable_car_bell_single",
            portraitEmotion: "flustered",
          },
        },
      ],
      autoAdvanceToNodeId: "otis_turnaround_hub",
    },

    otis_turnaround_hub: {
      nodeId: "otis_turnaround_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act2_otis_002",
          speakerId: "suspect_cable",
          text: "What do you need at the Gripman kiosk, detective? Speak up over the sheave hum.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Leaning on a heavy oak grip-lever trainer rig, gruffly attentive",
            speakingRate: 0.98,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "neutral",
          },
        },
      ],
      choices: [
        {
          choiceId: "otis_ask_substation_hatch",
          text: "Ask why the iron substation manhole hatch is locked and what stalled the Powell-Hyde cable.",
          playerLine: {
            lineId: "act2_otis_003",
            speakerId: "sleuth",
            text: "You mentioned a phantom load on the Powell-Hyde line. Is it coming from that locked iron manhole hatch beside the turntable?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Keen engineering curiosity",
              speakingRate: 1.01,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "otis_substation_explanation",
        },
        {
          choiceId: "otis_offer_coco_fog_crisp_bar",
          text: "Offer {{suspects.suspect_cable.firstName}} the {{seriesEasterEggs.collectibleSnack}} from Pier 43.",
          playerLine: {
            lineId: "act2_otis_004",
            speakerId: "sleuth",
            text: "Rumor down at Pier 43 is a veteran Gripman never turns down a {{seriesEasterEggs.collectibleSnack}} on a foggy shift. Care to split one?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Warm, playful smile offering a classic local treat",
              speakingRate: 1.02,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "amused",
            },
          },
          condition: {
            requiredItems: ["item_coco_fog_crisp_bar"],
            forbiddenFlags: ["shared_crisp_bar_with_otis"],
          },
          nextNodeId: "otis_accepts_crisp_bar",
        },
        {
          choiceId: "otis_start_bell_rhythm_challenge",
          text: "Step up to the cotton bell-cord rig for the SF Cable Car Bell Rhythm Challenge.",
          playerLine: {
            lineId: "act2_otis_005",
            speakerId: "sleuth",
            text: "Put me on the bell cord, {{suspects.suspect_cable.firstName}}. Call out your four Gripman passing signals and let's earn that substation wrench.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Confident, playful determination ready for a rhythm challenge",
              speakingRate: 1.04,
              roomImpulseReverb: "wharf_pier_boardwalk",
              sfxCueBefore: "sfx_cable_car_bell_double",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredFlags: ["shared_crisp_bar_with_otis"],
            forbiddenFlags: ["solved_puzzle_03_cable_bell_rhythm"],
          },
          nextNodeId: "otis_launch_bell_puzzle",
        },
        {
          choiceId: "otis_ask_bell_charm_lore",
          text: "Ask about the watch-bell markings engraved around the {{seriesEasterEggs.collectibleToken}}.",
          playerLine: {
            lineId: "act2_otis_006",
            speakerId: "sleuth",
            text: "This {{seriesEasterEggs.collectibleToken}} you handed me has Roman numerals and ship's watch-bell notches engraved around the rim. What's the story?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Observant, turning a brass charm over in her gloved fingers",
              speakingRate: 1.0,
              roomImpulseReverb: "wharf_pier_boardwalk",
              sfxCueBefore: "sfx_cable_car_bell_single",
              portraitEmotion: "curious",
            },
          },
          condition: {
            requiredFlags: ["solved_puzzle_03_cable_bell_rhythm"],
          },
          nextNodeId: "otis_bell_charm_watch_lore",
        },
        {
          choiceId: "otis_report_lora_wiretap",
          text: "Show {{suspects.suspect_cable.firstName}} the parasitic 915MHz LoRa transceiver pulled from the 600V cable vault.",
          playerLine: {
            lineId: "act2_otis_007",
            speakerId: "sleuth",
            text: "Your hunch was dead-on, {{suspects.suspect_cable.firstName}}. Look what was clamped onto busbar #402-DC down in the sheave vault.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Vindicated, holding out the matte-black radio wiretap",
              speakingRate: 1.01,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredFlags: ["saw_wiretap"],
            requiredClues: ["clue_substation_lora_wiretap"],
            requiredItems: ["item_rogue_lora_transceiver"],
          },
          nextNodeId: "otis_wiretap_confrontation",
        },
        {
          choiceId: "otis_ask_robotaxis_and_alamo_square",
          text: "Ask what he's seen {{seriesEasterEggs.autonomousTaxiBrand}} EVs doing on foggy late-night runs.",
          playerLine: {
            lineId: "act2_otis_008",
            speakerId: "sleuth",
            text: "You spend a lot of late nights maintaining track slots. Do those {{seriesEasterEggs.autonomousTaxiBrand}} cruisers really see through heavy bay fog?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Casual question probing how SF's autonomous fleet operates in fog",
              speakingRate: 1.0,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "otis_robotaxi_lidar_grumble",
        },
        {
          choiceId: "otis_polite_signoff",
          text: "Keep the grip tight, {{suspects.suspect_cable.firstName}}—I'll be back shortly.",
          playerLine: {
            lineId: "act2_otis_009",
            speakerId: "sleuth",
            text: "Keep the cable humming, {{suspects.suspect_cable.firstName}}. I'll check back with you soon.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Warm, upbeat farewell over the steady hum of the Powell-Hyde cable sheaves",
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

    otis_substation_explanation: {
      nodeId: "otis_substation_explanation",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_otis_010",
          speakerId: "suspect_cable",
          text: "Bingo. Twelve feet under our boots sits a pair of cast-iron deflection sheaves hauling an endless inch-and-a-quarter steel cable at 14,500 pounds of tension, alongside a 600-volt DC traction feeder.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Authoritative master mechanic proud of 19th-century San Francisco engineering",
            speakingRate: 0.98,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act2_otis_011",
          speakerId: "suspect_cable",
          text: "My sciatica won't let me climb that iron ladder today, and I don't lend my insulated T-handle substation wrench to tourists who don't know a double-clang bell clearance from a dinner triangle. Plus—my stomach's been growling since five AM.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Wry, gruff hint toward both his favorite snack and his Gripman bell test",
            speakingRate: 0.97,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "amused",
          },
        },
      ],
      autoAdvanceToNodeId: "otis_turnaround_hub",
    },

    otis_accepts_crisp_bar: {
      nodeId: "otis_accepts_crisp_bar",
      kind: "exchange",
      onEnterEffects: {
        consumeItems: ["item_coco_fog_crisp_bar"],
        setFlags: ["shared_crisp_bar_with_otis"],
      },
      lines: [
        {
          lineId: "act2_otis_012",
          speakerId: "suspect_cable",
          text: "Well, I'll be—a genuine {{seriesEasterEggs.collectibleSnack}}! Sea-salt sourdough crunch and dark chocolate... kid, you just moved ahead of ninety percent of City Hall in my book.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Delighted gravelly chuckle, gruff exterior melting immediately",
            speakingRate: 1.01,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act2_otis_013",
          speakerId: "suspect_cable",
          text: "Alright, deal's a deal. Before you touch a 600-volt vault hatch, prove you've got true Gripman wrist rhythm on my trainer bell—short tap for a crisp single ding, hold-and-release for the double clang, ending on the classic Union Square 'Shave and a Haircut' harbor salute!",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Enthusiastic coach demonstrating wrist snap on the bell cord",
            speakingRate: 1.03,
            roomImpulseReverb: "wharf_pier_boardwalk",
            sfxCueAfter: "sfx_cable_car_bell_double",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "otis_turnaround_hub",
    },

    otis_launch_bell_puzzle: {
      nodeId: "otis_launch_bell_puzzle",
      kind: "exchange",
      onEnterEffects: {
        triggerPuzzleId: "puzzle_03_cable_car_bell_rhythm",
        sfxCue: "sfx_cable_car_bell_single",
      },
      lines: [
        {
          lineId: "act2_otis_014",
          speakerId: "suspect_cable",
          text: "Eyes on the brass pendulum, ears on the cadence! Nail all four passing signals, and my insulated substation wrench—plus a champion's {{seriesEasterEggs.collectibleToken}}—are yours. And remember down below: isolate the feeder relays BEFORE you pull the main 600-volt knife switch!",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Energetic contest-judge bark followed by a dead-serious high-voltage safety warning",
            speakingRate: 1.03,
            roomImpulseReverb: "wharf_pier_boardwalk",
            sfxCueBefore: "sfx_cable_car_bell_single",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },

    otis_bell_charm_watch_lore: {
      nodeId: "otis_bell_charm_watch_lore",
      kind: "exchange",
      onEnterEffects: {
        setFlags: ["passage_3e_wharf_sheave_vault_open"],
        grantItems: ["item_otis_substation_wrench", "item_brass_bell_charm"],
      },
      lines: [
        {
          lineId: "act2_otis_015",
          speakerId: "suspect_cable",
          text: "Old waterfront Gripman tradition! Half the original 1880s cable-car gripmen were retired Gold Rush clipper sailors. On a four-hour ship's watch, every half-hour strikes one bell—so Six Bells of the Middle Watch is three AM, Four Bells of the Forenoon is ten AM. Hang onto that {{seriesEasterEggs.collectibleToken}}; nautical locks around this port still speak bell-time.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Warm, lore-rich San Francisco maritime pride",
            speakingRate: 0.97,
            roomImpulseReverb: "wharf_pier_boardwalk",
            sfxCueBefore: "sfx_cable_car_bell_single",
            portraitEmotion: "amused",
          },
        },
      ],
      autoAdvanceToNodeId: "otis_turnaround_hub",
    },

    otis_wiretap_confrontation: {
      nodeId: "otis_wiretap_confrontation",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_otis_016",
          speakerId: "suspect_cable",
          text: "Son of a sea biscuit—spliced straight onto my #402-DC traction bus! Look at the stencil on the heat-sink: 915-megahertz LoRa mesh relay, encrypted uplink. Somebody turned city cable-car power into a pirate cell tower feeding those Penny Arcade automatons!",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Explosive mechanical indignation, squinting at the matte-black transceiver",
            speakingRate: 1.05,
            roomImpulseReverb: "wharf_pier_boardwalk",
            sfxCueBefore: "sfx_electric_arc_buzz",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act2_otis_017",
          speakerId: "sleuth",
          text: "And the vault doesn't end at the concrete wall—there's an 1850s tidal boat slip under Pier 43 with a rope ladder leading up to a trapdoor beneath {{suspects.suspect_wharf.lastName}}'s chandlery.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Low, conspiratorial observation",
            speakingRate: 1.0,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act2_otis_018",
          speakerId: "suspect_cable",
          text: "Old Shanghaiing slip from the Barbary Coast days! {{suspects.suspect_wharf.firstName}} uses that harbor fog-bell code at night when crab boats drop off private manifests—but mark my words, kid, {{suspects.suspect_wharf.firstName}} couldn't solder a neural mesh transceiver if his life depended on it. That hardware smells like Marina venture money.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Gruff fairness—distinguishing old-school Wharf secrets from high-tech Marina sabotage",
            speakingRate: 0.99,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "otis_turnaround_hub",
    },

    otis_robotaxi_lidar_grumble: {
      nodeId: "otis_robotaxi_lidar_grumble",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_otis_019",
          speakerId: "suspect_cable",
          text: "Oh, they see through fog alright! Those spinning hockey-puck domes on top of every {{seriesEasterEggs.autonomousTaxiBrand}} roof shoot invisible infrared laser beams three hundred and sixty degrees—even when pea-soup mist blinds regular street cameras. Annoying as heck on the rails, though I reckon a lawyer with a subpoena could pull a mighty interesting 3D replay out of 'em.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Grudging respect for laser engineering mixed with classic driver grumbling",
            speakingRate: 1.0,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "amused",
          },
        },
      ],
      autoAdvanceToNodeId: "otis_turnaround_hub",
    },
  },
};

export const ACT2_SUBSTATION_VAULT_TREE: DialogueTree = {
  treeId: "act2_substation_sheave_vault_investigation",
  act: 2,
  era: "2026",
  zoneId: "zone_3e_cable_sheave_vault",
  primarySpeakerId: "sleuth",
  entryNodeId: "vault_entry_assessment",
  nodes: {
    vault_entry_assessment: {
      nodeId: "vault_entry_assessment",
      kind: "hub",
      lines: [
        {
          lineId: "act2_vault_001",
          speakerId: "sleuth",
          text: "Twelve-foot cast-iron sheaves spinning inches from a live 600-volt DC traction busbar—and the bay tide is lapping right against the back pilings. Better tread carefully.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Focused sleuth monologue echoing inside a cavernous underground machinery vault",
            speakingRate: 0.98,
            roomImpulseReverb: "underground_cable_vault",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "vault_engage_sheave_puzzle",
          text: "Inspect the 600V relay rack and hydraulic cable tensioner with {{suspects.suspect_cable.firstName}}'s insulated wrench.",
          playerLine: {
            lineId: "act2_vault_002",
            speakerId: "sleuth",
            text: "Wire tags #402-DC and #118-GND... If I drop the auxiliary feeder load to zero before opening the main knife disconnect, I can re-tension the haulage rope to 14,500 pounds safely.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Methodical electrical deduction over low metallic rumble",
              speakingRate: 0.99,
              roomImpulseReverb: "underground_cable_vault",
              sfxCueBefore: "sfx_electric_arc_buzz",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredItems: ["item_otis_substation_wrench"],
            forbiddenFlags: ["solved_puzzle_02_substation_sheave"],
          },
          effects: {
            triggerPuzzleId: "puzzle_02_substation_sheave_tensioner",
            sfxCue: "sfx_knife_switch_clunk",
          },
          nextNodeId: null,
        },
        {
          choiceId: "vault_inspect_lora_and_slip",
          text: "Examine the rogue LoRa mesh tap and the Gold Rush rowboat slip behind the sheaves.",
          playerLine: {
            lineId: "act2_vault_003",
            speakerId: "sleuth",
            text: "{{protagonist.catchphrases.clueFound}} Look what was hidden behind the de-energized busbar—and where those wet pilings lead.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Quiet triumph upon uncovering hidden sabotage hardware",
              speakingRate: 1.0,
              roomImpulseReverb: "underground_cable_vault",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredFlags: ["solved_puzzle_02_substation_sheave"],
          },
          nextNodeId: "vault_post_puzzle_discovery",
        },
        {
          choiceId: "vault_step_away",
          text: "Step back toward the iron manhole ladder.",
          playerLine: {
            lineId: "act2_vault_004",
            speakerId: "sleuth",
            text: "Better keep my sleeves clear of those idler pulleys.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Cautious, stepping back onto the dry iron grate",
              speakingRate: 1.0,
              roomImpulseReverb: "underground_cable_vault",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    vault_post_puzzle_discovery: {
      nodeId: "vault_post_puzzle_discovery",
      kind: "monologue",
      onEnterEffects: {
        setFlags: ["saw_wiretap"],
        grantItems: ["item_rogue_lora_transceiver", "item_pier43_fog_bell_mallet"],
        unlockClues: ["clue_substation_lora_wiretap"],
      },
      lines: [
        {
          lineId: "act2_vault_005",
          speakerId: "sleuth",
          text: "A matte-black 915-megahertz LoRa transceiver siphoning traction power to network the Penny Arcade cabinets—and its directional antenna points straight west toward the Marina.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Crisp forensic observation inside damp concrete vault",
            speakingRate: 1.0,
            roomImpulseReverb: "underground_cable_vault",
            sfxCueBefore: "sfx_notebook_pencil_jot",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act2_vault_006",
          speakerId: "sleuth",
          text: "And right beside this Gold Rush rowboat mooring sits a leather-wrapped bronze fog-bell striker—directly beneath a bolted trapdoor under {{suspects.suspect_wharf.lastName}}'s chandlery office. That mallet could come in very handy after dark.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Classic sleuth filing away a clever nighttime snoop plan",
            speakingRate: 0.99,
            roomImpulseReverb: "underground_cable_vault",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: "vault_entry_assessment",
    },
  },
};
