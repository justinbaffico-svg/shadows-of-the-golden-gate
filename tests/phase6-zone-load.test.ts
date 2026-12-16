import { expect, it } from "vitest";
import { DualNavController } from "../src/engine/camera/DualNavController.js";
import { ZONE_SCENES } from "../src/scenes/index.js";

it("preserves the pre-optimization zone setup results in all 29 zones", () => {
  const zones = Object.values(ZONE_SCENES);
  expect(zones).toHaveLength(29);
  const controller = new DualNavController({
    zone: zones[0]!,
    embeddedNodePolicy: "trust-authored-shot",
  });
  const results = zones.map((zone) => {
    if (!zone) throw new Error("Missing zone scene");
    controller.loadZone(zone, { mode: "free" });
    const spawn = controller.snapshot();
    const body = controller.capsuleState;
    const initial = {
      zoneId: zone.zoneId,
      mode: spawn.mode,
      spawnFeet: spawn.feet ?? null,
      spawnSupport: body?.supportId ?? null,
      spawnEye: controller.pose.eye.toArray(),
      initialNode: spawn.nodeId ?? null,
      diagnostics: [...controller.diagnostics],
      classicSightLineFallbackHotspots: controller.classicSightLineFallbackHotspotIds,
    };
    // Classic saves only restore to usable nodes. Probe each authored node through that API.
    const usableNodes = zone.cameraNodes.filter((node) =>
      controller.restore({ ...spawn, mode: "classic", nodeId: node.nodeId }).ok
    ).map((node) => node.nodeId);
    return { ...initial, usableNodes };
  });
  expect(results).toMatchSnapshot();
}, 20_000);
