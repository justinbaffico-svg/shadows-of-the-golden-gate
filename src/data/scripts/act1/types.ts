import type {
  DialogueCondition,
  DialogueEffect,
  SpokenLine,
  ZoneId,
} from "../../../contracts/index.js";

/**
 * Strongly-typed environmental hotspot inspection bark for Act I
 * (`docs/04-script-structure-and-sample-scenes.md` Rule 4 & `docs/06`).
 */
export interface InspectionBark {
  readonly barkId: string;
  readonly act: 1;
  readonly era: "2026";
  readonly zoneId: ZoneId;
  readonly hotspotId: string;
  readonly condition?: DialogueCondition;
  readonly effects?: DialogueEffect;
  readonly line: SpokenLine;
}
