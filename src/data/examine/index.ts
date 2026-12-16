import { DOCUMENT_EXAMINE_SPECS } from "./documents.js";
import { ITEM_EXAMINE_SPECS } from "./items.js";
import type { ExamineSpec, ExamineSubject } from "./types.js";

export * from "./types.js";
export { ITEM_EXAMINE_SPECS } from "./items.js";
export { DOCUMENT_EXAMINE_SPECS, documentBackPath } from "./documents.js";

/** The spec for an item or document, or `undefined` for an unknown id. */
export function getExamineSpec(subject: ExamineSubject): ExamineSpec | undefined {
  return subject.kind === "item"
    ? (ITEM_EXAMINE_SPECS as Readonly<Record<string, ExamineSpec>>)[subject.itemId]
    : DOCUMENT_EXAMINE_SPECS[subject.docId];
}

/** Every shipped spec, items first. */
export function allExamineSpecs(): readonly ExamineSpec[] {
  return [...Object.values(ITEM_EXAMINE_SPECS), ...Object.values(DOCUMENT_EXAMINE_SPECS)];
}
