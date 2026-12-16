import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseCliArgs, runVoiceGenerationPipeline } from "../scripts/generate-voices.js";
import {
  CLUE_IDS,
  CharactersConfigSchema,
  GOOGLE_VOICE_PRESET_IDS,
  PHONE_FRIEND_CONTACT_IDS,
  SpokenLineSchema,
  ZONE_IDS,
  interpolateCharacterTokens,
  validateDialogueTreeAgainstConfig,
  validateTokenizedText,
  type SpokenLine,
} from "../src/contracts/index.js";
import { validateAudioDataSuite } from "../src/data/audio/index.js";
import {
  ACT1,
  ACT2,
  ACT3,
  ACT3_1907_INSPECTION_BARKS,
  ACT3_1907_THROWBACK_TREES,
  ACT4,
  ACT5,
  ALL_DIALOGUE_TREES,
  ALL_INSPECTION_BARKS,
  ALL_STORY_DIALOGUE_TREES,
  IN_WORLD_DOCUMENTS,
  PHONE_DIALOGUE_TREES,
  SECOND_CHANCE_FAIL_TREES,
  SECOND_CHANCE_PUZZLE_GAG_MAP,
} from "../src/data/scripts/index.js";

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const charactersConfig = CharactersConfigSchema.parse(
  JSON.parse(readFileSync(resolve(ROOT_DIR, "config/characters.json"), "utf8")),
);

