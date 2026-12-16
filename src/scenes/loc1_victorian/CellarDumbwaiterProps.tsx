import type { MergePart } from "../shared/world-uv.js";
import { Pbr } from "../shared/materials.js";
import { MergedMesh, box, countTriangles, cylinder, placed, span, torus } from "./merged-props.js";

/**
 * Cellar story props for puzzle 16's dumbwaiter half (zone-local metres, cellar floor y = 0,
 * joists from y 2.18, ceiling 2.4):
 *
 *  - the 1886 dumbwaiter rig on the legacy hoist footprint (centre x -3.15, z -2.9, 1.25 x 1.15):
 *    timber shaft frame boarded at the back and the pit, an open car with a shelf hanging in
 *    the front hatch, hemp rope over a cast-iron pulley wheel to a counterweight running in rear
 *    guides, two hatch leaves swung open and a brass hand-wheel. Once the passage is open the
 *    car hangs midway between floors and the counterweight has dropped.
 *  - the padlocked spare-parts locker beside it that holds the iron sash weights (the
 *    `hotspot_1d_item_iron_sash_weights` "Locked" prompt): shut and padlocked until the transom
 *    glass is sorted, then open with the weights inside, then empty once they are taken.
 *
 * Nothing touches the floor or the wall plane: every piece stands >= 16 mm clear of y = 0 and
 * the north wall (z -4.0), so no coplanar faces can flicker.
 */

export const DUMBWAITER_CENTER = [-3.15, 0, -2.9] as const;
/** Spare-parts locker footprint centre (on the floor, against the north wall). */
export const WEIGHT_LOCKER_CENTER = [-2.05, 0, -3.72] as const;

const CLEAR = 0.016;
// Shaft frame, rig-local (x across, z toward the room, y up from the floor).
const POST = 0.08;
const PX = 0.6 - POST / 2; // post centre x
const PZ = 0.575 - POST / 2; // post centre z
const TOP = 2.05;
const SILL = 0.58; // hatch sill / car floor when loaded at the cellar
const LINTEL = 1.4;
const WHEEL_Y = 2.13;
const WHEEL_R = 0.235;
const WHEEL_Z = -0.125; // car rope drops at z +0.11, counterweight rope at z -0.36
const CAR_Z0 = -0.2;
const CAR_Z1 = 0.42;
const CAR_HALF_W = 0.46;
const CAR_H = 0.72;
/** How far the car rises when the passage is open (hatch level with the hidden latch). */
const CAR_MIDWAY_RISE = 0.45;

function shaftFrame(): MergePart[] {
  const parts: MergePart[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(span([sx * PX - POST / 2, CLEAR, sz * PZ - POST / 2], [sx * PX + POST / 2, TOP, sz * PZ + POST / 2]));
    }
  }
  // Header ring and the lintel / pit rails.
  for (const y of [TOP - 0.08, LINTEL, SILL - 0.06]) {
    const h = y === TOP - 0.08 ? 0.08 : 0.06;
    for (const sz of [-1, 1]) parts.push(span([-PX, y, sz * PZ - 0.035], [PX, y + h, sz * PZ + 0.035]));
    for (const sx of [-1, 1]) parts.push(span([sx * PX - 0.035, y, -PZ], [sx * PX + 0.035, y + h, PZ]));
  }
  // Boarded back (clear of the posts) and boarded pit up to the sill.
  parts.push(span([-PX + POST / 2, CLEAR + 0.04, -PZ - 0.012], [PX - POST / 2, TOP - 0.08, -PZ + 0.008]));
  parts.push(span([-PX + POST / 2, CLEAR + 0.04, PZ - 0.006], [PX - POST / 2, SILL - 0.06, PZ + 0.014]));
  for (const sx of [-1, 1]) {
    parts.push(span([sx * PX - 0.01, CLEAR + 0.04, -PZ + POST / 2], [sx * PX + 0.01, SILL - 0.06, PZ - POST / 2]));
    // A diagonal brace on each open side.
    const length = Math.hypot(2 * PZ - POST, LINTEL - SILL);
    const angle = Math.atan2(LINTEL - SILL, 2 * PZ - POST);
    parts.push(box([0.035, 0.06, length], [sx * PX, (LINTEL + SILL) / 2 + 0.03, 0], [angle, 0, 0]));
  }
  // Headblock beams carrying the pulley pillow blocks.
  for (const sx of [-1, 1]) parts.push(span([sx * 0.09 - 0.03, TOP - 0.08, -PZ], [sx * 0.09 + 0.03, TOP, PZ]));
  return parts;
}

