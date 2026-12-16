import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { WatchLog, WATCH_RULE } from "../WatchLog.js";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkWorldModel } from "../../../../../scripts/verify-puzzle-models.js";
import { PUZZLE_PRESENTATION } from "../../../presentation/presentation-data.js";
import { inspectGlb, readGlbJson } from "../../../world/glb.js";
import { beginDrag, moveDrag, wheelSteps } from "../../../world/input.js";
import { mountFromAnchor } from "../../../world/mount.js";
import { glbVisibleBounds, hostFramedView, hitProjectionReport, type HitBox } from "../../../world/projection.js";
import { worldViewEntry } from "../../../world/registry.js";
import { replayModelInputs } from "../../../world/testing.js";
import type { WorldInput } from "../../../world/types.js";
import { initialSafe, rotateSafe, seatSafe, type SafeState } from "../model.js";
import {
  applyCommand,
  applyInput,
  describe as describeState,
  doorPose,
  feedbackFor,
  poses,
  solutionInputs,
  toCommands,
} from "./index.js";
import { DETENT_DEGREES, PUZZLE21_HITS, PUZZLE21_MODEL_FILE, manifest } from "./manifest.js";

/**
 * Brief B2 (docs/12 section 5.4): puzzle 21's world view. B1 replays the three-stage solution
 * through the view's own input mapping into model.ts; B2 and B3 check the model; B4 the 44 px
 * touch rule at the tier A framing on a 390 x 844 screen.
 */

const modelBytes = () => new Uint8Array(readFileSync(join(process.cwd(), PUZZLE21_MODEL_FILE)));
const dial = manifest.controls.find((control) => control.id === "dial")!;
const lever = manifest.controls.find((control) => control.id === "lever")!;

