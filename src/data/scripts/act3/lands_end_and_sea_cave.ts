import type { DialogueTree } from "../../../contracts/index.js";

/**
 * Act III — Part 1 (Present Day, 2026):
 * Lands End Observation Terrace (`zone_5a1_lands_end_terrace`),
 * Sutro Baths Ruins & Tidal Sluice Pools (`zone_5a2_sutro_baths_ruins`),
 * and Point Lobos Basalt Sea-Cave (`zone_5a3_basalt_sea_cave`) -> 1907 Stereoscope Transition.
 *
 * Aligns 1:1 with `src/data/story-dag.json` nodes:
 * - `act3_lands_end_terrace_survey`
 * - `act3_puzzle_17_sutro_sluice_pools`
 * - `act3_open_sea_cave_copper_chest`
 * - `act3_enter_1907_throwback`
 */

export const ACT3_LANDS_END_TERRACE_TREE: DialogueTree = {
  treeId: "act3_lands_end_terrace_discovery",
  act: 3,
  era: "2026",
  zoneId: "zone_5a1_lands_end_terrace",
  primarySpeakerId: "sleuth",
  entryNodeId: "terrace_arrival_intro",
  nodes: {
    terrace_arrival_intro: {
      nodeId: "terrace_arrival_intro",
      kind: "exchange",
      lines: [
        {
          lineId: "act3_terrace_001",
          speakerId: "sleuth",
          text: "So this is Lands End. Inside the Bastion Ring's bevel, Colonel Silas {{hostClient.lastName}}'s micro-engraving says the Point Lobos sea-cave sill only opens below one-point-five feet—hold on, my phone just caught coastal signal and {{suspects.suspect_presidio.fullName}} is calling live.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Brisk Pacific wind in her hair, determined sleuth checking her ring bearing, sudden beat before 'hold on' as her phone buzzes in hand",
            speakingRate: 1.02,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueAfter: "sfx_phone_ring_vintage",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act3_terrace_002",
          speakerId: "suspect_presidio",
          text: "{{protagonist.firstName}}, glad I caught you on the line. Rangers noted fresh copper-wire marks on Fort Point's Tier II grate, so your temporary casemate pass is revoked effective immediately—and don't bother stopping by the archive tonight; I'm catching the park service evening launch to Alcatraz with the manual 1934 cell-detention key... sorry, reading the wrong brass tag off the curatorial rack—the hygrometer logger kit for our dampness audit. Stay off closed coastal masonry.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Brisk, clipped live speakerphone call—unguarded slip on 'manual 1934 cell-detention key...', quick flustered beat before 'sorry', snapping back into icy federal authority",
            speakingRate: 1.03,
            pitchSemitones: -0.2,
            roomImpulseReverb: "phone_speaker_filter",
            portraitEmotion: "defensive",
          },
        },
      ],
      autoAdvanceToNodeId: "terrace_survey_hub",
    },

    terrace_survey_hub: {
      nodeId: "terrace_survey_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act3_terrace_003",
          speakerId: "sleuth",
          text: "Two hundred feet below this cypress rail sit the flooded 1896 Sutro Baths basins, with the Point Lobos surf pounding right against the outer seawall. Let's take a look around the terrace.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Observant outdoor sleuth cadence over distant Pacific surf, steady pause after 'seawall' before scanning the cliffside overlook",
            speakingRate: 1.0,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "choice_terrace_use_coin_binoculars",
          text: "Feed a Wharf silver quarter into the cliffside binoculars and scan the headland.",
          playerLine: {
            lineId: "act3_terrace_005",
            speakerId: "sleuth",
            text: "Good thing I earned a roll of silver quarters slinging chowder on Pier 43. Let's take a closer look at that basalt headland.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Wry, pleased with her resourcefulness, slotting a heavy quarter",
              speakingRate: 1.03,
              roomImpulseReverb: "coastal_open_air_fog",
              sfxCueBefore: "sfx_coin_slot_clink",
              portraitEmotion: "amused",
            },
          },
          condition: {
            requiredClues: ["clue_sutro_1896_tide_table"],
            requiredItems: ["item_silver_wharf_quarters"],
            forbiddenFlags: ["used_lands_end_coin_binoculars"],
          },
          effects: {
            setFlags: ["used_lands_end_coin_binoculars"],
            sfxCue: "sfx_coin_slot_clink",
          },
          nextNodeId: "terrace_binoculars_view",
        },
        {
          choiceId: "choice_terrace_exit_to_ruins",
          text: "Step back from the parapet and head down toward the tidal ruins.",
          playerLine: {
            lineId: "act3_terrace_007",
            speakerId: "sleuth",
            text: "Time to get down to sea level while the ebb tide is working in my favor.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Crisp, decisive sign-off before descending stone stairs",
              speakingRate: 1.02,
              roomImpulseReverb: "coastal_open_air_fog",
              portraitEmotion: "determined",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    terrace_plaque_examined: {
      nodeId: "terrace_plaque_examined",
      kind: "exchange",
      lines: [
        {
          lineId: "act3_terrace_004",
          speakerId: "sleuth",
          text: "Let's see how Adolph Sutro engineered these tidal pools back in 1896.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Inquisitive historian tone, leaning in to read weathered bronze",
            speakingRate: 1.01,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act3_terrace_008",
          speakerId: "sleuth",
          text: "Incredible. Sutro's 1896 bathhouse used ocean swells to fill seven giant pools at high tide, then drained them through four interconnected cast-iron sluice gates during the ebb.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Impressed by 19th-century coastal engineering, clear cadence",
            speakingRate: 1.0,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act3_terrace_009",
          speakerId: "sleuth",
          text: "And look at the historic photo beside it: the towering eight-story Victorian Gingerbread Cliff House perched right above this ledge until it burned on September 7th, 1907—the exact morning after {{throwbackProtagonist.fullName}} wired the Golden Gate Oracle!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Sudden realization connecting the Presidio fire scans to the physical cliffside",
            speakingRate: 1.04,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },

    terrace_binoculars_view: {
      nodeId: "terrace_binoculars_view",
      kind: "exchange",
      lines: [
        {
          lineId: "act3_terrace_010",
          speakerId: "sleuth",
          text: "Okay, shutters open... Past the middle concrete basin, cut straight into the black Point Lobos basalt—there's the 1896 intake tunnel!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Excited discovery while tracking through heavy brass binoculars",
            speakingRate: 1.03,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act3_terrace_011",
          speakerId: "sleuth",
          text: "Green surge water is still sloshing four feet up the tunnel arch, and Gate Four down on the seawall is missing its cast-iron handwheel. Somebody didn't want casual hikers draining that threshold.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Observant, narrowing eyes as she spots the missing sluice wheel",
            speakingRate: 1.0,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act3_terrace_006",
          speakerId: "sleuth",
          text: "Hold on—something heavy and cast-iron is half-buried in the ice plant beside the lower steps.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Alert, spotting hidden hardware off the tourist path",
            speakingRate: 1.02,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: "terrace_survey_hub",
    },

    terrace_wheel_recovered: {
      nodeId: "terrace_wheel_recovered",
      kind: "exchange",
      lines: [
        {
          lineId: "act3_terrace_012",
          speakerId: "sleuth",
          text: "Oof—solid 1896 foundry iron, stamped 'SUTRO GATE NO. 4' around the hub, with a square center socket that isn't rusted through.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Slight physical effort lifting heavy iron wheel, satisfied grin",
            speakingRate: 0.98,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act3_terrace_013",
          speakerId: "sleuth",
          text: "Notice the fresh brass-brush marks on the collar? {{suspects.suspect_cable.firstName}}—or whoever maintains that hidden cache—stashed this wheel up here out of the surf. Let's take it down to the sluice pools.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Sharp forensic deduction, eager to test the valve",
            speakingRate: 1.02,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT3_SUTRO_SLUICE_SEQUENCE_TREE: DialogueTree = {
  treeId: "act3_sutro_baths_sluice_sequence",
  act: 3,
  era: "2026",
  zoneId: "zone_5a2_sutro_baths_ruins",
  primarySpeakerId: "sleuth",
  entryNodeId: "sutro_sluice_puzzle_launch",
  nodes: {
    // Archived takes from the old dialogue-driven puzzle entry. The sluice now opens at the gate.
    sutro_pools_entry: {
      nodeId: "sutro_pools_entry",
      kind: "monologue",
      lines: [
        {
          lineId: "act3_sluice_001",
          speakerId: "sleuth",
          text: "Down here inside the concrete bath walls, you can feel every Pacific wave boom right through your boots. Four sluice channels link the upper, middle, and west seawall basins to that flooded cave mouth.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Projecting slightly over rolling surf, analytical engineering focus",
            speakingRate: 1.0,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act3_sluice_002",
          speakerId: "sleuth",
          text: "If I dump the upper basin straight into the west pool first, it'll overtop that crumbling seawall. Let's seat Gate Four's wheel and work the ebb tide in order.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Hands-on mechanical concentration, bracing to crank iron valves",
            speakingRate: 1.01,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueBefore: "sfx_sluice_wheel_groan",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act3_sluice_003",
          speakerId: "sleuth",
          text: "One-point-two feet on the Roman masonry gauge—and the surge gate's holding back the swell. The Point Lobos sea-cave is wide open!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Triumphant, briskly stepping across wet concrete toward the dark arch",
            speakingRate: 1.04,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act3_sluice_004",
          speakerId: "sleuth",
          text: "Better watch the sneaker waves along this outer wall while I double-check my tide notes.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Cautious coastal awareness, stepping clear of sea spray",
            speakingRate: 1.0,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "neutral",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
    sutro_sluice_puzzle_launch: {
      nodeId: "sutro_sluice_puzzle_launch",
      kind: "monologue",
      lines: [
        {
          lineId: "act3_sluice_005",
          speakerId: "sleuth",
          text: "Square socket fits like it left the foundry yesterday. Empty the west pool to sea first, step the middle and threshold basins down, then lock the ocean surge gate before the next set rolls in.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Focused self-coaching over groaning iron gears",
            speakingRate: 1.02,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueAfter: "sfx_sluice_wheel_groan",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "sutro_cave_threshold_open",
    },

    sutro_cave_threshold_open: {
      nodeId: "sutro_cave_threshold_open",
      kind: "monologue",
      lines: [
        {
          lineId: "act3_sluice_006",
          speakerId: "sleuth",
          text: "Look at the chisel marks emerging from the barnacles along the arch: an 1896 Sutro survey triangle right beside Colonel Silas {{hostClient.lastName}}'s coastal benchmark. Flashlight on—let's see what survived the 1907 fire.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Hushed adventure excitement entering a hidden headland tunnel",
            speakingRate: 1.0,
            roomImpulseReverb: "basalt_sea_cave_surf",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT3_SEA_CAVE_STEREOSCOPE_TRANSITION_TREE: DialogueTree = {
  treeId: "act3_sea_cave_stereoscope_transition",
  act: 3,
  era: "2026",
  zoneId: "zone_5a3_basalt_sea_cave",
  primarySpeakerId: "sleuth",
  entryNodeId: "seacave_chest_discovery",
  nodes: {
    seacave_chest_discovery: {
      nodeId: "seacave_chest_discovery",
      kind: "hub",
      lines: [
        {
          lineId: "act3_seacave_005",
          speakerId: "sleuth",
          text: "I'd better keep an eye on the tide line outside before the Pacific starts reclaiming the basin.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Practical, checking her footing on slick basalt",
            speakingRate: 1.0,
            roomImpulseReverb: "basalt_sea_cave_surf",
            portraitEmotion: "neutral",
          },
        },
      ],
      choices: [
        {
          choiceId: "choice_seacave_pry_copper_chest",
          text: "Unlatch the copper dispatch box and inspect {{throwbackProtagonist.fullName}}'s 1907 contents.",
          playerLine: {
            lineId: "act3_seacave_002",
            speakerId: "sleuth",
            text: "The Bastion Ring's outer keyway matches the recessed bronze toggle on this lid. Let's open it carefully.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Reverent, careful handling of a century-old time capsule",
              speakingRate: 0.99,
              roomImpulseReverb: "basalt_sea_cave_surf",
              sfxCueBefore: "sfx_brass_key_unlock",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredItems: ["item_artifact_bastion_ring"],
            forbiddenFlags: ["opened_sea_cave_copper_chest"],
          },
          effects: { setFlags: ["opened_sea_cave_copper_chest"] },
          nextNodeId: "seacave_read_1907_diary",
        },
        {
          choiceId: "choice_seacave_peer_into_stereoscope",
          text: "Slide the 1907 Cliff House glass plate into the brass stereoscope and look through the lenses.",
          playerLine: {
            lineId: "act3_seacave_003",
            speakerId: "sleuth",
            text: "'Look through the glass—and trace every switch my hands touch tonight.' Let's step into September 6th, 1907, {{throwbackProtagonist.firstName}}.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Intense, spellbound anticipation raising the brass viewer to her eyes",
              speakingRate: 0.96,
              roomImpulseReverb: "basalt_sea_cave_surf",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredItems: ["item_ada_copper_stereoscope"],
            requiredClues: ["clue_ada_vance_1907_diary"],
            forbiddenFlags: ["act3_1907_started", "finished_1907_throwback"],
          },
          effects: {
            // The commutator brushes wait in their box on the parlor trestle (`act3_1907_collect_brushes`).
            setFlags: ["act3_1907_started", "era_is_1907"],
            transitionToZoneId: "zone_5b1_1907_ocean_parlor",
            sfxCue: "sfx_stereoscope_thunder_transition",
          },
          nextNodeId: "seacave_thunder_dissolve_1907",
        },
        {
          choiceId: "choice_seacave_post_1907_reflection",
          text: "Review {{throwbackProtagonist.fullName}}'s 5-cam combination after returning from 1907.",
          playerLine: {
            lineId: "act3_seacave_004",
            speakerId: "sleuth",
            text: "Seventeen, eleven, twenty-three, thirteen, nineteen—and the Sea-Cliff Ring has been riding inside the Golden Gate Oracle's brass escapement for over a century!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Breathless exhilaration returning to 2026 with the missing combination",
              speakingRate: 1.04,
              roomImpulseReverb: "basalt_sea_cave_surf",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredFlags: ["finished_1907_throwback"],
            requiredClues: ["clue_1907_oracle_cam_tooth_ratios"],
          },
          nextNodeId: "seacave_return_to_wharf_plan",
        },
        {
          choiceId: "choice_seacave_leave_chest",
          text: "Step back toward the sea-cave mouth.",
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    // Recorded discovery take for the sealed chest. The shared hub can also open after C3.
    seacave_opening_chest: {
      nodeId: "seacave_opening_chest",
      kind: "monologue",
      lines: [
        {
          lineId: "act3_seacave_001",
          speakerId: "sleuth",
          text: "{{protagonist.catchphrases.clueFound}} Wedged behind this dry basalt masonry course—high above the winter storm line—is a verdigris-covered copper dispatch chest sealed with paraffin and marine grease.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Hushed awe inside a booming sea cave, voice echoing off wet basalt",
            speakingRate: 0.98,
            roomImpulseReverb: "basalt_sea_cave_surf",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },

    seacave_read_1907_diary: {
      nodeId: "seacave_read_1907_diary",
      kind: "cinematic",
      lines: [
        {
          lineId: "act3_seacave_006",
          speakerId: "sleuth",
          text: "Inside Cedar wool padding: a twin-lens Victorian brass stereoscope, a silvered glass plate of the eight-story Cliff House, and a Morocco-leather engineering diary stamped '{{throwbackProtagonist.fullName}} — {{throwbackProtagonist.era}}.'",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Soft, thrilled discovery, turning crisp preserved pages",
            speakingRate: 0.98,
            roomImpulseReverb: "basalt_sea_cave_surf",
            sfxCueBefore: "sfx_telegraph_paper_rustle",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act3_seacave_007",
          speakerId: "sleuth",
          text: "'September 6th, 1907. Eleven o'clock PM. If the {{hostClient.lastName}} family ever finds this chest, look through the glass—and trace every switch my hands touch tonight. The Barbary Ring's men have bribed the night watchman above...'",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Reading aloud with growing dramatic gravity as distant thunder seems to answer",
            speakingRate: 0.95,
            roomImpulseReverb: "basalt_sea_cave_surf",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act3_seacave_008",
          speakerId: "sleuth",
          text: "Wait—there's a penciled note inside the cover in modern block handwriting: 'Kept dry out of reach of Marina tech vultures. — {{suspects.suspect_cable.firstName}}.' {{suspects.suspect_cable.fullName}} hid this chest here! First, let's see what {{throwbackProtagonist.firstName}} saw through this stereoscope.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Sharp surprise at the modern note, followed by keen focus on the stereoscope",
            speakingRate: 1.02,
            roomImpulseReverb: "basalt_sea_cave_surf",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "suspicious",
          },
        },
      ],
      autoAdvanceToNodeId: "seacave_chest_discovery",
    },

    seacave_thunder_dissolve_1907: {
      nodeId: "seacave_thunder_dissolve_1907",
      kind: "cinematic",
      lines: [
        {
          lineId: "act3_seacave_009",
          speakerId: "sleuth",
          text: "The twin glass plates align... Eight stories of Victorian gingerbread turrets, warm amber gasoliers flickering two hundred feet above foaming breakers, storm rain lashing stained glass—",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Hushed, spellbound awe inside the echoing sea cave, slowing on 'flickering', trailing straight into a rolling thunderclap",
            speakingRate: 0.91,
            pitchSemitones: -0.2,
            roomImpulseReverb: "basalt_sea_cave_surf",
            sfxCueAfter: "sfx_stereoscope_thunder_transition",
            portraitEmotion: "eerie",
          },
        },
        {
          lineId: "act3_1907_bridge_001",
          speakerId: "sleuth_1907",
          text: "—and not five minutes to spare before those Barbary Ring prowlers force the west veranda latch! Steady hands, {{throwbackProtagonist.firstName}}—if the Cliff House burns by morning, our circuits must outlive the ash.",
          voiceMeta: {
            googleVoicePreset: "ada_1907_victorian_mezzo",
            stylePrompt:
              "Poised, urgent 1907 early-electrical pioneer stepping seamlessly out of the thunderclap, breathless resolve steadying into crisp precision",
            speakingRate: 1.0,
            pitchSemitones: 0.2,
            roomImpulseReverb: "cliff_house_1907_parlor",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },

    seacave_return_to_wharf_plan: {
      nodeId: "seacave_return_to_wharf_plan",
      kind: "monologue",
      lines: [
        {
          lineId: "act3_seacave_010",
          speakerId: "sleuth",
          text: "{{throwbackProtagonist.fullName}} was a genius. She knew the Barbary Ring would ransack the Cliff House—and even when fire took all eight stories the next morning, the Golden Gate Oracle was already rolling downtown on a mover's dray wagon!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Admiring, energized, connecting 1907 ingenuity to 2026 Fisherman's Wharf",
            speakingRate: 1.03,
            roomImpulseReverb: "basalt_sea_cave_surf",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act3_seacave_011",
          speakerId: "sleuth",
          text: "I need to get straight back to the Wharf Penny Arcade, talk to {{suspects.suspect_cable.firstName}} about his family's link to {{throwbackProtagonist.firstName}}, blind that rogue {{suspects.suspect_palace.companyName}} camera with {{hostClient.firstName}}'s optical prism, and claim the Sea-Cliff Ring.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Crisp, purposeful detective momentum over echoing sea-cave surf, brief breaths ticking off each step, resolute landing on 'claim the Sea-Cliff Ring'",
            speakingRate: 1.02,
            roomImpulseReverb: "basalt_sea_cave_surf",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT3_LANDS_END_SUTRO_TREES: readonly DialogueTree[] = [
  ACT3_LANDS_END_TERRACE_TREE,
  ACT3_SUTRO_SLUICE_SEQUENCE_TREE,
  ACT3_SEA_CAVE_STEREOSCOPE_TRANSITION_TREE,
];