/** The open car (front open, shelf halfway), rig-local at the cellar sill. */
function car(): MergePart[] {
  const y0 = SILL + 0.01;
  const t = 0.022;
  return [
    span([-CAR_HALF_W, y0, CAR_Z0], [CAR_HALF_W, y0 + 0.035, CAR_Z1]), // floor
    span([-CAR_HALF_W, y0 + CAR_H - 0.03, CAR_Z0], [CAR_HALF_W, y0 + CAR_H, CAR_Z1]), // roof
    span([-CAR_HALF_W, y0, CAR_Z0], [-CAR_HALF_W + t, y0 + CAR_H, CAR_Z1]), // sides
    span([CAR_HALF_W - t, y0, CAR_Z0], [CAR_HALF_W, y0 + CAR_H, CAR_Z1]),
    span([-CAR_HALF_W, y0, CAR_Z0], [CAR_HALF_W, y0 + CAR_H, CAR_Z0 + t]), // back
    span([-CAR_HALF_W + t, y0 + 0.36, CAR_Z0 + t], [CAR_HALF_W - t, y0 + 0.385, CAR_Z1 - 0.03]), // shelf
    span([-CAR_HALF_W, y0 + 0.035, CAR_Z1 - 0.025], [CAR_HALF_W, y0 + 0.09, CAR_Z1]), // front lip
    // Lifting bail on the roof.
    span([-0.12, y0 + CAR_H, 0.09], [0.12, y0 + CAR_H + 0.03, 0.13]),
  ];
}

/** Two raised-panel hatch leaves on the front, swung open about their hinge posts. */
function hatchLeaves(): MergePart[] {
  const leafW = PX - POST / 2 - 0.01;
  const leafH = LINTEL - SILL - 0.04;
  const y = (LINTEL + SILL) / 2;
  const parts: MergePart[] = [];
  for (const sx of [-1, 1]) {
    // Shut, each leaf reaches from its hinge post toward the middle; open, it swings ~110
    // degrees out toward the room.
    const leaf = [
      box([leafW, leafH, 0.025], [-sx * leafW / 2, 0, 0]),
      box([leafW - 0.1, leafH - 0.12, 0.018], [-sx * leafW / 2, 0, 0.016]),
    ];
    parts.push(...placed(leaf, [sx * (PX - POST / 2), y, PZ + POST / 2 + 0.02], sx * 1.92));
  }
  return parts;
}