describe("puzzle 21 world view: check B1 (model.ts replayed through the view)", () => {
  it("opens the safe from initialSafe() through the view's input mapping", () => {
    const inputs = solutionInputs();
    const state = replayModelInputs(initialSafe(), applyInput, inputs);
    expect(state.stage).toBe(3);
    expect(state.message).toBe("The lock releases.");
    // Left 21 to 3, right 7 to 10, left 12 to 22: 40 detents and three pulls.
    expect(inputs.filter((input) => input.controlId === "dial")).toHaveLength(40);
    expect(inputs.filter((input) => input.controlId === "lever")).toHaveLength(3);
    for (const input of inputs) expect(manifest.controls.map((control) => control.id)).toContain(input.controlId);
  });

  it("matches calling rotateSafe and seatSafe directly, step for step", () => {
    let viaView = initialSafe();
    let direct = initialSafe();
    for (const input of solutionInputs()) {
      viaView = applyInput(viaView, input);
      direct = input.controlId === "dial" ? rotateSafe(direct, input.kind === "step" ? input.delta : -1) : seatSafe(direct);
      expect(viaView).toEqual(direct);
    }
  });

  it("only ever turns or seats, for every input on every control", () => {
    const states: SafeState[] = [initialSafe(), rotateSafe(initialSafe(), 1), { ...initialSafe(), stage: 2, dial: 9, direction: 1, travel: 3 }];
    for (const state of states) {
      for (const control of manifest.controls) {
        for (const source of ["pointer", "touch", "keyboard", "gamepad", "wheel"] as const) {
          const inputs: WorldInput[] = [
            { kind: "activate", controlId: control.id, source },
            { kind: "activate", controlId: control.id, source, at: { u: 0.8, v: 0 } },
            { kind: "activate", controlId: control.id, source, at: { u: -0.8, v: 0 } },
            { kind: "step", controlId: control.id, delta: 1, source },
            { kind: "step", controlId: control.id, delta: -1, source },
          ];
          for (const input of inputs) {
            for (const command of toCommands(state, input)) expect(["turn", "seat"]).toContain(command.kind);
          }
        }
      }
    }
    expect(toCommands(initialSafe(), { kind: "activate", controlId: "door", source: "pointer" })).toEqual([]);
  });

  it("maps every device to exactly one detent per step, clockwise to starboard", () => {
    const start = initialSafe();
    for (const source of ["pointer", "touch", "keyboard", "gamepad", "wheel"] as const) {
      expect(toCommands(start, { kind: "step", controlId: "dial", delta: 1, source })).toEqual([{ kind: "turn", direction: 1 }]);
      expect(toCommands(start, { kind: "step", controlId: "dial", delta: -1, source })).toEqual([{ kind: "turn", direction: -1 }]);
    }
    // Taps: the right side of the dial turns it right, the left side left, the hub repeats the last way (port first).
    expect(toCommands(start, { kind: "activate", controlId: "dial", source: "touch", at: { u: 0.7, v: 0 } })).toEqual([{ kind: "turn", direction: 1 }]);
    expect(toCommands(start, { kind: "activate", controlId: "dial", source: "touch", at: { u: -0.7, v: 0 } })).toEqual([{ kind: "turn", direction: -1 }]);
    expect(toCommands(start, { kind: "activate", controlId: "dial", source: "gamepad" })).toEqual([{ kind: "turn", direction: -1 }]);
    expect(toCommands(rotateSafe(start, 1), { kind: "activate", controlId: "dial", source: "keyboard" })).toEqual([{ kind: "turn", direction: 1 }]);
    // Lever: pull or press seats; pushing it up does nothing; nothing moves once open.
    expect(toCommands(start, { kind: "step", controlId: "lever", delta: 1, source: "wheel" })).toEqual([{ kind: "seat" }]);
    expect(toCommands(start, { kind: "step", controlId: "lever", delta: -1, source: "gamepad" })).toEqual([]);
    const open = replayModelInputs(initialSafe(), applyInput, solutionInputs());
    expect(toCommands(open, { kind: "step", controlId: "dial", delta: 1, source: "pointer" })).toEqual([]);
  });

  it("accepts a fresh lever press immediately and coalesces repeated drag detents", () => {
    const pull = { kind: "step", controlId: "lever", source: "touch", delta: 1 } as const;
    const press = { kind: "activate", controlId: "lever", source: "gamepad" } as const;
    const seated = seatSafe({ ...initialSafe(), dial: 3, direction: -1, travel: 21 });
    expect(seated.stage).toBe(1);
    expect(toCommands(seated, pull, 1)).toEqual([]);
    expect(toCommands(seated, press, 1)).toEqual([{ kind: "seat" }]);
    expect(toCommands(rotateSafe(seated, 1), pull, 1)).toEqual([{ kind: "seat" }]);
  });

  it("a drag around the dial gives one step per 15 degrees, a wheel one step per notch", () => {
    expect(DETENT_DEGREES).toBe(15);
    const centre = { x: 200, y: 400 };
    let track = beginDrag(dial, "touch", centre.x + 60, centre.y, centre);
    const steps: WorldInput[] = [];
    // A quarter turn clockwise on screen (y grows downward), in 3 degree moves: 6 detents.
    for (let degrees = 3; degrees <= 90; degrees += 3) {
      const a = (degrees * Math.PI) / 180;
      const moved = moveDrag(track, centre.x + 60 * Math.cos(a), centre.y + 60 * Math.sin(a));
      track = moved.track;
      steps.push(...moved.inputs);
    }
    expect(steps).toHaveLength(6);
    expect(steps.every((input) => input.kind === "step" && input.delta === 1)).toBe(true);
    const state = steps.reduce(applyInput, initialSafe());
    expect(state.dial).toBe(6);
    // Back the other way 45 degrees: 3 detents port.
    const back: WorldInput[] = [];
    for (let degrees = 87; degrees >= 45; degrees -= 3) {
      const a = (degrees * Math.PI) / 180;
      const moved = moveDrag(track, centre.x + 60 * Math.cos(a), centre.y + 60 * Math.sin(a));
      track = moved.track;
      back.push(...moved.inputs);
    }
    expect(back.map((input) => (input.kind === "step" ? input.delta : 0))).toEqual([-1, -1, -1]);
    const wheel = wheelSteps(dial, 0, 120);
    expect(wheel.inputs).toHaveLength(3);
    expect(wheel.inputs.reduce(applyInput, initialSafe()).dial).toBe(3);
  });

  it("one lever pull is one seat; a drag down the lever is a pull", () => {
    let track = beginDrag(lever, "pointer", 300, 500, { x: 300, y: 500 });
    const moved = moveDrag(track, 300, 540);
    track = moved.track;
    expect(moved.inputs).toEqual([{ kind: "step", controlId: "lever", delta: 1, source: "pointer" }]);
    expect(toCommands(initialSafe(), moved.inputs[0]!)).toEqual([{ kind: "seat" }]);
  });

  it("feedback: a tumbler click per detent, a clunk per good seat, a rattle on a slip, the unlock on release", () => {
    const start = initialSafe();
    const turned = rotateSafe(start, -1);
    expect(feedbackFor(start, turned, { kind: "turn", direction: -1 })).toEqual({ cue: "sfx_safe_tumbler_click", rumble: "brass_tumbler_click" });
    const slip = seatSafe(turned);
    expect(slip.stage).toBe(0);
    expect(feedbackFor(turned, slip, { kind: "seat" })?.cue).toBe("sfx_locked_latch_rattle");
    const atThree = { ...initialSafe(), dial: 3, direction: -1, travel: 21 };
    expect(feedbackFor(atThree, seatSafe(atThree), { kind: "seat" })?.cue).toBe("sfx_knife_switch_clunk");
    const last = { ...initialSafe(), stage: 2, dial: 22, direction: -1, travel: 12 };
    expect(feedbackFor(last, seatSafe(last), { kind: "seat" })?.cue).toBe("sfx_brass_key_unlock");
    const open = seatSafe(last);
    expect(feedbackFor(open, applyCommand(open, { kind: "turn", direction: 1 }), { kind: "turn", direction: 1 })).toBeNull();
  });

  it("poses every part from state: dial clockwise per number, pins drop as stages seat, door swings open", () => {
    const rest = poses(initialSafe(), { leverDown: false, doorOpen: false });
    expect(Object.keys(rest).sort()).toEqual(["dial", "lever", "pin_1", "pin_2", "pin_3"]);
    expect(rest.dial?.rotation?.[2]).toBeCloseTo(0);
    // Dial at 1: one detent clockwise as seen, a negative turn about the face normal (+Z).
    const one = poses(rotateSafe(initialSafe(), 1), { leverDown: false, doorOpen: false });
    const angle = one.dial!.rotation![2];
    expect(Math.cos(angle)).toBeCloseTo(Math.cos(-Math.PI / 12));
    expect(Math.sin(angle)).toBeCloseTo(Math.sin(-Math.PI / 12));
    const two = poses({ ...initialSafe(), stage: 2 }, { leverDown: true, doorOpen: false });
    expect(two.pin_1?.offset?.[1]).toBeLessThan(0);
    expect(two.pin_2?.offset?.[1]).toBeLessThan(0);
    expect(two.pin_3?.offset?.[1]).toBe(0);
    expect(two.lever?.rotation?.[2]).toBeLessThan(0);
    expect(doorPose({ leverDown: false, doorOpen: true }).door?.rotation?.[1]).toBeCloseTo((-70 * Math.PI) / 180);
    expect(doorPose({ leverDown: false, doorOpen: false }).door?.rotation?.[1]).toBe(0);
    for (const id of manifest.displayParts ?? []) {
      expect({ ...rest, ...doorPose({ leverDown: false, doorOpen: false }) }).toHaveProperty(id);
    }
  });

  it("describes both controls for the strip and screen readers", () => {
    expect(describeState(initialSafe())).toEqual({ dial: "At 0. 0 of 3 tumblers seated.", lever: "Pull to seat tumbler 1." });
    expect(describeState(rotateSafe(initialSafe(), -1)).dial).toBe("At 23, last turned port (left). 0 of 3 tumblers seated.");
  });
});

