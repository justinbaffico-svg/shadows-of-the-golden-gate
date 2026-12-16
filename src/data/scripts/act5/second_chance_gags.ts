import type { DialogueTree, PuzzleId } from "../../../contracts/index.js";

/**
 * Classic HeR Interactive "Second-Chance" Fail Micro-Scenes (`src/data/scripts/act5/second_chance_gags.ts`).
 *
 * Covers every puzzle in `CANONICAL_PUZZLES` with `hasSecondChanceHazard: true`:
 * 1. `puzzle_02_substation_sheave_tensioner` — Live 600V DC traction disconnect arc
 * 2. `puzzle_10_powder_magazine_escape` — Dropped counterweight canister / jammed outer bar
 * 3. `puzzle_24_midnight_bay_radar_navigation` — Bay shoal / Coast Guard searchlight / drone sweep
 * 4. `puzzle_13_assay_balance_triad_vault` — Counterfeit 1854 gold slug / rising cistern flood-trap
 *
 * Plus classic environmental & stealth Second-Chance gags:
 * 5. Blown 110V Victorian cellar glass fuse arc (`puzzle_01_victorian_fuse_box` overload)
 * 6. Sutro Baths seawall wave surge (`puzzle_17_sutro_tide_sluice_wheel` overflow)
 * 7. Caught snooping during a suspect snoop window (Wharf / Presidio snoop timer expiry)
 * 8. Palace of Fine Arts VIP Pavilion security drone strobe catch (`snoop_mira_stage_rehearsal_active`)
 *
 * Every `lineId` uses deterministic format `act5_fail_<slug>_<NNN>`.
 */

