import type { DialogueTree } from "../../../contracts/index.js";
import { buildThreeTierHintChain, createPhoneLineAllocator } from "./helpers.js";

const alloc = createPhoneLineAllocator("dad", "victorian_wood_parlor");

const lidarHint = buildThreeTierHintChain({
  chainKey: "dad_p20_lidar",
  hubNodeId: "dad_act3_hub",
  activeCondition: {
    requiredFlags: ["subpoena_wayfarer_received"],
    forbiddenFlags: ["solved_puzzle_20_wayfarer_lidar"],
  },
  solvedForbiddenFlags: ["solved_puzzle_20_wayfarer_lidar"],
  tier1ChoiceText: "[Hint] How do I make sense of the {{seriesEasterEggs.autonomousTaxiBrand}} 3D LiDAR file?",
  tier1PlayerPrompt:
    "Dad, the RGB dashcam clip from Steiner Street is solid white fog—where do I start on the telemetry drive?",
  tier1Lines: [
    alloc.next(
      "dad",
      "{{seriesEasterEggs.autonomousTaxiBrand}}'s compliance counsel noted that optical cameras white out in coastal fog, kiddo—toggle your forensic viewer straight over to the 905-nanometer 3D laser point-cloud channel.",
      {
        stylePrompt: "Warm fatherly attorney giving calm analytical advice over phone line",
        speakingRate: 0.96,
        emotion: "neutral",
      },
    ),
  ],
  tier2Lines: [
    alloc.next(
      "dad",
      "Right now tiny water droplets in the Alamo Square mist are clouding the frame. Slide the Intensity Threshold filter upward until weak mist returns vanish and only dense surfaces—brick walls, coat fabric, and metal—stay lit.",
      {
        stylePrompt: "Clear steady legal-forensic explanation, encouraging tone",
        speakingRate: 0.97,
        emotion: "determined",
      },
    ),
  ],
  tier3Lines: [
    alloc.next(
      "dad",
      "Set the intensity threshold inside the clear 50% band, then scrub across the six-second capture to tag each exhibit at its exact moment: 00:04:19.0 for the octagonal brass case in the alley, 00:04:21.0 for the gloved hand dropping the cufflink, and 00:04:23.0 for the federal Presidio rooftop scanner and permit on the SUV.",
      {
        stylePrompt: "Crisp courtroom-ready checklist delivery with warm pride",
        speakingRate: 0.98,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const assayVaultHint = buildThreeTierHintChain({
  chainKey: "dad_p13_assay_vault",
  hubNodeId: "dad_act5_hub",
  sleuthReverb: "citadel_flooded_masonry",
  activeCondition: {
    requiredClues: ["clue_1854_assay_specific_gravity_table"],
    forbiddenFlags: ["solved_puzzle_13_assay_triad_vault"],
  },
  solvedForbiddenFlags: ["solved_puzzle_13_assay_triad_vault"],
  tier1ChoiceText: "[Hint] One of these eight 1854 octagonal $50 gold slugs is a fake—how do I spot it fast?",
  tier1PlayerPrompt:
    "Dad, the tidewater's creeping into the Citadel! All eight 1854 gold slugs weigh 83.5 grams on the dry scale—how do I catch the forgery?",
  tier1Lines: [
    alloc.next(
      "dad",
      "Stay calm, {{protagonist.firstName}}—remember Archimedes! A lead-core counterfeit can be filed to match an 1854 slug's weight in air, because weight alone ignores density. Lead is much less dense than California gold, so a fake slug has to be bulkier and displace MORE water!",
      {
        stylePrompt: "Urgent yet steady fatherly composure under high-stakes pressure",
        speakingRate: 1.02,
        emotion: "urgent",
      },
    ),
  ],
  tier2Lines: [
    alloc.next(
      "dad",
      "Dip each octagonal ingot into the graduated water cylinder one by one and watch the meniscus rise against Colonel {{hostClient.lastName}}'s 1864 specific-gravity brass plate—seven honest gold-electrum slugs will displace the exact same compact volume, while the single gilded counterfeit rises noticeably higher!",
      {
        stylePrompt: "Focused precise instruction over phone speaker, brisk pace",
        speakingRate: 1.02,
        emotion: "determined",
      },
    ),
  ],
  tier3Lines: [
    alloc.next(
      "dad",
      "Set aside the single decoy slug that pushes the cylinder up to 7.5 milliliters, and slot only the seven genuine 4.8-milliliter 1854 slugs into the counterweight cradle to lock out the flood cistern. Then mount the Bastion, Sea-Cliff, and Sentinel rings—remember turning Outer Ring A drives Middle Ring B at a two-to-one gear ratio—until the Golden Gate relief forms one unbroken line!",
      {
        stylePrompt: "Resolute fatherly encouragement guiding his daughter through the finale",
        speakingRate: 1.01,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

/**
 * Phone Lifeline Trees for {{phoneFriends.dad.fullName}} (`phoneContactId: "dad"`).
 */
export const DAD_PHONE_TREES: readonly DialogueTree[] = [
  {
    treeId: "phone_dad_act1_2_counsel",
    act: 1,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    primarySpeakerId: "dad",
    phoneContactId: "dad",
    entryNodeId: "dad_act1_greeting",
    nodes: {
      dad_act1_greeting: {
        nodeId: "dad_act1_greeting",
        kind: "phone_call",
        lines: [
          alloc.next(
            "dad",
            "{{protagonist.firstName}}! Everything's quiet back here in {{protagonist.hometown}}, aside from me watching the San Francisco fog forecast every twenty minutes. Tell me honestly—did you get settled safely at {{hostClient.lastName}} House?",
            {
              stylePrompt: "Warm protective baritone father, gentle humor mixed with genuine concern",
              speakingRate: 0.96,
              emotion: "amused",
              sfxBefore: "sfx_phone_ring_vintage",
            },
          ),
          alloc.next(
            "sleuth",
            "Safe and sound in the Alamo Square guest room, Dad—though someone cut the mansion's 110-volt power right before I arrived and stole Colonel Silas {{hostClient.lastName}}'s 1864 Columbiad sight.",
            {
              stylePrompt: "Affectionate daughter reassuring her dad while laying out the case",
              speakingRate: 1.0,
              emotion: "determined",
            },
          ),
        ],
        autoAdvanceToNodeId: "dad_act1_hub",
      },
      dad_act1_hub: {
        nodeId: "dad_act1_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "dad",
            "An 1864 Corps of Engineers sight? That pulls straight on old War Department jurisdiction. What angle of California law can I pull from the law library for you?",
            {
              stylePrompt: "Seasoned maritime and land-grant attorney leaning into his desk mic",
              speakingRate: 0.96,
              emotion: "curious",
            },
          ),
        ],
        choices: [
          {
            choiceId: "ask_land_grants_war_dept",
            text: "How could one Civil War officer hide artifacts across Fort Point, Point Lobos, The Presidio, and Alcatraz?",
            playerLine: alloc.next(
              "sleuth",
              "How did Silas {{hostClient.lastName}} have legal access to Fort Point, Point Lobos, The Presidio, AND Alcatraz all at once in 1864?",
              {
                stylePrompt: "Curious historical-legal question",
                speakingRate: 1.01,
                emotion: "curious",
              },
            ),
            nextNodeId: "dad_war_dept_sovereignty",
          },
          {
            choiceId: "ask_salvage_pawn_law",
            text: "What happens if a restoration contractor secretly pawns 1886 moldings out of a client's Victorian?",
            condition: {
              requiredClues: ["clue_julian_salvage_pawn_receipt"],
            },
            playerLine: alloc.next(
              "sleuth",
              "Hypothetically, Dad—if {{suspects.suspect_victorian.fullName}} owes eighty-four grand in Napa and has been pawning {{hostClient.firstName}}'s redwood moldings in North Beach, how much trouble is he in?",
              {
                stylePrompt: "Wry investigative tone testing a red-herring motive",
                speakingRate: 1.01,
                emotion: "suspicious",
              },
            ),
            nextNodeId: "dad_julian_arrears_take",
          },
          {
            choiceId: "ask_mou_clause_4b",
            text: "Can an AI startup legally clone a historian's voice under a museum 'accessibility' clause?",
            condition: {
              requiredClues: ["clue_pythia_ai_archive_contract"],
            },
            playerLine: alloc.next(
              "sleuth",
              "I found a contract between {{suspects.suspect_presidio.fullName}} and {{suspects.suspect_palace.companyName}} with a sneaky Clause 4B recording three hours of {{hostClient.fullName}}'s voice.",
              {
                stylePrompt: "Pointed concern over fine-print legal abuse",
                speakingRate: 1.01,
                emotion: "suspicious",
              },
            ),
            nextNodeId: "dad_mou_voice_rights",
          },
          {
            choiceId: "ask_master_land_grant_lore",
            text: "Tell me more about 1850s San Francisco maritime title fights and Gold Rush assay law.",
            condition: {
              sleuthMode: "master",
            },
            nextNodeId: "dad_master_assay_lore",
          },
          {
            choiceId: "dad_act1_sign_off",
            text: "Thanks, Dad—I'll keep my scarf buttoned and call you after my Presidio visit.",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      dad_war_dept_sovereignty: {
        nodeId: "dad_war_dept_sovereignty",
        kind: "phone_call",
        lines: [
          alloc.next(
            "dad",
            "President Millard Fillmore's Executive Order of November 6, 1850! Right after California statehood, speculators tried claiming Alcatraz and Point Lobos under Mexican Alcalde land grants.",
            {
              stylePrompt: "Enthusiastic legal historian sharing a favorite California precedent",
              speakingRate: 0.97,
              emotion: "amused",
            },
          ),
          alloc.next(
            "dad",
            "Fillmore swept every headland of the Golden Gate—Alcatraz, Fort Point, The Presidio, and Lime Point—under exclusive U.S. War Department sovereignty. As Chief Pacific Ordnance Engineer, Silas {{hostClient.lastName}} held master keys to every brick casemate on the bay without answering to city politicians.",
            {
              stylePrompt: "Authoritative baritone gravitas, clear narrative pacing",
              speakingRate: 0.95,
              emotion: "determined",
            },
          ),
        ],
        autoAdvanceToNodeId: "dad_act1_hub",
      },
      dad_julian_arrears_take: {
        nodeId: "dad_julian_arrears_take",
        kind: "phone_call",
        lines: [
          alloc.next(
            "dad",
            "Embezzlement by bailee and contractor bond default—plenty to make a desperate carpenter unclip a basement alarm reed at nine-thirty PM!",
            {
              stylePrompt: "Dry lawyerly chuckle followed by sober caution",
              speakingRate: 0.97,
              emotion: "amused",
            },
          ),
          alloc.next(
            "dad",
            "Still, look closely at his timestamps, {{protagonist.firstName}}. Petty molding theft pays off surety sharks two thousand dollars at a time—it doesn't hire high-tech sabotage or crack 1864 Signal Corps ciphers. Press him hard, then see who walked through the door he left unguarded.",
            {
              stylePrompt: "Astute investigative counsel, warm steady cadence",
              speakingRate: 0.96,
              emotion: "curious",
            },
          ),
        ],
        autoAdvanceToNodeId: "dad_act1_hub",
      },
      dad_mou_voice_rights: {
        nodeId: "dad_mou_voice_rights",
        kind: "phone_call",
        lines: [
          alloc.next(
            "dad",
            "Not a chance under California's right-of-publicity and digital voice-replica statutes! Recording oral history for a museum kiosk never authorizes cloning someone's voice to impersonate them over phone lines or carnival speakers.",
            {
              stylePrompt: "Indignant protective attorney defending a family friend",
              speakingRate: 0.98,
              emotion: "determined",
            },
          ),
          alloc.next(
            "dad",
            "Hang onto that contract, sweetheart. If you find physical hardware linking {{suspects.suspect_palace.companyName}} or The Presidio to last night's break-in, I'll have probable cause to wake up a San Francisco Superior Court judge for emergency telemetry subpoenas.",
            {
              stylePrompt: "Resolute legal promise, warm fatherly support",
              speakingRate: 0.96,
              emotion: "determined",
            },
          ),
        ],
        autoAdvanceToNodeId: "dad_act1_hub",
      },
      dad_master_assay_lore: {
        nodeId: "dad_master_assay_lore",
        kind: "phone_call",
        lines: [
          alloc.next(
            "dad",
            "Back in 1854, San Francisco didn't have a full federal branch mint up to capacity yet, so merchants traded heavy octagonal fifty-dollar gold ingots stamped on Commercial Street—locals called them 'slugs.' Drop one on an oak counter and you knew instantly why pioneers sewed double canvas into their coat pockets!",
            {
              stylePrompt: "Warm storytelling baritone, fond chuckle over heavy 1854 octagonal Gold Rush ingots",
              speakingRate: 0.96,
              emotion: "amused",
            },
          ),
        ],
        autoAdvanceToNodeId: "dad_act1_hub",
      },
    },
  },
  {
    treeId: "phone_dad_act3_wayfarer_subpoena",
    act: 3,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    primarySpeakerId: "dad",
    phoneContactId: "dad",
    entryNodeId: "dad_act3_hub",
    nodes: {
      dad_act3_hub: {
        nodeId: "dad_act3_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "dad",
            "{{protagonist.firstName}}, I've got my briefcase open right beside the fax line—what do you need from the law office?",
            {
              stylePrompt: "Eager attentive father ready to file an emergency motion",
              speakingRate: 0.98,
              emotion: "curious",
            },
          ),
        ],
        choices: [
          {
            choiceId: "serve_wayfarer_subpoena",
            text: "Serve the {{seriesEasterEggs.autonomousTaxiBrand}} subpoena! I pulled a {{suspects.suspect_palace.companyName}} neural board out of the 1907 Oracle.",
            condition: {
              requiredFlags: ["solved_puzzle_18_hacked_oracle"],
              requiredClues: ["clue_wayfarer_steiner_sighting", "clue_oracle_edge_ai_board_serial"],
              forbiddenFlags: ["subpoena_wayfarer_received"],
            },
            effects: {
              setFlags: ["subpoena_wayfarer_requested", "subpoena_wayfarer_received"],
              grantItems: ["item_wayfarer_lidar_capture_drive"],
              sfxCue: "sfx_notebook_pencil_jot",
            },
            playerLine: alloc.next(
              "sleuth",
              "I've got it, Dad! The hacked 1907 automaton was running a custom {{suspects.suspect_palace.companyName}} board loaded with {{hostClient.firstName}}'s voice—can you subpoena {{seriesEasterEggs.autonomousTaxiBrand}} Cruiser WF-905-SF from 12:04 AM?",
              {
                stylePrompt: "Urgent triumphant breakthrough over the phone",
                speakingRate: 1.03,
                emotion: "determined",
              },
            ),
            nextNodeId: "dad_subpoena_granted",
          },
          lidarHint.hubChoice,
          {
            choiceId: "ask_robotaxi_privacy_law",
            text: "How long do autonomous fleets like {{seriesEasterEggs.autonomousTaxiBrand}} keep 3D street scans?",
            nextNodeId: "dad_robotaxi_retention_lore",
          },
          {
            choiceId: "dad_act3_sign_off",
            text: "Love you, Dad—I'll call as soon as I review the Steiner Street capture!",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      dad_subpoena_granted: {
        nodeId: "dad_subpoena_granted",
        kind: "phone_call",
        lines: [
          alloc.next(
            "dad",
            "That Marina lab serial number was the golden key! Judge Morales signed our emergency civil preservation order ten minutes ago, and {{seriesEasterEggs.autonomousTaxiBrand}}'s general counsel just released the raw 905-nanometer 3D LiDAR packet before their 72-hour rolling overwrite!",
            {
              stylePrompt: "Triumphant courtroom victory warmth, energetic baritone",
              speakingRate: 1.0,
              emotion: "determined",
            },
          ),
          alloc.next(
            "dad",
            "{{phoneFriends.bestFriends.friendB.firstName}} mirrored the encrypted capture drive straight to your guest-room forensic workbench. Go see who really walked out of {{hostClient.lastName}} House's alley in that blackout—and {{protagonist.firstName}}? Lock your bedroom door tonight.",
            {
              stylePrompt: "Proud father shifting into protective seriousness at the end",
              speakingRate: 0.96,
              emotion: "urgent",
            },
          ),
        ],
        autoAdvanceToNodeId: "dad_act3_hub",
      },
      dad_robotaxi_retention_lore: {
        nodeId: "dad_robotaxi_retention_lore",
        kind: "phone_call",
        lines: [
          alloc.next(
            "dad",
            "Under California Public Utilities Commission autonomous-carrier rules, pedestrian faces on RGB video blur automatically, and raw ring-buffer LiDAR overwrites after seventy-two hours unless preserved under litigation hold. Whoever staged that midnight break-in assumed fog made Steiner Street invisible—they forgot physics!",
            {
              stylePrompt: "Crisp legal-tech commentary, wry satisfaction",
              speakingRate: 0.97,
              emotion: "amused",
            },
          ),
        ],
        autoAdvanceToNodeId: "dad_act3_hub",
      },
      ...lidarHint.nodes,
    },
  },
  {
    treeId: "phone_dad_act4_5_shell_and_citadel",
    act: 5,
    era: "2026",
    zoneId: "zone_7c_brick_citadel_vault",
    primarySpeakerId: "dad",
    phoneContactId: "dad",
    entryNodeId: "dad_act5_hub",
    nodes: {
      dad_act5_hub: {
        nodeId: "dad_act5_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "dad",
            "{{protagonist.firstName}}, I'm right here on the line through the bay static—tell me what you need!",
            {
              stylePrompt: "Concerned father straining to hear through static, steady resolve",
              speakingRate: 1.0,
              emotion: "urgent",
            },
          ),
        ],
        choices: [
          {
            choiceId: "ask_shell_company_trace",
            text: "Did your corporate trace connect {{suspects.suspect_presidio.fullName}}'s shell vendor and {{suspects.suspect_palace.companyName}}'s Series B audit?",
            condition: {
              requiredFlags: ["arrived_alcatraz_midnight"],
              requiredClues: ["clue_presidio_bunker_embezzlement_audit"],
            },
            playerLine: alloc.next(
              "sleuth",
              "{{suspects.suspect_wharf.firstName}} brought me across the bay safely, Dad. Did you trace 'Pacific Rim Brass Conservation' from {{suspects.suspect_presidio.fullName}}'s audit file?",
              {
                stylePrompt: "Hushed, focused low voice echoing inside damp Civil War brickwork",
                speakingRate: 1.02,
                emotion: "determined",
                reverb: "citadel_flooded_masonry",
              },
            ),
            nextNodeId: "dad_shell_trace_reveal",
          },
          assayVaultHint.hubChoice,
          {
            choiceId: "ask_master_citadel_history",
            text: "Remind me why the U.S. Army buried an entire brick fortress underneath Alcatraz's cellhouse.",
            condition: {
              requiredFlags: ["arrived_alcatraz_midnight"],
            },
            nextNodeId: "dad_citadel_sovereignty_lore",
          },
          {
            choiceId: "dad_act5_sign_off",
            text: "Stay by the phone with the U.S. Marshals, Dad—I'm opening the Triad Vault now!",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      dad_shell_trace_reveal: {
        nodeId: "dad_shell_trace_reveal",
        kind: "phone_call",
        lines: [
          alloc.next(
            "dad",
            "Every penny! 'Pacific Rim Brass Conservation' is a Delaware shell controlled by {{suspects.suspect_presidio.fullName}} to cover $412,800 in looted Presidio endowment funds, and she already opened a Geneva bullion escrow behind {{suspects.suspect_palace.fullName}}'s back.",
            {
              stylePrompt: "Authoritative legal indictment, urgent warning",
              speakingRate: 1.0,
              emotion: "determined",
            },
          ),
          alloc.next(
            "dad",
            "Meanwhile, {{suspects.suspect_palace.companyName}}'s lead Series B auditors just notified federal regulators about faked benchmark demos. Both women are out of runway tonight—and I have the Coast Guard and U.S. Park Police inbound toward Alcatraz dock right now!",
            {
              stylePrompt: "Reassuring backup confirmation, steady urgent baritone",
              speakingRate: 1.01,
              emotion: "urgent",
            },
          ),
        ],
        autoAdvanceToNodeId: "dad_act5_hub",
      },
      dad_citadel_sovereignty_lore: {
        nodeId: "dad_citadel_sovereignty_lore",
        kind: "phone_call",
        lines: [
          alloc.next(
            "dad",
            "When the Army built the concrete penitentiary in 1909, tearing down the 1859 three-story brick Citadel cost too much—so they sliced off the top two floors and poured 'Broadway' right over the intact Civil War basement moat and casemates! Watch the tide cistern down there, sweetheart.",
            {
              stylePrompt: "Fascinated historical gravitas with a protective closing note",
              speakingRate: 0.97,
              emotion: "curious",
            },
          ),
        ],
        autoAdvanceToNodeId: "dad_act5_hub",
      },
      ...assayVaultHint.nodes,
    },
  },
];
