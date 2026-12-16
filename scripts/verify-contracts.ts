import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CANONICAL_CLUES,
  CANONICAL_ITEMS,
  CANONICAL_PUZZLES,
  CANONICAL_STATE_FLAGS,
  CANONICAL_ZONES,
  CHARACTER_TOKEN_PATHS,
  CLUE_IDS,
  CharactersConfigSchema,
  ClueDefinitionSchema,
  ClueIdSchema,
  DialogueConditionSchema,
  DialogueEffectSchema,
  EraIdSchema,
  FlagDefinitionSchema,
  GOOGLE_VOICE_PRESET_IDS,
  ITEM_IDS,
  ItemDefinitionSchema,
  ItemIdSchema,
  PHONE_FRIEND_CONTACT_IDS,
  PUZZLE_IDS,
  PointLightPoolEntrySchema,
  PuzzleDefinitionSchema,
  STATE_FLAG_IDS,
  SoundCueManifestSchema,
  SpokenLineSchema,
  StateFlagIdSchema,
  ZONE_IDS,
  ZoneDefinitionSchema,
  ZoneGraphicsBudgetManifestSchema,
  ZoneGraphicsBudgetSchema,
  ZoneIdSchema,
  interpolateCharacterTokens,
  resolveCharacterToken,
  validateDialogueTreeAgainstConfig,
  validateTokenizedText,
  type DialogueTree,
  type SpokenLine,
} from "../src/contracts/index.js";
import { validateAudioDataSuite } from "../src/data/audio/index.js";
import {
  ALL_DIALOGUE_TREES,
  ALL_INSPECTION_BARKS,
  IN_WORLD_DOCUMENTS,
  PHONE_DIALOGUE_TREES,
} from "../src/data/scripts/index.js";
import { buildDirectSchemaDocuments } from "./generate-json-schemas.js";

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function stripDollarSchema(raw: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...raw };
  delete copy.$schema;
  return copy;
}

