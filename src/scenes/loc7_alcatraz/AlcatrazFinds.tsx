import { useEffect, useMemo, useState, type ReactElement } from "react";
import * as THREE from "three";
import type { GraphicsTierId } from "../../contracts/graphics.js";
import type { ItemId } from "../../contracts/items.js";
import type { EvidenceId } from "../../data/examine/evidence.js";
import alcatrazAtlas from "../../data/finds/alcatraz-atlas.json";
import {
  ALCATRAZ_STORY_NODES, ARRIVAL_7A, HATCH_FLAG, HATCH_OPEN, POWERED, VAULT_FLAG, VAULT_OPEN, type AlcatrazFindZone,
} from "../../data/finds/alcatraz.js";
import { useGameStore } from "../../state/index.js";
import { storyGateOpen } from "../../state/hotspots.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { HotspotAnchor3D, StoryGate } from "../types.js";

/**
 * Alcatraz finds manifest (zone-local metres, the frame of each zone's hotspots). Every find,
 * every story-state prop and every painted card says what it physically rests on (`support`), the
 * line that names it (`says`) and when the story reveals it (`gate`).
 * `tests/find-standard-alcatraz.test.ts` ray-casts each card against `level_7_alcatraz.glb` (the
 * door relief against the React door disc) and walks the whole story against every gate;
 * `docs/specs/alcatraz-finds-manifest.md` has the audit.
 *
 * Painted cards only for flat things (stamped plates, stencils, a label strip, a ledger page, a
 * blueprint sheet, a bas-relief). Each card lies 0.5 mm proud of a support plane measured by the
 * geometry lane (`alcatraz-geometry/HANDOFF.md`, flat decal backings), inside its outline with a
 * 1 mm margin. Things with depth are glb story nodes (`src/data/finds/alcatraz.ts`) or React props
 * (`alcatraz_level_props.tsx`). Unlike the Wharf, the cards are drawn on every tier: one merged
 * draw per zone (7a pays for its draw by merging the lighthouse beams), plus the door relief,
 * which rides on the swinging treasury door leaf. The 400 A label strip is Laptop geometry, so its
 * card is Laptop and Ultra only.
 */

type XYZ = readonly [number, number, number];
export type AlcatrazTile = keyof typeof alcatrazAtlas.tiles;
/** Interior pixel rectangle of a tile: left, top, width, height from the atlas's upper left. */
const rectOf = (tile: AlcatrazTile) => alcatrazAtlas.tiles[tile].rect as unknown as readonly [number, number, number, number];

/** What a find or card physically rests on: a glb object (`level`), a glb story node (`model`) or a React prop. */
export interface AlcatrazSupport {
  readonly on: "level" | "model" | "prop";
  /** Level script object or builder, story node name, or React mesh name. */
  readonly object: string;
  readonly kind: "table-top" | "floor" | "wall" | "casing" | "sign" | "page" | "hardware" | "water";
}
const level = (object: string, kind: AlcatrazSupport["kind"]): AlcatrazSupport => ({ on: "level", object, kind });
const model = (object: keyof typeof ALCATRAZ_STORY_NODES, kind: AlcatrazSupport["kind"]): AlcatrazSupport => ({ on: "model", object, kind });
const prop = (object: string, kind: AlcatrazSupport["kind"]): AlcatrazSupport => ({ on: "prop", object, kind });

const FUSE: ItemId = "item_powerhouse_synchroscope_fuse";
const SLUGS: ItemId = "item_1854_octagonal_gold_slugs";

// ------------------------------------------------------------------------------------------- finds
export interface AlcatrazFind {
  readonly zone: AlcatrazFindZone;
  /** The hotspot's aim point: on the object's front, clear of every collider. */
  readonly position: XYZ;
  /**
   * The interaction anchor when the object lies beyond arm's reach of every stance (a boat down
   * in the slip, a sign high on the end wall, the ledger behind the vault sill): the player is in
   * reach within `radius` of this point and aims at `position`. Defaults to `position`.
   */
  readonly reach?: XYZ;
  /**
   * A level collider that hides the object from every stance (no sight line, so no `facing`:
   * Classic keeps its legacy interaction, `LEGACY_CLASSIC_HOTSPOTS`). The treasury alcove sits
   * behind `vault_wall_n_0_0`, which closes the whole door opening.
   */
  readonly sightBlockedBy?: string;
  /** Out of the object's front: the side the player clicks from (only its horizontal part counts). */
  readonly normal: XYZ;
  readonly halfAngleDeg?: number;
  readonly radius: number;
  readonly item?: ItemId;
  readonly support: AlcatrazSupport;
  /** The line (id and words) that names this thing; the room has to match it. */
  readonly says: string;
  /** When the story reveals the object. */
  readonly gate: StoryGate;
  /** A stricter gate for the hotspot alone (the object stays after it has had its say). */
  readonly hotspotGate?: StoryGate;
}

