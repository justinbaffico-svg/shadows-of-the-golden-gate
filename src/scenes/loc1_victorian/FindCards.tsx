import { Component, Suspense, useEffect, useMemo, type ReactNode } from "react";
import { useLoader } from "@react-three/fiber";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Euler, Vector3, TextureLoader, SRGBColorSpace } from "three";
import type { GraphicsTierId } from "../../contracts/graphics.js";
import type { ItemId } from "../../contracts/items.js";
import type { EvidenceId } from "../../data/examine/evidence.js";
import { SNOOP_BELL_NODE, STAINED_GLASS_NODE } from "../../data/finds/hawthorne-house.js";
import { useGameStore } from "../../state/index.js";
import { storyGateOpen } from "../../state/hotspots.js";
import type { HotspotAnchor3D, StoryGate } from "../types.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";

import { MergedMesh, box, countTriangles, cylinder, placed, span, torus } from "./merged-props.js";

/**
 * Hawthorne House finds manifest (zone-local metres). Every find and every painted card says
 * what it physically rests on (`support`), what the script calls it (`says`) and when the story
 * reveals it (`gate`). `tests/find-standard.test.ts` checks each painted card against the level
 * geometry and each hotspot on a find against its gate; `docs/specs/hawthorne-finds-manifest.md`
 * has the story-timing audit.
 *
 * A painted card is only for something flat in real life (paper, a card, a photo, a label, a
 * canvas, a book spine, flat glass) lying on or fixed to a real surface. Everything with depth
 * is geometry in the level glb (state nodes gated in `src/data/finds/hawthorne-house.ts`).
 */

export type FindZone = "1a" | "1b" | "1c" | "1d" | "1e";
/** `deskTop` lies flat and reads upright for someone facing -x (the study niche); `shelfTop` for someone facing +x. */
export type Face = "top" | "deskTop" | "shelfTop" | "east" | "west" | "south";

/**
 * What a find or card physically rests on: a glb object, or a React prop in this folder. `model`:
 * the find IS that glb story node (it never gets a painted card).
 */
export interface Support {
  readonly on: "level" | "prop" | "model";
  /** Level script object or React mesh name. */
  readonly object: string;
  readonly kind: "table-top" | "floor" | "wall" | "casing" | "canvas" | "shelf" | "spine" | "light-table" | "hardware";
}

export interface Find {
  readonly zone: FindZone;
  readonly position: readonly [number, number, number];
  readonly normal: readonly [number, number, number];
  readonly radius: number;
  /** Painted card: only for flat things (see above). */
  readonly size?: readonly [number, number];
  readonly face?: Face;
  readonly tile?: number;
  readonly item?: ItemId;
  readonly support: Support;
  /** The line (id and words) that names this thing; the room has to match it. */
  readonly says: string;
  /** When the story reveals it (`FROM_ARRIVAL`: in the house from the first minute). */
  readonly gate: StoryGate;
}

const level = (object: string, kind: Support["kind"]): Support => ({ on: "level", object, kind });
const prop = (object: string, kind: Support["kind"]): Support => ({ on: "prop", object, kind });
const model = (object: string, kind: Support["kind"]): Support => ({ on: "model", object, kind });

/** There from the arrival in the house (the opening letter and the parlor walk-through). */
export const FROM_ARRIVAL: StoryGate = {};
const SNOOP: StoryGate = { requiredNodeIds: [SNOOP_BELL_NODE] };
const DESK_OPEN: StoryGate = { condition: { requiredFlags: ["unlocked_turret_rolltop"] } };

