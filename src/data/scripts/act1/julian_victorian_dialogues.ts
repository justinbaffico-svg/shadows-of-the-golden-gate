import type { DialogueTree } from "../../../contracts/index.js";

/**
 * Act I — Hawthorne Painted Lady Victorian Investigation &
 * `{{suspects.suspect_victorian.fullName}}` (`suspect_victorian`) Dialogues
 * across Zones 1A–1E (`zone_1a_parlor`, `zone_1b_turret_library`,
 * `zone_1c_guest_bedroom`, `zone_1d_cellar_workshop`, `zone_1e_hidden_staircase`).
 *
 * Aligns 1:1 with `src/data/story-dag.json` Act I Victorian nodes:
 * - `act1_meet_julian_and_show_cufflink`
 * - `act1_inspect_turret_portraits`
 * - `act1_unlock_guest_bedroom_clock`
 * - `act1_puzzle_15_stained_glass_chore`
 * - `act1_cellar_gather_fuses_and_tags`
 * - `act1_puzzle_01_victorian_fuse_box`
 * - `act1_puzzle_16_wainscot_dumbwaiter_passage`
 * - `act1_snoop_trigger_julian_dumbwaiter_bell`
 * - `act1_snoop_discover_secret_study_and_julian_closet`
 * - `act1_unlock_turret_rolltop_desk`
 * - `act1_confront_julian_salvage_herring`
 */

