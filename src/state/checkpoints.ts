/**
 * Read-only "checkpoints" save source: the save files in `<userData>/saves/checkpoints/`, written by
 * `npm run checkpoints:install`. The game only ever reads them; a loaded one becomes a test session
 * in the playtest profile. Desktop only: the web build has no bridge, so the list is empty there.
 */
import { parseSave, type SaveRecord } from "./save.js";

export interface CheckpointFile {
  readonly name: string;
  readonly json: string;
}

export interface CheckpointSource {
  load(): readonly CheckpointFile[];
}

export interface Checkpoint {
  readonly fileName: string;
  readonly label: string;
  readonly record: SaveRecord;
}

/** What the Electron preload exposes on `window`. */
export interface CheckpointBridgeHost {
  readonly sotggCheckpoints?: CheckpointSource;
}

export function createDefaultCheckpointSource(
  host: CheckpointBridgeHost | undefined = typeof window === "undefined" ? undefined : (window as CheckpointBridgeHost),
): CheckpointSource | undefined {
  return host?.sotggCheckpoints;
}

/** Valid checkpoints sorted by file name. Never throws: anything unreadable or invalid is left out. */
export function readCheckpoints(source: CheckpointSource | undefined): readonly Checkpoint[] {
  let files: readonly CheckpointFile[];
  try {
    files = source?.load() ?? [];
  } catch {
    return [];
  }
  return files
    .flatMap(({ name, json }) => {
      const record = parseSave(json);
      return record ? [{ fileName: name, label: record.label || name.replace(/\.json$/i, ""), record }] : [];
    })
    .sort((a, b) => (a.fileName < b.fileName ? -1 : a.fileName > b.fileName ? 1 : 0));
}
