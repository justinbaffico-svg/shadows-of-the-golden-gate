import type { DialogueTree } from "../../../contracts/index.js";

/**
 * Act V Part 1 — Midnight Wharf Alliance with `{{suspects.suspect_wharf.fullName}}`,
 * Pea-Soup Fog Radar Crossing to Alcatraz Island, and Three-Phase Powerhouse Synchronization.
 *
 * Aligns with `src/data/story-dag.json` nodes:
 * - `act5_ally_with_dante_at_pier43`
 * - `act5_puzzle_24_midnight_radar_crossing`
 * - `act5_puzzle_06_alcatraz_powerhouse`
 */

export const ACT5_PIER43_DANTE_ALLIANCE_TREE: DialogueTree = {
  treeId: "tree_act5_pier43_dante_alliance",
  act: 5,
  era: "2026",
  zoneId: "zone_3b_pier43_boardwalk",
  primarySpeakerId: "suspect_wharf",
  entryNodeId: "pier43_midnight_arrival",
  nodes: {
    pier43_midnight_arrival: {
      nodeId: "pier43_midnight_arrival",
      kind: "hub",
      lines: [
        {
          lineId: "act5_alliance_001",
          speakerId: "suspect_wharf",
          text: "Whoa—easy on the wet planks, detective! You look like you just outran a Marina yacht-club regatta—and a swarm of angry floodlights.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Startled, alert dockside urgency in thick midnight fog",
            speakingRate: 1.04,
            roomImpulseReverb: "wharf_pier_boardwalk",
            sfxCueBefore: "foghorn_pier43_harbor_bell",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "present_full_exoneration_and_ask_for_launch",
          text: "[Clues: LiDAR, Deepfake & Emails] I can clear {{suspects.suspect_wharf.lastName}} Bay Shipping completely—if you run me out to Alcatraz right now!",
          playerLine: {
            lineId: "act5_alliance_002",
            speakerId: "sleuth",
            text: "{{suspects.suspect_wharf.firstName}}, I have everything: 905-nanometer {{seriesEasterEggs.autonomousTaxiBrand}} LiDAR proving your uncle's cufflink was planted from a Presidio SUV, a Mel-spectrogram proving '{{hostClient.firstName}}'s' 1:30 AM call to your sister was a {{suspects.suspect_palace.companyName}} deepfake, and emails showing {{suspects.suspect_presidio.fullName}} and {{suspects.suspect_palace.fullName}} are heading to Alcatraz right now!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Breathless, rapid-fire urgency laying every card on the table",
              speakingRate: 1.08,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "urgent",
            },
          },
          condition: {
            requiredFlags: ["act5_started", "cleared_dante_via_lidar"],
            requiredClues: [
              "clue_lidar_planted_cufflink_proof",
              "clue_spectrogram_presidio_foghorn_signature",
              "clue_pythia_tessa_conspiracy_emails",
            ],
            requiredItems: [
              "item_artifact_bastion_ring",
              "item_artifact_sea_cliff_ring",
              "item_artifact_sentinel_ring",
            ],
            timeOfDay: "night",
          },
          effects: {
            setFlags: ["dante_allied_for_alcatraz"],
            unlockClues: ["clue_bay_shoal_radar_vectors"],
          },
          nextNodeId: "dante_vindicated_and_preps_launch",
        },
        {
          choiceId: "ask_about_channel_fog_conditions",
          text: "Did two high-speed launches just cut across the Golden Gate channel toward The Rock?",
          playerLine: {
            lineId: "act5_alliance_003",
            speakerId: "sleuth",
            text: "Did you hear twin outboards tearing out of the Marina slips toward Alcatraz five minutes ago?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Taut, breathless dockside check",
              speakingRate: 1.05,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "urgent",
            },
          },
          nextNodeId: "dante_spotted_phantom_wakes",
        },
        {
          choiceId: "hold_off_boarding_momentarily",
          text: "Give me thirty seconds to check my gear before we cast off.",
          playerLine: {
            lineId: "act5_alliance_004",
            speakerId: "sleuth",
            text: "Hold that mooring line thirty seconds, {{suspects.suspect_wharf.firstName}}—let me double-check my notebook before we cast off.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Quick, focused preparation",
              speakingRate: 1.02,
              roomImpulseReverb: "wharf_pier_boardwalk",
              portraitEmotion: "determined",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },
    dante_spotted_phantom_wakes: {
      nodeId: "dante_spotted_phantom_wakes",
      kind: "exchange",
      lines: [
        {
          lineId: "act5_alliance_005",
          speakerId: "suspect_wharf",
          text: "Heard 'em AND clocked 'em on my handheld radar. Running dark for Alcatraz's old powerhouse cove with an east set that could put a tourist boat on the shoals.",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Grim waterfront mariner squinting into thick bay fog",
            speakingRate: 1.02,
            roomImpulseReverb: "wharf_pier_boardwalk",
            sfxCueAfter: "foghorn_alcatraz_north",
            portraitEmotion: "suspicious",
          },
        },
      ],
      autoAdvanceToNodeId: "pier43_midnight_arrival",
    },
    dante_vindicated_and_preps_launch: {
      nodeId: "dante_vindicated_and_preps_launch",
      kind: "exchange",
      lines: [
        {
          lineId: "act5_alliance_006",
          speakerId: "suspect_wharf",
          text: "...A {{suspects.suspect_palace.lastName}} heiress and The Presidio's own chief curator. They faked {{hostClient.fullName}}'s voice to set my kid sister's crew on the M/V Rosa del Mar up as the fall guy—and planted my family's crest on Alamo Square?",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt:
              "Stunned beat of silence before '...', then a low, dangerous rumble of protective older-brother anger thawing into profound relief",
            speakingRate: 0.96,
            pitchSemitones: -0.3,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act5_alliance_007",
          speakerId: "suspect_wharf",
          text: "I owe you a lifetime supply of sourdough chowder, {{protagonist.firstName}}. Come on—my muffled thirty-two-footer, the M/V Rosa del Mar, is warm in the Gold Rush slip under the cable vault. Take my annotated shoal-and-radar chart; you steer the green CRT pings between the bell buoys while I work the twin throttles!",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Fierce, loyal camaraderie throwing off mooring lines",
            speakingRate: 1.06,
            roomImpulseReverb: "wharf_pier_boardwalk",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act5_alliance_008",
          speakerId: "sleuth",
          text: "Once you drop me on Alcatraz's powerhouse dock, get on VHF Channel 16 with your LiDAR and spectrogram copies—bring the Coast Guard and federal park rangers right behind us!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Decisive captain-to-ally command over lapping water",
            speakingRate: 1.04,
            roomImpulseReverb: "wharf_pier_boardwalk",
            portraitEmotion: "urgent",
          },
        },
      ],
      choices: [
        {
          choiceId: "launch_midnight_crossing_to_alcatraz",
          text: "Take the helm and navigate the midnight fog radar run to Alcatraz!",
          playerLine: {
            lineId: "act5_alliance_009",
            speakerId: "sleuth",
            text: "Running lights off, CRT radar live. Let's thread the Rock!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt:
                "Hushed, adrenaline-charged resolve stepping aboard at Pier 43, crisp pause after 'CRT radar live.' before 'Let's thread the Rock!'",
              speakingRate: 1.05,
              roomImpulseReverb: "wharf_pier_boardwalk",
              sfxCueAfter: "sfx_radar_crt_ping",
              portraitEmotion: "determined",
            },
          },
          effects: {
            triggerPuzzleId: "puzzle_24_midnight_bay_radar_navigation",
            transitionToZoneId: "zone_7a_alcatraz_powerhouse",
          },
          nextNodeId: null,
        },
      ],
    },
  },
};

