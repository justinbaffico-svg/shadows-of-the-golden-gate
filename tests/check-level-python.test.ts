import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("check_level.py S4 checks", () => {
  it("passes the python unit tests for D2 to D12", () => {
    const run = spawnSync("python3", ["-m", "unittest", "tools/blender/test_check_level.py"], { encoding: "utf8" });
    expect(run.stderr + run.stdout).toMatch(/OK/);
    expect(run.status).toBe(0);
  }, 60_000);
});
