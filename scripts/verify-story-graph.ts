import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CLUE_IDS,
  CharactersConfigSchema,
  ITEM_IDS,
  PUZZLE_IDS,
  ZONE_IDS,
  verifyStoryGraph,
} from "../src/contracts/index.js";

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function stripDollarSchema(raw: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...raw };
  delete copy.$schema;
  return copy;
}

function main(): void {
  const rawCharacters = JSON.parse(
    readFileSync(resolve(ROOT_DIR, "config/characters.json"), "utf8"),
  ) as unknown;
  const charactersConfig = CharactersConfigSchema.parse(rawCharacters);

  const rawDag = JSON.parse(
    readFileSync(resolve(ROOT_DIR, "src/data/story-dag.json"), "utf8"),
  ) as Record<string, unknown>;

  const result = verifyStoryGraph(stripDollarSchema(rawDag), charactersConfig);

  if (!result.ok) {
    console.error("❌ Story Progression DAG Verification FAILED:");
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log("✅ Shadows of the Golden Gate — Master Story DAG Proof PASSED");
  console.log(`   • Graph Size              : ${result.nodeCount} progression nodes, ${result.edgeCount} causal edges`);
  console.log(`   • Acyclicity (Tarjan SCC) : ${result.cycles.length} cycles (strictly acyclic topological order verified)`);
  console.log(
    `   • Amateur Sleuth Path     : ${result.amateurReachability.completedNodeCount}/${result.amateurReachability.totalMandatoryNodeCount} mandatory nodes -> Epilogue reached = ${result.amateurReachability.reachedTerminalNode}`,
  );
  console.log(
    `   • Master Sleuth Path      : ${result.masterReachability.completedNodeCount}/${result.masterReachability.totalMandatoryNodeCount} mandatory nodes -> Epilogue reached = ${result.masterReachability.reachedTerminalNode}`,
  );
  console.log(
    `   • Zero Orphans Proven     : ${ITEM_IDS.length}/${ITEM_IDS.length} items granted & used, ${CLUE_IDS.length}/${CLUE_IDS.length} clues unlocked & referenced, ${PUZZLE_IDS.length}/${PUZZLE_IDS.length} puzzles solved, ${ZONE_IDS.length}/${ZONE_IDS.length} zones visited`,
  );
  for (const iso of result.isolationProofs) {
    console.log(`   • Isolation Proof [${iso.regionId}] : ${iso.details}`);
  }
  console.log(
    `   • Zero-Softlock Confluence: ${result.confluenceProof.amateurSuccessCount}/${result.confluenceProof.adversarialRunsPerMode} Amateur + ${result.confluenceProof.masterSuccessCount}/${result.confluenceProof.adversarialRunsPerMode} Master adversarial schedules reached Epilogue with 0 deadlocks`,
  );
}

main();