export const ALCATRAZ_FINDS = {
  // ---------------------------------------------------------------- 7a dock and powerhouse
  item_powerhouse_synchroscope_fuse: { zone: "7a", position: [-1.6, 0.122, -10.5], normal: [0, 0.6, 0.8], halfAngleDeg: 80, radius: 2.2, item: FUSE,
    support: level("dock_timber_cap", "floor"), says: "act5_powerhouse_002: a heavy 400-amp copper cartridge fuse dropped right on the dock timbers.",
    gate: { ...ARRIVAL_7A, untilAcquired: FUSE } },
  alcatraz_culprit_ribs: { zone: "7a", position: [-6.85, -0.40, -10.40], reach: [-7.4, 0.4, -9.2], normal: [0, 0.5, 0.87], halfAngleDeg: 70, radius: 2.6,
    support: level("ribs", "hardware"), says: "act5_bark_dock_black_ribs: one marked with yacht-club numbers, the other carrying federal dry-bags.",
    gate: ARRIVAL_7A },
  alcatraz_synchroscope: { zone: "7a", position: [0, 3.15, 4.92], normal: [0, 0, -1], halfAngleDeg: 70, radius: 2.4,
    support: level("ph_machines", "hardware"), says: "act5_bark_powerhouse_synchroscope_dial: a 1939 industrial rotary synchroscope; close the breaker at twelve.",
    gate: ARRIVAL_7A },
  alcatraz_feeder_conduit_plaque: { zone: "7a", position: [4.2, 1.4, 5.68], normal: [0, 0, -1], halfAngleDeg: 70, radius: 2.2,
    support: level("ph_machines", "hardware"), says: "act5_bark_powerhouse_1859_feeder_conduit: LOWER CITADEL SUMP & BROADWAY HOIST, U.S. ARMY QUARTERMASTER.",
    gate: ARRIVAL_7A },
  // ---------------------------------------------------------------- 7b cellhouse Broadway
  alcatraz_times_square_sign: { zone: "7b", position: [0, 3.9, 14.34], reach: [0, 2.8, 12.8], normal: [0, 0, -1], halfAngleDeg: 70, radius: 3.0,
    support: level("broadway_fittings", "sign"), says: "act5_bark_broadway_times_square_sign: faded stencil paint where Broadway meets 'Times Square'.",
    gate: POWERED },
  // ---------------------------------------------------------------- 7c brick citadel vault
  clue_1854_assay_specific_gravity_table: { zone: "7c", position: [-3.5, 1.14, 2.6], normal: [0, 0.7, -0.7], halfAngleDeg: 75, radius: 2.2,
    support: level("assay", "table-top"), says: "act5_citadel_003: the 1864 brass specific-gravity plate beside the eight octagonal slugs.",
    gate: HATCH_OPEN },
  item_1854_octagonal_gold_slugs: { zone: "7c", position: [-1.75, 1.30, 1.78], normal: [0, 0.7, -0.7], halfAngleDeg: 75, radius: 2.2, item: SLUGS,
    support: prop("gold-slug-casket", "casing"), says: "act5_bark_citadel_gold_slug_casket: eight heavy octagonal fifty-dollar ingots, one with fresh tool scratches.",
    gate: { ...HATCH_OPEN, untilAcquired: SLUGS } },
  alcatraz_triad_door: { zone: "7c", position: [0, 2.8, 7.95], normal: [0, 0, -1], halfAngleDeg: 70, radius: 3.0,
    support: prop("triad-door-disc", "casing"), says: "act5_bark_citadel_columbiad_treasury_door: three concentric azimuth recesses waiting for the rings.",
    // The relief and the empty recesses are on the door for good; the close-up shows them empty, so it closes with the vault.
    gate: HATCH_OPEN, hotspotGate: { condition: { requiredFlags: [HATCH_FLAG], forbiddenFlags: [VAULT_FLAG] } } },
  clue_alcatraz_triad_treasury_manifest: { zone: "7c", position: [0, 1.115, 11.3], reach: [0.4, 1.2, 9.6], normal: [0, 0.6, -0.8], halfAngleDeg: 70, radius: 2.4,
    support: model("TreasuryAlcoveHoard", "page"), says: "act5_citadel_011: the original Triad Treasury Manifest, open on its plinth.",
    gate: ALCATRAZ_STORY_NODES.TreasuryAlcoveHoard },
} as const satisfies Partial<Record<EvidenceId, AlcatrazFind>>;
export type AlcatrazFindId = keyof typeof ALCATRAZ_FINDS;
const finds: Record<AlcatrazFindId, AlcatrazFind> = ALCATRAZ_FINDS;

