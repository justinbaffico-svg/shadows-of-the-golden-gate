import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import { sampleCinematicCamera } from "../src/cinematics/camera.js";
import type { CinematicDefinition } from "../src/contracts/cinematics.js";
import { CINEMATICS, getCinematic, getCinematicForNode } from "../src/data/cinematics/index.js";
import { validateCinematics, cinematicLineOrder } from "../src/data/cinematics/validate.js";
import { CINEMATIC_VALIDATION_ASSETS } from "../src/data/cinematics/validation-assets.js";
import { verifyCinematicPropSourceBindings } from "../scripts/cinematic-prop-source-checks.js";
import { ALL_DIALOGUE_TREES } from "../src/data/scripts/index.js";

function replacing(id: string, mutate: (value: any) => void): readonly CinematicDefinition[] {
  return CINEMATICS.map((cinematic) => {
    const copy = structuredClone(cinematic);
    if (copy.id === id) mutate(copy);
    return copy;
  });
}

describe("Step 3.5 cinematic reference and line-order gate", () => {
  it("resolves every authored shot, voice, document, scene, sound, standee, prop and handoff", () => {
    expect(validateCinematics(CINEMATICS, CINEMATIC_VALIDATION_ASSETS)).toEqual([]);
    expect(CINEMATICS).toHaveLength(26);
    expect(verifyCinematicPropSourceBindings()).toEqual([]);
  });

  it("covers every authored cinematic node, including cinematics entered inside ordinary trees", () => {
    for (const tree of ALL_DIALOGUE_TREES) for (const node of Object.values(tree.nodes)) {
      if (node.kind !== "cinematic") continue;
      expect(CINEMATICS.some((cinematic) => cinematic.treeId === tree.treeId && cinematic.nodeIds?.includes(node.nodeId))).toBe(true);
    }
    expect(getCinematicForNode("act2_penny_arcade_oracle_and_otis", "oracle_cloned_voice_warning")?.id).toBe("C2");
    expect(getCinematicForNode("act2_penny_arcade_oracle_and_otis", "oracle_arcade_entry")).toBeUndefined();
  });

  it("keeps C1's six spoken lines once, then returns to the original threshold choices", () => {
    const opening = getCinematic("C1")!;
    expect(cinematicLineOrder(opening.shots)).toEqual(Array.from({ length: 6 }, (_, at) => `act1_opening_${String(at + 1).padStart(3, "0")}`));
    expect(opening.handoff).toMatchObject({ mode: "dialogue", nodeId: "opening_parlor_threshold_assessment", cameraNode: "parlor_center_rug" });
    const threshold = ALL_DIALOGUE_TREES.find((tree) => tree.treeId === opening.treeId)!.nodes.opening_parlor_threshold_assessment!;
    expect(threshold.choices?.map((choice) => choice.choiceId)).toEqual(["focus_smashed_case", "focus_contractor_and_layout"]);
  });

  it("keeps the opened chimney and hotspot-bound contractor inside both landscape camera frames", () => {
    const opening = getCinematic("C1")!;
    const subjects = [
      ["opened-chimney-and-contractor", [-4.48, 1.4, -3.5]],
      ["contractor-at-dialogue-anchor", [3.2, 0.8, 0.5]],
    ] as const;
    for (const [shotId, point] of subjects) {
      const shot = opening.shots.find((candidate) => candidate.id === shotId)!;
      expect(shot.kind).toBe("ENGINE");
      if (shot.kind !== "ENGINE") continue;
      for (const aspect of [1440 / 900, 844 / 390]) for (const reduced of [false, true]) for (const fraction of [0, 1]) {
        const pose = sampleCinematicCamera(shot, fraction, reduced)!;
        const camera = new PerspectiveCamera(62, aspect, 0.05, 100);
        camera.position.copy(pose.eye); camera.quaternion.copy(pose.quaternion); camera.updateMatrixWorld();
        const projected = new Vector3(...point).project(camera);
        expect(Math.abs(projected.x)).toBeLessThan(0.8);
        expect(Math.abs(projected.y)).toBeLessThan(0.65);
        expect(projected.z).toBeGreaterThan(-1);
        expect(projected.z).toBeLessThan(1);
      }
    }
  });

  it("rejects a real line assigned to the wrong node and reordered or omitted dialogue", () => {
    const wrongOwner = replacing("C1", (c) => { c.shots.find((s: any) => s.id === "case-desk").nodeId = "opening_alamo_twilight_arrival"; });
    expect(validateCinematics(wrongOwner, CINEMATIC_VALIDATION_ASSETS).some((error) => error.includes("does not belong"))).toBe(true);
    const reordered = replacing("C2", (c) => { c.shots[1].syncLineIds.reverse(); });
    expect(validateCinematics(reordered, CINEMATIC_VALIDATION_ASSETS).some((error) => error.includes("coverage/order mismatch"))).toBe(true);
    const omitted = replacing("C8", (c) => { c.shots[2].syncLineIds.pop(); });
    expect(validateCinematics(omitted, CINEMATIC_VALIDATION_ASSETS).some((error) => error.includes("coverage/order mismatch"))).toBe(true);
  });

  it("rejects duplicated, gapped, overlapping or separated split-line shots", () => {
    for (const interval of [[0, 1], [0.6, 1], [0.4, 1]]) {
      const broken = replacing("C1", (c) => { c.shots.find((s: any) => s.id === "smashed-case").lineRange = interval; });
      expect(validateCinematics(broken, CINEMATIC_VALIDATION_ASSETS).some((error) => error.includes("gap or overlap"))).toBe(true);
    }
    const separated = replacing("C1", (c) => {
      const at = c.shots.findIndex((s: any) => s.id === "smashed-case");
      c.shots.splice(at, 0, { id: "bad-gap", kind: "CARD", text: "Gap", style: "location", syncLineIds: [], durationMs: 1 });
    });
    expect(validateCinematics(separated, CINEMATIC_VALIDATION_ASSETS).some((error) => error.includes("must be adjacent"))).toBe(true);
  });

  it("rejects a camera in another zone, missing assets and unregistered prop actions", () => {
    const broken = replacing("C1", (c) => {
      c.shots.find((s: any) => s.id === "smashed-case").zoneId = "zone_3c_penny_arcade";
      c.shots.find((s: any) => s.id === "case-desk").panelId = "missing-panel";
      c.shots.find((s: any) => s.id === "summons-letter").docId = "missing-doc";
      c.shots.find((s: any) => s.id === "smashed-case").propCues[0].action = "invented";
      c.shots.find((s: any) => s.id === "opened-chimney-and-contractor").standees[0].pose = "invented";
    });
    const errors = validateCinematics(broken, CINEMATIC_VALIDATION_ASSETS);
    expect(errors.some((error) => error.includes("is not in"))).toBe(true);
    expect(errors.some((error) => error.includes("unknown panel"))).toBe(true);
    expect(errors.some((error) => error.includes("unknown document"))).toBe(true);
    expect(errors.some((error) => error.includes("unknown action"))).toBe(true);
    expect(errors.some((error) => error.includes("unknown character/pose"))).toBe(true);
  });

  it("forbids an automatic path crossing original choices", () => {
    const broken = replacing("C1", (c) => { c.nodeIds.push("opening_parlor_ready_exit"); });
    expect(validateCinematics(broken, CINEMATIC_VALIDATION_ASSETS).some((error) => error.includes("crosses an authored choice"))).toBe(true);
  });

  it("caps every stinger at six seconds without letterbox while retaining all original lines", () => {
    const stingers = CINEMATICS.filter((cinematic) => cinematic.handoff.mode === "secondChance");
    expect(stingers).toHaveLength(8);
    for (const stinger of stingers) {
      expect(stinger.maxDurationMs).toBeLessThanOrEqual(6000);
      expect(stinger.shots.every((shot) => shot.letterbox === false)).toBe(true);
      expect(cinematicLineOrder(stinger.shots).length).toBeGreaterThan(0);
    }
  });
});
