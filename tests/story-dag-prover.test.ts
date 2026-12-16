import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CharactersConfigSchema,
  type StoryDag,
  StoryDagSchema,
  verifyStoryGraph,
} from "../src/contracts/index.js";

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const charactersConfig = CharactersConfigSchema.parse(
  JSON.parse(readFileSync(resolve(ROOT_DIR, "config/characters.json"), "utf8")),
);

function loadCanonicalDag(): StoryDag {
  const raw = JSON.parse(
    readFileSync(resolve(ROOT_DIR, "src/data/story-dag.json"), "utf8"),
  ) as Record<string, unknown>;
  delete raw.$schema;
  return StoryDagSchema.parse(raw);
}

describe("Master Story Progression DAG Formal Verifier", () => {
  it("proves canonical story-dag.json has 0 cycles, 0 orphans, and 0 softlocks on Amateur & Master", () => {
    const dag = loadCanonicalDag();
    const res = verifyStoryGraph(dag, charactersConfig);
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual([]);
    expect(res.cycles).toEqual([]);
    expect(res.amateurReachability.reachedTerminalNode).toBe(true);
    expect(res.masterReachability.reachedTerminalNode).toBe(true);
    expect(res.confluenceProof.amateurSuccessCount).toBe(100);
    expect(res.confluenceProof.masterSuccessCount).toBe(100);
  });

  it("detects circular causal dependencies via Tarjan SCC", () => {
    const dag = loadCanonicalDag();
    const mutated: StoryDag = {
      ...dag,
      nodes: dag.nodes.map((n) =>
        n.nodeId === "act1_inspect_turret_portraits"
          ? {
              ...n,
              requiresNodeIds: [...n.requiresNodeIds, "act1_puzzle_16_wainscot_dumbwaiter_passage"],
            }
          : n,
      ),
    };
    const res = verifyStoryGraph(mutated, charactersConfig);
    expect(res.ok).toBe(false);
    expect(res.cycles.length).toBeGreaterThan(0);
    expect(res.errors.some((e) => e.includes("Circular dependency"))).toBe(true);
  });

  it("detects orphaned (unused) inventory items", () => {
    const dag = loadCanonicalDag();
    const mutated: StoryDag = {
      ...dag,
      nodes: dag.nodes.map((n) => ({
        ...n,
        requiresItems: n.requiresItems.filter((i) => i !== "item_infrared_prism_mirror"),
        consumesItems: n.consumesItems.filter((i) => i !== "item_infrared_prism_mirror"),
      })),
    };
    const res = verifyStoryGraph(mutated, charactersConfig);
    expect(res.ok).toBe(false);
    expect(res.orphans.unusedItems).toContain("item_infrared_prism_mirror");
  });

  it("detects Master-Sleuth-only clue starvation softlocks", () => {
    const dag = loadCanonicalDag();
    // Require a late Act V clue inside an Act I puzzle's Master Sleuth deduction chain!
    const mutated: StoryDag = {
      ...dag,
      hintChains: dag.hintChains.map((hc) =>
        hc.chainId === "hint_01_victorian_fuse_box"
          ? {
              ...hc,
              master: {
                ...hc.master,
                requiredDeductionClueIds: ["clue_1854_assay_specific_gravity_table"],
              },
            }
          : hc,
      ),
    };
    const res = verifyStoryGraph(mutated, charactersConfig);
    expect(res.ok).toBe(false);
    expect(res.amateurReachability.reachedTerminalNode).toBe(true);
    expect(res.masterReachability.reachedTerminalNode).toBe(false);
  });

  it("detects Point-of-No-Return / Isolation Region softlocks (entering Alcatraz without a Triad Ring)", () => {
    const dag = loadCanonicalDag();
    // Allow Act V boat departure to fire in Act II before claiming the Sea-Cliff & Sentinel rings!
    const mutated: StoryDag = {
      ...dag,
      nodes: dag.nodes.map((n) =>
        n.nodeId === "act5_puzzle_24_midnight_radar_crossing"
          ? {
              ...n,
              requiresNodeIds: ["act2_wharf_confront_dante"],
              requiresFlags: [],
              requiresItems: [],
              requiresClues: [],
              requiredTimeOfDay: "any",
            }
          : n,
      ),
    };
    const res = verifyStoryGraph(mutated, charactersConfig);
    expect(res.ok).toBe(false);
    const alcatrazProof = res.isolationProofs.find((p) => p.regionId === "alcatraz_endgame");
    expect(alcatrazProof?.selfSufficient).toBe(false);
  });

  it("detects non-reversible flag-clearing action-order softlocks", () => {
    const dag = loadCanonicalDag();
    // Make Dante's fog-bell snoop trigger NON-repeatable and add a parallel sibling node that clears the active snoop flag!
    const mutated: StoryDag = {
      ...dag,
      nodes: [
        ...dag.nodes.map((n) =>
          n.nodeId === "act4_snoop_trigger_dante_fog_bell"
            ? { ...n, isRepeatable: false }
            : n,
        ),
        {
          nodeId: "act4_accidental_dock_noise",
          act: 4,
          era: "2026",
          kind: "objective",
          zoneId: "zone_3b_pier43_boardwalk",
          title: "Inspect Pier 43 Bollard Rope",
          summary: "Examine mooring rope at Pier 43.",
          isRepeatable: false,
          isMandatoryForCompletion: false,
          isolationRegion: "none",
          requiresNodeIds: ["act4_snoop_trigger_dante_fog_bell"],
          requiresFlags: [],
          forbiddenFlags: [],
          requiresItems: [],
          requiresClues: [],
          requiredTimeOfDay: "night",
          setsFlags: [],
          clearsFlags: ["snoop_dante_fog_bell_active"],
          grantsItems: [],
          consumesItems: [],
          unlocksClues: [],
        },
      ],
    };
    const res = verifyStoryGraph(mutated, charactersConfig);
    expect(res.ok).toBe(false);
    expect(res.confluenceProof.conflictHazards.length).toBeGreaterThan(0);
  });
});
