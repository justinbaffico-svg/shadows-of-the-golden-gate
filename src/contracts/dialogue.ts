import { z } from "zod";
import {
  PhoneFriendContactIdSchema,
  SpeakerIdSchema,
  validateTokenizedText,
  type CharactersConfig,
} from "./characters.js";
import { ClueIdSchema } from "./clues.js";
import { StateFlagIdSchema } from "./flags.js";
import { ItemIdSchema } from "./items.js";
import { PuzzleIdSchema, SleuthModeSchema } from "./puzzles.js";
import { RoomImpulseReverbIdSchema, SoundCueIdSchema } from "./audio.js";
import { EraIdSchema, TimeOfDaySchema, ZoneIdSchema } from "./zones.js";

/**
 * Canonical Voice-Ready Interactive Dialogue & Phone Lifeline Contracts
 * (`docs/04-script-structure-and-sample-scenes.md` & `docs/06-sound-voice-and-graphics-budgets.md`).
 *
 * Enforces:
 * 1. Deterministic `lineId` and complete `voiceMeta` for offline Google AI TTS synthesis.
 * 2. `sfxCue` hooks before/during/after spoken lines and on choice selection.
 * 3. Zero hardcoded character/brand names (validated via `validateDialogueTreeAgainstConfig`).
 * 4. Clue-gated branches & No Dead-End Conversations (`docs/04` Rules 1 & 2).
 */

export const GOOGLE_VOICE_PRESET_IDS = [
  "nancy_sleuth_confident_alto",
  "ada_1907_victorian_mezzo",
  "carson_dad_warm_baritone",
  "nate_partner_easygoing_tenor",
  "bea_friend_bright_soprano",
  "frankie_friend_crisp_contralto",
  "grant_brother_earnest_tenor",
  "leo_brother_wry_baritone",
  "eleanor_client_patrician_alto",
  "julian_baritone_theatrical",
  "tessa_curator_clipped_mezzo",
  "dante_wharf_husky_baritone",
  "mira_founder_polished_alto",
  "otis_gripman_gravelly_bass",
  "oracle_automaton_cloned_eleanor",
  "narrator_archival_neutral",
] as const;

export type GoogleVoicePresetId = (typeof GOOGLE_VOICE_PRESET_IDS)[number];
export const GoogleVoicePresetIdSchema = z.enum(GOOGLE_VOICE_PRESET_IDS);

export const PORTRAIT_EMOTIONS = [
  "neutral",
  "curious",
  "determined",
  "suspicious",
  "flustered",
  "defensive",
  "amused",
  "urgent",
  "eerie",
] as const;

export type PortraitEmotion = (typeof PORTRAIT_EMOTIONS)[number];
export const PortraitEmotionSchema = z.enum(PORTRAIT_EMOTIONS);

export const LINE_ID_REGEX = /^(act[1-5]|act3_1907|phone|bark|doc)_[a-z0-9_]+_[0-9]{3}$/;

export const SfxCueHookSchema = z.object({
  cueId: SoundCueIdSchema,
  timing: z.enum(["before_line", "during_line", "after_line", "on_choice_select"]),
  offsetMs: z.number().int().min(0).max(15000).optional(),
  gainDb: z.number().min(-30).max(6).optional(),
});

export type SfxCueHook = z.infer<typeof SfxCueHookSchema>;

export const VoiceMetaSchema = z.object({
  googleVoicePreset: GoogleVoicePresetIdSchema,
  stylePrompt: z.string().min(5),
  speakingRate: z.number().min(0.7).max(1.35),
  pitchSemitones: z.number().min(-6).max(6).optional(),
  roomImpulseReverb: RoomImpulseReverbIdSchema,
  sfxCueBefore: SoundCueIdSchema.optional(),
  sfxCueDuring: SoundCueIdSchema.optional(),
  sfxCueAfter: SoundCueIdSchema.optional(),
  portraitEmotion: PortraitEmotionSchema.optional(),
  ttsContentHash: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
});

export type VoiceMeta = z.infer<typeof VoiceMetaSchema>;

export const SpokenLineSchema = z.object({
  lineId: z.string().regex(LINE_ID_REGEX, {
    message:
      "lineId must follow deterministic format: (act1..act5|act3_1907|phone|bark|doc)_<slug>_<3-digit-index>",
  }),
  speakerId: SpeakerIdSchema,
  text: z.string().min(1),
  voiceMeta: VoiceMetaSchema,
  sfxHooks: z.array(SfxCueHookSchema).optional(),
});

