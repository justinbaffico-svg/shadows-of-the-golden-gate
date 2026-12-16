import type { DialogueTree } from "../../../contracts/index.js";
import { buildThreeTierHintChain, createPhoneLineAllocator } from "./helpers.js";

const alloc = createPhoneLineAllocator("brothers", "victorian_wood_parlor");

const snoopDanteBellHint = buildThreeTierHintChain({
  chainKey: "brothers_h26_dante_snoop",
  hubNodeId: "brothers_act4_hub",
  sleuthReverb: "wharf_pier_boardwalk",
  activeCondition: {
    requiredClues: ["clue_presidio_bunker_embezzlement_audit"],
    forbiddenFlags: ["snooped_dante_chandlery_office"],
  },
  solvedForbiddenFlags: ["snooped_dante_chandlery_office"],
  tier1ChoiceText: "[Hint] How can I slip into {{suspects.suspect_wharf.firstName}}'s Pier 43 chandlery office unseen?",
  tier1PlayerPrompt:
    "{{phoneFriends.brotherDetectives.duoLabel}}, Pier 43 is crawling with chowder tourists all afternoon—how do I get a clean look inside {{suspects.suspect_wharf.firstName}}'s locked chandlery?",
  tier1Lines: [
    alloc.next(
      "brother_a",
      "Rule one of waterfront surveillance, {{protagonist.firstName}}: never work a busy pier in daylight! Head back to your Victorian guest room first and wind that brass alarm clock forward to Gaslit Night.",
      {
        stylePrompt: "Earnest methodical older-brother detective advice",
        speakingRate: 1.01,
        emotion: "determined",
      },
    ),
    alloc.next(
      "brother_b",
      "Plus everything looks cooler in midnight fog anyway—just saying!",
      {
        stylePrompt: "Wry playful younger-brother quip over speakerphone",
        speakingRate: 1.05,
        emotion: "amused",
      },
    ),
  ],
  tier2Lines: [
    alloc.next(
      "brother_b",
      "Remember that leather-wrapped bronze fog-bell striker you spotted down by the underground rowboat slip beneath the cable sheaves? Harbor crews use Pier 43's bronze bell post to signal late-night deliveries!",
      {
        stylePrompt: "Street-smart covert snooping tip, upbeat energy",
        speakingRate: 1.03,
        emotion: "curious",
      },
    ),
  ],
  tier3Lines: [
    alloc.next(
      "brother_a",
      "Once it's night, strike the Pier 43 bronze fog-bell on the boardwalk to draw {{suspects.suspect_wharf.firstName}} out onto the outer slip—then duck down into the underground sheave vault and climb straight up the old Gold Rush tidal-slip trapdoor into his office!",
      {
        stylePrompt: "Crisp tactical coordination, clear step-by-step plan",
        speakingRate: 1.01,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const clipperSafeHint = buildThreeTierHintChain({
  chainKey: "brothers_p21_clipper_safe",
  hubNodeId: "brothers_act4_hub",
  activeCondition: {
    requiredFlags: ["solved_puzzle_19_ais_spoof_trace"],
    forbiddenFlags: ["solved_puzzle_21_clipper_safe"],
  },
  solvedForbiddenFlags: ["solved_puzzle_21_clipper_safe"],
  tier1ChoiceText: "[Hint] How do I crack the clipper-ship wall safe in {{suspects.suspect_wharf.firstName}}'s office?",
  tier1PlayerPrompt:
    "I found a brass wall safe behind the 1851 clipper Flying Cloud painting in {{suspects.suspect_wharf.firstName}}'s office—how do ship's watch bells turn into dial numbers?",
  tier1Lines: [
    alloc.next(
      "brother_a",
      "Check the framed 1851 Flying Cloud harbor log right behind that painting, {{protagonist.firstName}}—and compare it against the engraved rim of the {{seriesEasterEggs.collectibleToken}} you won from {{suspects.suspect_cable.firstName}}!",
      {
        stylePrompt: "Earnest sharp-eyed clue synthesis",
        speakingRate: 1.01,
        emotion: "curious",
      },
    ),
  ],
  tier2Lines: [
    alloc.next(
      "brother_b",
      "Old Gold Rush mariners split the day into four-hour watches, striking one bell every thirty minutes! On that 24-hour brass dial numbered zero through twenty-three, add half an hour per bell to each watch's starting hour, follow the Port-Left and Starboard-Right directions, and seat each tumbler!",
      {
        stylePrompt: "Brisk clever nautical-watch math breakdown with wry confidence",
        speakingRate: 1.03,
        emotion: "amused",
      },
    ),
  ],
  tier3Lines: [
    alloc.next(
      "brother_a",
      "Translate all three Flying Cloud watch-log entries in order: spin Port-Left to 3 (Six Bells of the Middle Watch, 00:00 plus three hours), Starboard-Right to 10 (Four Bells of the Forenoon Watch, 08:00 plus two hours), and Port-Left to 22 (Four Bells of the First Watch, 20:00 plus two hours), seating the tumbler after each stop!",
      {
        stylePrompt: "Decisive clear safe-cracking sequence",
        speakingRate: 1.01,
        emotion: "determined",
        sfxAfter: "sfx_notebook_pencil_jot",
      },
    ),
  ],
  alloc,
});

const midnightRadarHint = buildThreeTierHintChain({
  chainKey: "brothers_p24_radar",
  hubNodeId: "brothers_act5_hub",
  sleuthReverb: "coastal_open_air_fog",
  activeCondition: {
    requiredFlags: ["dante_allied_for_alcatraz"],
    forbiddenFlags: ["solved_puzzle_24_midnight_radar"],
  },
  solvedForbiddenFlags: ["solved_puzzle_24_midnight_radar"],
  tier1ChoiceText: "[Hint] How do I steer {{suspects.suspect_wharf.firstName}}'s launch through the bay current to Alcatraz?",
  tier1PlayerPrompt:
    "Pea-soup fog across the channel and a cross-bay current—what's the trick to keeping this launch off the Alcatraz shoals on CRT radar?",
  tier1Lines: [
    alloc.next(
      "brother_b",
      "Don't point your bow straight north at the green bell-buoy blips, {{protagonist.firstName}}! Check the EAST SET readout on your radar—that eastward tidal drift will push your hull sideways toward the eastern patrol sweep and shoals unless you crab west into the set!",
      {
        stylePrompt: "Urgent energetic boat-handling advice over marine static",
        speakingRate: 1.04,
        emotion: "urgent",
      },
    ),
  ],
  tier2Lines: [
    alloc.next(
      "brother_a",
      "Keep brisk forward headway instead of dawdling—at low speed the eastward drift shoves you off the center channel! Angle your helm slightly port-west so your true ground track threads cleanly north between the western searchlight arc and the eastern patrol sweep.",
      {
        stylePrompt: "Disciplined tactical caution, crisp tenor",
        speakingRate: 1.02,
        emotion: "determined",
      },
    ),
  ],
  tier3Lines: [
    alloc.next(
      "brother_b",
      "Push up to Throttle 4 and crab Port -10 degrees west (two five-degree clicks to port) to cancel the eastward tidal set, holding the center lane straight north through Bell Buoys B1, B2, and B3 right into the Alcatraz Powerhouse Service Dock!",
      {
        stylePrompt: "Thrilled covert-ops confidence cheering her onto the island",
        speakingRate: 1.03,
        emotion: "determined",
        sfxAfter: "sfx_radar_crt_ping",
      },
    ),
  ],
  alloc,
});

/**
 * Phone Lifeline Trees for {{phoneFriends.brotherDetectives.duoLabel}} (`phoneContactId: "brothers"`).
 */
export const BROTHERS_PHONE_TREES: readonly DialogueTree[] = [
  {
    treeId: "phone_brothers_act1_2_smuggling_file",
    act: 2,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    primarySpeakerId: "brother_a",
    phoneContactId: "brothers",
    entryNodeId: "brothers_act2_greeting",
    nodes: {
      brothers_act2_greeting: {
        nodeId: "brothers_act2_greeting",
        kind: "phone_call",
        lines: [
          alloc.next(
            "brother_b",
            "{{protagonist.firstName}}! Quick, settle a bet before {{phoneFriends.brotherDetectives.brotherA}} pulls rank—if we fly out to San Francisco, is Dungeness crab cioppino better than sourdough clam chowder?",
            {
              stylePrompt: "Wry spirited baritone brother jumping onto speakerphone first",
              speakingRate: 1.05,
              emotion: "amused",
              sfxBefore: "sfx_phone_ring_vintage",
            },
          ),
          alloc.next(
            "brother_a",
            "Hand me the phone! Sorry about {{phoneFriends.brotherDetectives.brotherB}}, {{protagonist.firstName}}—we've been staked out in a coastal customs warehouse since dawn tracking West Coast antiquities fences. Tell us you didn't stumble into the old San Francisco harbor syndicates!",
            {
              stylePrompt: "Earnest responsible older brother taking the phone, warm camaraderie",
              speakingRate: 1.01,
              emotion: "curious",
            },
          ),
        ],
        autoAdvanceToNodeId: "brothers_act2_hub",
      },
      brothers_act2_hub: {
        nodeId: "brothers_act2_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "brother_a",
            "We've got thirty years of Pacific maritime smuggling files open right in front of us—whose name popped up?",
            {
              stylePrompt: "Focused detective colleague ready to share intel",
              speakingRate: 1.0,
              emotion: "determined",
            },
          ),
        ],
        choices: [
          {
            choiceId: "ask_castellano_cufflink_check",
            text: "What do your smuggling files say about {{suspects.suspect_wharf.fullName}} and a 1998 {{suspects.suspect_wharf.lastName}} cufflink?",
            condition: {
              requiredClues: ["clue_trident_cufflink_crest"],
            },
            playerLine: alloc.next(
              "sleuth",
              "Someone left a sterling silver 1998 {{suspects.suspect_wharf.lastName}} Bay Shipping cufflink beside {{hostClient.fullName}}'s smashed Civil War case—is {{suspects.suspect_wharf.firstName}} back in the family smuggling business?",
              {
                stylePrompt: "Comparing physical crime-scene evidence with fellow detectives",
                speakingRate: 1.01,
                emotion: "curious",
              },
            ),
            nextNodeId: "brothers_cufflink_skepticism",
          },
          {
            choiceId: "ask_west_coast_bullion_fences",
            text: "Have you heard any chatter on the antiquities black market about 1854 Gold Rush ingots?",
            nextNodeId: "brothers_antiquities_chatter",
          },
          {
            choiceId: "brothers_act2_sign_off",
            text: "Stay safe on stakeout, you two—and cioppino wins by a nose!",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      brothers_cufflink_skepticism: {
        nodeId: "brothers_cufflink_skepticism",
        kind: "phone_call",
        lines: [
          alloc.next(
            "brother_a",
            "Hold on—that smells way too neat. Old-timers in the {{suspects.suspect_wharf.lastName}} clan ran Prohibition launches in the 1930s, sure, and an uncle caught a Coast Guard fine five years back.",
            {
              stylePrompt: "Thoughtful skeptical analysis of an obvious frame-up",
              speakingRate: 1.0,
              emotion: "suspicious",
            },
          ),
          alloc.next(
            "brother_b",
            "Yeah, and ever since {{suspects.suspect_wharf.fullName}} took over Pier 43, he's been audited sideways trying to go 100% legit! Plus, our North Beach pawn index shows at least nine pairs of those 1998 jubilee cufflinks sold over the counter on Columbus Avenue—anybody with three hundred bucks could buy one to plant at a crime scene!",
            {
              stylePrompt: "Sharp streetwise observation, lively baritone",
              speakingRate: 1.03,
              emotion: "determined",
            },
          ),
        ],
        autoAdvanceToNodeId: "brothers_act2_hub",
      },
      brothers_antiquities_chatter: {
        nodeId: "brothers_antiquities_chatter",
        kind: "phone_call",
        lines: [
          alloc.next(
            "brother_a",
            "Funny you ask! Three days ago our customs contact flagged an encrypted broker handle—'FERRYMAN-SF'—shopping uncirculated 1854 San Francisco Assay Office octagonal $50 gold slugs to a private free-port vault in Geneva!",
            {
              stylePrompt: "Excited investigative breakthrough connecting cases",
              speakingRate: 1.02,
              emotion: "urgent",
            },
          ),
          alloc.next(
            "brother_b",
            "Whoever 'Ferryman' is, they aren't a rusty Wharf dock boss—they speak fluent museum provenance and offshore wire compliance. Watch your back around the white-collar crowd, {{protagonist.firstName}}!",
            {
              stylePrompt: "Serious protective warning beneath wry charm",
              speakingRate: 1.01,
              emotion: "suspicious",
            },
          ),
        ],
        autoAdvanceToNodeId: "brothers_act2_hub",
      },
    },
  },
  {
    treeId: "phone_brothers_act3_4_syndicate_and_snoop",
    act: 4,
    era: "2026",
    zoneId: "zone_1c_guest_bedroom",
    primarySpeakerId: "brother_a",
    phoneContactId: "brothers",
    entryNodeId: "brothers_act4_hub",
    nodes: {
      brothers_act4_hub: {
        nodeId: "brothers_act4_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "brother_a",
            "We've got the 1907 harbor inquest archives and Pier 43 charts open right here, {{protagonist.firstName}}—what angle are we checking next?",
            {
              stylePrompt: "Eager late-night case collaboration over speakerphone, crisp focused tenor",
              speakingRate: 1.02,
              emotion: "determined",
            },
          ),
        ],
        choices: [
          {
            choiceId: "ask_castellano_bellamy_feud",
            text: "Give me the full history on the {{suspects.suspect_wharf.lastName}}–{{suspects.suspect_palace.lastName}} waterfront rivalry!",
            condition: {
              requiredClues: ["clue_presidio_bunker_embezzlement_audit"],
            },
            playerLine: alloc.next(
              "sleuth",
              "How do {{suspects.suspect_wharf.fullName}}'s family at Fisherman's Wharf and {{suspects.suspect_palace.fullName}}'s Pacific Heights dynasty connect back to 1907?",
              {
                stylePrompt: "Connecting 1907 syndicate history to 2026 suspects",
                speakingRate: 1.01,
                emotion: "curious",
              },
            ),
            nextNodeId: "brothers_feud_dossier",
          },
          {
            choiceId: "ask_master_barbary_coast_lore",
            text: "Tell me about 1851 Clipper ships and those old Barbary Coast pier trapdoors.",
            condition: {
              sleuthMode: "master",
            },
            nextNodeId: "brothers_master_clipper_lore",
          },
          snoopDanteBellHint.hubChoice,
          clipperSafeHint.hubChoice,
          {
            choiceId: "brothers_act4_sign_off",
            text: "Huge help, {{phoneFriends.brotherDetectives.duoLabel}}—time for a little Pier 43 night recon!",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      brothers_feud_dossier: {
        nodeId: "brothers_feud_dossier",
        kind: "phone_call",
        lines: [
          alloc.next(
            "brother_a",
            "Back in 1907, the 'Barbary Ring' that cornered {{throwbackProtagonist.fullName}} at the Cliff House was bankrolled by two partners: a Pacific Mail lighterage baron named {{suspects.suspect_palace.lastName}} and a North Beach tug captain named {{suspects.suspect_wharf.lastName}}.",
            {
              stylePrompt: "Gripping historical crime-family exposition, crisp tenor",
              speakingRate: 1.0,
              emotion: "determined",
            },
          ),
          alloc.next(
            "brother_b",
            "When the Cliff House burned empty-handed, the {{suspects.suspect_palace.lastName}} branch testified against the dockworkers, laundered their fortune up into Pacific Heights society, and left the {{suspects.suspect_wharf.lastName}}s holding the smuggling rap for a hundred years! Before you write {{suspects.suspect_wharf.firstName}} off, check Pier 43's night dispatch records yourself—someone with a long memory might be recycling an old family scapegoat.",
            {
              stylePrompt: "Indignant street-smart insight connecting the 1907 double-cross to Pier 43",
              speakingRate: 1.03,
              emotion: "suspicious",
              sfxAfter: "sfx_notebook_pencil_jot",
            },
          ),
        ],
        autoAdvanceToNodeId: "brothers_act4_hub",
      },
      brothers_master_clipper_lore: {
        nodeId: "brothers_master_clipper_lore",
        kind: "phone_call",
        lines: [
          alloc.next(
            "brother_a",
            "In 1851, the Flying Cloud's celebrated Marblehead navigator guided the extreme clipper around freezing Cape Horn from New York to San Francisco in 89 days and 8 hours—a sailing record that stood for over a century! Half the old Wharf families still toast her chartwork whenever the fog rolls in.",
            {
              stylePrompt: "Warm, spirited maritime storytelling with genuine awe for Cape Horn seamanship",
              speakingRate: 1.0,
              emotion: "amused",
            },
          ),
        ],
        autoAdvanceToNodeId: "brothers_act4_hub",
      },
      ...snoopDanteBellHint.nodes,
      ...clipperSafeHint.nodes,
    },
  },
  {
    treeId: "phone_brothers_act5_alcatraz_tactics",
    act: 5,
    era: "2026",
    zoneId: "zone_3b_pier43_boardwalk",
    primarySpeakerId: "brother_b",
    phoneContactId: "brothers",
    entryNodeId: "brothers_act5_hub",
    nodes: {
      brothers_act5_hub: {
        nodeId: "brothers_act5_hub",
        kind: "hub",
        lines: [
          alloc.next(
            "brother_b",
            "We're monitoring the bay channel feeds from shore, {{protagonist.firstName}}—what do you need before you hit the Rock?",
            {
              stylePrompt: "Protective covert-ops excitement over boat engine hum, alert baritone",
              speakingRate: 1.04,
              emotion: "urgent",
            },
          ),
        ],
        choices: [
          {
            choiceId: "ask_ferryman_double_cross_wire",
            text: "Any final movement on that 'FERRYMAN-SF' Geneva bullion wire?",
            condition: {
              requiredFlags: ["act5_started"],
            },
            playerLine: alloc.next(
              "sleuth",
              "They snatched the Sentinel Ring at the Palace rotunda and bolted for Alcatraz! Did 'Ferryman' ping that Geneva account tonight?",
              {
                stylePrompt: "Urgent dockside check before casting off",
                speakingRate: 1.04,
                emotion: "urgent",
                reverb: "wharf_pier_boardwalk",
              },
            ),
            nextNodeId: "brothers_double_cross_warning",
          },
          midnightRadarHint.hubChoice,
          {
            choiceId: "ask_master_alcatraz_currents",
            text: "How rough are the midnight tidal currents around Alcatraz Island?",
            condition: {
              requiredFlags: ["act5_started"],
            },
            nextNodeId: "brothers_alcatraz_current_lore",
          },
          {
            choiceId: "brothers_act5_sign_off",
            text: "Wish us luck, boys—casting off from Pier 43 right now!",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      brothers_double_cross_warning: {
        nodeId: "brothers_double_cross_warning",
        kind: "phone_call",
        lines: [
          alloc.next(
            "brother_a",
            "Listen closely, {{protagonist.firstName}}: 'FERRYMAN-SF' just locked in a solo courier pickup for 1:00 AM—with zero escrow wired to {{suspects.suspect_palace.companyName}}! Whatever pact {{suspects.suspect_presidio.fullName}} and {{suspects.suspect_palace.fullName}} struck for tonight, those wire instructions don't split two ways—watch your back out on that island!",
            {
              stylePrompt: "Urgent tactical warning from an experienced investigator, earnest gravity on 'solo courier pickup'",
              speakingRate: 1.03,
              emotion: "urgent",
            },
          ),
        ],
        autoAdvanceToNodeId: "brothers_act5_hub",
      },
      brothers_alcatraz_current_lore: {
        nodeId: "brothers_alcatraz_current_lore",
        kind: "phone_call",
        lines: [
          alloc.next(
            "brother_b",
            "Fifty-two-degree water and strong currents kept prisoners on the Rock about as well as steel bars. Tonight the scope reads EAST SET. Trust your radar pings and {{suspects.suspect_wharf.firstName}}'s bell-buoy chart.",
            {
              stylePrompt: "Gritty maritime respect, encouraging baritone",
              speakingRate: 1.01,
              emotion: "determined",
            },
          ),
        ],
        autoAdvanceToNodeId: "brothers_act5_hub",
      },
      ...midnightRadarHint.nodes,
    },
  },
];