export const ACT1_JULIAN_PARLOR_TREE: DialogueTree = {
  treeId: "act1_julian_parlor_interrogation",
  act: 1,
  era: "2026",
  zoneId: "zone_1a_parlor",
  primarySpeakerId: "suspect_victorian",
  entryNodeId: "julian_parlor_greeting",
  nodes: {
    julian_parlor_greeting: {
      nodeId: "julian_parlor_greeting",
      kind: "hub",
      lines: [
        {
          lineId: "act1_julian_001",
          speakerId: "suspect_victorian",
          text: "Whoa—careful where you step! That's 1886 heart-pine parquet, not a bowling alley, and half the threshold brads are still unseated. You must be {{hostClient.fullName}}'s—'research assistant'?",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Flustered, protective architectural snob, brisk pace, slight theatrical pause after 'Whoa'",
            speakingRate: 1.04,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueBefore: "sfx_floorboard_creak_02",
            portraitEmotion: "flustered",
          },
        },
      ],
      choices: [
        {
          choiceId: "intro_polite_sleuth",
          text: "I'm {{protagonist.fullName}}. {{hostClient.firstName}} asked me to look into last night's break-in.",
          condition: {
            forbiddenFlags: ["met_julian_croft"],
          },
          playerLine: {
            lineId: "act1_julian_002",
            speakerId: "sleuth",
            text: "I'm {{protagonist.fullName}}. {{hostClient.firstName}} asked me to look into last night's break-in while she recovers at St. Mary's.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Warm, poised introduction with quiet authority",
              speakingRate: 1.0,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "neutral",
            },
          },
          effects: {
            setFlags: ["met_julian_croft"],
          },
          nextNodeId: "julian_intro_hush_permit",
        },
        {
          choiceId: "intro_direct_theft",
          text: "Actually, I'm investigating what was stolen from that display case.",
          condition: {
            forbiddenFlags: ["met_julian_croft"],
          },
          playerLine: {
            lineId: "act1_julian_003",
            speakerId: "sleuth",
            text: "Actually, I'm investigating what was pried out of that Civil War display case—and how the thief bypassed the alarm.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Crisp, direct detective cadence testing his reaction",
              speakingRate: 1.02,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "determined",
            },
          },
          effects: {
            setFlags: ["met_julian_croft"],
          },
          nextNodeId: "julian_intro_twelve_hours_late",
        },
        {
          choiceId: "resume_questions_julian",
          text: "I have a few more questions about {{hostClient.lastName}} House, {{suspects.suspect_victorian.firstName}}.",
          condition: {
            requiredFlags: ["met_julian_croft"],
          },
          playerLine: {
            lineId: "act1_julian_004",
            speakerId: "sleuth",
            text: "Got a second, {{suspects.suspect_victorian.firstName}}? A few details in the house still don't add up.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Conversational yet probing follow-up tone",
              speakingRate: 1.01,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "julian_main_hub",
        },
        {
          choiceId: "greeting_sign_off",
          text: "I'll watch the floorboards and let you get back to your spirit level.",
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    julian_intro_hush_permit: {
      nodeId: "julian_intro_hush_permit",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_julian_005",
          speakerId: "suspect_victorian",
          text: "Keep your voice down! If the Alamo Square preservation board hears the word 'break-in,' they'll freeze my seismic permit until next decade. I'm {{suspects.suspect_victorian.fullName}}, lead restoration contractor—and the police already dusted everything, tracked wet fog grit across my freshly oiled dado rail, and left.",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Hushed, exasperated whisper building into fussy craftsman indignation",
            speakingRate: 1.05,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "defensive",
          },
        },
      ],
      autoAdvanceToNodeId: "julian_main_hub",
    },

    julian_intro_twelve_hours_late: {
      nodeId: "julian_intro_twelve_hours_late",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_julian_006",
          speakerId: "suspect_victorian",
          text: "Then you're twelve hours late. I'm {{suspects.suspect_victorian.fullName}}, resident preservationist here at #714 {{hostClient.lastName}} House. Whoever smashed that shadowbox knew the exact brass mortise latch to pry—and didn't lay a finger on a single museum-grade Tiffany sconce on the wall.",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Dry, dramatic appraisal, grudgingly impressed by the burglar's surgical target selection",
            speakingRate: 1.02,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "suspicious",
          },
        },
      ],
      autoAdvanceToNodeId: "julian_main_hub",
    },

    julian_main_hub: {
      nodeId: "julian_main_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act1_julian_007",
          speakerId: "suspect_victorian",
          text: "Make it quick, {{protagonist.firstName}}. Humidity off the Golden Gate swells redwood pocket doors by a sixteenth of an inch every afternoon.",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt: "Impatient craftsman adjusting brass calipers, brisk baritone",
            speakingRate: 1.02,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "neutral",
          },
        },
      ],
      choices: [
        {
          choiceId: "ask_midnight_timeline",
          text: "Walk me through everything that happened here last night.",
          playerLine: {
            lineId: "act1_julian_008",
            speakerId: "sleuth",
            text: "Walk me through last night from the moment you locked up.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Steady, attentive interrogation cadence",
              speakingRate: 1.0,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "julian_blackout_account",
        },
        {
          choiceId: "ask_steiner_street_sightings",
          text: "Did you notice any unfamiliar cars or people lingering around Alamo Square?",
          playerLine: {
            lineId: "act1_julian_009",
            speakerId: "sleuth",
            text: "Did you spot anyone casing the block yesterday—or any cars idling outside when the lights went out?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Inquisitive, canvassing neighborhood details",
              speakingRate: 1.01,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "julian_alamo_tech_rant",
        },
        {
          choiceId: "confront_trident_cufflink",
          text: "Did {{hostClient.firstName}} have any visitors wearing silver twin-trident cufflinks?",
          condition: {
            requiredFlags: ["found_trident_cufflink"],
            requiredClues: ["clue_trident_cufflink_crest"],
            requiredItems: ["item_silver_trident_cufflink"],
          },
          playerLine: {
            lineId: "act1_julian_010",
            speakerId: "sleuth",
            text: "Did {{hostClient.firstName}} have any visitors wearing silver sea-serpent—or twin-trident—cufflinks? I found this wedged beside the shattered glass.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt:
                "Measured reveal of physical evidence, watching his eyes closely",
              speakingRate: 0.98,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "suspicious",
            },
          },
          effects: {
            setFlags: ["confronted_julian_cufflink"],
            sfxCue: "sfx_notebook_pencil_jot",
          },
          nextNodeId: "julian_cufflink_identification",
        },
        {
          choiceId: "bargain_cellar_access",
          text: "Mind if I inspect the cellar electrical panel myself?",
          condition: {
            requiredFlags: ["confronted_julian_cufflink"],
            forbiddenFlags: ["cellar_access_granted_by_julian"],
            timeOfDay: "day",
          },
          playerLine: {
            lineId: "act1_julian_011",
            speakerId: "sleuth",
            text: "Mind if I head down and inspect the cellar fuse panel myself?",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Casual, helpful request masking detective persistence",
              speakingRate: 1.01,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "curious",
            },
          },
          effects: {
            setFlags: ["cellar_access_granted_by_julian"],
          },
          nextNodeId: "julian_cellar_bargain",
        },
        {
          choiceId: "report_stained_glass_done",
          text: "Your 1886 stained-glass fanlight is assembled and leaded on the cellar bench.",
          condition: {
            requiredFlags: ["solved_puzzle_15_stained_glass"],
            forbiddenFlags: ["solved_puzzle_01_fuse_box"],
          },
          playerLine: {
            lineId: "act1_julian_012",
            speakerId: "sleuth",
            text: "Your stained-glass fanlight is pieced together on the cellar light table—not a single ruby, amber, or emerald border clashing.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Lightly amused pride after finishing a tricky restoration chore",
              speakingRate: 1.02,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "amused",
            },
          },
          nextNodeId: "julian_stained_glass_praise",
        },
        {
          choiceId: "ask_portraits_and_dumbwaiter",
          text: "Why do the 1886 turret portraits show these parlor gasolier valves turned to specific angles?",
          condition: {
            requiredClues: ["clue_hawthorne_family_portraits"],
            forbiddenFlags: ["passage_1e_victorian_staircase_open"],
          },
          playerLine: {
            lineId: "act1_julian_013",
            speakerId: "sleuth",
            text: "I noticed the three 1886 {{hostClient.lastName}} portraits upstairs all paint the parlor gasolier keys at deliberate angles—and there's a cold draft coming right through this wainscoting.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Observant, testing whether the contractor knows about the hidden stair",
              speakingRate: 0.99,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "suspicious",
            },
          },
          nextNodeId: "julian_wainscot_evasion",
        },
        {
          choiceId: "confront_salvage_receipts",
          text: "We need to talk about your Napa debt notices and those North Beach salvage receipts, {{suspects.suspect_victorian.firstName}}.",
          condition: {
            requiredFlags: ["snooped_julian_blueprint_closet"],
            requiredClues: ["clue_julian_salvage_pawn_receipt"],
            forbiddenFlags: ["confronted_julian_salvage_debt"],
          },
          playerLine: {
            lineId: "act1_julian_014",
            speakerId: "sleuth",
            text: "We need to talk about the Napa lawsuit arrears in your blueprint closet, {{suspects.suspect_victorian.firstName}}—and why North Beach Architectural Salvage paid you cash for 1886 redwood moldings on the exact night {{hostClient.firstName}}'s cellar sensor was unhooked.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt:
                "Firm, unmistakable detective confrontation backed by hard documentary proof",
              speakingRate: 0.98,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "determined",
            },
          },
          effects: {
            setFlags: ["confronted_julian_salvage_debt"],
            sfxCue: "sfx_notebook_pencil_jot",
          },
          nextNodeId: "julian_salvage_confession_part1",
        },
        {
          choiceId: "ask_presidio_curator_lead",
          text: "Tell me again about {{suspects.suspect_presidio.fullName}}'s visit with the {{suspects.suspect_palace.companyName}} engineer.",
          condition: {
            requiredFlags: ["confronted_julian_salvage_debt"],
          },
          playerLine: {
            lineId: "act1_julian_015",
            speakerId: "sleuth",
            text: "Tell me everything you remember about {{suspects.suspect_presidio.fullName}} visiting the parlor with {{suspects.suspect_palace.companyName}}.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Focused follow-up pinning down the next lead",
              speakingRate: 1.0,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "julian_presidio_lead_details",
        },
        {
          choiceId: "hub_polite_sign_off",
          text: "I'll let you get back to your woodwork, {{suspects.suspect_victorian.firstName}}.",
           playerLine: {
            lineId: "act1_julian_016",
            speakerId: "sleuth",
            text: "I'll let you get back to your woodwork, {{suspects.suspect_victorian.firstName}}.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Polite, brisk detective sign-off",
              speakingRate: 1.02,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "neutral",
            },
          },
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    julian_blackout_account: {
      nodeId: "julian_blackout_account",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_julian_017",
          speakerId: "suspect_victorian",
          text: "I bolted the front vestibule at ten sharp, retreated to my drafting table in the carriage annex, and put noise-canceling headphones on while hand-burnishing copper transom cames. Right around midnight, every circuit in the main house blinked dead. Next thing I heard was {{hostClient.firstName}} calling from the back landing—she'd tripped in the dark chasing whoever sprinted down the tradesman's alley.",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Over-rehearsed alibi with fussy millwork pride on 'hand-burnishing', slight defensive rush toward the end",
            speakingRate: 1.02,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "neutral",
          },
        },
        {
          lineId: "act1_julian_018",
          speakerId: "sleuth",
          text: "Every circuit blinked out right before the perimeter alarm could trip? That's awfully polite timing for a random blackout.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Polite surface smile over dry, surgical detective skepticism",
            speakingRate: 0.99,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act1_julian_019",
          speakerId: "suspect_victorian",
          text: "Have you looked at that cellar panel?! Half this mansion still runs on cloth-wrapped knob-and-tube 110-volt wiring laid before the 1906 earthquake—and nobody touches my basement junction box without knowing Ohm's Law! Gang the dumbwaiter hoist and a parlor chandelier onto the wrong rail, and an Edison glass fuse pops like a flashbulb!",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Prickly, defensive flare-up over the basement wiring, sharp vocal stress on 'looked', voice rising half a step in theatrical bluster",
            speakingRate: 1.06,
            pitchSemitones: 0.3,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "flustered",
          },
        },
      ],
      autoAdvanceToNodeId: "julian_main_hub",
    },

    julian_alamo_tech_rant: {
      nodeId: "julian_alamo_tech_rant",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_julian_020",
          speakerId: "suspect_victorian",
          text: "Unfamiliar people? Half of 'Cerebral Valley' treats Alamo Square like an open-air Series A pitch deck! Last month some twenty-four-year-old AI founder turned the 1889 Stick-Eastlake two doors down into an 'agentic hacker house'—ripped out hand-turned Honduras mahogany balusters for RGB strip lighting and an oat-milk espresso robot! It's architectural vandalism!",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Full-throated Victorian millwork snob rant, dripping contempt on 'agentic hacker house' and 'espresso robot'",
            speakingRate: 1.06,
            pitchSemitones: 0.4,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act1_julian_021",
          speakerId: "suspect_victorian",
          text: "Though... now that you ask, when I ran out to the curb waiting for {{hostClient.firstName}}'s ambulance just past midnight, one of those uncanny driverless white {{seriesEasterEggs.autonomousTaxiBrand}} EVs was finishing a three-point turn on Steiner Street in the pea-soup fog. Spinning laser crown whirring away, empty front seats.",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Sudden drop from theatrical bluster into a quieter, genuinely unsettled recollection after 'Though...'",
            speakingRate: 0.98,
            pitchSemitones: -0.2,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: "julian_main_hub",
    },

    julian_cufflink_identification: {
      nodeId: "julian_cufflink_identification",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_julian_022",
          speakerId: "suspect_victorian",
          text: "Hold on—bring that under the bay window. That's not a sea serpent. That's the twin-trident harbor crest of {{suspects.suspect_wharf.lastName}} Bay Shipping down at Fisherman's Wharf.",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Squinting closely, hushed conspiratorial realization",
            speakingRate: 0.97,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act1_julian_023",
          speakerId: "sleuth",
          text: "You recognize the crest that fast?",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Quick, pointed detective follow-up after a half-beat pause, dryly skeptical inflection on 'that fast?'",
            speakingRate: 1.02,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act1_julian_024",
          speakerId: "suspect_victorian",
          text: "Everyone in San Francisco knows that name. Half the waterfront swears the {{suspects.suspect_wharf.lastName}} family ran rum and hot antiquities through Shanghaiing tunnels for seventy years; the other half buys sourdough clam chowder from them on Pier 43. Better yet—{{suspects.suspect_wharf.fullName}} stood right on {{hostClient.firstName}}'s front stoop three days ago arguing over some 19th-century tidal chart!",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Eager gossip eager to point suspicion away from the house toward Fisherman's Wharf",
            speakingRate: 1.03,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: "julian_main_hub",
    },

    julian_cellar_bargain: {
      nodeId: "julian_cellar_bargain",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_julian_025",
          speakerId: "suspect_victorian",
          text: "Normally I'd say over my dead body. However—my art-glass supplier dumped twenty unsorted ruby, amber, and emerald transom bevels onto the cellar light-table, and if that 1886 fanlight isn't leaded before the insurance adjuster arrives, my restoration bond is toast.",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Haughty refusal pivoting smoothly into a calculating contractor's bargain",
            speakingRate: 1.01,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "amused",
          },
        },
        {
          lineId: "act1_julian_026",
          speakerId: "suspect_victorian",
          text: "Tell you what, detective: piece that stained-glass fanlight frame together without letting two shards of the same color share an edge, and you have full run of the cellar workshop and fuse box. Deal?",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt: "Crisp, expectant challenge with an arched eyebrow",
            speakingRate: 1.0,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "accept_transom_chore_head_down",
          text: "Deal. I'll head down to the cellar workshop and tackle that fanlight right now.",
          playerLine: {
            lineId: "act1_julian_027",
            speakerId: "sleuth",
            text: "Deal. Show me twenty pieces of antique stained glass and a lightbox—I'll have your transom sorted in no time.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Confident, game-for-anything sleuth enthusiasm",
              speakingRate: 1.03,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "determined",
            },
          },
          effects: {
            transitionToZoneId: "zone_1d_cellar_workshop",
            triggerPuzzleId: "puzzle_15_stained_glass_transom",
          },
          nextNodeId: null,
        },
        {
          choiceId: "accept_transom_chore_later",
          text: "Deal—let me ask you one more thing before I head downstairs.",
          playerLine: {
            lineId: "act1_julian_028",
            speakerId: "sleuth",
            text: "You have a deal, {{suspects.suspect_victorian.firstName}}. Let me finish checking upstairs first, then I'll head down to the bench.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Agreeable, organized sleuth pacing her investigation",
              speakingRate: 1.01,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "neutral",
            },
          },
          nextNodeId: "julian_main_hub",
        },
      ],
    },

    julian_stained_glass_praise: {
      nodeId: "julian_stained_glass_praise",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_julian_029",
          speakerId: "suspect_victorian",
          text: "Wait—already?! You actually balanced the emerald miters around the central amber sunburst without a single ruby border collision? Color me impressed, {{protagonist.firstName}}. Go ahead and examine the porcelain knife-switch box—just read the cloth 110-volt wattage tags before you throw anything, or you'll pop every spare glass fuse in the tray.",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Genuine surprise softening into warm craftsman respect and practical electrical advice",
            speakingRate: 1.02,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "amused",
          },
        },
      ],
      autoAdvanceToNodeId: "julian_main_hub",
    },

    julian_wainscot_evasion: {
      nodeId: "julian_wainscot_evasion",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_julian_030",
          speakerId: "suspect_victorian",
          text: "Artistic license! Victorian portrait painters posed sitters beside brass gasoliers for dramatic chiaroscuro—not secret codebooks. And that draft behind the wainscoting is just an old 1886 servant dumbwaiter flue next to my locked blueprint closet. Leave the gas valves alone unless you want the pocket door jamming off its rollers!",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Overly quick dismissal, voice tightening defensively around 'locked blueprint closet'",
            speakingRate: 1.07,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "defensive",
          },
        },
      ],
      autoAdvanceToNodeId: "julian_main_hub",
    },

    julian_salvage_confession_part1: {
      nodeId: "julian_salvage_confession_part1",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_julian_031",
          speakerId: "suspect_victorian",
          text: "You—you went inside my blueprint closet?! Shh—keep your voice down! Okay, yes! That Napa vineyard seismic job bled my firm eighty-four thousand dollars into the red, and the surety receiver threatened to auction my chisels on Friday.",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Stammered gasp of shock collapsing into a hushed, mortified whisper",
            speakingRate: 1.05,
            pitchSemitones: 0.4,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act1_julian_032",
          speakerId: "sleuth",
          text: "Drop the preservationist speech, {{suspects.suspect_victorian.firstName}}. You unhooked {{hostClient.fullName}}'s cellar reed sensor yourself and hauled her 1886 moldings off to North Beach for cash.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Politeness gone—cool, unsparing steel catching a suspect dead to rights in a lie",
            speakingRate: 0.97,
            pitchSemitones: -0.3,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act1_julian_033",
          speakerId: "suspect_victorian",
          text: "Surplus attic offcuts! Only spare egg-and-dart moldings and an unmounted newel cap from the rafters—on a thirty-day buyback ticket so I could redeem every last inch once {{hostClient.firstName}}'s draw check cleared! I unclipped the cellar magnet at nine-thirty, ran the bundle to Columbus Avenue at nine-forty-five, and... I forgot to snap the reed contact back before putting my headphones on at ten.",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Breathless, pleading confession, faltering into guilty quiet on 'and... I forgot'",
            speakingRate: 1.05,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: "julian_salvage_confession_part2",
    },

    julian_salvage_confession_part2: {
      nodeId: "julian_salvage_confession_part2",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_julian_034",
          speakerId: "suspect_victorian",
          text: "I swear on every mortise joint in San Francisco, {{protagonist.firstName}}, I never cut those midnight fuses and I wouldn't know a Civil War Wig-Wag sight from a brass doorknob! Whoever slipped in at midnight got lucky because I left the tradesman's latch sensor dead—and I've been sick to my stomach ever since {{hostClient.firstName}} got hurt.",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Genuine guilt and shaken sincerity, voice dropping low",
            speakingRate: 0.97,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "flustered",
          },
        },
        {
          lineId: "act1_julian_035",
          speakerId: "sleuth",
          text: "You're telling {{hostClient.firstName}} about every stick of trim you pawned the moment she's discharged. Right now, tell me who else knew what was inside that parlor display case—and inside the wall cavity.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Firm accountability pivoting cleanly to the real conspiracy",
            speakingRate: 1.0,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act1_julian_036",
          speakerId: "suspect_victorian",
          text: "Two people saw that cavity besides {{hostClient.firstName}} and me. Last Thursday afternoon, {{suspects.suspect_presidio.fullName}}—the Chief Curator over at The Presidio's Military Archive—came by with a tech specialist from {{suspects.suspect_palace.fullName}}'s startup, {{suspects.suspect_palace.companyName}}. They photographed the 1864 Columbiad plaque and scanned charred 1907 papers {{hostClient.firstName}} pulled from the niche!",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Earnest, eager to help make amends by delivering a vital investigative lead",
            speakingRate: 1.01,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "urgent",
          },
        },
      ],
      autoAdvanceToNodeId: "julian_main_hub",
    },

    julian_presidio_lead_details: {
      nodeId: "julian_presidio_lead_details",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_julian_037",
          speakerId: "suspect_victorian",
          text: "{{suspects.suspect_presidio.fullName}} keeps daytime hours at the red-brick Golden Gate Military Archive in The Presidio, right above Fort Point. If you found {{hostClient.firstName}}'s SF Bay Heritage Transit Pass in her study niche, tap it on the front stoop—it summons a {{seriesEasterEggs.autonomousTaxiBrand}} EV straight through the Presidio gates.",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Helpful, subdued, practical San Francisco transit guidance",
            speakingRate: 0.99,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "neutral",
          },
        },
      ],
      autoAdvanceToNodeId: "julian_main_hub",
    },
  },
};

