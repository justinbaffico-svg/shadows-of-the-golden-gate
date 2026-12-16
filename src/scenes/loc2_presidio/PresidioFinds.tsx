import { useEffect, useMemo, useState } from "react";
import { BoxGeometry, Color, Euler, Quaternion, Float32BufferAttribute, PlaneGeometry, TetrahedronGeometry, SRGBColorSpace, TextureLoader, type Texture } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useGameStore } from "../../state/index.js";
import type { HotspotAnchor3D, ZoneSceneProps } from "../types.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import { mergeWorldUvParts, type MergePart } from "../shared/world-uv.js";
import { box, cylinder, torus, countTriangles } from "../loc1_victorian/merged-props.js";

type Vector3Tuple = HotspotAnchor3D["position"];
export type Room = "archive" | "battery" | "bunker";
const flat = -Math.PI / 2;

export interface ObjectFace {
  name: string;
  position: Vector3Tuple;
  size: Vector3Tuple; // width, height of the illustrated face, material thickness
  rotation: Vector3Tuple;
  tile: number;
  color: string;
}
// The paper rests on the support at its bottom face. Positions are the solid's centre.
const paperThickness = .001;
const tape: ObjectFace = { name: "dispatch-transcription", position: [3.62, .9005, .62], size: [.70, .215, paperThickness], rotation: [flat, 0, -Math.PI / 2], tile: 0, color: "#e6cf95" };
const scan: ObjectFace = { name: "ocr-print", position: [-3.70, .8225, .74], size: [.223, .287, paperThickness], rotation: [flat, 0, Math.PI / 2], tile: 1, color: "#eeeadc" };
const azimuth: ObjectFace = { name: "azimuth-table", position: [-.45, 1.2142, -4.3333], size: [.65, .224, .004], rotation: [-1.1170, 0, 0], tile: 2, color: "#b49b52" };
const audit: ObjectFace = { name: "audit-notice", position: [-.93, .9705, -3.05], size: [.286, .338, paperThickness], rotation: [flat, 0, 0], tile: 3, color: "#dfd7b8" };
const log: ObjectFace = { name: "gate-override-log", position: [-.49, 1.001, -3.065], size: [.33, .26, .002], rotation: [flat, 0, 0], tile: 4, color: "#a0b7a0" };

// Centre of the upper face of the 28 mm tray, offset along its tilted normal.
const trayAngle = Math.PI / 6;
const trayCentre: Vector3Tuple = [-1.15, .994, -3.70];
const trayThickness = .028;
const manifestOffset = (trayThickness + paperThickness) / 2;
const manifest: ObjectFace = {
  name: "1854-manifest", tile: 5,
  position: [trayCentre[0], trayCentre[1] + manifestOffset * Math.cos(trayAngle), trayCentre[2] + manifestOffset * Math.sin(trayAngle)],
  size: [.48, .24, paperThickness], rotation: [flat + trayAngle, 0, 0], color: "#ddcfaa",
};
export const presidioFinds = { tape, scan, azimuth, audit, log, manifest };
/** Every painted Presidio find by room (read by tests/find-standard.test.ts). */
export const objects: Record<Room, ObjectFace[]> = {
  archive: [tape, scan, manifest,
    { name: "visitor-register", tile: 9, position: [-3.72, .797, 1.14], size: [.36, .285, .010], rotation: [flat, 0, Math.PI / 2], color: "#ddd0ad" }],
  battery: [azimuth],
  bunker: [audit, log,
    { name: "plotting-vectors", tile: 6, position: [-.24, .921, .13], size: [.69, .44, paperThickness], rotation: [flat, 0, .035], color: "#95a894" },
    { name: "gate-log-carbon", tile: 10, position: [.60, .9255, -.25], size: [.30, .36, paperThickness], rotation: [flat, 0, -.05], color: "#adbcad" },
    { name: "chime-crate-stencil", tile: 7, position: [.65, .43, -2.659], size: [.82, .36, paperThickness], rotation: [0, 0, 0], color: "#b18b5e" },
    { name: "deaccession-stencil", tile: 8, position: [-.68, .43, -2.639], size: [.82, .36, paperThickness], rotation: [0, 0, 0], color: "#ac8a68" }],
};

