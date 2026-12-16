import type {
  DialogueCondition,
  DialogueEffect,
  SpokenLine,
  ZoneId,
} from "../../../contracts/index.js";

/**
 * Canonical Environmental Inspection Bark for Act II (`2026` present-day investigation).
 */
export interface Act2InspectionBark {
  readonly barkId: string;
  readonly act: 2;
  readonly era: "2026";
  readonly zoneId: ZoneId;
  readonly hotspotId: string;
  readonly condition?: DialogueCondition;
  readonly effects?: DialogueEffect;
  readonly line: SpokenLine;
}

export type InspectionBark = Act2InspectionBark;
