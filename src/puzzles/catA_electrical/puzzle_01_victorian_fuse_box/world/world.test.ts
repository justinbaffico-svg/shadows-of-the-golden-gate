import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkWorldModel } from "../../../../../scripts/verify-puzzle-models.js";
import { inspectGlb, readGlbJson } from "../../../world/glb.js";
import { mountFromAnchor } from "../../../world/mount.js";
import { B4_VIEWPORT, framedView, glbVisibleBounds, hitProjectionReport, hostFramedView, type HitBox } from "../../../world/projection.js";
import { worldViewEntry } from "../../../world/registry.js";
import { actionTypesOf, replayThroughView } from "../../../world/testing.js";
import type { Vec3, WorldInput, WorldInputSource } from "../../../world/types.js";
import { boundsRadiusFor, resolveAnchor } from "../../../presentation/inspection-meta.js";
import { PUZZLE_PRESENTATION } from "../../../presentation/presentation-data.js";
import { LOAD_IDS, SOCKET_IDS, fuseBoxLogic, type FuseBoxAction, type FuseBoxState, type Throw } from "../logic.js";
import { FUSE_BOX_MODEL_FILE, bladeControlId, fuseBoxManifest, socketControlId } from "./manifest.js";
import { describe as describeState, fuseLooks, inputsFor, lampLooks, poses, toActions } from "./index.js";

/**
 * Puzzle 01 world view: checks B1 (rules through the view), B2 and B3 (model), B4 (44 px at
 * 390 x 844) and the "every panel action from every device" rule of Brief B1, with no WebGL.
 */

const LOGIC_ACTION_TYPES = ["tap_socket", "cycle_fuse", "throw"];
const MODES = ["amateur", "master"] as const;
const model = () => new Uint8Array(readFileSync(join(process.cwd(), FUSE_BOX_MODEL_FILE)));

function reduceAll(state: FuseBoxState, actions: readonly FuseBoxAction[]): FuseBoxState {
  return actions.reduce((current, action) => fuseBoxLogic.reduce(current, action), state);
}

describe("puzzle 01 world view: check B1", () => {
  for (const mode of MODES) {
    it(`replays the canonical solution through the view's input mapping to solved (${mode})`, () => {
      const result = replayThroughView({ logic: fuseBoxLogic, mode, manifest: fuseBoxManifest, inputsFor, toActions });
      expect(result.state.status).toBe("solved");
      expect(result.unknownControls).toEqual([]);
      expect([...actionTypesOf(result.dispatched)].every((type) => LOGIC_ACTION_TYPES.includes(type))).toBe(true);
      // Every solution action came out exactly once, in order.
      expect(result.dispatched).toEqual(fuseBoxLogic.solution!(mode));
    });
  }

  it("never produces an action type the logic does not define, for any input on any control", () => {
    const start = fuseBoxLogic.create("amateur");
    const states = [
      start,
      reduceAll(start, [{ type: "tap_socket", socket: "rack_1" }]),
      reduceAll(start, [{ type: "throw", load: "motor", to: "a" }, { type: "throw", load: "sconces", to: "b" }]),
    ];
    const produced: FuseBoxAction[] = [];
    for (const state of states) {
      for (const control of fuseBoxManifest.controls) {
        for (const source of ["pointer", "touch", "keyboard", "gamepad", "wheel"] as const) {
          for (const at of [undefined, { u: 0, v: 0.8 }, { u: 0, v: -0.8 }, { u: 0, v: 0 }]) {
            produced.push(...toActions(state, { kind: "activate", controlId: control.id, source, ...(at ? { at } : {}) }));
          }
          for (const delta of [-1, 1] as const) produced.push(...toActions(state, { kind: "step", controlId: control.id, delta, source }));
        }
      }
      produced.push(...toActions(state, { kind: "activate", controlId: "not_a_control", source: "pointer" }));
    }
    expect(produced.length).toBeGreaterThan(0);
    for (const type of actionTypesOf(produced)) expect(LOGIC_ACTION_TYPES).toContain(type);
  });
});

