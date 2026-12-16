import type { DialogueTree } from "../../../contracts/index.js";
import type { Act2InspectionBark } from "./types.js";
import { ACT2_DANTE_PIER43_TREE } from "./wharf_dante.js";
import {
  ACT2_OTIS_TURNAROUND_TREE,
  ACT2_PENNY_ARCADE_ORACLE_TREE,
  ACT2_SUBSTATION_VAULT_TREE,
} from "./arcade_and_otis.js";
import {
  ACT2_BATTERY_OVERLOOK_TREE,
  ACT2_COUNTERSCARP_GALLERY_TREE,
  ACT2_FORT_BARBETTE_ROOF_TREE,
  ACT2_FORT_COURTYARD_TREE,
  ACT2_MAGAZINE_DROPBAR_SCUFFS_TREE,
  ACT2_POWDER_MAGAZINE_ESCAPE_TREE,
  ACT2_TESSA_FOLLOWUP_TREE,
} from "./fort_point_and_followups.js";
import { ACT2_INSPECTION_BARKS } from "./barks.js";

export type { Act2InspectionBark, InspectionBark } from "./types.js";

export {
  ACT2_DANTE_PIER43_TREE,
  ACT2_PENNY_ARCADE_ORACLE_TREE,
  ACT2_OTIS_TURNAROUND_TREE,
  ACT2_SUBSTATION_VAULT_TREE,
  ACT2_BATTERY_OVERLOOK_TREE,
  ACT2_FORT_COURTYARD_TREE,
  ACT2_FORT_BARBETTE_ROOF_TREE,
  ACT2_COUNTERSCARP_GALLERY_TREE,
  ACT2_POWDER_MAGAZINE_ESCAPE_TREE,
  ACT2_MAGAZINE_DROPBAR_SCUFFS_TREE,
  ACT2_TESSA_FOLLOWUP_TREE,
  ACT2_INSPECTION_BARKS,
};

/**
 * Complete ordered collection of Act II voice-ready interactive `DialogueTree`s.
 */
export const ACT2_DIALOGUE_TREES: readonly DialogueTree[] = [
  ACT2_BATTERY_OVERLOOK_TREE,
  ACT2_DANTE_PIER43_TREE,
  ACT2_PENNY_ARCADE_ORACLE_TREE,
  ACT2_OTIS_TURNAROUND_TREE,
  ACT2_SUBSTATION_VAULT_TREE,
  ACT2_FORT_COURTYARD_TREE,
  ACT2_FORT_BARBETTE_ROOF_TREE,
  ACT2_COUNTERSCARP_GALLERY_TREE,
  ACT2_POWDER_MAGAZINE_ESCAPE_TREE,
  ACT2_MAGAZINE_DROPBAR_SCUFFS_TREE,
  ACT2_TESSA_FOLLOWUP_TREE,
] as const;

/**
 * Standard slice alias for automated script & voice discovery (`scripts/generate-voices.ts`).
 */
export const DIALOGUE_TREES: readonly DialogueTree[] = ACT2_DIALOGUE_TREES;

/**
 * Standard slice alias for automated environmental bark discovery (`scripts/generate-voices.ts`).
 */
export const INSPECTION_BARKS: readonly Act2InspectionBark[] = ACT2_INSPECTION_BARKS;
