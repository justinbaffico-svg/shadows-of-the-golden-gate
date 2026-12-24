import {
  existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  buildCheckpoints, CHECKPOINT_FILE_PATTERN, writeCheckpoints, type BuiltCheckpoint,
} from "../scripts/build-checkpoints.js";
import { WALKTHROUGH_PATH } from "../scripts/build-walkthrough.js";
import { installCheckpoints } from "../scripts/install-checkpoints.js";
import { perform, setClock, settle } from "../scripts/walkthrough/play.js";
import type { ZoneId } from "../src/contracts/zones.js";
import { DualNavController } from "../src/engine/camera/DualNavController.js";
import { migrateLevelPose, type LevelNavSnapshot } from "../src/levels/pose-space.js";
import { adoptedLevelForZone, ZONE_SCENES } from "../src/scenes/index.js";
import { readCheckpoints, type CheckpointSource } from "../src/state/checkpoints.js";
import { createGameStore } from "../src/state/game-store.js";
import { deriveObjectives, isCaseClosed, reconcileProgress } from "../src/state/progression.js";
import { createMemorySaveStorage, parseSave, SAVE_SLOT_IDS } from "../src/state/save.js";

let built: readonly BuiltCheckpoint[];
let source: CheckpointSource;
const temporary: string[] = [];
const scratch = () => {
  const directory = mkdtempSync(join(tmpdir(), "sotgg-checkpoints-"));
  temporary.push(directory);
  return directory;
};

beforeAll(() => {
  built = buildCheckpoints(new Date("2026-01-01T00:00:00Z"));
  const files = built.map(({ fileName, record }) => ({ name: fileName, json: JSON.stringify(record) }));
  source = { load: () => files };
}, 120_000);
afterAll(() => {
  for (const directory of temporary) rmSync(directory, { recursive: true, force: true });
});

function session() {
  const storage = createMemorySaveStorage();
  const playtestStorage = createMemorySaveStorage();
  const store = createGameStore({ services: { storage, playtestStorage, checkpoints: source } });
  return { store, storage, playtestStorage };
}

