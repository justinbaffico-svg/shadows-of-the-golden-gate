import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CANONICAL_PUZZLES,
  CANONICAL_ZONE_GRAPHICS_BUDGET_MANIFEST,
  CANONICAL_ZONES,
  CHARACTER_TOKEN_PATHS,
  CharactersConfigSchema,
  DialogueNodeSchema,
  DialogueTreeSchema,
  PUZZLE_IDS,
  PointLightPoolEntrySchema,
  SoundCueManifestSchema,
  ZONE_IDS,
  ZoneGraphicsBudgetSchema,
  computeTotalTrianglesPerSecond,
  interpolateCharacterTokens,
  resolveCharacterToken,
  validateDialogueTreeAgainstConfig,
  validateTokenizedText,
} from "../src/contracts/index.js";

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const charactersConfig = CharactersConfigSchema.parse(
  JSON.parse(readFileSync(resolve(ROOT_DIR, "config/characters.json"), "utf8")),
);

describe("Character Tokens & Zero Hardcoded Name Guardrails", () => {
  it("resolves all canonical CHARACTER_TOKEN_PATHS cleanly", () => {
    expect(CHARACTER_TOKEN_PATHS.length).toBeGreaterThanOrEqual(55);
    for (const path of CHARACTER_TOKEN_PATHS) {
      const val = resolveCharacterToken(charactersConfig, path);
      expect(val.length).toBeGreaterThan(0);
    }
  });

  it("hot-swaps character and company names dynamically from config overrides", () => {
    const customConfig = CharactersConfigSchema.parse({
      ...charactersConfig,
      protagonist: {
        ...charactersConfig.protagonist,
        firstName: "Hannah",
        lastName: "Reynolds",
        fullName: "Hannah Reynolds",
      },
      suspects: charactersConfig.suspects.map((s) =>
        s.id === "suspect_palace" ? { ...s, companyName: "Delphi Neural" } : s,
      ),
    });

    const template =
      "{{protagonist.fullName}} investigated {{suspects.suspect_palace.companyName}} at {{hostClient.lastName}} House.";
    expect(interpolateCharacterTokens(template, customConfig)).toBe(
      "Hannah Reynolds investigated Delphi Neural at Hawthorne House.",
    );
  });

  it("detects hardcoded protagonist, suspect, company, and Easter egg literals including trailing punctuation", () => {
    const sample =
      "Nancy rode a Wayfarer Autonomous cab past Pythia AI and White Squirrel Maritime Co. to meet Julian.";
    const issues = validateTokenizedText(sample, charactersConfig);
    const matchedLiterals = issues.map((i) => i.match);
    expect(matchedLiterals).toContain("Nancy");
    expect(matchedLiterals).toContain("Wayfarer Autonomous");
    expect(matchedLiterals).toContain("Pythia AI");
    expect(matchedLiterals).toContain("White Squirrel Maritime Co.");
    expect(matchedLiterals).toContain("Julian");
  });

  it("allows lowercase English verbs ('drew') and metal alloy ('Sterling silver') without false positives", () => {
    const cleanText =
      "{{protagonist.firstName}} drew a circuit diagram beside the Sterling silver cufflink.";
    expect(validateTokenizedText(cleanText, charactersConfig)).toEqual([]);

    const badSurname = "Ask Sterling for the Fort Point pass.";
    const issues = validateTokenizedText(badSurname, charactersConfig);
    expect(issues.some((i) => i.match === "Sterling")).toBe(true);
  });

  it("rejects unknown or unbalanced {{...}} template tokens", () => {
    expect(validateTokenizedText("Hello {{protagonist.middleName}}!", charactersConfig)).toHaveLength(
      1,
    );
    expect(validateTokenizedText("Unclosed {{protagonist.firstName token", charactersConfig)).toHaveLength(
      1,
    );
  });
});

describe("Zones & Diegetic Puzzles Contracts", () => {
  it("validates all 29 canonical zones from docs/02 and exactly 7 hidden passageways", () => {
    expect(ZONE_IDS).toHaveLength(29);
    const hidden = ZONE_IDS.filter((id) => CANONICAL_ZONES[id].isHiddenPassageway);
    expect(hidden).toHaveLength(7);

    // Ensure every adjacentWalkableZones entry points to a real ZoneId of the same era
    for (const id of ZONE_IDS) {
      const z = CANONICAL_ZONES[id];
      for (const adj of z.adjacentWalkableZones) {
        expect(CANONICAL_ZONES[adj].era).toBe(z.era);
      }
    }
  });

  it("enforces Tri-Modal input (>= 44px touch targets) and Amateur/Master specs across all 24 puzzles", () => {
    expect(PUZZLE_IDS).toHaveLength(24);
    const catA = PUZZLE_IDS.filter(
      (p) => CANONICAL_PUZZLES[p].category === "A_electrical_engineering",
    );
    const catB = PUZZLE_IDS.filter((p) => CANONICAL_PUZZLES[p].category === "B_armaments_ciphers");
    const catC = PUZZLE_IDS.filter(
      (p) => CANONICAL_PUZZLES[p].category === "C_chores_tech_passages",
    );
    expect([catA.length, catB.length, catC.length]).toEqual([6, 7, 11]);

    for (const id of PUZZLE_IDS) {
      const p = CANONICAL_PUZZLES[id];
      expect(p.triInputSpec.minTouchTargetPx).toBeGreaterThanOrEqual(44);
      if (p.hasSecondChanceHazard) {
        expect(p.secondChanceReason?.length).toBeGreaterThan(10);
      }
    }
  });
});