describe("puzzle 01 world view: every panel action from every device (Brief B1 item 3)", () => {
  // What each device can send to a control (the host turns gestures and buttons into these).
  const DEVICE_INPUTS: Record<string, (controlId: string) => WorldInput[]> = {
    mouse: (controlId) => {
      const source: WorldInputSource = "pointer";
      const control = fuseBoxManifest.controls.find((entry) => entry.id === controlId)!;
      const inputs: WorldInput[] = [
        { kind: "activate", controlId, source, at: { u: 0, v: 0.6 } },
        { kind: "activate", controlId, source, at: { u: 0, v: -0.6 } },
        { kind: "activate", controlId, source, at: { u: 0, v: 0 } },
      ];
      if (control.drag.kind !== "press") {
        for (const delta of [-1, 1] as const) inputs.push({ kind: "step", controlId, delta, source }, { kind: "step", controlId, delta, source: "wheel" });
      }
      return inputs;
    },
    touch: (controlId) => {
      const source: WorldInputSource = "touch";
      const control = fuseBoxManifest.controls.find((entry) => entry.id === controlId)!;
      const inputs: WorldInput[] = [
        { kind: "activate", controlId, source, at: { u: 0, v: 0.6 } },
        { kind: "activate", controlId, source, at: { u: 0, v: -0.6 } },
      ];
      if (control.drag.kind !== "press") for (const delta of [-1, 1] as const) inputs.push({ kind: "step", controlId, delta, source });
      return inputs;
    },
    // The strip sends Enter / Space / Cross as activate (no `at`) and [ ] / L1 R1 as step, only on
    // rotary and linear controls.
    keyboard: (controlId) => keyOrPad(controlId, "keyboard"),
    dualsense: (controlId) => keyOrPad(controlId, "gamepad"),
  };
  function keyOrPad(controlId: string, source: WorldInputSource): WorldInput[] {
    const control = fuseBoxManifest.controls.find((entry) => entry.id === controlId)!;
    const inputs: WorldInput[] = [{ kind: "activate", controlId, source }];
    if (control.drag.kind !== "press") for (const delta of [-1, 1] as const) inputs.push({ kind: "step", controlId, delta, source });
    return inputs;
  }

  /** Everything the DOM panel can dispatch from `state` (index.tsx: socket buttons, useRotate, switch handlers). */
  function panelActions(state: FuseBoxState): FuseBoxAction[] {
    const actions: FuseBoxAction[] = SOCKET_IDS.map((socket) => ({ type: "tap_socket", socket }));
    for (const socket of ["riser_a", "riser_b"] as const) {
      for (const direction of [-1, 1] as const) actions.push({ type: "cycle_fuse", socket, direction });
    }
    for (const load of LOAD_IDS) {
      for (const to of ["a", "off", "b"] as const) if (to !== state.throws[load]) actions.push({ type: "throw", load, to });
    }
    return actions;
  }

  /** Actions reachable from `state` by a single input on the action's own control. */
  function reachable(state: FuseBoxState, device: (controlId: string) => WorldInput[], action: FuseBoxAction): boolean {
    const controlId = action.type === "throw" ? bladeControlId(action.load) : socketControlId(action.socket);
    return device(controlId).some((input) => JSON.stringify(toActions(state, input)) === JSON.stringify([action]));
  }

  const start = fuseBoxLogic.create("amateur");
  const states: FuseBoxState[] = [
    start,
    reduceAll(start, LOAD_IDS.map((load) => ({ type: "throw", load, to: "a" as Throw }))),
    reduceAll(start, [{ type: "throw", load: "sconces", to: "b" }, { type: "throw", load: "hall", to: "b" }]),
  ];
  for (const [name, device] of Object.entries(DEVICE_INPUTS)) {
    it(`${name}: every panel action is one input away`, () => {
      for (const state of states) {
        for (const action of panelActions(state)) {
          // A throw that skips the middle (A straight to B) is two notches on every device except Cross / Enter, which cycles.
          const skips = action.type === "throw" && action.to !== "off" && state.throws[action.load] !== "off";
          if (skips && name !== "keyboard" && name !== "dualsense") {
            const middle = reduceAll(state, [{ type: "throw", load: action.load, to: "off" }]);
            expect(reachable(middle, device, action), `${name} ${JSON.stringify(action)} via off`).toBe(true);
            continue;
          }
          if (skips) {
            // Cross cycles A -> B directly; B -> A goes B -> open -> A.
            const ok = reachable(state, device, action) || reachable(reduceAll(state, [{ type: "throw", load: action.load, to: "off" }]), device, action);
            expect(ok, `${name} ${JSON.stringify(action)}`).toBe(true);
            continue;
          }
          expect(reachable(state, device, action), `${name} ${JSON.stringify(action)}`).toBe(true);
        }
      }
    });
  }

  it("switch conventions: upper half toward Riser A as the panel; every step +1 (drag down, wheel, R1, ]) toward Riser B", () => {
    const motor = bladeControlId("motor");
    expect(toActions(start, { kind: "activate", controlId: motor, source: "pointer", at: { u: 0, v: 0.5 } })).toEqual([{ type: "throw", load: "motor", to: "a" }]);
    expect(toActions(start, { kind: "activate", controlId: motor, source: "touch", at: { u: 0, v: -0.5 } })).toEqual([{ type: "throw", load: "motor", to: "b" }]);
    expect(toActions(start, { kind: "activate", controlId: motor, source: "gamepad" })).toEqual([{ type: "throw", load: "motor", to: "a" }]);
    for (const source of ["gamepad", "keyboard", "touch", "pointer", "wheel"] as const) {
      expect(toActions(start, { kind: "step", controlId: motor, delta: 1, source })).toEqual([{ type: "throw", load: "motor", to: "b" }]);
      expect(toActions(start, { kind: "step", controlId: motor, delta: -1, source })).toEqual([{ type: "throw", load: "motor", to: "a" }]);
    }
    expect(toActions(start, { kind: "step", controlId: motor, delta: 1, source: "touch" })).toEqual([{ type: "throw", load: "motor", to: "b" }]);
    expect(toActions(start, { kind: "step", controlId: socketControlId("rack_2"), delta: 1, source: "wheel" })).toEqual([]);
    expect(toActions(start, { kind: "step", controlId: socketControlId("riser_b"), delta: -1, source: "touch" })).toEqual([
      { type: "cycle_fuse", socket: "riser_b", direction: -1 },
    ]);
  });
});