export const ACT1_TURRET_LIBRARY_TREE: DialogueTree = {
  treeId: "act1_turret_library_investigation",
  act: 1,
  era: "2026",
  zoneId: "zone_1b_turret_library",
  primarySpeakerId: "sleuth",
  entryNodeId: "turret_observatory_hub",
  nodes: {
    turret_observatory_hub: {
      nodeId: "turret_observatory_hub",
      kind: "hub",
      onEnterEffects: {
        sfxCue: "amb_victorian_turret_fog_wind",
      },
      lines: [
        {
          lineId: "act1_turret_001",
          speakerId: "sleuth",
          text: "{{hostClient.firstName}}'s octagonal Turret Library. Even with 'Karl the Fog' pressed right against the curved bay glass, you can almost make out the red towers toward the Golden Gate.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Quiet awe inside a glass-enclosed Victorian turret with mist tapping the panes",
            speakingRate: 0.98,
            roomImpulseReverb: "victorian_turret_glass",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "study_ancestor_portraits",
          text: "Examine the three 1886 {{hostClient.lastName}} family oil portraits along the curved wall.",
          playerLine: {
            lineId: "act1_turret_002",
            speakerId: "sleuth",
            text: "Let's take a closer look at Colonel Silas {{hostClient.lastName}} and the other two 1886 family portraits.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Attentive art-historical scrutiny",
              speakingRate: 1.0,
              roomImpulseReverb: "victorian_turret_glass",
              portraitEmotion: "curious",
            },
          },
          effects: {
            unlockClues: ["clue_hawthorne_family_portraits"],
            sfxCue: "sfx_notebook_pencil_jot",
          },
          nextNodeId: "turret_portraits_valve_angles",
        },
        {
          choiceId: "try_locked_rolltop_desk",
          text: "Try the tambour shutter on {{hostClient.fullName}}'s Eastlake rolltop desk.",
          condition: {
            forbiddenFlags: ["snooped_julian_blueprint_closet"],
          },
          playerLine: {
            lineId: "act1_turret_003",
            speakerId: "sleuth",
            text: "Let's see if {{hostClient.firstName}} left her observatory rolltop desk unlocked.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Testing a heavy wooden tambour lid",
              speakingRate: 1.01,
              roomImpulseReverb: "victorian_turret_glass",
              portraitEmotion: "curious",
            },
          },
          sfxCue: "sfx_locked_latch_rattle",
          nextNodeId: "turret_rolltop_locked",
        },
        {
          choiceId: "unlock_rolltop_desk_with_key",
          text: "Use the ornate brass rolltop key on {{hostClient.fullName}}'s observatory desk.",
          condition: {
            requiredItems: ["item_rolltop_desk_key"],
          },
          playerLine: {
            lineId: "act1_turret_004",
            speakerId: "sleuth",
            text: "This small Eastlake brass key from {{hostClient.firstName}}'s hidden niche should fit the rolltop cylinder.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Eager anticipation sliding a brass key home",
              speakingRate: 1.01,
              roomImpulseReverb: "victorian_turret_glass",
              portraitEmotion: "determined",
            },
          },
          effects: {
            grantItems: ["item_infrared_prism_mirror"],
            unlockClues: ["clue_wayfarer_steiner_sighting"],
            sfxCue: "sfx_brass_key_unlock",
          },
          nextNodeId: "turret_rolltop_opened",
        },
        {
          choiceId: "leave_turret_hub",
          text: "Step back from the turret observatory.",
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    turret_portraits_valve_angles: {
      nodeId: "turret_portraits_valve_angles",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_turret_005",
          speakerId: "sleuth",
          text: "{{protagonist.catchphrases.clueFound}} In every single painting, the artist highlighted a brass parlor gasolier sconce right behind the sitter's shoulder—and each brass stopcock handle is painted at a crisp geometric angle!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Delighted detective breakthrough spotting a visual cipher hidden in oil paint",
            speakingRate: 1.02,
            roomImpulseReverb: "victorian_turret_glass",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act1_turret_006",
          speakerId: "sleuth",
          text: "Portrait One: forty-five degrees. Portrait Two: one hundred thirty-five degrees. Portrait Three: two hundred seventy degrees. Colonel Silas {{hostClient.lastName}} wired a mechanical combination straight into the parlor gasoliers!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Jotting exact angles into her notebook with brisk precision",
            speakingRate: 1.0,
            roomImpulseReverb: "victorian_turret_glass",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: "turret_observatory_hub",
    },

    turret_rolltop_locked: {
      nodeId: "turret_rolltop_locked",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_turret_007",
          speakerId: "sleuth",
          text: "{{protagonist.catchphrases.locked}} {{protagonist.catchphrases.needKey}} The brass cylinder is stamped 'E.H. — Study.' No key on the desk, so wherever {{hostClient.firstName}}'s study is, that's where I'll look.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Classic sleuth observation rattling a locked Victorian rolltop",
            speakingRate: 1.0,
            roomImpulseReverb: "victorian_turret_glass",
            portraitEmotion: "neutral",
          },
        },
      ],
      autoAdvanceToNodeId: "turret_observatory_hub",
    },

    turret_rolltop_opened: {
      nodeId: "turret_rolltop_opened",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_turret_008",
          speakerId: "sleuth",
          text: "The tambour slats roll right up! Inside the pigeonholes: a 90-degree silvered crown-glass prism from {{hostClient.firstName}}'s optical lamp rig—I'll tuck that into my coat—and a printed Alamo Square neighborhood street-sensor log from last night!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Excited discovery as the rolltop opens, cataloging two key finds",
            speakingRate: 1.02,
            roomImpulseReverb: "victorian_turret_glass",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act1_turret_009",
          speakerId: "sleuth",
          text: "Look at timestamp 00:04:18—four minutes into the blackout. A spinning-LiDAR {{seriesEasterEggs.autonomousTaxiBrand}} EV logged an automated three-point turn on Steiner Street right past the tradesman's alley! Even if fog blinded every ordinary doorbell camera on the block, 905-nanometer laser LiDAR sees straight through mist.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Sharp forensic insight connecting autonomous robotaxi sensors to the foggy crime scene",
            speakingRate: 1.0,
            roomImpulseReverb: "victorian_turret_glass",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "turret_observatory_hub",
    },
  },
};