export const HOUSE_FINDS = {
  // ---------------------------------------------------------------- 1a parlor
  clue_eleanor_flight_letter: { zone: "1a", position: [-0.13, 0.746, -0.13], normal: [0, 0, 1], radius: 1.16, size: [0.33, 0.2], face: "top", tile: 0,
    support: level("parlor_tea_table", "table-top"), says: "act1_opening_002: the host's sealed letter on the tea table.", gate: FROM_ARRIVAL },
  // The brass museum plate is the canvas plaque drawn by ParlorDisplayCase (no second card here).
  clue_smashed_case_plaque: { zone: "1a", position: [-2.98, 1.204, -0.78], normal: [0.75, 0, 0.66], radius: 1.4,
    support: prop("ExhibitPlaque", "casing"), says: "bark_1a_smashed_display_case_cleared: Index Key 'G' on the brass museum plate.", gate: FROM_ARRIVAL },
  // The 3D silver cufflink drawn by ParlorDisplayCase at the foot of the smashed case (its painted twin is cut).
  clue_trident_cufflink_crest: { zone: "1a", position: [-2.10, .062, -.61], normal: [.85, 0, .53], radius: 1.34,
    item: "item_silver_trident_cufflink", support: prop("case-silver-trident-cufflink", "floor"),
    says: "bark_1a_smashed_display_case_initial: something silver glinting against the redwood baseboard.",
    gate: { untilAcquired: "item_silver_trident_cufflink" } },
  // ---------------------------------------------------------------- 1b turret library
  clue_hawthorne_family_portraits: { zone: "1b", position: [-3.977, 1.85, 0.4], normal: [1, 0, 0], radius: 1.34, size: [0.658, 0.936], face: "east", tile: 3,
    support: level("library_portraits", "canvas"), says: "bark_1b_ancestor_portrait_gallery: Colonel Silas and his daughters, painted in 1886.", gate: FROM_ARRIVAL },
  portrait_first: { zone: "1b", position: [-3.977, 1.70, 1.3], normal: [1, 0, 0], radius: 1.34, size: [.516, .736], face: "east", tile: 15,
    support: level("library_portraits", "canvas"), says: "Portrait one: the 45-degree gasolier.", gate: FROM_ARRIVAL },
  portrait_third: { zone: "1b", position: [-3.977, 1.75, -.5], normal: [1, 0, 0], radius: 1.34, size: [.556, .786], face: "east", tile: 16,
    support: level("library_portraits", "canvas"), says: "Portrait three: the 270-degree gasolier.", gate: FROM_ARRIVAL },
  // The keyhole on the lock rail; the closed tambour and open gallery are glb story nodes.
  rolltop_lock: { zone: "1b", position: [2.625, .803, -1.4], normal: [-1, 0, 0], radius: 1.22,
    support: level("library_rolltop", "hardware"), says: "act1_turret_008: the study key turns and the tambour slides up.", gate: FROM_ARRIVAL },
  heritage_monograph: { zone: "1b", position: [-3.1, 1.485, -3.498], normal: [0, 0, 1], radius: 1.18, size: [0.078, 0.276], face: "south", tile: 4,
    support: level("library_heritage_case", "spine"), says: "bark_1b_bookshelf_bay_history: a bookmarked monograph.", gate: FROM_ARRIVAL },
  // The folded print lies at the mouth of a lower pigeonhole (glb RolltopPigeonholes: shelf top y .777,
  // dividers at z -1.709 and -1.555), reading upright from the desk.
  clue_wayfarer_steiner_sighting: { zone: "1b", position: [3.02, 0.780, -1.632], normal: [-1, 0, 0], radius: 1.27, size: [0.127, 0.094], face: "shelfTop", tile: 5,
    support: level("RolltopPigeonholes", "shelf"), says: "act1_turret_008: a printed Alamo Square street-sensor log in the pigeonholes.", gate: DESK_OPEN },
  // The glb prism (OpticalPrism) stands in the pigeonholes.
  item_infrared_prism_mirror: { zone: "1b", position: [3.00, .94, -1.17], normal: [-1, 0, 0], radius: 1.27, item: "item_infrared_prism_mirror",
    support: model("OpticalPrism", "shelf"), says: "act1_turret_008: a 90-degree silvered crown-glass prism in the pigeonholes.",
    gate: { ...DESK_OPEN, untilAcquired: "item_infrared_prism_mirror" } },
  // ---------------------------------------------------------------- 1c guest bedroom
  detective_trunk: { zone: "1c", position: [-2.10, .591, 1.05], normal: [1, 0, 0], radius: 1.32,
    support: level("bedroom_detective_trunk", "casing"), says: "bark_1c_detective_trunk: my trusty travel trunk.", gate: FROM_ARRIVAL },
  // ---------------------------------------------------------------- 1d cellar workshop
  // Cloth tags hang beneath the knife switches on the porcelain board (glb CellarWattageTags).
  clue_knob_and_tube_wattage_tags: { zone: "1d", position: [3.49, 1.20, -1.18], normal: [-1, 0, 0], radius: 1.22,
    support: model("CellarWattageTags", "hardware"), says: "act1_cellar_003: faded cloth wiring tags beneath the panel.",
    gate: { requiredNodeIds: [STAINED_GLASS_NODE] } },
  // Two loose Edison plugs in the porcelain spare-parts tray (glb SpareGlassFuses).
  item_glass_fuses_set: { zone: "1d", position: [-1.35, 1.00, -.40], normal: [1, 0, 0], radius: 1.23, item: "item_glass_fuses_set",
    support: model("SpareGlassFuses", "table-top"), says: "act1_cellar_006: two brass-threaded glass fuses left in the porcelain tray.",
    gate: { requiredNodeIds: [STAINED_GLASS_NODE], untilAcquired: "item_glass_fuses_set" } },
  // In the spare-parts locker beside the dumbwaiter, which opens after puzzle 15 (CellarDumbwaiterProps).
  item_iron_sash_weights: { zone: "1d", position: [-2.05, 0.62, -3.5], normal: [0, 0, 1], radius: 1.32, item: "item_iron_sash_weights",
    support: prop("cellar-dumbwaiter-iron", "shelf"), says: "act1_cellar_007: the cast-iron dumbwaiter sash weights.",
    gate: { requiredNodeIds: [STAINED_GLASS_NODE], untilAcquired: "item_iron_sash_weights" } },
  // ---------------------------------------------------------------- 1e hidden staircase
  // Julian's salvage receipt lies unrolled on the ledge in front of his blueprint closet, beside the tube it was rolled in.
  clue_julian_salvage_pawn_receipt: { zone: "1e", position: [1.184, 1.248, 1.02], normal: [-1, 0, 0], radius: 1.18, size: [0.13, 0.17], face: "shelfTop", tile: 10,
    support: prop("blueprint-closet-ledge", "shelf"), says: "act1_staircase_009: pawn receipts rolled inside the contractor's blueprint tube.", gate: SNOOP },
  // Everything else sits on the study niche's fold-down writing leaf: the torn map with the modern folder beside it,
  // the fare card by the lamp end, and the brass key on the front rail.
  clue_pythia_ai_archive_contract: { zone: "1e", position: [-1.42, 0.769, -0.98], normal: [1, 0, 0], radius: 1.18, size: [0.2, 0.27], face: "deskTop", tile: 11,
    support: level("niche_writing_leaf", "table-top"), says: "act1_staircase_008: a modern folder beside it, a machine-vision contract.", gate: SNOOP },
  clue_1864_ordnance_map_fragment: { zone: "1e", position: [-1.42, 0.768, -1.3], normal: [1, 0, 0], radius: 1.18, size: [0.3, 0.19], face: "deskTop", tile: 12,
    item: "item_ordnance_map_half_a", support: level("niche_writing_leaf", "table-top"), says: "The torn western half of the 1864 Harbor Defense Map.",
    gate: { ...SNOOP, untilAcquired: "item_ordnance_map_half_a" } },
  item_sf_clipper_transit_pass: { zone: "1e", position: [-1.5, 0.768, -0.75], normal: [1, 0, 0], radius: 1.18, size: [0.14, 0.09], face: "deskTop", tile: 13,
    item: "item_sf_clipper_transit_pass", support: level("niche_writing_leaf", "table-top"), says: "All-access SF Bay Heritage & EV Transit Pass.",
    gate: { ...SNOOP, untilAcquired: "item_sf_clipper_transit_pass" } },
  // A 3D brass key (studyKey) on the front of the leaf.
  item_rolltop_desk_key: { zone: "1e", position: [-1.22, 0.775, -0.8], normal: [1, 0, 0], radius: 1.18,
    item: "item_rolltop_desk_key", support: level("niche_writing_leaf", "table-top"), says: "An ornate brass key tagged for her turret rolltop desk.",
    gate: { ...SNOOP, untilAcquired: "item_rolltop_desk_key" } },
} as const satisfies Partial<Record<EvidenceId, Find>>;
const finds: Record<keyof typeof HOUSE_FINDS, Find> = HOUSE_FINDS;
export type HouseFindId = keyof typeof HOUSE_FINDS;