export type SpokenLine = z.infer<typeof SpokenLineSchema>;

export const DialogueConditionSchema = z.object({
  requiredFlags: z.array(StateFlagIdSchema).optional(),
  forbiddenFlags: z.array(StateFlagIdSchema).optional(),
  requiredClues: z.array(ClueIdSchema).optional(),
  requiredItems: z.array(ItemIdSchema).optional(),
  sleuthMode: SleuthModeSchema.optional(),
  timeOfDay: TimeOfDaySchema.optional(),
  era: EraIdSchema.optional(),
});

export type DialogueCondition = z.infer<typeof DialogueConditionSchema>;

export const DialogueEffectSchema = z.object({
  setFlags: z.array(StateFlagIdSchema).optional(),
  clearFlags: z.array(StateFlagIdSchema).optional(),
  grantItems: z.array(ItemIdSchema).optional(),
  consumeItems: z.array(ItemIdSchema).optional(),
  unlockClues: z.array(ClueIdSchema).optional(),
  triggerPuzzleId: PuzzleIdSchema.optional(),
  transitionToZoneId: ZoneIdSchema.optional(),
  sfxCue: SoundCueIdSchema.optional(),
});

export type DialogueEffect = z.infer<typeof DialogueEffectSchema>;

export const DialogueChoiceSchema = z.object({
  choiceId: z.string().min(1),
  text: z.string().min(1),
  playerLine: SpokenLineSchema.optional(),
  condition: DialogueConditionSchema.optional(),
  effects: DialogueEffectSchema.optional(),
  sfxCue: SoundCueIdSchema.optional(),
  sfxHooks: z.array(SfxCueHookSchema).optional(),
  nextNodeId: z.string().min(1).nullable(),
  isPoliteSignOff: z.boolean().optional(),
  phoneHintTier: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
});

export type DialogueChoice = z.infer<typeof DialogueChoiceSchema>;

export const DialogueNodeSchema = z
  .object({
    nodeId: z.string().min(1),
    kind: z.enum(["hub", "exchange", "monologue", "phone_call", "cinematic"]),
    lines: z.array(SpokenLineSchema).min(1),
    choices: z.array(DialogueChoiceSchema).optional(),
    autoAdvanceToNodeId: z.string().min(1).nullable().optional(),
    onEnterEffects: DialogueEffectSchema.optional(),
    sfxHooks: z.array(SfxCueHookSchema).optional(),
  })
  .superRefine((node, ctx) => {
    const hasChoices = Array.isArray(node.choices) && node.choices.length > 0;
    const hasAutoAdvance = node.autoAdvanceToNodeId !== undefined;
    if (!hasChoices && !hasAutoAdvance) {
      ctx.addIssue({
        code: "custom",
        path: ["choices"],
        message: `DialogueNode "${node.nodeId}" must specify either non-empty choices or autoAdvanceToNodeId (including null to end conversation).`,
      });
    }
    if (hasChoices && hasAutoAdvance) {
      ctx.addIssue({
        code: "custom",
        path: ["autoAdvanceToNodeId"],
        message: `DialogueNode "${node.nodeId}" cannot mix interactive choices with autoAdvanceToNodeId.`,
      });
    }
    if (node.kind === "hub") {
      const hasUnconditionalExit = (node.choices ?? []).some(
        (c) =>
          (c.isPoliteSignOff === true || c.nextNodeId === null) &&
          c.condition === undefined,
      );
      if (!hasUnconditionalExit) {
        ctx.addIssue({
          code: "custom",
          path: ["choices"],
          message: `Hub DialogueNode "${node.nodeId}" violates No Dead-End Conversations rule (docs/04): must offer at least one unconditional sign-off/exit choice.`,
        });
      }
    }
  });

export type DialogueNode = z.infer<typeof DialogueNodeSchema>;