describe("story checkpoints", () => {
  it("has one file per walkthrough step with the same number and title, plus one after the epilogue", () => {
    const headings = [...readFileSync(WALKTHROUGH_PATH, "utf8").matchAll(/^### Step (\d+)\. (.+)$/gm)]
      .map((match) => [Number(match[1]), match[2]]);
    expect(built.slice(0, -1).map(({ number, title }) => [number, title])).toEqual(headings);
    expect(built.at(-1)!.number).toBe(headings.length + 1);
    expect(isCaseClosed(built.at(-1)!.record.progress)).toBe(true);
  });

  it("writes valid, distinctly named, token-free save records", () => {
    expect(new Set(built.map((c) => c.fileName)).size).toBe(built.length);
    for (const { fileName, number, record } of built) {
      expect(fileName).toMatch(CHECKPOINT_FILE_PATTERN);
      expect(parseSave(JSON.stringify(record)), fileName).not.toBeNull();
      expect(record.label).toMatch(new RegExp(`^0?${number} · Act [IV]+ · .`));
      expect(`${fileName}${record.label}`).not.toMatch(/\{\{|\}\}/);
      expect(record.progress.sleuthMode).toBe("amateur");
      // Loading must not have to repair anything.
      expect(reconcileProgress(record.progress).progress, fileName).toEqual(record.progress);
    }
  });

  it("stands the player on a valid Free-Roam pose in the step's zone", () => {
    for (const { fileName, record } of built) {
      const zoneId = record.progress.zoneId as ZoneId;
      let nav = record.nav as LevelNavSnapshot;
      expect([nav.zoneId, nav.mode], fileName).toEqual([zoneId, "free"]);
      const controller = new DualNavController({ zone: ZONE_SCENES[zoneId]!, embeddedNodePolicy: "trust-authored-shot" });
      const level = adoptedLevelForZone(zoneId);
      if (level) {
        const migrated = migrateLevelPose(level.markers, nav);
        expect(migrated.outcome, fileName).toBe("unchanged");
        nav = migrated.snapshot;
      }
      expect(controller.restore(nav).ok, fileName).toBe(true);
    }
  }, 60_000);

  it("loads every file as a test session from which the walkthrough step can be done", () => {
    for (const { fileName, number, record, node, action } of built) {
      const { store, storage, playtestStorage } = session();
      expect(store.getState().loadCheckpoint(fileName), fileName).toBe(true);
      expect(store.getState().saveProfile).toBe("playtest");
      expect(store.getState().progress.zoneId, fileName).toBe(record.progress.zoneId);
      if (number === 1) expect(store.getState().cinematic, "the opening plays").not.toBeNull();
      else expect(store.getState().seenCinematics).toEqual(record.seenCinematics);
      settle(store);
      if (node && action) {
        expect(deriveObjectives(store.getState().progress).map((o) => o.nodeId), fileName).toContain(node.nodeId);
        if (action.kind === "clock") setClock(store, action.to, node);
        else perform(store, action, node, []);
        expect(store.getState().progress.completedNodeIds, fileName).toContain(node.nodeId);
      }
      // The epilogue itself ends on the title screen, where there is nothing left to save.
      if (store.getState().phase === "playing") {
        store.getState().saveSlot("slot_2");
        expect(parseSave(playtestStorage.read("slot_2")), fileName).not.toBeNull();
      }
      expect(SAVE_SLOT_IDS.filter((slot) => storage.read(slot) !== null), "regular case slots").toEqual([]);
    }
  }, 120_000);

  it("skips invalid files and sorts the rest by name", () => {
    const good = JSON.stringify(built[0]!.record);
    const found = readCheckpoints({
      load: () => [
        { name: "b.json", json: good },
        { name: "broken.json", json: "{" },
        { name: "other.json", json: '{"version":1}' },
        { name: "a.json", json: JSON.stringify({ ...built[1]!.record, label: undefined }) },
      ],
    });
    expect(found.map((c) => [c.fileName, c.label])).toEqual([["a.json", "a"], ["b.json", built[0]!.record.label]]);
    expect(readCheckpoints({ load: () => { throw new Error("disk"); } })).toEqual([]);
    expect(readCheckpoints(undefined)).toEqual([]);
  });
});

describe("installing checkpoints", () => {
  const put = (file: string, text: string) => {
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, text);
  };
  const profile = () => {
    const userData = scratch();
    put(join(userData, "saves", "case", "slot_2.json"), "owner");
    return userData;
  };
  const build = () => {
    const directory = scratch();
    writeCheckpoints(directory, built);
    return directory;
  };

  it("replaces old generated files and touches nothing else", () => {
    const userData = profile();
    const folder = join(userData, "saves", "checkpoints");
    put(join(folder, "99-act-5-a-step-that-no-longer-exists.json"), "{}");
    put(join(folder, "my-own.json"), "mine");
    const result = installCheckpoints(build(), userData);
    expect(result.installed).toBe(built.length);
    expect(readdirSync(folder).sort()).toEqual([...built.map((c) => c.fileName), "my-own.json"].sort());
    expect(readFileSync(join(userData, "saves", "case", "slot_2.json"), "utf8")).toBe("owner");
    expect(readdirSync(join(userData, "saves")).sort()).toEqual(["case", "checkpoints"]);
  });

  it("refuses a checkpoints folder that is really somewhere else", () => {
    const userData = profile();
    const saves = join(userData, "saves");
    symlinkSync(join(saves, "case"), join(saves, "checkpoints"));
    expect(() => installCheckpoints(build(), userData)).toThrow(/Refusing/);
    expect(readdirSync(join(saves, "case"))).toEqual(["slot_2.json"]);
  });

  it("replaces a link at a checkpoint name instead of writing through it", () => {
    const userData = profile();
    const folder = join(userData, "saves", "checkpoints");
    mkdirSync(folder);
    const slot = join(userData, "saves", "case", "slot_2.json");
    symlinkSync(slot, join(folder, built[0]!.fileName));
    installCheckpoints(build(), userData);
    expect(readFileSync(slot, "utf8")).toBe("owner");
  });

  it("does nothing when there is no usable build", () => {
    const userData = profile();
    expect(() => installCheckpoints(scratch(), userData)).toThrow(/checkpoints:build/);
    const bad = scratch();
    put(join(bad, "01-act-1-bad.json"), "{}");
    expect(() => installCheckpoints(bad, userData)).toThrow(/not a valid save/);
    expect(existsSync(join(userData, "saves", "checkpoints"))).toBe(false);
  });
});