describe("Stage 1B — Full Script, Lore Document, Lifeline & Soundscape Suite", () => {
  it("exposes complete Act 1–5, Document, and Phone Lifeline corpora via src/data/scripts/index.ts", () => {
    expect(ACT1.ACT1_DIALOGUE_TREES).toHaveLength(11);
    expect(ACT2.ACT2_DIALOGUE_TREES).toHaveLength(11);
    expect(ACT3.ACT3_DIALOGUE_TREES).toHaveLength(11);
    expect(ACT4.ACT4_DIALOGUE_TREES).toHaveLength(6);
    expect(ACT5.ACT5_DIALOGUE_TREES).toHaveLength(13);
    expect(ALL_STORY_DIALOGUE_TREES).toHaveLength(52);
    expect(PHONE_DIALOGUE_TREES).toHaveLength(18);
    expect(ALL_DIALOGUE_TREES).toHaveLength(70);
    expect(ALL_INSPECTION_BARKS).toHaveLength(152);
    expect(IN_WORLD_DOCUMENTS).toHaveLength(31);
    expect(SECOND_CHANCE_FAIL_TREES).toHaveLength(8);
    expect(Object.keys(SECOND_CHANCE_PUZZLE_GAG_MAP)).toHaveLength(7);
  });

  it("enforces schema validity, zero dead-end hubs, zero hardcoded names, and 1,071 globally unique SpokenLines", () => {
    const lineIds = new Set<string>();
    const checkLine = (line: SpokenLine) => {
      const parsed = SpokenLineSchema.parse(line);
      expect(lineIds.has(parsed.lineId)).toBe(false);
      lineIds.add(parsed.lineId);
      expect(parsed.voiceMeta.portraitEmotion).toBeDefined();
      expect(validateTokenizedText(parsed.text, charactersConfig)).toEqual([]);
      expect(interpolateCharacterTokens(parsed.text, charactersConfig).length).toBeGreaterThan(0);
    };

    for (const tree of ALL_DIALOGUE_TREES) {
      const validTree = validateDialogueTreeAgainstConfig(tree, charactersConfig);
      for (const node of Object.values(validTree.nodes)) {
        for (const line of node.lines) checkLine(line);
        for (const choice of node.choices ?? []) {
          expect(interpolateCharacterTokens(choice.text, charactersConfig).length).toBeGreaterThan(0);
          if (choice.playerLine) checkLine(choice.playerLine);
        }
      }
    }

    for (const bark of ALL_INSPECTION_BARKS) {
      checkLine(bark.line);
    }

    const categories = new Set<string>();
    for (const doc of IN_WORLD_DOCUMENTS) {
      categories.add(doc.category);
      for (const textField of [doc.title, doc.authorLabel, doc.dateLabel, doc.bodyMarkdown]) {
        expect(validateTokenizedText(textField, charactersConfig)).toEqual([]);
        expect(interpolateCharacterTokens(textField, charactersConfig).length).toBeGreaterThan(0);
      }
      checkLine(doc.spokenExcerpt);
    }

    expect(categories.size).toBe(6);
    expect(lineIds.size).toBe(1071);
  });

  it("guarantees 32/32 canonical clues unlocked, playable 1907 Ada Vance chapter, two-layer climax, and 5-contact progressive hints", () => {
    const unlockedClues = new Set<string>();
    const gatedClues = new Set<string>();

    for (const tree of ALL_DIALOGUE_TREES) {
      for (const node of Object.values(tree.nodes)) {
        for (const c of node.onEnterEffects?.unlockClues ?? []) unlockedClues.add(c);
        for (const choice of node.choices ?? []) {
          for (const c of choice.condition?.requiredClues ?? []) gatedClues.add(c);
          for (const c of choice.effects?.unlockClues ?? []) unlockedClues.add(c);
        }
      }
    }
    for (const bark of ALL_INSPECTION_BARKS) {
      for (const c of bark.effects?.unlockClues ?? []) unlockedClues.add(c);
    }
    for (const doc of IN_WORLD_DOCUMENTS) {
      for (const c of doc.unlocksClueIds ?? []) unlockedClues.add(c);
    }

    expect(unlockedClues.size).toBe(CLUE_IDS.length);
    // 27 since round 4: the Fort Point ring is claimed at the reliquary hotspot (gated on the bearing
    // clue there), no longer through a conversation choice.
    expect(gatedClues.size).toBeGreaterThanOrEqual(27);

    // 1907 Cliff House playable throwback chapter as Ada Vance
    expect(ACT3_1907_THROWBACK_TREES).toHaveLength(4);
    expect(ACT3_1907_THROWBACK_TREES.every((t) => t.era === "1907")).toBe(true);
    expect(ACT3_1907_INSPECTION_BARKS).toHaveLength(18);
    expect(
      ACT3_1907_INSPECTION_BARKS.every(
        (b) => b.era === "1907" && b.line.voiceMeta.googleVoicePreset === "ada_1907_victorian_mezzo",
      ),
    ).toBe(true);

    // Two-layer Alcatraz Broadway double-cross + 1859 Citadel showdown + Alamo Square epilogue
    const act5Ids = ACT5.ACT5_DIALOGUE_TREES.map((t) => t.treeId);
    expect(act5Ids).toContain("tree_act5_broadway_double_cross");
    expect(act5Ids).toContain("tree_act5_citadel_vault_showdown");
    expect(act5Ids).toContain("tree_act5_sunny_alamo_epilogue");

    // Progressive Amateur 3-tier phone lifelines across all 5 contacts
    const contacts = new Set(PHONE_DIALOGUE_TREES.map((t) => t.phoneContactId));
    for (const cId of PHONE_FRIEND_CONTACT_IDS) {
      expect(contacts.has(cId)).toBe(true);
    }
    const tiers = { 1: 0, 2: 0, 3: 0 };
    for (const pt of PHONE_DIALOGUE_TREES) {
      for (const n of Object.values(pt.nodes)) {
        for (const ch of n.choices ?? []) {
          if (ch.phoneHintTier) {
            tiers[ch.phoneHintTier] += 1;
            expect(ch.condition?.sleuthMode).not.toBe("master");
          }
        }
      }
    }
    expect(tiers[1]).toBeGreaterThanOrEqual(24);
    expect(tiers[2]).toBeGreaterThanOrEqual(24);
    expect(tiers[3]).toBeGreaterThanOrEqual(24);
  });

  it("validates 29-zone soundscape routing, 16 Google Voice Presets, and $0.00 dry-run TTS hashing", async () => {
    const audioSuite = validateAudioDataSuite(charactersConfig);
    expect(audioSuite.zoneSoundscapeManifest.zones).toHaveLength(ZONE_IDS.length);
    expect(audioSuite.voiceCastProfiles.presets).toHaveLength(GOOGLE_VOICE_PRESET_IDS.length);

    const dryRunResult = await runVoiceGenerationPipeline(
      parseCliArgs(["--dry-run", "--check"]),
      true,
    );
    expect(dryRunResult.mode).toBe("dry-run");
    expect(dryRunResult.totalDiscoveredLines).toBe(1071);
    expect(dryRunResult.filteredLines).toBe(1071);
    expect(dryRunResult.networkRequestsMade).toBe(0);
    expect(dryRunResult.actualSpendUsd).toBe(0);
  });
});