/** Gates that `requiredNodeIds`/`condition`/`retireWhen` on a hotspot can carry (`untilAcquired` is the item rule itself). */
function hotspotGateFields(gate: StoryGate): Pick<HotspotAnchor3D, "condition" | "retireWhen" | "requiredNodeIds"> {
  return {
    ...(gate.condition ? { condition: gate.condition } : {}),
    ...(gate.retireWhen ? { retireWhen: gate.retireWhen } : {}),
    ...(gate.requiredNodeIds ? { requiredNodeIds: gate.requiredNodeIds } : {}),
  };
}

/**
 * A find's spot for its hotspot: the front of the object, answering only from that side, with
 * the find's story gate. A hotspot that sets its own `condition` must still include the find's.
 */
export function alcatrazFindAnchor(id: AlcatrazFindId): Pick<HotspotAnchor3D,
  "position" | "markerPosition" | "interactionRadiusMeters" | "facing" | "condition" | "retireWhen" | "requiredNodeIds"> {
  const { position, reach, normal, radius, gate, hotspotGate, halfAngleDeg, sightBlockedBy } = finds[id];
  const upward = (normal[0] === 0 && normal[2] === 0) || sightBlockedBy !== undefined;
  return {
    position: reach ?? position, markerPosition: position, interactionRadiusMeters: radius,
    ...(upward ? {} : { facing: { normal, halfAngleDeg: halfAngleDeg ?? 75 } }),
    ...hotspotGateFields(hotspotGate ?? gate),
  };
}

// ----------------------------------------------------------------------------- story-state props
/**
 * The React props that change with the story (the 3D half of the manifest). `mesh` is the named
 * mesh or group in `alcatraz_level_props.tsx`; the glb story nodes are in `ALCATRAZ_STORY_NODES`.
 */
export interface AlcatrazStoryProp {
  readonly zone: AlcatrazFindZone;
  readonly mesh: string;
  readonly support: AlcatrazSupport;
  readonly says: string;
  readonly gate: StoryGate;
}
export const ALCATRAZ_PROPS: Readonly<Record<string, AlcatrazStoryProp>> = {
  dropped_fuse: { zone: "7a", mesh: "dropped-400a-fuse", support: level("dock_timber_cap", "floor"),
    says: "act5_powerhouse_002: the fuse and its exciter handle on the dock timbers.", gate: { ...ARRIVAL_7A, untilAcquired: FUSE } },
  seated_fuse: { zone: "7a", mesh: "seated-400a-fuse", support: level("PowerhouseFuseClips", "hardware"),
    says: "Puzzle 06: the fuse is seated in its clips (act5_powerhouse_004).", gate: POWERED },
  slug_casket: { zone: "7c", mesh: "gold-slug-casket", support: level("assay", "table-top"),
    says: "act5_citadel_003: the casket of eight octagonal slugs on the assay table.", gate: HATCH_OPEN },
  casket_slugs: { zone: "7c", mesh: "gold-slugs", support: prop("gold-slug-casket", "casing"),
    says: "act5_bark_citadel_gold_slug_casket: eight slugs in the casket until they are taken.", gate: { ...HATCH_OPEN, untilAcquired: SLUGS } },
  seated_slugs: { zone: "7c", mesh: "gold-slugs-seated", support: level("AssayCounterweightCradle", "hardware"),
    says: "act5_citadel_010: seven genuine 1854 slugs balanced in the counterweight cradle; the counterfeit lies apart.", gate: VAULT_OPEN },
  door_bezels: { zone: "7c", mesh: "triad-door-disc", support: prop("prop-triad_vault_door", "casing"),
    says: "act5_bark_citadel_columbiad_treasury_door: three dark concentric azimuth recesses on the door.", gate: HATCH_OPEN },
  door_bolts: { zone: "7c", mesh: "prop-triad_vault_bolts", support: prop("triad-door-disc", "hardware"),
    says: "doc_1864_alcatraz_citadel_treasury_manifest: seven bronze vault bolts (act5_citadel_010: they retract).", gate: HATCH_OPEN },
  seated_rings: { zone: "7c", mesh: "triad-rings-seated", support: prop("triad-door-studs", "hardware"),
    says: "act5_citadel_006: the Bastion, Sea-Cliff and Sentinel Rings seated on the central spindle.", gate: VAULT_OPEN },
  floodwater: { zone: "7c", mesh: "citadel-water", support: level("assay", "floor"),
    says: "act5_citadel_004: the water's already over my ankles (the sluices drain it in C10).", gate: HATCH_OPEN },
};

