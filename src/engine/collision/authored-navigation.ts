import type { SupportPatch, WalkBox } from "./types.js";

/**
 * Hand-authored navigation geometry, reviewed against the rendered scene meshes.
 *
 * `deriveNavigationGeometry` can only vouch for one flat patch per floor envelope at spawn
 * height. Anything with real height — stair treads, a raised stage — has to be written down
 * here, tread by tread, from the mesh that draws it. Every entry cites the scene geometry it
 * mirrors; if that mesh moves, this file must move with it (the Step 3A audit test checks
 * each authored support against its floor envelope and walks every flight end to end).
 *
 * Rules the compiled world enforces on these patches:
 *  - a support's height must lie inside the floor envelope it names;
 *  - a step link is only honoured for a rise or drop of at most 0.30 m across a
 *    finite-width shared edge or overlap; anything taller stays a wall or a ledge.
 */
export interface AuthoredNavigation {
  /** Floor indices whose automatically derived flat patch (`floor<i>`) these supports replace. */
  readonly replacesDerivedFloors?: readonly number[];
  readonly supports: readonly SupportPatch[];
  /** Links between support ids; derived flat patches are addressed as `floor<i>`. */
  readonly stepLinks: readonly (readonly [string, string])[];
  /** Solid props the scene's `obstacles` list omits. */
  readonly extraSolids?: readonly WalkBox[];
  readonly notes: readonly string[];
}

// --- zone_5a1_lands_end_terrace: stone steps down to the Sutro Baths ------------------
// Mesh: group "sutro-descending-stairs" at (-5.5, -0.41, -8.26); six boxes 2.8 x 0.26 x 0.52,
// each 0.28 m lower and 0.45 m further north than the last. Tread k therefore has its top at
// y = -0.28 - 0.28k and shows a 0.45 m run north of the tread above it.
const SUTRO_STAIR_X: readonly [number, number] = [-6.9, -4.1];
const SUTRO_RISE = 0.28;
const SUTRO_RUN = 0.45;
const SUTRO_DECK_EDGE_Z = -8.0;
const SUTRO_TREAD_DEPTH = 0.52;

function sutroTread(index: number): SupportPatch {
  const north = SUTRO_DECK_EDGE_Z - SUTRO_TREAD_DEPTH - SUTRO_RUN * index;
  // The first tread is fully exposed; each later one is overlapped 0.07 m by the tread above.
  const south = index === 0 ? SUTRO_DECK_EDGE_Z : north + SUTRO_RUN;
  return {
    id: `sutro_tread_${index}`,
    floorIndex: 1,
    y: -SUTRO_RISE * (index + 1),
    minXZ: [SUTRO_STAIR_X[0], north],
    maxXZ: [SUTRO_STAIR_X[1], south],
  };
}

const SUTRO_TREADS: readonly SupportPatch[] = [0, 1, 2, 3, 4, 5].map(sutroTread);

const LANDS_END_TERRACE: AuthoredNavigation = {
  // floors[1] is the stair envelope; a flat patch across it would float over the descent.
  replacesDerivedFloors: [1],
  supports: [
    // Terrace deck continuing through the parapet opening to the deck's north edge.
    {
      id: "sutro_stairhead_landing",
      floorIndex: 1,
      y: 0,
      minXZ: [SUTRO_STAIR_X[0], SUTRO_DECK_EDGE_Z],
      maxXZ: [SUTRO_STAIR_X[1], -7.4],
    },
    ...SUTRO_TREADS,
  ],
  stepLinks: [
    ["sutro_stairhead_landing", "sutro_tread_0"],
    ...SUTRO_TREADS.slice(1).map(
      (tread, index) => [`sutro_tread_${index}`, tread.id] as const,
    ),
  ],
  notes: [
    "Sutro stair: six 0.28 m treads descend north from the terrace through the parapet opening. "
      + "The flight ends at the last modelled step; the Sutro Baths exit hotspot stays in reach from it.",
  ],
};

// --- zone_6a_lagoon_pavilion: floating keynote stage ----------------------------------
// Mesh: group "keynote_floating_stage" at (0, 0.08, -6.2); a 0.36 m tall disc with a 4.4 m top
// radius, so the walking surface is y = 0.26. A disc cannot be an axis-aligned patch, so the
// stage is two overlapping rectangles inscribed in it (never wider than the mesh itself).
const LAGOON_PAVILION: AuthoredNavigation = {
  supports: [
    { id: "keynote_stage_core", floorIndex: 1, y: 0.26, minXZ: [-3.1, -9.0], maxXZ: [3.1, -3.1] },
    { id: "keynote_stage_wide", floorIndex: 1, y: 0.26, minXZ: [-4.0, -8.0], maxXZ: [4.0, -4.4] },
  ],
  stepLinks: [
    ["keynote_stage_core", "floor0"],
    ["keynote_stage_core", "floor1"],
    ["keynote_stage_wide", "floor1"],
  ],
  // Keynote lectern: 1.1 x 1.15 x 0.65 box at (0, 0.86, -7.4), absent from the scene's obstacles.
  extraSolids: [{ min: [-0.55, 0.26, -7.725], max: [0.55, 1.435, -7.075] }],
  notes: ["Keynote stage: a 0.26 m step up from the promenade onto the floating stage disc."],
};

export const AUTHORED_NAVIGATION: Readonly<Record<string, AuthoredNavigation>> = {
  zone_5a1_lands_end_terrace: LANDS_END_TERRACE,
  zone_6a_lagoon_pavilion: LAGOON_PAVILION,
};

/**
 * Stairs that are drawn but deliberately NOT walkable, with the reason. These stay Classic
 * camera shots; making them walkable needs the room re-modelled, not more data here.
 */
export const UNWALKABLE_STAIRS: Readonly<Record<string, string>> = {
  zone_1e_hidden_staircase:
    "The spiral stair is a decorative centrepiece: 22 treads 0.36 m deep wind 1.3 turns up to the "
    + "4.8 m ceiling with no exit at the top, pass through the dumbwaiter and closet props, and "
    + "overlap in plan after one turn. Both exits from the stairwell are floor-level doors.",
};
