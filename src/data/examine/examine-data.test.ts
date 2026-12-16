import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ITEM_ART_MANIFEST } from "../../art/items-manifest.js";
import { DOCUMENT_PLATE_MANIFEST } from "../../art/plates/documents-manifest.js";
import { CharactersConfigSchema, validateTokenizedText } from "../../contracts/characters.js";
import { ITEM_IDS } from "../../contracts/items.js";
import { FIXTURE_CUTOUT_SPEC, FIXTURE_SHEET_SPEC } from "../../ui/examine/examine-fixtures.js";
import { rectInUnitSquare } from "../../ui/examine/examine-math.js";
import { IN_WORLD_DOCUMENTS } from "../scripts/documents/index.js";
import {
  DOCUMENT_EXAMINE_SPECS,
  ITEM_EXAMINE_SPECS,
  allExamineSpecs,
  getExamineSpec,
  subjectId,
  type ExamineDetail,
  type ExamineSpec,
} from "./index.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const characters = CharactersConfigSchema.parse(JSON.parse(readFileSync(resolve(ROOT, "config/characters.json"), "utf8")));

function detailsOf(spec: ExamineSpec): readonly ExamineDetail[] {
  return [...spec.front.details, ...(spec.back?.details ?? [])];
}

/** Check E1 over any set of specs (shipped data and the test fixtures). */
function checkSpecs(specs: readonly ExamineSpec[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const spec of specs) {
    const id = subjectId(spec.subject);
    if (!(spec.sizeCm[0] > 0 && spec.sizeCm[1] > 0)) problems.push(`${id}: sizeCm`);
    if (spec.shape === "sheet" && !(spec.thicknessMm > 0)) problems.push(`${id}: sheet thickness`);
    if (spec.maxZoom !== undefined && !(spec.maxZoom >= 1)) problems.push(`${id}: maxZoom`);
    for (const text of [spec.front.alt, spec.back?.alt ?? ""].filter(Boolean)) {
      for (const issue of validateTokenizedText(text, characters)) problems.push(`${id} alt: ${issue.message}`);
    }
    for (const detail of detailsOf(spec)) {
      if (seen.has(detail.detailId)) problems.push(`duplicate detailId ${detail.detailId}`);
      seen.add(detail.detailId);
      if (!rectInUnitSquare(detail.rect)) problems.push(`${detail.detailId}: rect outside 0..1`);
      if (!(detail.minZoom >= 1)) problems.push(`${detail.detailId}: minZoom`);
      if (!detail.text.trim()) problems.push(`${detail.detailId}: empty text`);
      for (const issue of validateTokenizedText(detail.text, characters)) {
        problems.push(`${detail.detailId}: ${issue.message}`);
      }
    }
  }
  return problems;
}

