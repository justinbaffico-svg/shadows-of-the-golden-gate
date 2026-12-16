import type { StoryGate } from "../../scenes/types.js";

/**
 * Alcatraz story timing (level 7, zones 7a-7c) for the glb's story-state nodes and the React
 * props, cards and hotspots that share their gates (owner rule, 2026-11-28: no clue or object is
 * visible or clickable before the story reveals it).
 *
 * `tools/blender/levels/level_7_alcatraz.py` exports both nodes below as their own objects (the
 * gates come from `~/personal/nancy-drew-lanes-logs/stills/alcatraz-geometry/HANDOFF.md`).
 * `LevelGeometry` hides a node while its gate is closed. The painted cards and finds
 * (`src/scenes/loc7_alcatraz/AlcatrazFinds.tsx`) and the hotspots on these objects (the zone files)
 * use the same gates; `tests/find-standard-alcatraz.test.ts` checks that they agree. The audit
 * behind every gate is in `docs/specs/alcatraz-finds-manifest.md`.
 *
 * Gates are written out (Hawthorne's `FROM_ARRIVAL` style). Each zone is only reachable from its
 * gate on: 7a from the crossing, 7b once the powerhouse runs, 7c once the Broadway hatch is open.
 */

export const ARRIVED_FLAG = "arrived_alcatraz_midnight";
export const POWER_FLAG = "solved_puzzle_06_alcatraz_powerhouse";
export const HATCH_FLAG = "passage_7b_alcatraz_citadel_hatch_open";
export const VAULT_FLAG = "solved_puzzle_13_assay_triad_vault";

/** The launch has slipped onto the service dock (Puzzle 24): every 7a object. */
export const ARRIVAL_7A = { condition: { requiredFlags: [ARRIVED_FLAG] } } as const satisfies StoryGate;
/** Puzzle 06 has synchronised the powerhouse: Broadway (7b) is lit and open. */
export const POWERED = { condition: { requiredFlags: [POWER_FLAG] } } as const satisfies StoryGate;
/** The Broadway floor hatch is open: the 1859 citadel (7c). */
export const HATCH_OPEN = { condition: { requiredFlags: [HATCH_FLAG] } } as const satisfies StoryGate;
/** Puzzle 13 has opened the Columbiad treasury door. */
export const VAULT_OPEN = { condition: { requiredFlags: [VAULT_FLAG] } } as const satisfies StoryGate;

/** The story beat that hands over the 400 A fuse lying on the dock (it was Puzzle 24's award). */
export const DOCK_FUSE_NODE = "act5_recover_dropped_powerhouse_fuse";

export type AlcatrazFindZone = "7a" | "7b" | "7c";

export interface AlcatrazStoryNodeSpec extends StoryGate {
  readonly zone: AlcatrazFindZone;
  /** What the object is, and the line that names it. */
  readonly description: string;
  /** Hotspots that sit on this object: none may be live while the object is hidden. */
  readonly hotspotIds: readonly string[];
}

export const ALCATRAZ_STORY_NODES = {
  CitadelMoatPortcullis: {
    hotspotIds: [],
    zone: "7c",
    description: "The wrought-iron moat portcullis dropped in the first cistern arch beside the assay table (act5_citadel_002: \"the outer moat portcullis dropped on my sleeve\"). It lifts as the sluice drains (C10).",
    condition: HATCH_OPEN.condition,
    retireWhen: [VAULT_OPEN.condition],
  },
  TreasuryAlcoveHoard: {
    hotspotIds: ["hotspot_7c_union_reserve_alcove", "hotspot_7c_clue_triad_treasury_manifest"],
    zone: "7c",
    description: "Bullion Chests I-IV on their stone steps, the Treasury Manifest ledger and the Ordnance Folio V tube in the alcove behind the Columbiad door (doc_1864_alcatraz_citadel_treasury_manifest, act5_citadel_011).",
    condition: VAULT_OPEN.condition,
  },
} as const satisfies Readonly<Record<string, AlcatrazStoryNodeSpec>>;

export type AlcatrazStoryNodeName = keyof typeof ALCATRAZ_STORY_NODES;
