import type { DialogueTree } from "../../../contracts/index.js";
import { buildThreeTierHintChain, createPhoneLineAllocator } from "./helpers.js";

const alloc = createPhoneLineAllocator("cousins_early", "victorian_wood_parlor");

// ============================================================================
// ACT I — 4 CANONICAL PUZZLE 3-TIER AMATEUR SLEUTH CHAINS
// ============================================================================

const stainedGlassHint = buildThreeTierHintChain({
  chainKey: "cousins_p15_stained_glass",
  hubNodeId: "cousins_act1_hub",
  activeCondition: {
    requiredFlags: ["cellar_access_granted_by_julian"],
    forbiddenFlags: ["solved_puzzle_15_stained_glass"],
  },
  solvedForbiddenFlags: ["solved_puzzle_15_stained_glass"],
  tier1ChoiceText:
    "Any tips on piecing {{suspects.suspect_victorian.firstName}}'s stained-glass transom together?",
  tier1PlayerPrompt:
    "{{suspects.suspect_victorian.firstName}} won't let me near the fuse panel until I assemble twenty ruby, amber, and emerald glass shards into an 1886 fanlight frame.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_a",
      "Ooh, authentic Eastlake stained glass! Treat it like a Victorian dressmaker's color wheel, {{protagonist.firstName}}—no two shards of the same jewel tone can touch along a shared lead-came seam.",
      {
        stylePrompt: "Delighted design-savvy encouragement over speakerphone",
        speakingRate: 1.03,
        emotion: "amused",
      },
    ),
  ],
  tier2ChoiceText: "Where should I anchor the pattern so I don't paint myself into a corner?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "It's a classic graph-coloring constraint! Start at the three-way lead junctions around the inner semi-circular arch—anywhere three panes meet at a single vertex, you're forced to use one ruby, one amber, and one emerald.",
      {
        stylePrompt: "Crisp analytical puzzle breakdown, upbeat contralto",
        speakingRate: 1.01,
        emotion: "curious",
      },
    ),
  ],
  tier3ChoiceText: "Walk me through seating and rotating the tricky outer wedges.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_a",
      "Seat the curved outer arch bevels first by matching each arc to the semicircular redwood border—rotate any misaligned glass piece in 90-degree quarter-turns until its flat lead edges sit flush.",
      {
        stylePrompt: "Warm step-by-step visual guidance",
        speakingRate: 1.01,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_b",
      "Around the central Amber sunburst rosette, place Ruby, Emerald, and Ruby across the three inner wedges, then alternate Emerald and Ruby along the four outer arch segments so not a single shared edge matches!",
      {
        stylePrompt: "Confident concluding step-by-step confirmation",
        speakingRate: 1.02,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const fuseBoxHint = buildThreeTierHintChain({
  chainKey: "cousins_p01_fuse_box",
  hubNodeId: "cousins_act1_hub",
  sleuthReverb: "victorian_brick_cellar",
  activeCondition: {
    requiredFlags: ["cellar_access_granted_by_julian"],
    forbiddenFlags: ["solved_puzzle_01_fuse_box", "stuck_on_victorian_fuse_box"],
  },
  solvedForbiddenFlags: ["solved_puzzle_01_fuse_box"],
  tier1ChoiceText:
    "Can you help me make sense of this antique cellar knob-and-tube fuse panel?",
  tier1PlayerPrompt:
    "I'm staring at glass plug fuses, two vertical risers, and five double-throw copper knife switches in {{hostClient.lastName}} House's cellar, and every overload blows a fuse.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_b",
      "Ooh, pre-1906 porcelain knob-and-tube! Don't guess with the switches, {{protagonist.firstName}}—check the faded cloth wattage tags tied beneath each copper throw and remember the house runs at 110 volts.",
      {
        stylePrompt: "Enthusiastic electrical-hacker warning over speakerphone",
        speakingRate: 1.01,
        emotion: "curious",
      },
    ),
  ],
  tier2ChoiceText: "How do the wattage tags split across Riser A and Riser B?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Use amps equals watts divided by volts! At 110 volts, the 1,650-watt dumbwaiter motor pulls 15 amps and its hoist brake coil must share the exact same riser—so pair them on your heaviest glass fuse, and group the parlor lights on the second riser without exceeding either rating, or pop!",
      {
        stylePrompt: "Clear practical Ohm's-law explanation, landing 'pop!' with playful snap",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Give me the exact fuse ratings and knife-switch throws so nothing blows.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Screw the 20A glass fuse into Riser A and throw both parlor switches upward onto Riser A: Parlor Sconces (1,100W = 10A) plus Parlor Chandelier (880W = 8A) totals a safe 18 amps.",
      {
        stylePrompt: "Crisp circuit-by-circuit walk-through, stressing each amperage rating clearly",
        speakingRate: 0.99,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_b",
      "Then screw the heavy 30A glass fuse into Riser B and throw the remaining three copper switches downward onto Riser B—Dumbwaiter Motor (1,650W = 15A), Hoist Brake Coil (770W = 7A), and Back Hall Lamps (330W = 3A) hold steady at 25 amps!",
      {
        stylePrompt: "Upbeat decisive wrap-up, stressing '30A'",
        speakingRate: 1.01,
        emotion: "amused",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const wainscotPassageHint = buildThreeTierHintChain({
  chainKey: "cousins_p16_wainscot_passage",
  hubNodeId: "cousins_act1_hub",
  activeCondition: {
    requiredFlags: ["solved_puzzle_01_fuse_box"],
    forbiddenFlags: ["solved_puzzle_16_wainscot_passage"],
  },
  solvedForbiddenFlags: ["solved_puzzle_16_wainscot_passage"],
  tier1ChoiceText:
    "The parlor power is back on, but I still haven't found the secret wall cavity!",
  tier1PlayerPrompt:
    "{{hostClient.fullName}}'s letter said seismic work exposed a hidden cavity behind the Eastlake parlor wainscoting, and there's a draft near the brass gas sconces.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_a",
      "Wait—didn't you mention a gallery of 1886 {{hostClient.lastName}} ancestor oil portraits upstairs in the Turret Library? Rich Victorians loved hiding mechanical clues inside family paintings!",
      {
        stylePrompt: "Bright conspiratorial gasp of insight, stressing 'loved'",
        speakingRate: 1.03,
        emotion: "curious",
      },
    ),
  ],
  tier2ChoiceText: "I checked the portraits—how do they connect to the cellar dumbwaiter?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Each of those three portraits paints a brass parlor gasolier stopcock turned to its own distinct notch—set the real parlor sconces to match the paintings left-to-right, then load iron sash weights onto the cellar dumbwaiter until the carriage plus weights reach the exact balance mark!",
      {
        stylePrompt:
          "Clear, pragmatic mechanical synthesis over speakerphone, slight pause before 'then load iron sash weights'",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Walk me through the exact valve angles and dumbwaiter sash-weight load.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "First, rotate the three parlor brass gas-sconce valves left-to-right to 45 degrees, 135 degrees, and 270 degrees until you hear the pneumatic tube hiss behind the redwood paneling.",
      {
        stylePrompt: "Measured step-by-step mechanical guidance",
        speakingRate: 0.99,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_a",
      "Then head to the dumbwaiter balance shelf: the empty carriage already weighs 36 pounds toward the 55-pound mark, so load the 12-pound, 5-pound, and 2-pound iron sash weights for 19 pounds added, and pull the hoist latch—the hidden staircase door will rumble right open!",
      {
        stylePrompt: "Excited treasure-hunter encouragement",
        speakingRate: 1.03,
        emotion: "amused",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const wigwagCipherHint = buildThreeTierHintChain({
  chainKey: "cousins_p07_wigwag_cipher",
  hubNodeId: "cousins_act1_hub",
  sleuthReverb: "presidio_archive_hall",
  activeCondition: {
    requiredFlags: ["met_tessa_sterling"],
    forbiddenFlags: ["solved_puzzle_07_wigwag_cipher"],
  },
  solvedForbiddenFlags: ["solved_puzzle_07_wigwag_cipher"],
  tier1ChoiceText:
    "I'm at the Presidio archive with torn 1864 telegraph strips and a brass cipher disc.",
  tier1PlayerPrompt:
    "{{suspects.suspect_presidio.fullName}} let me examine torn 1864 Point Lobos telegraph strips on a lightbox alongside a Union Signal Corps Wig-Wag disc.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_b",
      "Reassemble the three torn paper strips over the lightbox first, {{protagonist.firstName}}—match the diagonal fiber slant and timestamp borders before you touch the brass rings, or your Morse and flag groups will be scrambled.",
      {
        stylePrompt: "Focused archival forensics tip",
        speakingRate: 1.0,
        emotion: "curious",
      },
    ),
  ],
  tier2ChoiceText: "The paper tape is lined up, but what key letter sets the two brass rings?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_a",
      "Oooh, check your Detective Notebook from the crime scene at {{hostClient.lastName}} House! Didn't the empty velvet mount under the stolen Columbiad sight have a single Union Signal Corps index letter engraved on its brass plaque?",
      {
        stylePrompt: "Eager lightbulb-moment reminder",
        speakingRate: 1.03,
        emotion: "curious",
      },
    ),
  ],
  tier3ChoiceText: "Give me the exact ring alignment and how to read the Wig-Wag strips.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Rotate the concentric brass Myer Wig-Wag disc until Outer 'A' clicks directly opposite Inner Quadrant Key 'G' from Colonel {{hostClient.lastName}}'s parlor plaque.",
      {
        stylePrompt: "Exact cipher-disc alignment instruction",
        speakingRate: 0.99,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_b",
      "Now translate the reassembled three-strip Point Lobos tape across that +6 ring offset—it decodes straight into 'BASTION-SOUTH-TIER', pointing directly to Fort Point's upper cannon tier!",
      {
        stylePrompt: "Triumphant codebreaking finish, enunciating 'BASTION-SOUTH-TIER' clearly",
        speakingRate: 1.01,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

// ============================================================================
// ACT II — 6 CANONICAL PUZZLE 3-TIER AMATEUR SLEUTH CHAINS
// ============================================================================

const chowderRushHint = buildThreeTierHintChain({
  chainKey: "cousins_p14_chowder_rush",
  hubNodeId: "cousins_act2_hub",
  sleuthReverb: "wharf_pier_boardwalk",
  activeCondition: {
    requiredFlags: ["met_dante_castellano"],
    forbiddenFlags: ["solved_puzzle_14_chowder_rush"],
  },
  solvedForbiddenFlags: ["solved_puzzle_14_chowder_rush"],
  tier1ChoiceText:
    "{{suspects.suspect_wharf.firstName}} put me on Pier 43 chowder and oat-matcha rush duty!",
  tier1PlayerPrompt:
    "I'm covering lunch rush at Pier 43 for {{suspects.suspect_wharf.fullName}}—crab fishermen shouting for sourdough chowder boules and startup founders ordering triple-modified oat-matchas!",
  tier1Lines: [
    alloc.next(
      "cousins_friend_a",
      "Stop everything, you're living my literal San Francisco dream! Read each order slip top-to-bottom before plating: the hot chowder kettle takes a beat to ladle, while startup cold-brews ruin instantly if you add the wrong milk!",
      {
        stylePrompt: "Giddy foodie enthusiasm mixed with practical café strategy",
        speakingRate: 1.05,
        emotion: "amused",
      },
    ),
  ],
  tier2ChoiceText: "How do I keep the startup drink modifiers and bread bowls straight?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_a",
      "The oven toasts one sourdough boule at a time, and each tray carries either chowder OR a café drink—never mix both! For ceremonial matcha, whisk three strokes in the bamboo bowl before adding oat milk or sweet syrup; for nitro cold brew, pull straight from the tap!",
      {
        stylePrompt: "Fast-paced barista coaching",
        speakingRate: 1.03,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Give me the cleanest station rhythm to ace the whole ticket wave.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "For chowder slips: toast one sourdough boule, ladle hot chowder, and toggle Hold Chives or Extra Tabasco to match the ticket. For drink slips: either whisk Ceremonial Matcha three times or pour Nitro Cold Brew, then add Oat Milk and Sweet Syrup only when requested.",
      {
        stylePrompt: "Crisp ergonomic station workflow",
        speakingRate: 1.01,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_a",
      "Serve five accurate orders in a row—always prioritizing the ticket with the lowest patience bar—and grab a {{seriesEasterEggs.collectibleSnack}} plus those vintage Wharf quarters when {{suspects.suspect_wharf.firstName}} rings the shift bell!",
      {
        stylePrompt: "Cheerful foodie sign-off reminder",
        speakingRate: 1.03,
        emotion: "amused",
        sfxAfter: "sfx_sourdough_timer_ding",
      },
    ),
  ],
  alloc,
});

const cableBellHint = buildThreeTierHintChain({
  chainKey: "cousins_p03_cable_bell_rhythm",
  hubNodeId: "cousins_act2_hub",
  sleuthReverb: "wharf_pier_boardwalk",
  activeCondition: {
    requiredFlags: ["met_otis_kowalski"],
    forbiddenFlags: ["solved_puzzle_03_cable_bell_rhythm"],
  },
  solvedForbiddenFlags: ["solved_puzzle_03_cable_bell_rhythm"],
  tier1ChoiceText:
    "How do I pass {{suspects.suspect_cable.firstName}}'s Cable Car Bell Rhythm challenge?",
  tier1PlayerPrompt:
    "{{suspects.suspect_cable.fullName}} won't lend me his insulated substation wrench until I ring four authentic Powell-Hyde gripman bell patterns on his trainer rig.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_a",
      "It's all in the wrist, {{protagonist.firstName}}! Notice there are two distinct bell strikes on that cotton cord: a quick tap gives a bright single ding, while holding and releasing snaps the heavy double clang-clang.",
      {
        stylePrompt: "Rhythmic upbeat musical coaching, contrasting bright 'ding' with heavy 'clang-clang'",
        speakingRate: 1.02,
        emotion: "amused",
        sfxBefore: "sfx_cable_car_bell_single",
      },
    ),
  ],
  tier2ChoiceText: "The fourth harbor cadence keeps tripping me up—what's the trick?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Don't rush the syncopated rest in the middle! Watch the brass pendulum ring around the handle—strike right on each beat marker rather than mashing early.",
      {
        stylePrompt: "Steady metronomic timing tip",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Count out all four bell patterns for me beat by beat.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Here's the exact four-round gripman sheet: Round 1 (Two Bells) is Tap, Tap; Round 2 (Car Passing) is Hold-release, Tap, Tap; Round 3 (Crossing Ahead) is Tap, Tap, Hold-release, Tap.",
      {
        stylePrompt: "Crisp rhythmic count-off with clean beats between each Tap and Pull",
        speakingRate: 0.98,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_a",
      "And Round 4 (Harbor Signal, classic Shave and a Haircut) is Tap, Hold-release, Tap, Tap! Nail that final cadence and {{suspects.suspect_cable.firstName}} will hand over his wrench and a {{seriesEasterEggs.collectibleToken}}!",
      {
        stylePrompt: "Joyful applause-ready encouragement, holding the one-beat rest audibly",
        speakingRate: 1.03,
        emotion: "amused",
        sfxAfter: "sfx_cable_car_bell_double",
      },
    ),
  ],
  alloc,
});

const substationSheaveHint = buildThreeTierHintChain({
  chainKey: "cousins_p02_substation_sheave",
  hubNodeId: "cousins_act2_hub",
  sleuthReverb: "underground_cable_vault",
  activeCondition: {
    requiredFlags: ["passage_3e_wharf_sheave_vault_open"],
    forbiddenFlags: ["solved_puzzle_02_substation_sheave"],
  },
  solvedForbiddenFlags: ["solved_puzzle_02_substation_sheave"],
  tier1ChoiceText:
    "I'm down in the 600V cable-car sheave vault—how do I isolate the busbar safely?",
  tier1PlayerPrompt:
    "I climbed down the turnaround manhole into the spinning 12-foot cable sheave vault, and there's a live 600-volt DC traction busbar blocking an illegal radio tap.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_b",
      "Whoa, hands off the main 600V knife disconnect until the traction load is shed, {{protagonist.firstName}}! Pulling a live DC busbar knife switch draws a massive plasma arc—step down the auxiliary feeder relays first!",
      {
        stylePrompt: "Urgent electrical safety warning over speakerphone",
        speakingRate: 1.03,
        emotion: "urgent",
      },
    ),
  ],
  tier2ChoiceText: "Which order do the relays trip, and what tension does the haulage cable need?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Trip the three auxiliary feeder relays in ascending order until busbar load drops to zero amps, then open the main disconnect. For the cable rig, engage three odd idler sheaves for the proper pulley ratio and raise the hydraulic counterweight before throwing the clutch!",
      {
        stylePrompt: "Clear industrial substation walkthrough",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Give me the exact relay sequence and idler-pulley path.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Trip Feeder I (#151-F), Feeder II (#217-F), and Feeder III (#305-F) in order so the busbar drops to 0A, then pull Main Disconnect #402-DC! Next, disengage idlers B and D, engage sheaves A, C, and E (2.9x ratio), trim the hydraulic counterweight to 5,000 lbs, and throw the clutch to lock 14,500 lbs!",
      {
        stylePrompt: "Precision engineering step-by-step confirmation",
        speakingRate: 0.99,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const foghornRangefinderHint = buildThreeTierHintChain({
  chainKey: "cousins_p08_foghorn_rangefinder",
  hubNodeId: "cousins_act2_hub",
  sleuthReverb: "coastal_open_air_fog",
  activeCondition: {
    requiredClues: ["clue_battery_azimuth_plaque"],
    forbiddenFlags: ["solved_puzzle_08_foghorn_rangefinder"],
  },
  solvedForbiddenFlags: ["solved_puzzle_08_foghorn_rangefinder"],
  tier1ChoiceText:
    "How do I use this brass Helmholtz gauge to rangefind through Golden Gate fog?",
  tier1PlayerPrompt:
    "I'm up on Fort Point's barbette roof right under the Golden Gate Bridge with a brass Helmholtz acoustic gauge and zero visibility in the fog.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_b",
      "Physics to the rescue! You see each navigation beacon flash through the mist instantly, while the foghorn's sound wave travels around 1,105 feet per second—so timing flash-to-blast gives you exact distance circles!",
      {
        stylePrompt: "Geeky acoustic-physics enthusiasm",
        speakingRate: 1.02,
        emotion: "curious",
      },
    ),
  ],
  tier2ChoiceText: "How do I tell the three Golden Gate foghorns apart in all this wind?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Slide the brass Helmholtz cylinder to isolate one fundamental pitch at a time—South Tower booms lowest in B-flat, Mid-Span blasts twice in E-flat, and Lime Point answers highest in G from the Marin cliff—then mark each echo delay.",
      {
        stylePrompt: "Clear acoustic tuning pointer",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Walk me through the three station tunings and echo delays.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Tune the Helmholtz sleeve to 58.27 Hz (B-flat 1) for Golden Gate South Tower (1.38-second delay), 77.78 Hz (E-flat 2) for Mid-Span's double blast (2.98-second delay), and 98.00 Hz (G2) for Lime Point across the strait (1.36-second delay).",
      {
        stylePrompt: "Exact station-by-station calibration readout, crisp measured pacing",
        speakingRate: 0.99,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_b",
      "Dial the pointer onto the intersection at 312 degrees NW—matching the seawall counterscarp bearing from your Presidio artillery plaque—and lock the bearing!",
      {
        stylePrompt: "Satisfied triangulation conclusion",
        speakingRate: 1.01,
        emotion: "amused",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const columbiadSightHint = buildThreeTierHintChain({
  chainKey: "cousins_p09_columbiad_sight",
  hubNodeId: "cousins_act2_hub",
  sleuthReverb: "coastal_open_air_fog",
  activeCondition: {
    requiredFlags: ["solved_puzzle_08_foghorn_rangefinder"],
    forbiddenFlags: ["solved_puzzle_09_columbiad_sight"],
  },
  solvedForbiddenFlags: ["solved_puzzle_09_columbiad_sight"],
  tier1ChoiceText:
    "I have the foghorn bearing—how do I aim Fort Point's 10-inch Columbiad cannon?",
  tier1PlayerPrompt:
    "The acoustic rangefinder confirmed the seawall bearing, and Colonel Silas {{hostClient.lastName}}'s notes point to this 10-inch Columbiad mount on the barbette roof.",
  tier1Lines: [
    alloc.next(
      "cousins_friend_a",
      "Promise me there's no black powder in that barrel, {{protagonist.firstName}}! Colonel {{hostClient.lastName}} used the cannon's brass bore-sight as an iron surveyor's pointer aimed at one disguised stone on the outer seawall.",
      {
        stylePrompt: "Playful alarm followed by clever historical insight",
        speakingRate: 1.03,
        emotion: "amused",
      },
    ),
  ],
  tier2ChoiceText: "Which azimuth and wooden quoin combination lines up the bore-sight?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "Match the coastal artillery plaque from the Presidio overlook: crank the iron traverse carriage onto Colonel {{hostClient.lastName}}'s recorded seawall bearing, then stack two graded oak quoins beneath the breech screw so their angles add up to the target barrel inclination.",
      {
        stylePrompt: "Crisp artillery geometry pointer",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Give me the exact crank stop and oak quoin wedges.",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Turn the eccentric traverse wheel clockwise from 300 degrees up to 312° NW on the iron rail arc, then slide the 5.0-degree oak quoin and the 2.5-degree oak quoin together beneath the breech screw for +7.5°.",
      {
        stylePrompt: "Step-by-step mechanical cranking sequence",
        speakingRate: 0.99,
        emotion: "determined",
      },
    ),
    alloc.next(
      "cousins_friend_a",
      "Look through the brass bore-sight crosshair—it'll frame a single granite ashlar stone carved with a mason's compass-rose keystone down by the courtyard seawall!",
      {
        stylePrompt: "Excited discovery payoff",
        speakingRate: 1.02,
        emotion: "curious",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const magazineEscapeHint = buildThreeTierHintChain({
  chainKey: "cousins_p10_magazine_escape",
  hubNodeId: "cousins_act2_hub",
  sleuthReverb: "fort_point_brick_casemate",
  activeCondition: {
    requiredFlags: ["trapped_in_fort_point_magazine"],
    forbiddenFlags: ["solved_puzzle_10_magazine_escape"],
  },
  solvedForbiddenFlags: ["solved_puzzle_10_magazine_escape"],
  tier1ChoiceText:
    "Someone just slammed and wedged the Fort Point powder-magazine grate on me!",
  tier1PlayerPrompt:
    "Keep your voices low—I found the Bastion Ring, and someone outside just slammed the iron munition grate and wedged the outer drop-bar!",
  tier1Lines: [
    alloc.next(
      "cousins_friend_a",
      "What?! Someone followed you into Fort Point?! Stay away from the main bars until their footsteps fade—look up at the narrow brick ventilation embrasure above the door!",
      {
        stylePrompt: "Sharp shocked gasp on 'What?!' dropping immediately to an urgent hushed whisper",
        speakingRate: 1.05,
        emotion: "urgent",
      },
    ),
  ],
  tier2ChoiceText: "I have a ramrod, copper cap wire, exterior ringbolt, and shot canister—how do they rig?",
  tier2Lines: [
    alloc.next(
      "cousins_friend_b",
      "You're building an overhead counterweight hoist! Bind the copper cap wire to the iron ramrod first, push the ramrod through the upper embrasure to hook the exterior ringbolt above the grate, and hang the shot canister on your inside cord.",
      {
        stylePrompt: "Fast, calm mechanical improvisation",
        speakingRate: 1.02,
        emotion: "determined",
      },
    ),
  ],
  tier3ChoiceText: "Give me the exact assembly order so I don't drop the canister!",
  tier3Lines: [
    alloc.next(
      "cousins_friend_b",
      "Engage the escape rig in exact order: (1) bind the copper cap wire onto the iron ramrod, (2) seat the ramrod through the upper brick embrasure, (3) hook the exterior iron ringbolt above the grate, and (4) suspend the heavy shot canister.",
      {
        stylePrompt: "Hushed, crystal-clear escape instructions",
        speakingRate: 1.0,
        emotion: "urgent",
      },
    ),
    alloc.next(
      "cousins_friend_b",
      "Now draw the counterweight cord steadily across six detents—gentle, even pulls lift the wedged outer drop-bar silently without a single clang!",
      {
        stylePrompt: "Steady encouraging finish, drawing out 'slowly' with hushed care",
        speakingRate: 1.0,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

// ============================================================================
// EXPORTED ACT 1 & ACT 2 TREES FOR BEA & FRANKIE (`phoneContactId: "cousins"`)
// ============================================================================

export const COUSINS_ACT1_2_TREES: readonly DialogueTree[] = [
  {
    treeId: "phone_cousins_act1_alamo_and_presidio",
    act: 1,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    primarySpeakerId: "cousins_friend_a",
    phoneContactId: "cousins",
    entryNodeId: "cousins_act1_greeting",
    nodes: {
      cousins_act1_greeting: {
        nodeId: "cousins_act1_greeting",
        kind: "phone_call",
        lines: [
          alloc.next(
            "cousins_friend_a",
            "{{protagonist.firstName}}! Tell me you're calling from a Powell-Hyde cable car right this second with a sourdough bread bowl in one hand and a dark-chocolate square in the other!",
            {
              stylePrompt: "Bubbly, affectionate best-friend greeting over speakerphone",
              speakingRate: 1.04,
              emotion: "amused",
              sfxBefore: "sfx_phone_ring_vintage",
            },
          ),
        ],
        autoAdvanceToNodeId: "cousins_act1_hub",
      },
      cousins_act1_hub: {
        nodeId: "cousins_act1_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "cousins_friend_b",
            "{{phoneFriends.bestFriends.friendA.firstName}} and I have you on speaker while I'm soldering a directional antenna onto my router—what's the latest at {{hostClient.lastName}} House?",
            {
              stylePrompt: "Wry, pragmatic tech-best-friend check-in",
              speakingRate: 1.01,
              emotion: "curious",
            },
          ),
        ],
        choices: [
          {
            choiceId: "ask_cousins_act1_background_check",
            text: "Can you look up '{{suspects.suspect_wharf.lastName}} Bay Shipping' and '{{suspects.suspect_palace.fullName}}'s {{suspects.suspect_palace.companyName}}'?",
            condition: {
              requiredFlags: ["found_trident_cufflink"],
            },
            playerLine: alloc.next(
              "sleuth",
              "Someone cut the Victorian's power and stole an 1864 brass sight built by Colonel Silas {{hostClient.lastName}}. Can you dig into '{{suspects.suspect_wharf.lastName}} Bay Shipping' and '{{suspects.suspect_palace.fullName}}'s {{suspects.suspect_palace.companyName}}'?",
              {
                stylePrompt: "Focused sleuth sharing initial leads with her best friends",
                speakingRate: 1.01,
                emotion: "curious",
              },
            ),
            nextNodeId: "cousins_act1_background_check",
          },
          {
            choiceId: "ask_cousins_act1_wayfarer_sighting",
            text: "A {{seriesEasterEggs.autonomousTaxiBrand}} robotaxi turned around outside {{hostClient.lastName}} House during the blackout!",
            condition: {
              requiredClues: ["clue_wayfarer_steiner_sighting"],
            },
            playerLine: alloc.next(
              "sleuth",
              "A neighborhood log shows a {{seriesEasterEggs.autonomousTaxiBrand}} EV doing a three-point turn on Steiner Street at 12:04 AM right when the parlor fuses blew.",
              {
                stylePrompt: "Excited forensic hunch",
                speakingRate: 1.02,
                emotion: "determined",
              },
            ),
            nextNodeId: "cousins_act1_wayfarer_sighting",
          },
          {
            choiceId: "ask_cousins_act1_society_and_victorian_lore",
            text: "What's the local San Francisco scoop on Alamo Square's Painted Ladies and the Presidio?",
            nextNodeId: "cousins_act1_society_lore",
          },
          {
            choiceId: "ask_cousins_act1_stuck_fuse_shortcut",
            text: "I keep popping glass fuses on that antique cellar panel—any electrical pointers?",
            condition: {
              requiredFlags: ["stuck_on_victorian_fuse_box"],
              forbiddenFlags: ["solved_puzzle_01_fuse_box"],
              sleuthMode: "amateur",
            },
            phoneHintTier: 1,
            playerLine: alloc.next(
              "sleuth",
              "{{phoneFriends.bestFriends.friendB.firstName}}, that pre-1906 knob-and-tube fuse box in the cellar keeps popping glass fuses whenever I throw the dumbwaiter switch.",
              {
                stylePrompt: "Wryly asking her tech-savvy friend for an electrical sanity check",
                speakingRate: 1.01,
                emotion: "curious",
              },
            ),
            nextNodeId: "cousins_p01_fuse_box_tier1",
          },
          stainedGlassHint.hubChoice,
          fuseBoxHint.hubChoice,
          wainscotPassageHint.hubChoice,
          wigwagCipherHint.hubChoice,
          {
            choiceId: "cousins_act1_sign_off",
            text: "Talk soon, {{phoneFriends.bestFriends.duoLabel}}—time to poke around {{hostClient.lastName}} House!",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      cousins_act1_background_check: {
        nodeId: "cousins_act1_background_check",
        kind: "phone_call",
        lines: [
          alloc.next(
            "cousins_friend_b",
            "Typing now... Okay, {{suspects.suspect_wharf.lastName}} Bay Shipping operates out of Pier 43 at Fisherman's Wharf. Coast Guard fined the old guard five years ago for unlogged night runs near Angel Island, though {{suspects.suspect_wharf.fullName}} hasn't had a single citation since taking over the helm.",
            {
              stylePrompt: "Rapid keyboard clacking and crisp investigative summary",
              speakingRate: 1.02,
              emotion: "curious",
            },
          ),
          alloc.next(
            "cousins_friend_a",
            "Wait—{{suspects.suspect_palace.fullName}}?! Founder of {{suspects.suspect_palace.companyName}}?! She's all over Pacific Heights society pages and Cerebral Valley tech blogs! Old shipping money turned AI visionary—she's hosting a massive night keynote under the Palace of Fine Arts dome tomorrow, and rumor on TechMeme is her Series B investors are panicking over a benchmark audit!",
            {
              stylePrompt: "Breathless society-and-startup gossip scoop, stressing her name and 'panicking'",
              speakingRate: 1.05,
              emotion: "suspicious",
              sfxAfter: "sfx_notebook_pencil_jot",
            },
          ),
        ],
        autoAdvanceToNodeId: "cousins_act1_hub",
      },
      cousins_act1_wayfarer_sighting: {
        nodeId: "cousins_act1_wayfarer_sighting",
        kind: "phone_call",
        lines: [
          alloc.next(
            "cousins_friend_b",
            "Hold everything—{{seriesEasterEggs.autonomousTaxiBrand}} cars don't just run optical dashcams! That spinning crown on the roof fires 905-nanometer near-infrared LiDAR pulses 360 degrees around the street, slicing straight through coastal fog!",
            {
              stylePrompt: "Electrified hardware-hacker realization",
              speakingRate: 1.03,
              emotion: "determined",
            },
          ),
          alloc.next(
            "cousins_friend_a",
            "Ooh, and your dad knows half the maritime and transit compliance counsel in California! Once you have solid proof the break-in ties to a wider conspiracy, get {{phoneFriends.dad.firstName}} to subpoena that robotaxi's midnight telemetry packet!",
            {
              stylePrompt: "Warm collaborative excitement",
              speakingRate: 1.03,
              emotion: "amused",
            },
          ),
        ],
        autoAdvanceToNodeId: "cousins_act1_hub",
      },
      cousins_act1_society_lore: {
        nodeId: "cousins_act1_society_lore",
        kind: "phone_call",
        lines: [
          alloc.next(
            "cousins_friend_a",
            "Those 1880s Alamo Square Painted Ladies survived the 1906 earthquake because old-growth Mendocino redwood flexes instead of snapping! Gilded Age builders went all-out on Sunburst stained-glass transoms, Lincrusta dado panels, and hand-turned Eastlake spindles.",
            {
              stylePrompt: "Vivid San Francisco architectural storytelling, warm and enthusiastic",
              speakingRate: 1.02,
              emotion: "amused",
            },
          ),
          alloc.next(
            "cousins_friend_b",
            "And out in the Presidio, the red-brick Montgomery Street barracks sit right above the Golden Gate narrows where Union Army signalmen flashed kerosene wig-wag torches between Point Lobos, Fort Point, and Alcatraz in 1864.",
            {
              stylePrompt: "Atmospheric coastal-defense historical storytelling, steady contralto",
              speakingRate: 1.0,
              emotion: "curious",
            },
          ),
        ],
        autoAdvanceToNodeId: "cousins_act1_hub",
      },
      ...stainedGlassHint.nodes,
      ...fuseBoxHint.nodes,
      ...wainscotPassageHint.nodes,
      ...wigwagCipherHint.nodes,
    },
  },
  {
    treeId: "phone_cousins_act2_wharf_and_fort_point",
    act: 2,
    era: "2026",
    zoneId: "zone_3b_pier43_boardwalk",
    primarySpeakerId: "cousins_friend_b",
    phoneContactId: "cousins",
    entryNodeId: "cousins_act2_greeting",
    nodes: {
      cousins_act2_greeting: {
        nodeId: "cousins_act2_greeting",
        kind: "phone_call",
        lines: [
          alloc.next(
            "cousins_friend_a",
            "Are those Pier 39 sea lions barking in the background?! {{protagonist.firstName}}, if you walk past Fisherman's Wharf without grabbing a {{seriesEasterEggs.collectibleSnack}}, our friendship is officially on probation!",
            {
              stylePrompt: "Playful mock-outrage over Wharf sea-lion ambiance",
              speakingRate: 1.04,
              emotion: "amused",
              sfxBefore: "sfx_phone_ring_vintage",
            },
          ),
        ],
        autoAdvanceToNodeId: "cousins_act2_hub",
      },
      cousins_act2_hub: {
        nodeId: "cousins_act2_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "cousins_friend_b",
            "We've got our San Francisco charts and frequency tabs open on speaker—what did you uncover between the Wharf turnaround and Fort Point?",
            {
              stylePrompt: "Brisk, supportive investigative focus",
              speakingRate: 1.01,
              emotion: "curious",
            },
          ),
        ],
        choices: [
          {
            choiceId: "ask_cousins_act2_oracle_threat",
            text: "A 1907 penny-arcade fortune teller just threatened me in {{hostClient.fullName}}'s cloned voice!",
            condition: {
              requiredFlags: ["witnessed_oracle_cloned_voice"],
            },
            playerLine: alloc.next(
              "sleuth",
              "Inside the Wharf Penny Arcade, an antique 1907 booth called The Golden Gate Oracle locked onto me with a pinhole camera and warned me off in a synthetic clone of {{hostClient.fullName}}'s voice!",
              {
                stylePrompt: "Chilled but determined detective reporting a creepy breakthrough over Wharf breeze",
                speakingRate: 1.02,
                emotion: "eerie",
                reverb: "wharf_pier_boardwalk",
              },
            ),
            nextNodeId: "cousins_act2_oracle_threat",
          },
          {
            choiceId: "ask_cousins_act2_lora_trace",
            text: "Can you trace the 915 MHz LoRa transceiver I pulled from the cable-car vault?",
            condition: {
              requiredFlags: ["saw_wiretap"],
            },
            playerLine: alloc.next(
              "sleuth",
              "I found a parasitic 915 MHz LoRa mesh node spliced into the 600V cable-car conduit under the turnaround, feeding encrypted prompts straight into the Penny Arcade.",
              {
                stylePrompt: "Reporting physical RF evidence to her tech specialist from the pier boardwalk",
                speakingRate: 1.01,
                emotion: "determined",
                reverb: "wharf_pier_boardwalk",
              },
            ),
            nextNodeId: "cousins_act2_lora_trace",
          },
          {
            choiceId: "ask_cousins_act2_master_wharf_foghorn_lore",
            text: "Tell me about San Francisco's cable-car bell contests and Golden Gate foghorn stations.",
            nextNodeId: "cousins_act2_wharf_foghorn_lore",
          },
          chowderRushHint.hubChoice,
          cableBellHint.hubChoice,
          substationSheaveHint.hubChoice,
          foghornRangefinderHint.hubChoice,
          columbiadSightHint.hubChoice,
          magazineEscapeHint.hubChoice,
          {
            choiceId: "cousins_act2_sign_off",
            text: "Stay by your router, {{phoneFriends.bestFriends.duoLabel}}—heading back into the fog!",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      cousins_act2_oracle_threat: {
        nodeId: "cousins_act2_oracle_threat",
        kind: "phone_call",
        lines: [
          alloc.next(
            "cousins_friend_a",
            "Um, excuse me?! Haunted Victorian carnival mannequins speaking in stolen voices is officially ten levels past creepy, {{protagonist.firstName}}!",
            {
              stylePrompt: "Genuine creeped-out shiver, stressing 'excuse me?!' in expressive soprano",
              speakingRate: 1.04,
              emotion: "flustered",
            },
          ),
          alloc.next(
            "cousins_friend_b",
            "And ten levels past ordinary dockside crooks! Real-time face tracking plus zero-shot neural voice synthesis stuffed behind 1907 beveled glass takes custom edge-AI silicon—exactly the kind {{suspects.suspect_palace.companyName}} brags about building for museum installations!",
            {
              stylePrompt: "Sharp technical deduction connecting custom edge silicon to the Marina startup",
              speakingRate: 1.02,
              emotion: "suspicious",
              sfxAfter: "sfx_notebook_pencil_jot",
            },
          ),
        ],
        autoAdvanceToNodeId: "cousins_act2_hub",
      },
      cousins_act2_lora_trace: {
        nodeId: "cousins_act2_lora_trace",
        kind: "phone_call",
        lines: [
          alloc.next(
            "cousins_friend_b",
            "Ooh, read me the MAC prefix stamped on the shielding... Got it! That's a directional 915 MHz LoRa hop configured to bounce line-of-sight across Aquatic Park straight west into the Marina District—right where {{suspects.suspect_palace.companyName}}'s keynote pavilion sits beside the Palace of Fine Arts lagoon!",
            {
              stylePrompt: "Triumphant RF packet-tracing breakthrough",
              speakingRate: 1.02,
              emotion: "determined",
              sfxAfter: "sfx_notebook_pencil_jot",
            },
          ),
        ],
        autoAdvanceToNodeId: "cousins_act2_hub",
      },
      cousins_act2_wharf_foghorn_lore: {
        nodeId: "cousins_act2_wharf_foghorn_lore",
        kind: "phone_call",
        lines: [
          alloc.next(
            "cousins_friend_a",
            "Every summer since 1949, Muni gripmen face off in Union Square for the Cable Car Bell Ringing Championships—those veteran mechanics treat their bronze bells like jazz instruments, and they practically live on {{seriesEasterEggs.collectibleSnack}}s during chilly morning shifts!",
            {
              stylePrompt: "Warm San Francisco local-color storytelling",
              speakingRate: 1.03,
              emotion: "amused",
            },
          ),
          alloc.next(
            "cousins_friend_b",
            "And out under the Golden Gate Bridge, the Coast Guard still tunes South Tower, Mid-Span, Lime Point, and Alcatraz North to distinct musical pitches and blast intervals so harbor pilots—and audio engineers—can tell which cliff an echo came from with their eyes closed.",
            {
              stylePrompt: "Atmospheric harbor-acoustics storytelling, calm and observant",
              speakingRate: 1.0,
              emotion: "curious",
            },
          ),
        ],
        autoAdvanceToNodeId: "cousins_act2_hub",
      },
      ...chowderRushHint.nodes,
      ...cableBellHint.nodes,
      ...substationSheaveHint.nodes,
      ...foghornRangefinderHint.nodes,
      ...columbiadSightHint.nodes,
      ...magazineEscapeHint.nodes,
    },
  },
];
