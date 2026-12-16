import type {
  DialogueCondition,
  DialogueEffect,
  EraId,
  SpokenLine,
  ZoneId,
} from "../../../contracts/index.js";

/**
 * Environmental hotspot inspection bark contract for Act III
 * (spanning both 2026 Sutro/Lands End/Wharf/Victorian scenes and
 * the playable September 6, 1907 Victorian Cliff House throwback).
 */
export interface InspectionBark {
  readonly barkId: string;
  readonly act: 3;
  readonly era: EraId;
  readonly zoneId: ZoneId;
  readonly hotspotId: string;
  readonly condition?: DialogueCondition;
  readonly effects?: DialogueEffect;
  readonly line: SpokenLine;
}

export type Act3InspectionBark = InspectionBark;