// ------------------------------------------------------------------------------------------- cards
/**
 * A flat painted card on a measured support plane. `centre` is on the plane; the card is drawn
 * 0.5 mm out along `normal`. `u` runs left to right as the card is read and `normal x u` is up.
 * `size` is the support's usable outline along `u` and up; the tile is fitted inside it, aspect
 * kept, with a 1 mm margin.
 */
export interface AlcatrazCard {
  readonly zone: AlcatrazFindZone;
  readonly tile: AlcatrazTile;
  readonly centre: XYZ;
  readonly normal: XYZ;
  readonly u: XYZ;
  readonly size: readonly [number, number];
  readonly support: AlcatrazSupport;
  readonly says: string;
  readonly gate: StoryGate;
  /** The evidence plate this card shows, when it is a find's own painted face. */
  readonly find?: AlcatrazFindId;
  /** Drawn only from this tier up (its backing is tier geometry). */
  readonly minTier?: "laptop";
  /** Rides on the treasury door leaf (drawn in the door's frame, so it swings with it). */
  readonly onDoor?: true;
}
const card = (zone: AlcatrazFindZone, tile: AlcatrazTile, centre: XYZ, normal: XYZ, u: XYZ, size: readonly [number, number],
  support: AlcatrazSupport, says: string, gate: StoryGate, extra: Partial<AlcatrazCard> = {}): AlcatrazCard =>
  ({ zone, tile, centre, normal, u, size, support, says, gate, ...extra });

const NORTH: XYZ = [0, 0, -1], WEST: XYZ = [-1, 0, 0], UP: XYZ = [0, 1, 0];
const AGAINST_X: XYZ = [-1, 0, 0], ALONG_Z: XYZ = [0, 0, 1];
/** RIB A's console side, yawed -2.3 degrees (geometry HANDOFF). */
const RIB_YAW = -2.3 * Math.PI / 180;
const RIB_FACE: XYZ = [Math.sin(RIB_YAW), 0, Math.cos(RIB_YAW)];
const RIB_ACROSS: XYZ = [Math.cos(RIB_YAW), 0, -Math.sin(RIB_YAW)];
/** Front face of the treasury door disc (door group at z 8.6, disc 0.3 m thick, face at -0.45). */
export const DOOR_FACE_Z = 8.15;
/** The door group's origin in the zone (`prop-triad_vault_door`). */
export const DOOR_GROUP_Z = 8.6;

