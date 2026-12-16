import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAVE_SLOT_IDS } from "../src/state/save.ts";
import saves from "./save-files.cjs";

describe("desktop save files", () => {
  let root;
  beforeEach(() => { root = fs.mkdtempSync(path.join(os.tmpdir(), "sotgg-saves-")); });
  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("round-trips every game slot and keeps regular and test cases separate", () => {
    const expected = {};
    for (const slot of SAVE_SLOT_IDS) {
      expected[slot] = JSON.stringify({ slot });
      saves.persist(root, "case", slot, expected[slot]);
    }
    saves.persist(root, "playtest", "slot_1", "{}");
    expect(saves.loadAll(root, "case")).toEqual(expected);
    expect(saves.loadAll(root, "playtest")).toEqual({ slot_1: "{}" });
  });

  it("renames a complete file over the old save in the same directory", () => {
    saves.persist(root, "case", "slot_3", '{"revision":1}');
    const rename = fs.renameSync;
    const observed = vi.spyOn(fs, "renameSync").mockImplementation((temporary, destination) => {
      expect(path.dirname(temporary)).toBe(path.dirname(destination));
      expect(fs.readFileSync(destination, "utf8")).toBe('{"revision":1}');
      expect(fs.readFileSync(temporary, "utf8")).toBe('{"revision":2}');
      rename(temporary, destination);
    });
    saves.persist(root, "case", "slot_3", '{"revision":2}');
    expect(observed).toHaveBeenCalledOnce();
    expect(saves.loadAll(root, "case")).toEqual({ slot_3: '{"revision":2}' });
  });

  it("preserves the prior save and cleans up after a failed replacement", () => {
    saves.persist(root, "case", "slot_3", "{}");
    vi.spyOn(fs, "renameSync").mockImplementation(() => { throw new Error("disk error"); });
    expect(() => saves.persist(root, "case", "slot_3", '{"new":true}')).toThrow("disk error");
    expect(fs.readdirSync(path.join(root, "case"))).toEqual(["slot_3.json"]);
    expect(saves.loadAll(root, "case")).toEqual({ slot_3: "{}" });
  });

  it("reads checkpoints by name, skipping bad entries, without changing the folder", () => {
    const folder = path.join(root, "checkpoints");
    expect(saves.loadCheckpoints(root)).toEqual([]);
    fs.mkdirSync(path.join(folder, "folder.json"), { recursive: true });
    for (const [name, text] of [["b.json", "{}"], ["a any name.JSON", "[]"], ["bad.json", "{"], ["notes.txt", "{}"], [".x.tmp", "{}"]]) {
      fs.writeFileSync(path.join(folder, name), text);
    }
    const before = fs.readdirSync(folder).sort();
    expect(saves.loadCheckpoints(root, { warn() {} })).toEqual([
      { name: "a any name.JSON", json: "[]" },
      { name: "b.json", json: "{}" },
    ]);
    expect(fs.readdirSync(folder).sort()).toEqual(before);
    expect(() => saves.persist(root, "checkpoints", "slot_1", "{}")).toThrow("Unknown save profile");
  });

  it("deletes only the chosen slot and accepts a repeated delete", () => {
    saves.persist(root, "case", "autosave", "{}");
    saves.persist(root, "case", "slot_1", "{}");
    saves.persist(root, "case", "slot_1", null);
    saves.persist(root, "case", "slot_1", null);
    expect(saves.loadAll(root, "case")).toEqual({ autosave: "{}" });
  });

  it("skips corrupt JSON at startup, preserves it for recovery, and loads other slots", () => {
    saves.persist(root, "case", "slot_1", "{}");
    const corrupt = path.join(root, "case", "slot_2.json");
    fs.writeFileSync(corrupt, "{truncated");
    expect(saves.loadAll(root, "case", { warn: () => undefined })).toEqual({ slot_1: "{}" });
    const kept = fs.readdirSync(path.join(root, "case")).find(name => name.startsWith("slot_2.corrupt-"));
    expect(kept && fs.readFileSync(path.join(root, "case", kept), "utf8")).toBe("{truncated");
    expect(fs.existsSync(corrupt)).toBe(false);
    expect(() => saves.persist(root, "case", "slot_1", "{bad")).toThrow();
    expect(saves.loadAll(root, "case").slot_1).toBe("{}");
  });

  it("restricts IPC file access to game profiles and slots", () => {
    expect(() => saves.loadAll(root, "..")).toThrow("Unknown save profile");
    expect(() => saves.persist(root, "case", "../outside", "{}")).toThrow("Unknown save slot");
    expect(fs.readdirSync(root)).toEqual([]);
  });

  it("never throws from loadAll: a locked slot is skipped and the rest still load", () => {
    saves.persist(root, "case", "slot_1", '{"ok":1}');
    saves.persist(root, "case", "slot_2", '{"ok":2}');
    const read = fs.readFileSync;
    vi.spyOn(fs, "readFileSync").mockImplementation((file, ...rest) => {
      if (String(file).endsWith("slot_1.json")) throw Object.assign(new Error("locked"), { code: "EBUSY" });
      return read(file, ...rest);
    });
    const log = { warn: vi.fn() };
    expect(saves.loadAll(root, "case", log)).toEqual({ slot_2: '{"ok":2}' });
    expect(log.warn).toHaveBeenCalledTimes(1);
  });

  it("moves a corrupt save aside so the next save cannot overwrite it", () => {
    fs.mkdirSync(path.join(root, "case"), { recursive: true });
    fs.writeFileSync(path.join(root, "case", "autosave.json"), "{not json");
    expect(saves.loadAll(root, "case", { warn: () => undefined })).toEqual({});
    const names = fs.readdirSync(path.join(root, "case"));
    expect(names.some(name => /^autosave\.corrupt-\d+\.json$/.test(name))).toBe(true);
    expect(names).not.toContain("autosave.json");
  });

  it("sweeps temp files left by a crash mid-write", () => {
    fs.mkdirSync(path.join(root, "case"), { recursive: true });
    fs.writeFileSync(path.join(root, "case", ".slot_4-dead.tmp"), "{}");
    saves.loadAll(root, "case");
    expect(fs.readdirSync(path.join(root, "case"))).toEqual([]);
  });

  it("retries a rename that Windows refuses while another process holds the file", () => {
    const rename = fs.renameSync;
    let failures = 2;
    vi.spyOn(fs, "renameSync").mockImplementation((from, to) => {
      if (failures-- > 0) throw Object.assign(new Error("busy"), { code: "EPERM" });
      return rename(from, to);
    });
    saves.persist(root, "case", "slot_5", '{"kept":true}');
    expect(saves.loadAll(root, "case")).toEqual({ slot_5: '{"kept":true}' });
  });
});