export const ACT1_GUEST_BEDROOM_TREE: DialogueTree = {
  treeId: "act1_guest_bedroom_basecamp",
  act: 1,
  era: "2026",
  zoneId: "zone_1c_guest_bedroom",
  primarySpeakerId: "sleuth",
  entryNodeId: "bedroom_basecamp_hub",
  nodes: {
    bedroom_basecamp_hub: {
      nodeId: "bedroom_basecamp_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act1_bedroom_001",
          speakerId: "sleuth",
          text: "My home base at #714 {{hostClient.lastName}} House—complete with a four-poster redwood bed, a workbench for audio and optical forensics, and a clear sightline down into the side alley.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Comfortable, grounded sleuth settling into her guest quarters",
            speakingRate: 1.0,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "neutral",
          },
        },
      ],
      choices: [
        {
          choiceId: "wind_brass_alarm_clock",
          text: "Unpack the Detective Trunk and wind the antique brass Day/Night alarm clock.",
          condition: {
            forbiddenFlags: ["unlocked_alarm_clock_day_night"],
          },
          playerLine: {
            lineId: "act1_bedroom_002",
            speakerId: "sleuth",
            text: "First things first: unpack my Detective Trunk and wind this twin-bell Victorian brass alarm clock on the nightstand.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Brisk, organized setup energy",
              speakingRate: 1.02,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "determined",
            },
          },
          effects: {
            setFlags: ["unlocked_alarm_clock_day_night"],
            sfxCue: "sfx_wigwag_disc_click",
          },
          nextNodeId: "bedroom_clock_unlocked",
        },
        {
          choiceId: "check_hospital_phone_note",
          text: "Check {{hostClient.fullName}}'s St. Mary's Hospital contact card by the phone.",
          playerLine: {
            lineId: "act1_bedroom_003",
            speakerId: "sleuth",
            text: "There's a St. Mary's Medical Center extension written on the blotter—plus my cell has full bars up here.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Thoughtful, preparing to call contacts",
              speakingRate: 1.0,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "bedroom_phone_reminder",
        },
        {
          choiceId: "inspect_alley_window_latch",
          text: "Look down at the tradesman's alley from the bedroom sash window.",
          playerLine: {
            lineId: "act1_bedroom_004",
            speakerId: "sleuth",
            text: "Let's check the angle from this side window down to the tradesman's gate.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Observant crime-scene reconstruction",
              speakingRate: 1.0,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "curious",
            },
          },
          nextNodeId: "bedroom_alley_sightline",
        },
        {
          choiceId: "leave_bedroom_hub",
          text: "Head back out into {{hostClient.lastName}} House.",
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    bedroom_clock_unlocked: {
      nodeId: "bedroom_clock_unlocked",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_bedroom_005",
          speakerId: "sleuth",
          text: "Mainspring ticks like a charm! Anytime I'm back in this room, I can use this alarm clock to rest until foggy daytime hours or gaslit evening shifts—handy when museums close at dusk and waterfront offices quiet down at night.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Satisfied, clear explanation of her new Day/Night schedule tool",
            speakingRate: 1.01,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "amused",
          },
        },
      ],
      autoAdvanceToNodeId: "bedroom_basecamp_hub",
    },

    bedroom_phone_reminder: {
      nodeId: "bedroom_phone_reminder",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_bedroom_006",
          speakerId: "sleuth",
          text: "I should definitely call {{hostClient.fullName}} to hear what she glimpsed on the back stairs—and once I know what that twin-trident cufflink means, {{phoneFriends.bestFriends.duoLabel}} can dig up San Francisco waterfront and tech-gala background faster than anyone.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Warm appreciation for her phone lifeline team",
            speakingRate: 1.01,
            roomImpulseReverb: "victorian_wood_parlor",
            sfxCueBefore: "sfx_phone_ring_vintage",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "bedroom_basecamp_hub",
    },

    bedroom_alley_sightline: {
      nodeId: "bedroom_alley_sightline",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_bedroom_007",
          speakerId: "sleuth",
          text: "The cobblestone tradesman's alley empties straight onto Steiner Street—right where tire treads meet the curb cut. Whoever bolted out the cellar door last night reached the street in under ten seconds.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Analytical, measuring escape timing down below",
            speakingRate: 0.99,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "suspicious",
          },
        },
      ],
      autoAdvanceToNodeId: "bedroom_basecamp_hub",
    },
  },
};

