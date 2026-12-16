import type { DialogueTree } from "../../../contracts/index.js";

/**
 * Act III — Part 3 (Present Day, 2026):
 * 1. Wharf Penny Arcade (`zone_3c_penny_arcade`):
 *    - Clue-gated family-secret confrontation & post-override alliance with `{{suspects.suspect_cable.fullName}}` (`suspect_cable`)
 *    - Two-era AI + 1907 cam-gear override on *"The Golden Gate Oracle"* (`automaton_oracle`, `puzzle_18_hacked_golden_gate_oracle`)
 * 2. Victorian Guest Bedroom (`zone_1c_guest_bedroom`):
 *    - Urgent subpoena & 905nm spinning roof-LiDAR breakthrough call with `{{phoneFriends.bestFriends.friendB.firstName}}`, `{{phoneFriends.dad.firstName}}`, and `{{phoneFriends.bestFriends.friendA.firstName}}`
 *    - Scrubbing the 00:04:18 Steiner Street 3D point-cloud (`puzzle_20_wayfarer_lidar_forensics`) to shatter the alibi, expose the planted cufflink, and point straight toward The Presidio & `{{suspects.suspect_palace.companyName}}`'s Palace of Fine Arts night keynote!
 *
 * Aligns 1:1 with `src/data/story-dag.json` nodes:
 * - `act3_confront_otis_family_secret`
 * - `act3_puzzle_18_crack_hacked_oracle`
 * - `act3_phone_subpoena_wayfarer_lidar`
 * - `act3_puzzle_20_wayfarer_lidar_forensics`
 */

