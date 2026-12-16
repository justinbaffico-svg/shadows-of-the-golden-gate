const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const slots = ["autosave", ...Array.from({ length: 12 }, (_, index) => `slot_${index + 1}`)];
/** Windows refuses to replace or delete a file another process (antivirus, backup) holds open. */
const BUSY_CODES = new Set(["EPERM", "EBUSY", "EACCES"]);
const RETRY_DELAYS_MS = [10, 20, 40, 60, 80, 100, 120, 150, 200, 220];

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** Run a file operation, retrying for about a second while the file is busy. */
function withRetry(operation) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return operation();
    } catch (error) {
      if (!BUSY_CODES.has(error?.code) || attempt >= RETRY_DELAYS_MS.length) throw error;
      sleepSync(RETRY_DELAYS_MS[attempt]);
    }
  }
}

function profileDirectory(root, profile) {
  if (profile !== "case" && profile !== "playtest") throw new Error("Unknown save profile");
  return path.join(root, profile);
}

/** Move an unreadable save aside so the next save cannot overwrite it; it stays on disk for recovery. */
function quarantine(file) {
  try {
    fs.renameSync(file, file.replace(/\.json$/, `.corrupt-${Date.now()}.json`));
  } catch {
    // Leave it where it is; the slot simply shows as empty.
  }
}

/**
 * Read every slot of a profile. Never throws: a missing, corrupt or locked slot is skipped so the
 * game always starts. Temp files left by a crash mid-write are swept first.
 */
function loadAll(root, profile, log = console) {
  const directory = profileDirectory(root, profile);
  try {
    for (const name of fs.readdirSync(directory)) {
      if (name.startsWith(".") && name.endsWith(".tmp")) fs.rmSync(path.join(directory, name), { force: true });
    }
  } catch {
    // No profile folder yet, or it cannot be listed; reads below report per slot.
  }
  const stored = {};
  for (const slot of slots) {
    const file = path.join(directory, slot + ".json");
    try {
      const json = fs.readFileSync(file, "utf8");
      JSON.parse(json);
      stored[slot] = json;
    } catch (error) {
      if (error?.code === "ENOENT") continue;
      if (error instanceof SyntaxError) quarantine(file);
      log.warn?.(`[saves] skipped ${profile}/${slot}: ${error?.code ?? error?.message}`);
    }
  }
  return stored;
}

function persist(root, profile, slot, json) {
  const directory = profileDirectory(root, profile);
  if (!slots.includes(slot)) throw new Error("Unknown save slot");
  const destination = path.join(directory, slot + ".json");
  if (json === null) {
    withRetry(() => fs.rmSync(destination, { force: true }));
    return;
  }
  if (typeof json !== "string") throw new Error("Expected save JSON");
  JSON.parse(json);
  fs.mkdirSync(directory, { recursive: true });
  const temporary = path.join(directory, `.${slot}-${randomUUID()}.tmp`);
  try {
    fs.writeFileSync(temporary, json, { flag: "wx", mode: 0o600, flush: true });
    withRetry(() => fs.renameSync(temporary, destination));
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

/** Larger than any real save by far; keeps a stray huge file from stalling the game. */
const MAX_CHECKPOINT_BYTES = 4 * 1024 * 1024;

/**
 * Read `<root>/checkpoints/*.json`, sorted by name. Strictly read-only: nothing in that folder is
 * ever written, renamed or deleted, and a file that cannot be read is skipped.
 */
function loadCheckpoints(root, log = console) {
  const directory = path.join(root, "checkpoints");
  let names;
  try {
    names = fs.readdirSync(directory);
  } catch (error) {
    if (error?.code !== "ENOENT") log.warn?.(`[saves] cannot list checkpoints: ${error?.code ?? error?.message}`);
    return [];
  }
  const files = [];
  for (const name of names.sort()) {
    if (name.startsWith(".") || !name.toLowerCase().endsWith(".json")) continue;
    const file = path.join(directory, name);
    try {
      const stat = fs.statSync(file);
      if (!stat.isFile() || stat.size > MAX_CHECKPOINT_BYTES) continue;
      const json = fs.readFileSync(file, "utf8");
      JSON.parse(json);
      files.push({ name, json });
    } catch (error) {
      log.warn?.(`[saves] skipped checkpoint ${name}: ${error?.code ?? error?.message}`);
    }
  }
  return files;
}

module.exports = { loadAll, loadCheckpoints, persist };