describe("Examine data (check E1)", () => {
  it("has a spec for every ItemId and every docId, keyed by its own subject", () => {
    expect(Object.keys(ITEM_EXAMINE_SPECS).sort()).toEqual([...ITEM_IDS].sort());
    expect(Object.keys(DOCUMENT_EXAMINE_SPECS).sort()).toEqual(IN_WORLD_DOCUMENTS.map((doc) => doc.docId).sort());
    for (const itemId of ITEM_IDS) {
      expect(getExamineSpec({ kind: "item", itemId })?.subject).toEqual({ kind: "item", itemId });
    }
    for (const doc of IN_WORLD_DOCUMENTS) {
      const spec = getExamineSpec({ kind: "document", docId: doc.docId });
      expect(spec?.subject).toEqual({ kind: "document", docId: doc.docId });
      expect(spec?.shape).toBe("sheet");
      expect(spec?.front.src).toBe(DOCUMENT_PLATE_MANIFEST.documents[doc.docId]?.src);
      // Plates are 1200x900: the sheet keeps that aspect so the plate is never stretched.
      expect(spec!.sizeCm[0] / spec!.sizeCm[1]).toBeCloseTo(4 / 3, 5);
    }
    expect(getExamineSpec({ kind: "document", docId: "doc_missing" })).toBeUndefined();
  });

  it("ids are unique, rects lie in 0..1 and every text passes the token check", () => {
    expect(checkSpecs(allExamineSpecs())).toEqual([]);
  });

  it("the same rules hold for the test fixtures, and they really exercise them", () => {
    const fixtures = [FIXTURE_SHEET_SPEC, FIXTURE_CUTOUT_SPEC];
    expect(checkSpecs([...allExamineSpecs(), ...fixtures])).toEqual([]);
    for (const fixture of fixtures) {
      expect(fixture.front.details.map((detail) => detail.minZoom)).toEqual([1]);
      expect(fixture.back?.details.map((detail) => detail.minZoom)).toEqual([2]);
    }
    const broken: ExamineSpec = {
      ...FIXTURE_CUTOUT_SPEC,
      front: {
        ...FIXTURE_CUTOUT_SPEC.front,
        details: [{ detailId: "x__a", rect: [0.9, 0, 0.2, 0.1], minZoom: 1, text: `Signed by ${characters.protagonist.firstName}.` }],
      },
      back: { ...FIXTURE_CUTOUT_SPEC.back!, details: [{ ...FIXTURE_CUTOUT_SPEC.back!.details[0]!, detailId: "x__a" }] },
    };
    const problems = checkSpecs([broken]);
    expect(problems.some((problem) => problem.includes("rect outside"))).toBe(true);
    expect(problems.some((problem) => problem.includes("Hardcoded"))).toBe(true);
    expect(problems).toContain("duplicate detailId x__a");
  });

  it("ships the slice E3 hidden details and back faces (docs/12 Brief E3)", () => {
    const withDetails = (specs: readonly ExamineSpec[]) => specs.filter((spec) => detailsOf(spec).length > 0).length;
    expect(withDetails(Object.values(ITEM_EXAMINE_SPECS))).toBeGreaterThanOrEqual(20);
    expect(withDetails(Object.values(DOCUMENT_EXAMINE_SPECS))).toBeGreaterThanOrEqual(15);
    const backs = allExamineSpecs().filter((spec) => spec.back);
    expect(backs.filter((spec) => (spec.back?.details.length ?? 0) > 0).length).toBeGreaterThanOrEqual(10);
    for (const spec of allExamineSpecs()) {
      const id = subjectId(spec.subject);
      // Brief E3: one to three details per face, every id prefixed by its subject.
      expect(spec.front.details.length).toBeLessThanOrEqual(3);
      expect(spec.back?.details.length ?? 0).toBeLessThanOrEqual(3);
      for (const detail of detailsOf(spec)) {
        expect(detail.detailId.startsWith(`${id}__`)).toBe(true);
        expect(detail.text).not.toContain("—");
      }
      // Backs point at the fixed art paths (docs/12 section 1.5); no other back exists.
      if (spec.back) {
        expect(spec.back.src).toBe(
          spec.subject.kind === "item"
            ? `/assets/art/items/${id}__back.webp`
            : `/assets/art/plates/docs/${id}__back.webp`,
        );
      }
    }
    // Asset budget in docs/12 section 1.5: at most 12 item backs and 8 document backs.
    expect(backs.filter((spec) => spec.subject.kind === "item").length).toBeLessThanOrEqual(12);
    expect(backs.filter((spec) => spec.subject.kind === "document").length).toBeLessThanOrEqual(8);
  });

  it("sizes and shapes are sensible", () => {
    for (const spec of Object.values(ITEM_EXAMINE_SPECS)) {
      expect(spec.sizeCm[0]).toBeLessThanOrEqual(100);
      expect(spec.sizeCm[1]).toBeLessThanOrEqual(100);
    }
    const sheets = Object.values(ITEM_EXAMINE_SPECS).filter((spec) => spec.shape === "sheet").map((spec) => subjectId(spec.subject));
    expect(sheets).toEqual(
      expect.arrayContaining(["item_sf_clipper_transit_pass", "item_fort_point_ordnance_pass", "item_ordnance_map_half_a"]),
    );
  });
});

describe("Item art manifest (docs/12 section 1.5)", () => {
  it("lists every ItemId with the fixed paths, available, with a back exactly where the spec has one", () => {
    expect(Object.keys(ITEM_ART_MANIFEST).sort()).toEqual([...ITEM_IDS].sort());
    for (const itemId of ITEM_IDS) {
      const art = ITEM_ART_MANIFEST[itemId];
      expect(art.front).toBe(`/assets/art/items/${itemId}__front.webp`);
      expect(art.icon).toBe(`/assets/art/items/${itemId}__icon.webp`);
      expect(art.available).toBe(true);
      const specBack = ITEM_EXAMINE_SPECS[itemId].back;
      expect(art.back).toBe(specBack ? `/assets/art/items/${itemId}__back.webp` : undefined);
      if (specBack) expect(specBack.src).toBe(art.back);
      expect(ITEM_EXAMINE_SPECS[itemId].front.src).toBe(art.front);
    }
  });

  it("every file marked available exists on disk", () => {
    for (const art of Object.values(ITEM_ART_MANIFEST)) {
      if (!art.available) continue;
      for (const path of [art.front, art.icon, ...(art.back ? [art.back] : [])]) {
        expect(() => readFileSync(resolve(ROOT, "public", path.slice(1)))).not.toThrow();
      }
    }
  });
});