export const ACT5_FAIL_SUBSTATION_600V_ARC_TREE: DialogueTree = {
  treeId: "tree_act5_fail_substation_600v_arc",
  act: 5,
  era: "2026",
  zoneId: "zone_3e_cable_sheave_vault",
  primarySpeakerId: "sleuth",
  entryNodeId: "fail_substation_arc",
  nodes: {
    fail_substation_arc: {
      nodeId: "fail_substation_arc",
      kind: "cinematic",
      sfxHooks: [
        { cueId: "sfx_knife_switch_clunk", timing: "before_line", offsetMs: 0 },
        { cueId: "sfx_electric_arc_buzz", timing: "during_line", offsetMs: 250, gainDb: 2 },
      ],
      lines: [
        {
          lineId: "act5_fail_substation_001",
          speakerId: "sleuth",
          text: "Whoa—blue lightning! I just pulled the main six-hundred-volt traction disconnect while the Powell-Hyde haulage bus was still under full load!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Startled gasp jumping back from a dazzling electrical arc",
            speakingRate: 1.12,
            roomImpulseReverb: "underground_cable_vault",
            sfxCueBefore: "sfx_knife_switch_clunk",
            sfxCueDuring: "sfx_electric_arc_buzz",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act5_fail_substation_002",
          speakerId: "suspect_cable",
          text: "HEY! Did you just weld my primary busbar down there, kid?! Trip the feeder relays FIRST unless you want your eyebrows toasted to North Beach!",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Gruff, exasperated mechanic hollering down an iron manhole shaft",
            speakingRate: 1.07,
            roomImpulseReverb: "underground_cable_vault",
            portraitEmotion: "flustered",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT5_FAIL_POWDER_MAGAZINE_CLATTER_TREE: DialogueTree = {
  treeId: "tree_act5_fail_powder_magazine_clatter",
  act: 5,
  era: "2026",
  zoneId: "zone_4b_powder_magazine",
  primarySpeakerId: "sleuth",
  entryNodeId: "fail_magazine_drop",
  nodes: {
    fail_magazine_drop: {
      nodeId: "fail_magazine_drop",
      kind: "cinematic",
      sfxHooks: [
        { cueId: "sfx_munition_grate_slam", timing: "before_line", offsetMs: 0, gainDb: 2 },
      ],
      lines: [
        {
          lineId: "act5_fail_magazine_001",
          speakerId: "sleuth",
          text: "No, no, no—the copper wire slipped! That cast-iron shot canister just crashed straight onto the granite threshold and wedged the outer drop-bar twice as tight!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Wincing in an echoing brick casemate as heavy iron clatters",
            speakingRate: 1.09,
            roomImpulseReverb: "fort_point_brick_casemate",
            sfxCueBefore: "sfx_munition_grate_slam",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act5_fail_magazine_002",
          speakerId: "sleuth",
          text: "Uh-oh... heavy footsteps coming right back down the casemate stairs! Let's try rigging that counterweight a whole lot quieter.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Hushed, wincing whisper after 'Uh-oh...', holding her breath as boots echo closer down the brick stair before a rueful undertone on 'a whole lot quieter'",
            speakingRate: 1.05,
            roomImpulseReverb: "fort_point_brick_casemate",
            sfxCueBefore: "sfx_floorboard_creak_02",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT5_FAIL_MIDNIGHT_RADAR_SHOAL_TREE: DialogueTree = {
  treeId: "tree_act5_fail_midnight_radar_shoal",
  act: 5,
  era: "2026",
  zoneId: "zone_7a_alcatraz_powerhouse",
  primarySpeakerId: "suspect_wharf",
  entryNodeId: "fail_radar_crossing",
  nodes: {
    fail_radar_crossing: {
      nodeId: "fail_radar_crossing",
      kind: "cinematic",
      sfxHooks: [
        { cueId: "sfx_radar_crt_ping", timing: "before_line", offsetMs: 0 },
        { cueId: "sfx_drone_strobe_ambush", timing: "during_line", offsetMs: 400 },
      ],
      lines: [
        {
          lineId: "act5_fail_radar_001",
          speakerId: "suspect_wharf",
          text: "Watch that east set, {{protagonist.firstName}}! It'll shove us right out of the buoy lane. We've got to turn back!",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Urgent boat-captain shout over the engine as the launch turns back",
            speakingRate: 1.12,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueBefore: "sfx_radar_crt_ping",
            sfxCueDuring: "sfx_drone_strobe_ambush",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act5_fail_radar_002",
          speakerId: "sleuth",
          text: "There goes the harbor siren! Next pass, ten degrees to port and throttle at four. Keep all three buoy pings down the middle of the scope.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Breathless, wind-whipped self-correction over roaring bay chop, with a beat after the siren before the helm settings",
            speakingRate: 1.04,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueAfter: "foghorn_alcatraz_north",
            portraitEmotion: "flustered",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT5_FAIL_CITADEL_FLOOD_TRAP_TREE: DialogueTree = {
  treeId: "tree_act5_fail_citadel_flood_trap",
  act: 5,
  era: "2026",
  zoneId: "zone_7c_brick_citadel_vault",
  primarySpeakerId: "sleuth",
  entryNodeId: "fail_citadel_assay_trap",
  nodes: {
    fail_citadel_assay_trap: {
      nodeId: "fail_citadel_assay_trap",
      kind: "cinematic",
      sfxHooks: [
        { cueId: "sfx_gold_slug_water_plunge", timing: "before_line", offsetMs: 0 },
        { cueId: "sfx_sluice_wheel_groan", timing: "during_line", offsetMs: 300, gainDb: 3 },
      ],
      lines: [
        {
          lineId: "act5_fail_citadel_001",
          speakerId: "sleuth",
          text: "Wait—that octagonal slug sank to the wrong balance notch! I just slotted the lead-cored counterfeit into Colonel {{hostClient.lastName}}'s 1864 counterweight rack!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Sharp gasp of horror as bronze trap gears shear loose",
            speakingRate: 1.11,
            roomImpulseReverb: "citadel_flooded_masonry",
            sfxCueBefore: "sfx_gold_slug_water_plunge",
            sfxCueAfter: "sfx_munition_grate_slam",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act5_fail_citadel_002",
          speakerId: "suspect_presidio",
          text: "Brilliant deduction, detective—you just opened the main San Francisco Bay cistern flood-gate on BOTH of us! Climb the Broadway ladder before we swim to Marin!",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt: "Sarcastic panic scrambling up wet iron rungs over roaring bay water",
            speakingRate: 1.12,
            roomImpulseReverb: "citadel_flooded_masonry",
            sfxCueBefore: "sfx_sluice_wheel_groan",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT5_FAIL_CELLAR_FUSE_ARC_TREE: DialogueTree = {
  treeId: "tree_act5_fail_cellar_fuse_arc",
  act: 5,
  era: "2026",
  zoneId: "zone_1d_cellar_workshop",
  primarySpeakerId: "sleuth",
  entryNodeId: "fail_cellar_fuse",
  nodes: {
    fail_cellar_fuse: {
      nodeId: "fail_cellar_fuse",
      kind: "cinematic",
      lines: [
        {
          lineId: "act5_fail_fuse_001",
          speakerId: "sleuth",
          text: "POP! Yikes—routing the 1,650-watt dumbwaiter motor and parlor sconces onto a tiny ten-amp Edison glass fuse just plunged the whole Victorian back into midnight!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Startled comedic wince in sudden pitch darkness right after a sharp glass fuse pop, rueful breath before 'Yikes'",
            speakingRate: 1.07,
            roomImpulseReverb: "victorian_brick_cellar",
            sfxCueBefore: "sfx_glass_fuse_blow",
            sfxCueDuring: "sfx_electric_arc_buzz",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act5_fail_fuse_002",
          speakerId: "suspect_victorian",
          text: "WHAT did you just do to my pre-1906 porcelain panel?! Do you have any idea what hand-blown Edison plug fuses cost on eBay?!",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt: "Theatrical horror echoing down the wooden cellar stairs",
            speakingRate: 1.09,
            roomImpulseReverb: "victorian_brick_cellar",
            portraitEmotion: "flustered",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT5_FAIL_SUTRO_SEAWALL_SURGE_TREE: DialogueTree = {
  treeId: "tree_act5_fail_sutro_seawall_surge",
  act: 5,
  era: "2026",
  zoneId: "zone_5a2_sutro_baths_ruins",
  primarySpeakerId: "sleuth",
  entryNodeId: "fail_sutro_sluice_overflow",
  nodes: {
    fail_sutro_sluice_overflow: {
      nodeId: "fail_sutro_sluice_overflow",
      kind: "cinematic",
      lines: [
        {
          lineId: "act5_fail_sluice_001",
          speakerId: "sleuth",
          text: "Uh-oh—opening the upper basin before draining the West Pool just sent a six-foot Pacific swell straight over the crumbling seawall! Brrr—fifty-two-degree ocean water in my boots!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Shivering comedic dismay after getting drenched by cold Pacific spray",
            speakingRate: 1.08,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueBefore: "sfx_sluice_wheel_groan",
            portraitEmotion: "flustered",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT5_FAIL_WHARF_SNOOP_CAUGHT_TREE: DialogueTree = {
  treeId: "tree_act5_fail_wharf_snoop_caught",
  act: 5,
  era: "2026",
  zoneId: "zone_3d_chandlery_office",
  primarySpeakerId: "suspect_wharf",
  entryNodeId: "fail_wharf_snoop",
  nodes: {
    fail_wharf_snoop: {
      nodeId: "fail_wharf_snoop",
      kind: "cinematic",
      lines: [
        {
          lineId: "act5_fail_wharfsnoop_001",
          speakerId: "suspect_wharf",
          text: "False alarm on the fog-bell—hey! Who left my clipper painting swung open?! Well, well, detective... lose your way to the sourdough counter?",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Dangerous sardonic calm catching an intruder red-handed in his office",
            speakingRate: 0.99,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueBefore: "sfx_locked_latch_rattle",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act5_fail_wharfsnoop_002",
          speakerId: "sleuth",
          text: "Note to self: close the safe AND swing the Flying Cloud painting flat before {{suspects.suspect_wharf.firstName}} walks back off the pier!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Sheepish, under-her-breath aside after a tiny wince, wry pause after 'Note to self:' and crisp stress on 'AND'",
            speakingRate: 1.05,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "flustered",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT5_FAIL_PALACE_DRONE_CATCH_TREE: DialogueTree = {
  treeId: "tree_act5_fail_palace_drone_catch",
  act: 5,
  era: "2026",
  zoneId: "zone_6a_lagoon_pavilion",
  primarySpeakerId: "suspect_palace",
  entryNodeId: "fail_palace_snoop_drone",
  nodes: {
    fail_palace_snoop_drone: {
      nodeId: "fail_palace_snoop_drone",
      kind: "cinematic",
      lines: [
        {
          lineId: "act5_fail_drone_001",
          speakerId: "automaton_oracle",
          text: "VIP Pavilion Alert: Unauthorized tensor move-budget exceeded. Deploying stage perimeter strobe.",
          voiceMeta: {
            googleVoicePreset: "oracle_automaton_cloned_eleanor",
            stylePrompt:
              "Crisp, clipped automated security announcement over hovering quadcopter rotor whine, slight pause after 'Alert:'",
            speakingRate: 1.04,
            roomImpulseReverb: "phone_speaker_filter",
            sfxCueBefore: "sfx_drone_strobe_ambush",
            portraitEmotion: "eerie",
          },
        },
        {
          lineId: "act5_fail_drone_002",
          speakerId: "suspect_palace",
          text: "Security, escort our analog guest back to the Marina curb! Honestly, {{protagonist.firstName}}—poking into proprietary Series B weights without signing an NDA?",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt:
              "Icy Silicon Valley executive displeasure striding backstage—brisk snap to security, clipped pause before 'Honestly', mock-affronted lift on 'NDA?'",
            speakingRate: 1.05,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "defensive",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const SECOND_CHANCE_PUZZLE_GAG_MAP: Readonly<Partial<Record<PuzzleId, DialogueTree>>> = {
  puzzle_01_victorian_fuse_box: ACT5_FAIL_CELLAR_FUSE_ARC_TREE,
  puzzle_02_substation_sheave_tensioner: ACT5_FAIL_SUBSTATION_600V_ARC_TREE,
  puzzle_10_powder_magazine_escape: ACT5_FAIL_POWDER_MAGAZINE_CLATTER_TREE,
  puzzle_13_assay_balance_triad_vault: ACT5_FAIL_CITADEL_FLOOD_TRAP_TREE,
  puzzle_17_sutro_tide_sluice_wheel: ACT5_FAIL_SUTRO_SEAWALL_SURGE_TREE,
  puzzle_23_pythia_tensor_firewall: ACT5_FAIL_PALACE_DRONE_CATCH_TREE,
  puzzle_24_midnight_bay_radar_navigation: ACT5_FAIL_MIDNIGHT_RADAR_SHOAL_TREE,
};

export const SECOND_CHANCE_FAIL_TREES: readonly DialogueTree[] = [
  ACT5_FAIL_SUBSTATION_600V_ARC_TREE,
  ACT5_FAIL_POWDER_MAGAZINE_CLATTER_TREE,
  ACT5_FAIL_MIDNIGHT_RADAR_SHOAL_TREE,
  ACT5_FAIL_CITADEL_FLOOD_TRAP_TREE,
  ACT5_FAIL_CELLAR_FUSE_ARC_TREE,
  ACT5_FAIL_SUTRO_SEAWALL_SURGE_TREE,
  ACT5_FAIL_WHARF_SNOOP_CAUGHT_TREE,
  ACT5_FAIL_PALACE_DRONE_CATCH_TREE,
];
