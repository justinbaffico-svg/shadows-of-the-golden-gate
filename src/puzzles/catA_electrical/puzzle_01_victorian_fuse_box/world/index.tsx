import { createPortal, useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  CanvasTexture,
  InstancedBufferAttribute,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SRGBColorSpace,
  type Material,
  type Mesh,
  type Object3D,
} from "three";
import { usePuzzleMachine } from "../../kit/machine.js";
import { settingsStore } from "../../../../state/settings.js";
import { usePartPoses, useWorldInput, useWorldModel, useWorldStatus } from "../../../world/hooks.js";
import { SparkSprite } from "../../../world/parts/SparkSprite.js";
import { glassFusePose, knifeSwitchPose, knifeThrowOf, needleGaugePose } from "../../../world/parts/poses.js";
import type { PartPose, Vec3, WorldInput, WorldPuzzleViewProps } from "../../../world/types.js";
import {
  FUSE_RATING,
  LOAD_IDS,
  RISER_IDS,
  SOCKET_IDS,
  cycledThrow,
  fuseBoxLogic,
  isBlown,
  isEnergised,
  isMotorBraked,
  nudgedThrow,
  riserAmps,
  riserFuse,
  type FuseBoxAction,
  type FuseBoxState,
  type LoadId,
  type SocketId,
  type Throw,
} from "../logic.js";
import { ATLAS_SIZE, METER_MAX_AMPS, atlasKey, drawAtlas, fuseCell, type AtlasInput } from "./atlas.js";
import { bladeControlId, socketControlId } from "./manifest.js";
import { setInstanceColors, useNodeInstances } from "./instances.js";

/**
 * Puzzle 01 in the world (docs/12 section 3.3): the slate fuse and knife-switch box, driven by
 * the unchanged `fuseBoxLogic` through the kit's `usePuzzleMachine` (which also performs every
 * `Fx` cue and rumble, so nothing here plays a sound).
 *
 * Input, all four devices (the host normalises them to `activate` and `step`):
 *   fuse socket   tap / click / Cross / Enter -> tap_socket (unscrew, then tap a second socket to swap)
 *                 riser sockets only: twist (drag round), wheel, L1 R1, [ ]  -> cycle_fuse
 *   knife switch  tap or click the upper or lower half -> one notch toward Riser A or B (as the panel)
 *                 drag up or down, wheel                -> one notch per detent, in the drag's direction
 *                 Cross / Enter                         -> open, Riser A, Riser B, open (as the panel)
 *                 L1 / [ up toward Riser A, R1 / ] down toward Riser B
 *
 * Every `step` on a switch means the same thing whatever its source (+1 is one notch down,
 * toward Riser B), matching the panel's bracket and shoulder controls.
 */

/** Below this |v| a tap on a switch lands on the hinge and cycles, like Cross. */
const HINGE_BAND = 0.12;
/** Blade swing either side of straight out (radians): the blade lies in its jaws. */
const BLADE_THROW = 1.4;

const SOCKET_OF = new Map<string, SocketId>(SOCKET_IDS.map((socket) => [socketControlId(socket), socket]));
const LOAD_OF = new Map<string, LoadId>(LOAD_IDS.map((load) => [bladeControlId(load), load]));

function isRiserSocket(socket: SocketId): boolean {
  return socket === "riser_a" || socket === "riser_b";
}

/** Input -> the logic's own actions (pure; never an action type the logic does not define). */
export function toActions(state: FuseBoxState, input: WorldInput): FuseBoxAction[] {
  const socket = SOCKET_OF.get(input.controlId);
  if (socket) {
    if (input.kind === "activate") return [{ type: "tap_socket", socket }];
    return isRiserSocket(socket) ? [{ type: "cycle_fuse", socket, direction: input.delta }] : [];
  }
  const load = LOAD_OF.get(input.controlId);
  if (!load) return [];
  const current = state.throws[load];
  let to: Throw;
  if (input.kind === "step") {
    // +1 is one notch down (toward Riser B) from every source; see the header.
    to = nudgedThrow(current, input.delta);
  } else if (input.at && Math.abs(input.at.v) >= HINGE_BAND) {
    to = nudgedThrow(current, input.at.v > 0 ? -1 : 1);
  } else {
    to = cycledThrow(current);
  }
  return to === current ? [] : [{ type: "throw", load, to }];
}

/** The player inputs that produce `action` from `state` (the inverse, for check B1). */
export function inputsFor(state: FuseBoxState, action: FuseBoxAction): WorldInput[] {
  if (action.type === "tap_socket") return [{ kind: "activate", controlId: socketControlId(action.socket), source: "touch" }];
  if (action.type === "cycle_fuse") {
    return [{ kind: "step", controlId: socketControlId(action.socket), delta: action.direction, source: "gamepad" }];
  }
  const controlId = bladeControlId(action.load);
  const order: readonly Throw[] = ["a", "off", "b"];
  const from = order.indexOf(state.throws[action.load]);
  const to = order.indexOf(action.to);
  // Taps on the upper or lower half, one notch each (a pointer user's way).
  const v = to < from ? 0.6 : -0.6;
  return Array.from({ length: Math.abs(to - from) }, () => ({ kind: "activate", controlId, source: "pointer", at: { u: 0, v } }) as const);
}