/** Model-space bounds of each HIT_ node (root-level, translation only) read from the GLB. */
function hitBoxesFromModel(bytes: Uint8Array): HitBox[] {
  const json = readGlbJson(bytes) as unknown as {
    nodes: { name?: string; mesh?: number; translation?: number[]; rotation?: number[]; scale?: number[]; children?: number[] }[];
    meshes: { primitives: { attributes: Record<string, number> }[] }[];
    accessors: { min?: number[]; max?: number[] }[];
    scenes: { nodes: number[] }[];
  };
  const roots = new Set(json.scenes[0]!.nodes);
  return json.nodes
    .map((node, index) => ({ node, index }))
    .filter(({ node }) => node.name?.startsWith("HIT_"))
    .map(({ node, index }) => {
      expect(roots.has(index), `${node.name} is a root node`).toBe(true);
      expect(node.rotation ?? [0, 0, 0, 1]).toEqual([0, 0, 0, 1]);
      const accessor = json.accessors[json.meshes[node.mesh!]!.primitives[0]!.attributes.POSITION!]!;
      const t = node.translation ?? [0, 0, 0];
      const add = (v: number[]) => v.map((value, i) => value + t[i]!) as unknown as readonly [number, number, number];
      return { id: node.name!.slice(4), min: add(accessor.min!), max: add(accessor.max!) };
    });
}