// The detailed crate adds a 15 mm sheet atop the audit file (presidio_parts.ledger_crate).
const mobileBunker = objects.bunker.map(object => object === audit
  ? { ...audit, position: [audit.position[0], audit.position[1] - .015, audit.position[2]] as const } : object);
export function roomObjects(room: Room, tier: ZoneSceneProps["graphicsTier"]): readonly ObjectFace[] {
  return room === "bunker" && tier === "mobile" ? mobileBunker : objects[room];
}

// Keep the objects mounted and pickable if the painted detail cannot be fetched.
function useFindAtlas() {
  const [atlas, setAtlas] = useState<Texture | null>(null);
  useEffect(() => {
    let active = true;
    const texture = new TextureLoader().load("/assets/art/clues/presidio-decals.webp", loaded => {
      if (active) setAtlas(loaded);
    }, undefined, () => {});
    texture.colorSpace = SRGBColorSpace;
    return () => { active = false; texture.dispose(); };
  }, []);
  return atlas;
}

// Top-left pixel rectangles in the 768 × 1920 atlas. The eight-pixel gutters repeat
// the edge colors so adjacent finds do not bleed together when mipmapped.
const decalRegions = [
  [8, 8, 752, 231], [512, 530, 248, 319], [8, 255, 752, 259], // dispatch, scan, azimuth
  [512, 865, 248, 289], [8, 1247, 486, 375], [8, 530, 486, 243], // audit, binder, manifest
  [8, 1638, 417, 266], [8, 789, 486, 213], [8, 1018, 486, 213], // vectors, crate stencils
  [512, 1484, 248, 196], [512, 1170, 248, 298], // visitor register, portrait log carbon
] as const;

// Each artifact is a closed, individually positioned solid. Bake the transforms into one
// draw per room, including the paper edges. The portal sees all three rooms at the deck.
function artifactGeometry(object: ObjectFace, painted: boolean) {
  const mesh = new BoxGeometry(...object.size);
  const uv = mesh.getAttribute("uv");
  const colors: number[] = [];
  const color = new Color(painted ? "#dddddd" : object.color);
  const [left, top, width, height] = decalRegions[object.tile]!;
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / 4) === 4;
    const u = face ? uv.getX(i) : .04;
    const v = face ? uv.getY(i) : .04;
    uv.setXY(i, (left + .5 + (width - 1) * u) / 768,
      1 - (top + .5 + (height - 1) * (1 - v)) / 1920);
    colors.push(color.r, color.g, color.b);
  }
  mesh.setAttribute("color", new Float32BufferAttribute(colors, 3));
  mesh.applyQuaternion(new Quaternion().setFromEuler(new Euler(...object.rotation)));
  mesh.translate(...object.position);
  mesh.clearGroups();
  return mesh;
}

