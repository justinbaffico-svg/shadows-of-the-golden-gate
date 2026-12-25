import type { SoundCueId } from "./audio.js";
import type { ZoneId } from "./zones.js";

/** Presentation-only staging. Story lines/effects are resolved from the original dialogue nodes. */
export type CinematicMove = "cut" | "hold" | "pan" | "push" | "pull" | "glide" | "drift";
export type CinematicEffect = "theme:1907" | "theme:2026" | "theme:lidar_forensics" | "stereoscopeMask" | "lightning" | "strobe" | "shakeSmall";
export interface CinematicFade { readonly color: "black" | "white" | "flash" | "none"; readonly ms: number }
export interface CinematicStandee {
  readonly characterId: string;
  readonly pose: string;
  readonly at: string;
  /** Exact zone-local mark for an adopted room, matching StandeeCue.stand. */
  readonly stand?: readonly [number, number, number];
}
export interface CinematicPropCue {
  readonly prop: `prop-${string}`;
  readonly action: string;
  /** In Reduce Motion, hold the starting pose until this fraction, then cut to the end. */
  readonly reducedCutAt?: number;
}
export interface KenBurnsFrame { readonly x: number; readonly y: number; readonly scale: number }
export interface CinematicShotBase {
  readonly id: string;
  /** Defaults to the definition's treeId. Never contains copied dialogue. */
  readonly treeId?: string;
  readonly nodeId?: string;
  readonly syncLineIds: readonly string[];
  readonly durationMs: number | "line";
  /** Two adjacent shots may share a voice once, splitting its normalized playback time. */
  readonly lineRange?: readonly [number, number];
  readonly holdAfterMs?: number;
  readonly letterbox?: boolean;
  readonly fadeIn?: CinematicFade;
  readonly fadeOut?: CinematicFade;
  readonly audioCue?: SoundCueId;
  readonly propCues?: readonly CinematicPropCue[];
  readonly standees?: readonly CinematicStandee[];
  /** Clear ordinary room characters for an insert before their scripted entrance. */
  readonly emptyStage?: boolean;
  readonly effects?: readonly CinematicEffect[];
  readonly portraitCharacterId?: string;
}
export interface EngineCinematicShot extends CinematicShotBase {
  readonly kind: "ENGINE";
  readonly zoneId: ZoneId;
  readonly cameraNode: string;
  /** Presentation-only shot in zone-local metres. The navigation node stays untouched. */
  readonly framing?: {
    readonly eye: readonly [number, number, number];
    readonly target: readonly [number, number, number];
  };
  readonly move: CinematicMove;
  readonly meters?: number;
  readonly yawDeg?: number;
  readonly pitchDeg?: number;
}
export interface PanelCinematicShot extends CinematicShotBase {
  readonly kind: "PANEL";
  readonly panelId: string;
  readonly kenBurns: { readonly from: KenBurnsFrame; readonly to: KenBurnsFrame };
  readonly variant?: "day" | "night" | "monochrome" | "color";
  readonly colorBloomMs?: number;
}
export interface InsertCinematicShot extends CinematicShotBase {
  readonly kind: "INSERT";
  readonly docId: string;
  readonly highlight?: string;
  readonly highlightsByLine?: Readonly<Record<string, string>>;
}
export interface CardCinematicShot extends CinematicShotBase {
  readonly kind: "CARD";
  readonly text: string;
  readonly style: "act" | "chapter" | "location" | "caseClosed";
  readonly panelId?: string;
  readonly decoration?: "waveform" | "glitch" | "credits" | "theory";
}
export type CinematicShot = EngineCinematicShot | PanelCinematicShot | InsertCinematicShot | CardCinematicShot;
export interface CinematicHandoff {
  readonly mode: "dialogue" | "gameplay" | "secondChance" | "title";
  readonly treeId?: string;
  readonly nodeId?: string;
  readonly zoneId?: ZoneId;
  readonly cameraNode?: string;
  readonly objective?: string;
  readonly retractLetterboxMs?: number;
}
export interface CinematicDefinition {
  readonly id: string;
  readonly treeId?: string;
  readonly startNodeId?: string;
  /** Ordered nodes whose original lines are covered by this presentation. */
  readonly nodeIds?: readonly string[];
  readonly shots: readonly CinematicShot[];
  readonly handoff: CinematicHandoff;
  readonly maxDurationMs?: number;
  readonly trigger?: { readonly kind: "transit" | "flag" | "dag" | "clock" | "act"; readonly id?: string };
  readonly repeatable?: boolean;
  /** Transit variant key -> panel; B1 duration is chosen from per-save ride history. */
  readonly variants?: Readonly<Record<string, string>>;
  /** Transit variant key -> the cue its shot plays; same keys as `variants`. */
  readonly variantAudioCues?: Readonly<Record<string, SoundCueId>>;
}
