import type { DialogueTree } from "../../../contracts/index.js";
import { buildThreeTierHintChain, createPhoneLineAllocator } from "./helpers.js";

const alloc = createPhoneLineAllocator("cousins_late", "victorian_wood_parlor");

// ============================================================================
// ACT III — 5 CANONICAL PUZZLE 3-TIER AMATEUR SLEUTH CHAINS
// ============================================================================

const sutroSluiceHint = buildThreeTierHintChain({
  chainKey: "cousins_p17_sutro_sluice",
  hubNodeId: "cousins_act3_hub",
  sleuthReverb: "coastal_open_air_fog",
  activeCondition: {
    requiredFlags: ["used_lands_end_coin_binoculars"],
    forbiddenFlags: ["solved_puzzle_17_sutro_sluice"],
  },
  solvedForbiddenFlags: ["solved_puzzle_17_sutro_sluice"],
  tier1ChoiceText:
    "How do I drain the flooded Sutro Baths basins enough to enter the Point Lobos sea-cave?",
  tier1PlayerPrompt:
    "I mounted the rusted valve wheel down in the Sutro Baths ruins, and I need to drop the inner sea-cave threshold below 1.5 feet without overflowing the west seawall.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_b",
      "Check the 1896 Sutro Baths capacity plaque up on the terrace first, {{protagonist.firstName}}—if you dump inland basins straight into a full West Seawall Pool, the Pacific swell backs right over the six-foot cofferdam!",
      {
        stylePrompt: "Clear hydraulic puzzle framing over speakerphone",
        speakingRate: 1.01,
        emotion: "curious",
      },
    ),
  ],
  tier2ChoiceText: "Which basin has to empty toward the ocean first so nothing backs up?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Always seat your valve wheel onto the seaward ocean outlet gate first and drain the West Seawall Pool during the ebb trough before opening an inland transfer gate! That creates headroom so the Middle Pool and Cave Threshold Pool can step down safely.",
      {
        stylePrompt: "Pragmatic fluid-mechanics pointer, stressing 'before'",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Give me the exact four-wheel sluice sequence.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Step one: mount the cast-iron handwheel on Gate 4 (Ocean Outlet) and crank it open during ebb tide to drain the West Seawall Pool completely dry to 0 ft. Step two: open Gate 2 to transfer the Middle Thermal Pool into the emptied West Pool.",
      {
        stylePrompt: "Crisp step-by-step valve sequence, stressing each gate number",
        speakingRate: 0.99,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_b",
      "Step three: crank Gate 3 open to draw the Cave Threshold Pool down below 1.5 feet, dog Gate 4 shut before the Pacific swell rebounds, and release the heavy cave latch—the basalt sea-cave archway is wide open!",
      {
        stylePrompt: "Upbeat concluding confirmation, stressing '1.5 feet'",
        speakingRate: 1.01,
        emotion: "amused",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const edisonDynamoHint = buildThreeTierHintChain({
  chainKey: "cousins_p04_1907_edison_dynamo",
  hubNodeId: "cousins_act3_hub",
  sleuthReverb: "basalt_sea_cave_surf",
  activeCondition: {
    requiredClues: ["clue_ada_vance_1907_diary"],
    forbiddenFlags: ["solved_puzzle_04_1907_edison_dynamo"],
  },
  solvedForbiddenFlags: ["solved_puzzle_04_1907_edison_dynamo"],
  tier1ChoiceText:
    "How did {{throwbackProtagonist.fullName}} balance those two 1907 Cliff House Edison dynamos?",
  tier1PlayerPrompt:
    "I'm tracing {{throwbackProtagonist.fullName}}'s September 6, 1907 diary—she had to parallel two storm-surging Edison bipolar DC generators at 115 volts to power the turret hoist.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_b",
      "Never throw a marble paralleling knife switch while two DC dynamos sit at mismatched voltages, or the higher machine drives the lower one backward like a motor! Match both Weston voltmeters to 115V first.",
      {
        stylePrompt: "Animated vintage electrical-engineering warning",
        speakingRate: 1.01,
        emotion: "curious",
      },
    ),
  ],
  tier2ChoiceText: "Dynamo B keeps sparking and sagging—what am I missing before trimming voltage?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Seat the fresh copper-plated carbon commutator brushes from the parlor scaffolding into Dynamo B first, rock each machine's brush yoke onto its sparkless neutral mark, and only then trim the steam governors and field rheostats!",
      {
        stylePrompt: "Focused diagnostic pointer, stressing 'only then'",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Walk me through the exact steam, brush, and rheostat settings for 115V lock.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Install the carbon brushes in Dynamo B, rock Dynamo A's brush yoke to +1 degree and Dynamo B's brush yoke to -2 degrees so commutator sparking stops completely.",
      {
        stylePrompt: "Measured step-by-step DC switchgear sequence",
        speakingRate: 0.99,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_b",
      "Then set both steam governors to 11 and raise both shunt field rheostats to 29 so Dynamo A and Dynamo B hold steady side-by-side at 115V, and throw the center copper paralleling knife switch!",
      {
        stylePrompt: "Crisp triumphant finish",
        speakingRate: 1.01,
        emotion: "amused",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const cameraObscuraHint = buildThreeTierHintChain({
  chainKey: "cousins_p11_1907_camera_obscura",
  hubNodeId: "cousins_act3_hub",
  sleuthReverb: "basalt_sea_cave_surf",
  activeCondition: {
    requiredFlags: ["solved_puzzle_04_1907_edison_dynamo"],
    forbiddenFlags: ["solved_puzzle_11_1907_camera_obscura"],
  },
  solvedForbiddenFlags: ["solved_puzzle_11_1907_camera_obscura"],
  tier1ChoiceText:
    "How did {{throwbackProtagonist.firstName}} focus the 1907 Cliff House Camera Obscura on the cutter?",
  tier1PlayerPrompt:
    "In {{throwbackProtagonist.firstName}}'s 1907 diary, up in the eighth-story turret Camera Obscura, the offshore revenue cutter's lantern flashes were a blurry smear across the concave projection table.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_a",
      "Ooh, the historic Giant Camera above Seal Rocks! First make sure the ground meniscus lens from the dynamo hoist is seated in the upper carriage, then swing the turret periscope mirror out past Seal Rocks toward the Golden Gate channel.",
      {
        stylePrompt: "Wonder-filled optical history nudge",
        speakingRate: 1.02,
        emotion: "curious",
      },
    ),
  ],
  tier2ChoiceText: "How do the two brass lens verniers interact to sharpen the coastal grid?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "The upper meniscus slider sets positive focal reach while the lower meniscus vernier cancels negative field curvature—balance them in opposite directions, open the cutter shutter, and plot each flashing grid square on the coastal pins!",
      {
        stylePrompt: "Clean optical focal-balance explanation",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Give me the exact turret bearing, lens verniers, and five coastal grid pins.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Rotate the roof mirror wheel to 258 degrees WSW, set the Upper Meniscus to +380 mm, and set the Lower Meniscus to -190 mm, then press Open Cutter Shutter so Captain Forsyth's lantern flashes lock razor-sharp onto the grid.",
      {
        stylePrompt: "Exact optical alignment readout, crisp clear numbers",
        speakingRate: 0.99,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_b",
      "Plot the five flashing coastal grid pins in exact order—C-17, A-11, E-23, B-13, and D-19—recording {{throwbackProtagonist.firstName}}'s five prime cam-tooth numbers: 17, 11, 23, 13, 19!",
      {
        stylePrompt: "Satisfied cipher payoff, enunciating the five prime cam numbers clearly",
        speakingRate: 1.01,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const hackedOracleHint = buildThreeTierHintChain({
  chainKey: "cousins_p18_hacked_golden_gate_oracle",
  hubNodeId: "cousins_act3_hub",
  sleuthReverb: "penny_arcade_wooden_hall",
  activeCondition: {
    requiredFlags: ["finished_1907_throwback"],
    forbiddenFlags: ["solved_puzzle_18_hacked_oracle"],
  },
  solvedForbiddenFlags: ["solved_puzzle_18_hacked_oracle"],
  tier1ChoiceText:
    "How do I get past the AI camera and riddle lock on The Golden Gate Oracle?",
  tier1PlayerPrompt:
    "I know {{throwbackProtagonist.fullName}} hid the Sea-Cliff Ring inside The Golden Gate Oracle in 1907, but the retrofitted AI camera slams a magnetic shutter whenever I reach under the cabinet!",
  tier1Lines: [
    alloc.next(
      "cousins_friend_b",
      "Fight optics with optics, {{protagonist.firstName}}! That pinhole tracker uses an infrared LED ring—mount your beveled glass prism and angle it until the return beam dazzles the sensor blind!",
      {
        stylePrompt: "Clever hardware-countermeasure glee",
        speakingRate: 1.03,
        emotion: "amused",
      },
    ),
  ],
  tier2ChoiceText: "Once the camera is blinded, how do I trip Maintenance Bypass and set the cams?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "With visual tracking blinded, the edge board falls back to a historical riddle guardrail—pair the two contradictory archival records claiming the Victorian Cliff House perished in 1906 versus burning in September 1907 to fault into Maintenance Bypass!",
      {
        stylePrompt: "Slick AI red-teaming pointer",
        speakingRate: 1.01,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Give me the exact prism angle, riddle records, and 5-cam gear order.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Mount the beveled optical prism and rotate it to 57 degrees until the infrared glare saturates the eye. Next, select the two contradictory Cliff House records—the faked 1906 earthquake loss and the real September 7, 1907 fire—and submit the contradiction.",
      {
        stylePrompt: "Exact step-by-step bypass walk-through",
        speakingRate: 0.99,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_a",
      "Then seat the five 1907 brass cam-gears left-to-right in {{throwbackProtagonist.firstName}}'s prime-tooth order—17, 11, 23, 13, 19—and turn the hand crank to claim the Sea-Cliff Ring plus that sneaky {{suspects.suspect_palace.companyName}} circuit board!",
      {
        stylePrompt: "Triumphant treasure-and-evidence payoff, stressing 'plus'",
        speakingRate: 1.03,
        emotion: "amused",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const wayfarerLidarHint = buildThreeTierHintChain({
  chainKey: "cousins_p20_wayfarer_lidar",
  hubNodeId: "cousins_act3_hub",
  activeCondition: {
    requiredFlags: ["subpoena_wayfarer_received"],
    forbiddenFlags: ["solved_puzzle_20_wayfarer_lidar"],
  },
  solvedForbiddenFlags: ["solved_puzzle_20_wayfarer_lidar"],
  tier1ChoiceText:
    "This {{seriesEasterEggs.autonomousTaxiBrand}} 3D LiDAR point-cloud is full of fog noise—where do I start?",
  tier1PlayerPrompt:
    "I loaded the subpoenaed {{seriesEasterEggs.autonomousTaxiBrand}} point-cloud on my workbench in the guest bedroom, and right now Steiner Street looks like a blizzard of green dots.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_b",
      "Switch from the fog-blinded RGB dashcam to 905-nanometer LiDAR depth first! Water droplets in San Francisco fog have super low laser reflectivity compared to metal, stone, and cloth, so raising the intensity threshold strips out the mist.",
      {
        stylePrompt: "Crisp LiDAR signal-processing coaching",
        speakingRate: 1.01,
        emotion: "curious",
      },
    ),
  ],
  tier2ChoiceText: "The street is clear now! How do I find all three forensic exhibits?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Keep the intensity dial inside the mid-range sweet spot so neither fog nor solid echoes drop out, then scrub forward across the six-second capture—each of the three exhibits appears at its own separate moment along the alley and curb!",
      {
        stylePrompt: "Focused forensic frame-scrubbing pointer",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Tell me the exact intensity threshold and the three timestamps to mark.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Set the intensity-threshold dial to 50% (anywhere from 45% to 75% holds clean) and scrub to three timestamps: tag the octagonal brass case in the alley at 00:04:19.0, then tag the deliberate cufflink drop at 00:04:21.0.",
      {
        stylePrompt: "Exact slider and timestamp instruction",
        speakingRate: 0.99,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_a",
      "Finally scrub to 00:04:23.0 and tag the getaway SUV's federal Presidio rooftop scanner and permit—proof positive {{suspects.suspect_wharf.fullName}} was framed!",
      {
        stylePrompt: "Gasping alibi-shattering breakthrough",
        speakingRate: 1.03,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

// ============================================================================
// ACT IV — CRISSY FIELD SNOOP + 6 CANONICAL PUZZLE 3-TIER CHAINS
// ============================================================================

const tessaSnoopHint = buildThreeTierHintChain({
  chainKey: "cousins_snoop_tessa_bunker",
  hubNodeId: "cousins_act4_hub",
  sleuthReverb: "presidio_archive_hall",
  activeCondition: {
    requiredFlags: ["act4_started"],
    forbiddenFlags: ["snooped_tessa_desk_and_bunker"],
    requiredClues: ["clue_lidar_planted_cufflink_proof"],
  },
  solvedForbiddenFlags: ["snooped_tessa_desk_and_bunker"],
  tier1ChoiceText:
    "How do I search {{suspects.suspect_presidio.fullName}}'s Presidio archive desk without getting caught?",
  tier1PlayerPrompt:
    "The LiDAR point-cloud ties a federal Presidio SUV straight to {{hostClient.lastName}} House, but {{suspects.suspect_presidio.fullName}} guards her archive desk like a hawk.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_a",
      "Leave the distraction to me, darling! Make sure it's Daytime on your brass bedroom alarm clock, then pick my Crissy Field decoy topic right here on the phone—I'll report a washed-up Civil War Parrott shell in the kelp line and lure {{suspects.suspect_presidio.firstName}} down to the beach for twenty glorious minutes!",
      {
        stylePrompt: "Mischievous social-engineering confidence, stressing 'Daytime'",
        speakingRate: 1.04,
        emotion: "amused",
      },
    ),
  ],
  tier2ChoiceText: "Once {{suspects.suspect_presidio.firstName}} steps out, where does her hidden bunker key go?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Check the locked ordnance drawer of her archive desk for a heavy War Department brass key, then head outside to the Concrete Coastal Battery Overlook and inspect the sliding steel map rack!",
      {
        stylePrompt: "Brisk tactical snoop pointer",
        speakingRate: 1.02,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Give me the exact checklist inside the Presidio archive and bunker.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Step one: set the guest-bedroom alarm clock to Day and trigger {{phoneFriends.bestFriends.friendA.firstName}}'s Crissy Field call. Step two: grab the Signal Corps Plotting Bunker Key from {{suspects.suspect_presidio.firstName}}'s archive desk.",
      {
        stylePrompt: "Clear two-step infiltration checklist",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_b",
      "Step three: slide aside the Battery Overlook map rack, unlock the blast door into Zone 2C, photograph the Inspector General embezzlement audit, and take the four 1915 tuned brass chimes from the stolen archive crate before the timer runs out!",
      {
        stylePrompt: "Urgent stealth wrap-up",
        speakingRate: 1.01,
        emotion: "urgent",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const aisSpoofHint = buildThreeTierHintChain({
  chainKey: "cousins_p19_ais_spoof_trace",
  hubNodeId: "cousins_act4_hub",
  activeCondition: {
    requiredFlags: ["cleared_dante_via_lidar"],
    forbiddenFlags: ["solved_puzzle_19_ais_spoof_trace"],
  },
  solvedForbiddenFlags: ["solved_puzzle_19_ais_spoof_trace"],
  tier1ChoiceText:
    "How do I prove {{suspects.suspect_wharf.firstName}}'s boat transponders were digitally spoofed?",
  tier1PlayerPrompt:
    "I need to check the backlit SF Bay AIS chart inside {{suspects.suspect_wharf.lastName}}'s Pier 43 chandlery office and trace whoever faked his midnight boat runs.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_b",
      "First, make sure it's Night and ring the bronze harbor fog-bell outside Pier 43 to draw {{suspects.suspect_wharf.firstName}} out onto the dock—then compare the digital GPS speed tracks on his chart table against real physical Coast Guard bell-buoy wake logs!",
      {
        stylePrompt: "Sharp maritime-RF investigative nudge, stressing 'Night'",
        speakingRate: 1.02,
        emotion: "curious",
      },
    ),
  ],
  tier2ChoiceText: "What gives away a fake AIS track on the harbor chart?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "A 32-foot diesel harbor launch tops out at 18 knots—so any AIS leg leaping across the bay at 42 knots while the Coast Guard wake book logs zero wake is a software-defined radio ghost! Scale the three receiver signal-strength circles to triangulate the shore transmitter.",
      {
        stylePrompt: "Clear physics-vs-digital spoofing breakdown, stressing '42 knots'",
        speakingRate: 1.01,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Walk me through the exact spoofed segment and RSSI triangulation point.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Check the Coast Guard wake book at 00:14 and flag the impossible 42-knot middle hop from Bell A to Shoal B—1.4 nautical miles in 2 minutes—where Shoal B recorded no physical boat wake.",
      {
        stylePrompt: "Exact chart-table step-by-step, crisp analytical pacing",
        speakingRate: 0.99,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_b",
      "Then scale the three -72 dBm receiver rings—6 dBm past the -66 dBm reference doubles Fort Receiver to radius 30, North Receiver to radius 40, and Pier Receiver to radius 30—and lock the brass dividers at (50, 65) on the Marina Shore by the Palace of Fine Arts!",
      {
        stylePrompt: "Triumphant RF triangulation lock, landing 'Palace of Fine Arts' decisively",
        speakingRate: 1.01,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const clipperSafeHint = buildThreeTierHintChain({
  chainKey: "cousins_p21_clipper_ship_safe",
  hubNodeId: "cousins_act4_hub",
  activeCondition: {
    requiredFlags: ["solved_puzzle_19_ais_spoof_trace"],
    forbiddenFlags: ["solved_puzzle_21_clipper_safe"],
  },
  solvedForbiddenFlags: ["solved_puzzle_21_clipper_safe"],
  tier1ChoiceText:
    "How do the 1851 Flying Cloud ship's bells open the safe in {{suspects.suspect_wharf.firstName}}'s office?",
  tier1PlayerPrompt:
    "Behind an oil painting in {{suspects.suspect_wharf.firstName}}'s chandlery office, I found a brass wall safe paired with an 1851 Flying Cloud watch-bell log.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_a",
      "Ooh, inspect that {{seriesEasterEggs.collectibleToken}} {{suspects.suspect_cable.firstName}} gave you! Its rim is engraved with traditional four-hour nautical watches, where every half-hour adds one bell up to eight bells.",
      {
        stylePrompt: "Delighted callback to an earlier collectible clue",
        speakingRate: 1.03,
        emotion: "amused",
      },
    ),
  ],
  tier2ChoiceText: "How do the three logged watch times convert into Port and Starboard safe numbers?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Look closely at the 24-hour brass dial numbered 0 through 23: every ship's bell adds one half-hour to that watch's start hour! Convert the three Flying Cloud log entries—Middle Watch, Forenoon Watch, and First Watch—and seat each tumbler after turning Port-Left, Starboard-Right, Port-Left!",
      {
        stylePrompt: "Crisp nautical cipher conversion, stressing 'half-hour'",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Give me the exact Port-Starboard-Port combination for the brass safe dial.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Spin the 24-hour brass dial Port-Left to 3 (Six Bells of the Middle Watch, 00:00 plus 3 hours), Starboard-Right to 10 (Four Bells of the Forenoon Watch, 08:00 plus 2 hours), and Port-Left to 22 (Four Bells of the First Watch, 20:00 plus 2 hours), seating each tumbler!",
      {
        stylePrompt: "Exact tumbler-by-tumbler combination, clear beat on each number",
        speakingRate: 0.99,
        emotion: "determined",
        sfxAfter: "sfx_safe_tumbler_click",
      },
    ),
  ],
  alloc,
});

const deepfakeSpectrogramHint = buildThreeTierHintChain({
  chainKey: "cousins_p22_deepfake_spectrogram",
  hubNodeId: "cousins_act4_hub",
  activeCondition: {
    requiredFlags: ["solved_puzzle_21_clipper_safe"],
    forbiddenFlags: ["solved_puzzle_22_deepfake_spectrogram"],
  },
  solvedForbiddenFlags: ["solved_puzzle_22_deepfake_spectrogram"],
  tier1ChoiceText:
    "How do I prove the 1:30 AM '{{hostClient.firstName}}' dispatch recording is a deepfake?",
  tier1PlayerPrompt:
    "I brought the 1:30 AM harbor voicemail drive back to my forensics workbench—it sounds just like {{hostClient.fullName}} ordering a boat run past Fort Point!",
  tier1Lines: [
    alloc.next(
      "cousins_friend_b",
      "Human vocal cords produce continuous overtones above 8.5 kilohertz, whereas fast streaming neural vocoders stitch audio frames together along bright phase-discontinuity seams between 9 and 11 kilohertz! Scan the upper spectrogram band first.",
      {
        stylePrompt: "Laser-focused audio-forensics coaching",
        speakingRate: 1.02,
        emotion: "determined",
      },
    ),
  ],
  tier2ChoiceText: "I found the vocoder seams! How do I trace where the caller was standing?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Tag all three high-frequency vocoder seams first, then sweep the voice-rejection notch filter onto the vocal band and raise the noise-floor gain—even a voice clone records faint acoustic bleed from whatever open headland mic triggered the call!",
      {
        stylePrompt: "Thrilled audio-detective insight, stressing 'background noise floor' with crisp curiosity",
        speakingRate: 1.02,
        emotion: "curious",
      },
    ),
  ],
  tier3ChoiceText: "Walk me through tagging the vocoder seams and matching the foghorn profile.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Step one: move the spectrogram cursor to tag all three synthetic vocoder seams at 1.2s and 9.0 kHz, 2.8s and 10.0 kHz, and 4.4s and 11.0 kHz.",
      {
        stylePrompt: "Exact spectrogram cursor instructions, crisp technical clarity",
        speakingRate: 0.99,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_b",
      "Step two: raise Noise-Floor Gain to +24 dB, tune the Voice-Rejection Notch to 200 Hz, and select the Presidio Battery Overlook reference profile—matching the eucalyptus wind and 58.27 Hz B-flat Golden Gate South Tower horn!",
      {
        stylePrompt: "Electrifying smoking-gun conclusion, landing 'Presidio Battery Overlook' decisively",
        speakingRate: 1.01,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const keynoteSearchlightHint = buildThreeTierHintChain({
  chainKey: "cousins_p05_keynote_rgb_searchlight",
  hubNodeId: "cousins_act4_hub",
  sleuthReverb: "coastal_open_air_fog",
  activeCondition: {
    requiredFlags: ["met_mira_bellamy"],
    forbiddenFlags: ["solved_puzzle_05_keynote_searchlight"],
  },
  solvedForbiddenFlags: ["solved_puzzle_05_keynote_searchlight"],
  tier1ChoiceText:
    "How do I calibrate {{suspects.suspect_palace.firstName}}'s 1915 Scintillator searchlights across the lagoon?",
  tier1PlayerPrompt:
    "{{suspects.suspect_palace.fullName}} wants Bernard Maybeck's 1915 Panama-Pacific color palette projected across six Corinthian columns before she leaves the backstage pavilion.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_a",
      "Remember you're mixing colored light beams on travertine stone, {{protagonist.firstName}}, not oil paint! Overlapping beams add wavelengths together—Red plus Emerald-Green light makes warm gold, not muddy brown!",
      {
        stylePrompt: "Artistic lighting-design tip, stressing 'colored light'",
        speakingRate: 1.02,
        emotion: "amused",
      },
    ),
  ],
  tier2ChoiceText: "How do Maybeck's three 1915 named hues map onto the glass gobos?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Check Bernard Maybeck's 1915 lighting notes: Terra Cotta Dawn blends Red plus Amber, Lagoon Violet blends Red plus Cobalt Blue, and Gilded Ivory blends Amber, Emerald, and Cobalt tint across the symmetry-paired colonnade piers!",
      {
        stylePrompt: "Clear spectral color-formula breakdown",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Give me the exact gobo filter pairings for Columns I through VI.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Match Maybeck's 1915 Scintillator chart column by column: project Red plus Amber onto outer Columns I and VI for Terra Cotta Dawn, and project Amber, Emerald, and Cobalt onto Columns II and IV for Gilded Ivory.",
      {
        stylePrompt: "Exact projector-by-projector calibration",
        speakingRate: 0.99,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_a",
      "Then project Red plus Cobalt onto Columns III and V for Lagoon Violet—gobo wheel detents Red 4, Amber 1, Emerald 3, and Cobalt 5—and {{suspects.suspect_palace.firstName}} will head straight out to the center stage mic!",
      {
        stylePrompt: "Dazzled theatrical payoff",
        speakingRate: 1.03,
        emotion: "amused",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const pythiaFirewallHint = buildThreeTierHintChain({
  chainKey: "cousins_p23_pythia_firewall",
  hubNodeId: "cousins_act4_hub",
  sleuthReverb: "coastal_open_air_fog",
  activeCondition: {
    requiredFlags: ["solved_puzzle_05_keynote_searchlight"],
    forbiddenFlags: ["solved_puzzle_23_pythia_firewall"],
  },
  solvedForbiddenFlags: ["solved_puzzle_23_pythia_firewall"],
  tier1ChoiceText:
    "I'm backstage at {{suspects.suspect_palace.firstName}}'s compute terminal—how do I clear the tensor logic firewall?",
  tier1PlayerPrompt:
    "{{suspects.suspect_palace.firstName}} is out on the lagoon stage rehearsing, and I'm staring at five encrypted packet sockets cycling through boolean gates under a tight move budget!",
  tier1Lines: [
    alloc.next(
      "cousins_friend_b",
      "Read each packet's four-bit target checksum across inputs 00, 01, 10, and 11, {{protagonist.firstName}}! Every gate has its own four-bit fingerprint—for instance, XOR outputs 0110, NAND outputs 1110, and OR outputs 0111!",
      {
        stylePrompt: "Fast, excited digital-logic coaching, stressing 'XOR'",
        speakingRate: 1.03,
        emotion: "determined",
      },
    ),
  ],
  tier2ChoiceText: "How do I reach all five target gates without running out of moves?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Each of the five socket wheels steps clockwise in a fixed five-gate ring—AND, OR, XOR, NAND, NOT—so advance each socket straight forward without overshooting, or a full wraparound will burn your move budget!",
      {
        stylePrompt: "Clever boolean-optimization shortcut, stressing 'clockwise'",
        speakingRate: 1.02,
        emotion: "amused",
      },
    ),
  ],
  tier3ChoiceText: "Give me the exact gate for all five sockets before {{suspects.suspect_palace.firstName}} comes back!",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Nine clean clicks match all five packet checksums right on budget: step Socket 1 (+2) to XOR for 0110, Socket 2 (+2) to NAND for 1110, Socket 3 (+2) to XOR for 0110, Socket 4 (+2) to NAND for 1110, and Socket 5 (+1) to OR for 0111—boom, decrypted!",
      {
        stylePrompt: "Rapid-fire hacker walkthrough",
        speakingRate: 1.01,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const rotundaResonanceHint = buildThreeTierHintChain({
  chainKey: "cousins_p12_whispering_rotunda_resonance",
  hubNodeId: "cousins_act4_hub",
  sleuthReverb: "rotunda_whispering_dome",
  activeCondition: {
    requiredClues: ["clue_weeping_maiden_plinth_inscriptions"],
    forbiddenFlags: ["solved_puzzle_12_rotunda_resonance"],
  },
  solvedForbiddenFlags: ["solved_puzzle_12_rotunda_resonance"],
  tier1ChoiceText:
    "Where do the four 1915 brass chimes mount around the Whispering Rotunda?",
  tier1PlayerPrompt:
    "I'm under the Palace of Fine Arts dome with {{throwbackProtagonist.fullName}}'s four 1915 brass exposition chimes and eight octagonal weeping-maiden plinths.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_a",
      "Look up at the weeping-maiden sculptures crowning each compass-marked plinth! Bernard Maybeck posed the four cardinal piers facing inward toward the urn to focus sound across the dome, while the intercardinal piers scatter echoes outward.",
      {
        stylePrompt: "Poetic architectural observation, stressing 'inward'",
        speakingRate: 1.01,
        emotion: "curious",
      },
    ),
  ],
  tier2ChoiceText: "Which four plinths form the focal chain, and in what pitch order?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "An octagonal whispering dome bounces sound across its inward-facing cardinal pairs! Mount the four chimes from lowest fundamental pitch to highest harmonic clockwise starting at the North dedication stone so one strike cascades into the center latch.",
      {
        stylePrompt: "Crisp acoustic-geometry explanation, stressing 'clockwise'",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Give me the exact compass plinths for each chime and how to trigger the latch.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Mount C4 on the North plinth, E4 on the East plinth, G4 on the South plinth, and C5 on the West plinth—leaving NE, SE, SW, and NW empty.",
      {
        stylePrompt: "Exact octagonal placement readout, clear cadence on each compass point",
        speakingRate: 0.99,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_a",
      "Now strike the master chime once—the four-note major chord will ricochet across the dome and pop open {{throwbackProtagonist.fullName}}'s 1915 sub-plinth chamber! Just watch your back in the fog, {{protagonist.firstName}}!",
      {
        stylePrompt: "Excited payoff laced with protective caution",
        speakingRate: 1.02,
        emotion: "urgent",
        sfxAfter: "sfx_exposition_chime_harmonic",
      },
    ),
  ],
  alloc,
});

// ============================================================================
// ACT V — 3 CANONICAL PUZZLE 3-TIER AMATEUR SLEUTH CHAINS
// ============================================================================

const midnightRadarHint = buildThreeTierHintChain({
  chainKey: "cousins_p24_midnight_radar",
  hubNodeId: "cousins_act5_hub",
  sleuthReverb: "coastal_open_air_fog",
  activeCondition: {
    requiredFlags: ["dante_allied_for_alcatraz"],
    forbiddenFlags: ["solved_puzzle_24_midnight_radar"],
  },
  solvedForbiddenFlags: ["solved_puzzle_24_midnight_radar"],
  tier1ChoiceText:
    "How do we steer {{suspects.suspect_wharf.firstName}}'s launch across the bay on CRT radar?",
  tier1PlayerPrompt:
    "Visibility on the bay is zero, a searchlight and patrol boat are sweeping the channel, and I'm at the brass helm watching green CRT radar pings!",
  tier1Lines: [
    alloc.next(
      "cousins_friend_b",
      "Watch the EAST SET current indicator on the radar scope—the tide pushes eastward across the channel toward the patrol sweep and eastern shoals, so crab your bow west to port instead of pointing straight north!",
      {
        stylePrompt: "Taut midnight navigation coaching over speakerphone, stressing 'west'",
        speakingRate: 1.02,
        emotion: "urgent",
      },
    ),
  ],
  tier2ChoiceText: "How do I hold the center bell-buoy lane without drifting into the sweep cones?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Keep brisk throttle headway rather than slowing down—at low throttle the eastward set shoves you off the center buoy line! Angle slightly port-west so your true ground course threads straight north between the western searchlight and eastern patrol sweep.",
      {
        stylePrompt: "Focused radar-shadow routing tip",
        speakingRate: 1.01,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Call out the exact helm heading, throttle notch, and buoy lane!",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Run at full Throttle 4 and crab Port -10 degrees west (two five-degree clicks to port) to cancel the eastward tidal drift, threading straight up the center channel past Bell Buoys B1, B2, and B3.",
      {
        stylePrompt: "Crisp tactical radar callouts",
        speakingRate: 1.0,
        emotion: "urgent",
      },
    ),
    alloc.next(
      "cousins_friend_b",
      "Hold that steady -10-degree port crab clear between the western searchlight and eastern patrol sweep right into the northern Alcatraz Powerhouse Service Dock!",
      {
        stylePrompt: "Steady landing confirmation",
        speakingRate: 1.01,
        emotion: "determined",
        sfxAfter: "sfx_radar_crt_ping",
      },
    ),
  ],
  alloc,
});

const powerhouseManifoldHint = buildThreeTierHintChain({
  chainKey: "cousins_p06_alcatraz_powerhouse",
  hubNodeId: "cousins_act5_hub",
  sleuthReverb: "underground_cable_vault",
  activeCondition: {
    requiredFlags: ["arrived_alcatraz_midnight"],
    forbiddenFlags: ["solved_puzzle_06_alcatraz_powerhouse"],
  },
  solvedForbiddenFlags: ["solved_puzzle_06_alcatraz_powerhouse"],
  tier1ChoiceText:
    "Alcatraz's powerhouse switchgear is dead—how do I energize the Cellhouse Broadway locks?",
  tier1PlayerPrompt:
    "Someone pulled the main cartridge fuse inside Alcatraz's coastal powerhouse to seal Broadway behind them, and the synchroscope dial is spinning wild!",
  tier1Lines: [
    alloc.next(
      "cousins_friend_b",
      "First seat that 400-amp copper cartridge fuse from the dock, then equalize manifold pressure across Lines A and B and route the right feeder knife switches before touching the breaker—closing out of phase trips the whole bus!",
      {
        stylePrompt: "Urgent industrial-grid coaching, stressing 'before'",
        speakingRate: 1.02,
        emotion: "urgent",
      },
    ),
  ],
  tier2ChoiceText: "Which valves and knife switches steady the synchroscope?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Balance the Line A, Crossover, and Line B valves so both gauges match inside the safe working band, isolate the corroded Laundry feeder, and pull the seized auxiliary, exciter, and Citadel switches twice to free their blades before timing the top zero-phase mark!",
      {
        stylePrompt: "Clear synchroscope timing pointer, stressing 'steady' and 'top zero-phase mark'",
        speakingRate: 1.01,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Give me the exact valve pressures, knife switches, and breaker timing.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Seat the 400A fuse, then trim the Line A, Crossover, and Line B valves so Lines A and B match within 4 PSI between 100 and 120 PSI (such as 108 PSI or 104 PSI). Open Laundry, leave Dock Tower open, and pull Diesel Aux, Exciter, and Citadel 1859 closed.",
      {
        stylePrompt: "Exact manifold and busbar sequence",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_b",
      "Watch the synchroscope needle sweep clockwise and press the main breaker button right as the pointer crosses 12 o'clock zero phase—Broadway's lights and floor-hatch circuit will come roaring online!",
      {
        stylePrompt: "Electrifying finale encouragement, stressing '12 o'clock'",
        speakingRate: 1.02,
        emotion: "determined",
        sfxAfter: "sfx_synchroscope_breaker_lock",
      },
    ),
  ],
  alloc,
});

const assayTriadVaultHint = buildThreeTierHintChain({
  chainKey: "cousins_p13_assay_triad_vault",
  hubNodeId: "cousins_act5_hub",
  sleuthReverb: "citadel_flooded_masonry",
  activeCondition: {
    requiredClues: ["clue_1854_assay_specific_gravity_table"],
    forbiddenFlags: ["solved_puzzle_13_assay_triad_vault"],
  },
  solvedForbiddenFlags: ["solved_puzzle_13_assay_triad_vault"],
  tier1ChoiceText:
    "Tidewater is rising in the 1859 Citadel! How do I spot the fake 1854 gold slug?",
  tier1PlayerPrompt:
    "I'm facing Colonel Silas {{hostClient.lastName}}'s 1864 Treasury Door as bay water creeps into the cistern! One of these eight 1854 octagonal $50 gold slugs is a flood-trap counterfeit!",
  tier1Lines: [
    alloc.next(
      "cousins_friend_b",
      "Pure Archimedes, {{protagonist.firstName}}! A clever counterfeiter can match an ingot's dry weight of 83.5 grams on the brass balance beam, so weighing alone won't expose a lead-antimony core—weigh and immerse every slug in the graduated water cylinder!",
      {
        stylePrompt: "High-stakes scientific clarity, stressing 'dry weight'",
        speakingRate: 1.03,
        emotion: "urgent",
      },
    ),
  ],
  tier2ChoiceText: "What displacement marks the counterfeit slug, and how do the three Triad Rings mesh?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Genuine 1854 California gold-electrum slugs all displace the exact same compact volume of water, whereas a gilded lead-antimony fake bulks larger and pushes the meniscus higher! Assay all eight slugs A through H, leave the outlier out, seat the seven genuine ingots, and watch how turning Bastion drives Sea-Cliff.",
      {
        stylePrompt: "Rapid precision deduction under rising-tide tension, stressing 'out'",
        speakingRate: 1.02,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Give me the exact ingot check and the three-ring alignment order!",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Open the outer bezel, weigh and immerse all eight slugs A through H: leave out Slug F—the gilded lead-antimony decoy displacing 7.5 milliliters—and seat the seven genuine 4.8-milliliter 1854 Assay Office slugs into the vault cradle.",
      {
        stylePrompt: "Crystal-clear flood-trap avoidance, stressing 'Slug F'",
        speakingRate: 1.0,
        emotion: "urgent",
      },
    ),
    alloc.next(
      "cousins_friend_a",
      "Now mount Bastion on the outer ring, Sea-Cliff in the middle, and Sentinel in the center: rotate Outer Ring A so its 2-to-1 pinion advances Middle Ring B onto the Point Lobos horizon line, then lock the decoupled inner Sentinel Ring to bridge Fort Point to Alcatraz!",
      {
        stylePrompt: "Breathless climax cheering",
        speakingRate: 1.03,
        emotion: "determined",
        sfxAfter: "sfx_triad_vault_interlock",
      },
    ),
  ],
  alloc,
});

// ============================================================================
// EXPORTED ACT 3, ACT 4 & ACT 5 TREES FOR BEA & FRANKIE (`phoneContactId: "cousins"`)
// ============================================================================

export const COUSINS_ACT3_5_TREES: readonly DialogueTree[] = [
  {
    treeId: "phone_cousins_act3_lands_end_and_lidar",
    act: 3,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    primarySpeakerId: "cousins_friend_b",
    phoneContactId: "cousins",
    entryNodeId: "cousins_act3_hub",
    nodes: {
      cousins_act3_hub: {
        nodeId: "cousins_act3_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "cousins_friend_b",
            "{{protagonist.firstName}}! {{phoneFriends.bestFriends.friendA.firstName}} and I have three browser tabs of 1907 Cliff House blueprints open beside the {{seriesEasterEggs.autonomousTaxiBrand}} compliance portal—what are we checking?",
            {
              stylePrompt: "High-energy investigative war-room check-in over speakerphone",
              speakingRate: 1.03,
              emotion: "determined",
            },
          ),
        ],
        choices: [
          {
            choiceId: "ask_cousins_act3_deliver_lidar_drive",
            text: "Did {{phoneFriends.dad.firstName}}'s subpoena for the {{seriesEasterEggs.autonomousTaxiBrand}} LiDAR capture come through?!",
            condition: {
              requiredClues: ["clue_oracle_edge_ai_board_serial"],
              forbiddenFlags: ["subpoena_wayfarer_received"],
            },
            effects: {
              setFlags: ["subpoena_wayfarer_requested", "subpoena_wayfarer_received"],
              grantItems: ["item_wayfarer_lidar_capture_drive"],
              sfxCue: "sfx_notebook_pencil_jot",
            },
            playerLine: alloc.next(
              "sleuth",
              "I pulled a custom {{suspects.suspect_palace.companyName}} neural vision board right out of The Golden Gate Oracle! Did {{phoneFriends.dad.firstName}}'s emergency subpoena for {{seriesEasterEggs.autonomousTaxiBrand}} clear?",
              {
                stylePrompt: "Eager detective ready to crack open the midnight alibi",
                speakingRate: 1.03,
                emotion: "determined",
              },
            ),
            nextNodeId: "cousins_act3_lidar_breakthrough",
          },
          {
            choiceId: "ask_cousins_act3_lidar_science",
            text: "Remind me how {{seriesEasterEggs.autonomousTaxiBrand}}'s 905nm LiDAR saw through thick Alamo Square fog.",
            condition: {
              requiredFlags: ["subpoena_wayfarer_received"],
            },
            nextNodeId: "cousins_act3_lidar_breakthrough",
          },
          {
            choiceId: "ask_cousins_act3_cliff_house_lore",
            text: "What's the history behind Sutro Baths and the 1907 Gingerbread Cliff House?",
            nextNodeId: "cousins_act3_cliff_house_lore",
          },
          sutroSluiceHint.hubChoice,
          edisonDynamoHint.hubChoice,
          cameraObscuraHint.hubChoice,
          hackedOracleHint.hubChoice,
          wayfarerLidarHint.hubChoice,
          {
            choiceId: "cousins_act3_sign_off",
            text: "You two are unbeatable—back to the investigation!",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      cousins_act3_lidar_breakthrough: {
        nodeId: "cousins_act3_lidar_breakthrough",
        kind: "phone_call",
        lines: [
          alloc.next(
            "cousins_friend_b",
            "{{protagonist.firstName}}, your dad's subpoena for {{seriesEasterEggs.autonomousTaxiBrand}} came through! Remember that white driverless EV with the spinning roof dome doing a three-point turn on Steiner Street the night {{hostClient.lastName}} House lost power?",
            {
              stylePrompt: "Thrilled breakthrough delivery over speakerphone",
              speakingRate: 1.03,
              emotion: "determined",
            },
          ),
          alloc.next(
            "cousins_friend_b",
            "Its regular RGB cameras only saw thick white San Francisco fog—which is what the thief counted on. But {{seriesEasterEggs.autonomousTaxiBrand}}'s spinning 905-nanometer laser LiDAR slices straight through fog droplets in 3D! I just pushed the raw point-cloud packet to your workbench. Scrub to 12:04 AM—someone's alibi is about to evaporate!",
            {
              stylePrompt: "Triumphant tech-sleuth mic drop, stressing 'which is what the thief counted on'",
              speakingRate: 1.03,
              emotion: "amused",
              sfxAfter: "sfx_notebook_pencil_jot",
            },
          ),
        ],
        autoAdvanceToNodeId: "cousins_act3_hub",
      },
      cousins_act3_cliff_house_lore: {
        nodeId: "cousins_act3_cliff_house_lore",
        kind: "phone_call",
        lines: [
          alloc.next(
            "cousins_friend_a",
            "In 1896, former mayor Adolph Sutro built a seven-pool glass-roofed swimming palace right into the Lands End rocks, beside an eight-story French-château Cliff House with spires, an arcade promenade, and a turret Camera Obscura!",
            {
              stylePrompt: "Romantic Gilded Age San Francisco storytelling",
              speakingRate: 1.02,
              emotion: "amused",
            },
          ),
          alloc.next(
            "cousins_friend_b",
            "Miraculously, the Gingerbread Cliff House survived the great 1906 earthquake with barely a cracked pane—only to burn to the waterline during electrical renovations on September 7, 1907, the very morning after {{throwbackProtagonist.fullName}} hid the Sea-Cliff Ring inside the arcade machines carted off to the Wharf!",
            {
              stylePrompt: "Gripping San Francisco fire-history storytelling, brisk and vivid",
              speakingRate: 1.0,
              emotion: "curious",
            },
          ),
        ],
        autoAdvanceToNodeId: "cousins_act3_hub",
      },
      ...sutroSluiceHint.nodes,
      ...edisonDynamoHint.nodes,
      ...cameraObscuraHint.nodes,
      ...hackedOracleHint.nodes,
      ...wayfarerLidarHint.nodes,
    },
  },
  {
    treeId: "phone_cousins_act4_marina_gala_and_forensics",
    act: 4,
    era: "2026",
    zoneId: "zone_2a_military_archive",
    primarySpeakerId: "cousins_friend_a",
    phoneContactId: "cousins",
    entryNodeId: "cousins_act4_hub",
    nodes: {
      cousins_act4_hub: {
        nodeId: "cousins_act4_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "cousins_friend_a",
            "{{protagonist.firstName}}, half of Pacific Heights is livestreaming {{suspects.suspect_palace.fullName}}'s VIP keynote setup at the Palace of Fine Arts lagoon—what's our next move?",
            {
              stylePrompt: "Sparkling society-spy excitement over speakerphone",
              speakingRate: 1.04,
              emotion: "amused",
            },
          ),
        ],
        choices: [
          {
            choiceId: "ask_cousins_act4_crissy_field_decoy",
            text: "Can {{phoneFriends.bestFriends.friendA.firstName}} call {{suspects.suspect_presidio.fullName}} down to Crissy Field so I can check her Presidio desk?",
            condition: {
              requiredFlags: ["act4_started"],
              forbiddenFlags: ["snooped_tessa_desk_and_bunker", "snoop_tessa_crissy_field_active"],
              requiredClues: ["clue_lidar_planted_cufflink_proof"],
              timeOfDay: "day",
            },
            effects: {
              setFlags: ["snoop_tessa_crissy_field_active"],
              sfxCue: "sfx_notebook_pencil_jot",
            },
            playerLine: alloc.next(
              "sleuth",
              "The LiDAR point-cloud caught a Presidio Trust SUV planting the cufflink! {{phoneFriends.bestFriends.friendA.firstName}}, can you call in an emergency beach sighting at Crissy Field to pull {{suspects.suspect_presidio.fullName}} out of the Military Archive for twenty minutes?",
              {
                stylePrompt: "Conspiratorial hushed daytime snoop setup inside the archive corridor",
                speakingRate: 1.02,
                emotion: "determined",
                reverb: "presidio_archive_hall",
              },
            ),
            nextNodeId: "cousins_act4_crissy_decoy_active",
          },
          {
            choiceId: "ask_cousins_act4_mira_gala_scoop",
            text: "What's the latest Cerebral Valley gossip on {{suspects.suspect_palace.fullName}} and {{suspects.suspect_palace.companyName}}?",
            nextNodeId: "cousins_act4_mira_gala_scoop",
          },
          {
            choiceId: "ask_cousins_act4_master_forensics_lore",
            text: "Tell me about Bernard Maybeck's 1915 Palace of Fine Arts acoustics and marine VHF radio.",
            condition: {
              sleuthMode: "master",
            },
            nextNodeId: "cousins_act4_master_forensics_lore",
          },
          tessaSnoopHint.hubChoice,
          aisSpoofHint.hubChoice,
          clipperSafeHint.hubChoice,
          deepfakeSpectrogramHint.hubChoice,
          keynoteSearchlightHint.hubChoice,
          pythiaFirewallHint.hubChoice,
          rotundaResonanceHint.hubChoice,
          {
            choiceId: "cousins_act4_sign_off",
            text: "Keep watching the Marina feeds—I'm going in!",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      cousins_act4_crissy_decoy_active: {
        nodeId: "cousins_act4_crissy_decoy_active",
        kind: "phone_call",
        lines: [
          alloc.next(
            "cousins_friend_a",
            "Ahem—watch an artist at work! I just dialed the archive annex as a breathless Crissy Field Labradoodle walker who spotted a rusted ten-inch Civil War Parrott shell rolling around in the low-tide kelp!",
            {
              stylePrompt: "Playful theatrical throat-clear on 'Ahem', launching into a breathless dog-walker impression",
              speakingRate: 1.04,
              emotion: "amused",
            },
          ),
          alloc.next(
            "cousins_friend_b",
            "She bolted out the red-brick colonnade with a brass caliper and a park ranger right behind her! You've got twenty minutes clean in the Military Archive and Battery Overlook, {{protagonist.firstName}}—make every second count!",
            {
              stylePrompt: "Crisp stopwatch-on-deck urgency",
              speakingRate: 1.03,
              emotion: "urgent",
            },
          ),
        ],
        autoAdvanceToNodeId: "cousins_act4_hub",
      },
      cousins_act4_mira_gala_scoop: {
        nodeId: "cousins_act4_mira_gala_scoop",
        kind: "phone_call",
        lines: [
          alloc.next(
            "cousins_friend_a",
            "My cousin's roommate catered the {{suspects.suspect_palace.lastName}} family mansion on Broadway last month—apparently {{suspects.suspect_palace.fullName}} mortgaged her trust's last Marina parcel to lease GPU clusters for {{suspects.suspect_palace.companyName}}!",
            {
              stylePrompt: "Juicy Pacific Heights society intel",
              speakingRate: 1.04,
              emotion: "suspicious",
            },
          ),
          alloc.next(
            "cousins_friend_b",
            "And tonight's 'Living City' keynote is her Hail Mary: lead investors threatened to pull her $60M Series B term sheet at midnight unless she unveils an unannounced, world-historic physical artifact live under the rotunda!",
            {
              stylePrompt: "Connecting financial motive to the Triad heist",
              speakingRate: 1.02,
              emotion: "determined",
            },
          ),
        ],
        autoAdvanceToNodeId: "cousins_act4_hub",
      },
      cousins_act4_master_forensics_lore: {
        nodeId: "cousins_act4_master_forensics_lore",
        kind: "phone_call",
        lines: [
          alloc.next(
            "cousins_friend_a",
            "Architect Bernard Maybeck designed the 1915 Palace of Fine Arts to evoke a melancholic Roman ruin reflected in a still lagoon—built originally out of temporary plaster-and-burlap staff for the World's Fair until San Franciscans loved it so much they recast the entire rotunda in permanent concrete in the 1960s!",
            {
              stylePrompt: "Evocative World's Fair architectural history, warm appreciative tone",
              speakingRate: 1.01,
              emotion: "curious",
            },
          ),
          alloc.next(
            "cousins_friend_b",
            "And fun maritime history note: before modern satellite chartplotters, San Francisco Bay harbor pilots relied on line-of-sight VHF marine channels on 161.975 MHz alongside steel bell buoys anchored at every treacherous shoal between Pier 45 and the Golden Gate.",
            {
              stylePrompt: "Crisp maritime radio history, steady conversational tone",
              speakingRate: 1.0,
              emotion: "curious",
            },
          ),
        ],
        autoAdvanceToNodeId: "cousins_act4_hub",
      },
      ...tessaSnoopHint.nodes,
      ...aisSpoofHint.nodes,
      ...clipperSafeHint.nodes,
      ...deepfakeSpectrogramHint.nodes,
      ...keynoteSearchlightHint.nodes,
      ...pythiaFirewallHint.nodes,
      ...rotundaResonanceHint.nodes,
    },
  },
  {
    treeId: "phone_cousins_act5_alcatraz_midnight_finale",
    act: 5,
    era: "2026",
    zoneId: "zone_7a_alcatraz_powerhouse",
    primarySpeakerId: "cousins_friend_b",
    phoneContactId: "cousins",
    entryNodeId: "cousins_act5_hub",
    nodes: {
      cousins_act5_hub: {
        nodeId: "cousins_act5_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "cousins_friend_a",
            "{{protagonist.firstName}}, {{phoneFriends.bestFriends.friendB.firstName}} and I have your bay GPS ping and Alcatraz blueprints locked on screen—what's happening out there?!",
            {
              stylePrompt: "Breathless midnight finale urgency and fierce best-friend loyalty over speakerphone",
              speakingRate: 1.05,
              emotion: "urgent",
            },
          ),
        ],
        choices: [
          {
            choiceId: "ask_cousins_act5_backup_status",
            text: "Have you alerted the Coast Guard and National Park rangers about Alcatraz?",
            condition: {
              requiredFlags: ["act5_started"],
            },
            playerLine: alloc.next(
              "sleuth",
              "A strobe-drone ambush let a hooded prowler snatch the Sentinel Ring right out of the sub-plinth cradle—{{suspects.suspect_presidio.fullName}} and {{suspects.suspect_palace.fullName}} are heading straight across the bay for Alcatraz!",
              {
                stylePrompt: "Urgent midnight pursuit update over roaring bay wind",
                speakingRate: 1.04,
                emotion: "urgent",
                reverb: "coastal_open_air_fog",
              },
            ),
            nextNodeId: "cousins_act5_backup_status",
          },
          {
            choiceId: "ask_cousins_act5_citadel_slug_lore",
            text: "What do your history tabs say about Alcatraz's 1859 brick Citadel and 1854 gold slugs?",
            condition: {
              requiredFlags: ["act5_started"],
            },
            nextNodeId: "cousins_act5_citadel_slug_lore",
          },
          midnightRadarHint.hubChoice,
          powerhouseManifoldHint.hubChoice,
          assayTriadVaultHint.hubChoice,
          {
            choiceId: "cousins_act5_sign_off",
            text: "Hold the line for the Coast Guard—I'm ending this in the Citadel!",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      cousins_act5_backup_status: {
        nodeId: "cousins_act5_backup_status",
        kind: "phone_call",
        lines: [
          alloc.next(
            "cousins_friend_b",
            "Your dad and {{phoneFriends.brotherDetectives.duoLabel}} already patched your decrypted {{suspects.suspect_palace.companyName}} emails and Presidio audit straight to the Coast Guard cutter at Yerba Buena Island—they're scrambling through the fog right now!",
            {
              stylePrompt: "Adrenaline-charged backup confirmation",
              speakingRate: 1.04,
              emotion: "urgent",
            },
          ),
          alloc.next(
            "cousins_friend_a",
            "Just don't let {{suspects.suspect_presidio.fullName}} vanish with the Triad before that cutter reaches the Alcatraz dock—and stay above the tide line, {{protagonist.firstName}}!",
            {
              stylePrompt: "Fierce best-friend encouragement",
              speakingRate: 1.04,
              emotion: "determined",
            },
          ),
        ],
        autoAdvanceToNodeId: "cousins_act5_hub",
      },
      cousins_act5_citadel_slug_lore: {
        nodeId: "cousins_act5_citadel_slug_lore",
        kind: "phone_call",
        lines: [
          alloc.next(
            "cousins_friend_b",
            "Long before Alcatraz was a federal prison, the U.S. Army Corps of Engineers built a three-story brick Civil War fortress there in 1859—when they poured the concrete 'Broadway' cellhouse in 1909, they left the entire lower brick Citadel and its tidal moat intact underneath!",
            {
              stylePrompt: "Riveting hidden-San-Francisco history",
              speakingRate: 1.01,
              emotion: "curious",
            },
          ),
          alloc.next(
            "cousins_friend_a",
            "And those octagonal 1854 San Francisco Assay Office fifty-dollar gold 'slugs' are the holy grail of Gold Rush numismatics—United States Assayer Augustus Humbert stamped them on Commercial Street when coin was so scarce merchants weighed gold dust at every counter!",
            {
              stylePrompt: "Vivid Gold Rush numismatic storytelling, enthusiastic soprano",
              speakingRate: 1.02,
              emotion: "amused",
            },
          ),
        ],
        autoAdvanceToNodeId: "cousins_act5_hub",
      },
      ...midnightRadarHint.nodes,
      ...powerhouseManifoldHint.nodes,
      ...assayTriadVaultHint.nodes,
    },
  },
];
