import type { InWorldDocument, InWorldDocumentCategory } from "./types.js";
import { ERA_1854_1864_DOCUMENTS } from "./era-1854-1864-documents.js";
import { ERA_1907_CLIFF_HOUSE_DOCUMENTS } from "./era-1907-cliff-house-documents.js";
import { ERA_2026_INVESTIGATION_DOCUMENTS } from "./era-2026-investigation-documents.js";

export type { InWorldDocument, InWorldDocumentCategory };
export {
  ERA_1854_1864_DOCUMENTS,
  ERA_1907_CLIFF_HOUSE_DOCUMENTS,
  ERA_2026_INVESTIGATION_DOCUMENTS,
};

/**
 * Complete catalog of 30 canonical readable in-world lore documents spanning
 * 1854 Gold Rush / 1864 Civil War Citadel, September 6, 1907 Victorian Cliff House,
 * and the 2026 San Francisco AI Boom investigation.
 */
export const IN_WORLD_DOCUMENTS: readonly InWorldDocument[] = [
  ...ERA_1854_1864_DOCUMENTS,
  ...ERA_1907_CLIFF_HOUSE_DOCUMENTS,
  ...ERA_2026_INVESTIGATION_DOCUMENTS,
];

export const LETTER_DOCUMENTS: readonly InWorldDocument[] = IN_WORLD_DOCUMENTS.filter(
  (doc) => doc.category === "letter",
);

export const DIARY_DOCUMENTS: readonly InWorldDocument[] = IN_WORLD_DOCUMENTS.filter(
  (doc) => doc.category === "diary",
);

export const TELEGRAM_1864_DOCUMENTS: readonly InWorldDocument[] = IN_WORLD_DOCUMENTS.filter(
  (doc) => doc.category === "telegram_1864",
);

export const BLUEPRINT_DOCUMENTS: readonly InWorldDocument[] = IN_WORLD_DOCUMENTS.filter(
  (doc) => doc.category === "blueprint",
);

export const LEDGER_RECEIPT_DOCUMENTS: readonly InWorldDocument[] = IN_WORLD_DOCUMENTS.filter(
  (doc) => doc.category === "ledger_receipt",
);

export const EMAIL_MEMO_DOCUMENTS: readonly InWorldDocument[] = IN_WORLD_DOCUMENTS.filter(
  (doc) => doc.category === "email_memo",
);