/**
 * A find's spot for its hotspot, with the find's story gate (`condition` and `requiredNodeIds`).
 * A hotspot that sets its own `condition` must still include the find's (the test checks).
 */
export function findAnchor(id: HouseFindId): Pick<HotspotAnchor3D, "position" | "markerPosition" | "interactionRadiusMeters" | "facing" | "condition" | "requiredNodeIds"> {
  const { position, normal, radius, gate } = finds[id];
  return {
    position, markerPosition: position, interactionRadiusMeters: radius, facing: { normal, halfAngleDeg: 60 },
    ...(gate.condition ? { condition: gate.condition } : {}),
    ...(gate.requiredNodeIds ? { requiredNodeIds: gate.requiredNodeIds } : {}),
  };
}

export const FACE_ANGLES: Readonly<Record<Face, Euler>> = {
  top: new Euler(-Math.PI / 2, 0, 0),
  deskTop: new Euler(-Math.PI / 2, Math.PI / 2, 0, "YXZ"), shelfTop: new Euler(-Math.PI / 2, -Math.PI / 2, 0, "YXZ"),
  east: new Euler(0, Math.PI / 2, 0),
  west: new Euler(0, -Math.PI / 2, 0), south: new Euler(),
};

// One atlas and one unshadowed draw per furnished room. Slot padding keeps neighboring
// subjects out of the filtered edges. The pickup plane and its marker share a center.
export interface Card {
  readonly zone: FindZone;
  readonly tile: number;
  readonly position: readonly [number, number, number];
  readonly size: readonly [number, number];
  readonly face: Face;
  readonly support: Support;
  readonly says: string;
  readonly gate: StoryGate;
}
const detail = (zone: FindZone, tile: number, position: Card["position"], size: Card["size"], face: Face,
  support: Support, says: string, gate: StoryGate = FROM_ARRIVAL): Card => ({ zone, tile, position, size, face, support, says, gate });