function ironwork(carRise: number): MergePart[] {
  const parts: MergePart[] = [];
  // Pulley: two flanges with a grooved core, hub and spokes, on an axle in pillow blocks.
  for (const fx of [-0.024, 0.024]) {
    parts.push(torus(WHEEL_R - 0.02, 0.018, 6, 20, [fx, WHEEL_Y, WHEEL_Z], [0, Math.PI / 2, 0]));
  }
  parts.push(cylinder(WHEEL_R - 0.045, WHEEL_R - 0.045, 0.03, 20, [0, WHEEL_Y, WHEEL_Z], [0, 0, Math.PI / 2], true));
  parts.push(cylinder(0.045, 0.045, 0.07, 10, [0, WHEEL_Y, WHEEL_Z], [0, 0, Math.PI / 2]));
  for (let i = 0; i < 4; i += 1) {
    parts.push(box([0.03, (WHEEL_R - 0.05) * 2, 0.022], [0, WHEEL_Y, WHEEL_Z], [i * (Math.PI / 4), 0, 0]));
  }
  parts.push(cylinder(0.014, 0.014, 0.26, 8, [0, WHEEL_Y, WHEEL_Z], [0, 0, Math.PI / 2]));
  for (const sx of [-1, 1]) parts.push(span([sx * 0.09 - 0.035, TOP, WHEEL_Z - 0.05], [sx * 0.09 + 0.035, WHEEL_Y + 0.02, WHEEL_Z + 0.05]));
  // Counterweight guides and the stacked iron counterweight (drops as the car rises).
  for (const sx of [-1, 1]) parts.push(cylinder(0.012, 0.012, TOP - 0.1 - CLEAR - 0.04, 6, [sx * 0.17, (TOP - 0.1 + CLEAR + 0.04) / 2, -0.36]));
  const cwTop = 1.86 - carRise;
  for (let i = 0; i < 4; i += 1) {
    parts.push(span([-0.13, cwTop - 0.11 * (i + 1) + 0.006, -0.4], [0.13, cwTop - 0.11 * i, -0.32]));
  }
  // Hatch hinges and the latch keeper on the front posts.
  for (const sx of [-1, 1]) {
    for (const y of [SILL + 0.12, LINTEL - 0.14]) parts.push(span([sx * (PX - 0.03) - 0.03, y, PZ + POST / 2], [sx * (PX - 0.03) + 0.03, y + 0.08, PZ + POST / 2 + 0.012]));
  }
  // Iron corner feet under the posts (they are what stands 16 mm proud of the floor).
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(span([sx * PX - 0.05, CLEAR, sz * PZ - 0.05], [sx * PX + 0.05, CLEAR + 0.03, sz * PZ + 0.05]));
  return parts;
}

function hempRope(carRise: number): MergePart[] {
  const carTop = SILL + 0.01 + CAR_H + 0.03 + carRise;
  const cwTop = 1.86 - carRise;
  return [
    cylinder(0.011, 0.011, WHEEL_Y - carTop, 6, [0, (WHEEL_Y + carTop) / 2, WHEEL_Z + WHEEL_R - 0.015], undefined, true),
    cylinder(0.011, 0.011, WHEEL_Y - cwTop, 6, [0, (WHEEL_Y + cwTop) / 2, WHEEL_Z - WHEEL_R + 0.015], undefined, true),
    // The rope's turn over the wheel.
    torus(WHEEL_R - 0.015, 0.011, 4, 12, [0, WHEEL_Y, WHEEL_Z], [0, Math.PI / 2, 0], Math.PI),
  ];
}

/** Brass hand-wheel: the bit that says "operate me". */
function brassFittings(): MergePart[] {
  const x = PX + POST / 2 + 0.03;
  return [
    torus(0.11, 0.012, 6, 18, [x, 1.05, PZ - 0.1], [0, Math.PI / 2, 0]),
    cylinder(0.025, 0.025, 0.05, 8, [x - 0.01, 1.05, PZ - 0.1], [0, 0, Math.PI / 2]),
    box([0.01, 0.2, 0.024], [x, 1.05, PZ - 0.1]),
    box([0.01, 0.024, 0.2], [x, 1.05, PZ - 0.1]),
    cylinder(0.012, 0.012, 0.09, 6, [x + 0.045, 1.05 + 0.08, PZ - 0.1], [0, 0, Math.PI / 2]),
  ];
}

// --------------------------------------------------------------- spare-parts locker
const LOCKER_W = 0.6;
const LOCKER_D = 0.36;
const LOCKER_H = 0.9;
const LOCKER_FOOT = 0.04;

function lockerBody(): MergePart[] {
  const y0 = CLEAR + LOCKER_FOOT;
  const w = LOCKER_W / 2;
  const d = LOCKER_D / 2;
  const t = 0.02;
  return [
    span([-w, y0, -d], [-w + t, y0 + LOCKER_H, d]),
    span([w - t, y0, -d], [w, y0 + LOCKER_H, d]),
    span([-w, y0, -d], [w, y0 + LOCKER_H, -d + t]),
    span([-w, y0, -d], [w, y0 + t, d]),
    span([-w - 0.015, y0 + LOCKER_H, -d - 0.01], [w + 0.015, y0 + LOCKER_H + 0.03, d + 0.02]), // top
    span([-w + t, y0 + 0.42, -d + t], [w - t, y0 + 0.44, d - 0.01]), // shelf
  ];
}

