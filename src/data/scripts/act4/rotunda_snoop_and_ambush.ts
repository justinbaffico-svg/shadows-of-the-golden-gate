import type { DialogueTree } from "../../../contracts/index.js";

/**
 * Act IV — VIP Pavilion Backstage Stealth Snoop, Deepfake Pipeline Reveal,
 * Whispering Rotunda Acoustic Vault, and Autonomous Security Drone Strobe Ambush.
 *
 * Aligns with `src/data/story-dag.json` nodes:
 * - `act4_puzzle_05_keynote_searchlight_snoop_mira`
 * - `act4_puzzle_23_pythia_tensor_terminal`
 * - `act4_inspect_whispering_rotunda_plinths`
 * - `act4_puzzle_12_whispering_rotunda_resonance`
 * - `act4_claim_sentinel_ring_and_drone_ambush`
 */

export const ACT4_VIP_PAVILION_TERMINAL_SNOOP_TREE: DialogueTree = {
  treeId: "tree_act4_vip_pavilion_terminal_snoop",
  act: 4,
  era: "2026",
  zoneId: "zone_6a_lagoon_pavilion",
  primarySpeakerId: "sleuth",
  entryNodeId: "searchlight_rehearsal_trigger",
  nodes: {
    // Played once when the searchlights are solved (the store starts it after a real P05 solve) and
    // again from the VIP curtain while the rehearsal lasts. The P05 DAG node already set the solved
    // and snoop flags and spent the gobos, so this node only carries the mic handoff.
    searchlight_rehearsal_trigger: {
      nodeId: "searchlight_rehearsal_trigger",
      kind: "exchange",
      onEnterEffects: {
        sfxCue: "sfx_knife_switch_clunk",
      },
      lines: [
        {
          lineId: "act4_terminal_001",
          speakerId: "sleuth",
          text: "Terra Cotta Dawn on the north frieze, Lagoon Violet across the center arch, Gilded Ivory on the urns—Bernard Maybeck's 1915 Scintillator lives again!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Quiet awe as warm 1915 color beams bloom across the misty lagoon",
            speakingRate: 1.0,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueBefore: "sfx_knife_switch_clunk",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act4_terminal_002",
          speakerId: "suspect_palace",
          text: "Now THAT is investor cinema! Sound crew, give me five full minutes on the floating lagoon podium—nobody interrupt this take!",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt: "Projecting excitedly across the water into a lapel mic",
            speakingRate: 1.06,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act4_terminal_003",
          speakerId: "sleuth",
          text: "{{suspects.suspect_palace.firstName}}'s out on the lagoon stage with blinding searchlights in her eyes—which leaves her VIP Pavilion compute rack completely unguarded.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Low stealth whisper ducking behind velvet backstage curtains",
            speakingRate: 1.02,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueAfter: "music_stem_07_snooping_in_the_dark",
            portraitEmotion: "determined",
          },
        },
      ],
      choices: [
        {
          choiceId: "breach_pythia_tensor_firewall",
          text: "Slip into the VIP Pavilion and route past {{suspects.suspect_palace.companyName}}'s tensor firewall.",
          playerLine: {
            lineId: "act4_terminal_004",
            speakerId: "sleuth",
            text: "Hardware logic-gate lock on {{suspects.suspect_palace.firstName}}'s private server blade—AND, OR, XOR, and NOT nodes. Keep one eye on the perimeter drone telemetry and route clean!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Tense, focused hacker-detective cadence",
              speakingRate: 1.04,
              roomImpulseReverb: "coastal_open_air_fog",
              portraitEmotion: "urgent",
            },
          },
          condition: {
            requiredClues: ["clue_oracle_edge_ai_board_serial"],
          },
          // Opens the firewall puzzle only; its DAG node sets the solved and snoop flags and
          // unlocks the emails on a real solve. The resumed node ends the snoop (QA-14 class).
          effects: {
            triggerPuzzleId: "puzzle_23_pythia_tensor_firewall",
          },
          nextNodeId: "deepfake_pipeline_and_pact_reveal",
        },
        {
          choiceId: "step_away_from_terminal",
          text: "Step back onto the lagoon walkway before security spots me.",
          playerLine: {
            lineId: "act4_terminal_005",
            speakerId: "sleuth",
            text: "Hold on—let me double-check the coast before touching that server blade.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Cautious breathy whisper while glancing over her shoulder toward the lagoon stage",
              speakingRate: 0.98,
              roomImpulseReverb: "coastal_open_air_fog",
              portraitEmotion: "suspicious",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },
    deepfake_pipeline_and_pact_reveal: {
      nodeId: "deepfake_pipeline_and_pact_reveal",
      kind: "cinematic",
      onEnterEffects: {
        clearFlags: ["snoop_mira_stage_rehearsal_active"],
      },
      lines: [
        {
          lineId: "act4_terminal_006",
          speakerId: "sleuth",
          text: "We're in! Look at these directory folders: 'Series B Benchmark Spoof', 'Penny Arcade LoRa Nodes', and 'Docent Voice Clone 48K'...",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Breathless whispered shock reading glowing server directories backstage",
            speakingRate: 1.02,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueBefore: "sfx_oracle_servo_whir",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act4_terminal_007",
          speakerId: "automaton_oracle",
          text: "Synthetic Render Test 04: Stay away from the Citadel, {{protagonist.firstName}}... Every foghorn on the Golden Gate answers to us now.",
          voiceMeta: {
            googleVoicePreset: "oracle_automaton_cloned_eleanor",
            stylePrompt: "Haunting synthetic voice-clone sample playing softly from backstage studio monitors with slight vocoder shimmer",
            speakingRate: 0.95,
            pitchSemitones: -0.5,
            roomImpulseReverb: "phone_speaker_filter",
            sfxCueBefore: "sfx_oracle_servo_whir",
            portraitEmotion: "eerie",
          },
        },
        {
          lineId: "act4_terminal_008",
          speakerId: "sleuth",
          text: "{{suspects.suspect_palace.firstName}} cloned {{hostClient.fullName}}'s voice from Clause 4B oral-history studio recordings! And read this encrypted Signal thread with handle 'FERRYMAN-SF'—{{suspects.suspect_presidio.fullName}}!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Fierce indignation turning into rapid analytical deduction on 'FERRYMAN-SF'",
            speakingRate: 1.04,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act4_terminal_009",
          speakerId: "sleuth",
          text: "{{suspects.suspect_palace.companyName}} faked its sixty-million-dollar Series B manuscript demos, while {{suspects.suspect_presidio.firstName}} owes over four hundred twelve thousand dollars to a federal endowment audit! They struck a deal: {{suspects.suspect_palace.firstName}} gets the headline 'AI-discovered Citadel' PR miracle while {{suspects.suspect_presidio.firstName}} quietly fences the unrecorded 1854 Gold Rush assay slugs!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Breathless, razor-sharp synthesis of the two-layer conspiracy backstage over humming server fans",
            speakingRate: 1.03,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act4_terminal_010",
          speakerId: "sleuth",
          text: "Their last message says the third Triad ring—the Sentinel Ring—is hidden right beneath the Great Whispering Rotunda, and their speedboat leaves for Alcatraz at midnight. I have to open {{throwbackProtagonist.fullName}}'s 1915 vault first!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "High-stakes urgency racing toward the Whispering Rotunda",
            speakingRate: 1.06,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};

export const ACT4_WHISPERING_ROTUNDA_AND_DRONE_ESCAPE_TREE: DialogueTree = {
  treeId: "tree_act4_whispering_rotunda_and_drone_escape",
  act: 4,
  era: "2026",
  zoneId: "zone_6b_whispering_rotunda",
  primarySpeakerId: "sleuth",
  entryNodeId: "rotunda_acoustic_plinth_study",
  nodes: {
    rotunda_acoustic_plinth_study: {
      nodeId: "rotunda_acoustic_plinth_study",
      kind: "monologue",
      onEnterEffects: {
        unlockClues: ["clue_weeping_maiden_plinth_inscriptions"],
      },
      lines: [
        {
          lineId: "act4_rotunda_001",
          speakerId: "sleuth",
          text: "Listen to the slapback echo under this octagonal coffered dome... Even my footsteps focus cleanly onto the opposite diagonal arch a hundred twenty feet away.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Hushed, reverent voice echoing inside the vast Greco-Roman rotunda",
            speakingRate: 0.96,
            roomImpulseReverb: "rotunda_whispering_dome",
            sfxCueBefore: "sfx_floorboard_creak_02",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act4_rotunda_002",
          speakerId: "sleuth",
          text: "{{protagonist.catchphrases.clueFound}} Four of the weeping-maiden planter sculptures face inward toward the center travertine urn, and {{throwbackProtagonist.fullName}} chiseled tiny Roman numerals along their plinth moldings in 1915!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Excited whisper tracing carved travertine inscriptions",
            speakingRate: 1.01,
            roomImpulseReverb: "rotunda_whispering_dome",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "determined",
          },
        },
      ],
      choices: [
        {
          choiceId: "mount_and_strike_1915_brass_chimes",
          text: "Mount the four 1915 Panama-Pacific brass chimes along the diagonal focal plinths and strike Chime I.",
          playerLine: {
            lineId: "act4_rotunda_003",
            speakerId: "sleuth",
            text: "Four tuned 1915 bronze-brass tubes set along the inward parabolic diagonals. Let's see if {{throwbackProtagonist.fullName}}'s century-old acoustic lock still sings.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Poised anticipation raising the chime striker beneath the dome",
              speakingRate: 0.99,
              roomImpulseReverb: "rotunda_whispering_dome",
              sfxCueAfter: "sfx_exposition_chime_harmonic",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredItems: ["item_1915_brass_exposition_chimes"],
            requiredClues: ["clue_weeping_maiden_plinth_inscriptions"],
          },
          // Opens the resonance mechanism only. Solving it completes the DAG puzzle node, which
          // sets the solved and passage flags and consumes the chimes; the conversation then
          // resumes into the urn reveal. The ring is taken, and the ambush (C9) plays, only in
          // the chamber itself. Backing out changes nothing (QA-13).
          effects: {
            triggerPuzzleId: "puzzle_12_whispering_rotunda_resonance",
          },
          nextNodeId: "sub_plinth_urn_reveal",
        },
        {
          choiceId: "step_back_from_plinths",
          text: "Study the eight weeping-maiden sightlines a moment longer.",
          playerLine: {
            lineId: "act4_rotunda_004",
            speakerId: "sleuth",
            text: "One wrong pedestal will scatter the harmonic wave into the lagoon—let me verify each diagonal pair first.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Thoughtful acoustic calculation",
              speakingRate: 0.98,
              roomImpulseReverb: "rotunda_whispering_dome",
              portraitEmotion: "curious",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },
    // The chord lands: the urn slides aside and the hatch opens. A direct puzzle solve plays this
    // node too (the store starts it), so the reveal is heard once on either path.
    sub_plinth_urn_reveal: {
      nodeId: "sub_plinth_urn_reveal",
      kind: "monologue",
      lines: [
        {
          lineId: "act4_rotunda_005",
          speakerId: "sleuth",
          text: "Four pure harmonic bounces across the dome—and the giant travertine urn pedestal just slid aside! Look at this 1915 Panama-Pacific transformer vault... '{{throwbackProtagonist.fullName}}, Chief Illumination Drafter.'",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Breathless wonder descending stone steps into a forgotten 1915 vault",
            speakingRate: 1.0,
            roomImpulseReverb: "concrete_bunker_echo",
            sfxCueBefore: "sfx_exposition_chime_harmonic",
            portraitEmotion: "amused",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
    // C9. Starts when the Sentinel Ring is lifted from its cradle in the chamber (the store runs it
    // from the claim beat, act4_claim_sentinel_ring_and_drone_ambush). Its effects repeat that
    // beat's outcomes (no-ops by then) and carry the sleuth to Pier 43 when it ends or is skipped.
    sub_plinth_sentinel_ring_and_drone_ambush: {
      nodeId: "sub_plinth_sentinel_ring_and_drone_ambush",
      kind: "cinematic",
      onEnterEffects: {
        setFlags: [
          "culprit_snatched_sentinel_ring_at_palace",
          "act4_completed",
          "act5_started",
        ],
        grantItems: ["item_artifact_sentinel_ring"],
        transitionToZoneId: "zone_3b_pier43_boardwalk",
        sfxCue: "sfx_drone_strobe_ambush",
      },
      lines: [
        {
          lineId: "act4_rotunda_006",
          speakerId: "sleuth",
          text: "Got it—Triad Artifact Number Three: the Sentinel Ring! All three 1864 azimuth rings are finally—wait... What is that high-pitched rotor whine above the stairwell?!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Warm triumph cut short mid-sentence after 'finally—', dropping to a tense whisper before rising into sharp alarm",
            speakingRate: 1.07,
            pitchSemitones: 0.3,
            roomImpulseReverb: "concrete_bunker_echo",
            sfxCueAfter: "sfx_drone_strobe_ambush",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act4_rotunda_007",
          speakerId: "automaton_oracle",
          text: "Perimeter Drone Override: Thank you for solving {{throwbackProtagonist.firstName}}'s acoustics, {{protagonist.firstName}}... Surrender the ring.",
          voiceMeta: {
            googleVoicePreset: "oracle_automaton_cloned_eleanor",
            stylePrompt:
              "Chillingly polite cloned patrician voice blasting from a hovering quadcopter speaker over rotor wash, cold pause before 'Surrender the ring'",
            speakingRate: 1.01,
            pitchSemitones: -0.6,
            roomImpulseReverb: "concrete_bunker_echo",
            sfxCueBefore: "sfx_drone_strobe_ambush",
            portraitEmotion: "eerie",
          },
        },
        {
          lineId: "act4_rotunda_008",
          speakerId: "sleuth",
          text: "Gah—blinding tactical strobes! Hey! Someone in a hooded federal slicker just wrenched the Sentinel Ring right out of the sub-plinth cradle—and locked {{suspects.suspect_palace.firstName}}'s own drone swarm behind them!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Sharp, startled gasp on 'Gah—', breathless urgent shout over whipping quadcopter rotor wash, fierce clarity on 'wrenched the Sentinel Ring'",
            speakingRate: 1.12,
            roomImpulseReverb: "rotunda_whispering_dome",
            sfxCueBefore: "sfx_drone_strobe_ambush",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act4_rotunda_009",
          speakerId: "sleuth",
          text: "Two twin-outboard wakes tearing out of the Marina yacht harbor straight into the Alcatraz fog bank—and {{suspects.suspect_palace.firstName}}'s stage podium is empty! Only one captain in San Francisco knows those midnight shoals well enough to catch them: {{suspects.suspect_wharf.fullName}} at Pier 43!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Breathless, adrenaline-charged sprint along the Marina waterfront",
            speakingRate: 1.1,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};
