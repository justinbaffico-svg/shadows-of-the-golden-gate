import { z } from "zod";
import {
  PhoneFriendContactIdSchema,
  SuspectIdSchema,
  validateTokenizedText,
  type CharactersConfig,
} from "./characters.js";
import { ClueIdSchema } from "./clues.js";
import { StateFlagIdSchema } from "./flags.js";
import { ItemIdSchema } from "./items.js";
import { PuzzleIdSchema } from "./puzzles.js";
import { EraIdSchema, TimeOfDaySchema, ZoneIdSchema } from "./zones.js";

/**
 * Canonical Master Story Progression DAG Contract (`src/contracts/story-dag.ts`).
 *
 * Models the complete 5-Act mystery spine (`src/data/story-dag.json`), including
 * objectives, item pickups/uses, clue discoveries, suspect interrogations,
 * snooping windows, reversible Day/Night shifts, the playable Sept 6, 1907
 * Cliff House throwback, trap/endgame isolation regions, and Amateur vs. Master
 * Sleuth hint & deduction chains.
 */

export const DAG_NODE_KINDS = [
  "act_gate",
  "objective",
  "dialogue",
  "item_pickup",
  "clue_discovery",
  "evidence_collection",
  "physical_inspection",
  "puzzle",
  "passage_unlock",
  "snoop_trigger",
  "snoop_discovery",
  "day_night_shift",
  "era_transition",
  "epilogue",
] as const;

export type DagNodeKind = (typeof DAG_NODE_KINDS)[number];
export const DagNodeKindSchema = z.enum(DAG_NODE_KINDS);

export const ISOLATION_REGIONS = [
  "none",
  "fort_point_magazine_trap",
  "throwback_1907",
  "alcatraz_endgame",
] as const;

export type IsolationRegion = (typeof ISOLATION_REGIONS)[number];
export const IsolationRegionSchema = z.enum(ISOLATION_REGIONS);

export const IsolationRegionDefinitionSchema = z.object({
  regionId: IsolationRegionSchema,
  description: z.string().min(1),
  allowedZoneIds: z.array(ZoneIdSchema).min(1),
  entryNodeId: z.string().min(1),
  exitNodeId: z.string().min(1),
  allowsDayNightClockAccess: z.boolean(),
});

export type IsolationRegionDefinition = z.infer<typeof IsolationRegionDefinitionSchema>;

export const StoryDagNodeSchema = z.object({
  nodeId: z.string().regex(/^[a-z0-9_]+$/),
  act: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
  ]),
  era: EraIdSchema,
  kind: DagNodeKindSchema,
  zoneId: ZoneIdSchema,
  title: z.string().min(1),
  summary: z.string().min(1),

  // Optional domain links
  puzzleId: PuzzleIdSchema.optional(),
  suspectId: SuspectIdSchema.optional(),
  isRepeatable: z.boolean().default(false),
  isMandatoryForCompletion: z.boolean().default(true),
  isolationRegion: IsolationRegionSchema.default("none"),

  // Explicit Causal / State Preconditions
  requiresNodeIds: z.array(z.string().min(1)).default([]),
  requiresFlags: z.array(StateFlagIdSchema).default([]),
  forbiddenFlags: z.array(StateFlagIdSchema).default([]),
  requiresItems: z.array(ItemIdSchema).default([]),
  requiresClues: z.array(ClueIdSchema).default([]),
  requiredTimeOfDay: z.enum(["day", "night", "storm_1907", "any"]).default("any"),

  // Deterministic State Transitions / Effects
  setsFlags: z.array(StateFlagIdSchema).default([]),
  clearsFlags: z.array(StateFlagIdSchema).default([]),
  grantsItems: z.array(ItemIdSchema).default([]),
  consumesItems: z.array(ItemIdSchema).default([]),
  unlocksClues: z.array(ClueIdSchema).default([]),
  setsTimeOfDay: TimeOfDaySchema.optional(),
  transitionsToEra: EraIdSchema.optional(),
});

export type StoryDagNode = z.infer<typeof StoryDagNodeSchema>;

export const HintChainSchema = z.object({
  chainId: z.string().regex(/^hint_[a-z0-9_]+$/),
  act: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
  ]),
  targetNodeId: z.string().min(1),
  puzzleId: PuzzleIdSchema.optional(),
  amateur: z.object({
    notebookChecklistLabel: z.string().min(1),
    hotspotShimmerZoneId: ZoneIdSchema,
    phoneContactId: PhoneFriendContactIdSchema,
    progressiveHints: z.tuple([
      z.string().min(1),
      z.string().min(1),
      z.string().min(1),
    ]),
  }),
  master: z.object({
    notebookChecklistLabel: z.null(),
    requiredDeductionClueIds: z.array(ClueIdSchema).min(1),
    loreOnlyPhoneBanter: z.string().min(1),
  }),
});

export type HintChain = z.infer<typeof HintChainSchema>;

export const ReversibleDayNightClockRuleSchema = z.object({
  clockZoneId: z.literal("zone_1c_guest_bedroom"),
  unlockFlagId: z.literal("unlocked_alarm_clock_day_night"),
  dayFlagId: z.literal("time_is_day"),
  nightFlagId: z.literal("time_is_night"),
  availableInEras: z.tuple([z.literal("2026")]),
  blockedInIsolationRegions: z.array(IsolationRegionSchema),
  /** Once wound, the sleuth's phone shifts the time from any zone that supports the target time. */
  phoneShiftAnywhere: z.boolean(),
});

export type ReversibleDayNightClockRule = z.infer<typeof ReversibleDayNightClockRuleSchema>;