function lockerDoor(open: boolean): MergePart[] {
  const y = CLEAR + LOCKER_FOOT + LOCKER_H / 2;
  const w = LOCKER_W - 0.02;
  const door = [box([w, LOCKER_H - 0.02, 0.022], [w / 2, 0, 0]), box([w - 0.12, LOCKER_H - 0.16, 0.016], [w / 2, 0, 0.014])];
  return placed(door, [-LOCKER_W / 2 + 0.01, y, LOCKER_D / 2 + 0.012], open ? -1.85 : 0);
}

function lockerIron(open: boolean, weightsInside: boolean): MergePart[] {
  const y0 = CLEAR + LOCKER_FOOT;
  const front = LOCKER_D / 2 + 0.024;
  const parts: MergePart[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    parts.push(span([sx * (LOCKER_W / 2 - 0.04) - 0.02, CLEAR, sz * (LOCKER_D / 2 - 0.04) - 0.02], [sx * (LOCKER_W / 2 - 0.04) + 0.02, y0, sz * (LOCKER_D / 2 - 0.04) + 0.02]));
  }
  // Hinge straps on the left stile.
  for (const y of [y0 + 0.15, y0 + LOCKER_H - 0.2]) parts.push(span([-LOCKER_W / 2 - 0.004, y, front - 0.02], [-LOCKER_W / 2 + 0.06, y + 0.05, front + 0.006]));
  // Hasp staple on the carcass; the hasp itself rides on the door when shut.
  const hy = y0 + LOCKER_H * 0.55;
  parts.push(span([LOCKER_W / 2 - 0.012, hy - 0.03, front - 0.024], [LOCKER_W / 2 + 0.006, hy + 0.03, front + 0.02]));
  if (!open) parts.push(span([LOCKER_W / 2 - 0.13, hy - 0.022, front], [LOCKER_W / 2 - 0.005, hy + 0.022, front + 0.008]));
  if (open && weightsInside) {
    // Five stamped iron sash weights (2, 3, 5, 8 and 12 lb), standing on the floor of the locker.
    const lengths = [0.12, 0.15, 0.21, 0.28, 0.36];
    lengths.forEach((length, i) => {
      parts.push(cylinder(0.022, 0.022, length, 10, [-0.2 + i * 0.1, y0 + 0.02 + length / 2, 0.02]));
      parts.push(cylinder(0.008, 0.008, 0.03, 6, [-0.2 + i * 0.1, y0 + 0.02 + length + 0.015, 0.02]));
    });
  }
  return parts;
}

function lockerPadlock(open: boolean): MergePart[] {
  const y0 = CLEAR + LOCKER_FOOT;
  const hy = y0 + LOCKER_H * 0.55;
  const front = LOCKER_D / 2 + 0.024;
  const x = LOCKER_W / 2;
  // Shut: locked through the hasp staple. Open: still hanging from the staple, shackle sprung.
  return [
    span([x - 0.03, hy - 0.11, front + 0.012], [x + 0.03, hy - 0.05, front + 0.034]),
    torus(0.022, 0.006, 4, 10, [x + (open ? 0.012 : 0), hy - 0.05 + (open ? 0.03 : 0.018), front + 0.023], undefined, Math.PI),
  ];
}

// --------------------------------------------------------------- builders (zone-local)
const atRig = (parts: MergePart[]) => placed(parts, DUMBWAITER_CENTER);
const atLocker = (parts: MergePart[]) => placed(parts, WEIGHT_LOCKER_CENTER);