const ALCATRAZ_CARD_LIST: readonly AlcatrazCard[] = [
  // 7a: the conduit plate, the 400 A label strip (Laptop geometry), RIB A's console number.
  card("7a", "conduit_plaque", [4.2, 1.40, 5.70], NORTH, AGAINST_X, [0.56, 0.38], level("ph_machines", "hardware"),
    "act5_bark_powerhouse_1859_feeder_conduit: the stamp on the citadel feeder conduit.", ARRIVAL_7A, { find: "alcatraz_feeder_conduit_plaque" }),
  card("7a", "aux_diesel_strip", [-1.943, 0.36, 5.238], NORTH, AGAINST_X, [0.80, 0.07], level("switchboard", "hardware"),
    "act5_bark_powerhouse_empty_fuse_clip: AUX DIESEL BUS 400 A, under the empty fuse clips.", ARRIVAL_7A, { minTier: "laptop" }),
  card("7a", "rib_number", [-6.814, -0.63, -10.048], RIB_FACE, RIB_ACROSS, [0.40, 0.14], level("ribs", "hardware"),
    "act5_bark_dock_black_ribs: Marina yacht-club numbers on RIB A.", ARRIVAL_7A, { find: "alcatraz_culprit_ribs" }),
  // 7b: Cell 14-D's plate on the head rail and the Times Square stencil.
  card("7b", "cell_14d_plate", [3.13, 2.49, -2.5], WEST, ALONG_Z, [0.36, 0.16], level("cells", "sign"),
    "act5_broadway_001: Cell Fourteen-D on Broadway.", POWERED),
  card("7b", "times_square_sign", [0, 3.90, 14.37], NORTH, AGAINST_X, [4.5, 0.8], level("broadway_fittings", "sign"),
    "act5_bark_broadway_times_square_sign: faded TIMES SQUARE stencil.", POWERED, { find: "alcatraz_times_square_sign" }),
  // 7c: the assay plate's engraving, the ledger page and Folio V, the chest stencils, the door relief.
  card("7c", "assay_plate", [-3.5, 1.13, 2.6], UP, AGAINST_X, [0.56, 0.36], level("assay", "hardware"),
    "doc_1859_assay_plate_001: the engraved specific-gravity table.", HATCH_OPEN, { find: "clue_1854_assay_specific_gravity_table" }),
  card("7c", "treasury_ledger", [0, 1.10, 11.30], UP, AGAINST_X, [0.54, 0.36], model("TreasuryAlcoveHoard", "page"),
    "doc_1864_citadel_manifest_001: the open Treasury Manifest.", ALCATRAZ_STORY_NODES.TreasuryAlcoveHoard, { find: "clue_alcatraz_triad_treasury_manifest" }),
  card("7c", "folio_v_blueprint", [0, 1.00, 10.98], UP, AGAINST_X, [0.34, 0.20], level("treasury", "table-top"),
    "act5_citadel_011: Ordnance Folio V, the harbor-mine blueprints, on the plinth.", VAULT_OPEN),
  ...([["chest_i", -1.05, 0.84, 9.6], ["chest_ii", 1.05, 0.84, 9.6], ["chest_iii", -1.05, 1.29, 10.3], ["chest_iv", 1.05, 1.29, 10.3]] as const)
    .map(([tile, x, y, z]) => card("7c", tile, [x, y, z], NORTH, AGAINST_X, [0.30, 0.20], model("TreasuryAlcoveHoard", "casing"),
      `doc_1864_alcatraz_citadel_treasury_manifest: Bullion Chest ${tile.slice(6).toUpperCase()}.`, ALCATRAZ_STORY_NODES.TreasuryAlcoveHoard)),
  card("7c", "door_relief_annulus", [0, 2.8, DOOR_FACE_Z], NORTH, AGAINST_X, [1.32, 1.32], prop("triad-door-disc", "casing"),
    "act5_bark_citadel_columbiad_treasury_door: the Golden Gate relief round the spindle.", HATCH_OPEN, { find: "alcatraz_triad_door", onDoor: true }),
];

/** Every painted card (13 tiles), in zone-local metres. */
export function alcatrazCards(): readonly AlcatrazCard[] {
  return ALCATRAZ_CARD_LIST;
}

/** Width and height of a card: its tile fitted inside the support outline, 1 mm in from every edge. */
export function alcatrazCardSize(entry: Pick<AlcatrazCard, "tile" | "size">): readonly [number, number] {
  const [, , w, h] = rectOf(entry.tile);
  const aspect = w / h;
  const width = entry.size[0] - 0.002, height = entry.size[1] - 0.002;
  return width / height > aspect ? [height * aspect, height] : [width, width / aspect];
}

