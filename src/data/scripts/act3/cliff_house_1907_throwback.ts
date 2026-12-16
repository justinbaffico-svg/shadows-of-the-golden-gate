import type { DialogueTree } from "../../../contracts/index.js";

/**
 * Act III — Part 2 (Playable September 6, 1907 Victorian Cliff House Throwback):
 * Voiced entirely as `{{throwbackProtagonist.fullName}}` (`sleuth_1907`, `ada_1907_victorian_mezzo`)
 * across the 8-story Victorian Gingerbread Cliff House hours before the September 7, 1907 fire:
 * - `zone_5b1_1907_ocean_parlor` (Grand Gaslit Ocean Parlor & Sutro Mechanical Arcade Promenade)
 * - `zone_5b3_1907_edison_dynamo` (Lower Cliffside Edison Dynamo & Pneumatics Gallery)
 * - `zone_5b2_1907_camera_obscura` (Eighth-Story Turret Camera Obscura)
 *
 * Aligns 1:1 with `src/data/story-dag.json` isolation region `throwback_1907`:
 * - `act3_enter_1907_throwback`
 * - `act3_1907_puzzle_04_edison_dynamo`
 * - `act3_1907_puzzle_11_camera_obscura`
 * - `act3_exit_1907_to_present`
 */

export const ACT3_1907_PARLOR_ARRIVAL_TREE: DialogueTree = {
  treeId: "act3_1907_parlor_arrival_and_plan",
  act: 3,
  era: "1907",
  zoneId: "zone_5b1_1907_ocean_parlor",
  primarySpeakerId: "sleuth_1907",
  entryNodeId: "parlor_1907_title_monologue",
  nodes: {
    parlor_1907_title_monologue: {
      nodeId: "parlor_1907_title_monologue",
      kind: "monologue",
      lines: [
        {
          lineId: "act3_1907_parlor_001",
          speakerId: "sleuth_1907",
          text: "Eleven o'clock on September sixth—the rewiring crew left both Edison dynamos idling in the lower gallery, smell of hot pitch in the flue, and Barbary Ring thugs already prying at the ocean shutters.",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt:
              "Poised 1907 early-electrical pioneer speaking in hushed, steel-nerved urgency over lashing rain and rattling shutters",
            speakingRate: 0.99,
            roomImpulseReverb: "cliff_house_1907_parlor",
            sfxCueBefore: "sfx_locked_latch_rattle",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act3_1907_parlor_002",
          speakerId: "sleuth_1907",
          text: "Before I slip out through Mr. Sutro's sea-cave tunnel, I must read Captain Forsyth's cutter signal through the Eighth-Story Camera Obscura—and seal Colonel Silas {{hostClient.lastName}}'s Sea-Cliff Ring inside 'The Golden Gate Oracle' before the dawn wagons roll!",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt:
              "Crisp, articulate Edwardian engineering poise racing a ticking storm clock, gaslight flickering across redwood scaffolding",
            speakingRate: 1.01,
            roomImpulseReverb: "cliff_house_1907_parlor",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "parlor_1907_tactical_hub",
    },

    parlor_1907_tactical_hub: {
      nodeId: "parlor_1907_tactical_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act3_1907_parlor_003",
          speakerId: "sleuth_1907",
          text: "The oak storm-bar on the west veranda will hold those hired crowbars for twenty minutes, no longer. Every circuit in this chateau has to answer to me first.",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt: "Composed Victorian engineer taking command of her workshop under siege",
            speakingRate: 0.98,
            roomImpulseReverb: "cliff_house_1907_parlor",
            portraitEmotion: "determined",
          },
        },
      ],
      choices: [
        {
          choiceId: "choice_1907_check_scaffolding_brushes",
          text: "Check the electrical renovation scaffolding for spare carbon commutator brushes.",
          playerLine: {
            lineId: "act3_1907_parlor_004",
            speakerId: "sleuth_1907",
            text: "Foreman Grady left the copper-plated carbon brushes on the scaffold trestle when the squall blew in.",
            voiceMeta: {
              googleVoicePreset: "ada_1907_victorian_mezzo",
              stylePrompt: "Observant, briskly inspecting wooden scaffolding",
              speakingRate: 1.0,
              roomImpulseReverb: "cliff_house_1907_parlor",
              sfxCueBefore: "sfx_floorboard_creak_02",
              portraitEmotion: "curious",
            },
          },
          effects: {
            grantItems: ["item_1907_commutator_brush_set"],
          },
          nextNodeId: "parlor_1907_brushes_checked",
        },
        {
          choiceId: "choice_1907_inspect_arcade_promenade",
          text: "Inspect 'The Golden Gate Oracle' and the dawn mover's crates along the Sutro Arcade Gallery.",
          playerLine: {
            lineId: "act3_1907_parlor_005",
            speakerId: "sleuth_1907",
            text: "Let me examine the Sutro Mechanical Arcade Promenade and make certain the Oracle's mahogany cabinet is tagged for the first dray wagon.",
            voiceMeta: {
              googleVoicePreset: "ada_1907_victorian_mezzo",
              stylePrompt: "Measured, calculating safe passage for a priceless artifact",
              speakingRate: 0.99,
              roomImpulseReverb: "cliff_house_1907_parlor",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "parlor_1907_arcade_survey",
        },
        {
          choiceId: "choice_1907_listen_at_barricaded_shutters",
          text: "Listen at the rain-lashed ocean parlor shutters.",
          playerLine: {
            lineId: "act3_1907_parlor_006",
            speakerId: "sleuth_1907",
            text: "Quiet—someone just whistled from the carriage sweep above the terrace.",
            voiceMeta: {
              googleVoicePreset: "ada_1907_victorian_mezzo",
              stylePrompt: "Low, tense whisper near rattling stained-glass shutters",
              speakingRate: 0.96,
              roomImpulseReverb: "cliff_house_1907_parlor",
              sfxCueBefore: "sfx_locked_latch_rattle",
              portraitEmotion: "suspicious",
            },
          },
          nextNodeId: "parlor_1907_syndicate_at_shutters",
        },
        {
          choiceId: "choice_1907_proceed_into_chateau",
          text: "Step away from the parlor scaffolding and move toward the lower dynamo stair.",
          playerLine: {
            lineId: "act3_1907_parlor_007",
            speakerId: "sleuth_1907",
            text: "Down to the cliffside Edison gallery first—without a balanced 115-volt bus, the turret lens hoist won't budge an inch.",
            voiceMeta: {
              googleVoicePreset: "ada_1907_victorian_mezzo",
              stylePrompt: "Decisive Victorian mezzo, gathering her leather drafting satchel",
              speakingRate: 1.01,
              roomImpulseReverb: "cliff_house_1907_parlor",
              portraitEmotion: "determined",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    parlor_1907_brushes_checked: {
      nodeId: "parlor_1907_brushes_checked",
      kind: "exchange",
      lines: [
        {
          lineId: "act3_1907_parlor_008",
          speakerId: "sleuth_1907",
          text: "Here they are—fresh copper-plated carbon commutator brushes and the brass switchgear key. Dynamo Number Two has been spitting blue sparks ever since the lightning hit Point Lobos.",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt: "Practiced electrical intuition, tucking precision brushes into her kit",
            speakingRate: 1.0,
            roomImpulseReverb: "cliff_house_1907_parlor",
            portraitEmotion: "neutral",
          },
        },
        {
          lineId: "act3_1907_parlor_009",
          speakerId: "sleuth_1907",
          text: "My junior wire-apprentice, young Magda {{suspects.suspect_cable.lastName}}, oiled the pneumatic lens tube before I sent her safely home on the last steam tram. Now it's up to me to steady the generators.",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt: "Warm fondness for her young apprentice amid mounting storm danger",
            speakingRate: 0.98,
            roomImpulseReverb: "cliff_house_1907_parlor",
            portraitEmotion: "amused",
          },
        },
      ],
      autoAdvanceToNodeId: "parlor_1907_tactical_hub",
    },

    parlor_1907_arcade_survey: {
      nodeId: "parlor_1907_arcade_survey",
      kind: "exchange",
      lines: [
        {
          lineId: "act3_1907_parlor_010",
          speakerId: "sleuth_1907",
          text: "Even half-crated under drop cloths, the Sutro Mechanical Arcade Gallery is a marvel—penny calliopes, clockwork regattas, and right at the center, my custom-wired fortune teller: 'The Golden Gate Oracle.'",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt: "Quiet pride in her intricate brass clockwork craftsmanship",
            speakingRate: 0.99,
            roomImpulseReverb: "cliff_house_1907_parlor",
            sfxCueBefore: "sfx_oracle_servo_whir",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act3_1907_parlor_011",
          speakerId: "sleuth_1907",
          text: "Behind her beveled glass apron sits a five-spindle prime-tooth cam lock. Once the offshore revenue cutter flashes tonight's cipher sequence into the Camera Obscura, I can lock the Sea-Cliff Ring inside her escapement—and the Barbary Ring will let a 'harmless carnival toy' roll right past them at daybreak!",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt: "Clever, audacious strategist relishing outsmarting waterfront thieves",
            speakingRate: 1.01,
            roomImpulseReverb: "cliff_house_1907_parlor",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "parlor_1907_tactical_hub",
    },

    parlor_1907_syndicate_at_shutters: {
      nodeId: "parlor_1907_syndicate_at_shutters",
      kind: "exchange",
      lines: [
        {
          lineId: "act3_1907_parlor_012",
          speakerId: "sleuth_1907",
          text: "Three lanterns moving along the north porte-cochere—and they smell of coal oil and turpentine! Since last year's earthquake fire, half the waterfront syndicates settle old scores with a struck match when they can't crack a safe.",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt: "Chilled realization foreshortening tomorrow's historic Cliff House fire",
            speakingRate: 1.02,
            roomImpulseReverb: "cliff_house_1907_parlor",
            sfxCueBefore: "sfx_locked_latch_rattle",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act3_1907_parlor_013",
          speakerId: "sleuth_1907",
          text: "If those men set this timber palace ablaze, nothing left in the office safe will survive. All the more reason the ring goes into the downtown-bound automaton—and my stereoscope diary goes into the solid basalt sea-cave!",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt:
              "Poised, urgent early-electrical pioneer—steely pause after 'survive', crisp decisive momentum on 'solid basalt sea-cave!'",
            speakingRate: 1.03,
            roomImpulseReverb: "cliff_house_1907_parlor",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "parlor_1907_tactical_hub",
    },
  },
};

export const ACT3_1907_EDISON_DYNAMO_TREE: DialogueTree = {
  treeId: "act3_1907_edison_dynamo_gallery",
  act: 3,
  era: "1907",
  zoneId: "zone_5b3_1907_edison_dynamo",
  primarySpeakerId: "sleuth_1907",
  entryNodeId: "dynamo_1907_hub",
  nodes: {
    dynamo_1907_hub: {
      nodeId: "dynamo_1907_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act3_1907_dynamo_001",
          speakerId: "sleuth_1907",
          text: "Hear that uneven whine off the brass flywheels? Every time lightning lashes the cliffside feeder, the upstairs arc lamps surge and pull Dynamo B ten volts out of phase with Dynamo A.",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt: "Focused 1907 electrical engineer diagnosing live DC machinery in a brick vault",
            speakingRate: 1.0,
            roomImpulseReverb: "victorian_brick_cellar",
            sfxCueBefore: "sfx_electric_arc_buzz",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "choice_1907_seat_brushes_and_balance",
          text: "Seat the carbon commutator brushes and balance both Edison DC dynamos at 115 Volts.",
          playerLine: {
            lineId: "act3_1907_dynamo_002",
            speakerId: "sleuth_1907",
            text: "First isolate the brush rig, seat the fresh copper-carbon blocks, then trim the field rheostats and steam governors until both Weston needles hold steady on 115 volts.",
            voiceMeta: {
              googleVoicePreset: "ada_1907_victorian_mezzo",
              stylePrompt: "Precise, authoritative hands-on engineering cadence",
              speakingRate: 1.0,
              roomImpulseReverb: "victorian_brick_cellar",
              sfxCueBefore: "sfx_knife_switch_clunk",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredFlags: ["era_is_1907"],
            requiredItems: ["item_1907_commutator_brush_set"],
            forbiddenFlags: ["solved_puzzle_04_1907_edison_dynamo"],
          },
          effects: {
            triggerPuzzleId: "puzzle_04_1907_edison_dynamo_balancer",
            sfxCue: "sfx_knife_switch_clunk",
          },
          nextNodeId: "dynamo_1907_puzzle_engage",
        },
        {
          choiceId: "choice_1907_retrieve_hoisted_meniscus_lens",
          text: "Verify the pneumatic turret hoist delivery and take the ground meniscus lens.",
          playerLine: {
            lineId: "act3_1907_dynamo_003",
            speakerId: "sleuth_1907",
            text: "Both generators humming in sweet parallel harmony—and the pneumatic carrier just delivered the brass-rimmed meniscus lens from the lower optical vault!",
            voiceMeta: {
              googleVoicePreset: "ada_1907_victorian_mezzo",
              stylePrompt: "Relieved, brisk satisfaction as the pneumatic carrier arrives with a soft hiss",
              speakingRate: 1.02,
              roomImpulseReverb: "victorian_brick_cellar",
              sfxCueBefore: "sfx_dumbwaiter_pulley_glide",
              portraitEmotion: "amused",
            },
          },
          condition: {
            requiredFlags: ["solved_puzzle_04_1907_edison_dynamo"],
          },
          effects: {
            // The choice takes the lens out of the arrived carrier (or confirms it was already taken).
            grantItems: ["item_1907_meniscus_lens"],
            transitionToZoneId: "zone_5b2_1907_camera_obscura",
          },
          nextNodeId: "dynamo_1907_ascend_to_turret",
        },
        {
          choiceId: "choice_1907_leave_dynamo_room",
          text: "Step back from the marble switchboard.",
          playerLine: {
            lineId: "act3_1907_dynamo_004",
            speakerId: "sleuth_1907",
            text: "Mind the uninsulated copper busbars—115 volts DC bites harder in damp sea air.",
            voiceMeta: {
              googleVoicePreset: "ada_1907_victorian_mezzo",
              stylePrompt: "Wry safety reminder to herself before stepping back",
              speakingRate: 0.99,
              roomImpulseReverb: "victorian_brick_cellar",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    dynamo_1907_puzzle_engage: {
      nodeId: "dynamo_1907_puzzle_engage",
      kind: "monologue",
      lines: [
        {
          lineId: "act3_1907_dynamo_005",
          speakerId: "sleuth_1907",
          text: "Watch the commutator lead angle—zero sparking at the brush line, match the voltages across the marble bridge, and throw the central knife switch clean!",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt: "High-focus electrical concentration over spinning brass flywheels",
            speakingRate: 1.02,
            roomImpulseReverb: "victorian_brick_cellar",
            sfxCueAfter: "sfx_knife_switch_clunk",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },

    dynamo_1907_ascend_to_turret: {
      nodeId: "dynamo_1907_ascend_to_turret",
      kind: "monologue",
      lines: [
        {
          lineId: "act3_1907_dynamo_006",
          speakerId: "sleuth_1907",
          text: "Crown glass unmarked by salt spray. Up the spiral service stair to the Eighth-Story Camera Obscura—Captain Forsyth's revenue cutter won't hold station off Seal Rocks in this gale forever!",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt: "Urgent upward momentum, skirts rustling up narrow wooden stairs",
            speakingRate: 1.03,
            roomImpulseReverb: "victorian_brick_cellar",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT3_1907_CAMERA_OBSCURA_TREE: DialogueTree = {
  treeId: "act3_1907_camera_obscura_tower",
  act: 3,
  era: "1907",
  zoneId: "zone_5b2_1907_camera_obscura",
  primarySpeakerId: "sleuth_1907",
  entryNodeId: "obscura_1907_hub",
  nodes: {
    obscura_1907_hub: {
      nodeId: "obscura_1907_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act3_1907_obscura_001",
          speakerId: "sleuth_1907",
          text: "Two hundred feet above the Pacific inside the eighth-story turret, the wind makes the whole timber tower hum like a cello. Once the shutter closes, the roof periscope turns this white concave table into a living window onto the storm.",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt: "Intimate, hushed wonder inside a darkened optical chamber buffeted by ocean wind",
            speakingRate: 0.97,
            roomImpulseReverb: "turret_camera_obscura_1907",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "choice_1907_align_camera_obscura",
          text: "Mount the brass meniscus lens and focus the Camera Obscura onto Seal Rocks.",
          playerLine: {
            lineId: "act3_1907_obscura_002",
            speakerId: "sleuth_1907",
            text: "Let's thread the secondary meniscus lens into the brass vernier tube and sweep the roof mirror toward the outer reef.",
            voiceMeta: {
              googleVoicePreset: "ada_1907_victorian_mezzo",
              stylePrompt: "Delicate optical precision, sliding brass tubes in the dark",
              speakingRate: 0.99,
              roomImpulseReverb: "turret_camera_obscura_1907",
              sfxCueBefore: "sfx_camera_obscura_lens_slide",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredFlags: ["solved_puzzle_04_1907_edison_dynamo"],
            requiredItems: ["item_1907_meniscus_lens"],
            forbiddenFlags: ["solved_puzzle_11_1907_camera_obscura"],
          },
          effects: {
            triggerPuzzleId: "puzzle_11_1907_camera_obscura_alignment",
            sfxCue: "sfx_camera_obscura_lens_slide",
          },
          nextNodeId: "obscura_1907_puzzle_launch",
        },
        {
          choiceId: "choice_1907_record_cutter_semaphore_and_ring",
          text: "Record the Revenue Cutter's 5-cam tooth dispatch and claim the Sea-Cliff Ring.",
          playerLine: {
            lineId: "act3_1907_obscura_003",
            speakerId: "sleuth_1907",
            text: "There's the cutter's shuttered bull's-eye lantern cutting cleanly across the coastal grid! Seventeen... eleven... twenty-three... thirteen... nineteen!",
            voiceMeta: {
              googleVoicePreset: "ada_1907_victorian_mezzo",
              stylePrompt: "Breathless triumph decoding flashing semaphore light on the darkened table",
              speakingRate: 1.03,
              roomImpulseReverb: "turret_camera_obscura_1907",
              sfxCueBefore: "sfx_safe_tumbler_click",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredFlags: ["solved_puzzle_11_1907_camera_obscura"],
            requiredClues: ["clue_1907_cutter_semaphore_coords"],
          },
          effects: {
            // Claims the ring from the opened azimuth niche (or confirms it was already lifted out).
            grantItems: ["item_1907_sea_cliff_ring"],
            transitionToZoneId: "zone_5b1_1907_ocean_parlor",
          },
          nextNodeId: "obscura_1907_ring_secured",
        },
        {
          choiceId: "choice_1907_step_away_from_table",
          text: "Step back from the optical projection table.",
          playerLine: {
            lineId: "act3_1907_obscura_004",
            speakerId: "sleuth_1907",
            text: "Not a glimmer of stray gaslight can leak into this turret while I'm reading offshore flashes.",
            voiceMeta: {
              googleVoicePreset: "ada_1907_victorian_mezzo",
              stylePrompt: "Careful optical discipline, checking the velvet blackout curtain",
              speakingRate: 0.98,
              roomImpulseReverb: "turret_camera_obscura_1907",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    obscura_1907_puzzle_launch: {
      nodeId: "obscura_1907_puzzle_launch",
      kind: "monologue",
      lines: [
        {
          lineId: "act3_1907_obscura_005",
          speakerId: "sleuth_1907",
          text: "Balance both focal verniers until the whitecaps off Seal Rocks snap into razor relief against the stenciled azimuth rings.",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt: "Quiet, absorbed optical tuning as brass lens rings glide",
            speakingRate: 0.98,
            roomImpulseReverb: "turret_camera_obscura_1907",
            sfxCueAfter: "sfx_camera_obscura_lens_slide",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },

    obscura_1907_ring_secured: {
      nodeId: "obscura_1907_ring_secured",
      kind: "monologue",
      lines: [
        {
          lineId: "act3_1907_obscura_006",
          speakerId: "sleuth_1907",
          text: "And from the concealed azimuth collar beneath the periscope column—the Sea-Cliff Ring itself, heavy 1864 California gold and ordnance brass!",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt: "Hushed, reverent awe holding the heavy 1864 gold-and-brass second Triad ring against storm thunder",
            speakingRate: 0.97,
            roomImpulseReverb: "turret_camera_obscura_1907",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act3_1907_obscura_007",
          speakerId: "sleuth_1907",
          text: "Wait—glass just shattered down on the mezzanine! Those Barbary Ring men are inside the upper hall. Back down to the Arcade Promenade—now!",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt: "Sudden sharp alarm pivoting immediately into cool-headed action",
            speakingRate: 1.06,
            roomImpulseReverb: "turret_camera_obscura_1907",
            sfxCueBefore: "sfx_locked_latch_rattle",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT3_1907_ORACLE_HIDE_AND_EXIT_TREE: DialogueTree = {
  treeId: "act3_1907_oracle_ring_hide_and_exit",
  act: 3,
  era: "1907",
  zoneId: "zone_5b1_1907_ocean_parlor",
  primarySpeakerId: "sleuth_1907",
  entryNodeId: "oracle_1907_finale_hub",
  nodes: {
    oracle_1907_finale_hub: {
      nodeId: "oracle_1907_finale_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act3_1907_arcade_001",
          speakerId: "sleuth_1907",
          text: "Heavy boots on the grand gallery above—and outside on Point Lobos Avenue, I can already hear the teamsters' dray wagons rattling up through the predawn mist for the arcade crates.",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt: "Breathless, taut suspense beside the gleaming 1907 Golden Gate Oracle cabinet",
            speakingRate: 1.02,
            roomImpulseReverb: "cliff_house_1907_parlor",
            sfxCueBefore: "sfx_floorboard_creak_02",
            portraitEmotion: "urgent",
          },
        },
      ],
      choices: [
        {
          choiceId: "choice_1907_lock_ring_in_oracle_and_return",
          text: "Set the 17-11-23-13-19 cam gears, hide the Sea-Cliff Ring inside 'The Golden Gate Oracle', and escape via the sea-cave.",
          playerLine: {
            lineId: "act3_1907_arcade_002",
            speakerId: "sleuth_1907",
            text: "Five prime brass cams: seventeen, eleven, twenty-three, thirteen, nineteen. Guard Colonel Silas {{hostClient.lastName}}'s secret well, my clockwork lady—wherever San Francisco carries you next!",
            voiceMeta: {
              googleVoicePreset: "ada_1907_victorian_mezzo",
              stylePrompt: "Poignant, triumphant whisper locking the brass escapement as thunder rolls",
              speakingRate: 0.98,
              roomImpulseReverb: "cliff_house_1907_parlor",
              sfxCueBefore: "sfx_oracle_servo_whir",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredFlags: ["solved_puzzle_11_1907_camera_obscura"],
            requiredItems: ["item_1907_sea_cliff_ring"],
            requiredClues: ["clue_1907_cutter_semaphore_coords"],
          },
          effects: {
            // The exit beat (`act3_exit_1907_to_present`) needs the storm clock to complete; it then
            // sets the day and leaves 1907 itself. Setting `time_is_day` or clearing `era_is_1907` here
            // first stranded the sleuth in the parlor with the isolation still active (P0-1).
            setFlags: [
              "hid_1907_ring_in_oracle",
              "act3_1907_completed",
              "finished_1907_throwback",
            ],
            consumeItems: ["item_1907_sea_cliff_ring"],
            unlockClues: ["clue_1907_oracle_cam_tooth_ratios"],
            transitionToZoneId: "zone_5a3_basalt_sea_cave",
            sfxCue: "sfx_stereoscope_thunder_transition",
          },
          nextNodeId: "oracle_1907_seacave_farewell_cinematic",
        },
        {
          choiceId: "choice_1907_arcade_wait_moment",
          text: "Check the parlor corridor one more time before sealing the automaton.",
          playerLine: {
            lineId: "act3_1907_arcade_003",
            speakerId: "sleuth_1907",
            text: "Let me make certain every schematic scrap is in my leather satchel before I bolt the cabinet apron.",
            voiceMeta: {
              googleVoicePreset: "ada_1907_victorian_mezzo",
              stylePrompt: "Methodical, composed check under extreme pressure",
              speakingRate: 1.0,
              roomImpulseReverb: "cliff_house_1907_parlor",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    oracle_1907_seacave_farewell_cinematic: {
      nodeId: "oracle_1907_seacave_farewell_cinematic",
      kind: "cinematic",
      lines: [
        {
          lineId: "act3_1907_arcade_004",
          speakerId: "sleuth_1907",
          text: "The spring-loaded fortune tray clicks shut without a seam showing. By sunrise the draymen will haul these arcade machines safely to Market Street—far beyond the Barbary Ring's torches.",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt: "Quiet satisfaction latching the mahogany apron and backing toward the service stair",
            speakingRate: 0.99,
            roomImpulseReverb: "cliff_house_1907_parlor",
            sfxCueBefore: "sfx_safe_tumbler_click",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act3_1907_arcade_005",
          speakerId: "sleuth_1907",
          text: "Now down the cliffside stair into the Point Lobos basalt tunnel to seal this stereoscope and diary inside the copper dispatch chest—and leave the spare cabinet wrench in young Magda {{suspects.suspect_cable.lastName}}'s keeping. Even if flames take every tower tomorrow... whoever opens this box for the {{hostClient.lastName}} heirs, finish what we guarded.",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt:
              "Breathless, deeply moving Edwardian farewell echoing down into the sea cave, soft pause before 'whoever opens this box'",
            speakingRate: 0.94,
            pitchSemitones: -0.2,
            roomImpulseReverb: "basalt_sea_cave_surf",
            sfxCueAfter: "sfx_stereoscope_thunder_transition",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act3_1907_arcade_006",
          speakerId: "sleuth",
          text: "Whoa... Lowering the brass stereoscope feels like surfacing from deep water. Thank you, {{throwbackProtagonist.fullName}}—I know every gear tooth inside 'The Golden Gate Oracle', and I know exactly who kept your chest safe.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Moved, awestruck return to 2026 inside the booming basalt sea cave, snapping into crisp detective resolve",
            speakingRate: 1.0,
            roomImpulseReverb: "basalt_sea_cave_surf",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT3_1907_THROWBACK_TREES: readonly DialogueTree[] = [
  ACT3_1907_PARLOR_ARRIVAL_TREE,
  ACT3_1907_EDISON_DYNAMO_TREE,
  ACT3_1907_CAMERA_OBSCURA_TREE,
  ACT3_1907_ORACLE_HIDE_AND_EXIT_TREE,
];