describe("puzzle 01 world view: state to the model", () => {
  it("poses every control and display part, and describes every control", () => {
    const start = fuseBoxLogic.create("amateur");
    const posed = poses(start);
    expect(Object.keys(posed).sort()).toEqual(
      [...fuseBoxManifest.controls.map((control) => control.id), "needle_a", "needle_b"].sort(),
    );
    expect(Object.keys(describeState(start)).sort()).toEqual(fuseBoxManifest.controls.map((control) => control.id).sort());
    const lifted = poses(reduceAll(start, [{ type: "tap_socket", socket: "rack_3" }]));
    expect(lifted[socketControlId("rack_3")]?.offset?.[2]).toBeGreaterThan(0.03);
    // Riser A tips the blade's free end up (+Y): a negative turn about the hinge's X axis.
    const thrown = poses(reduceAll(start, [{ type: "throw", load: "hall", to: "a" }]));
    expect(thrown[bladeControlId("hall")]?.rotation?.[0]).toBeLessThan(-1.2);
  });

  it("reads the ammeters on Amateur only, blackens a blown fuse and lights energised tags", () => {
    const overload = (mode: "amateur" | "master") =>
      reduceAll(fuseBoxLogic.create(mode), [
        { type: "throw", load: "sconces", to: "a" },
        { type: "throw", load: "chandelier", to: "a" },
        { type: "throw", load: "hall", to: "b" },
      ]);
    const amateur = overload("amateur");
    const master = overload("master");
    expect(amateur.blown).toEqual(["f10a"]);
    expect(poses(master).needle_a).toEqual(poses(fuseBoxLogic.create("master")).needle_a);
    expect(poses(amateur).needle_b).not.toEqual(poses(fuseBoxLogic.create("amateur")).needle_b);
    expect(fuseLooks(amateur)[0]).toEqual({ cell: 0, blown: true });
    expect(lampLooks(amateur)).toEqual(["dark", "dark", "dark", "dark", "lit"]);
    const solved = replayThroughView({ logic: fuseBoxLogic, mode: "master", manifest: fuseBoxManifest, inputsFor, toActions }).state;
    expect(lampLooks(solved)).toEqual(["lit", "lit", "lit", "lit", "lit"]);
  });
});