export const DialogueTreeSchema = z
  .object({
    treeId: z.string().min(1),
    act: z.union([
      z.literal(1),
      z.literal(2),
      z.literal(3),
      z.literal(4),
      z.literal(5),
    ]),
    era: EraIdSchema,
    zoneId: ZoneIdSchema,
    primarySpeakerId: SpeakerIdSchema,
    phoneContactId: PhoneFriendContactIdSchema.optional(),
    entryNodeId: z.string().min(1),
    nodes: z.record(z.string().min(1), DialogueNodeSchema),
  })
  .superRefine((tree, ctx) => {
    if (!(tree.entryNodeId in tree.nodes)) {
      ctx.addIssue({
        code: "custom",
        path: ["entryNodeId"],
        message: `entryNodeId "${tree.entryNodeId}" does not exist in DialogueTree "${tree.treeId}".`,
      });
      return;
    }

    const seenLineIds = new Set<string>();
    for (const [key, node] of Object.entries(tree.nodes)) {
      if (node.nodeId !== key) {
        ctx.addIssue({
          code: "custom",
          path: ["nodes", key, "nodeId"],
          message: `Node map key "${key}" does not match node.nodeId "${node.nodeId}".`,
        });
      }

      for (const line of node.lines) {
        if (seenLineIds.has(line.lineId)) {
          ctx.addIssue({
            code: "custom",
            path: ["nodes", key, "lines"],
            message: `Duplicate lineId "${line.lineId}" in DialogueTree "${tree.treeId}".`,
          });
        }
        seenLineIds.add(line.lineId);
      }

      if (node.autoAdvanceToNodeId && !(node.autoAdvanceToNodeId in tree.nodes)) {
        ctx.addIssue({
          code: "custom",
          path: ["nodes", key, "autoAdvanceToNodeId"],
          message: `autoAdvanceToNodeId "${node.autoAdvanceToNodeId}" does not exist in DialogueTree "${tree.treeId}".`,
        });
      }

      for (const choice of node.choices ?? []) {
        if (choice.playerLine) {
          if (seenLineIds.has(choice.playerLine.lineId)) {
            ctx.addIssue({
              code: "custom",
              path: ["nodes", key, "choices"],
              message: `Duplicate playerLine lineId "${choice.playerLine.lineId}" in DialogueTree "${tree.treeId}".`,
            });
          }
          seenLineIds.add(choice.playerLine.lineId);
        }
        if (choice.nextNodeId !== null && !(choice.nextNodeId in tree.nodes)) {
          ctx.addIssue({
            code: "custom",
            path: ["nodes", key, "choices"],
            message: `Choice "${choice.choiceId}" targets unknown nextNodeId "${choice.nextNodeId}".`,
          });
        }
      }
    }

    // Reverse reachability check: prove EVERY reachable node from entryNodeId has a path to null (exit).
    const canReachExit = new Set<string>();
    let changed = true;
    while (changed) {
      changed = false;
      for (const [id, node] of Object.entries(tree.nodes)) {
        if (canReachExit.has(id)) continue;
        const autoExits =
          node.autoAdvanceToNodeId === null ||
          (typeof node.autoAdvanceToNodeId === "string" &&
            canReachExit.has(node.autoAdvanceToNodeId));
        const choiceExits = (node.choices ?? []).some(
          (c) => c.nextNodeId === null || canReachExit.has(c.nextNodeId),
        );
        if (autoExits || choiceExits) {
          canReachExit.add(id);
          changed = true;
        }
      }
    }

    for (const id of Object.keys(tree.nodes)) {
      if (!canReachExit.has(id)) {
        ctx.addIssue({
          code: "custom",
          path: ["nodes", id],
          message: `DialogueNode "${id}" in tree "${tree.treeId}" cannot reach a conversation exit (dead-end loop).`,
        });
      }
    }
  });

export type DialogueTree = z.infer<typeof DialogueTreeSchema>;

/**
 * Validates a `DialogueTree` both structurally AND against `config/characters.json`
 * to ensure zero hardcoded character/brand names and 100% valid `{{...}}` template tokens.
 */
export function validateDialogueTreeAgainstConfig(
  input: unknown,
  config: CharactersConfig,
): DialogueTree {
  const tree = DialogueTreeSchema.parse(input);
  const errors: string[] = [];

  for (const node of Object.values(tree.nodes)) {
    for (const line of node.lines) {
      for (const issue of validateTokenizedText(line.text, config)) {
        errors.push(`[${tree.treeId}/${node.nodeId}/${line.lineId}] ${issue.message}`);
      }
    }
    for (const choice of node.choices ?? []) {
      for (const issue of validateTokenizedText(choice.text, config)) {
        errors.push(`[${tree.treeId}/${node.nodeId}/${choice.choiceId}] ${issue.message}`);
      }
      if (choice.playerLine) {
        for (const issue of validateTokenizedText(choice.playerLine.text, config)) {
          errors.push(
            `[${tree.treeId}/${node.nodeId}/${choice.playerLine.lineId}] ${issue.message}`,
          );
        }
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(`DialogueTree "${tree.treeId}" failed character token rules:\n${errors.join("\n")}`);
  }
  return tree;
}
