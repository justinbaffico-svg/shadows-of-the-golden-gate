import type { DialogueTree } from "../../../contracts/index.js";
import { buildThreeTierHintChain, createPhoneLineAllocator } from "./helpers.js";

const alloc = createPhoneLineAllocator("client", "victorian_wood_parlor");

const mansionOrientationHint = buildThreeTierHintChain({
  chainKey: "client_act1_orientation",
  hubNodeId: "client_act1_hub",
  activeCondition: {
    forbiddenFlags: ["passage_1e_victorian_staircase_open"],
  },
  solvedForbiddenFlags: ["passage_1e_victorian_staircase_open"],
  tier1ChoiceText: "[Hint] Where in {{hostClient.lastName}} House did Silas hide his private papers?",
  tier1PlayerPrompt:
    "{{hostClient.firstName}}, once I get the parlor lights back up, where should I look for the hidden study niche you mentioned in your letter?",
  tier1Lines: [
    alloc.next(
      "client",
      "Great-Grandfather Silas never trusted wall safes in plain sight, {{protagonist.firstName}}. He built a narrow servant and smuggler stair right behind the Eastlake parlor wainscoting, linked to the cellar dumbwaiter shaft.",
      {
        stylePrompt: "Cultured patrician historian speaking from hospital bed, conspiratorial warmth",
        speakingRate: 0.95,
        emotion: "curious",
      },
    ),
  ],
  tier2Lines: [
    alloc.next(
      "client",
      "First convince {{suspects.suspect_victorian.firstName}} to let you into the cellar fuse room so the dumbwaiter motor has power again—then study our three 1886 family portraits upstairs in the Turret Library very closely.",
      {
        stylePrompt: "Gentle encouraging mentor pointing toward family portraits",
        speakingRate: 0.95,
        emotion: "determined",
      },
    ),
  ],
  tier3Lines: [
    alloc.next(
      "client",
      "Each ancestor portrait shows a parlor brass gasolier cock set to a deliberate angle—45, 135, and 270 degrees. Match those three valves in the parlor and balance the iron sash weights on the cellar dumbwaiter shelf, and the wainscoting pocket door will unlatch!",
      {
        stylePrompt: "Clear precise recollection of family architectural secret",
        speakingRate: 0.96,
        emotion: "amused",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

/**
 * Hospital Check-In Phone Lifeline Trees for {{hostClient.fullName}} (`phoneContactId: "client"`).
 */
export const CLIENT_PHONE_TREES: readonly DialogueTree[] = [
  {
    treeId: "phone_client_act1_hospital_checkin",
    act: 1,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    primarySpeakerId: "client",
    phoneContactId: "client",
    entryNodeId: "client_act1_greeting",
    nodes: {
      client_act1_greeting: {
        nodeId: "client_act1_greeting",
        kind: "phone_call",
        lines: [
          alloc.next(
            "client",
            "{{protagonist.firstName}}, my dear! Forgive the hospital monitor beeping in the background—St. Mary's nurses wrapped my right wrist in enough plaster to retrofit the Golden Gate Bridge.",
            {
              stylePrompt: "Warm patrician alto, brave aristocratic humor despite a painful sprain",
              speakingRate: 0.94,
              emotion: "amused",
              sfxBefore: "sfx_phone_ring_vintage",
            },
          ),
          alloc.next(
            "sleuth",
            "I'm just relieved it was only a sprained wrist, {{hostClient.fullName}}! Can you tell me everything you remember from the midnight break-in?",
            {
              stylePrompt: "Warm empathetic sleuth checking on her injured client",
              speakingRate: 1.0,
              emotion: "curious",
            },
          ),
        ],
        autoAdvanceToNodeId: "client_act1_hub",
      },
      client_act1_hub: {
        nodeId: "client_act1_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "client",
            "Ask away before the orthopedist confiscates my telephone, {{protagonist.firstName}}.",
            {
              stylePrompt: "Poised, sharp-minded San Francisco historian",
              speakingRate: 0.95,
              emotion: "neutral",
            },
          ),
        ],
        choices: [
          {
            choiceId: "ask_midnight_intruder",
            text: "What did you see when the parlor lights went out at midnight?",
            condition: {
              requiredClues: ["clue_eleanor_flight_letter"],
            },
            playerLine: alloc.next(
              "sleuth",
              "Did you catch a glimpse of whoever smashed the Civil War display case before you fell?",
              {
                stylePrompt: "Gentle focused witness interview",
                speakingRate: 1.0,
                emotion: "curious",
              },
            ),
            nextNodeId: "client_intruder_account",
          },
          {
            choiceId: "ask_silas_hawthorne_lore",
            text: "Tell me about Colonel Silas {{hostClient.lastName}} and why he forged the Triad of the Gate.",
            nextNodeId: "client_silas_family_lore",
          },
          {
            choiceId: "ask_visitors_before_heist",
            text: "Who knew about the 1864 Columbiad sight before last night?",
            nextNodeId: "client_suspect_visitors",
          },
          mansionOrientationHint.hubChoice,
          {
            choiceId: "client_act1_sign_off",
            text: "Get some rest, {{hostClient.firstName}}—I'll guard {{hostClient.lastName}} House and report back soon.",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      client_intruder_account: {
        nodeId: "client_intruder_account",
        kind: "phone_call",
        lines: [
          alloc.next(
            "client",
            "At two minutes past midnight, the hall sconces died completely. I heard beveled glass shatter downstairs, grabbed a brass candlestick, and hurried toward the back landing—just in time to see a figure in a dark rain trench bolt out the tradesman's alley.",
            {
              stylePrompt: "Vivid tense recollection, measured cadence",
              speakingRate: 0.95,
              emotion: "urgent",
            },
          ),
          alloc.next(
            "client",
            "What chilled me, {{protagonist.firstName}}, was how purposeful they were. They didn't touch the sterling tea service—they went straight for Silas's 1864 Columbiad quadrant and knew the exact index plaque to pry free.",
            {
              stylePrompt: "Troubled scholarly insight, quiet gravity",
              speakingRate: 0.94,
              emotion: "suspicious",
            },
          ),
        ],
        autoAdvanceToNodeId: "client_act1_hub",
      },
      client_silas_family_lore: {
        nodeId: "client_silas_family_lore",
        kind: "phone_call",
        lines: [
          alloc.next(
            "client",
            "Silas engineered masonry casemates across San Francisco Bay during the darkest months of the Civil War, when Confederate privateers plotted to raid our Gold Rush bullion steamers. He believed no single officer—not even himself—should hold unchecked power over a public treasury.",
            {
              stylePrompt: "Proud family historian recounting 1864 San Francisco heritage",
              speakingRate: 0.94,
              emotion: "determined",
            },
          ),
          alloc.next(
            "client",
            "When San Francisco burned in 1906, his granddaughter entrusted the second ring's defense to her dearest friend—brilliant electrical drafter {{throwbackProtagonist.fullName}} out at Adolph Sutro's Cliff House.",
            {
              stylePrompt: "Warm nostalgic reverence recalling an early San Francisco electrical pioneer",
              speakingRate: 0.94,
              emotion: "curious",
            },
          ),
        ],
        autoAdvanceToNodeId: "client_act1_hub",
      },
      client_suspect_visitors: {
        nodeId: "client_suspect_visitors",
        kind: "phone_call",
        lines: [
          alloc.next(
            "client",
            "Three people saw that case up close this week: {{suspects.suspect_victorian.fullName}}, who's been living downstairs restoring my redwood woodwork; {{suspects.suspect_presidio.fullName}}, who insisted {{suspects.suspect_palace.fullName}}'s {{suspects.suspect_palace.companyName}} scan our burned 1907 papers; and young {{suspects.suspect_wharf.fullName}}, who argued on my porch Tuesday begging for 19th-century harbor tunnel maps.",
            {
              stylePrompt: "Measured thoughtful suspect rundown, fair-minded yet wary",
              speakingRate: 0.95,
              emotion: "suspicious",
            },
          ),
        ],
        autoAdvanceToNodeId: "client_act1_hub",
      },
      ...mansionOrientationHint.nodes,
    },
  },
  {
    treeId: "phone_client_act2_3_cloned_voice_and_1907",
    act: 3,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    primarySpeakerId: "client",
    phoneContactId: "client",
    entryNodeId: "client_act3_hub",
    nodes: {
      client_act3_hub: {
        nodeId: "client_act3_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "client",
            "{{protagonist.firstName}}, my dear—tell me what else you've uncovered out in the San Francisco fog.",
            {
              stylePrompt: "Alert patrician alto, eager for investigative updates",
              speakingRate: 0.96,
              emotion: "curious",
            },
          ),
        ],
        choices: [
          {
            choiceId: "report_cloned_oracle_voice",
            text: "An antique 1907 fortune-teller at the Wharf Penny Arcade just threatened me—in YOUR voice!",
            condition: {
              requiredFlags: ["witnessed_oracle_cloned_voice"],
            },
            playerLine: alloc.next(
              "sleuth",
              "{{hostClient.firstName}}, brace yourself—'The Golden Gate Oracle' down at the Wharf Penny Arcade tracked my face and warned me off the case using an eerie clone of your exact voice!",
              {
                stylePrompt: "Urgent unsettled report of the haunted automaton",
                speakingRate: 1.03,
                emotion: "urgent",
              },
            ),
            nextNodeId: "client_horrified_at_voice_clone",
          },
          {
            choiceId: "share_ada_vance_1907_diary",
            text: "I found {{throwbackProtagonist.fullName}}'s 1907 sea-cave diary—and retraced how she saved the Sea-Cliff Ring!",
            condition: {
              requiredFlags: ["finished_1907_throwback"],
            },
            playerLine: alloc.next(
              "sleuth",
              "{{hostClient.firstName}}, I drained the Sutro Baths cave and found {{throwbackProtagonist.fullName}}'s copper chest from September 6, 1907—she hid the Sea-Cliff Ring inside the Golden Gate Oracle hours before the Cliff House burned!",
              {
                stylePrompt: "Warm moved excitement sharing a century-old family triumph",
                speakingRate: 1.01,
                emotion: "determined",
              },
            ),
            nextNodeId: "client_moved_by_ada_1907",
          },
          {
            choiceId: "verify_130am_hospital_alibi",
            text: "Did you phone Pier 43 at 1:30 AM the night of the break-in to order a harbor boat?",
            condition: {
              requiredFlags: ["met_dante_castellano"],
            },
            playerLine: alloc.next(
              "sleuth",
              "Quick verification, {{hostClient.firstName}}: {{suspects.suspect_wharf.firstName}} says someone with your voice phoned Pier 43 at 1:30 AM ordering an emergency boat run past Fort Point.",
              {
                stylePrompt: "Sharp alibi verification question",
                speakingRate: 1.01,
                emotion: "suspicious",
              },
            ),
            nextNodeId: "client_denies_130am_call",
          },
          {
            choiceId: "client_act3_sign_off",
            text: "Rest easy, {{hostClient.firstName}}—we're closing in on whoever hijacked your voice.",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      client_horrified_at_voice_clone: {
        nodeId: "client_horrified_at_voice_clone",
        kind: "phone_call",
        lines: [
          alloc.next(
            "client",
            "Good heavens... Clause 4B! Last month {{suspects.suspect_palace.fullName}} and {{suspects.suspect_presidio.fullName}} sat me before a studio condenser microphone for three hours reading 1890s Cliff House letters, swearing it was strictly for museum accessibility headsets!",
            {
              stylePrompt: "Shocked patrician indignation after a sharp intake of breath, rising into fierce aristocratic anger",
              speakingRate: 0.98,
              emotion: "flustered",
            },
          ),
          alloc.next(
            "client",
            "They twisted a public accessibility release into a zero-shot vocal puppet—and wired my own voice inside an antique Cliff House cabinet to frighten you off Silas's trail! Tear that circuit board out by the roots, {{protagonist.firstName}}!",
            {
              stylePrompt: "Fierce patrician outrage hardening into commanding resolve, sharp crisp consonants on 'Tear that circuit board out'",
              speakingRate: 0.97,
              emotion: "determined",
            },
          ),
        ],
        autoAdvanceToNodeId: "client_act3_hub",
      },
      client_moved_by_ada_1907: {
        nodeId: "client_moved_by_ada_1907",
        kind: "phone_call",
        lines: [
          alloc.next(
            "client",
            "Oh, brilliant, fearless {{throwbackProtagonist.fullName}}... My grandmother used to tell me how {{throwbackProtagonist.firstName}} walked out of Point Lobos soaked in sea spray with soot on her cuffs and a secret smile she kept until 1915.",
            {
              stylePrompt: "Deeply moved, soft emotional catch in her cultured voice",
              speakingRate: 0.92,
              emotion: "amused",
            },
          ),
          alloc.next(
            "client",
            "Wait—1915! Before {{throwbackProtagonist.fullName}} retired, Bernard Maybeck hired her to wire the night-illumination transformers and acoustic gallery at the Palace of Fine Arts for the Panama-Pacific Exposition! Whatever {{throwbackProtagonist.firstName}} touched in this city, she signed in brass.",
            {
              stylePrompt: "Sudden electrifying historical connection after 'Wait—1915!', warm patrician pride",
              speakingRate: 0.98,
              emotion: "determined",
              sfxAfter: "sfx_notebook_pencil_jot",
            },
          ),
        ],
        autoAdvanceToNodeId: "client_act3_hub",
      },
      client_denies_130am_call: {
        nodeId: "client_denies_130am_call",
        kind: "phone_call",
        lines: [
          alloc.next(
            "client",
            "Impossible! At 1:30 AM I was flat on a gurney in St. Mary's radiology wing under mild sedation while two paramedics argued over Giants pitching! Whoever phoned {{suspects.suspect_wharf.lastName}}'s dock used that synthetic voice model to lure a Wharf boat into a frame-up.",
            {
              stylePrompt: "Firm unequivocal refutation with a flash of dry San Francisco wit",
              speakingRate: 0.97,
              emotion: "defensive",
            },
          ),
        ],
        autoAdvanceToNodeId: "client_act3_hub",
      },
    },
  },
  {
    treeId: "phone_client_act4_5_betrayal_and_citadel",
    act: 5,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    primarySpeakerId: "client",
    phoneContactId: "client",
    entryNodeId: "client_act5_hub",
    nodes: {
      client_act5_hub: {
        nodeId: "client_act5_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "client",
            "{{protagonist.firstName}}, I'm watching the bay searchlights from my hospital window—what do you need to know?",
            {
              stylePrompt: "Breathless patrician concern late at night, steady maternal warmth",
              speakingRate: 1.0,
              emotion: "urgent",
            },
          ),
        ],
        choices: [
          {
            choiceId: "reveal_tessa_and_mira_conspiracy",
            text: "It's {{suspects.suspect_presidio.fullName}} and {{suspects.suspect_palace.fullName}}—and they're racing for the Alcatraz Citadel!",
            condition: {
              requiredClues: ["clue_pythia_tessa_conspiracy_emails"],
            },
            playerLine: alloc.next(
              "sleuth",
              "I've got all the proof, {{hostClient.firstName}}—{{suspects.suspect_presidio.fullName}} staged your break-in to cover an endowment audit, partnered with {{suspects.suspect_palace.fullName}}, and now they're heading for the buried 1859 Citadel on Alcatraz!",
              {
                stylePrompt: "Urgent decisive briefing before the final crossing",
                speakingRate: 1.04,
                emotion: "urgent",
              },
            ),
            nextNodeId: "client_final_blessing",
          },
          {
            choiceId: "ask_citadel_trap_warning",
            text: "Did family tradition mention any safeguard Silas built inside the Alcatraz vault?",
            condition: {
              requiredClues: ["clue_pythia_tessa_conspiracy_emails"],
            },
            nextNodeId: "client_flood_cistern_warning",
          },
          {
            choiceId: "client_act5_sign_off",
            text: "Hold tight, {{hostClient.firstName}}—by sunrise, Silas's collection will be safe!",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      client_final_blessing: {
        nodeId: "client_final_blessing",
        kind: "phone_call",
        lines: [
          alloc.next(
            "client",
            "{{suspects.suspect_presidio.fullName}}... I welcomed that woman into my parlor over Oolong tea! And {{suspects.suspect_wharf.fullName}}—whom half the city rushed to blame—was the one trying to warn me.",
            {
              stylePrompt: "Stung betrayal transforming into resolute dignity",
              speakingRate: 0.95,
              emotion: "flustered",
            },
          ),
          alloc.next(
            "client",
            "Take {{suspects.suspect_wharf.firstName}}'s helm across the bay, {{protagonist.firstName}}, and bring Silas {{hostClient.lastName}}'s Triad home—not to a private Geneva vault or a fraudulent startup stage, but to the people of San Francisco!",
            {
              stylePrompt: "Stirring emotional sendoff, warm ringing conviction",
              speakingRate: 0.97,
              emotion: "determined",
            },
          ),
        ],
        autoAdvanceToNodeId: "client_act5_hub",
      },
      client_flood_cistern_warning: {
        nodeId: "client_flood_cistern_warning",
        kind: "phone_call",
        lines: [
          alloc.next(
            "client",
            "Silas wrote that the Citadel's lowest brick tier breathes with the bay tide, rigged to punish any greedy syndicate hand that rushes the outer Columbiad bezel. Read his brass assay plate carefully, my dear—and watch the water!",
            {
              stylePrompt: "Hushed ancestral warning, earnest patrician care without spoiling the mechanism",
              speakingRate: 0.95,
              emotion: "urgent",
            },
          ),
        ],
        autoAdvanceToNodeId: "client_act5_hub",
      },
    },
  },
];
