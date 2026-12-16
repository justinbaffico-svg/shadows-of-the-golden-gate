import type {
  ClueId,
  DialogueCondition,
  EraId,
  ItemId,
  SpokenLine,
  StateFlagId,
  ZoneId,
} from "../../../contracts/index.js";

export type InWorldDocumentCategory =
  | "letter"
  | "diary"
  | "telegram_1864"
  | "blueprint"
  | "ledger_receipt"
  | "email_memo";

export interface InWorldDocument {
  readonly docId: string;
  readonly title: string;
  readonly category: InWorldDocumentCategory;
  readonly era: EraId;
  readonly zoneId: ZoneId;
  readonly associatedItemIds?: readonly ItemId[];
  readonly unlocksClueIds?: readonly ClueId[];
  readonly setsFlags?: readonly StateFlagId[];
  readonly condition?: DialogueCondition;
  readonly authorLabel: string;
  readonly dateLabel: string;
  readonly bodyMarkdown: string;
  readonly spokenExcerpt: SpokenLine;
}
