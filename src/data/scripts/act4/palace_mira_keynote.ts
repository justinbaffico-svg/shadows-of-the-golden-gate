import type { DialogueTree } from "../../../contracts/index.js";

/**
 * Act IV — Palace of Fine Arts Night Keynote & `{{suspects.suspect_palace.fullName}}`
 * (`suspect_palace`) Multi-Hub Interrogation (`zone_6a_lagoon_pavilion`).
 *
 * Aligns with `src/data/story-dag.json` node:
 * - `act4_palace_meet_mira_and_get_gobos` (meeting her; the gobo crate and the color chart are then
 *   physical finds by the searchlight console: `act4_palace_collect_scintillator_gobos`,
 *   `act4_palace_inspect_maybeck_chart`)
 */

export const ACT4_MIRA_LAGOON_KEYNOTE_TREE: DialogueTree = {
  treeId: "tree_act4_mira_lagoon_keynote",
  act: 4,
  era: "2026",
  zoneId: "zone_6a_lagoon_pavilion",
  primarySpeakerId: "suspect_palace",
  entryNodeId: "keynote_lagoon_arrival",
  nodes: {
    keynote_lagoon_arrival: {
      nodeId: "keynote_lagoon_arrival",
      kind: "exchange",
      onEnterEffects: {
        setFlags: ["met_mira_bellamy"],
        sfxCue: "music_stem_06_cerebral_valley_pulse",
      },
      lines: [
        {
          lineId: "act4_mira_001",
          speakerId: "suspect_palace",
          text: "Picture San Francisco on April seventeenth, nineteen-oh-six—not as faded sepia static, but as a living trillion-point spatial mesh powered by our ground-truth heritage models. Welcome to {{suspects.suspect_palace.companyName}}: where civic memory meets foundation scale.",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt:
              "Effortless 'Cerebral Valley' AI founder keynote cadence beside the misty lagoon, velvet contralto resonance on 'ground-truth heritage models'",
            speakingRate: 1.01,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueBefore: "music_stem_06_cerebral_valley_pulse",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act4_mira_002",
          speakerId: "suspect_palace",
          text: "...Cut the lagoon teleprompter, crew, our lighting bus is still washing out the travertine urns. Oh! Look who traded cable cars for Cerebral Valley. You must be {{hostClient.fullName}}'s analog detective—{{protagonist.fullName}}, right?",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt: "Effortlessly cool pivot from stage projection to warm, assessing conversational charm",
            speakingRate: 1.04,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "intro_direct_investigator",
          text: "You already know my name, {{suspects.suspect_palace.firstName}}. Does {{suspects.suspect_palace.companyName}} track every visitor in San Francisco?",
          playerLine: {
            lineId: "act4_mira_003",
            speakerId: "sleuth",
            text: "You already know my name, {{suspects.suspect_palace.firstName}}. Should I be flattered, or does {{suspects.suspect_palace.companyName}} run facial recognition on half of San Francisco?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Wry, unflappable sleuth meeting a slick tech CEO",
              speakingRate: 1.0,
              roomImpulseReverb: "coastal_open_air_fog",
              portraitEmotion: "suspicious",
            },
          },
          nextNodeId: "mira_intro_repartee",
        },
        {
          choiceId: "intro_admire_rotunda_rig",
          text: "Impressive setup—mixing 1915 World's Fair floodlights with cyan LiDAR beams.",
          playerLine: {
            lineId: "act4_mira_004",
            speakerId: "sleuth",
            text: "Quite a stage rig—pairing Bernard Maybeck's 1915 Greco-Roman colonnade with cyan LiDAR projectors across the lagoon.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Observant, conversational opening gambit",
              speakingRate: 1.0,
              roomImpulseReverb: "coastal_open_air_fog",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "mira_intro_repartee",
        },
      ],
    },
    mira_intro_repartee: {
      nodeId: "mira_intro_repartee",
      kind: "exchange",
      lines: [
        {
          lineId: "act4_mira_005",
          speakerId: "suspect_palace",
          text: "Relax, {{protagonist.firstName}}—{{suspects.suspect_presidio.fullName}} mentioned an inquisitive houseguest was poking through our Presidio archive scans. Ceremonial oat-matcha? It's single-cultivar Uji, whisked to sixty-five degrees—keeps the team vertical before investor night.",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt: "Breezy founder hospitality masking sharp calculation",
            speakingRate: 1.05,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "amused",
          },
        },
      ],
      autoAdvanceToNodeId: "mira_main_interrogation_hub",
    },
    mira_main_interrogation_hub: {
      nodeId: "mira_main_interrogation_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act4_mira_006",
          speakerId: "suspect_palace",
          text: "I have fifteen minutes before my VC board arrives for dress rehearsal under the dome. Ask your analog questions—I genuinely love watching classic deduction work.",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt: "Polished, slightly teasing confidence",
            speakingRate: 1.02,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "neutral",
          },
        },
      ],
      choices: [
        {
          choiceId: "ask_scintillator_searchlight_chore",
          text: "Need a hand calibrating those 1915 Scintillator searchlights across the lagoon?",
          playerLine: {
            lineId: "act4_mira_007",
            speakerId: "sleuth",
            text: "Your crew looks swamped, and those six Corinthian columns are still throwing raw white glare. Want me to align the 1915 Scintillator color filters so you can run rehearsal?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Helpful, practical offer designed to draw the founder out onto the stage",
              speakingRate: 1.02,
              roomImpulseReverb: "coastal_open_air_fog",
              portraitEmotion: "curious",
            },
          },
          condition: {
            forbiddenFlags: ["solved_puzzle_05_keynote_searchlight"],
          },
          // She points at the job; the crate and the chart are finds on the console side shelf and
          // tray (act4_palace_collect_scintillator_gobos, act4_palace_inspect_maybeck_chart).
          nextNodeId: "mira_grants_scintillator_gobos",
        },
        {
          choiceId: "ask_manuscript_training_and_valuation",
          text: "Let's talk about {{suspects.suspect_palace.companyName}}'s Presidio manuscript scans—and your Series B valuation crisis.",
          playerLine: {
            lineId: "act4_mira_008",
            speakerId: "sleuth",
            text: "Your model reconstructed burned 1907 Cliff House pages for {{suspects.suspect_presidio.fullName}} hours before {{hostClient.lastName}} House was robbed—right as tech blogs say {{suspects.suspect_palace.companyName}}'s Series B audit is imploding.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Direct, incisive detective connecting motive to timing",
              speakingRate: 1.0,
              roomImpulseReverb: "coastal_open_air_fog",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredClues: ["clue_pythia_ai_archive_contract", "clue_scorched_1907_archive_scans"],
          },
          nextNodeId: "mira_valuation_and_manuscripts",
        },
        {
          choiceId: "confront_oracle_pcb_serial",
          text: "[Clue: Neural PCB] Explain why a prototype {{suspects.suspect_palace.companyName}} vision board was hot-glued inside a 1907 Penny Arcade machine.",
          playerLine: {
            lineId: "act4_mira_009",
            speakerId: "sleuth",
            text: "Care to explain why this edge-AI camera board—stamped with {{suspects.suspect_palace.companyName}}'s Marina lab asset tag—was wired behind the glass eye of the 1907 Golden Gate Oracle at Fisherman's Wharf?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Sharp confrontation holding up hard physical hardware evidence",
              speakingRate: 1.01,
              roomImpulseReverb: "coastal_open_air_fog",
              portraitEmotion: "suspicious",
            },
          },
          condition: {
            requiredClues: ["clue_oracle_edge_ai_board_serial"],
          },
          nextNodeId: "mira_confront_oracle_board",
        },
        {
          choiceId: "confront_bellamy_castellano_spoof",
          text: "[Clues: SDR Spoofer & LiDAR] Someone here spoofed {{suspects.suspect_wharf.lastName}} boats while a Presidio SUV planted their cufflink.",
          playerLine: {
            lineId: "act4_mira_010",
            speakerId: "sleuth",
            text: "A 905-nanometer {{seriesEasterEggs.autonomousTaxiBrand}} LiDAR scan proved the {{suspects.suspect_wharf.lastName}} cufflink at {{hostClient.lastName}} House was planted—and the rogue radio spoofing {{suspects.suspect_wharf.firstName}}'s boats broadcasts straight from this lagoon. Old {{suspects.suspect_palace.lastName}} family grudge?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Relentless prosecutorial cadence laying out overlapping technical proofs",
              speakingRate: 1.01,
              roomImpulseReverb: "coastal_open_air_fog",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredClues: ["clue_ais_marina_sdr_spoofer_log", "clue_lidar_planted_cufflink_proof"],
          },
          nextNodeId: "mira_confront_syndicate_and_lidar",
        },
        {
          choiceId: "confront_deepfake_spectrogram",
          text: "[Clue: Spectrogram] The 1:30 AM '{{hostClient.firstName}}' voicemail carries {{suspects.suspect_palace.companyName}} vocoder seams over Presidio foghorns.",
          playerLine: {
            lineId: "act4_mira_011",
            speakerId: "sleuth",
            text: "I ran a Mel-spectrogram on the 1:30 AM harbor dispatch call that lured {{suspects.suspect_wharf.firstName}}'s crew. Eight-kilohertz neural vocoder seams from {{suspects.suspect_palace.companyName}}'s acoustic engine—layered over Presidio Battery foghorns.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt:
                "Ice-cold, unblinking forensic confrontation, deliberate pause before 'layered over Presidio Battery foghorns'",
              speakingRate: 0.99,
              roomImpulseReverb: "coastal_open_air_fog",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredClues: ["clue_spectrogram_presidio_foghorn_signature"],
          },
          nextNodeId: "mira_confront_deepfake_audio",
        },
        {
          choiceId: "confront_terminal_conspiracy_pact",
          text: "[Clue: Decrypted Emails] Your firewall is down, {{suspects.suspect_palace.firstName}}. I read your Alcatraz pact with {{suspects.suspect_presidio.fullName}}.",
          playerLine: {
            lineId: "act4_mira_012",
            speakerId: "sleuth",
            text: "Drop the keynote spin, {{suspects.suspect_palace.firstName}}. I read the encrypted thread on your terminal—the faked Series B benchmarks, the offshore gold-slug buyers, and your midnight rendezvous with {{suspects.suspect_presidio.fullName}} at the Alcatraz Citadel.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Commanding, urgent confrontation after breaching the terminal",
              speakingRate: 1.03,
              roomImpulseReverb: "coastal_open_air_fog",
              portraitEmotion: "urgent",
            },
          },
          condition: {
            requiredClues: ["clue_pythia_tessa_conspiracy_emails"],
          },
          nextNodeId: "mira_mask_cracks_warning",
        },
        {
          choiceId: "sign_off_mira_lagoon",
          text: "Break a leg with keynote prep. I'll look around the colonnade.",
          playerLine: {
            lineId: "act4_mira_013",
            speakerId: "sleuth",
            text: "I'll let you prep for your board, {{suspects.suspect_palace.firstName}}. Those weeping-maiden acoustics under the rotunda are calling my name.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Crisp, polite detective exit",
              speakingRate: 1.0,
              roomImpulseReverb: "coastal_open_air_fog",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },
    mira_grants_scintillator_gobos: {
      nodeId: "mira_grants_scintillator_gobos",
      kind: "exchange",
      lines: [
        {
          lineId: "act4_mira_014",
          speakerId: "suspect_palace",
          text: "Wait—you actually read Bernard Maybeck's 1915 Panama-Pacific lighting specs? My stage tech quit at six to join an autonomous drone seed round in SOMA.",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt: "Genuine surprise mixed with opportunistic relief",
            speakingRate: 1.05,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act4_mira_015",
          speakerId: "suspect_palace",
          text: "Here's the crate of reproduction Red, Amber, Emerald, and Cobalt carbon-arc glass gobos, plus Maybeck's original Scintillator color chart—Terra Cotta Dawn, Lagoon Violet, and Gilded Ivory. Lock all six columns in, and I'll step straight out onto the lagoon stage for a full mic run.",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt: "Brisk executive delegation handing over equipment",
            speakingRate: 1.04,
            roomImpulseReverb: "coastal_open_air_fog",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "mira_main_interrogation_hub",
    },
    mira_valuation_and_manuscripts: {
      nodeId: "mira_valuation_and_manuscripts",
      kind: "exchange",
      lines: [
        {
          lineId: "act4_mira_016",
          speakerId: "suspect_palace",
          text: "Tech blogs love blood in the water, {{protagonist.firstName}}. Every frontier lab burns compute cash before a sixty-million-dollar Series B close! Our Presidio partnership was pure ground-truth heritage model training—aligning multimodal weights on charred 1906 earthquake and 1907 Cliff House vellum.",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt:
              "Effortless Silicon Valley buzzword polish ('ground-truth heritage model', 'multimodal weights') betraying a tight, brittle edge on 'Series B close'",
            speakingRate: 1.05,
            pitchSemitones: 0.2,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "defensive",
          },
        },
        {
          lineId: "act4_mira_017",
          speakerId: "sleuth",
          text: "Except those 'charred vellum' pages contained Colonel Silas {{hostClient.lastName}}'s cipher for a buried 1864 Gold Rush treasury—pretty tempting collateral when investors start auditing your demo.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Coolly pressing the weak spot in her story",
            speakingRate: 1.0,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act4_mira_018",
          speakerId: "suspect_palace",
          text: "If our neural net surfaced a real Civil War discovery, announcing it onstage tonight would triple our valuation legally. Why on earth would I smash display glass in Alamo Square?",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt: "Silky, plausible counter-question with a thin smile",
            speakingRate: 1.02,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "amused",
          },
        },
      ],
      autoAdvanceToNodeId: "mira_main_interrogation_hub",
    },
    mira_confront_oracle_board: {
      nodeId: "mira_confront_oracle_board",
      kind: "exchange",
      lines: [
        {
          lineId: "act4_mira_019",
          speakerId: "suspect_palace",
          text: "Ah—one of our early Marina edge-inference dev kits! Look at the rev stamp: we donated two dozen beta boards to Bay Area museum fellowships and university hackathons last winter.",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt: "Half-beat freeze before pivoting smoothly into corporate plausible deniability",
            speakingRate: 1.06,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act4_mira_020",
          speakerId: "suspect_palace",
          text: "Though I have to admit... wiring modern computer vision onto {{throwbackProtagonist.fullName}}'s 1907 brass cam-gears? Whoever built that hybrid lock has exquisite taste in San Francisco engineering.",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt: "Unable to hide a flash of vain creator's pride",
            speakingRate: 1.0,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "amused",
          },
        },
      ],
      autoAdvanceToNodeId: "mira_main_interrogation_hub",
    },
    mira_confront_syndicate_and_lidar: {
      nodeId: "mira_confront_syndicate_and_lidar",
      kind: "exchange",
      lines: [
        {
          lineId: "act4_mira_021",
          speakerId: "suspect_palace",
          text: "You pulled a raw {{seriesEasterEggs.autonomousTaxiBrand}} 905-nanometer point-cloud? Okay, color me impressed—most detectives wouldn't know time-of-flight laser scatter from fog drizzle.",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt: "Startled respect, eyes narrowing as her mental calculus shifts",
            speakingRate: 1.03,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act4_mira_022",
          speakerId: "suspect_palace",
          text: "As for the {{suspects.suspect_wharf.lastName}}s, my great-grandfather's Pacific Heights steamships stopped feuding with Pier 43 rum-runners before the Golden Gate Bridge had paint on it. And if your LiDAR caught a federal Presidio SUV rack... shouldn't you be asking {{suspects.suspect_presidio.fullName}} who drove it?",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt: "Sharp, calculated pivot subtly throwing her co-conspirator toward the spotlight",
            speakingRate: 1.01,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "defensive",
          },
        },
      ],
      autoAdvanceToNodeId: "mira_main_interrogation_hub",
    },
    mira_confront_deepfake_audio: {
      nodeId: "mira_confront_deepfake_audio",
      kind: "exchange",
      lines: [
        {
          lineId: "act4_mira_023",
          speakerId: "suspect_palace",
          text: "Careful, {{protagonist.firstName}}. Half of {{suspects.suspect_palace.companyName}}'s heritage pitch is synthesizing historical voices for museum audio tours—which means {{suspects.suspect_presidio.fullName}} had full API credentials to our acoustic sandbox at The Presidio.",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt: "Lowered voice, tense and defensive beside the dark water",
            speakingRate: 1.04,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "defensive",
          },
        },
        {
          lineId: "act4_mira_024",
          speakerId: "sleuth",
          text: "You're awfully quick to point at {{suspects.suspect_presidio.firstName}}—considering your backstage compute rack is ten yards behind that curtain.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Quietly locking eyes, letting the silence hang",
            speakingRate: 0.98,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "mira_main_interrogation_hub",
    },
    mira_mask_cracks_warning: {
      nodeId: "mira_mask_cracks_warning",
      kind: "exchange",
      lines: [
        {
          lineId: "act4_mira_025",
          speakerId: "suspect_palace",
          text: "...You bypassed a custom silicon XOR firewall in under nine moves? Do you want a principal security grant, or are you determined to torch my sixty-million-dollar Series B before midnight?!",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt:
              "Stunned silence before '...' then a hushed, rattled whisper—effortless Cerebral Valley buzzword armor shattering into raw Series B panic",
            speakingRate: 1.07,
            pitchSemitones: 0.4,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act4_mira_026",
          speakerId: "suspect_palace",
          text: "Listen to me—I set down the ceremonial matcha when things turned physical! I only built the digital smoke screen; {{suspects.suspect_presidio.firstName}} holds the federal Alcatraz keys, and she's already circling this rotunda waiting for the third ring. If you open {{throwbackProtagonist.fullName}}'s vault under the dome... watch the sky!",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt:
              "Breathless, genuinely frightened warning glancing up toward the dark coffered dome, sharp pause before 'watch the sky!'",
            speakingRate: 1.09,
            pitchSemitones: 0.3,
            roomImpulseReverb: "coastal_open_air_fog",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};