const vec = (v: XYZ) => new THREE.Vector3(...v);
/** The card's painted side direction. */
export function alcatrazCardNormal(entry: Pick<AlcatrazCard, "normal">): THREE.Vector3 {
  return vec(entry.normal).normalize();
}
/** Zone-local centre of the drawn card (0.5 mm out from the support). */
export function alcatrazCardCentre(entry: Pick<AlcatrazCard, "centre" | "normal">): THREE.Vector3 {
  return vec(entry.centre).addScaledVector(alcatrazCardNormal(entry), 0.0005);
}
/** Zone-local corners: lower left, lower right, upper left, upper right. */
export function alcatrazCardCorners(entry: AlcatrazCard): THREE.Vector3[] {
  const [w, h] = alcatrazCardSize(entry);
  const n = alcatrazCardNormal(entry);
  const u = vec(entry.u).normalize();
  const up = n.clone().cross(u).normalize();
  const centre = alcatrazCardCentre(entry);
  return ([[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]] as const).map(([x, y]) =>
    centre.clone().addScaledVector(u, x * w).addScaledVector(up, y * h));
}

/** UV rectangle of a tile (bottom-origin UVs of the flipped atlas), half a texel inside its edges. */
export function alcatrazTileUv(tile: AlcatrazTile) {
  const [left, top, width, height] = rectOf(tile);
  return {
    u0: (left + 0.5) / alcatrazAtlas.atlasWidth, u1: (left + width - 0.5) / alcatrazAtlas.atlasWidth,
    v0: 1 - (top + height - 0.5) / alcatrazAtlas.atlasHeight, v1: 1 - (top + 0.5) / alcatrazAtlas.atlasHeight,
  };
}

