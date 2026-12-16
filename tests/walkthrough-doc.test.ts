import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildWalkthrough, REGENERATE_COMMAND, WALKTHROUGH_PATH } from "../scripts/build-walkthrough.js";
import { STORY_INDEX } from "../src/state/story-data.js";

describe("review walkthrough (docs/qa/walkthrough.md)", () => {
  // One full playthrough of the story in the real game store.
  const generated = buildWalkthrough();

  it("matches the generator, so it never drifts from the game", () => {
    const committed = readFileSync(WALKTHROUGH_PATH, "utf8");
    const lines = generated.split("\n");
    const first = committed.split("\n").findIndex((line, i) => line !== lines[i]);
    const stale = `${WALKTHROUGH_PATH} is out of date (first difference near line ${first + 1}).\n` +
      `Fix it with one command, then commit the result:\n\n    ${REGENERATE_COMMAND}\n`;
    expect(committed === generated, stale).toBe(true);
  });

  it("covers every story beat and leaves no raw tokens or long dashes", () => {
    const missing = STORY_INDEX.dag.nodes.filter((node) => !generated.includes(`node ${node.nodeId}`));
    expect(missing.map((node) => node.nodeId)).toEqual([]);
    expect(generated).not.toMatch(/\{\{|\}\}|—|–|\bundefined\b|\[object /);
  });
});
