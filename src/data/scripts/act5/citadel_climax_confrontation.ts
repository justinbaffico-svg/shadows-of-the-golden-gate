import type { DialogueTree } from "../../../contracts/index.js";

/**
 * Act V Part 2 — Cellhouse "Broadway" Double-Cross, Buried 1859 Brick Citadel Descent,
 * Full Two-Layer Culprit Twist Confrontation, and 1854 Gold Rush Assay & Triad Vault Climax.
 *
 * Aligns with `src/data/story-dag.json` nodes:
 * - `act5_broadway_confrontation_and_hatch`
 * - `act5_enter_1859_citadel_antechamber`
 * - `act5_puzzle_13_assay_triad_vault_finale`
 */

export const ACT5_BROADWAY_DOUBLE_CROSS_TREE: DialogueTree = {
  treeId: "tree_act5_broadway_double_cross",
  act: 5,
  era: "2026",
  zoneId: "zone_7b_cellhouse_broadway",
  primarySpeakerId: "suspect_presidio",
  entryNodeId: "broadway_mira_locked_in_cell",
  nodes: {
    broadway_mira_locked_in_cell: {
      nodeId: "broadway_mira_locked_in_cell",
      kind: "exchange",
      lines: [
        {
          lineId: "act5_broadway_001",
          speakerId: "suspect_palace",
          text: "Hello?! Somebody—wait... {{protagonist.firstName}}?! Over here, Cell Fourteen-D on Broadway! Don't look so smug—your prim, tweed-jacketed Presidio curator just slammed a 1934 steel bar-lock on me!",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt:
              "Raw, humiliated shout rattling iron bars inside a cavernous concrete cellblock, sharp breath break after 'Somebody—wait...'",
            speakingRate: 1.09,
            pitchSemitones: 0.4,
            roomImpulseReverb: "alcatraz_steel_cellhouse",
            sfxCueBefore: "sfx_munition_grate_slam",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act5_broadway_002",
          speakerId: "sleuth",
          text: "{{suspects.suspect_palace.fullName}}—locked inside an Alcatraz solitary cell in a bespoke keynote blazer. Let me guess: your 'ground-truth heritage partnership' didn't survive the boat ride?",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Dry, bone-clean detective wit echoing down deserted Cellhouse Broadway, slight pause before the devastating callback",
            speakingRate: 0.99,
            roomImpulseReverb: "alcatraz_steel_cellhouse",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act5_broadway_003",
          speakerId: "suspect_palace",
          text: "{{suspects.suspect_presidio.firstName}} hijacked my own security quadcopter at the Palace sub-plinth, snatched the Sentinel Ring, and marched me in here at flare-pistol point the second I handed over our OCR translation of Colonel {{hostClient.lastName}}'s vault!",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt:
              "Bitter, breathless fury—all Cerebral Valley polish stripped away behind cold 1930s steel",
            speakingRate: 1.07,
            pitchSemitones: 0.3,
            roomImpulseReverb: "alcatraz_steel_cellhouse",
            portraitEmotion: "defensive",
          },
        },
      ],
      autoAdvanceToNodeId: "broadway_interrogate_mira_hub",
    },
    broadway_interrogate_mira_hub: {
      nodeId: "broadway_interrogate_mira_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act5_broadway_004",
          speakerId: "suspect_palace",
          text: "Look down the center aisle—{{suspects.suspect_presidio.firstName}}'s right by the iron Citadel floor grating trying to force the 1859 lock! What else do you need to hear before she floods half the Rock?",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt: "Urgent, cornered co-conspirator bargaining from behind bars",
            speakingRate: 1.06,
            roomImpulseReverb: "alcatraz_steel_cellhouse",
            portraitEmotion: "urgent",
          },
        },
      ],
      choices: [
        {
          choiceId: "press_mira_on_tech_hauntings",
          text: "Admit your half first: the hacked Penny Arcade Oracle, the 600V wiretap, and cloning {{hostClient.firstName}}'s voice.",
          playerLine: {
            lineId: "act5_broadway_005",
            speakerId: "sleuth",
            text: "For the record, {{suspects.suspect_palace.firstName}}: you wired edge-AI cameras and {{hostClient.fullName}}'s cloned voice into {{suspects.suspect_cable.firstName}}'s 1907 Penny Arcade machine, tapped the 600-volt cable vault, and spoofed {{suspects.suspect_wharf.firstName}}'s boats.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Firm, uncompromising investigator locking down a full confession",
              speakingRate: 1.01,
              roomImpulseReverb: "alcatraz_steel_cellhouse",
              portraitEmotion: "determined",
            },
          },
          nextNodeId: "mira_confesses_layer_two",
        },
        {
          choiceId: "confront_tessa_at_broadway_hatch",
          text: "Release the emergency cell safety latch and confront {{suspects.suspect_presidio.fullName}} at the Broadway floor hatch!",
          playerLine: {
            lineId: "act5_broadway_006",
            speakerId: "sleuth",
            text: "Powerhouse bus is live—I'll pop your cell's fire-egress latch once {{suspects.suspect_presidio.fullName}} is away from that Citadel grate. Step away from the hatch, {{suspects.suspect_presidio.title}} {{suspects.suspect_presidio.lastName}}!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Commanding shout echoing down the three-tier concrete cellblock",
              speakingRate: 1.04,
              roomImpulseReverb: "alcatraz_steel_cellhouse",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredFlags: [
              "solved_puzzle_06_alcatraz_powerhouse",
              "culprit_snatched_sentinel_ring_at_palace",
            ],
          },
          effects: {
            setFlags: [
              "rescued_mira_from_casemate",
              "confronted_tessa_at_citadel",
              "recovered_snatched_sentinel_ring",
              "passage_7b_alcatraz_citadel_hatch_open",
            ],
            clearFlags: ["culprit_snatched_sentinel_ring_at_palace"],
            grantItems: ["item_broadway_citadel_hatch_key"],
          },
          nextNodeId: "tessa_broadway_confrontation",
        },
        {
          choiceId: "step_back_down_aisle",
          text: "Stay quiet behind the cellblock pillar and observe {{suspects.suspect_presidio.firstName}} first.",
          playerLine: {
            lineId: "act5_broadway_007",
            speakerId: "sleuth",
            text: "Keep your voice down a second—let me see what {{suspects.suspect_presidio.firstName}} is doing at that floor grating.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Hushed tactical whisper behind the steel cellblock pillar, eyes locked on the hatch",
              speakingRate: 0.98,
              roomImpulseReverb: "alcatraz_steel_cellhouse",
              portraitEmotion: "suspicious",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },
    mira_confesses_layer_two: {
      nodeId: "mira_confesses_layer_two",
      kind: "exchange",
      lines: [
        {
          lineId: "act5_broadway_008",
          speakerId: "suspect_palace",
          text: "Fine—yes! {{suspects.suspect_palace.companyName}}'s ground-truth heritage model hallucinated half our investor demo until it hit {{throwbackProtagonist.fullName}}'s real 1907 Cliff House scraps! I needed a live treasure miracle to save our sixty-million-dollar Series B, so I turned the Wharf's antique Oracle into our encrypted dead-drop and synthesized that 1:30 AM harbor call.",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt:
              "Exhausted exhale on 'Fine—yes!', then a raw, unvarnished founder confession echoing off cellhouse iron",
            speakingRate: 1.05,
            roomImpulseReverb: "alcatraz_steel_cellhouse",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act5_broadway_009",
          speakerId: "suspect_palace",
          text: "But I never set foot inside {{hostClient.lastName}} House, and I never locked you in Fort Point! That was all {{suspects.suspect_presidio.firstName}}—and she brought a forged lead-cored 1854 gold slug down there to cheat the treasury scale!",
          voiceMeta: {
            googleVoicePreset: "mira_founder_polished_alto",
            stylePrompt: "Urgent warning pointing toward the floor grating",
            speakingRate: 1.07,
            roomImpulseReverb: "alcatraz_steel_cellhouse",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: "broadway_interrogate_mira_hub",
    },
    tessa_broadway_confrontation: {
      nodeId: "tessa_broadway_confrontation",
      kind: "exchange",
      lines: [
        {
          lineId: "act5_broadway_010",
          speakerId: "suspect_presidio",
          text: "You synchronized the 1939 powerhouse?! Honestly, {{protagonist.firstName}}... you are the most maddeningly persistent amateur who ever set foot in my archive.",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Ice-cold academic mask dropping completely—taut pause after her name, venomous precision echoing down the cellblock",
            speakingRate: 0.99,
            pitchSemitones: -0.3,
            roomImpulseReverb: "alcatraz_steel_cellhouse",
            portraitEmotion: "defensive",
          },
        },
        {
          lineId: "act5_broadway_011",
          speakerId: "sleuth",
          text: "It's over, {{suspects.suspect_presidio.fullName}}. You stole only ONE ring at the Palace—I still hold the Bastion Ring from Fort Point and {{throwbackProtagonist.fullName}}'s Sea-Cliff Ring from the 1907 Oracle. Without all three Triad rings, you can't open Colonel {{hostClient.lastName}}'s door.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Calm, fearless command holding up the two interlocking gold-and-brass rings",
            speakingRate: 0.99,
            roomImpulseReverb: "alcatraz_steel_cellhouse",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act5_broadway_012",
          speakerId: "suspect_presidio",
          text: "Who said I needed the outer rings when a hydraulic spreader and a counterweight slug will trip the inner bolt?! Stay back—once I drop the Citadel moat gate from below, nobody reaches that vault until my buyer clears the Golden Gate!",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Desperate, ruthless gamble—sharp breathless snap before 'Stay back—', urgent scramble echoing down the iron ladder",
            speakingRate: 1.1,
            roomImpulseReverb: "alcatraz_steel_cellhouse",
            sfxCueAfter: "sfx_brass_key_unlock",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act5_broadway_013",
          speakerId: "sleuth",
          text: "She caught her coat on the Broadway grate bar—dropped both the snatched Sentinel Ring AND the 1859 wrought-iron Citadel hatch key! Hold tight on the upper tier, {{suspects.suspect_palace.firstName}}—Coast Guard cutters are inbound, and I have to stop {{suspects.suspect_presidio.firstName}} before she trips a Civil War flood-trap!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Fast, breathless triumph after 'grate bar—', pivoting into urgent command echoing up the steel cellblock tiers",
            speakingRate: 1.07,
            roomImpulseReverb: "alcatraz_steel_cellhouse",
            sfxCueBefore: "sfx_brass_key_unlock",
            sfxCueAfter: "music_stem_08_citadel_rising_tide",
            portraitEmotion: "urgent",
          },
        },
      ],
      choices: [
        {
          choiceId: "descend_into_1859_brick_citadel",
          text: "Unlock the Broadway floor grating and descend into the buried 1859 Civil War Brick Citadel!",
          playerLine: {
            lineId: "act5_broadway_014",
            speakerId: "sleuth",
            text: "Three rings united at last. Down into the 1859 Citadel!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt:
                "Quiet, steely satisfaction on 'Three rings united at last', pause, then fearless finale resolve descending the iron rungs",
              speakingRate: 1.02,
              roomImpulseReverb: "citadel_flooded_masonry",
              portraitEmotion: "determined",
            },
          },
          effects: {
            transitionToZoneId: "zone_7c_brick_citadel_vault",
          },
          nextNodeId: null,
        },
      ],
    },
  },
};