/** One quad per card, merged; `offset` moves them into another frame (the door group). */
export function buildAlcatrazCardGeometry(cards: readonly AlcatrazCard[], offset: XYZ = [0, 0, 0]): THREE.BufferGeometry {
  const vertices: number[] = [], uv: number[] = [], normals: number[] = [], indices: number[] = [];
  for (const entry of cards) {
    const base = vertices.length / 3;
    const { u0, u1, v0, v1 } = alcatrazTileUv(entry.tile);
    const n = alcatrazCardNormal(entry);
    alcatrazCardCorners(entry).forEach((corner, i) => {
      vertices.push(corner.x + offset[0], corner.y + offset[1], corner.z + offset[2]);
      normals.push(n.x, n.y, n.z);
      uv.push(i % 2 ? u1 : u0, i >> 1 ? v1 : v0);
    });
    indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  return geometry;
}

/** Cards a tier draws (the label strip's backing is Laptop geometry). */
export function cardDrawnOn(entry: Pick<AlcatrazCard, "minTier">, tier: GraphicsTierId): boolean {
  return entry.minTier !== "laptop" || tier !== "mobile";
}

/** One decal atlas texture for every Alcatraz zone (Laptop and Ultra mount all three zones' props at once). */
const sharedAtlas: { texture: THREE.Texture | null; loaded: boolean; users: number; waiting: Set<() => void> } =
  { texture: null, loaded: false, users: 0, waiting: new Set() };

/** The decal atlas, or null until it has loaded (a failed fetch leaves the rooms without their painted labels). */
export function useAlcatrazAtlas(): THREE.Texture | null {
  const [atlas, setAtlas] = useState<THREE.Texture | null>(sharedAtlas.loaded ? sharedAtlas.texture : null);
  useEffect(() => {
    if (typeof document === "undefined") return;
    const ready = () => setAtlas(sharedAtlas.texture);
    sharedAtlas.users += 1;
    if (!sharedAtlas.texture) {
      const texture = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}${alcatrazAtlas.atlas.replace(/^\//, "")}`,
        () => {
          sharedAtlas.loaded = true;
          for (const notify of sharedAtlas.waiting) notify();
        }, undefined, () => {});
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      sharedAtlas.texture = texture;
    }
    if (sharedAtlas.loaded) ready(); else sharedAtlas.waiting.add(ready);
    return () => {
      sharedAtlas.waiting.delete(ready);
      sharedAtlas.users -= 1;
      if (sharedAtlas.users === 0) {
        sharedAtlas.texture?.dispose();
        Object.assign(sharedAtlas, { texture: null, loaded: false });
      }
    };
  }, []);
  return atlas;
}

function CardMesh({ name, cards, atlas, offset }: { name: string; cards: readonly AlcatrazCard[]; atlas: THREE.Texture; offset?: XYZ }) {
  const geometry = useMemo(() => buildAlcatrazCardGeometry(cards, offset), [cards, offset]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh name={name} geometry={geometry} userData={{ skipWorldUv: true }}>
      <meshLambertMaterial map={atlas} emissive="white" emissiveMap={atlas} emissiveIntensity={0.11}
        alphaTest={0.45} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

/** The cards in `zone` that this tier draws and the story shows now (the door relief rides on the door). */
function useShownCards(zone: AlcatrazFindZone, graphicsTier: GraphicsTierId, onDoor: boolean): readonly AlcatrazCard[] {
  const shownKey = useGameStore((state) => ALCATRAZ_CARD_LIST.map((entry, i) =>
    entry.zone === zone && !!entry.onDoor === onDoor && cardDrawnOn(entry, graphicsTier) && storyGateOpen(state.progress, entry.gate) ? i : -1)
    .filter((i) => i >= 0).join(","));
  return useMemo(() => (shownKey ? shownKey.split(",").map((i) => ALCATRAZ_CARD_LIST[Number(i)]!) : []), [shownKey]);
}

/** One unshadowed draw of every painted card in the zone that the story shows now. */
export function AlcatrazFinds({ zone, graphicsTier }: { zone: AlcatrazFindZone; graphicsTier: GraphicsTierId }): ReactElement | null {
  const atlas = useAlcatrazAtlas();
  const cards = useShownCards(zone, graphicsTier, false);
  if (!atlas || cards.length === 0) return null;
  return <CardMesh name={`alcatraz-painted-cards-${zone}`} cards={cards} atlas={atlas} />;
}

const DOOR_OFFSET: XYZ = [0, 0, -DOOR_GROUP_Z];
/** The Golden Gate relief on the treasury door, in the door group's frame (mounted inside the swinging leaf). */
export function AlcatrazDoorRelief({ graphicsTier }: { graphicsTier: GraphicsTierId }): ReactElement | null {
  const atlas = useAlcatrazAtlas();
  const cards = useShownCards("7c", graphicsTier, true);
  if (!atlas || cards.length === 0) return null;
  return <CardMesh name="triad-door-relief" cards={cards} atlas={atlas} offset={DOOR_OFFSET} />;
}

// ------------------------------------------------------------------------------------------- GPU
const NO_GPU: ZoneGpuDescriptor["mobile"] = {
  pointLights: [], nonInstancedTriangles: 0, nonInstancedDrawCalls: 0, instancedMeshes: [], shadowCasterCount: 0, shadowPassTrianglesPerLight: 0,
};
/** Every card in the zone could show at once: two triangles each, one draw (plus one for the door relief). */
export function alcatrazCardsGpu(zone: AlcatrazFindZone): ZoneGpuDescriptor {
  const tier = (graphicsTier: GraphicsTierId): ZoneGpuDescriptor["mobile"] => {
    const drawn = ALCATRAZ_CARD_LIST.filter((entry) => entry.zone === zone && cardDrawnOn(entry, graphicsTier));
    const groups = new Set(drawn.map((entry) => !!entry.onDoor));
    return { ...NO_GPU, pointLights: [], instancedMeshes: [], nonInstancedTriangles: drawn.length * 2, nonInstancedDrawCalls: groups.size };
  };
  return { mobile: tier("mobile"), laptop: tier("laptop"), ultra: tier("ultra") };
}

/** Sum of descriptors (zone props built from several components). */
export function addGpu(...parts: readonly ZoneGpuDescriptor[]): ZoneGpuDescriptor {
  const sum = (tier: keyof ZoneGpuDescriptor) => parts.reduce<ZoneGpuDescriptor["mobile"]>((total, part) => ({
    ...total,
    nonInstancedTriangles: total.nonInstancedTriangles + part[tier].nonInstancedTriangles,
    nonInstancedDrawCalls: total.nonInstancedDrawCalls + part[tier].nonInstancedDrawCalls,
  }), { ...NO_GPU, pointLights: [], instancedMeshes: [] });
  return { mobile: sum("mobile"), laptop: sum("laptop"), ultra: sum("ultra") };
}

export { ARRIVAL_7A, HATCH_OPEN, POWERED, VAULT_OPEN };
