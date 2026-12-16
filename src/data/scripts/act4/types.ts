import type {
  DialogueCondition,
  DialogueEffect,
  EraId,
  SpokenLine,
  ZoneId,
} from "../../../contracts/index.js";

/**
 * Environmental hotspot inspection bark spoken by the sleuth during Act IV.
 */
export interface InspectionBark {
  readonly barkId: string;
  readonly act: 4;
  readonly era: EraId;
  readonly zoneId: ZoneId;
  readonly hotspotId: string;
  readonly condition?: DialogueCondition;
  readonly effects?: DialogueEffect;
  readonly line: SpokenLine;
}