function PaintedObjects({ room, atlas, solved, tier }: { room: Room; atlas: Texture | null; solved: boolean; tier: ZoneSceneProps["graphicsTier"] }) {
  const geometry = useMemo(() => {
    const parts = roomObjects(room, tier).filter(object => object !== tape || solved)
      .map(object => artifactGeometry(object, atlas !== null));
    const merged = mergeGeometries(parts);
    parts.forEach(part => part.dispose());
    return merged;
  }, [room, atlas, solved, tier]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh name={`presidio-${room}-artifacts`} geometry={geometry}>
    <meshLambertMaterial vertexColors map={atlas}
      emissive={atlas ? "#ffffff" : "#000000"} emissiveMap={atlas} emissiveIntensity={.11} />
  </mesh>;
}

// The public-facing pedestal drawer slides out during the distraction, revealing the key.
function openDrawer() {
  return [box([.27, .022, .43], [-3.305, .520, 1.72]),
    box([.02, .13, .47], [-3.17, .575, 1.72]),
    ...[-.22, .22].map(dz => box([.27, .11, .018], [-3.305, .565, 1.72 + dz]))];
}
function drawerKey() {
  return [torus(.026, .006, 4, 12, [-3.274, .538, 1.68], [flat, 0, 0]),
    box([.012, .010, .083], [-3.274, .538, 1.745]),
    box([.033, .010, .016], [-3.264, .538, 1.775])];
}

// Cuffs, palms, thumbs and four fingers of each cotton handling glove sit on the return
// beside the muster rolls. The visitor signs the register with the counter pen.
function handlingGloves() {
  return [0, .115].flatMap(offset => {
    const x = -4.18 - offset;
    return [box([.078, .009, .080], [x, .799, .33]), box([.078, .012, .037], [x, .799, .382]),
      box([.021, .009, .049], [x + .045, .800, .314], [0, -.45, 0]),
      ...[.044, .054, .05, .038].map((length, i) => box([.014, .009, length],
        [x - .026 + i * .017, .799, .29 - length / 2]))];
  });
}
function musterRolls() {
  return [-.055, .045].map(dx => cylinder(.039, .039, .30, 10,
    [-4.74 + dx, .831, .35], [Math.PI / 2, 0, 0]));
}
function counterPen() {
  return [cylinder(.006, .006, .16, 6, [-3.53, .799, 1.13], [Math.PI / 2, 0, 0])];
}
function fieldCases() {
  return [-.42, .31].flatMap(z => [
    box([.35, .118, .23], [-.78, .98, z]), box([.362, .027, .24], [-.78, 1.05, z]),
    box([.115, .025, .025], [-.78, 1.075, z]), box([.024, .047, .016], [-.87, 1.024, z + .12]),
    box([.024, .047, .016], [-.69, 1.024, z + .12]),
  ]);
}

function fieldKit() {
  // Packed boots and case on the staff side. The curator takes them on the decoy call.
  return [
    ...[-5.15, -4.95].flatMap(x => [box([.126, .105, .26], [x, .053, -.10]),
      cylinder(.069, .059, .21, 8, [x, .184, -.15])]),
    box([.42, .29, .18], [-5.54, .145, -.12]),
    box([.13, .033, .045], [-5.54, .306, -.12]),
  ];
}

type DetailBatch = readonly [build: () => MergePart[], color: string];
// The generated catalog-bank carcass spans the recess, even behind its glazing. A shallow
// projecting reading tray carries the manifest at the mouth of the niche on all three tiers.
export function manifestTray() {
  return [box([.54, trayThickness, .30], trayCentre, [trayAngle, 0, 0])];
}
const supplies: DetailBatch[] = [[manifestTray, "#64442e"], [handlingGloves, "#d2d4c9"], [musterRolls, "#c6a878"], [counterPen, "#242320"]];
const offDuty: DetailBatch[] = [[openDrawer, "#63412e"], [drawerKey, "#caa34f"]];
// Once the key is in the sleuth's pocket the drawer stays open, empty, until the curator returns.
const offDutyKeyTaken: DetailBatch[] = [[openDrawer, "#63412e"]];
const onDuty: DetailBatch[] = [[fieldKit, "#423c32"]];
// Slipped behind the four tubes at the back of the open chime crate.
const escrowPosition: Vector3Tuple = [.29, .91, -3.36];
export const escrowAnchor = { position: escrowPosition, markerPosition: [.29, .958, -3.34] as const };
function escrowEnvelope() {
  return [box([.18, .145, .008], escrowPosition, [-.14, 0, 0]),
    box([.16, .024, .006], [.29, .99, -3.373], [-.14, 0, -.035])];
}
function escrowInk() {
  return ([[.083, .008, .287, .924, -3.353], [.059, .005, .274, .907, -3.350],
    [.025, .026, .35, .950, -3.357]] as const).map(([w, h, x, y, z]): MergePart => ({
      geometry: new PlaneGeometry(w, h), position: [x, y, z], rotation: [-.14, 0, 0],
    }));
}
// The detailed crate has transverse wooden battens across the bed. Rest the four tubes
// on that upper support. The Mobile GLB already shows them directly on the straw.
function upperCrateChimes() {
  return Array.from({ length: 4 }, (_, i) => cylinder(.032, .032, .46 - i * .05, 8,
    [.87 - i * .15, .847, -3.055], [Math.PI / 2, 0, 0], true));
}
function brassFilings() {
  return Array.from({ length: 6 }, (_, i): MergePart => ({
    geometry: new TetrahedronGeometry(1).scale(.014, .005, .004),
    position: [-.23 + .018 * (i % 3), .005, 5.42 + .019 * Math.floor(i / 3)],
    rotation: [0, .83 * i, 0],
  }));
}
function looseTape() {
  const strips = [[3.98, .35], [4.20, .49], [4.02, .82]] as const;
  return strips.map(([x, z]) => box([.034, .004, .15], [x, .961, z], [0, .065, 0]));
}
const bunkerDetails: DetailBatch[] = [[fieldCases, "#3c4541"], [escrowEnvelope, "#ddc698"], [escrowInk, "#5f4b39"], [brassFilings, "#ae904a"]];
const detailedBunker: DetailBatch[] = [...bunkerDetails, [upperCrateChimes, "#bfa353"]];
// The React tubes leave the crate with the chimes. The GLB's own straw-bed tubes are merged into
// the bunker's shared brass mesh and stay until a level rebuild.
// The gauge's weather hood is level geometry (resonator_cradle, in the cradle's iron) so the
// battery, which has no draw-call headroom on Mobile, carries only the painted plaque here.
const deskSupplies = [...supplies, [looseTape, "#cfb987"] as const];
const normalDesk = [...deskSupplies, ...onDuty];
const snoopedDesk = [...deskSupplies, ...offDuty];
const emptiedDesk = [...deskSupplies, ...offDutyKeyTaken];

function ColoredDetails({ batches }: { batches: DetailBatch[] }) {
  const geometry = useMemo(() => {
    const parts = batches.map(([build, tint]) => {
      const part = mergeWorldUvParts(build());
      const color = new Color(tint);
      const colors = new Float32Array(part.getAttribute("position").count * 3);
      for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
      part.setAttribute("color", new Float32BufferAttribute(colors, 3));
      return part;
    });
    const merged = mergeGeometries(parts);
    parts.forEach(batch => batch.dispose());
    return merged;
  }, [batches]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh name="presidio-detail-props" geometry={geometry}><meshStandardMaterial vertexColors /></mesh>;
}

/** The coloured detail batches a room shows for the current story state. */
export function detailBatches(room: Room, graphicsTier: ZoneSceneProps["graphicsTier"], snoop: boolean,
  keyTaken: boolean, chimesTaken: boolean): DetailBatch[] {
  if (room === "archive") return snoop ? (keyTaken ? emptiedDesk : snoopedDesk) : normalDesk;
  return graphicsTier === "mobile" || chimesTaken ? bunkerDetails : detailedBunker;
}

export function PresidioFinds({ room, graphicsTier = "mobile" }: { room: Room; graphicsTier?: ZoneSceneProps["graphicsTier"] }) {
  const atlas = useFindAtlas();
  const solved = useGameStore(state => state.progress.flags.includes("solved_puzzle_07_wigwag_cipher"));
  const snoop = useGameStore(state => state.progress.flags.includes("snoop_tessa_crissy_field_active"));
  const keyTaken = useGameStore(state => state.progress.acquiredItemIds.includes("item_crissy_field_ordnance_ledger_key"));
  const chimesTaken = useGameStore(state => state.progress.acquiredItemIds.includes("item_1915_brass_exposition_chimes"));
  return <>
    <PaintedObjects room={room} tier={graphicsTier} atlas={atlas} solved={solved} />
    {room !== "battery" && <ColoredDetails batches={detailBatches(room, graphicsTier, snoop, keyTaken, chimesTaken)} />}
  </>;
}

const triangles = (batches: DetailBatch[]) => batches.reduce((sum, [build]) => sum + countTriangles(build), 0);
const archiveDetailTriangles = triangles(deskSupplies) + Math.max(triangles(offDuty), triangles(onDuty));

export function presidioPropsGpu(room: Room): ZoneGpuDescriptor {
  const detailCost = room === "archive" ? archiveDetailTriangles
    : room === "battery" ? 2 : triangles(bunkerDetails);
  const mobile = {
    // Battery: the painted plaque plus the strait's water plane (two triangles). Other rooms:
    // the painted objects plus one detail batch.
    pointLights: [], nonInstancedTriangles: objects[room].length * 12 + detailCost,
    nonInstancedDrawCalls: 2,
    instancedMeshes: [], shadowCasterCount: 0, shadowPassTrianglesPerLight: 0,
  };
  const detailed = room === "bunker"
    ? { ...mobile, nonInstancedTriangles: mobile.nonInstancedTriangles + countTriangles(upperCrateChimes) }
    : mobile;
  return { mobile, laptop: detailed, ultra: detailed };
}
