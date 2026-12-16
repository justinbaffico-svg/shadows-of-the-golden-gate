import { z } from "zod";
import { EraIdSchema, ZoneIdSchema, type EraId, type ZoneId } from "./zones.js";

/**
 * Canonical Diegetic Puzzle & Mini-Game Contracts (`docs/03-puzzles-and-minigames.md`).
 *
 * Covers all 24 diegetic puzzles across Categories A (6), B (7), and C (11),
 * enforcing Amateur vs. Master Sleuth mechanics and Tri-Modal Input
 * (Laptop Mouse/KB, Mobile Touch >= 44px, PS5 DualSense D-pad snap & haptics).
 */

export const SLEUTH_MODES = ["amateur", "master"] as const;
export type SleuthMode = (typeof SLEUTH_MODES)[number];
export const SleuthModeSchema = z.enum(SLEUTH_MODES);

export const INPUT_MODALITIES = [
  "mouse_keyboard",
  "mobile_touch",
  "ps5_dualsense",
] as const;
export type InputModality = (typeof INPUT_MODALITIES)[number];
export const InputModalitySchema = z.enum(INPUT_MODALITIES);

export const PUZZLE_CATEGORIES = [
  "A_electrical_engineering",
  "B_armaments_ciphers",
  "C_chores_tech_passages",
] as const;
export type PuzzleCategory = (typeof PUZZLE_CATEGORIES)[number];
export const PuzzleCategorySchema = z.enum(PUZZLE_CATEGORIES);

export const PUZZLE_IDS = [
  // Category A: Electrical, Cable Car & Fog Engineering (6)
  "puzzle_01_victorian_fuse_box",
  "puzzle_02_substation_sheave_tensioner",
  "puzzle_03_cable_car_bell_rhythm",
  "puzzle_04_1907_edison_dynamo_balancer",
  "puzzle_05_keynote_rgb_searchlight",
  "puzzle_06_alcatraz_powerhouse_manifold",
  // Category B: Gold Rush, Civil War Armaments & Historical Ciphers (7)
  "puzzle_07_presidio_wigwag_cipher",
  "puzzle_08_foghorn_acoustic_rangefinder",
  "puzzle_09_columbiad_cannon_sight",
  "puzzle_10_powder_magazine_escape",
  "puzzle_11_1907_camera_obscura_alignment",
  "puzzle_12_whispering_rotunda_resonance",
  "puzzle_13_assay_balance_triad_vault",
  // Category C: Bustling City Chores, Silicon Valley AI Tech & Hidden Passages (11)
  "puzzle_14_pier43_chowder_matcha_rush",
  "puzzle_15_stained_glass_transom",
  "puzzle_16_gas_sconce_dumbwaiter_passage",
  "puzzle_17_sutro_tide_sluice_wheel",
  "puzzle_18_hacked_golden_gate_oracle",
  "puzzle_19_ais_transponder_spoof_trace",
  "puzzle_20_wayfarer_lidar_forensics",
  "puzzle_21_clipper_ship_safe",
  "puzzle_22_deepfake_foghorn_spectrogram",
  "puzzle_23_pythia_tensor_firewall",
  "puzzle_24_midnight_bay_radar_navigation",
] as const;

export type PuzzleId = (typeof PUZZLE_IDS)[number];
export const PuzzleIdSchema = z.enum(PUZZLE_IDS);

export const TriInputSpecSchema = z.object({
  mouseKeyboardSummary: z.string().min(1),
  mobileTouchSummary: z.string().min(1),
  minTouchTargetPx: z.number().int().min(44),
  ps5DualSenseSummary: z.string().min(1),
  hapticFeedbackPattern: z.enum([
    "brass_tumbler_click",
    "heavy_knife_switch_clunk",
    "electric_arc_buzz",
    "cable_bell_resonance",
    "cannon_gear_grind",
    "foghorn_bass_swell",
    "water_sluice_rumble",
  ]),
  hasVisualAudioAccessibilityAid: z.boolean(),
});

export type TriInputSpec = z.infer<typeof TriInputSpecSchema>;

export const DifficultyRulesSchema = z.object({
  amateurSummary: z.string().min(1),
  masterSummary: z.string().min(1),
});

export type DifficultyRules = z.infer<typeof DifficultyRulesSchema>;

