import type { DialogueTree } from "../../../contracts/index.js";

/**
 * Act IV Opening Investigation — Presidio Plotting Bunker Snoop, Gaslit Night Shift,
 * Wharf Chandlery Stealth Snoop, and Mel-Spectrogram Deepfake Audio Reveal.
 *
 * Aligns with `src/data/story-dag.json` nodes:
 * - `act4_snoop_trigger_tessa_crissy_call`
 * - `act4_take_tessa_bunker_key` (the drawer hotspot; the legacy in-dialogue choice below)
 * - `act4_snoop_discover_tessa_bunker` (`tree_act4_presidio_bunker_discovery`, in the bunker)
 * - `act4_shift_to_gaslit_night`
 * - `act4_snoop_trigger_dante_fog_bell`
 * - `act4_puzzle_19_ais_spoof_trace`
 * - `act4_puzzle_21_clipper_ship_safe`
 * - `act4_puzzle_22_deepfake_spectrogram`
 */

export const ACT4_PRESIDIO_BUNKER_SNOOP_TREE: DialogueTree = {
  treeId: "tree_act4_presidio_bunker_snoop",
  act: 4,
  era: "2026",
  zoneId: "zone_2a_military_archive",
  primarySpeakerId: "suspect_presidio",
  entryNodeId: "archive_post_lidar_hub",
  nodes: {
    archive_post_lidar_hub: {
      nodeId: "archive_post_lidar_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act4_bunker_001",
          speakerId: "suspect_presidio",
          text: "Back again, {{protagonist.firstName}}? Unless you brought fresh Signal Corps provenance notes, my afternoon is spoken for by federal inventory.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt: "Brisk, guarded museum curator keeping a tight rein on impatience",
            speakingRate: 1.04,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "suspicious",
          },
        },
      ],
      choices: [
        {
          choiceId: "probe_presidio_fleet_suvs",
          text: "Do Presidio curatorial staff sign out federal roof-rack SUVs after midnight?",
          playerLine: {
            lineId: "act4_bunker_002",
            speakerId: "sleuth",
            text: "Quick procedural question, {{suspects.suspect_presidio.title}} {{suspects.suspect_presidio.lastName}}—do curatorial staff ever sign out Presidio Trust SUVs with ordnance roof racks after midnight?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Calm, surgical detective testing a suspect's composure",
              speakingRate: 1.0,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredClues: ["clue_lidar_planted_cufflink_proof"],
          },
          nextNodeId: "tessa_suv_deflection",
        },
        {
          choiceId: "ask_about_1915_exposition_crates",
          text: "Did the archive ever store 1915 Panama-Pacific acoustic chimes from the Palace of Fine Arts?",
          playerLine: {
            lineId: "act4_bunker_003",
            speakerId: "sleuth",
            text: "When the War Department ceded the Marina fairgrounds after 1915, did the Signal Corps archive {{throwbackProtagonist.fullName}}'s tuned brass exposition chimes?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Inquisitive historical researcher tone",
              speakingRate: 1.01,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "tessa_chimes_denial",
        },
        {
          choiceId: "trigger_crissy_field_shell_decoy",
          text: "[Signal {{phoneFriends.bestFriends.duoLabel}}] Phone in the bogus Crissy Field Civil War shell discovery.",
          playerLine: {
            lineId: "act4_bunker_004",
            speakerId: "sleuth",
            text: "{{phoneFriends.bestFriends.duoLabel}}, we're set—cue that Crissy Field beach-jogger call right now.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt:
                "Hushed, conspiratorial whisper into her phone behind the archive bookstack, subtle pause after 'we're set—'",
              speakingRate: 1.02,
              roomImpulseReverb: "presidio_archive_hall",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredFlags: ["act4_started"],
            requiredClues: ["clue_lidar_planted_cufflink_proof"],
            requiredItems: ["item_sf_clipper_transit_pass"],
            timeOfDay: "day",
            forbiddenFlags: ["snooped_tessa_desk_and_bunker"],
          },
          sfxCue: "sfx_phone_ring_vintage",
          nextNodeId: "tessa_lured_to_crissy_field",
        },
        {
          choiceId: "leave_archive_politely",
          text: "I'll let you finish your federal inventory.",
          playerLine: {
            lineId: "act4_bunker_005",
            speakerId: "sleuth",
            text: "I'll let you get back to your federal inventory, {{suspects.suspect_presidio.title}} {{suspects.suspect_presidio.lastName}}.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Polite, composed sign-off",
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
    tessa_suv_deflection: {
      nodeId: "tessa_suv_deflection",
      kind: "exchange",
      lines: [
        {
          lineId: "act4_bunker_006",
          speakerId: "suspect_presidio",
          text: "Half a dozen park rangers, coastal engineers, and Fort Point contractors share that motor pool. Unless you have a license plate—which San Francisco fog tends to swallow whole—you're chasing taillights.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt: "Micro-pause of alarm masked by icy bureaucratic precision",
            speakingRate: 1.05,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "defensive",
          },
        },
        {
          lineId: "act4_bunker_007",
          speakerId: "sleuth",
          text: "Interesting... Her left hand went straight to that locked center desk drawer the moment I said 'midnight.'",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Low, sotto voce detective aside—thoughtful pause after 'Interesting...', sharp quiet certainty on 'midnight'",
            speakingRate: 0.98,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "suspicious",
          },
        },
      ],
      autoAdvanceToNodeId: "archive_post_lidar_hub",
    },
    tessa_chimes_denial: {
      nodeId: "tessa_chimes_denial",
      kind: "exchange",
      lines: [
        {
          lineId: "act4_bunker_008",
          speakerId: "suspect_presidio",
          text: "World's Fair novelty brass? Hardly coastal artillery, {{protagonist.firstName}}. Anything left over from the 1915 Exposition was either melted for scrap or sealed in the Battery storage vaults decades ago.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Cool, dismissive academic condescension—clipped scoff on 'novelty brass?', micro-pause before 'Hardly coastal artillery' while keeping her gaze off the Battery map rack",
            speakingRate: 1.03,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "neutral",
          },
        },
      ],
      autoAdvanceToNodeId: "archive_post_lidar_hub",
    },
    tessa_lured_to_crissy_field: {
      nodeId: "tessa_lured_to_crissy_field",
      kind: "exchange",
      onEnterEffects: {
        setFlags: ["snoop_tessa_crissy_field_active"],
        sfxCue: "sfx_phone_ring_vintage",
      },
      lines: [
        {
          lineId: "act4_bunker_009",
          speakerId: "suspect_presidio",
          text: "Golden Gate Curatorial Desk, {{suspects.suspect_presidio.lastName}} speaking... What? A rusted ten-inch Parrott shell rolled up in the Crissy Field kelp line near kids and off-leash dogs?!",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt: "Startled professional urgency answering a desk phone",
            speakingRate: 1.08,
            roomImpulseReverb: "presidio_archive_hall",
            sfxCueBefore: "sfx_phone_ring_vintage",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act4_bunker_010",
          speakerId: "suspect_presidio",
          text: "Nobody touch the fuse plug—I'm bringing the ordnance containment case right now! Out of the reading room, {{protagonist.firstName}}, I'm locking up... Right after I grab my field boots.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt: "Flustered haste, grabbing keys and rushing toward the exit",
            speakingRate: 1.12,
            roomImpulseReverb: "presidio_archive_hall",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act4_bunker_011",
          speakerId: "sleuth",
          text: "{{phoneFriends.bestFriends.friendA.firstName}} deserves an Academy Award for that panicked dog-walker voice. {{suspects.suspect_presidio.firstName}} left her center desk latch half-turned—time to snoop fast!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Playful grin shifting into brisk stealth urgency",
            speakingRate: 1.04,
            roomImpulseReverb: "presidio_archive_hall",
            sfxCueAfter: "music_stem_07_snooping_in_the_dark",
            portraitEmotion: "amused",
          },
        },
      ],
      choices: [
        {
          choiceId: "search_the_archivist_drawer",
          text: "Look in the pedestal drawer.",
          nextNodeId: null,
        },
        {
          // Only a conversation resumed from an older save can reach this once the passage is open.
          condition: { requiredFlags: ["passage_2c_presidio_bunker_open"] },
          choiceId: "open_desk_and_plotting_bunker",
          text: "Take the War Department bunker key and slip behind the Battery map rack.",
          playerLine: {
            lineId: "act4_bunker_012",
            speakerId: "sleuth",
            text: "Heavy brass key stamped 'SIGNAL CORPS PLOTTING BUNKER—2C.' Let's see what {{suspects.suspect_presidio.fullName}} is hiding behind the Battery map rack.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt:
                "Hushed, focused close-mic whisper lifting a heavy brass key from the drawer, taut pause after '2C.'",
              speakingRate: 1.01,
              roomImpulseReverb: "presidio_archive_hall",
              sfxCueBefore: "sfx_brass_key_unlock",
              portraitEmotion: "determined",
            },
          },
          // Same outcome as taking the key from the drawer: the bunker itself is searched in 2C
          // (`tree_act4_presidio_bunker_discovery`), so the reveal can never be skipped.
          effects: {
            setFlags: ["passage_2c_presidio_bunker_open"],
            grantItems: ["item_crissy_field_ordnance_ledger_key"],
            transitionToZoneId: "zone_2c_plotting_bunker",
          },
          nextNodeId: null,
        },
      ],
    },
  },
};

