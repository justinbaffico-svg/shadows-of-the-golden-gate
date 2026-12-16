import type {
  DialogueCondition,
  DialogueEffect,
  DialogueTree,
  EraId,
  SpokenLine,
  ZoneId,
} from "../../contracts/index.js";
import * as ACT1 from "./act1/index.js";
import * as ACT2 from "./act2/index.js";
import * as ACT3 from "./act3/index.js";
import * as ACT4 from "./act4/index.js";
import * as ACT5 from "./act5/index.js";
import { ACT1_DIALOGUE_TREES, ACT1_INSPECTION_BARKS } from "./act1/index.js";
import { ACT2_DIALOGUE_TREES, ACT2_INSPECTION_BARKS } from "./act2/index.js";
import {
  ACT3_1907_INSPECTION_BARKS,
  ACT3_1907_THROWBACK_TREES,
  ACT3_2026_INSPECTION_BARKS,
  ACT3_DIALOGUE_TREES,
  ACT3_INSPECTION_BARKS,
} from "./act3/index.js";
import { ACT4_DIALOGUE_TREES, ACT4_INSPECTION_BARKS } from "./act4/index.js";
import {
  ACT5_DIALOGUE_TREES,
  ACT5_INSPECTION_BARKS,
  SECOND_CHANCE_FAIL_TREES,
  SECOND_CHANCE_PUZZLE_GAG_MAP,
} from "./act5/index.js";
import {
  BLUEPRINT_DOCUMENTS,
  DIARY_DOCUMENTS,
  EMAIL_MEMO_DOCUMENTS,
  ERA_1854_1864_DOCUMENTS,
  ERA_1907_CLIFF_HOUSE_DOCUMENTS,
  ERA_2026_INVESTIGATION_DOCUMENTS,
  IN_WORLD_DOCUMENTS,
  LEDGER_RECEIPT_DOCUMENTS,
  LETTER_DOCUMENTS,
  TELEGRAM_1864_DOCUMENTS,
  type InWorldDocument,
  type InWorldDocumentCategory,
} from "./documents/index.js";
import {
  BROTHERS_PHONE_TREES,
  CLIENT_PHONE_TREES,
  COUSINS_PHONE_TREES,
  DAD_PHONE_TREES,
  NATE_PHONE_TREES,
  PHONE_DIALOGUE_TREES,
  getPhoneTreesByAct,
  getPhoneTreesByContact,
} from "./phone_hints/index.js";

/**
 * Unified cross-Act environmental inspection bark contract (`Acts 1–5`, `1907` & `2026`).
 */
export interface InspectionBark {
  readonly barkId: string;
  readonly act: 1 | 2 | 3 | 4 | 5;
  readonly era: EraId;
  readonly zoneId: ZoneId;
  readonly hotspotId: string;
  readonly condition?: DialogueCondition;
  readonly effects?: DialogueEffect;
  readonly line: SpokenLine;
}

export type { InWorldDocument, InWorldDocumentCategory };

export {
  ACT1,
  ACT2,
  ACT3,
  ACT4,
  ACT5,
  ACT1_DIALOGUE_TREES,
  ACT1_INSPECTION_BARKS,
  ACT2_DIALOGUE_TREES,
  ACT2_INSPECTION_BARKS,
  ACT3_DIALOGUE_TREES,
  ACT3_INSPECTION_BARKS,
  ACT3_2026_INSPECTION_BARKS,
  ACT3_1907_INSPECTION_BARKS,
  ACT3_1907_THROWBACK_TREES,
  ACT4_DIALOGUE_TREES,
  ACT4_INSPECTION_BARKS,
  ACT5_DIALOGUE_TREES,
  ACT5_INSPECTION_BARKS,
  SECOND_CHANCE_FAIL_TREES,
  SECOND_CHANCE_PUZZLE_GAG_MAP,
  IN_WORLD_DOCUMENTS,
  ERA_1854_1864_DOCUMENTS,
  ERA_1907_CLIFF_HOUSE_DOCUMENTS,
  ERA_2026_INVESTIGATION_DOCUMENTS,
  LETTER_DOCUMENTS,
  DIARY_DOCUMENTS,
  TELEGRAM_1864_DOCUMENTS,
  BLUEPRINT_DOCUMENTS,
  LEDGER_RECEIPT_DOCUMENTS,
  EMAIL_MEMO_DOCUMENTS,
  PHONE_DIALOGUE_TREES,
  DAD_PHONE_TREES,
  NATE_PHONE_TREES,
  COUSINS_PHONE_TREES,
  BROTHERS_PHONE_TREES,
  CLIENT_PHONE_TREES,
  getPhoneTreesByAct,
  getPhoneTreesByContact,
};

/**
 * All 49 on-site interactive story & Second-Chance `DialogueTree`s across Acts I–V.
 */
export const ALL_STORY_DIALOGUE_TREES: readonly DialogueTree[] = [
  ...ACT1_DIALOGUE_TREES,
  ...ACT2_DIALOGUE_TREES,
  ...ACT3_DIALOGUE_TREES,
  ...ACT4_DIALOGUE_TREES,
  ...ACT5_DIALOGUE_TREES,
];

/**
 * Complete canonical corpus of all 67 `DialogueTree`s (Acts I–V + Second-Chance Gags + Phone Lifelines).
 */
export const ALL_DIALOGUE_TREES: readonly DialogueTree[] = [
  ...ALL_STORY_DIALOGUE_TREES,
  ...PHONE_DIALOGUE_TREES,
];

/**
 * Complete canonical corpus of all 152 voiced environmental `InspectionBark`s across Acts I–V (2026 & 1907).
 */
export const ALL_INSPECTION_BARKS: readonly InspectionBark[] = [
  ...ACT1_INSPECTION_BARKS,
  ...ACT2_INSPECTION_BARKS,
  ...ACT3_INSPECTION_BARKS,
  ...ACT4_INSPECTION_BARKS,
  ...ACT5_INSPECTION_BARKS,
];
