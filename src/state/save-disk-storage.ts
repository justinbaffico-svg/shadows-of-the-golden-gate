import {
  createBrowserSaveStorage,
  createMemorySaveStorage,
  SAVE_SLOT_IDS,
  type SaveSlotId,
  type SaveStorage,
} from "./save.js";

/**
 * Disk / `userData` storage adapter for the Electron preload.
 *
 * `SaveStorage` is synchronous, so the shell's preload script hands over every stored slot at
 * startup (`loadAll`, e.g. read from `app.getPath("userData")`) and receives each change through
 * `persist` (`null` deletes the file). Writes should be atomic (temp file then rename) on that side.
 */
export interface DiskSaveBridge {
  loadAll(): Partial<Record<SaveSlotId, string>>;
  persist(slotId: SaveSlotId, json: string | null): void;
}

export function createDiskSaveStorage(bridge: DiskSaveBridge): SaveStorage {
  const cache = createMemorySaveStorage();
  const stored = bridge.loadAll();
  for (const slotId of SAVE_SLOT_IDS) {
    const json = stored[slotId];
    if (typeof json === "string") cache.write(slotId, json);
  }
  return {
    read: slotId => cache.read(slotId),
    write(slotId, json) {
      // Persist first: a failed disk write must not look saved.
      bridge.persist(slotId, json);
      cache.write(slotId, json);
    },
    remove(slotId) {
      bridge.persist(slotId, null);
      cache.remove(slotId);
    },
  };
}

/** What the Electron preload exposes on `window`, one bridge per save profile. */
export interface DiskSaveBridgeHost {
  readonly sotggDiskSaves?: Partial<Record<"case" | "playtest", DiskSaveBridge>>;
}

/** Disk-backed slots when a shell provides the bridge; otherwise `localStorage` as before. */
export function createDefaultSaveStorage(
  profile: "case" | "playtest" = "case",
  host: DiskSaveBridgeHost | undefined = typeof window === "undefined" ? undefined : (window as DiskSaveBridgeHost),
): SaveStorage {
  const bridge = host?.sotggDiskSaves?.[profile];
  return bridge ? createDiskSaveStorage(bridge) : createBrowserSaveStorage(profile);
}