export const ACT5_ALCATRAZ_RADAR_AND_POWERHOUSE_TREE: DialogueTree = {
  treeId: "tree_act5_alcatraz_radar_and_powerhouse",
  act: 5,
  era: "2026",
  zoneId: "zone_7a_alcatraz_powerhouse",
  primarySpeakerId: "sleuth",
  entryNodeId: "alcatraz_dock_landing",
  nodes: {
    alcatraz_dock_landing: {
      nodeId: "alcatraz_dock_landing",
      kind: "exchange",
      onEnterEffects: {
        // No solved flag or arrival flag here: the Puzzle 24 DAG node sets those only once the
        // radar run is really solved (this talk's hotspot waits for that solve). The fuse is the
        // dock find (`act5_recover_dropped_powerhouse_fuse`): picking it off the timbers or
        // hearing about it here both hand it over, so "Got the 400-amp fuse" is always true.
        grantItems: ["item_powerhouse_synchroscope_fuse"],
        sfxCue: "sfx_radar_crt_ping",
      },
      lines: [
        {
          lineId: "act5_powerhouse_001",
          speakerId: "suspect_wharf",
          text: "Three bell buoys in that soup without scraping a single barnacle. {{suspects.suspect_cable.firstName}} wasn't kidding, kid. You've got salt water in your veins!",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Hushed, impressed whisper idling the boat against Alcatraz's concrete dock",
            speakingRate: 1.03,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueBefore: "sfx_radar_crt_ping",
            sfxCueDuring: "foghorn_alcatraz_north",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act5_powerhouse_002",
          speakerId: "suspect_wharf",
          text: "See those two black ribs tied off past the coal chute? Both {{suspects.suspect_palace.firstName}} and {{suspects.suspect_presidio.firstName}} are already up inside the cellhouse. Watch your step—somebody dropped a heavy 400-amp copper cartridge fuse right on the dock timbers in their hurry!",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Low tactical warning pointing through swirling beacon fog",
            speakingRate: 1.04,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act5_powerhouse_003",
          speakerId: "sleuth",
          text: "Got the 400-amp fuse and exciter handle! Pull back outside the searchlight sweep and hail the Coast Guard, {{suspects.suspect_wharf.firstName}}—I'm bringing Alcatraz's 1939 powerhouse back online.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Steely midnight whisper leaping onto the powerhouse landing",
            speakingRate: 1.04,
            roomImpulseReverb: "underground_cable_vault",
            portraitEmotion: "determined",
          },
        },
      ],
      choices: [
        {
          choiceId: "synchronize_three_phase_powerhouse",
          text: "Seat the 400A cartridge fuse, balance manifold pressure, and close the synchroscope at 12 o'clock.",
          playerLine: {
            lineId: "act5_powerhouse_004",
            speakerId: "sleuth",
            text: "Auxiliary diesel bus live... Wait for the rotating phase needle to kiss twelve o'clock straight up—NOW!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Split-second engineering precision inside the echoing powerhouse",
              speakingRate: 1.05,
              roomImpulseReverb: "underground_cable_vault",
              sfxCueAfter: "sfx_synchroscope_breaker_lock",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredItems: ["item_powerhouse_synchroscope_fuse"],
          },
          // Opens the manifold puzzle only; its DAG node sets the solved flag and consumes the
          // fuse on a real solve, and the resumed node carries the move to Broadway (QA-14 class).
          effects: {
            triggerPuzzleId: "puzzle_06_alcatraz_powerhouse_manifold",
          },
          nextNodeId: "powerhouse_energized_transition",
        },
        {
          choiceId: "inspect_switchgear_first",
          text: "Check the corroded three-phase busbars before throwing the main breaker.",
          playerLine: {
            lineId: "act5_powerhouse_005",
            speakerId: "sleuth",
            text: "Sixty years of salt air on three-phase copper—better trace the manifold valves before closing that breaker.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Careful industrial inspection",
              speakingRate: 0.99,
              roomImpulseReverb: "underground_cable_vault",
              portraitEmotion: "curious",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },
    powerhouse_energized_transition: {
      nodeId: "powerhouse_energized_transition",
      kind: "monologue",
      onEnterEffects: {
        transitionToZoneId: "zone_7b_cellhouse_broadway",
      },
      lines: [
        {
          lineId: "act5_powerhouse_006",
          speakerId: "sleuth",
          text: "Phase-lock! Hear that deep sixty-hertz hum climbing the cliffside conduit? Both the Main Cellhouse cages on Broadway AND the buried 1859 Citadel circuit below it just came alive!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Thrilled urgency as heavy industrial transformers hum to life",
            speakingRate: 1.03,
            roomImpulseReverb: "underground_cable_vault",
            sfxCueBefore: "sfx_synchroscope_breaker_lock",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};