function main(): void {
  const errors: string[] = [];

  // 1. Validate `config/characters.json` & all 52 template token paths
  const rawCharacters = JSON.parse(
    readFileSync(resolve(ROOT_DIR, "config/characters.json"), "utf8"),
  ) as unknown;
  const charactersConfig = CharactersConfigSchema.parse(rawCharacters);

  for (const tokenPath of CHARACTER_TOKEN_PATHS) {
    const resolved = resolveCharacterToken(charactersConfig, tokenPath);
    if (!resolved || resolved.trim().length === 0) {
      errors.push(`Token "{{${tokenPath}}}" resolved to empty string.`);
    }
  }

  // 2. Validate canonical Zone, Puzzle, Item, Clue & Flag registries + zero hardcoded names
  for (const zoneId of ZONE_IDS) {
    const zone = ZoneDefinitionSchema.parse(CANONICAL_ZONES[zoneId]);
    for (const field of [zone.displayTitle, zone.atmosphereSummary]) {
      for (const issue of validateTokenizedText(field, charactersConfig)) {
        errors.push(`[Zone:${zoneId}] ${issue.message}`);
      }
      // Verify interpolation also succeeds cleanly
      interpolateCharacterTokens(field, charactersConfig);
    }
  }

  const hiddenPassagewayCount = Object.values(CANONICAL_ZONES).filter(
    (z) => z.isHiddenPassageway,
  ).length;
  if (hiddenPassagewayCount !== 7) {
    errors.push(`Expected exactly 7 hidden passageways in CANONICAL_ZONES, found ${hiddenPassagewayCount}.`);
  }

  if (PUZZLE_IDS.length !== 24) {
    errors.push(`Expected exactly 24 canonical puzzles, found ${PUZZLE_IDS.length}.`);
  }
  for (const puzzleId of PUZZLE_IDS) {
    const puzzle = PuzzleDefinitionSchema.parse(CANONICAL_PUZZLES[puzzleId]);
    const texts = [
      puzzle.displayTitle,
      puzzle.narrativeHook,
      puzzle.difficultyRules.amateurSummary,
      puzzle.difficultyRules.masterSummary,
      ...(puzzle.secondChanceReason ? [puzzle.secondChanceReason] : []),
    ];
    for (const field of texts) {
      for (const issue of validateTokenizedText(field, charactersConfig)) {
        errors.push(`[Puzzle:${puzzleId}] ${issue.message}`);
      }
    }
  }

  for (const itemId of ITEM_IDS) {
    const item = ItemDefinitionSchema.parse(CANONICAL_ITEMS[itemId]);
    for (const field of [item.displayName, item.inspectionDescription]) {
      for (const issue of validateTokenizedText(field, charactersConfig)) {
        errors.push(`[Item:${itemId}] ${issue.message}`);
      }
    }
  }

  for (const clueId of CLUE_IDS) {
    const clue = ClueDefinitionSchema.parse(CANONICAL_CLUES[clueId]);
    for (const field of [clue.title, clue.notebookSummary]) {
      for (const issue of validateTokenizedText(field, charactersConfig)) {
        errors.push(`[Clue:${clueId}] ${issue.message}`);
      }
    }
  }

  for (const flagId of STATE_FLAG_IDS) {
    FlagDefinitionSchema.parse(CANONICAL_STATE_FLAGS[flagId]);
  }

  // 3. Validate `src/data/audio/sound-cue-manifest.json` & complete zone acoustic coverage
  const rawAudio = JSON.parse(
    readFileSync(resolve(ROOT_DIR, "src/data/audio/sound-cue-manifest.json"), "utf8"),
  ) as Record<string, unknown>;
  const soundManifest = SoundCueManifestSchema.parse(stripDollarSchema(rawAudio));

  const ambientCoveredZones = new Set<string>();
  for (const loop of soundManifest.ambientLoops) {
    for (const z of loop.zoneIds) ambientCoveredZones.add(z);
  }
  const musicCoveredZones = new Set<string>();
  for (const stem of soundManifest.musicStems) {
    for (const z of stem.activeInZones) musicCoveredZones.add(z);
  }
  for (const zoneId of ZONE_IDS) {
    if (!ambientCoveredZones.has(zoneId)) {
      errors.push(`Zone "${zoneId}" has no ambient loop assigned in sound-cue-manifest.json.`);
    }
    if (!musicCoveredZones.has(zoneId)) {
      errors.push(`Zone "${zoneId}" has no adaptive music stem assigned in sound-cue-manifest.json.`);
    }
  }

  // 4. Validate `src/data/zone-graphics-budgets.json` against docs/06 hard caps
  const rawGraphics = JSON.parse(
    readFileSync(resolve(ROOT_DIR, "src/data/zone-graphics-budgets.json"), "utf8"),
  ) as Record<string, unknown>;
  const graphicsManifest = ZoneGraphicsBudgetManifestSchema.parse(stripDollarSchema(rawGraphics));

  // 5. Validate canonical DialogueTree + VoiceMeta + SFX Hooks fixture (`docs/04` & `docs/06`)
  const referenceTree: DialogueTree = {
    treeId: "act1_julian_parlor_intro",
    act: 1,
    era: "2026",
    zoneId: "zone_1a_parlor",
    primarySpeakerId: "suspect_victorian",
    entryNodeId: "julian_greeting_hub",
    nodes: {
      julian_greeting_hub: {
        nodeId: "julian_greeting_hub",
        kind: "hub",
        lines: [
          {
            lineId: "act1_julian_004",
            speakerId: "suspect_victorian",
            text: "Whoa—careful where you step! That's 1886 heart-pine parquet, not a bowling alley.",
            voiceMeta: {
              googleVoicePreset: "julian_baritone_theatrical",
              stylePrompt:
                "Flustered, protective architectural snob, brisk pace, slight pause after 'Whoa'",
              speakingRate: 1.04,
              roomImpulseReverb: "victorian_wood_parlor",
              sfxCueBefore: "sfx_floorboard_creak_02",
              portraitEmotion: "flustered",
            },
          },
        ],
        choices: [
          {
            choiceId: "ask_cufflink",
            text: "Did {{hostClient.firstName}} have any visitors wearing silver sea-serpent cufflinks?",
            condition: {
              requiredFlags: ["found_trident_cufflink"],
              requiredClues: ["clue_trident_cufflink_crest"],
            },
            effects: {
              setFlags: ["confronted_julian_cufflink"],
            },
            nextNodeId: "julian_cufflink_reply",
          },
          {
            choiceId: "sign_off",
            text: "I'll let you get back to your woodwork, {{suspects.suspect_victorian.firstName}}.",
            isPoliteSignOff: true,
            nextNodeId: null,
          },
        ],
      },
      julian_cufflink_reply: {
        nodeId: "julian_cufflink_reply",
        kind: "exchange",
        lines: [
          {
            lineId: "act1_julian_005",
            speakerId: "suspect_victorian",
            text: "Hold on. That's the twin-trident crest of {{suspects.suspect_wharf.lastName}} Bay Shipping down at Fisherman's Wharf.",
            voiceMeta: {
              googleVoicePreset: "julian_baritone_theatrical",
              stylePrompt: "Squinting closely, hushed conspiratorial realization",
              speakingRate: 0.98,
              roomImpulseReverb: "victorian_wood_parlor",
              portraitEmotion: "suspicious",
            },
            sfxHooks: [
              {
                cueId: "sfx_notebook_pencil_jot",
                timing: "after_line",
                offsetMs: 120,
              },
            ],
          },
        ],
        autoAdvanceToNodeId: "julian_greeting_hub",
      },
    },
  };
  validateDialogueTreeAgainstConfig(referenceTree, charactersConfig);

  // 6. Negative Guardrail Self-Assertions (ensure bad inputs are strictly rejected!)
  const badShadowPointLight = PointLightPoolEntrySchema.safeParse({
    lightId: "illegal_shadow_pt",
    type: "PointLight",
    castShadow: true,
    maxDistanceMeters: 5,
    decay: 2,
    usesEmissiveHaloSprite: true,
  });
  if (badShadowPointLight.success) {
    errors.push("CRITICAL: PointLightPoolEntrySchema failed to reject PointLight with castShadow: true!");
  }

  const firstZoneBudget = graphicsManifest.zones[0]!;
  const badTriangleBudget = ZoneGraphicsBudgetSchema.safeParse({
    ...firstZoneBudget,
    tiers: {
      ...firstZoneBudget.tiers,
      mobile: {
        ...firstZoneBudget.tiers.mobile,
        maxVisibleTriangles: 90_000, // Exceeds 75k Mobile cap!
      },
    },
  });
  if (badTriangleBudget.success) {
    errors.push("CRITICAL: ZoneGraphicsBudgetSchema failed to reject >75k Mobile triangles!");
  }

  const hardcodedCheck = validateTokenizedText(
    "Nancy spotted a Wayfarer Autonomous car near Pythia AI and White Squirrel Maritime Co.",
    charactersConfig,
  );
  if (hardcodedCheck.length < 4) {
    errors.push(
      `CRITICAL: validateTokenizedText failed to catch all 4 hardcoded names/brands (caught ${hardcodedCheck.length}).`,
    );
  }

  // 7. Verify `src/contracts/schemas/*.schema.json` are in sync with live contracts
  const expectedSchemas = buildDirectSchemaDocuments();
  for (const [filename, expectedDoc] of Object.entries(expectedSchemas)) {
    const schemaPath = resolve(ROOT_DIR, "src/contracts/schemas", filename);
    const actualRaw = readFileSync(schemaPath, "utf8");
    const expectedRaw = `${JSON.stringify(expectedDoc, null, 2)}\n`;
    if (actualRaw !== expectedRaw) {
      errors.push(
        `JSON Schema "${filename}" is out of sync with TypeScript contracts. Run 'npm run generate:schemas'.`,
      );
    }
  }

  // 8. Validate Stage 1B Audio Manifest Suite (`sound-cue-manifest.json`, `zone-soundscape-manifest.json`, `voice-cast-profiles.json`)
  const audioSuite = validateAudioDataSuite(charactersConfig);
  if (audioSuite.zoneSoundscapeManifest.zones.length !== ZONE_IDS.length) {
    errors.push(
      `Expected ${ZONE_IDS.length} zone soundscape entries, found ${audioSuite.zoneSoundscapeManifest.zones.length}.`,
    );
  }
  if (audioSuite.voiceCastProfiles.presets.length !== GOOGLE_VOICE_PRESET_IDS.length) {
    errors.push(
      `Expected ${GOOGLE_VOICE_PRESET_IDS.length} Google Voice Presets, found ${audioSuite.voiceCastProfiles.presets.length}.`,
    );
  }

  // 9. Validate Stage 1B Script, Bark, Document & Lifeline Corpus (`src/data/scripts/index.ts`)
  const globalLineIds = new Map<string, string>();
  const globalTreeIds = new Set<string>();
  const globalBarkIds = new Set<string>();
  const globalDocIds = new Set<string>();
  const unlockedCluesAcrossCorpus = new Set<string>();

  const verifySpokenLine = (rawLine: SpokenLine, origin: string): void => {
    const parsedLine = SpokenLineSchema.safeParse(rawLine);
    if (!parsedLine.success) {
      errors.push(`[${origin}] Invalid SpokenLine: ${parsedLine.error.message}`);
      return;
    }
    const line = parsedLine.data;
    if (globalLineIds.has(line.lineId)) {
      errors.push(
        `Duplicate lineId "${line.lineId}" in ${origin} (first seen in ${globalLineIds.get(line.lineId)}).`,
      );
    } else {
      globalLineIds.set(line.lineId, origin);
    }
    if (!line.voiceMeta.portraitEmotion) {
      errors.push(`[${origin}] SpokenLine "${line.lineId}" is missing voiceMeta.portraitEmotion.`);
    }
    for (const issue of validateTokenizedText(line.text, charactersConfig)) {
      errors.push(`[${origin}:${line.lineId}] ${issue.message}`);
    }
    interpolateCharacterTokens(line.text, charactersConfig);
  };

  if (ALL_DIALOGUE_TREES.length < 67) {
    errors.push(`Expected at least 67 DialogueTrees across Acts 1–5 & phone lifelines, found ${ALL_DIALOGUE_TREES.length}.`);
  }
  for (const rawTree of ALL_DIALOGUE_TREES) {
    const tree = validateDialogueTreeAgainstConfig(rawTree, charactersConfig);
    if (globalTreeIds.has(tree.treeId)) {
      errors.push(`Duplicate DialogueTree treeId "${tree.treeId}".`);
    }
    globalTreeIds.add(tree.treeId);

    for (const node of Object.values(tree.nodes)) {
      for (const c of node.onEnterEffects?.unlockClues ?? []) {
        unlockedCluesAcrossCorpus.add(c);
      }
      for (const line of node.lines) {
        verifySpokenLine(line, `tree:${tree.treeId}:${node.nodeId}`);
      }
      for (const choice of node.choices ?? []) {
        for (const c of choice.effects?.unlockClues ?? []) {
          unlockedCluesAcrossCorpus.add(c);
        }
        interpolateCharacterTokens(choice.text, charactersConfig);
        if (choice.playerLine) {
          verifySpokenLine(choice.playerLine, `tree:${tree.treeId}:${node.nodeId}:${choice.choiceId}`);
        }
      }
    }
  }

  const coveredContacts = new Set<string>();
  const hintTierCounts = { 1: 0, 2: 0, 3: 0 };
  for (const phoneTree of PHONE_DIALOGUE_TREES) {
    if (phoneTree.phoneContactId) coveredContacts.add(phoneTree.phoneContactId);
    for (const node of Object.values(phoneTree.nodes)) {
      for (const choice of node.choices ?? []) {
        if (choice.phoneHintTier === 1 || choice.phoneHintTier === 2 || choice.phoneHintTier === 3) {
          hintTierCounts[choice.phoneHintTier] += 1;
          if (choice.condition?.sleuthMode === "master") {
            errors.push(
              `[phone:${phoneTree.treeId}:${choice.choiceId}] Master Sleuth choice must not expose phoneHintTier=${choice.phoneHintTier}.`,
            );
          }
        }
      }
    }
  }
  for (const contactId of PHONE_FRIEND_CONTACT_IDS) {
    if (!coveredContacts.has(contactId)) {
      errors.push(`Phone lifeline contact "${contactId}" is missing from PHONE_DIALOGUE_TREES.`);
    }
  }
  if (hintTierCounts[1] === 0 || hintTierCounts[2] === 0 || hintTierCounts[3] === 0) {
    errors.push(`Expected progressive Amateur phoneHintTier 1/2/3 choices, found ${JSON.stringify(hintTierCounts)}.`);
  }

  if (ALL_INSPECTION_BARKS.length < 152) {
    errors.push(`Expected at least 152 environmental INSPECTION_BARKS, found ${ALL_INSPECTION_BARKS.length}.`);
  }
  for (const bark of ALL_INSPECTION_BARKS) {
    if (globalBarkIds.has(bark.barkId)) {
      errors.push(`Duplicate InspectionBark barkId "${bark.barkId}".`);
    }
    globalBarkIds.add(bark.barkId);
    ZoneIdSchema.parse(bark.zoneId);
    EraIdSchema.parse(bark.era);
    if (bark.condition) DialogueConditionSchema.parse(bark.condition);
    if (bark.effects) {
      DialogueEffectSchema.parse(bark.effects);
      for (const c of bark.effects.unlockClues ?? []) {
        unlockedCluesAcrossCorpus.add(c);
      }
    }
    verifySpokenLine(bark.line, `bark:${bark.barkId}`);
  }

  if (IN_WORLD_DOCUMENTS.length < 30) {
    errors.push(`Expected at least 30 IN_WORLD_DOCUMENTS, found ${IN_WORLD_DOCUMENTS.length}.`);
  }
  for (const doc of IN_WORLD_DOCUMENTS) {
    if (globalDocIds.has(doc.docId)) {
      errors.push(`Duplicate InWorldDocument docId "${doc.docId}".`);
    }
    globalDocIds.add(doc.docId);
    ZoneIdSchema.parse(doc.zoneId);
    EraIdSchema.parse(doc.era);
    for (const itemId of doc.associatedItemIds ?? []) ItemIdSchema.parse(itemId);
    for (const clueId of doc.unlocksClueIds ?? []) {
      ClueIdSchema.parse(clueId);
      unlockedCluesAcrossCorpus.add(clueId);
    }
    for (const flagId of doc.setsFlags ?? []) StateFlagIdSchema.parse(flagId);
    if (doc.condition) DialogueConditionSchema.parse(doc.condition);

    for (const [label, fieldVal] of [
      ["title", doc.title],
      ["authorLabel", doc.authorLabel],
      ["dateLabel", doc.dateLabel],
      ["bodyMarkdown", doc.bodyMarkdown],
    ] as const) {
      for (const issue of validateTokenizedText(fieldVal, charactersConfig)) {
        errors.push(`[doc:${doc.docId}.${label}] ${issue.message}`);
      }
      interpolateCharacterTokens(fieldVal, charactersConfig);
    }
    verifySpokenLine(doc.spokenExcerpt, `doc:${doc.docId}`);
  }

  for (const canonicalClueId of CLUE_IDS) {
    if (!unlockedCluesAcrossCorpus.has(canonicalClueId)) {
      errors.push(`Canonical ClueId "${canonicalClueId}" is never unlocked by any DialogueTree, Bark, or Document.`);
    }
  }

  if (errors.length > 0) {
    console.error("❌ Contract Validation FAILED:");
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log("✅ Shadows of the Golden Gate — Contract & Guardrail Suite PASSED");
  console.log(`   • Character Cast & Token Paths : ${CHARACTER_TOKEN_PATHS.length} verified (0 hardcoded names)`);
  console.log(`   • Canonical 3D Zones           : ${ZONE_IDS.length} zones (${hiddenPassagewayCount} hidden passageways)`);
  console.log(`   • Diegetic Puzzles             : ${PUZZLE_IDS.length} puzzles (Tri-Input + Amateur/Master specs)`);
  console.log(`   • Inventory Items & Clues      : ${ITEM_IDS.length} items, ${CLUE_IDS.length} clues, ${STATE_FLAG_IDS.length} state flags`);
  console.log(
    `   • Soundscape & Cast Manifests  : ${soundManifest.foghorns.length} foghorns, ${soundManifest.ambientLoops.length} ambients, ${soundManifest.musicStems.length} music stems, ${soundManifest.reverbImpulses.length} reverbs, ${soundManifest.foleySfx.length} SFX, ${audioSuite.voiceCastProfiles.presets.length} voice presets`,
  );
  console.log(
    `   • Stage 1B Script & Lore Suite : ${ALL_DIALOGUE_TREES.length} trees, ${ALL_INSPECTION_BARKS.length} barks, ${IN_WORLD_DOCUMENTS.length} docs, ${globalLineIds.size} unique spoken lines (0 hardcoded names)`,
  );
  console.log(
    `   • GPU & Lighting Budgets       : ${graphicsManifest.zones.length} zones verified (PointLight.castShadow=false enforced, <=5M/18M/45M tris/sec)`,
  );
  console.log(`   • Draft 2020-12 JSON Schemas   : ${Object.keys(expectedSchemas).length} schemas synchronized`);
}

main();
