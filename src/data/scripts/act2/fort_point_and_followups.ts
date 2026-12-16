import type { DialogueTree } from "../../../contracts/index.js";

/**
 * Act II — Presidio Battery Overlook (`zone_2b_battery_overlook`),
 * Fort Point Brick Casemates & Barbette Roof (`zone_4a_fort_courtyard`, `zone_4b_powder_magazine`,
 * `zone_4c_barbette_roof`, `zone_4d_counterscarp_gallery`), and Presidio Archive Follow-Up
 * Confrontation with `{{suspects.suspect_presidio.fullName}}` (`zone_2a_military_archive`).
 *
 * Aligns 100% with `src/data/story-dag.json` nodes:
 * - `act2_inspect_presidio_battery_overlook`
 * - `act2_fort_point_enter_and_search_casemate`
 * - `act2_puzzle_08_foghorn_rangefinder`
 * - `act2_puzzle_09_columbiad_cannon_sight`
 * - `act2_claim_bastion_ring_in_counterscarp`
 * - `act2_fort_magazine_ambush_trap`
 * - `act2_puzzle_10_magazine_escape`
 */

export const ACT2_BATTERY_OVERLOOK_TREE: DialogueTree = {
  treeId: "act2_presidio_battery_overlook_survey",
  act: 2,
  era: "2026",
  zoneId: "zone_2b_battery_overlook",
  primarySpeakerId: "sleuth",
  entryNodeId: "battery_overlook_hub",
  nodes: {
    battery_overlook_hub: {
      nodeId: "battery_overlook_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act2_battery_001",
          speakerId: "sleuth",
          text: "What a view—even through Karl the Fog. Directly below these eucalyptus bluffs sits Fort Point tucked right under the southern arch of the Golden Gate Bridge.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Brisk open-air coastal monologue over Pacific surf and dripping eucalyptus wind",
            speakingRate: 0.99,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueBefore: "foghorn_gg_south_tower",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "battery_read_azimuth_and_take_gauge",
          text: "Record the US Army Coastal Artillery azimuth plaque and collect the brass Helmholtz resonator.",
          playerLine: {
            lineId: "act2_battery_002",
            speakerId: "sleuth",
            text: "Let's copy every figure off this verdigris Signal Corps ordnance plaque before the mist rolls any thicker.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Focused, jotting field notes in a leather notebook",
              speakingRate: 1.0,
              roomImpulseReverb: "coastal_open_air_fog",
              sfxCueBefore: "sfx_notebook_pencil_jot",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredClues: ["clue_wigwag_codeword_bastion"],
            forbiddenFlags: ["solved_puzzle_08_foghorn_rangefinder"],
          },
          nextNodeId: "battery_plaque_and_resonator_discovery",
        },
        {
          choiceId: "battery_listen_to_gate_foghorns",
          text: "Listen to the distinct Golden Gate foghorn pitches echoing across the narrows.",
          playerLine: {
            lineId: "act2_battery_003",
            speakerId: "sleuth",
            text: "Listen to that—two completely different foghorn voices answering each other across the strait.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Attentive acoustic observation in open coastal air",
              speakingRate: 0.97,
              roomImpulseReverb: "coastal_open_air_fog",
              sfxCueBefore: "foghorn_gg_mid_span",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "battery_foghorn_acoustics_note",
        },
        {
          choiceId: "battery_step_back_from_parapet",
          text: "Step back from the concrete gun-pit parapet.",
          playerLine: {
            lineId: "act2_battery_004",
            speakerId: "sleuth",
            text: "Time to hike down the coastal trail toward Fort Point.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Decisive, zipping jacket against the cold wind",
              speakingRate: 1.01,
              roomImpulseReverb: "coastal_open_air_fog",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    battery_plaque_and_resonator_discovery: {
      nodeId: "battery_plaque_and_resonator_discovery",
      kind: "monologue",
      onEnterEffects: {
        grantItems: ["item_helmholtz_resonator_gauge"],
        unlockClues: ["clue_battery_azimuth_plaque"],
        sfxCue: "sfx_notebook_pencil_jot",
      },
      lines: [
        {
          lineId: "act2_battery_005",
          speakerId: "sleuth",
          text: "{{protagonist.catchphrases.clueFound}} Stamped right into the 1864 coastal artillery table: 'BASTION SOUTH TIER — Traverse 312 degrees Northwest, Breech Elevation plus 7.5 degrees.' Colonel Silas {{hostClient.lastName}} hid his Fort Point pointer calibration in plain sight on an Army range plaque!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Excited breakthrough realization, crisp clarity",
            speakingRate: 1.02,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act2_battery_006",
          speakerId: "sleuth",
          text: "And tucked inside this weatherproof rangefinder recess is a tunable brass Helmholtz acoustic gauge. With zero-visibility fog swirling under the bridge, I can isolate each foghorn's fundamental pitch to verify my true bearing.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Appreciative tactile inspection of antique brass instrument",
            speakingRate: 0.99,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: "battery_overlook_hub",
    },

    battery_foghorn_acoustics_note: {
      nodeId: "battery_foghorn_acoustics_note",
      kind: "monologue",
      lines: [
        {
          lineId: "act2_battery_007",
          speakerId: "sleuth",
          text: "Every station on the Gate sings its own note so mariners never confuse the piers: South Tower booms a deep B-flat single blast, Mid-Span sounds an E-flat double blast, and Lime Point answers in G across the Marin channel. Even the eucalyptus wind up here has a signature hiss.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Reflective forensic ear filing away an acoustic detail for later",
            speakingRate: 0.98,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueAfter: "foghorn_lime_point",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: "battery_overlook_hub",
    },
  },
};

/**
 * Retired from the world in round 4 (docs/specs/fort-point-finds-manifest.md): the courtyard hub
 * was a floating narrator point. Its takes stay in the corpus: act2_fort_003 plays on the ashlar
 * close-up and act2_fort_005 on the quoins close-up (src/data/examine/plates-fort-point.ts). The
 * quoins are taken from the Tier II rack only, so this tree no longer grants them.
 */
export const ACT2_FORT_COURTYARD_TREE: DialogueTree = {
  treeId: "act2_fort_point_courtyard_and_casemates",
  act: 2,
  era: "2026",
  zoneId: "zone_4a_fort_courtyard",
  primarySpeakerId: "sleuth",
  entryNodeId: "fort_courtyard_hub",
  nodes: {
    fort_courtyard_hub: {
      nodeId: "fort_courtyard_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act2_fort_001",
          speakerId: "sleuth",
          text: "Standing inside 1853 Civil War brick arches while cars rumble across the Golden Gate Bridge girders straight overhead—you can feel the whole masonry courtyard hum in your ribs.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Awestruck, hushed sleuth observation echoing off vaulted Civil War brick",
            speakingRate: 0.98,
            roomImpulseReverb: "fort_point_brick_casemate",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "fort_search_tier2_for_quoins",
          text: "Use curatorial clearance to search the Casemate Tier II ordnance racks for elevation quoins.",
          playerLine: {
            lineId: "act2_fort_002",
            speakerId: "sleuth",
            text: "{{suspects.suspect_presidio.fullName}}'s clearance lanyard gets me past the rope barrier—let's check the Tier II gunners' racks for graded oak elevation wedges.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Purposeful, footsteps echoing toward the spiral granite stairwell",
              speakingRate: 1.01,
              roomImpulseReverb: "fort_point_brick_casemate",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredItems: ["item_fort_point_ordnance_pass"],
            forbiddenFlags: ["solved_puzzle_09_columbiad_sight"],
          },
          nextNodeId: "fort_recover_oak_quoins",
        },
        {
          choiceId: "fort_examine_counterscarp_stones",
          text: "Inspect the two hundred carved granite ashlar blocks along the sea-wall counterscarp.",
          playerLine: {
            lineId: "act2_fort_003",
            speakerId: "sleuth",
            text: "Every single granite block along this lower wall carries a different 1858 mason's chisel mark. Pressing the wrong one won't budge an inch.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Running gloved fingertips over cold salt-sprayed granite",
              speakingRate: 0.99,
              roomImpulseReverb: "fort_point_brick_casemate",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "fort_ashlar_deduction",
        },
        {
          choiceId: "fort_courtyard_exit",
          text: "Continue exploring Fort Point.",
          playerLine: {
            lineId: "act2_fort_004",
            speakerId: "sleuth",
            text: "Let's head up the spiral granite stair toward the barbette roof.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Focused, determined sleuth ready to climb the granite stair",
              speakingRate: 1.01,
              roomImpulseReverb: "fort_point_brick_casemate",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    fort_recover_oak_quoins: {
      nodeId: "fort_recover_oak_quoins",
      kind: "monologue",
      lines: [
        {
          lineId: "act2_fort_005",
          speakerId: "sleuth",
          text: "Here we go—a full set of 1861 ordnance oak elevation quoins, stamped in half-degree increments from one degree up to five. Just what I need to set the Columbiad breech up on the barbette tier.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Satisfied discovery inside a dim brick casemate",
            speakingRate: 1.0,
            roomImpulseReverb: "fort_point_brick_casemate",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "fort_courtyard_hub",
    },

    fort_ashlar_deduction: {
      nodeId: "fort_ashlar_deduction",
      kind: "monologue",
      lines: [
        {
          lineId: "act2_fort_006",
          speakerId: "sleuth",
          text: "Two hundred identical granite blocks—and Colonel Silas {{hostClient.lastName}} turned the ten-inch Columbiad cannon on the roof above into a giant mechanical pointer. Once I triangulate the foghorn bearing and sight the barrel to 312 degrees Northwest at plus 7.5 degrees, the brass bore-sight will point straight to the secret keystone.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Crisp architectural deduction connecting cannon geometry to hidden masonry",
            speakingRate: 1.0,
            roomImpulseReverb: "fort_point_brick_casemate",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "fort_courtyard_hub",
    },
  },
};

/**
 * Retired from the world in round 4: the gun-tier hub duplicated both roof puzzles and the bearing
 * clue. Puzzle 9's own beat opens the passage and gives the clue; act2_fort_010 plays on the
 * bearing close-up. The takes stay in the corpus.
 */
export const ACT2_FORT_BARBETTE_ROOF_TREE: DialogueTree = {
  treeId: "act2_fort_point_barbette_gun_tier",
  act: 2,
  era: "2026",
  zoneId: "zone_4c_barbette_roof",
  primarySpeakerId: "sleuth",
  entryNodeId: "barbette_roof_hub",
  nodes: {
    barbette_roof_hub: {
      nodeId: "barbette_roof_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act2_fort_007",
          speakerId: "sleuth",
          text: "Right under the steel belly of the Golden Gate Bridge! The fog up on this barbette roof is thick enough to slice, and this ten-inch Civil War Columbiad still sits on its curved iron traverse rails.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Bracing against swirling sea mist and vibrating overhead bridge steel",
            speakingRate: 1.01,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueBefore: "foghorn_gg_south_tower",
            portraitEmotion: "determined",
          },
        },
      ],
      choices: [
        {
          choiceId: "barbette_start_foghorn_rangefinder",
          text: "Use the brass Helmholtz resonator gauge to triangulate the Golden Gate foghorn echoes.",
          playerLine: {
            lineId: "act2_fort_008",
            speakerId: "sleuth",
            text: "Can't trust a magnetic compass this close to ten thousand tons of bridge steel. Let's time the beacon flashes against the South Tower, Mid-Span, and Lime Point foghorn echoes.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Smart scientific problem-solving in heavy coastal fog",
              speakingRate: 1.0,
              roomImpulseReverb: "coastal_open_air_fog",
              sfxCueBefore: "foghorn_gg_mid_span",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredItems: ["item_helmholtz_resonator_gauge"],
            requiredClues: ["clue_battery_azimuth_plaque"],
            forbiddenFlags: ["solved_puzzle_08_foghorn_rangefinder"],
          },
          effects: {
            triggerPuzzleId: "puzzle_08_foghorn_acoustic_rangefinder",
            sfxCue: "foghorn_gg_south_tower",
          },
          nextNodeId: null,
        },
        {
          choiceId: "barbette_start_columbiad_sight",
          text: "Crank the 10-inch Columbiad to 312 deg NW and wedge the oak quoins to +7.5 deg.",
          playerLine: {
            lineId: "act2_fort_009",
            speakerId: "sleuth",
            text: "Acoustic baseline is locked! Now let's haul these eccentric traverse gears to 312 degrees Northwest and wedge the oak quoins under the breech.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Energetic physical effort cranking heavy Civil War ironwork",
              speakingRate: 1.02,
              roomImpulseReverb: "coastal_open_air_fog",
              sfxCueBefore: "sfx_cannon_traverse_crank",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredFlags: ["solved_puzzle_08_foghorn_rangefinder"],
            requiredItems: ["item_wooden_elevation_quoins"],
            requiredClues: ["clue_battery_azimuth_plaque"],
            forbiddenFlags: ["solved_puzzle_09_columbiad_sight"],
          },
          effects: {
            triggerPuzzleId: "puzzle_09_columbiad_cannon_sight",
            sfxCue: "sfx_cannon_traverse_crank",
          },
          nextNodeId: null,
        },
        {
          choiceId: "barbette_confirm_boresight_stone",
          text: "Peer through the brass Columbiad bore-sight at the counterscarp mason's mark below.",
          playerLine: {
            lineId: "act2_fort_010",
            speakerId: "sleuth",
            text: "Bullseye! Crosshairs fall dead-center on the granite ashlar stone carved with the mason's compass-rose keystone down by the counterscarp drain.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Triumphant grin peering through brass artillery sights",
              speakingRate: 1.02,
              roomImpulseReverb: "coastal_open_air_fog",
              sfxCueBefore: "sfx_notebook_pencil_jot",
              portraitEmotion: "amused",
            },
          },
          condition: {
            requiredFlags: ["solved_puzzle_09_columbiad_sight"],
          },
          nextNodeId: "barbette_boresight_summary",
        },
        {
          choiceId: "barbette_step_down_stair",
          text: "Step away from the Columbiad cannon mount.",
          playerLine: {
            lineId: "act2_fort_011",
            speakerId: "sleuth",
            text: "Better head down out of the wind before my fingers freeze to the brass.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Lighthearted shiver in cold Golden Gate mist",
              speakingRate: 1.0,
              roomImpulseReverb: "coastal_open_air_fog",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    barbette_boresight_summary: {
      nodeId: "barbette_boresight_summary",
      kind: "monologue",
      onEnterEffects: {
        setFlags: ["passage_4d_fort_counterscarp_open"],
        unlockClues: ["clue_foghorn_triangulation_bearing"],
      },
      lines: [
        {
          lineId: "act2_fort_012",
          speakerId: "sleuth",
          text: "The hidden counterscarp latch is primed down in the courtyard wall. Time to see what Colonel Silas {{hostClient.lastName}} sealed inside Fort Point a hundred and sixty years ago.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Hushed, eager anticipation over Golden Gate wind, slight breath pause before 'Time to see'",
            speakingRate: 1.0,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

/**
 * The gallery conversation, started at the seaward loophole by the chart table: the swells on the
 * outer masonry (act2_fort_013). Round 4 retired the discovery hub stacked on the pedestal, which
 * also granted the ring: the Bastion Ring is taken at the reliquary itself (its item hotspot), and
 * each remaining take plays on the close-up of the thing it names (plates-fort-point.ts):
 * act2_fort_014 on the seal, act2_fort_016 on the ring, act2_fort_017 on its engraving. Those
 * takes and act2_fort_015 are kept, unreached, in `counterscarp_reliquary_record`.
 */
export const ACT2_COUNTERSCARP_GALLERY_TREE: DialogueTree = {
  treeId: "act2_fort_point_counterscarp_bastion_ring",
  act: 2,
  era: "2026",
  zoneId: "zone_4d_counterscarp_gallery",
  primarySpeakerId: "sleuth",
  entryNodeId: "counterscarp_discovery_entry",
  nodes: {
    counterscarp_discovery_entry: {
      nodeId: "counterscarp_discovery_entry",
      kind: "monologue",
      lines: [
        {
          lineId: "act2_fort_013",
          speakerId: "sleuth",
          text: "An untouched 1858 brick harbor-mining gallery right behind the sea-wall granite! You can hear Pacific swells booming against the outer masonry with every wave.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Hushed awe inside a narrow, salt-damp brick secret passage",
            speakingRate: 0.97,
            roomImpulseReverb: "fort_point_brick_casemate",
            sfxCueBefore: "sfx_pocket_door_rumble",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },

    counterscarp_reliquary_record: {
      nodeId: "counterscarp_reliquary_record",
      kind: "monologue",
      lines: [
        {
          lineId: "act2_fort_014",
          speakerId: "sleuth",
          text: "Look at the wax War Department seal on this brass cylinder—'Silas {{hostClient.lastName}}, U.S. Corps of Engineers, 1864.'",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Reverent, breathless hush inside the narrow 1858 brick gallery, soft pause before reading the 1864 seal",
            speakingRate: 0.96,
            roomImpulseReverb: "fort_point_brick_casemate",
            sfxCueBefore: "sfx_brass_key_unlock",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act2_fort_016",
          speakerId: "sleuth",
          text: "Triad Artifact Number One—the Bastion Ring! Solid 1854 California electrum-gold interlocked with geared ordnance brass.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Thrilled classic adventure discovery, warm resonance in brick vault",
            speakingRate: 0.98,
            roomImpulseReverb: "fort_point_brick_casemate",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act2_fort_017",
          speakerId: "sleuth",
          text: "And there's micro-engraving inside the bevel: 'POINT LOBOS SEA-CAVE — DRAIN SUTRO SLUICE BASINS BELOW 1.5 FEET AT EBB TIDE.' The second ring's trail starts out at Lands End and the Cliff House ruins!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Crisp, excited deduction connecting Fort Point to Lands End",
            speakingRate: 1.01,
            roomImpulseReverb: "fort_point_brick_casemate",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act2_fort_015",
          speakerId: "sleuth",
          text: "Wait—did footsteps just echo on the Tier II casemate stair? Better get back up there fast.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Sudden alert tension, hearing faint movement outside",
            speakingRate: 1.04,
            roomImpulseReverb: "fort_point_brick_casemate",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT2_POWDER_MAGAZINE_ESCAPE_TREE: DialogueTree = {
  treeId: "act2_fort_point_powder_magazine_ambush",
  act: 2,
  era: "2026",
  zoneId: "zone_4b_powder_magazine",
  primarySpeakerId: "sleuth",
  entryNodeId: "magazine_ambush_entry",
  nodes: {
    magazine_ambush_entry: {
      nodeId: "magazine_ambush_entry",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_fort_018",
          speakerId: "sleuth",
          text: "Hey—who's out there by the munition arch?! Wait—hold that grate—!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Startled breath turning into an urgent shout across echoing Civil War masonry, cut off mid-syllable by slamming iron",
            speakingRate: 1.09,
            pitchSemitones: 0.4,
            roomImpulseReverb: "fort_point_brick_casemate",
            sfxCueAfter: "sfx_munition_grate_slam",
            portraitEmotion: "urgent",
          },
        },
      ],
      choices: [
        {
          choiceId: "magazine_rattle_bars_and_gather_kit",
          text: "Test the wedged iron munition grate and search the magazine benches for leverage tools.",
          playerLine: {
            lineId: "act2_fort_019",
            speakerId: "sleuth",
            text: "{{protagonist.catchphrases.locked}} Somebody just wedged the outer iron drop-bar across the hasp—and seven feet of Civil War brick kills almost all my cell signal!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt:
                "Iconic 'It's locked.' beat as iron bars rattle, brief breath pause, then cool-headed detective resolve under ambush pressure",
              speakingRate: 1.03,
              roomImpulseReverb: "fort_point_brick_casemate",
              sfxCueBefore: "sfx_locked_latch_rattle",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredItems: ["item_artifact_bastion_ring"],
            forbiddenFlags: ["escaped_fort_point_magazine"],
          },
          nextNodeId: "magazine_assemble_rig_and_escape",
        },
        {
          choiceId: "magazine_step_back_unconditional",
          text: "Keep moving carefully through Casemate Tier II.",
          playerLine: {
            lineId: "act2_fort_021",
            speakerId: "sleuth",
            text: "Eyes open around these blind brick corners.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Low, vigilant hush while listening for footsteps along the damp brick casemate",
              speakingRate: 0.99,
              roomImpulseReverb: "fort_point_brick_casemate",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    magazine_assemble_rig_and_escape: {
      nodeId: "magazine_assemble_rig_and_escape",
      kind: "monologue",
      onEnterEffects: {
        setFlags: ["trapped_in_fort_point_magazine"],
        grantItems: ["item_civil_war_ramrod_hook_kit"],
        triggerPuzzleId: "puzzle_10_powder_magazine_escape",
      },
      lines: [
        {
          lineId: "act2_fort_022",
          speakerId: "sleuth",
          text: "Okay, think like an 1864 ordnance engineer, {{protagonist.firstName}}. There's an open brick ventilation embrasure above the grate and an iron ringbolt in the outer arch.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Classic sleuth self-coaching under pressure, scanning the room fast",
            speakingRate: 1.02,
            roomImpulseReverb: "fort_point_brick_casemate",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act2_fort_023",
          speakerId: "sleuth",
          text: "A wooden sponge-ramrod, an iron block-and-tackle hook, copper percussion-cap wire, and a heavy canister shot on the cartridge bench... If I thread a counterweight rig cleanly without dropping the canister, I can lift that outer bar myself!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Low, methodical inventory under lock-in pressure, thoughtful pause at '...' before firm, resourceful resolve on 'lift that outer bar myself!'",
            speakingRate: 1.01,
            roomImpulseReverb: "fort_point_brick_casemate",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

/**
 * After the escape, at the scrape marks by the outer drop-bar keepers on the hall face of the
 * cross wall (glb FortDropBarScuffs, hotspot_4b_dropbar_scuffs). These takes were the ambush
 * tree's post-escape branch, which replayed the ambush shout (act2_fort_018) first.
 */
export const ACT2_MAGAZINE_DROPBAR_SCUFFS_TREE: DialogueTree = {
  treeId: "act2_fort_point_magazine_dropbar_scuffs",
  act: 2,
  era: "2026",
  zoneId: "zone_4b_powder_magazine",
  primarySpeakerId: "sleuth",
  entryNodeId: "magazine_dropbar_scuffs",
  nodes: {
    magazine_dropbar_scuffs: {
      nodeId: "magazine_dropbar_scuffs",
      kind: "monologue",
      lines: [
        {
          lineId: "act2_fort_020",
          speakerId: "sleuth",
          text: "Made it out—and whoever wedged that bar vanished down the spiral stair into the fog before I lifted the latch.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Steady, determined breath after a close call",
            speakingRate: 1.0,
            roomImpulseReverb: "fort_point_brick_casemate",
            portraitEmotion: "suspicious",
          },
        },
      ],
      autoAdvanceToNodeId: "magazine_escaped_deduction",
    },

    magazine_escaped_deduction: {
      nodeId: "magazine_escaped_deduction",
      kind: "monologue",
      onEnterEffects: {
        setFlags: ["escaped_fort_point_magazine", "act2_completed", "act3_started"],
        clearFlags: ["trapped_in_fort_point_magazine"],
      },
      lines: [
        {
          lineId: "act2_fort_024",
          speakerId: "sleuth",
          text: "Think about who knew I was heading into Fort Point's upper tiers today: {{suspects.suspect_presidio.fullName}} signed my clearance pass at the Presidio, and whoever wired that haunted Oracle in the Penny Arcade is watching the Wharf. Better hold tight to the Bastion Ring—and take those low-tide coordinates straight out to Lands End.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Breathless but clear-eyed synthesis stepping out of the brick magazine, deliberate beat after 'Bastion Ring—' before setting sights on Lands End",
            speakingRate: 1.0,
            roomImpulseReverb: "fort_point_brick_casemate",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT2_TESSA_FOLLOWUP_TREE: DialogueTree = {
  treeId: "act2_presidio_tessa_fort_point_followup",
  act: 2,
  era: "2026",
  zoneId: "zone_2a_military_archive",
  primarySpeakerId: "suspect_presidio",
  entryNodeId: "tessa_act2_hub",
  nodes: {
    tessa_act2_hub: {
      nodeId: "tessa_act2_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act2_tessa_001",
          speakerId: "suspect_presidio",
          text: "Back from the headlands already, {{protagonist.firstName}}? Please don't drip salt mist onto the 1864 muster rolls—federal conservation humidity stays at forty-five percent in this room.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt: "Crisp, hyper-organized museum curator peering over reading glasses, coolly impatient",
            speakingRate: 1.03,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "neutral",
          },
        },
      ],
      choices: [
        {
          choiceId: "tessa_confront_magazine_ambush",
          text: "Confront {{suspects.suspect_presidio.fullName}} about being locked inside Fort Point's Tier II powder magazine.",
          playerLine: {
            lineId: "act2_tessa_002",
            speakerId: "sleuth",
            text: "Funny thing happened on Casemate Tier II, {{suspects.suspect_presidio.title}} {{suspects.suspect_presidio.lastName}}. Someone followed me past your curatorial barrier and locked me inside the powder magazine.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Measured, razor-sharp confrontation watching every micro-expression without revealing how the latch was barred",
              speakingRate: 0.99,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "suspicious",
            },
          },
          condition: {
            requiredFlags: ["escaped_fort_point_magazine"],
          },
          nextNodeId: "tessa_magazine_deflection",
        },
        {
          choiceId: "tessa_confront_oracle_voice_clone",
          text: "Ask how {{hostClient.fullName}}'s cloned voice ended up inside a 1907 Cliff House machine scanned by {{suspects.suspect_palace.companyName}}.",
          playerLine: {
            lineId: "act2_tessa_003",
            speakerId: "sleuth",
            text: "Remember those scorched 1907 Cliff House fragments {{suspects.suspect_palace.companyName}} processed for you? Today 'The Golden Gate Oracle' at the Penny Arcade tracked my face and threatened me in {{hostClient.fullName}}'s synthesized voice.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Direct, linking Presidio's contractor straight to the Wharf threat",
              speakingRate: 1.01,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredClues: [
              "clue_automaton_cloned_voice_warning",
              "clue_scorched_1907_archive_scans",
            ],
          },
          nextNodeId: "tessa_pythia_deflection",
        },
        {
          choiceId: "tessa_ask_battery_azimuth_plaque",
          text: "Ask about the 312 deg NW / +7.5 deg ordnance table on the Presidio Battery Overlook.",
          playerLine: {
            lineId: "act2_tessa_004",
            speakerId: "sleuth",
            text: "Out on the Battery Overlook, an 1864 Signal Corps plaque lists a 312-degree traverse and plus-7.5-degree elevation labeled 'BASTION SOUTH TIER.' Still sure Colonel Silas {{hostClient.lastName}}'s Triad is just folklore?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Polite academic challenge backed by hard field data",
              speakingRate: 1.0,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "curious",
            },
          },
          condition: {
            requiredClues: ["clue_battery_azimuth_plaque"],
          },
          nextNodeId: "tessa_azimuth_dismissal",
        },
        {
          choiceId: "tessa_confront_lora_marina_link",
          text: "Mention the rogue 915MHz LoRa relay pointing from the Wharf substation toward the Marina.",
          playerLine: {
            lineId: "act2_tessa_005",
            speakerId: "sleuth",
            text: "Somebody spliced an encrypted radio uplink into the Wharf cable-car vault aimed straight toward the Palace of Fine Arts lagoon—where your contractor {{suspects.suspect_palace.fullName}} is staging her keynote.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Probing whether she cracks when her tech partner's turf is named",
              speakingRate: 1.01,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "suspicious",
            },
          },
          condition: {
            requiredClues: ["clue_substation_lora_wiretap"],
          },
          nextNodeId: "tessa_lora_brushoff",
        },
        {
          choiceId: "tessa_act2_polite_signoff",
          text: "I'll let you get back to your cataloging, {{suspects.suspect_presidio.title}} {{suspects.suspect_presidio.lastName}}.",
          playerLine: {
            lineId: "act2_tessa_006",
            speakerId: "sleuth",
            text: "I'll let you get back to your cataloging, {{suspects.suspect_presidio.title}} {{suspects.suspect_presidio.lastName}}.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Crisp, polite professional exit",
              speakingRate: 1.0,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    tessa_magazine_deflection: {
      nodeId: "tessa_magazine_deflection",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_tessa_007",
          speakerId: "suspect_presidio",
          text: "Wedged the outer wrought-iron drop-bar? Don't be melodramatic, {{protagonist.firstName}}—I mean, those 1861 munition hinges sag three-eighths of an inch whenever sea gusts funnel down the courtyard. One heavy draft slams the grate and drops the exterior bar by gravity.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Too-quick unguarded blurt naming the wedged outer drop-bar, sharp breath-catch on '—I mean,', snapping back into brisk curatorial authority",
            speakingRate: 1.05,
            pitchSemitones: 0.2,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "defensive",
          },
        },
        {
          lineId: "act2_tessa_008",
          speakerId: "sleuth",
          text: "Gravity doesn't sprint down granite stairs when it hears me rattle the latch. Who else checked out a Casemate Tier II pass today?",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Unblinking follow-up catching the flaw in her excuse",
            speakingRate: 1.0,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act2_tessa_009",
          speakerId: "suspect_presidio",
          text: "Nobody on my ledger—though Pier 43 charter crews have been caught hopping the seawall chain twice this month. If {{suspects.suspect_wharf.fullName}} is shadowing you through federal monuments, take it to the Park Police instead of tracking brick dust across my reading room.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt: "Icy composure, smoothly redirecting blame back onto Fisherman's Wharf",
            speakingRate: 1.02,
            roomImpulseReverb: "presidio_archive_hall",
            sfxCueAfter: "sfx_telegraph_paper_rustle",
            portraitEmotion: "flustered",
          },
        },
      ],
      autoAdvanceToNodeId: "tessa_act2_hub",
    },

    tessa_pythia_deflection: {
      nodeId: "tessa_pythia_deflection",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_tessa_010",
          speakerId: "suspect_presidio",
          text: "The Presidio Trust hired {{suspects.suspect_palace.companyName}} strictly for multispectral handwriting recovery on 1906 and 1907 fire fragments—at zero cost to our stretched endowment, I might add. What {{suspects.suspect_palace.fullName}} or some Wharf carnival prankster does with synthetic audio models has nothing to do with this archive.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt: "Rehearsed bureaucratic precision, slightly too quick to mention the endowment",
            speakingRate: 1.04,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "defensive",
          },
        },
      ],
      autoAdvanceToNodeId: "tessa_act2_hub",
    },

    tessa_azimuth_dismissal: {
      nodeId: "tessa_azimuth_dismissal",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_tessa_011",
          speakerId: "suspect_presidio",
          text: "312 degrees Northwest is simply the standard bore-sight calibration benchmark across the Golden Gate channel, {{protagonist.firstName}}. Every amateur treasure hunter mistakes routine Civil War artillery surveying for secret Gold Rush vaults.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt: "Dry academic condescension, neatly stacking folders on her mahogany desk",
            speakingRate: 1.01,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "amused",
          },
        },
      ],
      autoAdvanceToNodeId: "tessa_act2_hub",
    },

    tessa_lora_brushoff: {
      nodeId: "tessa_lora_brushoff",
      kind: "exchange",
      lines: [
        {
          lineId: "act2_tessa_012",
          speakerId: "suspect_presidio",
          text: "Half the Marina District is packed with robotics founders chasing Series B headlines before {{suspects.suspect_palace.firstName}}'s showcase tomorrow night. {{suspects.suspect_palace.companyName}}'s archive grant covered charred 1907 paper—once a private vendor delivers the readout, their clearance ends at the perimeter fence. Ask {{suspects.suspect_palace.fullName}} about her radio permits yourself after dark.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Dry, razor-edged curatorial disdain toward Silicon Valley vendors, clipped pause after 'perimeter fence'",
            speakingRate: 1.01,
            pitchSemitones: -0.2,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "neutral",
          },
        },
      ],
      autoAdvanceToNodeId: "tessa_act2_hub",
    },
  },
};