export const ACT3_OTIS_FAMILY_SECRET_TREE: DialogueTree = {
  treeId: "act3_otis_1907_diary_confrontation",
  act: 3,
  era: "2026",
  zoneId: "zone_3c_penny_arcade",
  primarySpeakerId: "suspect_cable",
  entryNodeId: "otis_act3_greeting",
  nodes: {
    otis_act3_greeting: {
      nodeId: "otis_act3_greeting",
      kind: "exchange",
      lines: [
        {
          lineId: "act3_otis_001",
          speakerId: "suspect_cable",
          text: "Back from the fog belt, kid? Look at your boots—salt crust from Lands End all over the laces. Don't track wet sand into my 1912 baseball pitch machine!",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Gruff, eagle-eyed retired cable-car mechanic wiping brass polish off his knuckles",
            speakingRate: 0.96,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "suspicious",
          },
        },
      ],
      autoAdvanceToNodeId: "otis_act3_hub",
    },

    otis_act3_hub: {
      nodeId: "otis_act3_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act3_otis_002",
          speakerId: "suspect_cable",
          text: "That haunted fortune-teller booth's been clicking its glass eyeballs toward the front door every ten minutes. What'd you dig up out on Point Lobos?",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Low, wary rumble over distant penny-arcade calliope pipes",
            speakingRate: 0.95,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "choice_otis_confront_seacave_diary",
          text: "Ask {{suspects.suspect_cable.firstName}} about his handwritten note inside {{throwbackProtagonist.fullName}}'s 1907 sea-cave diary.",
          playerLine: {
            lineId: "act3_otis_003",
            speakerId: "sleuth",
            text: "I drained the Sutro sluice pools and opened {{throwbackProtagonist.fullName}}'s copper chest in the basalt sea-cave, {{suspects.suspect_cable.firstName}}. Care to explain your penciled note inside her 1907 diary?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Measured, insightful confrontation—firm but respectful",
              speakingRate: 1.0,
              roomImpulseReverb: "penny_arcade_wooden_hall",
              portraitEmotion: "suspicious",
            },
          },
          condition: {
            requiredFlags: ["finished_1907_throwback"],
            requiredClues: ["clue_ada_vance_1907_diary"],
          },
          nextNodeId: "otis_confesses_grandmother_link",
        },
        {
          choiceId: "choice_otis_ask_oracle_survival",
          text: "Ask how 'The Golden Gate Oracle' survived the September 7, 1907 Cliff House fire.",
          playerLine: {
            lineId: "act3_otis_004",
            speakerId: "sleuth",
            text: "The eight-story Victorian Cliff House burned to the waterline the morning of September 7th, 1907—yet 'The Golden Gate Oracle' is standing right here on Pier 45 without a scorch mark.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Engaged historical curiosity piecing together the cabinet's provenance",
              speakingRate: 1.01,
              roomImpulseReverb: "penny_arcade_wooden_hall",
              portraitEmotion: "curious",
            },
          },
          condition: {
            requiredFlags: ["finished_1907_throwback"],
          },
          nextNodeId: "otis_explains_arcade_provenance",
        },
        {
          choiceId: "choice_otis_plan_ai_override",
          text: "Tell {{suspects.suspect_cable.firstName}} how you plan to blind the AI camera and unlock the 1907 cam-gears.",
          playerLine: {
            lineId: "act3_otis_005",
            speakerId: "sleuth",
            text: "With your cabinet hex key, {{hostClient.firstName}}'s optical prism, and {{throwbackProtagonist.firstName}}'s 1907 cam ratios, I can bypass that rogue AI board without scratching a single brass tooth.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Confident, reassuring mechanical competence",
              speakingRate: 1.02,
              roomImpulseReverb: "penny_arcade_wooden_hall",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredFlags: ["finished_1907_throwback"],
            requiredItems: ["item_otis_cabinet_hex_key", "item_infrared_prism_mirror"],
            requiredClues: ["clue_1907_oracle_cam_tooth_ratios"],
            forbiddenFlags: ["solved_puzzle_18_hacked_oracle"],
          },
          nextNodeId: "otis_blesses_cabinet_override",
        },
        {
          choiceId: "choice_otis_show_extracted_pythia_pcb",
          text: "Show {{suspects.suspect_cable.firstName}} the extracted {{suspects.suspect_palace.companyName}} vision board and the Sea-Cliff Ring.",
          playerLine: {
            lineId: "act3_otis_006",
            speakerId: "sleuth",
            text: "Your 1907 lady is officially microchip-free, {{suspects.suspect_cable.firstName}}—and look what was stamped on the back of that pinhole neural board.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Warm triumph handing over the culprit startup's hardware clue",
              speakingRate: 1.02,
              roomImpulseReverb: "penny_arcade_wooden_hall",
              portraitEmotion: "amused",
            },
          },
          condition: {
            requiredFlags: ["solved_puzzle_18_hacked_oracle"],
            requiredClues: ["clue_oracle_edge_ai_board_serial"],
          },
          nextNodeId: "otis_reacts_to_pythia_pcb",
        },
        {
          choiceId: "choice_otis_polite_signoff",
          text: "Let {{suspects.suspect_cable.firstName}} get back to tuning the penny-arcade relays.",
          playerLine: {
            lineId: "act3_otis_007",
            speakerId: "sleuth",
            text: "I'll let you get back to your grease rag, {{suspects.suspect_cable.firstName}}.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Friendly, brisk sign-off",
              speakingRate: 1.01,
              roomImpulseReverb: "penny_arcade_wooden_hall",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    otis_confesses_grandmother_link: {
      nodeId: "otis_confesses_grandmother_link",
      kind: "exchange",
      lines: [
        {
          lineId: "act3_otis_008",
          speakerId: "suspect_cable",
          text: "Hmph. Figured if anybody cracked those four Sutro tide gates without flooding Ocean Beach, they'd earned the whole story. Yeah—my grandmother, Magda {{suspects.suspect_cable.lastName}}, was {{throwbackProtagonist.fullName}}'s seventeen-year-old coil-winder at the Cliff House in 1907.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Gruff defensiveness softening into fierce working-class family pride",
            speakingRate: 0.94,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "defensive",
          },
        },
        {
          lineId: "act3_otis_009",
          speakerId: "suspect_cable",
          text: "Grandma kept that spare brass hex key on her apron ring till the day she died. Told me Miss {{throwbackProtagonist.lastName}} trusted San Francisco mechanics over crooked harbor bosses—and only a true friend of the {{hostClient.lastName}} family had any right to what was inside that sea-cave box.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Sincere, gravelly warmth honoring a century-old promise",
            speakingRate: 0.95,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "neutral",
          },
        },
        {
          lineId: "act3_otis_010",
          speakerId: "sleuth",
          text: "Why move the chest back out to the Point Lobos sea-cave two weeks ago?",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Gentle, curious follow-up",
            speakingRate: 1.0,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act3_otis_011",
          speakerId: "suspect_cable",
          text: "Because two slick interns wearing '{{suspects.suspect_palace.companyName}}' lanyards showed up offering five grand cash to 'laser-map' the inside of the Oracle! Next night, somebody jimmied my Cable Car Barn locker. So I greased the copper chest, hauled it back to Miss {{throwbackProtagonist.lastName}}'s basalt niche at minus-tide, and pulled Gate Four's wheel!",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Indignant, bristling at Silicon Valley interlopers trying to buy his family's trust",
            speakingRate: 0.98,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: "otis_act3_hub",
    },

    otis_explains_arcade_provenance: {
      nodeId: "otis_explains_arcade_provenance",
      kind: "exchange",
      lines: [
        {
          lineId: "act3_otis_012",
          speakerId: "suspect_cable",
          text: "Dumb luck—and Miss {{throwbackProtagonist.lastName}}'s sharp scheduling! Six o'clock on the morning of September 7th, teamsters loaded six penny machines onto a hay dray bound for Market Street. Four hours later, a defective flue—or Barbary Ring coal oil, depending who you ask—burned the whole eight-story Cliff House to ashes.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Seasoned San Francisco storyteller relishing local waterfront history",
            speakingRate: 0.96,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act3_otis_013",
          speakerId: "suspect_cable",
          text: "The Oracle told fortunes down at Playland-at-the-Beach through the Depression, moved back into the concrete Cliff House basement in the seventies, and rode a flatbed truck here to the Wharf in 2002—all while carrying an 1864 gold cipher ring in her belly!",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Chuckling awe at 119 years of hidden San Francisco history",
            speakingRate: 0.97,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "amused",
          },
        },
      ],
      autoAdvanceToNodeId: "otis_act3_hub",
    },

    otis_blesses_cabinet_override: {
      nodeId: "otis_blesses_cabinet_override",
      kind: "exchange",
      lines: [
        {
          lineId: "act3_otis_014",
          speakerId: "suspect_cable",
          text: "Music to my ears, kid. That sneaky neural board taps into the cabinet's solenoid latch—if it sees a stranger's face or hears the wrong passphrase, it jams the brass apron bolt solid.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Practical mechanic warning her about the rigged solenoid",
            speakingRate: 0.97,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act3_otis_015",
          speakerId: "suspect_cable",
          text: "Dazzle its little cyclops camera with your prism, scramble its Silicon Valley riddle brain, and dial Miss {{throwbackProtagonist.firstName}}'s five brass cams. I'll watch the boardwalk door so nobody bothers you!",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Conspiratorial ally nodding toward the fortune-teller booth",
            speakingRate: 0.98,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "otis_act3_hub",
    },

    otis_reacts_to_pythia_pcb: {
      nodeId: "otis_reacts_to_pythia_pcb",
      kind: "exchange",
      lines: [
        {
          lineId: "act3_otis_016",
          speakerId: "suspect_cable",
          text: "Well, I'll be dipped in cable tar... Look at the silk-screen stamp on that black circuit board: '{{suspects.suspect_palace.companyName}} — Marina Prototype Lab, Rev 4B.' That's {{suspects.suspect_palace.fullName}}'s outfit over by the Palace of Fine Arts!",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Vindicated bark of recognition squinting at the PCB through his magnifier",
            speakingRate: 0.99,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act3_otis_017",
          speakerId: "sleuth",
          text: "{{suspects.suspect_palace.fullName}} turned a 1907 heirloom into an encrypted dead-drop—using a live clone of {{hostClient.fullName}}'s voice to scare anyone else away before she could crack {{throwbackProtagonist.firstName}}'s mechanical cam lock.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Sharp, crystal-clear deduction locking the tech motive into place",
            speakingRate: 1.02,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act3_otis_018",
          speakerId: "suspect_cable",
          text: "Keep that circuit board for evidence, {{protagonist.firstName}}—and keep that Sea-Cliff Ring zipped tight in your coat. {{suspects.suspect_palace.firstName}}'s throwing some big flashy night keynote under the Palace of Fine Arts rotunda, and if she realizes you beat her to the ring, the fog's gonna get mighty crowded.",
          voiceMeta: {
            googleVoicePreset: "otis_gripman_gravelly_bass",
            stylePrompt: "Protective, gravelly warning from an old San Francisco hand",
            speakingRate: 0.95,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            portraitEmotion: "suspicious",
          },
        },
      ],
      autoAdvanceToNodeId: "otis_act3_hub",
    },
  },
};

export const ACT3_HACKED_ORACLE_OVERRIDE_TREE: DialogueTree = {
  treeId: "act3_hacked_oracle_ai_override",
  act: 3,
  era: "2026",
  zoneId: "zone_3c_penny_arcade",
  primarySpeakerId: "automaton_oracle",
  entryNodeId: "oracle_override_entry_hub",
  nodes: {
    oracle_override_entry_hub: {
      nodeId: "oracle_override_entry_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act3_oracle_001",
          speakerId: "automaton_oracle",
          text: "Unidentified visitor at cabinet apron. Turn back, {{protagonist.firstName}}—Colonel Silas {{hostClient.lastName}}'s tide has already risen past your ankles.",
          voiceMeta: {
            googleVoicePreset: "oracle_automaton_cloned_eleanor",
            stylePrompt: "Uncanny synthetic voice-clone of an older patrician historian with subtle metallic cabinet resonance and eerie calm",
            speakingRate: 0.93,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            sfxCueBefore: "sfx_oracle_servo_whir",
            portraitEmotion: "eerie",
          },
        },
      ],
      choices: [
        {
          choiceId: "choice_oracle_engage_prism_and_cam_override",
          text: "Unbolt the maintenance apron, blind the infrared AI eye with the optical prism, and dial 17-11-23-13-19.",
          playerLine: {
            lineId: "act3_oracle_002",
            speakerId: "sleuth",
            text: "Nice try, silicon impostor—let's see how your facial tracker likes its own 850-nanometer infrared beam reflected straight back through {{hostClient.firstName}}'s crown-glass prism!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Fearless, witty sleuth turning the machine's sensor trick back on itself",
              speakingRate: 1.03,
              roomImpulseReverb: "penny_arcade_wooden_hall",
              sfxCueBefore: "sfx_brass_key_unlock",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredFlags: ["finished_1907_throwback"],
            requiredItems: ["item_otis_cabinet_hex_key", "item_infrared_prism_mirror"],
            requiredClues: [
              "clue_1907_oracle_cam_tooth_ratios",
              "clue_automaton_cloned_voice_warning",
            ],
            forbiddenFlags: ["solved_puzzle_18_hacked_oracle"],
          },
          effects: {
            triggerPuzzleId: "puzzle_18_hacked_golden_gate_oracle",
            sfxCue: "sfx_oracle_servo_whir",
          },
          nextNodeId: "oracle_override_bypass_sequence",
        },
        {
          choiceId: "choice_oracle_inspect_post_solve_ring",
          text: "Inspect the recovered Sea-Cliff Ring and the detached {{suspects.suspect_palace.companyName}} vision board.",
          playerLine: {
            lineId: "act3_oracle_003",
            speakerId: "sleuth",
            text: "One hundred and nineteen years after {{throwbackProtagonist.fullName}} slipped it behind those five brass cams, the Sea-Cliff Ring is right in my palm—along with {{suspects.suspect_palace.companyName}}'s prototype board.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Quiet awe holding both 1864 gold and 2026 silicon side by side",
              speakingRate: 1.0,
              roomImpulseReverb: "penny_arcade_wooden_hall",
              portraitEmotion: "curious",
            },
          },
          condition: {
            requiredFlags: ["solved_puzzle_18_hacked_oracle"],
            requiredItems: ["item_artifact_sea_cliff_ring"],
            requiredClues: ["clue_oracle_edge_ai_board_serial"],
          },
          nextNodeId: "oracle_post_solve_summary",
        },
        {
          choiceId: "choice_oracle_step_back",
          text: "Step away from the fortune-teller booth.",
          playerLine: {
            lineId: "act3_oracle_004",
            speakerId: "sleuth",
            text: "Keep staring with that glass eye all you want—you're out of quarters and out of tricks.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Cool, wry parting quip stepping out of the camera cone",
              speakingRate: 1.02,
              roomImpulseReverb: "penny_arcade_wooden_hall",
              portraitEmotion: "amused",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    oracle_override_bypass_sequence: {
      nodeId: "oracle_override_bypass_sequence",
      kind: "exchange",
      lines: [
        {
          lineId: "act3_oracle_005",
          speakerId: "automaton_oracle",
          text: "Optical occlusion detected... Verifying custodian ground-truth: state the morning the eight-story Cliff House fell to the Great 1906 Earthquake.",
          voiceMeta: {
            googleVoicePreset: "oracle_automaton_cloned_eleanor",
            stylePrompt: "Glitching synthetic cadence stuttering between patrician alto and robotic guardrail prompt",
            speakingRate: 0.96,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            sfxCueBefore: "sfx_oracle_servo_whir",
            portraitEmotion: "eerie",
          },
        },
        {
          lineId: "act3_oracle_006",
          speakerId: "sleuth",
          text: "Trick question! The Victorian Cliff House survived the April 1906 earthquake—it burned on September 7th, 1907! Force maintenance bypass and mesh cams 17, 11, 23, 13, and 19!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Crisp, triumphant historical rebuttal as brass cams click into place",
            speakingRate: 1.05,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            sfxCueAfter: "sfx_safe_tumbler_click",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },

    oracle_post_solve_summary: {
      nodeId: "oracle_post_solve_summary",
      kind: "monologue",
      lines: [
        {
          lineId: "act3_oracle_007",
          speakerId: "sleuth",
          text: "Two of Colonel Silas {{hostClient.lastName}}'s three Triad rings recovered: the Bastion Ring and the Sea-Cliff Ring. Now I should head back to {{hostClient.lastName}} House and check in with Dad and {{phoneFriends.bestFriends.friendB.firstName}} on that Steiner Street {{seriesEasterEggs.autonomousTaxiBrand}} subpoena!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Energized momentum connecting the arcade breakthrough to the pending robotaxi subpoena",
            speakingRate: 1.03,
            roomImpulseReverb: "penny_arcade_wooden_hall",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT3_WAYFARER_LIDAR_CALL_TREE: DialogueTree = {
  treeId: "act3_wayfarer_lidar_breakthrough_call",
  act: 3,
  era: "2026",
  zoneId: "zone_1c_guest_bedroom",
  primarySpeakerId: "cousins_friend_b",
  phoneContactId: "cousins",
  entryNodeId: "lidar_call_incoming",
  nodes: {
    lidar_call_incoming: {
      nodeId: "lidar_call_incoming",
      kind: "phone_call",
      lines: [
        {
          lineId: "act3_lidar_call_001",
          speakerId: "cousins_friend_b",
          text: "{{protagonist.firstName}}, pick up! Your dad's emergency preservation subpoena for {{seriesEasterEggs.autonomousTaxiBrand}} just came through—and I've got {{phoneFriends.dad.firstName}} and {{phoneFriends.bestFriends.friendA.firstName}} bridged onto the line!",
          voiceMeta: {
            googleVoicePreset: "frankie_friend_crisp_contralto",
            stylePrompt: "Fast, electric tech-sleuth excitement over speakerphone",
            speakingRate: 1.07,
            roomImpulseReverb: "phone_speaker_filter",
            sfxCueBefore: "sfx_phone_ring_vintage",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act3_lidar_call_002",
          speakerId: "dad",
          text: "Afternoon, sweetheart. {{seriesEasterEggs.autonomousTaxiBrand}}'s general counsel was surprisingly cooperative once I cited California civil spoliation statutes over {{hostClient.fullName}}'s stolen heirloom. Remember that white driverless EV with the spinning roof dome doing a three-point turn on Steiner Street the night {{hostClient.lastName}} House lost power?",
          voiceMeta: {
            googleVoicePreset: "carson_dad_warm_baritone",
            stylePrompt: "Warm, reassuring lawyer dad proud of a clean subpoena win",
            speakingRate: 0.99,
            roomImpulseReverb: "phone_speaker_filter",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act3_lidar_call_003",
          speakerId: "sleuth",
          text: "Please tell me its street cameras caught the tradesman's alley!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Eager, leaning over the Victorian guest-room workbench",
            speakingRate: 1.05,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act3_lidar_call_004",
          speakerId: "cousins_friend_b",
          text: "Even better—its regular RGB cameras only saw thick white San Francisco fog, which is exactly what the thief counted on! But {{seriesEasterEggs.autonomousTaxiBrand}}'s spinning 905-nanometer laser LiDAR slices straight through fog droplets in 3D! I just pushed the raw point-cloud packet to your forensic tablet. Scrub to 12:04 AM—someone's alibi is about to evaporate!",
          voiceMeta: {
            googleVoicePreset: "frankie_friend_crisp_contralto",
            stylePrompt: "Triumphant, razor-sharp technical breakthrough delivery",
            speakingRate: 1.06,
            roomImpulseReverb: "phone_speaker_filter",
            portraitEmotion: "determined",
          },
        },
      ],
      onEnterEffects: {
        setFlags: ["subpoena_wayfarer_requested", "subpoena_wayfarer_received"],
        grantItems: ["item_wayfarer_lidar_capture_drive"],
      },
      autoAdvanceToNodeId: "lidar_call_hub",
    },

    lidar_call_hub: {
      nodeId: "lidar_call_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act3_lidar_call_005",
          speakerId: "cousins_friend_a",
          text: "Wait till you see the neon-cyan depth cloud, {{protagonist.firstName}}—it looks like a sci-fi movie! Did you find anything inside that creepy Wharf fortune-teller first?",
          voiceMeta: {
            googleVoicePreset: "bea_friend_bright_soprano",
            stylePrompt: "Bubbly, breathless curiosity chiming in on the group call",
            speakingRate: 1.06,
            roomImpulseReverb: "phone_speaker_filter",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "choice_lidar_call_share_pythia_pcb",
          text: "Tell the team about recovering the Sea-Cliff Ring and the {{suspects.suspect_palace.companyName}} vision board.",
          playerLine: {
            lineId: "act3_lidar_call_006",
            speakerId: "sleuth",
            text: "I recovered {{throwbackProtagonist.fullName}}'s 1907 Sea-Cliff Ring—and pulled a prototype neural vision board out of the Oracle stamped '{{suspects.suspect_palace.companyName}} Marina Lab, Rev 4B.'",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Crisp, exciting field update to her phone team",
              speakingRate: 1.02,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredClues: ["clue_oracle_edge_ai_board_serial"],
          },
          nextNodeId: "lidar_call_pythia_keynote_link",
        },
        {
          choiceId: "choice_lidar_call_ask_how_905nm_works",
          text: "Ask {{phoneFriends.bestFriends.friendB.firstName}} how to filter fog scatter out of the 905nm LiDAR cloud.",
          playerLine: {
            lineId: "act3_lidar_call_007",
            speakerId: "sleuth",
            text: "Walk me through the 905-nanometer return intensity, {{phoneFriends.bestFriends.friendB.firstName}}—how do I strip out the Alamo Square fog mist without losing the intruder?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Focused forensic technician tone",
              speakingRate: 1.01,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "lidar_call_scatter_explanation",
        },
        {
          choiceId: "choice_lidar_call_launch_scrub_now",
          text: "Sign off the call and open the 00:04:18 LiDAR capture on the workbench.",
          playerLine: {
            lineId: "act3_lidar_call_008",
            speakerId: "sleuth",
            text: "You three are lifesavers. Keep your phones close—I'm opening the 12:04 AM Steiner Street point-cloud right now!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Warm gratitude snapping straight into investigative action",
              speakingRate: 1.03,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "determined",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    lidar_call_pythia_keynote_link: {
      nodeId: "lidar_call_pythia_keynote_link",
      kind: "phone_call",
      lines: [
        {
          lineId: "act3_lidar_call_009",
          speakerId: "cousins_friend_a",
          text: "Aha! I knew {{suspects.suspect_palace.fullName}} was up to her tailored blazer lapels in this! Her '{{suspects.suspect_palace.companyName}} Living History' night keynote under the Palace of Fine Arts dome is the hottest ticket in the Marina tonight—and tech Twitter says her Series B backers are demanding a live miracle demo!",
          voiceMeta: {
            googleVoicePreset: "bea_friend_bright_soprano",
            stylePrompt: "Animated society-and-tech-blog scoop energy",
            speakingRate: 1.08,
            roomImpulseReverb: "phone_speaker_filter",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act3_lidar_call_010",
          speakerId: "dad",
          text: "Be careful around {{suspects.suspect_palace.firstName}}, {{protagonist.firstName}}. A cornered founder facing a valuation audit takes big risks—and she couldn't have accessed burned Presidio cipher fragments without someone on the inside.",
          voiceMeta: {
            googleVoicePreset: "carson_dad_warm_baritone",
            stylePrompt: "Seasoned legal caution, steady and protective",
            speakingRate: 0.96,
            roomImpulseReverb: "phone_speaker_filter",
            portraitEmotion: "suspicious",
          },
        },
      ],
      autoAdvanceToNodeId: "lidar_call_hub",
    },

    lidar_call_scatter_explanation: {
      nodeId: "lidar_call_scatter_explanation",
      kind: "phone_call",
      lines: [
        {
          lineId: "act3_lidar_call_011",
          speakerId: "cousins_friend_b",
          text: "Airborne water droplets return weak, diffuse laser echoes, whereas brass cases, silver cufflinks, and steel roof racks bounce crisp high-intensity spikes! Slide the Intensity Threshold notch up until the mist dissolves, then orbit the 3D view around 00:04:18.",
          voiceMeta: {
            googleVoicePreset: "frankie_friend_crisp_contralto",
            stylePrompt: "Clear, enthusiastic technical coaching",
            speakingRate: 1.04,
            roomImpulseReverb: "phone_speaker_filter",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "lidar_call_hub",
    },
  },
};

export const ACT3_WAYFARER_LIDAR_FORENSICS_TREE: DialogueTree = {
  treeId: "act3_wayfarer_lidar_forensics_reveal",
  act: 3,
  era: "2026",
  zoneId: "zone_1c_guest_bedroom",
  primarySpeakerId: "sleuth",
  entryNodeId: "lidar_workbench_hub",
  nodes: {
    lidar_workbench_hub: {
      nodeId: "lidar_workbench_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act3_lidar_scrub_001",
          speakerId: "sleuth",
          text: "The subpoenaed {{seriesEasterEggs.autonomousTaxiBrand}} capture is loaded on the workbench: Steiner & Hayes, timestamp 00:04:00 to 00:04:30. On the RGB dashcam it's pure pea-soup whiteout—let's switch to 905-nanometer 3D LiDAR.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Quiet, electric anticipation booting the 3D point-cloud viewer",
            speakingRate: 1.01,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "choice_lidar_run_point_cloud_scrub",
          text: "Scrub the 00:04:18 3D LiDAR point-cloud and filter out the Alamo Square fog.",
          playerLine: {
            lineId: "act3_lidar_scrub_002",
            speakerId: "sleuth",
            text: "Filtering out low-intensity fog scatter... Wait—look at the tradesman's alley gate at 00:04:18!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Sudden sharp intake of breath as a 3D silhouette materializes out of the mist",
              speakingRate: 1.04,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "urgent",
            },
          },
          condition: {
            requiredFlags: ["subpoena_wayfarer_received"],
            requiredItems: ["item_wayfarer_lidar_capture_drive"],
            requiredClues: ["clue_wayfarer_steiner_sighting"],
            forbiddenFlags: ["solved_puzzle_20_wayfarer_lidar"],
          },
          effects: {
            triggerPuzzleId: "puzzle_20_wayfarer_lidar_forensics",
          },
          nextNodeId: "lidar_scrub_puzzle_engage",
        },
        {
          choiceId: "choice_lidar_review_shattered_alibi",
          text: "Review the three tagged 3D LiDAR captures with {{phoneFriends.bestFriends.friendB.firstName}}.",
          playerLine: {
            lineId: "act3_lidar_scrub_003",
            speakerId: "sleuth",
            text: "{{phoneFriends.bestFriends.friendB.firstName}}, are you seeing my screen share? That three-point turn caught the entire frame-up in millimeter 3D!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt:
                "Exhilarated forensic breakthrough leaning close to her laptop mic, breathless beat after 'screen share?'",
              speakingRate: 1.05,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredFlags: ["solved_puzzle_20_wayfarer_lidar"],
            requiredClues: ["clue_lidar_planted_cufflink_proof"],
          },
          nextNodeId: "lidar_breakthrough_deduction_scene",
        },
        {
          choiceId: "choice_lidar_step_away_from_desk",
          text: "Close the forensic viewer for a moment.",
          playerLine: {
            lineId: "act3_lidar_scrub_004",
            speakerId: "sleuth",
            text: "Let me lock the screen so {{suspects.suspect_victorian.firstName}} doesn't wander past the hall door and spot fleet telemetry.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Prudent detective caution",
              speakingRate: 1.0,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    lidar_scrub_puzzle_engage: {
      nodeId: "lidar_scrub_puzzle_engage",
      kind: "monologue",
      lines: [
        {
          lineId: "act3_lidar_scrub_005",
          speakerId: "sleuth",
          text: "Every laser pulse maps exact millimeter geometry through the mist: tag the stolen brass sight case, trace what the burglar drops at the curb, and read the rooftop silhouette on that waiting getaway SUV!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Laser-focused forensic analysis",
            speakingRate: 1.02,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },

    lidar_breakthrough_deduction_scene: {
      nodeId: "lidar_breakthrough_deduction_scene",
      kind: "cinematic",
      lines: [
        {
          lineId: "act3_lidar_scrub_006",
          speakerId: "sleuth",
          text: "Frame 00:04:18... The intruder slips out of {{hostClient.lastName}} House's tradesman alley carrying the octagonal 1864 Columbiad sight case under one arm—stops right beside the curb, reaches into a coat pocket, and deliberately drops the {{suspects.suspect_wharf.lastName}} twin-trident cufflink!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Riveting, close-mic forensic narration, quiet beat after '00:04:18...', sharp icy emphasis on 'deliberately'",
            speakingRate: 1.01,
            pitchSemitones: -0.2,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act3_lidar_scrub_007",
          speakerId: "cousins_friend_b",
          text: "{{suspects.suspect_wharf.fullName}} was telling the truth—somebody staged that cufflink to send everyone chasing Wharf ghosts! And look at the getaway SUV's roof rack at 00:04:24: dual survey beacon mounts and a federal Presidio Coastal Defense transponder housing!",
          voiceMeta: {
            googleVoicePreset: "frankie_friend_crisp_contralto",
            stylePrompt:
              "Audible gasp of astonishment over speakerphone, rapid-fire hardware-hacker excitement",
            speakingRate: 1.06,
            pitchSemitones: 0.3,
            roomImpulseReverb: "phone_speaker_filter",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act3_lidar_scrub_008",
          speakerId: "sleuth",
          text: "{{suspects.suspect_presidio.fullName}}! She had federal vehicle access, she knew Fort Point's powder magazine layout, and she signed the archive scanning contract with {{suspects.suspect_palace.fullName}}'s {{suspects.suspect_palace.companyName}}! First we snoop {{suspects.suspect_presidio.firstName}}'s locked Presidio desk while it's still daylight—and tonight, we crash {{suspects.suspect_palace.companyName}}'s keynote under the Palace of Fine Arts!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Electrified breakthrough conviction—sharp flash of recognition on her name, brief pause after 'daylight—', building into unstoppable momentum",
            speakingRate: 1.03,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT3_ARCADE_AND_LIDAR_TREES: readonly DialogueTree[] = [
  ACT3_OTIS_FAMILY_SECRET_TREE,
  ACT3_HACKED_ORACLE_OVERRIDE_TREE,
  ACT3_WAYFARER_LIDAR_CALL_TREE,
  ACT3_WAYFARER_LIDAR_FORENSICS_TREE,
];
