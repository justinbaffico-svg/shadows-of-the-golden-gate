import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  CANONICAL_ZONE_GRAPHICS_BUDGET_MANIFEST,
  CharactersConfigSchema,
  ClueDefinitionSchema,
  ClueIdSchema,
  DialogueNodeSchema,
  DialogueTreeSchema,
  FlagDefinitionSchema,
  ItemDefinitionSchema,
  ItemIdSchema,
  PuzzleDefinitionSchema,
  PuzzleIdSchema,
  SoundCueIdSchema,
  SoundCueManifestSchema,
  StateFlagIdSchema,
  StoryDagSchema,
  ZoneDefinitionSchema,
  ZoneGraphicsBudgetManifestSchema,
  ZoneGraphicsBudgetSchema,
  ZoneIdSchema,
} from "../src/contracts/index.js";

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCHEMAS_DIR = resolve(ROOT_DIR, "src/contracts/schemas");

export function buildSchemaDocuments(): Record<string, unknown> {
  const toSchema = (schema: z.ZodType, title: string, id: string) => ({
    ...z.toJSONSchema(schema, {
      target: "draft-2020-12",
      unrepresentable: "any",
    }),
    $id: `https://shadows-golden-gate.local/schemas/${id}`,
    title,
  });

  return {
    "characters.schema.json": toSchema(
      CharactersConfigSchema,
      "CharactersConfig",
      "characters.schema.json",
    ),
    "zones.schema.json": toSchema(
      z.object({
        zoneId: ZoneIdSchema,
        definition: ZoneDefinitionSchema,
      }),
      "ZoneContracts",
      "zones.schema.json",
    ),
    "puzzles.schema.json": toSchema(
      z.object({
        puzzleId: PuzzleIdSchema,
        definition: PuzzleDefinitionSchema,
      }),
      "PuzzleContracts",
      "puzzles.schema.json",
    ),
    "items.schema.json": toSchema(
      z.object({
        itemId: ItemIdSchema,
        definition: ItemDefinitionSchema,
      }),
      "ItemContracts",
      "items.schema.json",
    ),
    "clues.schema.json": toSchema(
      z.object({
        clueId: ClueIdSchema,
        definition: ClueDefinitionSchema,
      }),
      "ClueContracts",
      "clues.schema.json",
    ),
    "flags.schema.json": toSchema(
      z.object({
        flagId: StateFlagIdSchema,
        definition: FlagDefinitionSchema,
      }),
      "StateFlagContracts",
      "flags.schema.json",
    ),
    "dialogue-node.schema.json": toSchema(
      DialogueNodeSchema,
      "DialogueNode",
      "dialogue-node.schema.json",
    ),
    "dialogue-tree.schema.json": toSchema(
      DialogueTreeSchema,
      "DialogueTree",
      "dialogue-tree.schema.json",
    ),
    "sound-cue-manifest.schema.json": toSchema(
      z.object({
        soundCueId: SoundCueIdSchema.optional(),
        manifest: SoundCueManifestSchema,
      }),
      "SoundCueManifestWrapper",
      "sound-cue-manifest-wrapper.schema.json",
    ),
    "zone-graphics-budget.schema.json": toSchema(
      ZoneGraphicsBudgetSchema,
      "ZoneGraphicsBudget",
      "zone-graphics-budget.schema.json",
    ),
    "zone-graphics-budget-manifest.schema.json": toSchema(
      ZoneGraphicsBudgetManifestSchema,
      "ZoneGraphicsBudgetManifest",
      "zone-graphics-budget-manifest.schema.json",
    ),
    "story-dag.schema.json": toSchema(
      StoryDagSchema,
      "StoryDag",
      "story-dag.schema.json",
    ),
  };
}

// Emit direct top-level SoundCueManifest schema so `sound-cue-manifest.json` validates directly against it.
export function buildDirectSchemaDocuments(): Record<string, unknown> {
  const docs = buildSchemaDocuments();
  docs["sound-cue-manifest.schema.json"] = {
    ...z.toJSONSchema(SoundCueManifestSchema, {
      target: "draft-2020-12",
      unrepresentable: "any",
    }),
    $id: "https://shadows-golden-gate.local/schemas/sound-cue-manifest.schema.json",
    title: "SoundCueManifest",
  };
  docs["sound-cue-id.schema.json"] = {
    ...z.toJSONSchema(SoundCueIdSchema, {
      target: "draft-2020-12",
      unrepresentable: "any",
    }),
    $id: "https://shadows-golden-gate.local/schemas/sound-cue-id.schema.json",
    title: "SoundCueId",
  };
  return docs;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync(SCHEMAS_DIR, { recursive: true });
  const docs = buildDirectSchemaDocuments();
  for (const [filename, content] of Object.entries(docs)) {
    writeFileSync(resolve(SCHEMAS_DIR, filename), `${JSON.stringify(content, null, 2)}\n`, "utf8");
  }

  const budgetsPath = resolve(ROOT_DIR, "src/data/zone-graphics-budgets.json");
  mkdirSync(dirname(budgetsPath), { recursive: true });
  writeFileSync(
    budgetsPath,
    `${JSON.stringify(
      {
        $schema: "../contracts/schemas/zone-graphics-budget-manifest.schema.json",
        ...CANONICAL_ZONE_GRAPHICS_BUDGET_MANIFEST,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );

  console.log(
    `Generated ${Object.keys(docs).length} JSON Schema files in src/contracts/schemas/ and src/data/zone-graphics-budgets.json.`,
  );
}