/** Painted labels, spines and glass that are not finds themselves. */
export const HOUSE_DETAILS: readonly Card[] = [
  detail("1e", 23, [.900, 1.62, -1.44], [.16, .05], "west", level("chamber_call_bell_plate", "casing"),
    "\"CELLAR CALL BELL\" on the brass plate above the bell pull (bark_1e_dumbwaiter_bell_cord)."),
  detail("1b", 24, [-3.23, 1.485, -3.498], [.061, .26], "south", level("library_heritage_case", "spine"), "Spine: Fort Alcatraz's 1859 Citadel (bark_1b_bookshelf_bay_history)."),
  detail("1b", 25, [-2.94, 1.485, -3.501], [.062, .26], "south", level("library_heritage_case", "spine"), "Spine: Sutro's 1896 Cliff House (bark_1b_bookshelf_bay_history)."),
  detail("1b", 26, [2.657, .89, -1.4], [.11, .045], "west", level("RolltopShutter", "casing"), "Study label on the closed tambour: the lock stamped 'E.H. — Study' (act1_turret_007).",
    { retireWhen: [{ requiredFlags: ["unlocked_turret_rolltop"] }] }),
  detail("1c", 28, [-.69, .851, -2.12], [.10, .07], "top", level("bedroom_blotter_and_phone_fittings", "table-top"),
    "act1_bedroom_003: a St. Mary's Medical Center extension written on the blotter, by the phone."),
  detail("1d", 29, [-1.96, .971, -1.02], [.76, .46], "top", prop("cellar-light-table", "light-table"),
    "bark_1d_stained_glass_table_unsorted: fanlight shards waiting on the lightbox.", { retireWhen: [{ requiredFlags: ["solved_puzzle_15_stained_glass"] }] }),
  detail("1d", 30, [-1.96, .971, -1.02], [.76, .46], "top", prop("cellar-light-table", "light-table"),
    "Puzzle 15 solved: the leaded fanlight on the lightbox.", { condition: { requiredFlags: ["solved_puzzle_15_stained_glass"] } }),
];

