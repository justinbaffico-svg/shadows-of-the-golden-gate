import type { HotspotAnchor3D } from "../scenes/types.js";
import {
  LOC1_INTERACTION_HINTS,
  LOC1_TALK_GATE_HINTS,
  type InteractionHint,
  type InteractionHintResolver,
} from "../scenes/loc1_victorian/interaction-hints.js";
import { LOC2_INTERACTION_HINTS, LOC2_TALK_GATE_HINTS } from "../scenes/loc2_presidio/interaction-hints.js";
import type { ProgressState } from "../state/index.js";
import { SPEAKER_NAME_TOKENS } from "./common.js";

/**
 * "Why not?" for the HUD and the engine: per-hotspot prompt / refusal text registered by each
 * location, plus the generic line for a character who cannot be spoken to yet.
 */

export type { InteractionHint };

const RESOLVERS: Readonly<Record<string, InteractionHintResolver>> = {
  ...LOC1_INTERACTION_HINTS,
  ...LOC2_INTERACTION_HINTS,
};

export function interactionHint(progress: ProgressState, hotspot: HotspotAnchor3D): InteractionHint | undefined {
  return RESOLVERS[hotspot.hotspotId]?.(progress, hotspot);
}

function nameToken(characterId: string): string {
  return (SPEAKER_NAME_TOKENS as Readonly<Record<string, string>>)[characterId] ?? "They";
}

const TALK_GATES: Readonly<Record<string, (progress: ProgressState) => InteractionHint | undefined>> = {
  ...LOC1_TALK_GATE_HINTS,
  ...LOC2_TALK_GATE_HINTS,
};

/** Reticle / focus prompt over a character whose conversation (`talkHotspotId`) is still gated. */
export function blockedTalkPrompt(progress: ProgressState, characterId: string, talkHotspotId: string): string {
  return TALK_GATES[talkHotspotId]?.(progress)?.prompt ?? `${nameToken(characterId)} isn't ready to talk yet`;
}

/** "Not yet" toast when the player tries anyway. */
export function blockedTalkRefusal(progress: ProgressState, characterId: string, talkHotspotId: string): string {
  return (
    TALK_GATES[talkHotspotId]?.(progress)?.refusal ??
    `${nameToken(characterId)} isn't ready to talk yet. I should keep investigating and come back with something to ask about.`
  );
}