/**
 * The first look at the audit notice (or the chime crate) inside the Plotting Bunker. Playing it
 * is what completes `act4_snoop_discover_tessa_bunker`: the drawer key only opens the door.
 * The node keeps its original id so a save paused inside the old in-archive reveal resumes here.
 */
export const ACT4_PRESIDIO_BUNKER_DISCOVERY_TREE: DialogueTree = {
  treeId: "tree_act4_presidio_bunker_discovery",
  act: 4,
  era: "2026",
  zoneId: "zone_2c_plotting_bunker",
  primarySpeakerId: "sleuth",
  entryNodeId: "bunker_discovery_reveal",
  nodes: {
    bunker_discovery_reveal: {
      nodeId: "bunker_discovery_reveal",
      kind: "monologue",
      onEnterEffects: {
        setFlags: ["snooped_tessa_desk_and_bunker"],
        clearFlags: ["snoop_tessa_crissy_field_active"],
        grantItems: ["item_1915_brass_exposition_chimes"],
        unlockClues: ["clue_presidio_bunker_embezzlement_audit"],
      },
      lines: [
        {
          lineId: "act4_bunker_013",
          speakerId: "sleuth",
          text: "{{protagonist.catchphrases.clueFound}} An Inspector General federal audit notice! {{suspects.suspect_presidio.fullName}} diverted four hundred twelve thousand eight hundred dollars from the Fort Point Coastal Endowment—and her repayment deadline is Monday morning!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Hushed, sharp intake of breath inside the echoing concrete bunker, low whistle of astonishment on the exact deficit figure",
            speakingRate: 1.0,
            roomImpulseReverb: "concrete_bunker_echo",
            sfxCueBefore: "sfx_notebook_pencil_jot",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act4_bunker_014",
          speakerId: "sleuth",
          text: "Even worse: here's a covert gate-override log for Fort Point's powder magazine at the exact minute someone locked me inside, sitting right next to a crate of four 1915 Panama-Pacific brass chimes stamped by {{throwbackProtagonist.fullName}}!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Mounting realization piecing together the betrayal",
            speakingRate: 1.02,
            roomImpulseReverb: "concrete_bunker_echo",
            sfxCueAfter: "sfx_exposition_chime_harmonic",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act4_bunker_015",
          speakerId: "sleuth",
          text: "I'd better get back to {{hostClient.lastName}} House, wind the bedroom clock to nightfall, and check both Pier 43 and {{suspects.suspect_palace.companyName}}'s Palace of Fine Arts keynote under cover of darkness.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Low, resolute whisper inside the echoing bunker, steady pause after 'nightfall,' locking in her two-stop night plan",
            speakingRate: 1.0,
            roomImpulseReverb: "concrete_bunker_echo",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT4_WHARF_NIGHT_SNOOP_AND_DEEPFAKE_TREE: DialogueTree = {
  treeId: "tree_act4_wharf_night_snoop_and_deepfake",
  act: 4,
  era: "2026",
  zoneId: "zone_3d_chandlery_office",
  primarySpeakerId: "sleuth",
  entryNodeId: "pier43_fog_bell_snoop_entry",
  nodes: {
    pier43_fog_bell_snoop_entry: {
      nodeId: "pier43_fog_bell_snoop_entry",
      kind: "monologue",
      onEnterEffects: {
        setFlags: ["time_is_night", "snoop_dante_fog_bell_active"],
        clearFlags: ["time_is_day"],
        unlockClues: ["clue_ship_watch_bells_cipher"],
        sfxCue: "foghorn_pier43_harbor_bell",
      },
      lines: [
        {
          lineId: "act4_deepfake_001",
          speakerId: "sleuth",
          text: "Two slow strikes and one brisk ring on the Pier 43 bronze fog-bell... There goes {{suspects.suspect_wharf.firstName}} out onto the outer berth with a flashlight to check for a night barge.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Low, breathless night-stealth voice over lapping pier water",
            speakingRate: 0.98,
            roomImpulseReverb: "wharf_pier_boardwalk",
            sfxCueBefore: "foghorn_pier43_harbor_bell",
            sfxCueAfter: "music_stem_07_snooping_in_the_dark",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act4_deepfake_002",
          speakerId: "sleuth",
          text: "Up through the tidal-slip trapdoor and into the {{suspects.suspect_wharf.lastName}} chandlery! Look behind that oil painting of the 1851 clipper Flying Cloud—a brass wall safe paired with a harbor watch-bell log, right beside {{suspects.suspect_wharf.firstName}}'s backlit SF Bay AIS chart.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Quiet excitement upon slipping through a hidden trapdoor",
            speakingRate: 1.01,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueBefore: "sfx_floorboard_creak_02",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "trace_spoofed_ais_and_crack_safe",
          text: "Cross-check the AIS bay chart against the rogue LoRa node, then dial the Clipper safe.",
          playerLine: {
            lineId: "act4_deepfake_003",
            speakerId: "sleuth",
            text: "First let's overlay Coast Guard buoy wakes onto these impossible forty-two-knot GPS tracks—then translate the ship's watch bells onto that brass dial.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Methodical forensic focus while snooping",
              speakingRate: 1.02,
              roomImpulseReverb: "victorian_wood_parlor",
              sfxCueAfter: "sfx_safe_tumbler_click",
              portraitEmotion: "determined",
            },
          },
          // The AIS trace (Puzzle 19) is solved first at the chart; this choice then opens the
          // Clipper safe (Puzzle 21) only. The safe's DAG node sets its flags and grants the
          // microcassette on a real solve, and the resumed node ends the snoop (QA-14 class).
          condition: {
            requiredFlags: ["solved_puzzle_19_ais_spoof_trace"],
            requiredItems: ["item_rogue_lora_transceiver", "item_brass_bell_charm"],
            requiredClues: ["clue_substation_lora_wiretap"],
          },
          effects: {
            triggerPuzzleId: "puzzle_21_clipper_ship_safe",
          },
          nextNodeId: "voicemail_playback_and_spectrogram",
        },
        {
          choiceId: "slip_back_down_trapdoor",
          text: "Slip quietly back down the tidal-slip trapdoor for now.",
          playerLine: {
            lineId: "act4_deepfake_004",
            speakerId: "sleuth",
            text: "Footsteps on the pier planks—better duck back down the trapdoor before {{suspects.suspect_wharf.firstName}} turns around.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Cautious whisper retreating down ladder",
              speakingRate: 1.04,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "urgent",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },
    voicemail_playback_and_spectrogram: {
      nodeId: "voicemail_playback_and_spectrogram",
      kind: "cinematic",
      onEnterEffects: {
        clearFlags: ["snoop_dante_fog_bell_active"],
        // Puzzle 22 is solved at the guest-bedroom spectrogram, never by this playback: its DAG
        // node sets the solved flag and unlocks the foghorn-signature clue on a real solve.
        transitionToZoneId: "zone_1c_guest_bedroom",
      },
      lines: [
        {
          lineId: "act4_deepfake_005",
          speakerId: "sleuth",
          text: "{{suspects.suspect_wharf.firstName}} wasn't lying! His charter boat was moored dead-still by the wake sensor while a software-defined radio transmitter on the Palace of Fine Arts lagoon spoofed his AIS track across the Golden Gate.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Hushed, triumphant whispered breakthrough inside the darkened chandlery office, crisp diction",
            speakingRate: 1.02,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act4_deepfake_006",
          speakerId: "automaton_oracle",
          text: "{{suspects.suspect_wharf.lastName}} Charter Dispatch—this is {{hostClient.fullName}}. Bring your thirty-two-foot launch, the M/V Rosa del Mar, under Fort Point at two o'clock sharp. Tell no one, or my family's survey charts go to the federal marshal.",
          voiceMeta: {
            googleVoicePreset: "oracle_automaton_cloned_eleanor",
            stylePrompt:
              "Chillingly realistic AI voice-clone of an older patrician professor over crackly marine VHF static, unnatural breathless splice before 'Tell no one'",
            speakingRate: 0.95,
            pitchSemitones: -0.5,
            roomImpulseReverb: "phone_speaker_filter",
            sfxCueBefore: "sfx_oracle_servo_whir",
            sfxCueDuring: "foghorn_gg_south_tower",
            portraitEmotion: "eerie",
          },
        },
        {
          lineId: "act4_deepfake_007",
          speakerId: "sleuth",
          text: "Chills... At 1:30 AM, the real {{hostClient.fullName}} was sedated at St. Mary's Hospital! Look at the Mel-spectrogram above eight kilohertz—three vertical neural-vocoder phase seams identical to {{suspects.suspect_palace.companyName}}'s voice synthesis model.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Quiet, involuntary shudder on 'Chills...', snapping into razor-sharp audio-forensic precision",
            speakingRate: 1.01,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act4_deepfake_008",
          speakerId: "sleuth",
          text: "And when I boost that breath gap by plus twenty-four decibels... listen! That's the low B-flat Golden Gate South Tower diaphone mixed with rustling eucalyptus wind—recorded straight off the Presidio Battery Overlook!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Hushed pause after 'decibels...' as she listens on headphones, then an electrifying eureka breakthrough",
            speakingRate: 1.03,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueBefore: "foghorn_gg_south_tower",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act4_deepfake_009",
          speakerId: "sleuth",
          text: "Two suspects, one pipeline: Presidio access and Marina AI. Next stop—{{suspects.suspect_palace.fullName}}'s night keynote under the Palace of Fine Arts dome.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Cool, steely resolve heading into the lion's den",
            speakingRate: 0.99,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};