/** Every painted card, finds first. */
export function houseCards(): Card[] {
  const cards: Card[] = [];
  for (const find of Object.values(finds)) {
    if (!find.size || find.tile === undefined || !find.face) continue;
    cards.push({ zone: find.zone, tile: find.tile, position: find.position, size: find.size, face: find.face,
      support: find.support, says: find.says, gate: find.gate });
  }
  return [...cards, ...HOUSE_DETAILS];
}
const CARDS = houseCards();

/** Zone-local corners of a card (counter-clockwise from the lower left of the painting). */
export function cardCorners({ size, position, face }: Pick<Card, "size" | "position" | "face">): Vector3[] {
  return ([[0, 0], [1, 0], [0, 1], [1, 1]] as const).map(([x, y]) =>
    new Vector3((x - .5) * size[0], (y - .5) * size[1], 0).applyEuler(FACE_ANGLES[face]).add(new Vector3(...position)));
}

/** The direction the painted side of a card faces. */
export function cardNormal(face: Face): Vector3 {
  return new Vector3(0, 0, 1).applyEuler(FACE_ANGLES[face]);
}

function makeCards(cards: readonly Card[]): BufferGeometry {
  const vertices: number[] = [], uv: number[] = [], indices: number[] = [];
  for (const card of cards) {
    const base = vertices.length / 3;
    cardCorners(card).forEach((corner, i) => {
      const x = i % 2, y = i >> 1;
      vertices.push(corner.x, corner.y, corner.z);
      uv.push((card.tile % 4 + .012 + x * .976) / 4, 1 - (Math.floor(card.tile / 4) + .012 + (1 - y) * .976) / 10);
    });
    indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  const mesh = new BufferGeometry();
  mesh.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  mesh.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

/** The dumbwaiter call-bell pull, zone-local (hangs on the shaft boarding facing the chamber). */
function bellPull() {
  return placed([cylinder(.007, .007, .40, 6, [0, .26, 0]), torus(.054, .009, 6, 16, [0, 0, 0])], [.84, 1.42, -1.61], -Math.PI / 2);
}
const LEAF_TOP = .76;
/**
 * The study key, modelled instead of painted (rule 1): bow, shank and bit lying on the writing
 * leaf. It shares the bell pull's brass draw, rebuilt when the key is taken (no extra draw call).
 */
export function studyKey() {
  return [
    torus(.022, .005, 4, 12, [-1.22, LEAF_TOP + .005, -.86], [-Math.PI / 2, 0, 0]),
    box([.010, .008, .075], [-1.22, LEAF_TOP + .004, -.80]),
    box([.026, .008, .014], [-1.21, LEAF_TOP + .004, -.765]),
  ];
}
const BELL_TRIANGLES = countTriangles(bellPull) + countTriangles(studyKey);

/** The closet door panels' face in zone-local x (glb `blueprint_closet`, measured by ray). */
export const CLOSET_DOOR_FACE_X = 1.386;
const LEDGE_BACK = CLOSET_DOOR_FACE_X - .002;
/** A plain ledge screwed to the face of Julian's blueprint closet doors. */
export function closetLedge() {
  return [span([LEDGE_BACK - .30, 1.215, .82], [LEDGE_BACK, 1.245, 1.38]), span([LEDGE_BACK - .04, 1.1, .85], [LEDGE_BACK, 1.215, .87]),
    span([LEDGE_BACK - .04, 1.1, 1.33], [LEDGE_BACK, 1.215, 1.35])];
}
/** His kraft blueprint tube, lying on the ledge with its cap off. */
function blueprintTube() {
  return [cylinder(.055, .055, .5, 12, [LEDGE_BACK - .07, 1.301, 1.12], [Math.PI / 2, 0, 0], true), torus(.055, .006, 4, 12, [LEDGE_BACK - .07, 1.301, .87])];
}
const CLOSET_TRIANGLES = countTriangles(closetLedge) + countTriangles(blueprintTube);

function BellPullAndKey() {
  const keyShown = useGameStore(state => storyGateOpen(state.progress, HOUSE_FINDS.item_rolltop_desk_key.gate));
  return <MergedMesh name="dumbwaiter-bell-pull-and-study-key" build={() => [...bellPull(), ...(keyShown ? studyKey() : [])]} deps={[keyShown]}>
    <meshStandardMaterial color="#b08c55" roughness={.45} metalness={.3} />
  </MergedMesh>;
}

function PaintedFinds({ zone }: { zone: FindZone }) {
  const progress = useGameStore(state => state.progress);
  const texture = useLoader(TextureLoader, "/assets/art/clues/house-decals.webp");
  texture.colorSpace = SRGBColorSpace;
  const shown = CARDS.filter(card => card.zone === zone && storyGateOpen(progress, card.gate));
  const key = shown.map(card => CARDS.indexOf(card)).join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` names the cards shown
  const geometry = useMemo(() => makeCards(shown), [key]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh name="painted-evidence" geometry={geometry}>
    <meshLambertMaterial map={texture} emissive="white" emissiveMap={texture} emissiveIntensity={.11}
      alphaTest={.45} polygonOffset polygonOffsetFactor={-2} />
  </mesh>;
}

/** The painted cards are decoration: a failed atlas fetch must never take the scene down with it. */
class FindsErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() { return this.state.failed ? null : this.props.children; }
}

function ClosetLedge() {
  const open = useGameStore(state => storyGateOpen(state.progress, SNOOP));
  return <>
    <MergedMesh name="blueprint-closet-ledge" build={closetLedge}><meshStandardMaterial color="#6b3a22" roughness={.62} /></MergedMesh>
    {open && <MergedMesh name="blueprint-tube" build={blueprintTube}><meshStandardMaterial color="#b8956a" roughness={.8} side={DoubleSide} /></MergedMesh>}
  </>;
}

export function FindCards({ zone, graphicsTier }: { zone: FindZone; graphicsTier: GraphicsTierId }) {
  if (graphicsTier === "mobile" || typeof document === "undefined") return null;
  return <>
    {zone === "1e" && <ClosetLedge />}
    {zone === "1e" && <BellPullAndKey />}
    <FindsErrorBoundary><Suspense fallback={null}><PaintedFinds zone={zone} /></Suspense></FindsErrorBoundary>
  </>;
}

export function findCardsGpu(zone: FindZone, base = { nonInstancedDrawCalls: 0, nonInstancedTriangles: 0,
  shadowCasterCount: 0, shadowPassTrianglesPerLight: 0 }): ZoneGpuDescriptor {
  const mobile = { ...base, pointLights: [], instancedMeshes: [] };
  const count = CARDS.filter(card => card.zone === zone).length;
  const painted = { ...mobile,
    nonInstancedTriangles: base.nonInstancedTriangles + count * 2 + (zone === "1e" ? BELL_TRIANGLES + CLOSET_TRIANGLES : 0),
    nonInstancedDrawCalls: base.nonInstancedDrawCalls + (zone === "1e" ? 4 : 1) };
  return { mobile, laptop: painted, ultra: painted };
}
