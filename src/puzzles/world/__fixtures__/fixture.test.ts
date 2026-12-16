import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkWorldModel } from "../../../../scripts/verify-puzzle-models.js";
import { inspectGlb } from "../glb.js";
import { mountFromAnchor } from "../mount.js";
import { B4_VIEWPORT, framedView, hitProjectionReport } from "../projection.js";
import { actionTypesOf, replayThroughView } from "../testing.js";
import { boundsRadiusFor } from "../../presentation/inspection-meta.js";
import { FIXTURE_ACTION_TYPES, fixtureLogic, type FixtureAction } from "./fixture-logic.js";
import { FIXTURE_FACE_SIZE, FIXTURE_MANIFEST, FIXTURE_MODEL_FILE } from "./fixture-manifest.js";
import { FIXTURE_HITS, buildFixtureModel } from "./fixture-model.js";
import { describe as describeState, inputsFor, poses, toActions } from "./fixture-view.js";

/**
 * Brief B0 definition of done 1 and 4: the fixture world view (one knife switch, one handwheel,
 * one gauge) passes checks B1 and B4 against its fixture logic, and the model check script
 * (B2, B3) passes on the fixture model. B5 is in `../host.test.tsx`.
 */

const committed = () => new Uint8Array(readFileSync(join(process.cwd(), FIXTURE_MODEL_FILE)));

describe("B0 fixture: check B1 (rules replayed through the world view)", () => {
  for (const mode of ["amateur", "master"] as const) {
    it(`reaches solved on ${mode} through the view's own input mapping`, () => {
      const result = replayThroughView({ logic: fixtureLogic, mode, manifest: FIXTURE_MANIFEST, inputsFor, toActions });
      expect(result.state.status).toBe("solved");
      expect(result.unknownControls).toEqual([]);
      for (const type of actionTypesOf(result.dispatched)) {
        expect(FIXTURE_ACTION_TYPES).toContain(type);
      }
    });
  }

  it("never produces an action type the logic does not define, for every input on every control", () => {
    const states = [fixtureLogic.create("amateur"), fixtureLogic.reduce(fixtureLogic.create("amateur"), { type: "throw", position: "a" })];
    const produced: FixtureAction[] = [];
    for (const state of states) {
      for (const control of FIXTURE_MANIFEST.controls) {
        for (const source of ["pointer", "touch", "keyboard", "gamepad", "wheel"] as const) {
          produced.push(...toActions(state, { kind: "activate", controlId: control.id, source }));
          produced.push(...toActions(state, { kind: "activate", controlId: control.id, source, at: { u: 0, v: 0.8 } }));
          produced.push(...toActions(state, { kind: "activate", controlId: control.id, source, at: { u: 0, v: -0.8 } }));
          for (const delta of [-1, 1] as const) produced.push(...toActions(state, { kind: "step", controlId: control.id, delta, source }));
        }
      }
    }
    expect(produced.length).toBeGreaterThan(0);
    for (const type of actionTypesOf(produced)) expect(FIXTURE_ACTION_TYPES).toContain(type);
  });

  it("maps a tap on the blade's upper or lower half straight to that side", () => {
    const start = fixtureLogic.create("amateur");
    expect(toActions(start, { kind: "activate", controlId: "blade", source: "touch", at: { u: 0, v: 0.6 } })).toEqual([{ type: "throw", position: "a" }]);
    expect(toActions(start, { kind: "activate", controlId: "blade", source: "touch", at: { u: 0, v: -0.6 } })).toEqual([{ type: "throw", position: "b" }]);
    expect(toActions(start, { kind: "activate", controlId: "wheel", source: "pointer" })).toEqual([]);
  });

  it("poses and describes every control and display part from state alone", () => {
    const solved = replayThroughView({ logic: fixtureLogic, mode: "amateur", manifest: FIXTURE_MANIFEST, inputsFor, toActions }).state;
    expect(Object.keys(poses(solved)).sort()).toEqual(["blade", "needle", "wheel"]);
    // Line B tips the blade's free end down: a negative turn about the hinge's X axis.
    // Solved on B: the shared knife switch tips the free end down (a positive turn about X).
    expect(poses(solved).blade?.rotation?.[0]).toBeCloseTo(0.62);
    expect(describeState(solved)).toEqual({ blade: "Line B", wheel: "40 psi" });
  });
});