export const StoryDagSchema = z
  .object({
    schemaVersion: z.literal("1.0.0"),
    gameId: z.literal("shadows-of-the-golden-gate"),
    startNodeId: z.string().min(1),
    terminalNodeId: z.string().min(1),
    initialState: z.object({
      era: z.literal("2026"),
      timeOfDay: z.literal("day"),
      startZoneId: z.literal("zone_1a_parlor"),
      initialFlags: z.array(StateFlagIdSchema).min(1),
      initialClues: z.array(ClueIdSchema),
      initialItems: z.array(ItemIdSchema),
    }),
    reversibleDayNightClock: ReversibleDayNightClockRuleSchema,
    isolationRegions: z.array(IsolationRegionDefinitionSchema).min(3),
    nodes: z.array(StoryDagNodeSchema).min(40),
    hintChains: z.array(HintChainSchema).min(24),
  })
  .superRefine((dag, ctx) => {
    const nodeMap = new Map<string, StoryDagNode>();
    for (const node of dag.nodes) {
      if (nodeMap.has(node.nodeId)) {
        ctx.addIssue({
          code: "custom",
          path: ["nodes"],
          message: `Duplicate DAG nodeId "${node.nodeId}".`,
        });
      }
      nodeMap.set(node.nodeId, node);

      if (node.kind === "puzzle" && !node.puzzleId) {
        ctx.addIssue({
          code: "custom",
          path: ["nodes", node.nodeId, "puzzleId"],
          message: `Puzzle node "${node.nodeId}" must specify a canonical puzzleId.`,
        });
      }
      if (
        (node.kind === "snoop_trigger" || node.kind === "snoop_discovery") &&
        !node.suspectId
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["nodes", node.nodeId, "suspectId"],
          message: `Snoop node "${node.nodeId}" must specify a canonical suspectId.`,
        });
      }
    }

    if (!nodeMap.has(dag.startNodeId)) {
      ctx.addIssue({
        code: "custom",
        path: ["startNodeId"],
        message: `startNodeId "${dag.startNodeId}" does not exist in nodes.`,
      });
    }
    if (!nodeMap.has(dag.terminalNodeId)) {
      ctx.addIssue({
        code: "custom",
        path: ["terminalNodeId"],
        message: `terminalNodeId "${dag.terminalNodeId}" does not exist in nodes.`,
      });
    }

    for (const node of dag.nodes) {
      for (const reqId of node.requiresNodeIds) {
        if (!nodeMap.has(reqId)) {
          ctx.addIssue({
            code: "custom",
            path: ["nodes", node.nodeId, "requiresNodeIds"],
            message: `Node "${node.nodeId}" depends on unknown nodeId "${reqId}".`,
          });
        }
      }
    }

    for (const region of dag.isolationRegions) {
      if (!nodeMap.has(region.entryNodeId)) {
        ctx.addIssue({
          code: "custom",
          path: ["isolationRegions", region.regionId, "entryNodeId"],
          message: `Isolation region "${region.regionId}" references unknown entryNodeId "${region.entryNodeId}".`,
        });
      }
      if (!nodeMap.has(region.exitNodeId)) {
        ctx.addIssue({
          code: "custom",
          path: ["isolationRegions", region.regionId, "exitNodeId"],
          message: `Isolation region "${region.regionId}" references unknown exitNodeId "${region.exitNodeId}".`,
        });
      }
    }

    const seenHintIds = new Set<string>();
    for (const hc of dag.hintChains) {
      if (seenHintIds.has(hc.chainId)) {
        ctx.addIssue({
          code: "custom",
          path: ["hintChains"],
          message: `Duplicate hint chainId "${hc.chainId}".`,
        });
      }
      seenHintIds.add(hc.chainId);

      if (!nodeMap.has(hc.targetNodeId)) {
        ctx.addIssue({
          code: "custom",
          path: ["hintChains", hc.chainId, "targetNodeId"],
          message: `Hint chain "${hc.chainId}" targets unknown nodeId "${hc.targetNodeId}".`,
        });
      }
    }
  });

export type StoryDag = z.infer<typeof StoryDagSchema>;

/**
 * Validates that every user-facing string in `story-dag.json` (titles, summaries,
 * Amateur checklists, progressive hints, and Master lore banter) uses `{{...}}`
 * character tokens with zero hardcoded character or brand names.
 */
export function validateStoryDagTextTokens(dag: StoryDag, config: CharactersConfig): string[] {
  const errors: string[] = [];

  for (const region of dag.isolationRegions) {
    for (const issue of validateTokenizedText(region.description, config)) {
      errors.push(`[DAG isolationRegion:${region.regionId}.description] ${issue.message}`);
    }
  }

  for (const node of dag.nodes) {
    for (const issue of validateTokenizedText(node.title, config)) {
      errors.push(`[DAG node:${node.nodeId}.title] ${issue.message}`);
    }
    for (const issue of validateTokenizedText(node.summary, config)) {
      errors.push(`[DAG node:${node.nodeId}.summary] ${issue.message}`);
    }
  }

  for (const hc of dag.hintChains) {
    for (const issue of validateTokenizedText(hc.amateur.notebookChecklistLabel, config)) {
      errors.push(`[HintChain:${hc.chainId}.amateur.notebookChecklistLabel] ${issue.message}`);
    }
    hc.amateur.progressiveHints.forEach((hintText, idx) => {
      for (const issue of validateTokenizedText(hintText, config)) {
        errors.push(`[HintChain:${hc.chainId}.amateur.progressiveHints[${idx}]] ${issue.message}`);
      }
    });
    for (const issue of validateTokenizedText(hc.master.loreOnlyPhoneBanter, config)) {
      errors.push(`[HintChain:${hc.chainId}.master.loreOnlyPhoneBanter] ${issue.message}`);
    }
  }

  return errors;
}
