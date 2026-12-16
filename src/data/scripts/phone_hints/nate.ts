import type { DialogueTree } from "../../../contracts/index.js";
import { buildThreeTierHintChain, createPhoneLineAllocator } from "./helpers.js";

const alloc = createPhoneLineAllocator("nate", "victorian_wood_parlor");

const wigwagHint = buildThreeTierHintChain({
  chainKey: "nate_p07_wigwag",
  hubNodeId: "nate_act1_hub",
  sleuthReverb: "presidio_archive_hall",
  activeCondition: {
    requiredFlags: ["met_tessa_sterling"],
    forbiddenFlags: ["solved_puzzle_07_wigwag_cipher"],
  },
  solvedForbiddenFlags: ["solved_puzzle_07_wigwag_cipher"],
  tier1ChoiceText: "[Hint] How do I decode these torn 1864 Point Lobos telegraph strips?",
  tier1PlayerPrompt:
    "{{phoneFriends.partner.firstName}}, {{suspects.suspect_presidio.fullName}} handed me torn Civil War paper telegraph strips and a two-ring brass Wig-Wag disc—where do I begin?",
  tier1Lines: [
    alloc.next(
      "partner",
      "Ooh, a genuine Albert J. Myer Signal Corps disc! Start on the archive lightbox: match the diagonal torn paper fibers first so the Morse dot-and-dash groups read left to right without gaps.",
      {
        stylePrompt: "Enthusiastic history-buff boyfriend, warm encouraging tenor",
        speakingRate: 1.01,
        emotion: "amused",
      },
    ),
  ],
  tier2Lines: [
    alloc.next(
      "partner",
      "Once you transcribe the letters off the tape, you need the index offset for the two concentric brass rings. Check your notes from {{hostClient.lastName}} House's smashed parlor case—the empty brass plaque stamped Signal Corps Index Key 'G'!",
      {
        stylePrompt: "Clear helpful engineering clue connection",
        speakingRate: 1.0,
        emotion: "curious",
      },
    ),
  ],
  tier3Lines: [
    alloc.next(
      "partner",
      "Rotate the brass cipher disc until Outer 'A' lines up directly over Inner 'G', then translate each enciphered group—it spells out BASTION-SOUTH-TIER, pointing straight to Fort Point's upper cannon tier!",
      {
        stylePrompt: "Crisp step-by-step walkthrough with affectionate pride",
        speakingRate: 1.01,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const columbiadHint = buildThreeTierHintChain({
  chainKey: "nate_p09_columbiad",
  hubNodeId: "nate_act2_hub",
  sleuthReverb: "coastal_open_air_fog",
  activeCondition: {
    requiredFlags: ["solved_puzzle_08_foghorn_rangefinder"],
    forbiddenFlags: ["solved_puzzle_09_columbiad_sight"],
  },
  solvedForbiddenFlags: ["solved_puzzle_09_columbiad_sight"],
  tier1ChoiceText: "[Hint] How do I aim Fort Point's 10-inch Columbiad cannon?",
  tier1PlayerPrompt:
    "I'm up on Fort Point's barbette roof right under the Golden Gate Bridge girders—how do I set this giant 10-inch Columbiad mount?",
  tier1Lines: [
    alloc.next(
      "partner",
      "You're standing next to a real Rodman Columbiad?! Lucky! Check the US Army brass plaque you recorded at The Presidio Battery Overlook—Silas {{hostClient.lastName}} keyed the counterscarp stone to one exact azimuth and elevation.",
      {
        stylePrompt: "Delighted artillery nerd geeking out before giving a clean pointer",
        speakingRate: 1.03,
        emotion: "amused",
      },
    ),
  ],
  tier2Lines: [
    alloc.next(
      "partner",
      "Use the eccentric iron gear wheels to swing the carriage along the curved rail arc to the compass bearing from that Presidio plaque, then stack two of your graded oak quoins beneath the breech screw to match the required barrel inclination!",
      {
        stylePrompt: "Focused mechanical guidance over phone speaker",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3Lines: [
    alloc.next(
      "partner",
      "Crank the traverse carriage onto 312 degrees Northwest, then stack the 5-degree oak quoin and the 2.5-degree oak quoin together under the cannon breech for +7.5 degrees—look through the brass bore-sight to spot the movable granite keystone!",
      {
        stylePrompt: "Clear tactical precision, warm upbeat finish",
        speakingRate: 1.01,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const magazineEscapeHint = buildThreeTierHintChain({
  chainKey: "nate_p10_magazine",
  hubNodeId: "nate_act2_hub",
  sleuthReverb: "fort_point_brick_casemate",
  activeCondition: {
    requiredFlags: ["trapped_in_fort_point_magazine"],
    forbiddenFlags: ["solved_puzzle_10_magazine_escape"],
  },
  solvedForbiddenFlags: ["solved_puzzle_10_magazine_escape"],
  tier1ChoiceText: "[Hint] Someone wedged the Fort Point powder-magazine grate shut—how do I lift the outer bar?",
  tier1PlayerPrompt:
    "{{phoneFriends.partner.firstName}}, I've got one bar of signal through the embrasure—someone slammed the iron munition grate on me inside Fort Point!",
  tier1Lines: [
    alloc.next(
      "partner",
      "Whoa—hang on, {{protagonist.firstName}}, breathe! Don't rattle the main grate or whoever's outside will hear. Look up at the brick ventilation embrasure above the door—Civil War magazines always have an exterior iron ringbolt overhead!",
      {
        stylePrompt: "Protective urgency mixed with calm mechanical problem-solving",
        speakingRate: 1.05,
        emotion: "urgent",
      },
    ),
  ],
  tier2Lines: [
    alloc.next(
      "partner",
      "Grab the wooden ordnance sponge-ramrod from the bench and lash the iron pulley hook onto its tip using the spool of copper percussion-cap fuze wire so you can reach out through that upper slot.",
      {
        stylePrompt: "Quick clear assembly instructions under stealth pressure",
        speakingRate: 1.03,
        emotion: "determined",
      },
    ),
  ],
  tier3Lines: [
    alloc.next(
      "partner",
      "Thread your cord over that outer ringbolt, hook the underside of the wedged iron drop-bar, and hang the heavy iron shot canister on your inside line as a smooth counterweight—pull gently so it slides open without clanging!",
      {
        stylePrompt: "Hushed tense coaching for a silent escape",
        speakingRate: 1.02,
        emotion: "urgent",
      },
    ),
  ],
  alloc,
});

const sutroSluiceHint = buildThreeTierHintChain({
  chainKey: "nate_p17_sutro",
  hubNodeId: "nate_act3_hub",
  sleuthReverb: "coastal_open_air_fog",
  activeCondition: {
    requiredFlags: ["used_lands_end_coin_binoculars"],
    forbiddenFlags: ["solved_puzzle_17_sutro_sluice"],
  },
  solvedForbiddenFlags: ["solved_puzzle_17_sutro_sluice"],
  tier1ChoiceText: "[Hint] How do I drain the Sutro Baths pools without overflowing the west seawall?",
  tier1PlayerPrompt:
    "I'm down in the Sutro Baths ruins at Lands End—how do I drop the sea-cave pool below 1.5 feet without flooding the west wall?",
  tier1Lines: [
    alloc.next(
      "partner",
      "Classic hydraulic head puzzle! First make sure you mount that rusted cast-iron valve wheel from the Lands End terrace onto the bare square stem on Gate 4.",
      {
        stylePrompt: "Bright engaged engineering enthusiasm",
        speakingRate: 1.01,
        emotion: "curious",
      },
    ),
  ],
  tier2Lines: [
    alloc.next(
      "partner",
      "Look at the West Seawall Pool's six-foot cap: if you open the upper or middle gates first, the West Pool overflows straight over the cofferdam! Always create empty capacity on the seaward end first.",
      {
        stylePrompt: "Clear intuitive fluid-mechanics explanation",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3Lines: [
    alloc.next(
      "partner",
      "Turn the wheels in this exact order during ebb tide: first open Gate 4 to empty the West Pool dry to the ocean, next open Gate 2 to drain the Middle Pool into the West, then open Gate 3 to drop the Cave Threshold below 1.5 feet, close Gate 4 against the Pacific swell, and release the cave latch!",
      {
        stylePrompt: "Crisp 4-step sequence delivery, encouraging tone",
        speakingRate: 1.01,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const dynamo1907Hint = buildThreeTierHintChain({
  chainKey: "nate_p04_dynamo",
  hubNodeId: "nate_act3_hub",
  sleuthReverb: "basalt_sea_cave_surf",
  activeCondition: {
    requiredClues: ["clue_ada_vance_1907_diary"],
    forbiddenFlags: ["solved_puzzle_04_1907_edison_dynamo"],
  },
  solvedForbiddenFlags: ["solved_puzzle_04_1907_edison_dynamo"],
  tier1ChoiceText: "[Hint] How did 1907 Edison bipolar DC dynamos balance in parallel?",
  tier1PlayerPrompt:
    "Tell me how {{throwbackProtagonist.fullName}} balanced two storm-surging 1907 Edison DC dynamos onto one marble busbar without blowing them!",
  tier1Lines: [
    alloc.next(
      "partner",
      "Early 1900s Edison Type-H bipolar dynamos are works of brass art! Before spinning up Dynamo B, fresh copper-plated carbon commutator brushes have to be seated in the brush holder.",
      {
        stylePrompt: "Warm electrical-history admiration, clear explanation",
        speakingRate: 1.0,
        emotion: "amused",
      },
    ),
  ],
  tier2Lines: [
    alloc.next(
      "partner",
      "Watch for blue arcing on the spinning copper commutator—rock the brush yoke angle until sparking stops, then trim each machine's shunt field rheostat and steam valve toward 115 volts.",
      {
        stylePrompt: "Steady hands-on mechanical coaching",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3Lines: [
    alloc.next(
      "partner",
      "Never close a DC paralleling knife switch while one dynamo lags! Hold BOTH Weston voltmeter needles steady inside the 115-volt green band at the exact same moment, then throw the central copper paralleling switch to power the turret hoist.",
      {
        stylePrompt: "Decisive crisp finale step",
        speakingRate: 1.01,
        emotion: "determined",
      },
    ),
  ],
  alloc,
});

const obscura1907Hint = buildThreeTierHintChain({
  chainKey: "nate_p11_obscura",
  hubNodeId: "nate_act3_hub",
  sleuthReverb: "basalt_sea_cave_surf",
  activeCondition: {
    requiredFlags: ["solved_puzzle_04_1907_edison_dynamo"],
    forbiddenFlags: ["solved_puzzle_11_1907_camera_obscura"],
  },
  solvedForbiddenFlags: ["solved_puzzle_11_1907_camera_obscura"],
  tier1ChoiceText: "[Hint] How did the 1907 Cliff House turret Camera Obscura focus onto the table grid?",
  tier1PlayerPrompt:
    "In {{throwbackProtagonist.firstName}}'s 1907 Cliff House notes, once the meniscus lens reaches the eighth-story turret, how do you focus a giant Victorian Camera Obscura in a storm?",
  tier1Lines: [
    alloc.next(
      "partner",
      "Slot that ground brass meniscus lens into the overhead periscope tube first—without the second lens element, the ocean image can't converge onto the concave plaster table.",
      {
        stylePrompt: "Warm optical-engineering walkthrough",
        speakingRate: 1.0,
        emotion: "curious",
      },
    ),
  ],
  tier2Lines: [
    alloc.next(
      "partner",
      "Turn the overhead turret mirror wheel west-southwest toward Seal Rocks until you spot the revenue cutter's bright lantern flashes drifting across the table.",
      {
        stylePrompt: "Clear visual optical guidance over speakerphone, warm steady tenor",
        speakingRate: 1.0,
        emotion: "determined",
      },
    ),
  ],
  tier3Lines: [
    alloc.next(
      "partner",
      "Set the roof mirror to 258 degrees WSW, the upper meniscus to +380 mm, and the lower meniscus to -190 mm, open the cutter shutter, and plot the five flashing coastal grid pins in order—C-17, A-11, E-23, B-13, and D-19—giving the 17, 11, 23, 13, 19 cam teeth!",
      {
        stylePrompt: "Upbeat exact confirmation",
        speakingRate: 1.01,
        emotion: "determined",
      },
    ),
  ],
  alloc,
});

const searchlightHint = buildThreeTierHintChain({
  chainKey: "nate_p05_searchlight",
  hubNodeId: "nate_act4_hub",
  sleuthReverb: "coastal_open_air_fog",
  activeCondition: {
    requiredFlags: ["met_mira_bellamy"],
    forbiddenFlags: ["solved_puzzle_05_keynote_searchlight"],
  },
  solvedForbiddenFlags: ["solved_puzzle_05_keynote_searchlight"],
  tier1ChoiceText: "[Hint] How do I mix Bernard Maybeck's 1915 Scintillator colors across the Palace columns?",
  tier1PlayerPrompt:
    "{{phoneFriends.partner.firstName}}, I'm calibrating {{suspects.suspect_palace.firstName}}'s lagoon searchlights with 1915 glass gobos—how do these color formulas blend?",
  tier1Lines: [
    alloc.next(
      "partner",
      "Remember stage searchlights use ADDITIVE light mixing, not paint pigments! Check Bernard Maybeck's 1915 Scintillator notes by the lagoon console to see which two columns need Terra Cotta Dawn, Lagoon Violet, and Gilded Ivory.",
      {
        stylePrompt: "Enthusiastic physics reminder, warm tenor",
        speakingRate: 1.01,
        emotion: "amused",
      },
    ),
  ],
  tier2Lines: [
    alloc.next(
      "partner",
      "Cross projector beams onto each target column: overlapping Red and Cobalt blue light blends into a rich twilight Lagoon Violet, Red plus warm Amber produces Terra Cotta Dawn, and Amber plus Emerald plus Cobalt yields Gilded Ivory!",
      {
        stylePrompt: "Clear vivid color-mixing guidance",
        speakingRate: 1.0,
        emotion: "curious",
      },
    ),
  ],
  tier3Lines: [
    alloc.next(
      "partner",
      "Set Columns I and VI to Red plus Amber (Terra Cotta Dawn), Columns II and IV to Amber plus Emerald plus Cobalt (Gilded Ivory), and Columns III and V to Red plus Cobalt (Lagoon Violet)—detents Red 4, Amber 1, Emerald 3, and Cobalt 5—to kick off stage rehearsal!",
      {
        stylePrompt: "Crisp complete column-by-column solution",
        speakingRate: 1.01,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const rotundaHint = buildThreeTierHintChain({
  chainKey: "nate_p12_rotunda",
  hubNodeId: "nate_act4_hub",
  sleuthReverb: "rotunda_whispering_dome",
  activeCondition: {
    requiredClues: ["clue_weeping_maiden_plinth_inscriptions"],
    forbiddenFlags: ["solved_puzzle_12_rotunda_resonance"],
  },
  solvedForbiddenFlags: ["solved_puzzle_12_rotunda_resonance"],
  tier1ChoiceText: "[Hint] Which pedestals under the Whispering Rotunda hold the four 1915 brass chimes?",
  tier1PlayerPrompt:
    "I have {{throwbackProtagonist.fullName}}'s four 1915 tuned brass chimes beneath the Whispering Rotunda, {{phoneFriends.partner.firstName}}—how do I pick the right four plinths out of eight?",
  tier1Lines: [
    alloc.next(
      "partner",
      "Look up at the sculpted weeping-maiden figures atop the eight colonnade planters! Half of them face outward toward the lagoon, and the four cardinal piers face INWARD toward the center of the dome.",
      {
        stylePrompt: "Intrigued architectural observation, warm tone",
        speakingRate: 1.0,
        emotion: "curious",
      },
    ),
  ],
  tier2Lines: [
    alloc.next(
      "partner",
      "Because the octagonal dome ceiling acts like a giant parabolic acoustic mirror, any sound struck at an inward-facing cardinal plinth bounces straight across the center to its opposite twin!",
      {
        stylePrompt: "Excited acoustic-engineering insight",
        speakingRate: 1.01,
        emotion: "amused",
      },
    ),
  ],
  tier3Lines: [
    alloc.next(
      "partner",
      "Mount the four 1915 brass chimes clockwise around the inward-facing cardinal plinths—C4 on North, E4 on East, G4 on South, and C5 on West—then strike the master chime to resonate the travertine sub-plinth latch open!",
      {
        stylePrompt: "Crisp resonant step-by-step instruction",
        speakingRate: 1.0,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const powerhouseHint = buildThreeTierHintChain({
  chainKey: "nate_p06_powerhouse",
  hubNodeId: "nate_act4_hub",
  sleuthReverb: "underground_cable_vault",
  activeCondition: {
    requiredFlags: ["arrived_alcatraz_midnight"],
    forbiddenFlags: ["solved_puzzle_06_alcatraz_powerhouse"],
  },
  solvedForbiddenFlags: ["solved_puzzle_06_alcatraz_powerhouse"],
  tier1ChoiceText: "[Hint] How do I bring Alcatraz's 1939 three-phase powerhouse back online?",
  tier1PlayerPrompt:
    "{{phoneFriends.partner.firstName}}, I'm inside Alcatraz's brick powerhouse—the Broadway hatch lift is dead cold. Where do I start on this switchgear?",
  tier1Lines: [
    alloc.next(
      "partner",
      "First check the main auxiliary fuse block—seat that heavy 400-amp copper-ferrule cartridge fuse and exciter handle you picked up by the powerhouse dock before touching the phase switches!",
      {
        stylePrompt: "Alert focused late-night engineering support",
        speakingRate: 1.02,
        emotion: "urgent",
      },
    ),
  ],
  tier2Lines: [
    alloc.next(
      "partner",
      "Next, equalize the brass manifold valves across Lines A and B and route the corroded knife switches so the circular Synchroscope needle slows from a wild spin to a smooth clockwise sweep.",
      {
        stylePrompt: "Steady technical coaching under pressure",
        speakingRate: 1.01,
        emotion: "determined",
      },
    ),
  ],
  tier3Lines: [
    alloc.next(
      "partner",
      "Watch the rotating Synchroscope pointer like a hawk—slam the main breaker push-button at the exact split-second the needle crosses 12 o'clock TDC (zero phase delta) to lock in three-phase power to Broadway!",
      {
        stylePrompt: "High-energy precision timing cue, cheering her on",
        speakingRate: 1.03,
        emotion: "determined",
      },
    ),
  ],
  alloc,
});

/**
 * Phone Lifeline Trees for {{phoneFriends.partner.fullName}} (`phoneContactId: "partner"`).
 */
export const NATE_PHONE_TREES: readonly DialogueTree[] = [
  {
    treeId: "phone_nate_act1_victorian_and_wigwag",
    act: 1,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    primarySpeakerId: "partner",
    phoneContactId: "partner",
    entryNodeId: "nate_act1_greeting",
    nodes: {
      nate_act1_greeting: {
        nodeId: "nate_act1_greeting",
        kind: "phone_call",
        lines: [
          alloc.next(
            "partner",
            "Hey, my favorite fog-city detective! Tell me the truth—have you ridden on the outside footboard of a Powell-Hyde cable car yet, or are you already knee-deep in 19th-century cobwebs?",
            {
              stylePrompt: "Affectionate easygoing tenor, warm smile audible in every word",
              speakingRate: 1.01,
              emotion: "amused",
              sfxBefore: "sfx_phone_ring_vintage",
            },
          ),
          alloc.next(
            "sleuth",
            "Knee-deep in 1894 knob-and-tube wiring and Civil War Signal Corps ciphers so far, {{phoneFriends.partner.firstName}}—which means you're officially in heaven.",
            {
              stylePrompt: "Playful affectionate banter with her partner",
              speakingRate: 1.01,
              emotion: "amused",
            },
          ),
        ],
        autoAdvanceToNodeId: "nate_act1_hub",
      },
      nate_act1_hub: {
        nodeId: "nate_act1_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "partner",
            "Guilty as charged! I've got my Civil War engineering manuals spread right across the kitchen table—what are we looking at?",
            {
              stylePrompt: "Warm supportive partner ready to dig into history",
              speakingRate: 1.0,
              emotion: "curious",
            },
          ),
        ],
        choices: [
          {
            choiceId: "ask_myer_wigwag_lore",
            text: "How did Union Army Wig-Wag signalmen send messages across foggy San Francisco headlands?",
            nextNodeId: "nate_wigwag_history",
          },
          {
            choiceId: "ask_victorian_gasolier_lore",
            text: "Why would an 1886 Alamo Square mansion have both brass gas valves AND electric fuses?",
            nextNodeId: "nate_combination_fixtures_lore",
          },
          wigwagHint.hubChoice,
          {
            choiceId: "nate_act1_sign_off",
            text: "Miss you, {{phoneFriends.partner.firstName}}—save me a seat at the diner when I'm back in {{protagonist.hometown}}!",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      nate_wigwag_history: {
        nodeId: "nate_wigwag_history",
        kind: "phone_call",
        lines: [
          alloc.next(
            "partner",
            "Army surgeon Albert J. Myer invented it right before the Civil War! One four-foot flag—or a kerosene flying-torch at night—waved left or right could spell anything across miles of water.",
            {
              stylePrompt: "Animated storytelling tenor, genuine historical passion",
              speakingRate: 1.02,
              emotion: "amused",
            },
          ),
          alloc.next(
            "partner",
            "Because Confederate sympathizers in San Francisco owned telescopes too, Signal Corps officers used two-ring brass cipher discs to scramble every letter—and whenever Karl the Fog rolled in thick, they switched the exact same numeric code onto paper telegraph strips!",
            {
              stylePrompt: "Engaging historical detail, warm appreciative cadence describing fog-bound signalmen",
              speakingRate: 1.0,
              emotion: "curious",
            },
          ),
        ],
        autoAdvanceToNodeId: "nate_act1_hub",
      },
      nate_combination_fixtures_lore: {
        nodeId: "nate_combination_fixtures_lore",
        kind: "phone_call",
        lines: [
          alloc.next(
            "partner",
            "Those are called 'combination electroliers'! In the 1890s nobody trusted early 110-volt city dynamos not to blink out twice a week, so wealthy San Franciscans kept working coal-gas valves on the exact same brass wall sconces as their new Edison bulbs.",
            {
              stylePrompt: "Delighted Victorian engineering trivia, warm conversational tenor with a fond grin",
              speakingRate: 1.0,
              emotion: "amused",
            },
          ),
        ],
        autoAdvanceToNodeId: "nate_act1_hub",
      },
      ...wigwagHint.nodes,
    },
  },
  {
    treeId: "phone_nate_act2_fort_point_ordnance",
    act: 2,
    era: "2026",
    zoneId: "zone_4a_fort_courtyard",
    primarySpeakerId: "partner",
    phoneContactId: "partner",
    entryNodeId: "nate_act2_hub",
    nodes: {
      nate_act2_hub: {
        nodeId: "nate_act2_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "partner",
            "That Golden Gate wind sounds wild right over the line, {{protagonist.firstName}}—what coastal engineering puzzle are we tackling next?",
            {
              stylePrompt: "Thrilled boyish awe hearing Fort Point acoustics over the phone",
              speakingRate: 1.03,
              emotion: "amused",
            },
          ),
        ],
        choices: [
          {
            choiceId: "ask_rodman_columbiad_trivia",
            text: "Tell me about Fort Point's Civil War Columbiad cannons and why Joseph Strauss saved the fort!",
            nextNodeId: "nate_fort_point_trivia",
          },
          {
            choiceId: "ask_hallidie_cable_lore",
            text: "How does a single underground steel cable haul San Francisco's cable cars up those hills?",
            nextNodeId: "nate_cable_sheave_lore",
          },
          columbiadHint.hubChoice,
          magazineEscapeHint.hubChoice,
          {
            choiceId: "nate_act2_sign_off",
            text: "Watch the fog for me from afar, {{phoneFriends.partner.firstName}}—talk soon!",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      nate_fort_point_trivia: {
        nodeId: "nate_fort_point_trivia",
        kind: "phone_call",
        lines: [
          alloc.next(
            "partner",
            "Fort Point is the only Third System brick fortress west of the Mississippi—built between 1853 and 1861 with seven-foot-thick walls to mount 126 Rodman smoothbore Columbiads! Thomas Rodman cast those 10-inch barrels hollow around a water-cooled core so they wouldn't crack firing 128-pound shells across the narrows.",
            {
              stylePrompt: "Passionate Civil War artillery buff, vivid crisp delivery",
              speakingRate: 1.01,
              emotion: "amused",
            },
          ),
          alloc.next(
            "partner",
            "And get this: in the 1930s, plans called for demolishing Fort Point for the Golden Gate Bridge anchorage—until Chief Engineer Joseph Strauss visited the brick arches, fell in love with the masonry, and redesigned a giant steel arch right over the roof!",
            {
              stylePrompt: "Warm admiration for San Francisco engineering heritage",
              speakingRate: 0.99,
              emotion: "curious",
            },
          ),
        ],
        autoAdvanceToNodeId: "nate_act2_hub",
      },
      nate_cable_sheave_lore: {
        nodeId: "nate_cable_sheave_lore",
        kind: "phone_call",
        lines: [
          alloc.next(
            "partner",
            "Andrew Hallidie's 1873 miracle! The cars themselves have zero engines—just a giant forged steel 'grip' reaching down through the street slot like pliers to pinch an endless 1.25-inch wire rope running steadily at 9.5 miles an hour over twelve-foot underground tension sheaves.",
            {
              stylePrompt: "Crisp enthusiastic mechanical explanation",
              speakingRate: 1.01,
              emotion: "amused",
            },
          ),
        ],
        autoAdvanceToNodeId: "nate_act2_hub",
      },
      ...columbiadHint.nodes,
      ...magazineEscapeHint.nodes,
    },
  },
  {
    treeId: "phone_nate_act3_sutro_and_1907_engineering",
    act: 3,
    era: "2026",
    zoneId: "zone_5a1_lands_end_terrace",
    primarySpeakerId: "partner",
    phoneContactId: "partner",
    entryNodeId: "nate_act3_hub",
    nodes: {
      nate_act3_hub: {
        nodeId: "nate_act3_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "partner",
            "I hear Pacific surf crashing out at Lands End! What's the next engineering angle on your list?",
            {
              stylePrompt: "Warm upbeat curiosity over ocean wind, lively supportive tenor",
              speakingRate: 1.01,
              emotion: "curious",
            },
          ),
        ],
        choices: [
          {
            choiceId: "ask_sutro_cliff_house_lore",
            text: "What was Adolph Sutro's 8-story Victorian Cliff House really like before the September 1907 fire?",
            nextNodeId: "nate_1907_cliff_house_lore",
          },
          sutroSluiceHint.hubChoice,
          dynamo1907Hint.hubChoice,
          obscura1907Hint.hubChoice,
          {
            choiceId: "nate_act3_sign_off",
            text: "Wish you could see Seal Rocks through the mist, {{phoneFriends.partner.firstName}}—calling back soon!",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      nate_1907_cliff_house_lore: {
        nodeId: "nate_1907_cliff_house_lore",
        kind: "phone_call",
        lines: [
          alloc.next(
            "partner",
            "Picture a towering eight-story French Château castle perched right on the cliff edge above Seal Rocks—spires, stained glass, penny-arcade promenades, an eighth-story Camera Obscura turret, and its own cliffside Edison DC dynamo plant!",
            {
              stylePrompt: "Wonder-filled historical painting in words, warm nostalgic tenor",
              speakingRate: 0.99,
              emotion: "amused",
            },
          ),
          alloc.next(
            "partner",
            "The wild part is it survived the massive 1906 Earthquake with barely a cracked chimney—only to burn to the ground during electrical and flue renovations on the morning of September 7, 1907, while the giant Sutro Baths next door filled almost two million gallons an hour purely from ocean wave catch-basins!",
            {
              stylePrompt: "Fascinated awe at real San Francisco history",
              speakingRate: 1.0,
              emotion: "curious",
            },
          ),
        ],
        autoAdvanceToNodeId: "nate_act3_hub",
      },
      ...sutroSluiceHint.nodes,
      ...dynamo1907Hint.nodes,
      ...obscura1907Hint.nodes,
    },
  },
  {
    treeId: "phone_nate_act4_5_exposition_and_alcatraz",
    act: 4,
    era: "2026",
    zoneId: "zone_6a_lagoon_pavilion",
    primarySpeakerId: "partner",
    phoneContactId: "partner",
    entryNodeId: "nate_act4_hub",
    nodes: {
      nate_act4_hub: {
        nodeId: "nate_act4_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "partner",
            "Still awake right here with a fresh pot of coffee, {{protagonist.firstName}}. Whether it's 1915 World's Fair floodlights or Alcatraz Island generators, lay it on me!",
            {
              stylePrompt: "Steadfast affectionate late-night partner keeping vigil",
              speakingRate: 1.0,
              emotion: "determined",
            },
          ),
        ],
        choices: [
          {
            choiceId: "ask_1915_scintillator_lore",
            text: "What was the 'Scintillator' at the 1915 Palace of Fine Arts World's Fair?",
            nextNodeId: "nate_scintillator_lore",
          },
          {
            choiceId: "ask_alcatraz_powerhouse_lore",
            text: "Tell me how Alcatraz's powerhouse connected to the older Civil War fortress underneath Broadway.",
            condition: {
              requiredFlags: ["act5_started"],
            },
            nextNodeId: "nate_alcatraz_lore",
          },
          searchlightHint.hubChoice,
          rotundaHint.hubChoice,
          powerhouseHint.hubChoice,
          {
            choiceId: "nate_act4_sign_off",
            text: "Be careful—actually, scratch that, I'll be careful so you don't worry! Talk soon, {{phoneFriends.partner.firstName}}.",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      nate_scintillator_lore: {
        nodeId: "nate_scintillator_lore",
        kind: "phone_call",
        lines: [
          alloc.next(
            "partner",
            "Before Silicon Valley ever dreamed up laser shows, illuminating engineer Walter D'Arcy Ryan stationed forty-eight U.S. Marines on a breakwater barge at the 1915 Panama-Pacific Exposition with thirty-six giant carbon-arc searchlights and colored glass gobos—painting artificial northern lights right onto the San Francisco fog!",
            {
              stylePrompt: "Dazzled historical enthusiasm, warm vivid cadence",
              speakingRate: 1.01,
              emotion: "amused",
            },
          ),
        ],
        autoAdvanceToNodeId: "nate_act4_hub",
      },
      nate_alcatraz_lore: {
        nodeId: "nate_alcatraz_lore",
        kind: "phone_call",
        lines: [
          alloc.next(
            "partner",
            "Alcatraz had zero mainland power cables—everything ran off the brick Coastal Powerhouse on the north shore! And right underneath the central penitentiary aisle they nicknamed 'Broadway' sits an iron floor hatch dropping straight into the intact 1859 Civil War brick Citadel moat. Watch your step down there—and come back to me in one piece, okay?",
            {
              stylePrompt: "Fascinated engineering lore softening into tender concern at the end",
              speakingRate: 0.98,
              emotion: "urgent",
            },
          ),
        ],
        autoAdvanceToNodeId: "nate_act4_hub",
      },
      ...searchlightHint.nodes,
      ...rotundaHint.nodes,
      ...powerhouseHint.nodes,
    },
  },
];
