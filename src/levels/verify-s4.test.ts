import { describe, expect, it } from "vitest";
import { GEOMETRY_CHECK_SEVERITY, MOBILE_DRAW_CALL_HEADROOM, mobileHeadroomIssue } from "./verify.js";

describe("S4 D9 mobile draw-call headroom", () => {
  it("flags a zone within the headroom and passes one with room", () => {
    expect(mobileHeadroomIssue(95, 100)).toMatch(/d9/i);
    expect(mobileHeadroomIssue(100 - MOBILE_DRAW_CALL_HEADROOM, 100)).toBeUndefined();
    expect(mobileHeadroomIssue(40, 100)).toBeUndefined();
  });
  it("stays a warning until the integrator flips the switch", () => {
    expect(GEOMETRY_CHECK_SEVERITY.d9Headroom).toBe("warn");
  });
});