/** State -> part poses: fuses lift a quarter turn out while unscrewed, blades swing, needles read. */
export function poses(state: FuseBoxState): Record<string, PartPose> {
  const result: Record<string, PartPose> = {};
  for (const socket of SOCKET_IDS) {
    // Unscrewed: lifted well clear with a part turn, so its rating still reads face on.
    const pose = glassFusePose({ seated: true, lifted: state.selected === socket }, 0.05);
    result[socketControlId(socket)] = pose.offset ? { ...pose, rotation: [0, 0, 0.45] } : pose;
  }
  for (const load of LOAD_IDS) {
    // Riser A is the upper bus: A tips the free end up, B down (the shared helper's convention).
    result[bladeControlId(load)] = knifeSwitchPose(knifeThrowOf(state.throws[load], "a", "b"), BLADE_THROW);
  }
  for (const riser of RISER_IDS) {
    // Master: the ammeters are dead (needle at rest), exactly as the panel.
    const amps = state.mode === "amateur" ? riserAmps(state, riser) : 0;
    result[`needle_${riser}`] = needleGaugePose(amps, 0, METER_MAX_AMPS);
  }
  return result;
}

const RISER_TEXT = { a: "Riser A", b: "Riser B" } as const;

/** State -> the strip's control list text (and the screen-reader text). */
export function describe(state: FuseBoxState): Record<string, string> {
  const result: Record<string, string> = {};
  for (const socket of SOCKET_IDS) {
    const fuse = state.sockets[socket];
    const parts = [`${FUSE_RATING[fuse]} A fuse`];
    if (isBlown(state, fuse)) parts.push("blown");
    if (state.selected === socket) parts.push("unscrewed");
    result[socketControlId(socket)] = parts.join(", ");
  }
  for (const load of LOAD_IDS) {
    const position = state.throws[load];
    const where = position === "off" ? "open" : `on ${RISER_TEXT[position]}`;
    const braked = load === "motor" && isMotorBraked(state);
    result[bladeControlId(load)] = isEnergised(state, load) ? `${where}, ${braked ? "straining" : "live"}` : where;
  }
  return result;
}

export type FuseLook = { readonly cell: number; readonly blown: boolean };

/** Per socket (in `SOCKET_IDS` order): which rating the window shows and whether it is sooted. */
export function fuseLooks(state: FuseBoxState): FuseLook[] {
  return SOCKET_IDS.map((socket) => {
    const fuse = state.sockets[socket];
    return { cell: fuseCell(fuse), blown: isBlown(state, fuse) };
  });
}

export type LampLook = "dark" | "lit" | "braked";

/** Per load (in `LOAD_IDS` order): the tag lamp, as the panel's lamps. */
export function lampLooks(state: FuseBoxState): LampLook[] {
  return LOAD_IDS.map((load) => {
    if (!isEnergised(state, load)) return "dark";
    return load === "motor" && isMotorBraked(state) ? "braked" : "lit";
  });
}

export function atlasInput(state: FuseBoxState): AtlasInput {
  return {
    mode: state.mode,
    riserRating: { a: FUSE_RATING[riserFuse(state, "a")], b: FUSE_RATING[riserFuse(state, "b")] },
  };
}

// ---------------------------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------------------------

function findMesh(root: Object3D, name: string): Mesh | undefined {
  let found: Mesh | undefined;
  root.traverse((object) => {
    if (!found && object.name === name && (object as Mesh).isMesh) found = object as Mesh;
  });
  return found;
}

/** The fuse window samples one atlas cell per instance (`aCell`, 0..3 along row 3). */
function fuseWindowMaterial(original: Material, atlas: CanvasTexture | null): Material {
  const material = (original as MeshStandardMaterial).clone();
  material.map = atlas;
  material.color.set("#ffffff");
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aCell;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\n#ifdef USE_MAP\n  vMapUv.x += aCell * 0.25;\n#endif");
  };
  material.customProgramCacheKey = () => "p01-fuse-window";
  return material;
}

const LAMP_COLOR: Readonly<Record<LampLook, string>> = { dark: "#3b2c1c", lit: "#ffb43c", braked: "#ff4a2a" };