describe("puzzle 21 world view: model checks B2 and B3", () => {
  it("is registered with this manifest", () => {
    expect(worldViewEntry("puzzle_21_clipper_ship_safe")?.manifest).toBe(manifest);
  });

  it.each(["amateur", "master"] as const)("offers the panel watch entries and the correct %s aid in the room", (mode) => {
    const reference = worldViewEntry(manifest.puzzleId)?.reference;
    if (!reference) throw Error("Missing world watch log");
    const world = renderToStaticMarkup(createElement(reference.Content, { mode }));
    const panel = renderToStaticMarkup(createElement(WatchLog, { mode }));
    expect(world).toContain(panel);
    expect(world).toContain(WATCH_RULE);
    expect(panel).toContain("1851 watch log");
    expect(panel).toContain("6 bells of the Middle watch");
    expect(panel.includes("<table>")).toBe(mode === "amateur");
    expect(panel.includes("Standing orders")).toBe(mode === "master");
  });

  it("keeps the controls readable without scene lighting and maps the fixed hour window onto the door", () => {
    const gltf = readGlbJson(modelBytes()) as unknown as {
      nodes: { name: string; mesh: number }[];
      meshes: { primitives: { material: number; attributes: Record<string, number> }[] }[];
      materials: { extensions?: Record<string, unknown>; emissiveFactor?: number[] }[];
    };
    const surface = (part: string) => {
      const mesh = gltf.nodes.find(node => node.name === "PART_" + part)!.mesh;
      return gltf.meshes[mesh]!.primitives[0]!;
    };
    for (const part of ["dial", "lever", "pin_1", "pin_2", "pin_3"]) {
      const primitive = surface(part);
      expect(primitive.attributes.COLOR_0).toBeDefined();
      expect(gltf.materials[primitive.material]!.extensions).toHaveProperty("KHR_materials_unlit");
    }
    expect(surface("door").attributes.TEXCOORD_0).toBeDefined();
    expect(gltf.materials[surface("door").material]!.emissiveFactor?.every(channel => channel > 0)).toBe(true);
  });

  it("passes B2 and B3 within 6k triangles and no lights", () => {
    const result = checkWorldModel(manifest, modelBytes(), PUZZLE21_MODEL_FILE);
    expect(result.errors).toEqual([]);
    expect(result.triangles).toBeLessThanOrEqual(6000);
    expect(result.drawCalls).toBeLessThanOrEqual(manifest.budget.drawCalls);
    expect(inspectGlb(modelBytes()).lights).toEqual([]);
    const names = inspectGlb(modelBytes()).nodes.map((node) => node.name);
    for (const id of ["dial", "lever", "pin_1", "pin_2", "pin_3", "door"]) expect(names).toContain(`PART_${id}`);
    for (const id of ["dial", "lever"]) expect(names).toContain(`HIT_${id}`);
  });

  it("the dial, lever and pins hang off the door, so they swing with it", () => {
    const nodes = inspectGlb(modelBytes()).nodes;
    for (const id of ["dial", "lever", "pin_1", "pin_2", "pin_3"]) {
      expect(nodes.find((node) => node.name === `PART_${id}`)?.path).toContain("PART_door");
    }
  });

  it("the model's pick boxes are the manifest's", () => {
    const fromModel = hitBoxesFromModel(modelBytes());
    expect(fromModel.map((hit) => hit.id).sort()).toEqual(["dial", "lever"]);
    for (const hit of PUZZLE21_HITS) {
      const found = fromModel.find((entry) => entry.id === hit.id)!;
      for (let i = 0; i < 3; i += 1) {
        expect(found.min[i]).toBeCloseTo(hit.min[i]!, 4);
        expect(found.max[i]).toBeCloseTo(hit.max[i]!, 4);
      }
    }
  });
});