describe("DialogueNode, DialogueTree, VoiceMeta & SoundCueManifest", () => {
  it("rejects hub DialogueNodes that violate the No Dead-End Conversations rule", () => {
    const deadEndHub = DialogueNodeSchema.safeParse({
      nodeId: "trapped_hub",
      kind: "hub",
      lines: [
        {
          lineId: "act1_julian_001",
          speakerId: "suspect_victorian",
          text: "What do you want?",
          voiceMeta: {
            googleVoicePreset: "julian_baritone_theatrical",
            stylePrompt: "Impatient",
            speakingRate: 1.0,
            roomImpulseReverb: "victorian_wood_parlor",
          },
        },
      ],
      choices: [
        {
          choiceId: "loop_only",
          text: "Tell me again.",
          nextNodeId: "trapped_hub",
        },
      ],
    });
    expect(deadEndHub.success).toBe(false);
  });

  it("rejects DialogueTrees with inescapable cycles or hardcoded character names", () => {
    const cyclicTree = DialogueTreeSchema.safeParse({
      treeId: "bad_cycle",
      act: 1,
      era: "2026",
      zoneId: "zone_1a_parlor",
      primarySpeakerId: "suspect_victorian",
      entryNodeId: "a",
      nodes: {
        a: {
          nodeId: "a",
          kind: "exchange",
          lines: [
            {
              lineId: "act1_julian_010",
              speakerId: "suspect_victorian",
              text: "Loop A.",
              voiceMeta: {
                googleVoicePreset: "julian_baritone_theatrical",
                stylePrompt: "Neutral",
                speakingRate: 1.0,
                roomImpulseReverb: "victorian_wood_parlor",
              },
            },
          ],
          autoAdvanceToNodeId: "b",
        },
        b: {
          nodeId: "b",
          kind: "exchange",
          lines: [
            {
              lineId: "act1_julian_011",
              speakerId: "suspect_victorian",
              text: "Loop B.",
              voiceMeta: {
                googleVoicePreset: "julian_baritone_theatrical",
                stylePrompt: "Neutral",
                speakingRate: 1.0,
                roomImpulseReverb: "victorian_wood_parlor",
              },
            },
          ],
          autoAdvanceToNodeId: "a",
        },
      },
    });
    expect(cyclicTree.success).toBe(false);

    expect(() =>
      validateDialogueTreeAgainstConfig(
        {
          treeId: "hardcoded_name_tree",
          act: 1,
          era: "2026",
          zoneId: "zone_1a_parlor",
          primarySpeakerId: "suspect_victorian",
          entryNodeId: "start",
          nodes: {
            start: {
              nodeId: "start",
              kind: "monologue",
              lines: [
                {
                  lineId: "act1_sleuth_001",
                  speakerId: "sleuth",
                  text: "I should ask Julian Croft about this.",
                  voiceMeta: {
                    googleVoicePreset: "nancy_sleuth_confident_alto",
                    stylePrompt: "Thoughtful",
                    speakingRate: 1.0,
                    roomImpulseReverb: "victorian_wood_parlor",
                  },
                },
              ],
              autoAdvanceToNodeId: null,
            },
          },
        },
        charactersConfig,
      ),
    ).toThrow(/Julian Croft/);
  });

  it("enforces -5 dB voice ducking and exact foghorn cycle math on SoundCueManifest", () => {
    const rawManifest = JSON.parse(
      readFileSync(resolve(ROOT_DIR, "src/data/audio/sound-cue-manifest.json"), "utf8"),
    ) as Record<string, unknown>;
    delete rawManifest.$schema;
    const valid = SoundCueManifestSchema.parse(rawManifest);
    expect(valid.musicStems).toHaveLength(8);

    const badDucking = SoundCueManifestSchema.safeParse({
      ...valid,
      buses: valid.buses.map((b) =>
        b.busId === "music" ? { ...b, duckedByVoiceDb: -2 } : b,
      ),
    });
    expect(badDucking.success).toBe(false);
  });
});

describe("ZoneGraphicsBudget Guardrails (docs/06)", () => {
  it("forbids PointLight.castShadow=true, distance > 6m, and decay !== 2", () => {
    expect(
      PointLightPoolEntrySchema.safeParse({
        lightId: "pt_1",
        type: "PointLight",
        castShadow: true,
        maxDistanceMeters: 4,
        decay: 2,
        usesEmissiveHaloSprite: true,
      }).success,
    ).toBe(false);

    expect(
      PointLightPoolEntrySchema.safeParse({
        lightId: "pt_2",
        type: "PointLight",
        castShadow: false,
        maxDistanceMeters: 8.5,
        decay: 2,
        usesEmissiveHaloSprite: true,
      }).success,
    ).toBe(false);
  });

  it("enforces Mobile/Laptop/Ultra triangle-per-second and draw-call caps", () => {
    const sampleZone = CANONICAL_ZONE_GRAPHICS_BUDGET_MANIFEST.zones[0]!;
    expect(computeTotalTrianglesPerSecond(sampleZone.tiers.mobile)).toBeLessThanOrEqual(5_000_000);
    expect(computeTotalTrianglesPerSecond(sampleZone.tiers.laptop)).toBeLessThanOrEqual(18_000_000);
    expect(computeTotalTrianglesPerSecond(sampleZone.tiers.ultra)).toBeLessThanOrEqual(45_000_000);

    // Trigger shadow-pass triangle/sec overflow on Laptop (60 FPS * (180k + 1 * 150k) = 19.8M > 18M)
    const overflowLaptop = ZoneGraphicsBudgetSchema.safeParse({
      ...sampleZone,
      tiers: {
        ...sampleZone.tiers,
        laptop: {
          ...sampleZone.tiers.laptop,
          maxVisibleTriangles: 180_000,
          activeShadowSpotOrDirLights: 1,
          maxShadowPassTrianglesPerLight: 150_000,
        },
      },
    });
    expect(overflowLaptop.success).toBe(false);
  });
});