describe("B0 fixture: check B4 (44 px touch targets at 390 x 844)", () => {
  it("every HIT_ projects to at least 44 CSS px at the tier A framing", () => {
    const mount = mountFromAnchor({ hotspotId: "fixture", focus: [2, 1.2, -3], faceNormal: [-1, 0, 0] }, [0, 1.6, -3]);
    const view = framedView(mount, boundsRadiusFor(FIXTURE_FACE_SIZE), B4_VIEWPORT);
    const report = hitProjectionReport({ mount, manifest: FIXTURE_MANIFEST, hits: FIXTURE_HITS, view });
    expect(report.map((entry) => entry.id)).toEqual(["blade", "wheel"]);
    for (const entry of report) {
      expect(entry.frame).toBe("main");
      expect(Math.min(entry.widthPx, entry.heightPx), entry.id).toBeGreaterThanOrEqual(44);
    }
  });

  it("judges a control in a sub-frame from that sub-frame", () => {
    const mount = mountFromAnchor({ hotspotId: "fixture", focus: [0, 1, 0], faceNormal: [0, 0, 1] }, [0, 1.6, 2]);
    const far = framedView(mount, 3);
    const tiny = [{ id: "wheel", min: [0, 0, 0], max: [0.03, 0.03, 0.01] }] as const;
    const main = hitProjectionReport({ mount, manifest: FIXTURE_MANIFEST, hits: tiny, view: far });
    expect(main[0]?.pass).toBe(false);
    const manifest = {
      ...FIXTURE_MANIFEST,
      controls: FIXTURE_MANIFEST.controls.map((control) => (control.id === "wheel" ? { ...control, subFrame: "close" } : control)),
      subFrames: [{ id: "close", label: "Close", eye: [0.015, 0.015, 0.12] as const, target: [0.015, 0.015, 0] as const }],
    };
    const close = hitProjectionReport({ mount, manifest, hits: tiny, view: far });
    expect(close[0]).toMatchObject({ frame: "close", pass: true });
  });
});

describe("B0 fixture: model checks B2 and B3 (scripts/verify-puzzle-models.ts)", () => {
  it("the committed fixture model is what the builder writes, byte for byte", () => {
    expect(Buffer.from(committed()).equals(Buffer.from(buildFixtureModel()))).toBe(true);
  });

  it("passes B2 and B3", () => {
    const result = checkWorldModel(FIXTURE_MANIFEST, committed(), FIXTURE_MODEL_FILE);
    expect(result.errors).toEqual([]);
    expect(result.triangles).toBeGreaterThan(0);
    expect(result.triangles).toBeLessThanOrEqual(FIXTURE_MANIFEST.budget.triangles);
    const names = inspectGlb(committed()).nodes.map((node) => node.name);
    for (const id of ["blade", "wheel"]) {
      expect(names).toContain(`PART_${id}`);
      expect(names).toContain(`HIT_${id}`);
    }
  });

  it("fails B2 for a control without nodes and for an undeclared part, and B3 over budget", () => {
    const missing = checkWorldModel(
      { ...FIXTURE_MANIFEST, controls: [...FIXTURE_MANIFEST.controls, { id: "lever", label: "Lever", drag: { kind: "press" } }] },
      committed(),
      "fixture",
    );
    expect(missing.errors).toContain('B2: control "lever" has no PART_lever node');
    expect(missing.errors).toContain('B2: control "lever" has no HIT_lever node');
    const undeclared = checkWorldModel({ ...FIXTURE_MANIFEST, displayParts: [] }, committed(), "fixture");
    expect(undeclared.errors).toContain("B2: PART_needle is neither a control nor a display part");
    const tight = checkWorldModel({ ...FIXTURE_MANIFEST, budget: { triangles: 100, drawCalls: 2 } }, committed(), "fixture");
    expect(tight.errors.some((error) => error.startsWith("B3: ") && error.includes("triangles"))).toBe(true);
    expect(tight.errors.some((error) => error.startsWith("B3: ") && error.includes("draw calls"))).toBe(true);
  });

  it("hit volumes are not counted as visible geometry", () => {
    const report = inspectGlb(committed());
    const hitTriangles = report.nodes.filter((node) => node.name.startsWith("HIT_")).reduce((sum, node) => sum + node.triangles, 0);
    const all = report.nodes.reduce((sum, node) => sum + node.triangles, 0);
    expect(hitTriangles).toBe(24);
    expect(checkWorldModel(FIXTURE_MANIFEST, committed(), "fixture").triangles).toBe(all - hitTriangles);
    expect(report.lights).toEqual([]);
  });
});
