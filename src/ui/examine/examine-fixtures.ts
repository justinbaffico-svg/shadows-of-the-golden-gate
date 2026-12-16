import {
  DOCUMENT_EXAMINE_SPECS,
  ITEM_EXAMINE_SPECS,
  subjectId,
  type ExamineDetail,
  type ExamineSpec,
} from "../../data/examine/index.js";

/**
 * Test and QA fixtures only. Shipped data has no hidden details (slice E3 writes them); these
 * two samples exist so the overlay's detail behaviour can be tested and photographed. They
 * grant nothing. Never import this from game code.
 */

/** One front detail at minZoom 1. */
export function fixtureFrontDetail(spec: ExamineSpec): ExamineDetail {
  return {
    detailId: `${subjectId(spec.subject)}__fixture_front`,
    rect: [0.6, 0.08, 0.32, 0.24],
    minZoom: 1,
    text: "Sample detail on the front face, readable at any zoom.",
  };
}

/** One back detail at minZoom 2. */
export function fixtureBackDetail(spec: ExamineSpec): ExamineDetail {
  return {
    detailId: `${subjectId(spec.subject)}__fixture_back`,
    rect: [0.3, 0.38, 0.4, 0.24],
    minZoom: 2,
    text: "Sample detail on the back face, readable from 2x zoom.",
  };
}

/** The spec with one front detail and a back face carrying one detail that needs zoom 2. */
export function withFixtureDetails(spec: ExamineSpec): ExamineSpec {
  return {
    ...spec,
    front: { ...spec.front, details: [fixtureFrontDetail(spec)] },
    back: {
      // No back art exists (slice E2): an empty src shows the generated blank back.
      src: "",
      alt: "",
      details: [fixtureBackDetail(spec)],
    },
  };
}

/** Sheet sample: a real document plate. Cutout sample: an item without art (fallback card). */
export const FIXTURE_SHEET_SPEC: ExamineSpec = withFixtureDetails(
  DOCUMENT_EXAMINE_SPECS["doc_1864_point_lobos_wigwag_telegram"]!,
);
export const FIXTURE_CUTOUT_SPEC: ExamineSpec = withFixtureDetails(ITEM_EXAMINE_SPECS.item_artifact_bastion_ring);