export function buildDumbwaiterTimber(lockerOpen: boolean): MergePart[] {
  return [...atRig([...shaftFrame(), ...hatchLeaves()]), ...atLocker([...lockerBody(), ...lockerDoor(lockerOpen)])];
}
export function buildDumbwaiterCar(passageOpen: boolean): MergePart[] {
  return atRig(placed(car(), [0, passageOpen ? CAR_MIDWAY_RISE : 0, 0]));
}
export function buildDumbwaiterIron(passageOpen: boolean, lockerOpen: boolean, weightsInside: boolean): MergePart[] {
  return [...atRig(ironwork(passageOpen ? CAR_MIDWAY_RISE : 0)), ...atLocker(lockerIron(lockerOpen, weightsInside))];
}
export function buildDumbwaiterRope(passageOpen: boolean): MergePart[] {
  return atRig(hempRope(passageOpen ? CAR_MIDWAY_RISE : 0));
}
export function buildDumbwaiterBrass(lockerOpen: boolean): MergePart[] {
  return [...atRig(brassFittings()), ...atLocker(lockerPadlock(lockerOpen))];
}

export interface DumbwaiterPropState {
  /** The sash weights may be taken (puzzle 15 sorted): the locker stands open. */
  readonly lockerOpen: boolean;
  readonly weightsTaken: boolean;
  /** Puzzle 16 solved: the car hangs midway between floors. */
  readonly passageOpen: boolean;
}

/** Every builder for one story state (tests and the GPU descriptor walk these). */
export function dumbwaiterBuilders(state: DumbwaiterPropState): readonly (() => MergePart[])[] {
  return [
    () => buildDumbwaiterTimber(state.lockerOpen),
    () => buildDumbwaiterCar(state.passageOpen),
    () => buildDumbwaiterIron(state.passageOpen, state.lockerOpen, state.lockerOpen && !state.weightsTaken),
    () => buildDumbwaiterRope(state.passageOpen),
    () => buildDumbwaiterBrass(state.lockerOpen),
  ];
}

/** Worst case over the story states (locker open with weights, car at the sill). */
export const DUMBWAITER_PROPS_TRIANGLES = Math.max(
  ...[
    { lockerOpen: false, weightsTaken: false, passageOpen: false },
    { lockerOpen: true, weightsTaken: false, passageOpen: false },
    { lockerOpen: true, weightsTaken: true, passageOpen: true },
  ].map((state) => dumbwaiterBuilders(state).reduce((sum, build) => sum + countTriangles(build), 0)),
);
export const DUMBWAITER_PROPS_DRAW_CALLS = 5;

export function CellarDumbwaiterProps({ lockerOpen, weightsTaken, passageOpen }: DumbwaiterPropState) {
  const weightsInside = lockerOpen && !weightsTaken;
  return (
    <group name="cellar-dumbwaiter-rig" userData={{ required: "story" }}>
      <MergedMesh name="cellar-dumbwaiter-timber" build={() => buildDumbwaiterTimber(lockerOpen)} deps={[lockerOpen]} castShadow>
        <Pbr kind="paintedTimber" color="#6e5a44" />
      </MergedMesh>
      <MergedMesh name="cellar-dumbwaiter-car" build={() => buildDumbwaiterCar(passageOpen)} deps={[passageOpen]} castShadow>
        <Pbr kind="varnishedWood" color="#5b3b24" />
      </MergedMesh>
      <MergedMesh
        name="cellar-dumbwaiter-iron"
        build={() => buildDumbwaiterIron(passageOpen, lockerOpen, weightsInside)}
        deps={[passageOpen, lockerOpen, weightsInside]}
      >
        <Pbr kind="castIron" color="#3d3a37" />
      </MergedMesh>
      <MergedMesh name="cellar-dumbwaiter-rope" build={() => buildDumbwaiterRope(passageOpen)} deps={[passageOpen]}>
        <Pbr kind="rug" color="#a08a60" roughness={1.3} />
      </MergedMesh>
      <MergedMesh name="cellar-dumbwaiter-brass" build={() => buildDumbwaiterBrass(lockerOpen)} deps={[lockerOpen]}>
        <Pbr kind="brass" color="#c49a52" />
      </MergedMesh>
    </group>
  );
}