export const ACT1_CELLAR_WORKSHOP_TREE: DialogueTree = {
  treeId: "act1_cellar_workshop_investigation",
  act: 1,
  era: "2026",
  zoneId: "zone_1d_cellar_workshop",
  primarySpeakerId: "sleuth",
  entryNodeId: "cellar_workshop_hub",
  nodes: {
    cellar_workshop_hub: {
      nodeId: "cellar_workshop_hub",
      kind: "hub",
      onEnterEffects: {
        sfxCue: "amb_victorian_cellar_hum",
      },
      lines: [
        {
          lineId: "act1_cellar_001",
          speakerId: "sleuth",
          text: "Red-brick 1886 foundation bolted with modern steel seismic plates—and right across from {{suspects.suspect_victorian.firstName}}'s illuminated stained-glass bench sits the original porcelain knob-and-tube fuse box and the servant dumbwaiter pulley.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Low, resonant voice inside a cool brick basement smelling of solder and redwood sawdust",
            speakingRate: 0.99,
            roomImpulseReverb: "victorian_brick_cellar",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "start_stained_glass_chore",
          text: "Assemble the 20 ruby, amber, and emerald shards on {{suspects.suspect_victorian.firstName}}'s stained-glass table.",
          condition: {
            requiredFlags: ["cellar_access_granted_by_julian"],
            forbiddenFlags: ["solved_puzzle_15_stained_glass"],
          },
          playerLine: {
            lineId: "act1_cellar_002",
            speakerId: "sleuth",
            text: "Time to keep my end of the bargain: twenty beveled shards, four lead-came quadrants, and zero matching colors sharing a border.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Focused, rolling up sleeves for a tactile puzzle",
              speakingRate: 1.02,
              roomImpulseReverb: "victorian_brick_cellar",
              portraitEmotion: "determined",
            },
          },
          effects: {
            triggerPuzzleId: "puzzle_15_stained_glass_transom",
          },
          nextNodeId: null,
        },
        {
          choiceId: "gather_fuses_weights_and_tags",
          text: "Collect the Edison glass fuses, cast-iron sash weights, and inspect the 110V cloth wattage tags.",
          condition: {
            requiredFlags: ["solved_puzzle_15_stained_glass"],
            forbiddenFlags: ["solved_puzzle_01_fuse_box"],
          },
          playerLine: {
            lineId: "act1_cellar_003",
            speakerId: "sleuth",
            text: "Now that the fanlight is finished, let's check the spare parts tray and those faded cloth wiring tags beneath the panel.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Methodical electrical inspection",
              speakingRate: 1.0,
              roomImpulseReverb: "victorian_brick_cellar",
              portraitEmotion: "curious",
            },
          },
          effects: {
            grantItems: ["item_glass_fuses_set", "item_iron_sash_weights"],
            unlockClues: ["clue_knob_and_tube_wattage_tags"],
            setFlags: ["stuck_on_victorian_fuse_box"],
            sfxCue: "sfx_notebook_pencil_jot",
          },
          nextNodeId: "cellar_wattage_tag_analysis",
        },
        {
          choiceId: "open_fuse_box_puzzle",
          text: "Balance the 110V Edison glass fuses and copper knife switches.",
          condition: {
            requiredItems: ["item_glass_fuses_set"],
            requiredClues: ["clue_knob_and_tube_wattage_tags"],
            forbiddenFlags: ["solved_puzzle_01_fuse_box"],
          },
          playerLine: {
            lineId: "act1_cellar_004",
            speakerId: "sleuth",
            text: "Amps equal watts divided by 110 volts. Let's seat the right glass fuses and throw these copper knife switches without popping a filament.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Crisp engineering focus before throwing heavy copper switches",
              speakingRate: 1.01,
              roomImpulseReverb: "victorian_brick_cellar",
              portraitEmotion: "determined",
            },
          },
          effects: {
            triggerPuzzleId: "puzzle_01_victorian_fuse_box",
            sfxCue: "sfx_knife_switch_clunk",
          },
          nextNodeId: null,
        },
        {
          choiceId: "trigger_dumbwaiter_passage_puzzle",
          text: "Load the iron sash weights onto the energized dumbwaiter to align the parlor wainscoting latch.",
          condition: {
            requiredFlags: ["solved_puzzle_01_fuse_box"],
            requiredItems: ["item_iron_sash_weights"],
            requiredClues: ["clue_hawthorne_family_portraits"],
            forbiddenFlags: ["passage_1e_victorian_staircase_open"],
          },
          playerLine: {
            lineId: "act1_cellar_005",
            speakerId: "sleuth",
            text: "Power's humming on both the parlor sconces and the hoist motor—and I have the portrait valve angles plus these calibrated iron sash weights!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Triumphant excitement connecting three separate clues into a secret passage",
              speakingRate: 1.03,
              roomImpulseReverb: "victorian_brick_cellar",
              portraitEmotion: "determined",
            },
          },
          effects: {
            triggerPuzzleId: "puzzle_16_gas_sconce_dumbwaiter_passage",
            sfxCue: "sfx_dumbwaiter_pulley_glide",
          },
          nextNodeId: null,
        },
        {
          choiceId: "leave_cellar_hub",
          text: "Step away from the cellar workbench.",
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    cellar_wattage_tag_analysis: {
      nodeId: "cellar_wattage_tag_analysis",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_cellar_006",
          speakerId: "sleuth",
          text: "Wait a second—{{suspects.suspect_victorian.firstName}} said an overloaded fuse blew by accident at midnight, except two brass-threaded glass fuses weren't blown at all. Somebody unscrewed them by hand and left them in the porcelain tray!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Low, sharp realization catching deliberate sabotage on the fuse panel",
            speakingRate: 1.0,
            roomImpulseReverb: "victorian_brick_cellar",
            portraitEmotion: "suspicious",
          },
        },
        {
          lineId: "act1_cellar_007",
          speakerId: "sleuth",
          text: "Let's grab this box of 10-to-30-amp glass fuses and the cast-iron dumbwaiter sash weights. According to the 1890s cloth tags, the house line runs at 110 volts, and the servant dumbwaiter motor draws 1,650 watts all on its own—that's fifteen amps before adding a single sconce.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Clear, practical deduction laying out the 110V wattage math",
            speakingRate: 0.99,
            roomImpulseReverb: "victorian_brick_cellar",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "curious",
          },
        },
      ],
      autoAdvanceToNodeId: "cellar_workshop_hub",
    },
  },
};