export const PuzzleDefinitionSchema = z.object({
  puzzleId: PuzzleIdSchema,
  puzzleNumber: z.number().int().min(1).max(24),
  category: PuzzleCategorySchema,
  act: z.number().int().min(1).max(5),
  era: EraIdSchema,
  primaryZoneId: ZoneIdSchema,
  secondaryZoneIds: z.array(ZoneIdSchema),
  displayTitle: z.string().min(1),
  narrativeHook: z.string().min(1),
  isRepeatableChore: z.boolean(),
  hasSecondChanceHazard: z.boolean(),
  secondChanceReason: z.string().min(1).optional(),
  difficultyRules: DifficultyRulesSchema,
  triInputSpec: TriInputSpecSchema,
});

export type PuzzleDefinition = {
  puzzleId: PuzzleId;
  puzzleNumber: number;
  category: PuzzleCategory;
  act: 1 | 2 | 3 | 4 | 5;
  era: EraId;
  primaryZoneId: ZoneId;
  secondaryZoneIds: ZoneId[];
  displayTitle: string;
  narrativeHook: string;
  isRepeatableChore: boolean;
  hasSecondChanceHazard: boolean;
  secondChanceReason?: string;
  difficultyRules: DifficultyRules;
  triInputSpec: TriInputSpec;
};