/** `HIT_` boxes read back from the committed model (node translation plus POSITION bounds). */
function hitBoxes(bytes: Uint8Array): HitBox[] {
  const json = readGlbJson(bytes) as ReturnType<typeof readGlbJson> & {
    nodes: { name?: string; mesh?: number; translation?: number[] }[];
    accessors: { min?: number[]; max?: number[] }[];
  };
  const boxes: HitBox[] = [];
  for (const node of json.nodes) {
    if (!node.name?.startsWith("HIT_") || node.mesh === undefined) continue;
    const accessor = json.accessors[json.meshes![node.mesh]!.primitives[0]!.attributes.POSITION!]!;
    const t = node.translation ?? [0, 0, 0];
    boxes.push({
      id: node.name.slice(4),
      min: accessor.min!.map((value, axis) => value + t[axis]!) as unknown as Vec3,
      max: accessor.max!.map((value, axis) => value + t[axis]!) as unknown as Vec3,
    });
  }
  return boxes;
}

describe("puzzle 01 world view: checks B2, B3 and B4", () => {
  it("is registered, and the model passes B2 and B3 within the docs/12 ceiling (9k triangles, 14 draws)", () => {
    expect(worldViewEntry("puzzle_01_victorian_fuse_box")?.manifest).toBe(fuseBoxManifest);
    const result = checkWorldModel(fuseBoxManifest, model(), FUSE_BOX_MODEL_FILE);
    expect(result.errors).toEqual([]);
    expect(result.triangles).toBeLessThanOrEqual(9000);
    expect(result.drawCalls).toBeLessThanOrEqual(14);
    expect(inspectGlb(model()).lights).toEqual([]);
  });

  it("at the opening whole-box framing every HIT_ is on screen above the strip on a 390 x 844 phone", () => {
    const anchor = PUZZLE_PRESENTATION.puzzle_01_victorian_fuse_box.anchors[0]!;
    const resolved = resolveAnchor("puzzle_01_victorian_fuse_box", anchor, { position: [-2.14, -1.25, -2.1] });
    const mount = mountFromAnchor(resolved, [-4, -1.2, -2.1]);
    const view = hostFramedView(mount, glbVisibleBounds(model())!, { mountOffset: fuseBoxManifest.mountOffset! });
    const main = hitProjectionReport({ mount, manifest: { ...fuseBoxManifest, subFrames: [] }, hits: hitBoxes(model()), view, insets: view.insets });
    for (const entry of main) {
      expect(entry.onScreen, `${entry.id} on screen`).toBe(true);
      // Tappable at the whole framing; the sub-frames make them comfortable.
      expect(Math.min(entry.widthPx, entry.heightPx), entry.id).toBeGreaterThanOrEqual(40);
    }
  });

  it("every HIT_ is at least 44 CSS px at 390 x 844 in its sub-frame", () => {
    const anchor = PUZZLE_PRESENTATION.puzzle_01_victorian_fuse_box.anchors[0]!;
    const resolved = resolveAnchor("puzzle_01_victorian_fuse_box", anchor, { position: [-2.14, -1.25, -2.1] });
    const mount = mountFromAnchor(resolved, [-4, -1.2, -2.1]);
    const view = framedView(mount, boundsRadiusFor(anchor.faceSize), B4_VIEWPORT);
    const hits = hitBoxes(model());
    expect(hits.map((hit) => hit.id).sort()).toEqual(fuseBoxManifest.controls.map((control) => control.id).sort());
    const report = hitProjectionReport({ mount, manifest: fuseBoxManifest, hits, view });
    for (const entry of report) {
      expect(entry.frame, entry.id).not.toBe("main");
      expect(Math.min(entry.widthPx, entry.heightPx), `${entry.id} in ${entry.frame}`).toBeGreaterThanOrEqual(44);
    }
    // As the host shows the sub-frames, centred above the strip: still 44 px and on screen.
    const host = hostFramedView(mount, glbVisibleBounds(model())!, { mountOffset: fuseBoxManifest.mountOffset! });
    for (const entry of hitProjectionReport({ mount, manifest: fuseBoxManifest, hits, view: host, insets: host.insets })) {
      expect(Math.min(entry.widthPx, entry.heightPx), `${entry.id} in ${entry.frame}`).toBeGreaterThanOrEqual(44);
      expect(entry.onScreen, `${entry.id} on screen in ${entry.frame}`).toBe(true);
    }
    // At the whole-device framing they would not pass: that is why the sub-frames exist.
    const main = hitProjectionReport({ mount, manifest: { ...fuseBoxManifest, subFrames: [] }, hits, view });
    expect(main.some((entry) => !entry.pass)).toBe(true);
  });
});