export const ACT1_PARLOR_WAINSCOT_PASSAGE_TREE: DialogueTree = {
  treeId: "act1_parlor_wainscot_passage_unlock",
  act: 1,
  era: "2026",
  zoneId: "zone_1a_parlor",
  primarySpeakerId: "sleuth",
  entryNodeId: "wainscot_sconce_hub",
  nodes: {
    wainscot_sconce_hub: {
      nodeId: "wainscot_sconce_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act1_wainscot_001",
          speakerId: "sleuth",
          text: "Three brass Eastlake gasolier sconces flank this drafty section of redwood parlor wainscoting—right beside the hidden servant dumbwaiter flue.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Hushed, observant sleuth examining hidden Victorian millwork",
            speakingRate: 1.0,
            roomImpulseReverb: "victorian_wood_parlor",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "parlor_launch_wainscot_puzzle",
          text: "Set the three brass gasolier valves to the portrait angles and trim the dumbwaiter sash weights.",
          condition: {
            requiredFlags: ["solved_puzzle_01_fuse_box"],
            requiredItems: ["item_iron_sash_weights"],
            requiredClues: ["clue_hawthorne_family_portraits"],
            forbiddenFlags: ["solved_puzzle_16_wainscot_passage"],
          },
          playerLine: {
            lineId: "act1_wainscot_002",
            speakerId: "sleuth",
            text: "Forty-five degrees, one hundred thirty-five degrees, two hundred seventy degrees—and calibrated iron sash weights on the cellar hoist. Let's see what Colonel Silas {{hostClient.lastName}} built behind this wall!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Focused, triumphant anticipation engaging a Victorian secret passage",
              speakingRate: 1.02,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "determined",
            },
          },
          effects: {
            triggerPuzzleId: "puzzle_16_gas_sconce_dumbwaiter_passage",
            sfxCue: "sfx_dumbwaiter_pulley_glide",
          },
          nextNodeId: null,
        },
        {
          choiceId: "parlor_enter_unlocked_hidden_stair",
          text: "Slide open the released redwood wainscoting panel and step into the 1886 hidden staircase.",
          condition: {
            requiredFlags: ["solved_puzzle_16_wainscot_passage"],
          },
          playerLine: {
            lineId: "act1_wainscot_003",
            speakerId: "sleuth",
            text: "The dumbwaiter counterweight tripped the hidden pocket latch! Quick—slip inside before {{suspects.suspect_victorian.firstName}} turns around.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Breathless, thrilled whisper sliding open a secret Victorian wall panel",
              speakingRate: 1.03,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "amused",
            },
          },
          effects: {
            setFlags: ["passage_1e_victorian_staircase_open"],
            transitionToZoneId: "zone_1e_hidden_staircase",
            sfxCue: "sfx_pocket_door_rumble",
          },
          nextNodeId: null,
        },
        {
          choiceId: "step_away_from_wainscoting",
          text: "Step back from the parlor wainscoting.",
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },
  },
};