export const CANONICAL_PUZZLES: Readonly<Record<PuzzleId, PuzzleDefinition>> = {
  puzzle_01_victorian_fuse_box: {
    puzzleId: "puzzle_01_victorian_fuse_box",
    puzzleNumber: 1,
    category: "A_electrical_engineering",
    act: 1,
    era: "2026",
    primaryZoneId: "zone_1d_cellar_workshop",
    secondaryZoneIds: [],
    displayTitle: "Victorian Knob-and-Tube Fuse & Knife-Switch Box",
    narrativeHook:
      "Restore balanced 110V electrical power across 6 glass fuses and 5 double-throw copper knife switches to energize the parlor sconces and dumbwaiter motor.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Live amp-meter readouts displayed directly on each branch circuit.",
      masterSummary: "Calculate parallel branch amperage from cloth wattage tags using I = P / V at 110V.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Click to swap glass fuses and drag/click copper knife switches.",
      mobileTouchSummary: "Tap-to-swap fuse sockets and vertical swipe on knife-switch handles.",
      minTouchTargetPx: 48,
      ps5DualSenseSummary: "D-Pad snaps between sockets/switches; Cross toggles; L1/R1 cycles fuse ratings.",
      hapticFeedbackPattern: "heavy_knife_switch_clunk",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_02_substation_sheave_tensioner: {
    puzzleId: "puzzle_02_substation_sheave_tensioner",
    puzzleNumber: 2,
    category: "A_electrical_engineering",
    act: 2,
    era: "2026",
    primaryZoneId: "zone_3e_cable_sheave_vault",
    secondaryZoneIds: ["zone_3a_cable_turnaround"],
    displayTitle: "600V DC Cable Car Substation & Spinning Sheave Tensioner",
    narrativeHook:
      "Safely isolate the 600V traction busbar via 4 interlocked relays, balance the 1.25-inch haulage cable to 14,500 lbs, and uncover the illegal LoRa tap.",
    isRepeatableChore: false,
    hasSecondChanceHazard: true,
    secondChanceReason: "Pulling the main 600V disconnect under live traction load triggers a high-voltage arc.",
    difficultyRules: {
      amateurSummary: "Color-coded live vs. de-energized busbar indicators and guided tension gauge.",
      masterSummary: "Trace schematic wire tags (#402-DC, #118-GND) and compute pulley mechanical ratios.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Click breaker relays in sequence and drag cable route across 5 grooved pulleys.",
      mobileTouchSummary: "Large relay toggles and touch-drag idler pulley counterweight sliders.",
      minTouchTargetPx: 48,
      ps5DualSenseSummary: "D-Pad relay selection, L1/R1 counterweight adjustment, electric-arc rumble warning.",
      hapticFeedbackPattern: "electric_arc_buzz",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_03_cable_car_bell_rhythm: {
    puzzleId: "puzzle_03_cable_car_bell_rhythm",
    puzzleNumber: 3,
    category: "A_electrical_engineering",
    act: 2,
    era: "2026",
    primaryZoneId: "zone_3a_cable_turnaround",
    secondaryZoneIds: [],
    displayTitle: "Authentic San Francisco Cable Car Bell Rhythm Challenge",
    narrativeHook:
      "Prove true Gripman wrist rhythm to {{suspects.suspect_cable.fullName}} across 4 historic passing bell signals to earn his substation wrench.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Forgiving beat timing window (+/- 180ms) with visual brass pendulum ring cues.",
      masterSummary: "Crisp contest-grade timing window (+/- 95ms) including syncopated harbor cadence.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Click or press Spacebar (short tap = ding, hold-release = double clang).",
      mobileTouchSummary: "Tap or pull-and-release the cotton bell-cord handle with visual pendulum ring.",
      minTouchTargetPx: 56,
      ps5DualSenseSummary: "R2 adaptive pull or Cross tap/hold with resonant brass bell DualSense haptics.",
      hapticFeedbackPattern: "cable_bell_resonance",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_04_1907_edison_dynamo_balancer: {
    puzzleId: "puzzle_04_1907_edison_dynamo_balancer",
    puzzleNumber: 4,
    category: "A_electrical_engineering",
    act: 3,
    era: "1907",
    primaryZoneId: "zone_5b3_1907_edison_dynamo",
    secondaryZoneIds: [],
    displayTitle: "1907 Cliff House Edison Bipolar Dynamo Balancer",
    narrativeHook:
      "As {{throwbackProtagonist.fullName}}, balance two storm-surging Edison DC generators to a steady 115V in parallel to power the turret hoist.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Wider green target bands on Weston voltmeters and gentle governor drift.",
      masterSummary: "Periodic storm load spikes from upstairs arcade lamps requiring simultaneous brush/rheostat trim.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Scroll/drag field rheostats, brush commutator levers, and steam valves.",
      mobileTouchSummary: "Touch rotary sliders and large marble paralleling knife switch.",
      minTouchTargetPx: 46,
      ps5DualSenseSummary: "Left/Right sticks or L1/R1 trim dynamos; Cross throws the main paralleling switch.",
      hapticFeedbackPattern: "heavy_knife_switch_clunk",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_05_keynote_rgb_searchlight: {
    puzzleId: "puzzle_05_keynote_rgb_searchlight",
    puzzleNumber: 5,
    category: "A_electrical_engineering",
    act: 4,
    era: "2026",
    primaryZoneId: "zone_6a_lagoon_pavilion",
    secondaryZoneIds: [],
    displayTitle: "1915-Meets-2026 Keynote RGB Searchlight & Lagoon Sequencer",
    narrativeHook:
      "Calibrate {{suspects.suspect_palace.fullName}}'s additive carbon-arc and laser color gobos across 6 Corinthian columns to match Bernard Maybeck's 1915 Scintillator palette.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Displays blended color swatch preview and named pigment labels on each column.",
      masterSummary: "Pure additive spectral mixing deduced from 1915 Exposition color formulas.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Click-rotate glass gobos and aim searchlight pan/tilt mounts.",
      mobileTouchSummary: "Tap column targets and spin tactile gobo wheels.",
      minTouchTargetPx: 48,
      ps5DualSenseSummary: "D-Pad selects projector mount; L1/R1 rotates gobo filter wheel.",
      hapticFeedbackPattern: "brass_tumbler_click",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_06_alcatraz_powerhouse_manifold: {
    puzzleId: "puzzle_06_alcatraz_powerhouse_manifold",
    puzzleNumber: 6,
    category: "A_electrical_engineering",
    act: 5,
    era: "2026",
    primaryZoneId: "zone_7a_alcatraz_powerhouse",
    secondaryZoneIds: ["zone_7b_cellhouse_broadway"],
    displayTitle: "Alcatraz Three-Phase Powerhouse & Steam Manifold",
    narrativeHook:
      "Balance manifold pressure, route auxiliary diesel current through corroded switchgear, and close the synchroscope breaker at 12 o'clock phase lock.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Slower synchroscope rotation with illuminated phase-sync window.",
      masterSummary: "Multi-valve manifold pressure coupling and brisk industrial synchroscope sweep.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Click manifold valves, knife switches, and timed synchroscope push-button.",
      mobileTouchSummary: "Tap brass wheel valves and oversized illuminated synchroscope button.",
      minTouchTargetPx: 48,
      ps5DualSenseSummary: "D-Pad valve routing, L1/R1 wheel turn, Cross on phase-zero rumble pulse.",
      hapticFeedbackPattern: "heavy_knife_switch_clunk",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_07_presidio_wigwag_cipher: {
    puzzleId: "puzzle_07_presidio_wigwag_cipher",
    puzzleNumber: 7,
    category: "B_armaments_ciphers",
    act: 1,
    era: "2026",
    primaryZoneId: "zone_2a_military_archive",
    secondaryZoneIds: [],
    displayTitle: "1864 Presidio Signal Corps Wig-Wag & Telegraph Cipher",
    narrativeHook:
      "Reassemble torn Point Lobos paper telegraph strips over a lightbox and decode them via a Union Army Myer Wig-Wag brass cipher disc.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Paper edges snap with alignment guides and Morse reference legend stays visible.",
      masterSummary: "Unassisted torn-strip paper grain matching and two-ring cipher offset deduction.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Drag torn telegraph strips on lightbox; scroll concentric brass cipher rings.",
      mobileTouchSummary: "Tap-to-swap paper strips and two-finger or slider ring rotation.",
      minTouchTargetPx: 44,
      ps5DualSenseSummary: "D-Pad selects strip slot; L1/R1 rotates inner and outer brass cipher rings.",
      hapticFeedbackPattern: "brass_tumbler_click",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_08_foghorn_acoustic_rangefinder: {
    puzzleId: "puzzle_08_foghorn_acoustic_rangefinder",
    puzzleNumber: 8,
    category: "B_armaments_ciphers",
    act: 2,
    era: "2026",
    primaryZoneId: "zone_4c_barbette_roof",
    secondaryZoneIds: [],
    displayTitle: "Golden Gate Foghorn Acoustic Rangefinder",
    narrativeHook:
      "Use a brass Helmholtz resonator gauge to time beacon flashes against South Tower, Mid-Span, and Lime Point foghorn echoes through zero-visibility fog.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Labels each foghorn station on the resonator dial and highlights echo peaks.",
      masterSummary: "Identify foghorn stations purely from pitch/interval tables and compute speed-of-sound bearing.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Click stopwatch plunger on beacon flash and echo peak; dial resonator slide.",
      mobileTouchSummary: "Large brass stopwatch tap button and visual Helmholtz resonance bar.",
      minTouchTargetPx: 52,
      ps5DualSenseSummary: "Cross marks flash/echo timestamps; low-frequency foghorn bass pulse in DualSense.",
      hapticFeedbackPattern: "foghorn_bass_swell",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_09_columbiad_cannon_sight: {
    puzzleId: "puzzle_09_columbiad_cannon_sight",
    puzzleNumber: 9,
    category: "B_armaments_ciphers",
    act: 2,
    era: "2026",
    primaryZoneId: "zone_4c_barbette_roof",
    secondaryZoneIds: ["zone_4a_fort_courtyard", "zone_4d_counterscarp_gallery"],
    displayTitle: "Civil War Columbiad Cannon Traverse & Elevation Sight",
    narrativeHook:
      "Crank the 10-inch Columbiad cannon along iron traverse rails to 312 deg NW and wedge wooden quoins to +7.5 deg to pinpoint the secret counterscarp stone.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Live azimuth/elevation readout overlay inside the brass bore-sight.",
      masterSummary: "Read vernier degree markings directly off the iron traverse arc and quoin gradations.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Crank eccentric gear wheel and slot graded wooden elevation quoins under breech.",
      mobileTouchSummary: "Drag traverse wheel crank and tap wooden quoin stack combinations.",
      minTouchTargetPx: 48,
      ps5DualSenseSummary: "Right-stick cranking or L1/R1 traverse; heavy iron rail rumble feedback.",
      hapticFeedbackPattern: "cannon_gear_grind",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_10_powder_magazine_escape: {
    puzzleId: "puzzle_10_powder_magazine_escape",
    puzzleNumber: 10,
    category: "B_armaments_ciphers",
    act: 2,
    era: "2026",
    primaryZoneId: "zone_4b_powder_magazine",
    secondaryZoneIds: [],
    displayTitle: "Fort Point Powder Magazine Lock-In Escape",
    narrativeHook:
      "Trapped behind a wedged iron munition grate after claiming the Bastion Ring, rig Civil War ordnance gear through the ventilation embrasure to lift the outer bar.",
    isRepeatableChore: false,
    hasSecondChanceHazard: true,
    secondChanceReason: "Dropping the counterweight canister alerts the unseen pursuer or jams the outer drop-bar.",
    difficultyRules: {
      amateurSummary: "Generous escape timer and highlighted attachment points on the ventilation embrasure.",
      masterSummary: "Tighter stealth window and mechanical leverage order without attachment hints.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Combine inventory parts and angle ramrod/pulley hook through iron grate.",
      mobileTouchSummary: "Tap-combine components and drag counterweight cord smoothly.",
      minTouchTargetPx: 48,
      ps5DualSenseSummary: "D-Pad assembly slots; R2 controlled tension pull to lift the outer iron bar silently.",
      hapticFeedbackPattern: "cannon_gear_grind",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_11_1907_camera_obscura_alignment: {
    puzzleId: "puzzle_11_1907_camera_obscura_alignment",
    puzzleNumber: 11,
    category: "B_armaments_ciphers",
    act: 3,
    era: "1907",
    primaryZoneId: "zone_5b2_1907_camera_obscura",
    secondaryZoneIds: [],
    displayTitle: "1907 Camera Obscura Seal Rocks Alignment",
    narrativeHook:
      "Focus two brass meniscus lenses and rotate the 8th-story turret periscope mirror to project offshore revenue cutter semaphore flashes onto the coastal grid.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Optical focus lock indicator and automatic semaphore flash replay.",
      masterSummary: "Manual dual-lens focal length balancing and real-time coastal grid plotting.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Rotate overhead turret mirror wheel and slide dual brass lens verniers.",
      mobileTouchSummary: "Two-slider optical focus controls and tap-to-plot grid coordinates.",
      minTouchTargetPx: 46,
      ps5DualSenseSummary: "L1/R1 rotates turret periscope; Left/Right sticks fine-focus meniscus lenses.",
      hapticFeedbackPattern: "brass_tumbler_click",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_12_whispering_rotunda_resonance: {
    puzzleId: "puzzle_12_whispering_rotunda_resonance",
    puzzleNumber: 12,
    category: "B_armaments_ciphers",
    act: 4,
    era: "2026",
    primaryZoneId: "zone_6b_whispering_rotunda",
    secondaryZoneIds: ["zone_6c_sub_plinth_chamber"],
    displayTitle: "Whispering Rotunda Acoustic Resonance",
    narrativeHook:
      "Mount four tuned 1915 brass exposition chimes across eight weeping-maiden plinths so a single strike bounces a 4-stage harmonic chord into the hidden travertine latch.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Shows faint parabolic acoustic reflection arcs when testing a chime strike.",
      masterSummary: "Deduce diagonal focal pairs solely from inward/outward weeping-maiden sculptures.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Place brass chimes on octagonal plinth map and click mallet to strike.",
      mobileTouchSummary: "Tap plinth pedestals to mount/swap chimes with visual harmonic wave rings.",
      minTouchTargetPx: 48,
      ps5DualSenseSummary: "D-Pad cycles octagonal plinths; Cross mounts/strikes chime with harmonic rumble.",
      hapticFeedbackPattern: "cable_bell_resonance",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_13_assay_balance_triad_vault: {
    puzzleId: "puzzle_13_assay_balance_triad_vault",
    puzzleNumber: 13,
    category: "B_armaments_ciphers",
    act: 5,
    era: "2026",
    primaryZoneId: "zone_7c_brick_citadel_vault",
    secondaryZoneIds: [],
    displayTitle: "1854 Gold Rush Assay Balance & Triad Vault Finale",
    narrativeHook:
      "As bay tidewater creeps into the 1859 Citadel, isolate the counterfeit 1854 octagonal $50 gold slug via Archimedes displacement and interlock all three Triad Rings.",
    isRepeatableChore: false,
    hasSecondChanceHazard: true,
    secondChanceReason: "Slotting the counterfeit slug or running out the tidal cistern clock triggers {{hostClient.lastName}}'s flood-trap.",
    difficultyRules: {
      amateurSummary: "Displays graduated cylinder ml displacement delta and 2:1 ring gear ratio indicator.",
      masterSummary: "Compute specific gravity manually (19.3 vs. electrum vs. lead/tungsten core) under rising tide.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Weigh slugs on brass balance beam, dip in cylinder, and rotate coupled Triad rings.",
      mobileTouchSummary: "Tap-to-weigh ingots and drag concentric brass vault rings.",
      minTouchTargetPx: 48,
      ps5DualSenseSummary: "D-Pad selects ingots; L1/R1 rotates Bastion, Sea-Cliff, and Sentinel rings.",
      hapticFeedbackPattern: "brass_tumbler_click",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_14_pier43_chowder_matcha_rush: {
    puzzleId: "puzzle_14_pier43_chowder_matcha_rush",
    puzzleNumber: 14,
    category: "C_chores_tech_passages",
    act: 2,
    era: "2026",
    primaryZoneId: "zone_3b_pier43_boardwalk",
    secondaryZoneIds: [],
    displayTitle: "Pier 43 Sourdough Chowder & Startup Matcha Rush",
    narrativeHook:
      "Cover lunch rush for {{suspects.suspect_wharf.fullName}} serving sourdough chowder boules to crab fishermen and hyper-specific oat-matcha cold-brews to tech founders.",
    isRepeatableChore: true,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Relaxed ticket patience bars and highlighted ingredient stations.",
      masterSummary: "Brisk lunch-rush ticket queue with multi-modifier startup drink orders.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Click/drag sourdough boules, ladles, crab crackers, and matcha whisks.",
      mobileTouchSummary: "Tap station icons in sequence to assemble and slide trays down the counter.",
      minTouchTargetPx: 48,
      ps5DualSenseSummary: "D-Pad snaps cleanly across prep stations; Cross preps/plates; Square serves order.",
      hapticFeedbackPattern: "brass_tumbler_click",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_15_stained_glass_transom: {
    puzzleId: "puzzle_15_stained_glass_transom",
    puzzleNumber: 15,
    category: "C_chores_tech_passages",
    act: 1,
    era: "2026",
    primaryZoneId: "zone_1d_cellar_workshop",
    secondaryZoneIds: [],
    displayTitle: "Victorian Stained-Glass Transom Restoration",
    narrativeHook:
      "Assemble 20 beveled ruby, amber, and emerald glass shards into {{suspects.suspect_victorian.fullName}}'s 1886 fanlight frame without matching colors sharing an edge.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Corner anchor shards pre-seated and adjacent color conflicts softly pulsed.",
      masterSummary: "Empty lead-came fanlight frame with full rotational Four-Color adjacency constraint.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Drag glass shards into lead channels; right-click or R/E to rotate.",
      mobileTouchSummary: "Drag shards onto illuminated table; tap seated shard to rotate.",
      minTouchTargetPx: 46,
      ps5DualSenseSummary: "Magnetic cursor or D-Pad slot snap; L1/R1 rotates beveled glass shard.",
      hapticFeedbackPattern: "brass_tumbler_click",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_16_gas_sconce_dumbwaiter_passage: {
    puzzleId: "puzzle_16_gas_sconce_dumbwaiter_passage",
    puzzleNumber: 16,
    category: "C_chores_tech_passages",
    act: 1,
    era: "2026",
    primaryZoneId: "zone_1a_parlor",
    secondaryZoneIds: ["zone_1b_turret_library", "zone_1d_cellar_workshop", "zone_1e_hidden_staircase"],
    displayTitle: "Wainscoting Gas-Sconce & Dumbwaiter Secret Passage",
    narrativeHook:
      "Set three parlor brass gasolier valves to portrait-clued angles and load exact cellar sash-weights so the dumbwaiter aligns with the secret wainscoting latch.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Notebook sketches valve angles automatically once portraits are inspected.",
      masterSummary: "Interpret subtle gas-key angles in the 1886 ancestor portraits and balance counterweight lbs.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Rotate brass gasolier cocks and place iron sash-weights onto dumbwaiter shelf.",
      mobileTouchSummary: "Touch dial rotation on sconces and tap-to-load counterweight iron bars.",
      minTouchTargetPx: 48,
      ps5DualSenseSummary: "L1/R1 rotates gas valves; Cross loads sash weights and pulls hoist rope.",
      hapticFeedbackPattern: "heavy_knife_switch_clunk",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_17_sutro_tide_sluice_wheel: {
    puzzleId: "puzzle_17_sutro_tide_sluice_wheel",
    puzzleNumber: 17,
    category: "C_chores_tech_passages",
    act: 3,
    era: "2026",
    primaryZoneId: "zone_5a2_sutro_baths_ruins",
    secondaryZoneIds: ["zone_5a3_basalt_sea_cave"],
    displayTitle: "Sutro Baths Tide-Table & Sluice Wheel Puzzle",
    narrativeHook:
      "Sequence 4 rusted iron sluice gates across the flooded Sutro Baths ruins during ebb tide to drop the Point Lobos sea-cave threshold below 1.5 ft.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Numeric water-depth gauges (in feet) shown on each basin wall.",
      masterSummary: "Read Roman-numeral masonry tide marks while accounting for periodic Pacific wave surges.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Click/crank 4 iron sluice wheels to transfer water between basins.",
      mobileTouchSummary: "Tap sluice gate wheels with clear basin flow arrows.",
      minTouchTargetPx: 50,
      ps5DualSenseSummary: "D-Pad selects sluice gate; L1/R1 opens/closes valve with water-rush haptics.",
      hapticFeedbackPattern: "water_sluice_rumble",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_18_hacked_golden_gate_oracle: {
    puzzleId: "puzzle_18_hacked_golden_gate_oracle",
    puzzleNumber: 18,
    category: "C_chores_tech_passages",
    act: 3,
    era: "2026",
    primaryZoneId: "zone_3c_penny_arcade",
    secondaryZoneIds: [],
    displayTitle: "Hacked 1907 Cliff House Automaton: 'The Golden Gate Oracle'",
    narrativeHook:
      "Blind the hidden pinhole AI camera with an optical prism, force the neural riddle lock into MAINTENANCE BYPASS, and dial {{throwbackProtagonist.firstName}}'s 1907 5-cam gear code.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Shows infrared laser cone alignment and recalls the 1907 cam ratio in the Notebook.",
      masterSummary: "Align prism reflection angle manually and dial the 5-cam tooth ratios from 1907 notes.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Angle optical prism, select contradictory prompt tokens, and mesh 5 brass cam-gears.",
      mobileTouchSummary: "Touch-rotate prism mount, tap prompt chips, and drag brass cam-gears onto spindles.",
      minTouchTargetPx: 46,
      ps5DualSenseSummary: "Right-stick angles prism; D-Pad selects prompt tokens and 1907 brass cams.",
      hapticFeedbackPattern: "brass_tumbler_click",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_19_ais_transponder_spoof_trace: {
    puzzleId: "puzzle_19_ais_transponder_spoof_trace",
    puzzleNumber: 19,
    category: "C_chores_tech_passages",
    act: 4,
    era: "2026",
    primaryZoneId: "zone_3d_chandlery_office",
    secondaryZoneIds: [],
    displayTitle: "Pier 43 AIS Transponder Spoofing & Bay Chart Trace",
    narrativeHook:
      "Cross-reference physical Coast Guard bell-buoy wake logs against 42-knot GPS tracks on a backlit SF Bay chart to triangulate the Marina SDR spoofer.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Highlights impossible knot-speed segments automatically on the chart.",
      masterSummary: "Compute knot speed (`distance / Δt`) between bell buoys and triangulate RSSI circles.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Scrub AIS timeline and drag brass chart dividers to triangulate transmitter origin.",
      mobileTouchSummary: "Touch timeline scrubber and drag triangulation circles on backlit harbor chart.",
      minTouchTargetPx: 46,
      ps5DualSenseSummary: "L1/R1 scrubs timestamp; Left-stick moves chart compass dividers.",
      hapticFeedbackPattern: "brass_tumbler_click",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_20_wayfarer_lidar_forensics: {
    puzzleId: "puzzle_20_wayfarer_lidar_forensics",
    puzzleNumber: 20,
    category: "C_chores_tech_passages",
    act: 3,
    era: "2026",
    primaryZoneId: "zone_1c_guest_bedroom",
    secondaryZoneIds: ["zone_1a_parlor"],
    displayTitle: "{{seriesEasterEggs.autonomousTaxiBrand}} 3D LiDAR Point-Cloud Forensics",
    narrativeHook:
      "Scrub the 00:04:18 905nm laser point-cloud recorded outside {{hostClient.lastName}} House to filter fog scatter, catch the cufflink plant, and ID the Presidio SUV.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Snap markers on key timeline frames and guided intensity-threshold notch.",
      masterSummary: "Free 360-degree 3D point-cloud scrubbing and manual 905nm fog-scatter intensity filtering.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Orbit 3D point-cloud with mouse, scrub timeline, and slide intensity filter.",
      mobileTouchSummary: "One-finger orbit, pinch zoom, and large fog-threshold & frame scrub sliders.",
      minTouchTargetPx: 46,
      ps5DualSenseSummary: "Right-stick orbits 3D LiDAR scene; L1/R1 scrubs frames; Cross tags forensic evidence.",
      hapticFeedbackPattern: "brass_tumbler_click",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_21_clipper_ship_safe: {
    puzzleId: "puzzle_21_clipper_ship_safe",
    puzzleNumber: 21,
    category: "C_chores_tech_passages",
    act: 4,
    era: "2026",
    primaryZoneId: "zone_3d_chandlery_office",
    secondaryZoneIds: [],
    displayTitle: "Gold Rush Clipper Ship Safe Combination",
    narrativeHook:
      "Translate 1851 clipper Flying Cloud semaphore flags and ship's watch bells behind {{suspects.suspect_wharf.firstName}}'s painting into L-R-L brass safe dial turns.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Displays watch-bell to dial-number conversion table beside the safe.",
      masterSummary: "Translate traditional 4-hour nautical watch bells directly from ship log entries.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Scroll or drag brass combination dial Left-Right-Left.",
      mobileTouchSummary: "Touch rotary safe dial with crisp tick detents.",
      minTouchTargetPx: 52,
      ps5DualSenseSummary: "L1/R1 or Right-stick rotates dial with authentic DualSense tumbler-click haptics.",
      hapticFeedbackPattern: "brass_tumbler_click",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_22_deepfake_foghorn_spectrogram: {
    puzzleId: "puzzle_22_deepfake_foghorn_spectrogram",
    puzzleNumber: 22,
    category: "C_chores_tech_passages",
    act: 4,
    era: "2026",
    primaryZoneId: "zone_1c_guest_bedroom",
    secondaryZoneIds: ["zone_2b_battery_overlook", "zone_3d_chandlery_office"],
    displayTitle: "{{suspects.suspect_palace.companyName}} Deepfake Voice-Clone & Foghorn Spectrogram Analysis",
    narrativeHook:
      "Isolate 8 kHz neural-vocoder seams in the 1:30 AM '{{hostClient.lastName}}' voicemail and boost the +24 dB noise floor to expose the Presidio Battery foghorn signature.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Highlights anomalous >8 kHz frequency band and previews known foghorn reference profiles.",
      masterSummary: "Manual Mel-spectrogram cursor inspection, notch filtering, and acoustic profile matching.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Drag frequency band-pass cursors, +24 dB gain slider, and tag vocoder seams.",
      mobileTouchSummary: "Touch spectrogram zoom box and gain sliders with visual harmonic overlay.",
      minTouchTargetPx: 46,
      ps5DualSenseSummary: "Left-stick moves spectrogram crosshair; L1/R1 adjusts notch filter gain.",
      hapticFeedbackPattern: "foghorn_bass_swell",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_23_pythia_tensor_firewall: {
    puzzleId: "puzzle_23_pythia_tensor_firewall",
    puzzleNumber: 23,
    category: "C_chores_tech_passages",
    act: 4,
    era: "2026",
    primaryZoneId: "zone_6a_lagoon_pavilion",
    secondaryZoneIds: [],
    displayTitle: "{{suspects.suspect_palace.companyName}} Compute Terminal & Tensor Routing Firewall",
    narrativeHook:
      "Route encrypted archive packets through AND, OR, XOR, and NOT silicon gates within a move budget on {{suspects.suspect_palace.firstName}}'s backstage terminal.",
    isRepeatableChore: false,
    hasSecondChanceHazard: false,
    difficultyRules: {
      amateurSummary: "Live signal-state preview lines and generous 14-move routing budget.",
      masterSummary: "Strict 9-move optimal XOR/NAND packet routing without preview traces.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Click silicon gate nodes to rotate/toggle logic operators.",
      mobileTouchSummary: "Tap high-contrast logic gate tiles on sleek terminal grid.",
      minTouchTargetPx: 48,
      ps5DualSenseSummary: "D-Pad snaps across logic grid; Cross cycles gate state.",
      hapticFeedbackPattern: "brass_tumbler_click",
      hasVisualAudioAccessibilityAid: true,
    },
  },
  puzzle_24_midnight_bay_radar_navigation: {
    puzzleId: "puzzle_24_midnight_bay_radar_navigation",
    puzzleNumber: 24,
    category: "C_chores_tech_passages",
    act: 5,
    era: "2026",
    primaryZoneId: "zone_3e_cable_sheave_vault",
    secondaryZoneIds: ["zone_3b_pier43_boardwalk", "zone_7a_alcatraz_powerhouse"],
    displayTitle: "Midnight Bay Fog Radar & Buoy Navigation",
    narrativeHook:
      "Pilot a darkened launch across pea-soup Golden Gate tidal currents via green CRT radar pings to slip past searchlights onto Alcatraz's service dock.",
    isRepeatableChore: false,
    hasSecondChanceHazard: true,
    secondChanceReason: "Drifting into shoals, Coast Guard searchlights, or autonomous patrol drones aborts the crossing.",
    difficultyRules: {
      amateurSummary: "Displays tidal drift vector arrows on the CRT radar sweep.",
      masterSummary: "Compute drift compensation from bell-buoy bearings between radar sweep intervals.",
    },
    triInputSpec: {
      mouseKeyboardSummary: "Steer brass helm with A/D or mouse and set throttle notches.",
      mobileTouchSummary: "Touch brass helm wheel and notched throttle lever beside CRT radar.",
      minTouchTargetPx: 50,
      ps5DualSenseSummary: "Left-stick steers helm; R2/L2 throttle; radar ping & foghorn DualSense haptics.",
      hapticFeedbackPattern: "foghorn_bass_swell",
      hasVisualAudioAccessibilityAid: true,
    },
  },
};
