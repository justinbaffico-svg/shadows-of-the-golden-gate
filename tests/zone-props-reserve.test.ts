import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { computePropsReserve, PROPS_RESERVE_PATH, serializePropsReserve } from "../scripts/export-zone-props-reserve.js";

describe("zone props reserve (read by the Blender lamp bake and check_level.py)", () => {
  it("src/data/zone-props-reserve.json matches the props descriptors and standee caps", () => {
    // Stale? Run `npm run export:props-reserve`.
    expect(readFileSync(PROPS_RESERVE_PATH, "utf8")).toBe(serializePropsReserve(computePropsReserve()));
  });

  it("reserves what the Wharf arcade's Oracle and standees cost on Mobile", () => {
    const arcade = computePropsReserve().zones.zone_3c_penny_arcade!;
    expect(arcade.mobile.triangles).toBeGreaterThan(7000);
    expect(arcade.mobile.drawCalls).toBeGreaterThan(10);
  });
});
