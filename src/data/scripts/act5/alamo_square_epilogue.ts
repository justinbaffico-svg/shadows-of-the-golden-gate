import type { DialogueTree } from "../../../contracts/index.js";

/**
 * Act V Part 3 — Full Sunny Alamo Square Epilogue (`zone_1a_parlor`, `timeOfDay: "day"`).
 *
 * Aligns with `src/data/story-dag.json` terminal node:
 * - `act5_epilogue_alamo_square`
 *   - `requiresFlags: ["solved_puzzle_13_assay_triad_vault"]`
 *   - `requiresClues: ["clue_alcatraz_triad_treasury_manifest"]`
 *   - `setsFlags: ["act5_epilogue_reached", "case_closed_golden_gate", "time_is_day"]`
 *   - `clearsFlags: ["time_is_night"]`
 */

export const ACT5_SUNNY_ALAMO_EPILOGUE_TREE: DialogueTree = {
  treeId: "tree_act5_sunny_alamo_epilogue",
  act: 5,
  era: "2026",
  zoneId: "zone_1a_parlor",
  primarySpeakerId: "client",
  entryNodeId: "epilogue_sunlit_parlor_reunion",
  nodes: {
    epilogue_sunlit_parlor_reunion: {
      nodeId: "epilogue_sunlit_parlor_reunion",
      kind: "exchange",
      onEnterEffects: {
        setFlags: ["time_is_day"],
        clearFlags: ["time_is_night"],
        sfxCue: "music_stem_01_fog_over_alamo",
      },
      lines: [
        {
          lineId: "act5_epilogue_001",
          speakerId: "client",
          text: "Look at the morning sun streaming through those stained-glass transoms, {{protagonist.firstName}}! For the first time all week, Karl the Fog has rolled clear back past the Golden Gate towers.",
          voiceMeta: {
            googleVoicePreset: "eleanor_client_patrician_alto",
            stylePrompt: "Warm, radiant relief back home in her sunlit Victorian parlor",
            speakingRate: 0.98,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueBefore: "music_stem_01_fog_over_alamo",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act5_epilogue_002",
          speakerId: "sleuth",
          text: "Welcome home from St. Mary's, {{hostClient.fullName}}. How's the sprained wrist holding up?",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Affectionate, sunlit morning warmth across the Eastlake parlor, gentle pause after her client's name before smiling into 'How's the sprained wrist holding up?'",
            speakingRate: 1.0,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act5_epilogue_003",
          speakerId: "client",
          text: "Mending twice as fast now that my great-grandfather Silas's 1864 Columbiad Sight—and all three rings of the Triad of the Gate—are resting safely before my eyes! Seeing {{throwbackProtagonist.fullName}}'s 1907 diary beside Silas's Alcatraz Citadel manifest brought tears to my eyes.",
          voiceMeta: {
            googleVoicePreset: "eleanor_client_patrician_alto",
            stylePrompt: "Deeply moved historian honoring a century-old family promise",
            speakingRate: 0.96,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: "epilogue_celebration_hub",
    },
    epilogue_celebration_hub: {
      nodeId: "epilogue_celebration_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act5_epilogue_004",
          speakerId: "client",
          text: "Half of San Francisco has been ringing our parlor bell or phoning since dawn to thank you, my dear. What would you like to catch up on before your flight home to {{protagonist.hometown}}?",
          voiceMeta: {
            googleVoicePreset: "eleanor_client_patrician_alto",
            stylePrompt: "Gracious, celebratory hostess pouring morning tea",
            speakingRate: 0.98,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "amused",
          },
        },
      ],
      choices: [
        {
          choiceId: "epilogue_fate_of_culprits_and_treasure",
          text: "What happens now to {{suspects.suspect_presidio.fullName}}, {{suspects.suspect_palace.fullName}}, and the 1859 Citadel collection?",
          playerLine: {
            lineId: "act5_epilogue_005",
            speakerId: "sleuth",
            text: "Any word from the U.S. Attorney's office on {{suspects.suspect_presidio.fullName}} and {{suspects.suspect_palace.fullName}}—and where the 1854 Gold Rush reserve will be displayed?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Interested, satisfied investigator following up on justice served",
              speakingRate: 1.0,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "epilogue_culprits_and_antiquities_fate",
        },
        {
          choiceId: "epilogue_check_wharf_cable_and_victorian_cast",
          text: "Check in with {{suspects.suspect_wharf.firstName}}, {{suspects.suspect_cable.firstName}}, and {{suspects.suspect_victorian.firstName}} here in the parlor.",
          playerLine: {
            lineId: "act5_epilogue_006",
            speakerId: "sleuth",
            text: "Looks like Fisherman's Wharf, the Cable Car Barn, and Alamo Square all declared a truce in your entryway!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Warm laugh greeting the cleared suspects",
              speakingRate: 1.01,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "amused",
            },
          },
          nextNodeId: "epilogue_cleared_suspects_reunion",
        },
        {
          choiceId: "epilogue_answer_speakerphone_friends",
          text: "Answer the ringing parlor speakerphone—it's {{phoneFriends.dad.firstName}}, {{phoneFriends.partner.firstName}}, {{phoneFriends.bestFriends.duoLabel}}, and {{phoneFriends.brotherDetectives.duoLabel}}!",
          playerLine: {
            lineId: "act5_epilogue_007",
            speakerId: "sleuth",
            text: "That vintage brass ringer hasn't stopped chiming—let's put the whole home team on speaker!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Delighted, beaming affection picking up the phone",
              speakingRate: 1.03,
              roomImpulseReverb: "victorian_wood_parlor",
              sfxCueBefore: "sfx_phone_ring_vintage",
              portraitEmotion: "amused",
            },
          },
          nextNodeId: "epilogue_phone_friends_celebration",
        },
        {
          choiceId: "epilogue_close_casebook_finale",
          text: "Step out to the sunlit bay window and close Case File #01.",
          playerLine: {
            lineId: "act5_epilogue_008",
            speakerId: "sleuth",
            text: "Thank you for trusting me with your family's history, {{hostClient.firstName}}. Time to write the final page in my casebook.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt:
                "Warm, unhurried detective sign-off, soft pause after her client's name before quiet pride on 'final page in my casebook'",
              speakingRate: 0.99,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "determined",
            },
          },
          isPoliteSignOff: true,
          effects: {
            setFlags: ["act5_epilogue_reached", "case_closed_golden_gate", "time_is_day"],
            clearFlags: ["time_is_night"],
            sfxCue: "sfx_notebook_pencil_jot",
          },
          nextNodeId: "epilogue_closing_casebook_monologue",
        },
      ],
    },
    epilogue_culprits_and_antiquities_fate: {
      nodeId: "epilogue_culprits_and_antiquities_fate",
      kind: "exchange",
      lines: [
        {
          lineId: "act5_epilogue_009",
          speakerId: "client",
          text: "Federal marshals arraigned {{suspects.suspect_presidio.fullName}} this morning on endowment embezzlement, burglary, and unlawful entry of the Alcatraz Citadel. And {{suspects.suspect_palace.companyName}}'s board froze every account the hour {{suspects.suspect_palace.fullName}}'s faked Series B benchmarks and voice-cloning logs hit the docket.",
          voiceMeta: {
            googleVoicePreset: "eleanor_client_patrician_alto",
            stylePrompt:
              "Crisp, dignified patrician finality—measured breath pause after 'Alcatraz Citadel.', quiet satisfaction on 'hit the docket'",
            speakingRate: 0.99,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act5_epilogue_010",
          speakerId: "client",
          text: "Best of all, the National Park Service is opening a permanent joint exhibit across Fort Point and Alcatraz—honoring both Colonel Silas {{hostClient.lastName}} and the brilliant 1907 electrical engineer who outfoxed a syndicate, {{throwbackProtagonist.fullName}}!",
          voiceMeta: {
            googleVoicePreset: "eleanor_client_patrician_alto",
            stylePrompt:
              "Glowing historical pride, warm pause at the dash before 'honoring both', lifting joyfully on the 1907 pioneer's name",
            speakingRate: 0.98,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "amused",
          },
        },
      ],
      autoAdvanceToNodeId: "epilogue_celebration_hub",
    },
    epilogue_cleared_suspects_reunion: {
      nodeId: "epilogue_cleared_suspects_reunion",
      kind: "exchange",
      lines: [
        {
          lineId: "act5_epilogue_011",
          speakerId: "suspect_wharf",
          text: "Brought hot Pier 43 sourdough boules for the whole house, {{protagonist.firstName}}. Coast Guard officially expunged every spoofed night citation against {{suspects.suspect_wharf.lastName}} Bay Shipping—and the Maritime Museum just hired my sister's crew to run the official Alcatraz Citadel history launch!",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Easygoing, genuinely grateful grin, weight of the family name finally lifted",
            speakingRate: 1.01,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueBefore: "sfx_sourdough_timer_ding",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act5_epilogue_012",
          speakerId: "suspect_cable",
          text: "And I spent six glorious hours at dawn yanking every last Silicon Valley camera board and LoRa wiretap out of the Wharf Penny Arcade! The 1907 Golden Gate Oracle runs on pure brass cams and grease again—just the way {{throwbackProtagonist.fullName}} and my grandma intended.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Hearty, gruff pride clinking a brass cable-car bell",
            speakingRate: 0.98,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueAfter: "sfx_cable_car_bell_double",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act5_epilogue_013",
          speakerId: "suspect_victorian",
          text: "Yes, well... {{hostClient.fullName}} has graciously agreed not to press charges over those salvaged moldings—provided I hand-craft a museum-grade beveled mahogany case here in the parlor pro bono. Do try not to set chowder bowls directly on the heart-pine dado!",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt: "Chastened, sheepish dignity reverting instantly to fussy woodworking pride",
            speakingRate: 1.03,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "flustered",
          },
        },
      ],
      autoAdvanceToNodeId: "epilogue_celebration_hub",
    },
    epilogue_phone_friends_celebration: {
      nodeId: "epilogue_phone_friends_celebration",
      kind: "phone_call",
      lines: [
        {
          lineId: "act5_epilogue_014",
          speakerId: "dad",
          text: "{{protagonist.firstName}}, I just saw the morning San Francisco wire! Only my daughter could turn a Victorian parlor break-in into a Civil War treasury recovery under Alcatraz. Come home in one piece—dinner's on me in {{protagonist.hometown}}.",
          voiceMeta: {
            googleVoicePreset: "carson_dad_warm_baritone",
            stylePrompt: "Warm, proud fatherly chuckle over parlor speakerphone",
            speakingRate: 0.97,
            roomImpulseReverb: "phone_speaker_filter",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act5_epilogue_015",
          speakerId: "partner",
          text: "Seriously—an 1861 Columbiad bore-sight, two 1907 Edison bipolar dynamos, AND a buried 1859 brick Citadel? Save every sketch in your notebook for me, {{protagonist.firstName}}!",
          voiceMeta: {
            googleVoicePreset: "nate_partner_easygoing_tenor",
            stylePrompt: "Affectionate, enthusiastic awe over speakerphone",
            speakingRate: 1.03,
            roomImpulseReverb: "phone_speaker_filter",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act5_epilogue_016",
          speakerId: "cousins_friend_a",
          text: "Forget engineering sketches—{{phoneFriends.bestFriends.friendB.firstName}} and I demand at least four {{seriesEasterEggs.collectibleSnack}}s in your carry-on!",
          voiceMeta: {
            googleVoicePreset: "bea_friend_bright_soprano",
            stylePrompt:
              "Bubbly, celebratory best-friend banter over speakerphone, playful mock-ultimatum pause after 'sketches—' and bright laugh on 'carry-on!'",
            speakingRate: 1.06,
            roomImpulseReverb: "phone_speaker_filter",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act5_epilogue_017",
          speakerId: "cousins_friend_b",
          text: "Speak for yourself, {{phoneFriends.bestFriends.friendA.firstName}}—I framed a screenshot of that 905-nanometer {{seriesEasterEggs.autonomousTaxiBrand}} LiDAR bust above my router!",
          voiceMeta: {
            googleVoicePreset: "frankie_friend_crisp_contralto",
            stylePrompt:
              "Wry, triumphant hardware-hacker grin cutting in warmly, crisp pause at the dash before proud emphasis on '905-nanometer'",
            speakingRate: 1.04,
            roomImpulseReverb: "phone_speaker_filter",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act5_epilogue_018",
          speakerId: "brother_a",
          text: "{{phoneFriends.brotherDetectives.brotherB}} and I owe you one too, {{protagonist.firstName}}—your terminal dump from the Palace just cracked three West Coast antiquities shell buyers we've been chasing since Seattle!",
          voiceMeta: {
            googleVoicePreset: "grant_brother_earnest_tenor",
            stylePrompt:
              "Earnest, upbeat fellow-detective gratitude over speakerphone, slight pause before 'your terminal dump' and energized lift on 'since Seattle!'",
            speakingRate: 1.02,
            roomImpulseReverb: "phone_speaker_filter",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act5_epilogue_019",
          speakerId: "brother_b",
          text: "Next time you're racing a midnight launch toward an island prison in pea-soup fog, though, maybe text us BEFORE you jump on the dock!",
          voiceMeta: {
            googleVoicePreset: "leo_brother_wry_baritone",
            stylePrompt:
              "Dry, teasing brotherly chuckle, deadpan pause after 'though,' and affectionate stress on 'BEFORE you jump on the dock!'",
            speakingRate: 1.01,
            roomImpulseReverb: "phone_speaker_filter",
            portraitEmotion: "amused",
          },
        },
      ],
      autoAdvanceToNodeId: "epilogue_celebration_hub",
    },
    epilogue_closing_casebook_monologue: {
      nodeId: "epilogue_closing_casebook_monologue",
      kind: "cinematic",
      lines: [
        {
          lineId: "act5_epilogue_020",
          speakerId: "sleuth",
          text: "San Francisco is a city built in layers—1854 Gold Rush brick beneath concrete cellblocks, 1907 brass clockwork ticking underneath Silicon Valley code, and fog that remembers every secret.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Warm, reflective detective casebook closing voiceover, gentle linger on 'layers' as distant cable-car bells chime outside",
            speakingRate: 0.96,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueBefore: "sfx_notebook_pencil_jot",
            sfxCueDuring: "sfx_cable_car_bell_single",
            portraitEmotion: "neutral",
          },
        },
        {
          lineId: "act5_epilogue_021",
          speakerId: "sleuth",
          text: "With {{suspects.suspect_presidio.fullName}} and {{suspects.suspect_palace.fullName}} in federal custody, {{suspects.suspect_wharf.fullName}}'s family name cleared, and {{throwbackProtagonist.fullName}}'s Triad of the Gate finally shining in the light, I can officially stamp {{meta.seriesLabel}}—{{meta.gameTitle}}—closed.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Confident, satisfied smile stamping a leather casebook shut",
            speakingRate: 0.98,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act5_epilogue_022",
          speakerId: "sleuth",
          text: "Well... right after I look at this curious postscript {{seriesEasterEggs.shippingCompany}} just forwarded from a lighthouse keeper up the Pacific coast. After all, the fog never stays gone for long.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Spark of irrepressible curiosity teasing the next mystery",
            speakingRate: 0.99,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueAfter: "foghorn_gg_south_tower",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};