describe("puzzle 21 world view: check B4 (44 px touch targets at 390 x 844)", () => {
  const anchor = PUZZLE_PRESENTATION.puzzle_21_clipper_ship_safe!.anchors[0]!;
  // Hotspot hotspot_3d_puzzle_clipper_ship_safe in level space (docs/qa/phase5-tier-a/plan-report.json).
  const mount = mountFromAnchor({ hotspotId: anchor.hotspotId, focus: [24.85, 2.15, -15], faceNormal: anchor.faceNormal! }, [23.178, 2.15, -15]);

  it("at the opening whole-safe framing every HIT_ is on screen above the strip and at least 44 CSS px", () => {
    const bounds = glbVisibleBounds(modelBytes())!;
    const view = hostFramedView(mount, bounds, { mountOffset: manifest.mountOffset! });
    const report = hitProjectionReport({ mount, manifest, hits: hitBoxesFromModel(modelBytes()), view, insets: view.insets });
    expect(report.map((entry) => entry.id).sort()).toEqual(["dial", "lever"]);
    for (const entry of report) {
      expect(entry.frame).toBe("main");
      expect(Math.min(entry.widthPx, entry.heightPx), entry.id).toBeGreaterThanOrEqual(44);
      expect(entry.pass).toBe(true);
      expect(entry.onScreen, `${entry.id} on screen`).toBe(true);
    }
  });

  it("the closer dial-and-lever view holds both controls on screen at well over 44 px", () => {
    const bounds = glbVisibleBounds(modelBytes())!;
    const view = hostFramedView(mount, bounds, { mountOffset: manifest.mountOffset! });
    const closer = {
      ...manifest,
      controls: manifest.controls.map((control) => ({ ...control, subFrame: "dial_and_lever" })),
    };
    const report = hitProjectionReport({ mount, manifest: closer, hits: hitBoxesFromModel(modelBytes()), view, insets: view.insets });
    for (const entry of report) {
      expect(entry.frame).toBe("dial_and_lever");
      expect(Math.min(entry.widthPx, entry.heightPx), entry.id).toBeGreaterThanOrEqual(80);
      expect(entry.onScreen, `${entry.id} on screen`).toBe(true);
    }
  });
});