export const ACT5_CITADEL_VAULT_SHOWDOWN_TREE: DialogueTree = {
  treeId: "tree_act5_citadel_vault_showdown",
  act: 5,
  era: "2026",
  zoneId: "zone_7c_brick_citadel_vault",
  primarySpeakerId: "suspect_presidio",
  entryNodeId: "citadel_antechamber_descent",
  nodes: {
    citadel_antechamber_descent: {
      nodeId: "citadel_antechamber_descent",
      kind: "exchange",
      onEnterEffects: {
        grantItems: ["item_1854_octagonal_gold_slugs"],
        unlockClues: ["clue_1854_assay_specific_gravity_table"],
        sfxCue: "music_stem_08_citadel_rising_tide",
      },
      lines: [
        {
          lineId: "act5_citadel_001",
          speakerId: "sleuth",
          text: "Incredible... An entire 1859 red-brick Civil War fortress preserved whole underneath the concrete prison floor—complete with a dry moat, iron gunports, and Colonel Silas {{hostClient.lastName}}'s 1864 Columbiad Treasury Door!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Breathtaking awe echoing across subterranean flooded brick arches",
            speakingRate: 0.99,
            roomImpulseReverb: "citadel_flooded_masonry",
            sfxCueBefore: "music_stem_08_citadel_rising_tide",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act5_citadel_002",
          speakerId: "suspect_presidio",
          text: "Don't touch another step, {{protagonist.firstName}}! Something's wrong with {{hostClient.lastName}}'s cursed counterweight rack—the moment I touched the assay casket, the outer moat portcullis dropped on my sleeve and bay tidewater started pouring into the cistern!",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt: "Panicked mastermind pinned inside the side casemate arch as dark bay water rises",
            speakingRate: 1.09,
            roomImpulseReverb: "citadel_flooded_masonry",
            sfxCueBefore: "sfx_sluice_wheel_groan",
            portraitEmotion: "urgent",
          },
        },
        {
          lineId: "act5_citadel_003",
          speakerId: "sleuth",
          text: "Because Colonel {{hostClient.lastName}} was a Union Chief Ordnance Engineer, {{suspects.suspect_presidio.firstName}}! Look at this 1864 brass specific-gravity plate beside the eight octagonal $50 gold slugs—you mixed your buyer's lead-cored counterfeit into the casket, and only disarming the true Triad lock will shut the tidal sluice!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Commanding clarity over rushing subterranean tidewater",
            speakingRate: 1.04,
            roomImpulseReverb: "citadel_flooded_masonry",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "citadel_mastermind_reckoning_hub",
    },
    citadel_mastermind_reckoning_hub: {
      nodeId: "citadel_mastermind_reckoning_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act5_citadel_004",
          speakerId: "suspect_presidio",
          text: "The water's already over my ankles! Open the treasury door first and we can argue provenance on dry ground!",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt: "Shrill desperation echoing off wet Civil War brickwork",
            speakingRate: 1.1,
            roomImpulseReverb: "citadel_flooded_masonry",
            portraitEmotion: "flustered",
          },
        },
      ],
      choices: [
        {
          choiceId: "expose_full_two_layer_plot",
          text: "[Clues: Audit, LiDAR & Spectrogram] Confess how you framed the {{suspects.suspect_wharf.lastName}}s, robbed {{hostClient.lastName}} House, and locked me in Fort Point!",
          playerLine: {
            lineId: "act5_citadel_005",
            speakerId: "sleuth",
            text: "While I calibrate this balance beam, let's get the truth on tape: you embezzled four hundred twelve thousand eight hundred dollars from the Fort Point endowment, used {{suspects.suspect_palace.companyName}}'s 1907 OCR breakthrough, cut {{hostClient.lastName}} House's power, and planted a pawnshop {{suspects.suspect_wharf.lastName}} cufflink—right in front of a {{seriesEasterEggs.autonomousTaxiBrand}} 905-nanometer LiDAR scanner!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt:
                "Unshakeable climax indictment—measured, rhythmic precision cutting cleanly through the roar of rising bay water",
              speakingRate: 1.02,
              roomImpulseReverb: "citadel_flooded_masonry",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredClues: [
              "clue_presidio_bunker_embezzlement_audit",
              "clue_lidar_planted_cufflink_proof",
              "clue_spectrogram_presidio_foghorn_signature",
            ],
          },
          nextNodeId: "tessa_full_mastermind_confession",
        },
        {
          choiceId: "solve_assay_and_triad_vault_finale",
          text: "Weigh the 1854 octagonal $50 gold slugs by water displacement and interlock all three Triad Rings!",
          playerLine: {
            lineId: "act5_citadel_006",
            speakerId: "sleuth",
            text: "Archimedes never lies: a lead-or-tungsten core that matches fifty dollars of 1854 California gold in air has lower density—so it displaces extra milliliters in the cylinder! Out goes the fake slug, and in go the Bastion, Sea-Cliff, and Sentinel Rings!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Triumphant scientific precision under high-stakes rising-tide tension",
              speakingRate: 1.04,
              roomImpulseReverb: "citadel_flooded_masonry",
              sfxCueBefore: "sfx_gold_slug_water_plunge",
              sfxCueAfter: "sfx_triad_vault_interlock",
              portraitEmotion: "determined",
            },
          },
          condition: {
            requiredFlags: ["recovered_snatched_sentinel_ring"],
            requiredItems: [
              "item_1854_octagonal_gold_slugs",
              "item_artifact_bastion_ring",
              "item_artifact_sea_cliff_ring",
              "item_artifact_sentinel_ring",
            ],
            requiredClues: ["clue_1854_assay_specific_gravity_table"],
          },
          // Opens the timed assay / flood-trap finale only. Solving it completes the DAG puzzle
          // node (solved flag, slug consumption, treasury manifest clue); the conversation then
          // resumes into the treasury cinematic, whose node carries the epilogue transition.
          // Backing out changes nothing (QA-14).
          effects: {
            triggerPuzzleId: "puzzle_13_assay_balance_triad_vault",
          },
          nextNodeId: "treasury_opened_and_culprits_arrested",
        },
        {
          choiceId: "examine_assay_table_carefully",
          text: "Double-check the 1864 specific-gravity & 2:1 gear-ratio plate before slotting a slug.",
          playerLine: {
            lineId: "act5_citadel_007",
            speakerId: "sleuth",
            text: "One wrong ingot drops the flood-gate—let me verify the 1864 displacement markings first.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt:
                "Taut, measured focus over rushing bay water, deliberate pause after 'flood-gate—' before checking the brass plate",
              speakingRate: 1.0,
              roomImpulseReverb: "citadel_flooded_masonry",
              portraitEmotion: "curious",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },
    tessa_full_mastermind_confession: {
      nodeId: "tessa_full_mastermind_confession",
      kind: "exchange",
      lines: [
        {
          lineId: "act5_citadel_008",
          speakerId: "suspect_presidio",
          text: "Do you have any idea how insultingly little a federal curator makes while tech founders like {{suspects.suspect_palace.fullName}} raise sixty million on a slide deck?! For twenty years I guarded rusted ordnance while Washington let Fort Point crumble into the surf!",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Explosive, long-repressed academic bitterness cracking wide open across wet subterranean brickwork",
            speakingRate: 1.06,
            pitchSemitones: 0.4,
            roomImpulseReverb: "citadel_flooded_masonry",
            portraitEmotion: "defensive",
          },
        },
        {
          lineId: "act5_citadel_009",
          speakerId: "suspect_presidio",
          text: "When {{suspects.suspect_palace.companyName}}'s scan reconstructed {{throwbackProtagonist.fullName}}'s burned 1907 notes, I saw unminted 1854 San Francisco Assay slugs that weren't on a single government ledger! Yes—I took the Presidio SUV to Alamo Square, I recorded {{suspects.suspect_palace.firstName}}'s voice-clone prompt on the Battery Overlook, and I wedged that Fort Point magazine drop-bar to buy twelve hours! Now STOP THE WATER!",
          voiceMeta: {
            googleVoicePreset: "tessa_curator_clipped_mezzo",
            stylePrompt:
              "Breathless, defiant confession breaking into raw, shivering panic on 'Now STOP THE WATER!' as icy bay tidewater surges",
            speakingRate: 1.11,
            pitchSemitones: 0.6,
            roomImpulseReverb: "citadel_flooded_masonry",
            sfxCueAfter: "sfx_sluice_wheel_groan",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: "citadel_mastermind_reckoning_hub",
    },
    treasury_opened_and_culprits_arrested: {
      nodeId: "treasury_opened_and_culprits_arrested",
      kind: "cinematic",
      onEnterEffects: {
        transitionToZoneId: "zone_1a_parlor",
      },
      lines: [
        {
          lineId: "act5_citadel_010",
          speakerId: "sleuth",
          text: "Seven genuine 1854 octagonal gold slugs balanced—and Bastion, Sea-Cliff, and Sentinel aligned across the Golden Gate relief! Listen to those 1864 bronze bolts retract... and the tidal flood-sluice is draining right back into the bay!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Exhilarated awe as a 160-year-old vault door swings ponderously open",
            speakingRate: 1.0,
            roomImpulseReverb: "citadel_flooded_masonry",
            sfxCueBefore: "sfx_triad_vault_interlock",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act5_citadel_011",
          speakerId: "sleuth",
          text: "Look inside the masonry magazine: stacks of unminted 1854 San Francisco Assay plates gleaming like the day the Union sealed them, Colonel Silas {{hostClient.lastName}}'s electromagnetic harbor-mine blueprints, and the original Triad Treasury Manifest!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Breathless, reverent wonder stepping up to the unsealed 1864 brick chamber, soft pause after 'magazine:', warm awe on 'original Triad Treasury Manifest!'",
            speakingRate: 0.98,
            roomImpulseReverb: "citadel_flooded_masonry",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act5_citadel_012",
          speakerId: "suspect_wharf",
          text: "Coast Guard and National Park Service rangers coming down the Broadway ladder right behind me, {{protagonist.firstName}}! Keep your soggy hands where the marshals can see 'em, {{suspects.suspect_presidio.title}} {{suspects.suspect_presidio.lastName}}—{{suspects.suspect_palace.firstName}}'s already upstairs singing like a Pier 39 sea lion for a plea deal!",
          voiceMeta: {
            googleVoicePreset: "dante_wharf_husky_baritone",
            stylePrompt: "Booming, triumphant waterfront satisfaction arriving down the iron stairs",
            speakingRate: 1.04,
            roomImpulseReverb: "citadel_flooded_masonry",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act5_citadel_013",
          speakerId: "sleuth",
          text: "One hundred sixty years of Golden Gate fog, two eras of fearless women engineers, and not a single missing ingot. Let's bring {{hostClient.fullName}} the good news in the morning.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Warm, triumphant resolution as dawn approaches over the Bay",
            speakingRate: 0.97,
            roomImpulseReverb: "citadel_flooded_masonry",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: null,
    },
  },
};
