import type { DialogueCondition } from "../../contracts/dialogue.js";
import type { ItemId } from "../../contracts/items.js";

/**
 * Examine overlay data (docs/12 section 1.4). Hidden details are text only: they restate or
 * sharpen facts the story already gives and never grant a clue, item or flag.
 */

export type ExamineSubject =
  | { readonly kind: "item"; readonly itemId: ItemId }
  | { readonly kind: "document"; readonly docId: string };

export interface ExamineDetail {
  /** `"<subjectId>__<slug>"`, unique across all specs. */
  readonly detailId: string;
  /** Rectangle on the face in 0..1 coordinates, origin top-left. */
  readonly rect: readonly [x: number, y: number, w: number, h: number];
  /** Zoom at which the detail becomes readable. 1 = always. */
  readonly minZoom: number;
  /** Caption shown when read. `{{...}}` tokens only, no hardcoded names. */
  readonly text: string;
  /** Optional gate, same type the dialogue system uses. */
  readonly condition?: DialogueCondition;
}

export interface ExamineFace {
  /** Image URL. Documents default the front to their existing plate. */
  readonly src: string;
  readonly alt: string;
  readonly details: readonly ExamineDetail[];
}

export type ExamineShape = "sheet" | "cutout";

export interface ExamineSpec {
  readonly subject: ExamineSubject;
  readonly shape: ExamineShape;
  readonly sizeCm: readonly [w: number, h: number];
  /** Sheet only. */
  readonly thicknessMm: number;
  /** Sheet only: paper or card stock colour for the edges and the generated blank back. */
  readonly edgeColor: string;
  readonly front: ExamineFace;
  /**
   * Absent: Flip still works and shows a generated blank back (paper tint for sheets,
   * darkened mirrored silhouette for cutouts).
   */
  readonly back?: ExamineFace;
  readonly maxZoom?: number;
}

export function subjectId(subject: ExamineSubject): string {
  return subject.kind === "item" ? subject.itemId : subject.docId;
}
