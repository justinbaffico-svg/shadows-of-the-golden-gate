/**
 * Writes release/checkpoints/*.json: one save file at the start of every walkthrough step, plus one
 * after the epilogue, so a tester can jump anywhere in the story. Run: npm run checkpoints:build,
 * then npm run checkpoints:install.
 *
 * The story is replayed by the same engine as docs/qa/walkthrough.md, so step numbers and titles
 * match that page. The files are generated, not committed; tests/checkpoints.test.ts rebuilds them
 * in memory and fails when a story change breaks one.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve as resolvePath } from "node:path";
import { pathToFileURL } from "node:url";
import { CANONICAL_ZONES, type ZoneId } from "../src/contracts/zones.js";
import type { StoryDagNode } from "../src/contracts/story-dag.js";
import { DualNavController } from "../src/engine/camera/DualNavController.js";
import { tagLevelPose, type LevelNavSnapshot } from "../src/levels/pose-space.js";
import { adoptedLevelForZone, ZONE_SCENES } from "../src/scenes/index.js";
import type { GameStore } from "../src/state/game-store.js";
import { createInitialProgress } from "../src/state/progression.js";
import {
  createMemorySaveStorage, writeSave, type SavePayload, type SaveRecord,
} from "../src/state/save.js";
import { STORY_INDEX } from "../src/state/story-data.js";
import { TIME_OF_DAY_LABELS } from "../src/ui/common.js";
import { ACT_NAMES, goalOf, text } from "./build-walkthrough.js";
import { playStory, type Action } from "./walkthrough/play.js";

export const CHECKPOINTS_OUTPUT = "release/checkpoints";
/** Names this generator owns; the install step replaces only files matching it. */
export const CHECKPOINT_FILE_PATTERN = /^\d{2,3}-act-\d-[a-z0-9-]+\.json$/;
const AFTER_EPILOGUE_TITLE = "After the epilogue";

export interface BuiltCheckpoint {
  readonly fileName: string;
  readonly number: number;
  readonly act: number;
  readonly title: string;
  readonly record: SaveRecord;
  /** The walkthrough step this file stands just before; absent after the epilogue and for the opening. */
  readonly node?: StoryDagNode;
  readonly action?: Action;
}

/** Where the engine would stand a Free-Roam player who has just arrived in `zoneId`. */
export function arrivalPose(zoneId: ZoneId): LevelNavSnapshot {
  const scene = ZONE_SCENES[zoneId];
  if (!scene) throw new Error(`No scene for ${zoneId}.`);
  const controller = new DualNavController({
    zone: scene,
    initialMode: "free",
    ...(scene.cameraNodes[0] ? { startNodeId: scene.cameraNodes[0].nodeId } : {}),
    embeddedNodePolicy: "trust-authored-shot",
  });
  const snapshot = controller.snapshot();
  if (snapshot.mode !== "free" || !snapshot.feet) throw new Error(`No Free-Roam arrival pose in ${zoneId}.`);
  return adoptedLevelForZone(zoneId) ? tagLevelPose(snapshot) : snapshot;
}

function slug(title: string): string {
  return title.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

function payloadFrom(store: GameStore): SavePayload {
  const { progress, secondChance, seenCinematics, secondChanceFailure, dialogue } = store.getState();
  return {
    progress,
    nav: arrivalPose(progress.zoneId),
    // A rewind must put the player somewhere real too.
    secondChance: secondChance && { ...secondChance, nav: arrivalPose(secondChance.progress.zoneId) },
    seenCinematics,
    secondChanceFailure,
    dialogue,
  };
}

export function buildCheckpoints(now: Date = new Date()): readonly BuiltCheckpoint[] {
  const built: BuiltCheckpoint[] = [];
  const add = (act: number, title: string, payload: SavePayload, node?: StoryDagNode, action?: Action) => {
    const number = built.length + 1;
    const padded = String(number).padStart(2, "0");
    const record = writeSave(
      createMemorySaveStorage(), "autosave",
      { ...payload, label: `${padded} · ${ACT_NAMES[act]} · ${title}` }, now,
    )!;
    built.push({
      fileName: `${padded}-act-${act}-${slug(title)}.json`,
      number, act, title, record,
      ...(node ? { node } : {}),
      ...(action ? { action } : {}),
    });
  };

  let last: StoryDagNode | undefined;
  playStory({
    onStepStart(store, node, action) {
      if (!last) {
        // Step 1 is the opening, which starts by itself on a new case: store the untouched case.
        const progress = createInitialProgress("amateur");
        const opening = STORY_INDEX.nodesById.get(store.getState().progress.completedNodeIds[0]!)!;
        add(opening.act, goalOf(opening), {
          progress, nav: arrivalPose(progress.zoneId), secondChance: null, seenCinematics: [], dialogue: null,
        });
      }
      last = node;
      add(node.act, goalOf(node), payloadFrom(store), node, action);
    },
    onCaseClosed(store) {
      add(last!.act, AFTER_EPILOGUE_TITLE, payloadFrom(store));
    },
  });
  return built;
}

export function checkpointIndex(built: readonly BuiltCheckpoint[]): string {
  return [
    `# ${text("{{meta.gameTitle}}")}: checkpoints`,
    "",
    "Generated by `npm run checkpoints:build`. Install with `npm run checkpoints:install`, then in the game:",
    "Load Case File, Checkpoints. Each file stands just before the walkthrough step with the same number",
    "(docs/qa/walkthrough.md). Amateur Sleuth, 3D Free-Roam. Sessions save to the Test Case slots only.",
    "Spoilers ahead.",
    "",
    "| Step | Act | Title | Zone | Time of day | File |",
    "| --- | --- | --- | --- | --- | --- |",
    ...built.map(({ number, act, title, record, fileName }) =>
      `| ${number} | ${ACT_NAMES[act]} | ${title} | ${text(CANONICAL_ZONES[record.progress.zoneId].displayTitle)} | ${text(TIME_OF_DAY_LABELS[record.progress.timeOfDay])} | ${fileName} |`),
    "",
  ].join("\n");
}

export function writeCheckpoints(directory: string, built: readonly BuiltCheckpoint[]): void {
  mkdirSync(directory, { recursive: true });
  // A renamed or removed story step must not leave its old file behind.
  for (const name of readdirSync(directory)) {
    if (CHECKPOINT_FILE_PATTERN.test(name)) rmSync(join(directory, name));
  }
  for (const { fileName, record } of built) writeFileSync(join(directory, fileName), JSON.stringify(record));
  writeFileSync(join(directory, "README.md"), checkpointIndex(built));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolvePath(process.argv[1])).href) {
  const built = buildCheckpoints();
  writeCheckpoints(CHECKPOINTS_OUTPUT, built);
  console.log(`Wrote ${built.length} checkpoints and README.md to ${resolvePath(CHECKPOINTS_OUTPUT)}`);
  process.exit(0);
}