function useAtlas(input: AtlasInput): CanvasTexture | null {
  const texture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = ATLAS_SIZE;
    const map = new CanvasTexture(canvas);
    map.flipY = false; // glTF UVs (origin top left)
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }, []);
  const key = atlasKey(input);
  useLayoutEffect(() => {
    const canvas = texture?.image as HTMLCanvasElement | undefined;
    const context = canvas?.getContext("2d");
    if (!texture || !context) return;
    drawAtlas(context, input);
    texture.needsUpdate = true;
    // `key` captures `input`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texture, key]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

// ---------------------------------------------------------------------------------------------
// View
// ---------------------------------------------------------------------------------------------

export default function FuseBoxWorldView(props: WorldPuzzleViewProps) {
  const { state, dispatch, stateRef, caption } = usePuzzleMachine(fuseBoxLogic, props, {
    intro: "Six glass fuses, five knife switches, two risers. Close every circuit without blowing a fuse.",
  });
  const model = useWorldModel();
  useWorldInput((input) => {
    // Read the live state: two inputs can land before a re-render.
    for (const action of toActions(stateRef.current, input)) dispatch(action);
  });
  useWorldStatus({ controls: describe(state), caption: caption.text, solved: state.status === "solved" });
  usePartPoses(model, poses(state), 0.07);

  const atlas = useAtlas(atlasInput(state));
  const root = model.root as Object3D;

  // Labels: dials, plates and tags take the atlas.
  useLayoutEffect(() => {
    const labels = findMesh(root, "board_labels");
    const material = labels?.material as MeshStandardMaterial | undefined;
    if (!material || !atlas) return;
    material.map = atlas;
    material.color.set("#ffffff");
    material.needsUpdate = true;
  }, [root, atlas]);

  const fuses = useNodeInstances(
    root,
    model.parts.get("fuse") as Object3D | undefined,
    SOCKET_IDS.map((socket) => model.parts.get(socketControlId(socket)) as Object3D | undefined),
    (index, original) => (index === 1 ? fuseWindowMaterial(original, atlas) : original),
  );
  useNodeInstances(
    root,
    model.parts.get("blade") as Object3D | undefined,
    LOAD_IDS.map((load) => model.parts.get(bladeControlId(load)) as Object3D | undefined),
  );
  const lampSeats = useMemo(() => LOAD_IDS.map((load) => root.getObjectByName(`SEAT_lamp_${load}`)), [root]);
  const lamps = useNodeInstances(root, model.parts.get("lamp") as Object3D | undefined, lampSeats, (_, original) => {
    const basic = new MeshBasicMaterial({ color: "#ffffff", toneMapped: false });
    basic.name = original.name;
    return basic;
  });

  // Fuse windows: rating cell per instance, soot when blown.
  const looks = fuseLooks(state);
  const lookKey = JSON.stringify(looks);
  useLayoutEffect(() => {
    const windows = fuses.meshes[1];
    if (!windows) return;
    const cells = new Float32Array(looks.map((look) => look.cell));
    const existing = windows.geometry.getAttribute("aCell");
    // The geometry is shared with the hidden source, so the per-instance attribute lives on it.
    if (existing && existing.count === cells.length) {
      (existing.array as Float32Array).set(cells);
      existing.needsUpdate = true;
    } else {
      windows.geometry.setAttribute("aCell", new InstancedBufferAttribute(cells, 1));
    }
    setInstanceColors(windows, looks.map((look) => (look.blown ? "#2a2522" : "#ffffff")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fuses, lookKey]);

  // Tag lamps: lit amber when energised; the motor's lamp flickers red while its brake drags.
  const lampState = lampLooks(state);
  const lampKey = lampState.join(",");
  const flicker = useRef(0);
  useLayoutEffect(() => {
    setInstanceColors(lamps.meshes[0], lampState.map((look) => LAMP_COLOR[look]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lamps, lampKey]);
  useFrame((frame) => {
    // Reduce motion: the braked lamp holds a steady red instead of flickering.
    if (!lampState.includes("braked") || settingsStore.getState().reduceMotion) return;
    const on = Math.floor(frame.clock.elapsedTime * 3) % 2 === 0;
    if (on === (flicker.current === 1)) return;
    flicker.current = on ? 1 : 0;
    setInstanceColors(lamps.meshes[0], lampState.map((look) => LAMP_COLOR[look === "braked" ? (on ? "braked" : "dark") : look]));
  });

  // A spark where a fuse blows.
  const [spark, setSpark] = useState<{ count: number; at: Vec3 }>({ count: 0, at: [0, 0, 0] });
  const seenBlown = useRef(state.blown);
  useEffect(() => {
    const fresh = state.blown.find((fuse) => !seenBlown.current.includes(fuse));
    seenBlown.current = state.blown;
    if (!fresh) return;
    const socket = SOCKET_IDS.find((id) => state.sockets[id] === fresh);
    const seat = socket ? model.parts.get(socketControlId(socket)) : undefined;
    if (!seat) return;
    const p = seat.position;
    setSpark((previous) => ({ count: previous.count + 1, at: [p.x, p.y, p.z + 0.03] }));
  }, [state.blown, state.sockets, model.parts]);

  return createPortal(<SparkSprite position={spark.at} trigger={spark.count} size={0.16} durationMs={320} />, root);
}
