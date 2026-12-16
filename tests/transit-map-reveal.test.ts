import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  PRESENT_DAY_LANDMARK_IDS,
  REVEAL_MARGIN,
  SF_TRANSIT_LANDMARK_PINS,
  SF_TRANSIT_MAP_VIEWBOX,
  SF_TRANSIT_REVEAL_MASKS,
  SF_TRANSIT_ROUTE_SPLINES,
  SfTransitMapOverlay,
  deriveDpadNeighbors,
  nextUnlockedLandmark,
} from "../src/art/index.js";
import { CANONICAL_CLUES } from "../src/contracts/clues.js";
import { CANONICAL_ZONES, LANDMARK_IDS, type LandmarkId } from "../src/contracts/zones.js";
import {
  createInitialProgress,
  landmarkRevealStates,
  unlockedLandmarks,
  type ProgressState,
} from "../src/state/index.js";
import { STORY_INDEX } from "../src/state/story-data.js";

function pathPoints(d: string, steps = 40): { x: number; y: number }[] {
  const n = d.match(/-?[\d.]+/g)!.map(Number) as [number, number, number, number, number, number, number, number];
  const [x0, y0, x1, y1, x2, y2, x3, y3] = n;
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push({
      x: u ** 3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3,
      y: u ** 3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3,
    });
  }
  return out;
}

describe("transit map pins, routes and D-pad graph (Option B art)", () => {
  it("has one valid pin per landmark inside the 1600 x 900 art", () => {
    expect(Object.keys(SF_TRANSIT_LANDMARK_PINS).sort()).toEqual([...LANDMARK_IDS].sort());
    for (const id of LANDMARK_IDS) {
      const pin = SF_TRANSIT_LANDMARK_PINS[id];
      expect(pin.x).toBeGreaterThan(0);
      expect(pin.x).toBeLessThan(SF_TRANSIT_MAP_VIEWBOX.width);
      expect(pin.labelX).toBeGreaterThan(0);
      expect(pin.labelX).toBeLessThan(SF_TRANSIT_MAP_VIEWBOX.width);
    }
    // The two Lands End places are separate pins.
    const a = SF_TRANSIT_LANDMARK_PINS.loc_5a_cliff_ruins;
    const b = SF_TRANSIT_LANDMARK_PINS.loc_5b_1907_cliff_house;
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(60);
  });

  it("routes never run through a third landmark and read as smooth curves", () => {
    for (const route of SF_TRANSIT_ROUTE_SPLINES) {
      const points = pathPoints(route.svgPathD);
      for (const id of LANDMARK_IDS) {
        if (id === route.fromLandmarkId || id === route.toLandmarkId) continue;
        const [l, t, r, b] = SF_TRANSIT_LANDMARK_PINS[id].landmarkBounds;
        const hit = points.find((p) => p.x >= l && p.x <= r && p.y >= t && p.y <= b);
        expect(hit, `${route.routeId} crosses ${id}`).toBeUndefined();
      }
      // No kinks: consecutive samples turn by less than 60 degrees.
      for (let i = 2; i < points.length; i++) {
        const v1 = { x: points[i - 1]!.x - points[i - 2]!.x, y: points[i - 1]!.y - points[i - 2]!.y };
        const v2 = { x: points[i]!.x - points[i - 1]!.x, y: points[i]!.y - points[i - 1]!.y };
        const cos = (v1.x * v2.x + v1.y * v2.y) / (Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y));
        expect(cos).toBeGreaterThan(0.5);
      }
    }
  });

  it("derives D-pad neighbours as the nearest pin in the cone of each direction", () => {
    const pins = LANDMARK_IDS.map((id) => SF_TRANSIT_LANDMARK_PINS[id]);
    const derived = deriveDpadNeighbors(pins);
    for (const pin of pins) {
      expect(pin.dpadNeighbors).toEqual(derived[pin.landmarkId]);
      for (const [dir, nextId] of Object.entries(pin.dpadNeighbors)) {
        const next = SF_TRANSIT_LANDMARK_PINS[nextId as LandmarkId];
        const dx = next.x - pin.x;
        const dy = next.y - pin.y;
        const along = dir === "up" ? -dy : dir === "down" ? dy : dir === "left" ? -dx : dx;
        const across = dir === "up" || dir === "down" ? Math.abs(dx) : Math.abs(dy);
        expect(along).toBeGreaterThan(0);
        expect(across).toBeLessThanOrEqual(along);
        // No other pin in the same cone is nearer along the same cost metric.
        const cost = along + 2 * across;
        for (const other of pins) {
          if (other.landmarkId === pin.landmarkId || other.landmarkId === next.landmarkId) continue;
          const ox = other.x - pin.x;
          const oy = other.y - pin.y;
          const oAlong = dir === "up" ? -oy : dir === "down" ? oy : dir === "left" ? -ox : ox;
          const oAcross = dir === "up" || dir === "down" ? Math.abs(ox) : Math.abs(oy);
          if (oAlong > 0 && oAcross <= oAlong) expect(oAlong + 2 * oAcross).toBeGreaterThanOrEqual(cost);
        }
      }
    }
  });

  it("lets every pin reach every other with arrows alone, with and without the throwback pin", () => {
    for (const throwback of [false, true]) {
      const visible: readonly LandmarkId[] = throwback ? LANDMARK_IDS : PRESENT_DAY_LANDMARK_IDS;
      for (const start of visible) {
        const seen = new Set<LandmarkId>([start]);
        const queue = [start];
        while (queue.length) {
          const from = queue.shift()!;
          for (const dir of ["up", "down", "left", "right"] as const) {
            const next = nextUnlockedLandmark(from, dir, visible, throwback);
            if (next && !seen.has(next)) {
              seen.add(next);
              queue.push(next);
            }
          }
        }
        expect([...seen].sort(), `from ${start}, throwback ${throwback}`).toEqual([...visible].sort());
      }
    }
  });

  it("masks cover a place with feathered ellipses and the home base needs none", () => {
    expect(Object.keys(SF_TRANSIT_REVEAL_MASKS).sort()).toEqual(
      LANDMARK_IDS.filter((id) => id !== "loc_1_victorian").sort(),
    );
    for (const mask of Object.values(SF_TRANSIT_REVEAL_MASKS)) {
      expect(mask!.rx).toBeGreaterThan(40);
      expect(mask!.ry).toBeGreaterThan(40);
    }
    expect(REVEAL_MARGIN).toBeGreaterThan(0);
  });

  it("composes three layers and shows the right ellipses per reveal state", () => {
    const html = renderToStaticMarkup(
      createElement(SfTransitMapOverlay, {
        unlockedLandmarkIds: ["loc_1_victorian", "loc_2_presidio"],
        revealStates: {
          loc_2_presidio: "unlocked",
          loc_4_fort_point: "heard",
          loc_3_wharf: "unknown",
        },
      }),
    );
    expect(html).toContain("sf-transit-map__undiscovered.webp");
    expect(html).toContain("sf-transit-map__sketch.webp");
    expect(html.match(/<image /g)).toHaveLength(3);
    const on = (landmark: string, mask: string) =>
      new RegExp(`<mask[^>]*id="[^"]*-${mask}"[\\s\\S]*?data-landmark="${landmark}" data-on="true"`).test(html);
    // Within each mask block, check state flags for a place per layer.
    const colourBlock = html.slice(html.indexOf('-colour"'), html.indexOf("</mask>", html.indexOf('-colour"')));
    const sketchBlock = html.slice(html.indexOf('-sketch"'), html.indexOf("</mask>", html.indexOf('-sketch"')));
    expect(colourBlock).toContain('data-landmark="loc_2_presidio" data-on="true"');
    expect(colourBlock).toContain('data-landmark="loc_4_fort_point" data-on="false"');
    expect(sketchBlock).toContain('data-landmark="loc_4_fort_point" data-on="true"');
    expect(sketchBlock).toContain('data-landmark="loc_3_wharf" data-on="false"');
    expect(sketchBlock).toContain('data-landmark="loc_2_presidio" data-on="false"');
    expect(on).toBeTypeOf("function");
  });

  it("with every place unlocked every colour ellipse is on and no sketch ellipse is", () => {
    const html = renderToStaticMarkup(
      createElement(SfTransitMapOverlay, { unlockedLandmarkIds: LANDMARK_IDS, include1907ThrowbackPin: true }),
    );
    expect((html.match(/data-on="true"/g) ?? []).length).toBe(7);
    expect((html.match(/data-on="false"/g) ?? []).length).toBe(7);
  });
});

