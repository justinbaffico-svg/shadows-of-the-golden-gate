import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { ZoneId } from "../src/contracts/zones.js";
import { advanceCapsule } from "../src/engine/collision/capsule.js";
import { nearestSafeFeet } from "../src/engine/collision/placement.js";
import { DEFAULT_CAPSULE, type CapsuleState, type CollisionWorld } from "../src/engine/collision/types.js";
import { compileCollisionWorld } from "../src/engine/collision/world.js";
import { levelNavigation } from "../src/levels/navigation.js";
import { LEVELS, LEVEL_VISIBILITY } from "../src/levels/registry.js";
import type { LevelMarkers } from "../src/levels/types.js";
import { ZONE_SCENES } from "../src/scenes/index.js";
import { LOC1_INTERACTION_HINTS } from "../src/scenes/loc1_victorian/interaction-hints.js";
import { createGameStore } from "../src/state/game-store.js";
import { WAYFARER_CURB_HOTSPOT_ID, hotspotVerb, isHotspotEligible } from "../src/state/hotspots.js";
import { grantItem, setFlags } from "../src/state/progression.js";
import { createMemorySaveStorage } from "../src/state/save.js";

const LEVEL_ID = "level_1_hawthorne_house";
const definition = LEVELS.find((entry) => entry.levelId === LEVEL_ID)!;
const markers = definition.markers as LevelMarkers<ZoneId>;

function compile(omitSolids: readonly string[] = []): CollisionWorld {
  const nav = levelNavigation(markers, markers.zones[0]!.spawn.position, new Set(), omitSolids);
  const compiled = compileCollisionWorld(nav.bounds, nav.geometry);
  if (!compiled.ok) throw new Error(compiled.reason);
  return compiled.value;
}

function walkSouthToNorth(world: CollisionWorld, start: CapsuleState, targetZ: number): CapsuleState {
  let state = start;
  for (let tick = 0; tick < 600; tick += 1) {
    const dz = targetZ - state.feet.z;
    if (Math.abs(dz) < 0.03) break;
    const speed = Math.min(1.4, Math.abs(dz) * 6);
    const next = advanceCapsule(world, state, new Vector3(0, 0, Math.sign(dz) * speed), 1 / 120);
    if (!next.ok) throw new Error(next.reason);
    state = next.value;
  }
  return state;
}

describe("Steiner Street Wayfarer placement and travel hotspot", () => {
  it("places a Laptop/Ultra collision solid at the Steiner Street curb and omits it on Mobile", () => {
    const robotaxi = markers.nav.solids.find((solid) => solid.id === "robotaxi");
    expect(robotaxi).toBeDefined();
    expect(robotaxi!.min[0]).toBeLessThan(3.2);
    expect(robotaxi!.max[0]).toBeGreaterThan(3.2);
    expect(robotaxi!.min[2]).toBeLessThan(-14.25);
    expect(robotaxi!.max[2]).toBeGreaterThan(-14.25);

    const omit = LEVEL_VISIBILITY[LEVEL_ID]!.mobileOmitSolids ?? [];
    expect(omit).toContain("robotaxi");

    const full = compile();
    const sidewalk = nearestSafeFeet(full, new Vector3(3.2, 0.18, -12.4));
    if (!sidewalk.ok) throw new Error(sidewalk.reason);
    const blocked = walkSouthToNorth(full, sidewalk.value, -14.25);
    // Stops outside the curbside face + capsule radius rather than walking through the car.
    expect(blocked.feet.z).toBeGreaterThanOrEqual(robotaxi!.max[2] + DEFAULT_CAPSULE.radius - 0.05);

    const mobile = compile(omit);
    const mobileSidewalk = nearestSafeFeet(mobile, new Vector3(3.2, 0.18, -12.4));
    if (!mobileSidewalk.ok) throw new Error(mobileSidewalk.reason);
    const clear = walkSouthToNorth(mobile, mobileSidewalk.value, -14.25);
    expect(clear.feet.z).toBeLessThan(robotaxi!.max[2]);
  });

  it("places hotspot_1a_wayfarer_curb facing the sidewalk and outside the collision box", () => {
    const hotspot = ZONE_SCENES.zone_1a_parlor!.hotspots.find((h) => h.hotspotId === WAYFARER_CURB_HOTSPOT_ID);
    const robotaxi = markers.nav.solids.find((solid) => solid.id === "robotaxi")!;
    expect(hotspot).toBeDefined();
    expect(hotspot!.position[2]).toBeGreaterThan(robotaxi.max[2]);
    expect(hotspot!.facing?.normal).toEqual([0, 0, 1]);
  });

  it("plays the stoop bark before the Clipper pass and opens Transit Map once acquired", () => {
    const hotspot = ZONE_SCENES.zone_1a_parlor!.hotspots.find((h) => h.hotspotId === WAYFARER_CURB_HOTSPOT_ID)!;
    const store = createGameStore({
      services: { storage: createMemorySaveStorage(), playtestStorage: createMemorySaveStorage() },
    });
    expect(store.getState().loadPlaytest("parlor", "amateur", "free")).toBe(true);

    // Initially before acquiring the transit pass (and even after snooping the closet without taking it yet):
    expect(isHotspotEligible(store.getState().progress, hotspot)).toBe(true);
    expect(hotspotVerb(store.getState().progress, hotspot)).toBe("examine");
    expect(LOC1_INTERACTION_HINTS[WAYFARER_CURB_HOTSPOT_ID]?.(store.getState().progress, hotspot)?.prompt).toContain(
      "{{seriesEasterEggs.autonomousTaxiBrand}}",
    );
    expect(store.getState().interactHotspot(hotspot)).toBe("bark");
    expect(store.getState().bark?.barkId).toBe("bark_1a_front_stoop_no_transit_pass");
    expect(store.getState().panel).toBeNull();

    // Still eligible to warn the player if snooped_julian_blueprint_closet was set before grabbing the pass.
    const snooped = setFlags(store.getState().progress, ["snooped_julian_blueprint_closet"]).progress;
    store.setState({ progress: snooped, bark: null });
    expect(isHotspotEligible(store.getState().progress, hotspot)).toBe(true);
    expect(store.getState().interactHotspot(hotspot)).toBe("bark");
    expect(store.getState().bark?.barkId).toBe("bark_1a_front_stoop_no_transit_pass");

    // Once the player acquires item_sf_clipper_transit_pass, interacting opens the Transit Map.
    const withPass = grantItem(store.getState().progress, "item_sf_clipper_transit_pass").progress;
    store.setState({ progress: withPass, bark: null, panel: null });
    expect(isHotspotEligible(store.getState().progress, hotspot)).toBe(true);
    expect(hotspotVerb(store.getState().progress, hotspot)).toBe("go");
    expect(LOC1_INTERACTION_HINTS[WAYFARER_CURB_HOTSPOT_ID]?.(store.getState().progress, hotspot)?.prompt).toContain(
      "Transit Map",
    );
    expect(store.getState().interactHotspot(hotspot)).toBe("travel");
    expect(store.getState().panel).toBe("map");
  });
});