export const ACT1_HIDDEN_STAIRCASE_SNOOP_TREE: DialogueTree = {
  treeId: "act1_hidden_staircase_snoop_sequence",
  act: 1,
  era: "2026",
  zoneId: "zone_1e_hidden_staircase",
  primarySpeakerId: "sleuth",
  entryNodeId: "staircase_snoop_hub",
  nodes: {
    staircase_snoop_hub: {
      nodeId: "staircase_snoop_hub",
      kind: "hub",
      onEnterEffects: {
        sfxCue: "music_stem_07_snooping_in_the_dark",
      },
      lines: [
        {
          lineId: "act1_staircase_001",
          speakerId: "sleuth",
          text: "An 1886 spiral servant staircase tucked right inside the redwood chimney breast! Up one turn is {{hostClient.firstName}}'s hidden study niche—and right across the narrow landing is the back hatch to {{suspects.suspect_victorian.firstName}}'s blueprint closet.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Hushed, breathless stealth whisper inside a tight wooden hidden passage",
            speakingRate: 0.98,
            roomImpulseReverb: "narrow_wainscot_passage",
            sfxCueBefore: "sfx_pocket_door_rumble",
            portraitEmotion: "curious",
          },
        },
      ],
      choices: [
        {
          choiceId: "check_closet_while_julian_near",
          text: "Peek through the louvers toward {{suspects.suspect_victorian.firstName}}'s blueprint closet.",
          condition: {
            forbiddenFlags: ["snoop_julian_cellar_active", "snooped_julian_blueprint_closet"],
          },
          playerLine: {
            lineId: "act1_staircase_002",
            speakerId: "sleuth",
            text: "{{protagonist.catchphrases.cantTouchYet}} {{suspects.suspect_victorian.firstName}} is standing three feet outside the hall pocket door—he'd hear the closet latch click in a heartbeat.",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Whispered caution peering through wooden slats",
              speakingRate: 0.97,
              roomImpulseReverb: "narrow_wainscot_passage",
              portraitEmotion: "suspicious",
            },
          },
          nextNodeId: "staircase_need_distraction",
        },
        {
          choiceId: "ring_dumbwaiter_call_bell",
          text: "Pull the brass servant dumbwaiter call-bell cord to lure {{suspects.suspect_victorian.firstName}} down to the cellar.",
          condition: {
            requiredFlags: ["passage_1e_victorian_staircase_open"],
            forbiddenFlags: ["snoop_julian_cellar_active", "snooped_julian_blueprint_closet"],
          },
          playerLine: {
            lineId: "act1_staircase_003",
            speakerId: "sleuth",
            text: "Let's see how fast our fussy preservationist investigates a phantom ring from the cellar dumbwaiter shaft...",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt: "Mischievous, hushed sleuth whisper pulling a bell cord",
              speakingRate: 1.0,
              roomImpulseReverb: "narrow_wainscot_passage",
              portraitEmotion: "amused",
            },
          },
          effects: {
            setFlags: ["snoop_julian_cellar_active"],
            sfxCue: "sfx_cable_car_bell_single",
          },
          nextNodeId: "staircase_julian_lured_away",
        },
        {
          choiceId: "search_study_niche_and_blueprint_closet",
          text: "Search {{hostClient.firstName}}'s secret study niche and {{suspects.suspect_victorian.firstName}}'s blueprint closet while the hall is clear!",
          condition: {
            requiredFlags: ["snoop_julian_cellar_active"],
            forbiddenFlags: ["snooped_julian_blueprint_closet"],
          },
          playerLine: {
            lineId: "act1_staircase_004",
            speakerId: "sleuth",
            text: "Coast is clear—his footsteps just hit the cellar stairs. Quick, check both {{hostClient.firstName}}'s study niche and {{suspects.suspect_victorian.firstName}}'s blueprint tubes!",
            voiceMeta: {
              googleVoicePreset: "nancy_sleuth_confident_alto",
              stylePrompt:
                "Urgent, hushed close-mic whisper listening to retreating footsteps, quick breath before 'Quick'",
              speakingRate: 1.05,
              roomImpulseReverb: "narrow_wainscot_passage",
              portraitEmotion: "urgent",
            },
          },
          effects: {
            setFlags: ["snooped_julian_blueprint_closet"],
            clearFlags: ["snoop_julian_cellar_active"],
            grantItems: [
              "item_sf_clipper_transit_pass",
              "item_ordnance_map_half_a",
              "item_rolltop_desk_key",
            ],
            unlockClues: [
              "clue_julian_salvage_pawn_receipt",
              "clue_pythia_ai_archive_contract",
              "clue_1864_ordnance_map_fragment",
            ],
            sfxCue: "sfx_telegraph_paper_rustle",
          },
          nextNodeId: "staircase_snoop_jackpot",
        },
        {
          choiceId: "slip_out_of_staircase",
          text: "Slip quietly out of the hidden staircase.",
          isPoliteSignOff: true,
          nextNodeId: null,
        },
      ],
    },

    staircase_need_distraction: {
      nodeId: "staircase_need_distraction",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_staircase_005",
          speakerId: "sleuth",
          text: "There's a braided brass pull-cord right beside the dumbwaiter guide rail labeled 'CELLAR CALL BELL.' One sharp ring down in the basement should pull {{suspects.suspect_victorian.firstName}} away from the parlor hall.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt: "Whispered tactical observation spotting the call-bell cord",
            speakingRate: 0.99,
            roomImpulseReverb: "narrow_wainscot_passage",
            portraitEmotion: "determined",
          },
        },
      ],
      autoAdvanceToNodeId: "staircase_snoop_hub",
    },

    staircase_julian_lured_away: {
      nodeId: "staircase_julian_lured_away",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_staircase_006",
          speakerId: "suspect_victorian",
          text: "What on earth—?! Did the dumbwaiter counterweight slip its pawl in the cellar?! Hang on, hang on, don't scrape the brick flue!",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt:
              "Startled, muffled through redwood wainscoting, hurrying off toward the basement steps",
            speakingRate: 1.08,
            roomImpulseReverb: "narrow_wainscot_passage",
            sfxCueBefore: "sfx_dumbwaiter_pulley_glide",
            sfxCueAfter: "sfx_floorboard_creak_02",
            portraitEmotion: "flustered",
          },
        },
      ],
      autoAdvanceToNodeId: "staircase_snoop_hub",
    },

    staircase_snoop_jackpot: {
      nodeId: "staircase_snoop_jackpot",
      kind: "exchange",
      lines: [
        {
          lineId: "act1_staircase_007",
          speakerId: "sleuth",
          text: "Jackpot in {{hostClient.firstName}}'s hidden niche! Here's an ornate brass key tagged for her turret rolltop desk, an all-access SF Bay Heritage & EV Transit Pass, and the torn western half of Colonel Silas {{hostClient.lastName}}'s 1864 Harbor Defense Map—annotated 'Triangle of Fire: Bastion, Sea-Cliff, and Sentinel Rings to unseal the Alcatraz Citadel!'",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Hushed, thrilled rapid-fire discovery reading 1864 Civil War notes in the dark",
            speakingRate: 1.03,
            roomImpulseReverb: "narrow_wainscot_passage",
            portraitEmotion: "determined",
          },
        },
        {
          lineId: "act1_staircase_008",
          speakerId: "sleuth",
          text: "There's a modern folder beside it, too: a machine-vision contract signed by {{suspects.suspect_presidio.fullName}} at The Presidio and {{suspects.suspect_palace.fullName}} of {{suspects.suspect_palace.companyName}} to reconstruct burned 1906 and 1907 handwriting fragments!",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Sharp realization linking the 1864 map to modern Silicon Valley AI scans",
            speakingRate: 1.01,
            roomImpulseReverb: "narrow_wainscot_passage",
            portraitEmotion: "curious",
          },
        },
        {
          lineId: "act1_staircase_009",
          speakerId: "sleuth",
          text: "And rolled inside {{suspects.suspect_victorian.firstName}}'s blueprint tube... Napa lawsuit debt notices and cash pawn receipts from North Beach Architectural Salvage for 1880s redwood crown moldings, dated 9:45 PM last night! No wonder the cellar alarm sensor was disabled—{{suspects.suspect_victorian.firstName}} has some serious explaining to do upstairs.",
          voiceMeta: {
            googleVoicePreset: "nancy_sleuth_confident_alto",
            stylePrompt:
              "Satisfied, razor-sharp deduction nailing the contractor's secret before footsteps return",
            speakingRate: 1.0,
            roomImpulseReverb: "narrow_wainscot_passage",
            sfxCueAfter: "sfx_notebook_pencil_jot",
            portraitEmotion: "suspicious",
          },
        },
      ],
      autoAdvanceToNodeId: "staircase_snoop_hub",
    },
  },
};