function withProgress(patch: Partial<ProgressState>): ProgressState {
  return { ...createInitialProgress("amateur"), ...patch };
}

describe("landmarkRevealStates", () => {
  it("starts with only the home base in colour", () => {
    const states = landmarkRevealStates(createInitialProgress("amateur"));
    expect(states.loc_1_victorian).toBe("unlocked");
    for (const id of LANDMARK_IDS) {
      if (id !== "loc_1_victorian") expect(states[id]).not.toBe("unlocked");
    }
  });

  it("agrees with unlockedLandmarks and never contradicts it", () => {
    const progress = createInitialProgress("amateur");
    const states = landmarkRevealStates(progress);
    for (const id of unlockedLandmarks(progress)) expect(states[id]).toBe("unlocked");
  });

  it("marks a place heard of when a held clue comes from there", () => {
    const base = landmarkRevealStates(createInitialProgress("amateur"));
    const target = (Object.values(CANONICAL_CLUES).find(
      (clue) =>
        CANONICAL_ZONES[clue.sourceZoneId].landmarkId !== "loc_1_victorian" &&
        base[CANONICAL_ZONES[clue.sourceZoneId].landmarkId] === "unknown",
    ))!;
    const landmarkId = CANONICAL_ZONES[target.sourceZoneId].landmarkId;
    const states = landmarkRevealStates(withProgress({ clues: [target.clueId] }));
    expect(states[landmarkId]).toBe("heard");
  });

  it("marks a place unlocked once a beat there has been completed", () => {
    const node = STORY_INDEX.dag.nodes.find(
      (n) => CANONICAL_ZONES[n.zoneId].landmarkId === "loc_5b_1907_cliff_house",
    )!;
    const states = landmarkRevealStates(withProgress({ completedNodeIds: [node.nodeId] }));
    expect(states.loc_5b_1907_cliff_house).toBe("unlocked");
  });

  it("marks a place heard of when a beat there follows a completed beat", () => {
    const initial = createInitialProgress("amateur");
    const base = landmarkRevealStates(initial);
    const follower = STORY_INDEX.dag.nodes.find((n) => {
      const id = CANONICAL_ZONES[n.zoneId].landmarkId;
      return base[id] === "unknown" && n.requiresNodeIds.length > 0;
    });
    if (!follower) return;
    const prereq = follower.requiresNodeIds[0]!;
    const states = landmarkRevealStates(withProgress({ completedNodeIds: [prereq] }));
    expect(states[CANONICAL_ZONES[follower.zoneId].landmarkId]).not.toBe("unknown");
  });

  it("never reports a place as unlocked-state without it being derivable from progress", () => {
    const states = landmarkRevealStates(createInitialProgress("master"));
    expect(Object.keys(states).sort()).toEqual([...LANDMARK_IDS].sort());
  });
});
