/**
 * Copies release/checkpoints/*.json into the desktop game's `saves/checkpoints/` folder.
 * Run: npm run checkpoints:build && npm run checkpoints:install
 *
 * It only ever writes inside a real folder called `checkpoints`: the regular and test case files
 * next door are never opened, written or removed. Pass --user-data-dir=<dir> to target another
 * profile folder (testing).
 */
import {
  copyFileSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync,
} from "node:fs";
import { homedir } from "node:os";
import { basename, join, resolve as resolvePath } from "node:path";
import { pathToFileURL } from "node:url";
import { parseSave } from "../src/state/save.js";
import { CHECKPOINT_FILE_PATTERN, CHECKPOINTS_OUTPUT } from "./build-checkpoints.js";

/** Electron's userData folder for this game (package.json `name`). */
export function defaultUserData(platform: NodeJS.Platform = process.platform, home = homedir()): string {
  const app = "shadows-of-the-golden-gate";
  if (platform === "darwin") return join(home, "Library", "Application Support", app);
  if (platform === "win32") return join(process.env.APPDATA ?? join(home, "AppData", "Roaming"), app);
  return join(process.env.XDG_CONFIG_HOME ?? join(home, ".config"), app);
}

/** Create `<userData>/saves/checkpoints` and refuse if it is really somewhere else (a link, a file). */
function checkpointsFolder(userData: string): string {
  const saves = join(resolvePath(userData), "saves");
  mkdirSync(saves, { recursive: true });
  const destination = join(saves, "checkpoints");
  const refuse = (why: string) => new Error(`Refusing to install: ${destination} ${why}.`);
  const existing = lstatSync(destination, { throwIfNoEntry: false });
  if (existing?.isSymbolicLink()) throw refuse("is a link to another place");
  if (existing && !existing.isDirectory()) throw refuse("is not a folder");
  if (!existing) mkdirSync(destination);
  const real = realpathSync(destination);
  // Compared without case: macOS may keep an existing folder as "Checkpoints".
  if (basename(real).toLowerCase() !== "checkpoints" || real.toLowerCase() !== join(realpathSync(saves), "checkpoints").toLowerCase()) {
    throw refuse(`resolves to ${real}`);
  }
  return real;
}

export function installCheckpoints(source: string, userData: string): { readonly folder: string; readonly installed: number } {
  let names: string[];
  try {
    names = readdirSync(source).filter((name) => CHECKPOINT_FILE_PATTERN.test(name)).sort();
  } catch {
    names = [];
  }
  if (names.length === 0) throw new Error(`No checkpoints in ${source}. Run: npm run checkpoints:build`);
  // Check everything before touching the folder, so a bad build never replaces a good one.
  for (const name of names) {
    if (!parseSave(readFileSync(join(source, name), "utf8"))) throw new Error(`${name} is not a valid save file.`);
  }
  const folder = checkpointsFolder(userData);
  for (const name of names) {
    // Copy beside, then rename over: a link planted at the name is replaced, never followed.
    const temporary = join(folder, `.${name}.tmp`);
    rmSync(temporary, { force: true });
    copyFileSync(join(source, name), temporary);
    renameSync(temporary, join(folder, name));
  }
  // Old generated files only; anything else the player put in the folder stays.
  for (const name of readdirSync(folder)) {
    if (CHECKPOINT_FILE_PATTERN.test(name) && !names.includes(name)) rmSync(join(folder, name));
  }
  return { folder, installed: names.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolvePath(process.argv[1])).href) {
  const flag = process.argv.find((arg) => arg.startsWith("--user-data-dir="));
  const userData = flag ? flag.slice("--user-data-dir=".length) : defaultUserData();
  const { folder, installed } = installCheckpoints(CHECKPOINTS_OUTPUT, userData);
  console.log(`Installed ${installed} checkpoints into ${folder}`);
  process.exit(0);
}
