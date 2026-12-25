import type { SecondChanceFailure } from "./game-store.js";
import { z } from "zod";
import { SuspectIdSchema } from "../contracts/characters.js";
import { ClueIdSchema } from "../contracts/clues.js";
import { StateFlagIdSchema } from "../contracts/flags.js";
import { ItemIdSchema } from "../contracts/items.js";
import { PuzzleIdSchema, SleuthModeSchema } from "../contracts/puzzles.js";
import { EraIdSchema, TimeOfDaySchema, ZoneIdSchema } from "../contracts/zones.js";
import type { DialogueSession } from "./dialogue-runner.js";
import { currentAct, type ProgressState } from "./progression.js";
import type { SecondChanceSnapshot } from "./second-chance.js";

/**
 * Save-slot serialization.
 *
 * `SaveStorage` is the storage adapter interface. Web slots live in `localStorage` (or in memory
 * where that is unavailable, e.g. private browsing); `save-disk-storage.ts` is the disk/userData
 * adapter used by the Electron shell. There are 12 manual slots plus the autosave. The keys
 * of the older 3-slot build (`slot_1`..`slot_3`) are unchanged, so those saves load as they are.
 */

export const SAVE_SCHEMA_VERSION = 1;
export const MANUAL_SAVE_SLOT_IDS = [
  "slot_1", "slot_2", "slot_3", "slot_4", "slot_5", "slot_6",
  "slot_7", "slot_8", "slot_9", "slot_10", "slot_11", "slot_12",
] as const;
export const SAVE_SLOT_IDS = ["autosave", ...MANUAL_SAVE_SLOT_IDS] as const;
export type SaveSlotId = (typeof SAVE_SLOT_IDS)[number];
export const SAVE_LABEL_MAX_LENGTH = 120;

/** "Autosave" or "Slot 7"; the number is read from the id, so two-digit slots work. */
export function saveSlotLabel(slotId: SaveSlotId): string {
  return slotId === "autosave" ? "Autosave" : "Slot " + slotId.slice("slot_".length);
}

const ProgressStateSchema = z.object({
  sleuthMode: SleuthModeSchema,
  era: EraIdSchema,
  timeOfDay: TimeOfDaySchema,
  zoneId: ZoneIdSchema,
  flags: z.array(StateFlagIdSchema),
  everSetFlags: z.array(StateFlagIdSchema),
  inventory: z.array(ItemIdSchema),
  acquiredItemIds: z.array(ItemIdSchema).default([]),
  clues: z.array(ClueIdSchema),
  solvedPuzzleIds: z.array(PuzzleIdSchema),
  completedNodeIds: z.array(z.string()),
  triggeredNodeIds: z.array(z.string()),
  dialogueHistory: z.array(
    z.object({
      treeId: z.string(),
      nodeId: z.string(),
      lineIds: z.array(z.string()),
      choiceId: z.string().optional(),
    }),
  ),
  completedTreeIds: z.array(z.string()),
  seenChoiceKeys: z.array(z.string()),
  readDocumentIds: z.array(z.string()),
  documentClueIds: z.array(ClueIdSchema).optional(),
  revealedHintTiers: z.record(z.string(), z.number().int().min(1).max(3)),
  playSeconds: z.number().min(0),
  // Optional, so saves from before the feature load unchanged and older builds ignore it.
  theory: z.array(z.object({
    suspectId: SuspectIdSchema,
    act: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  })).optional(),
}).transform(progress => ({
  ...progress,
  acquiredItemIds: [...new Set([...progress.acquiredItemIds, ...progress.inventory])],
}));

const HazardSchema = z.union([
  z.object({ kind: z.literal("puzzle"), puzzleId: PuzzleIdSchema }),
  z.object({ kind: z.literal("snoop"), flagId: StateFlagIdSchema }),
  z.object({ kind: z.literal("trap"), flagId: StateFlagIdSchema }),
]);

const SecondChanceSnapshotSchema = z.object({
  snapshotId: z.number().int(),
  hazard: HazardSchema,
  reason: z.string(),
  progress: ProgressStateSchema,
  nav: z.unknown(),
});

const DialogueSessionSchema = z.object({
  treeId: z.string(), source: z.enum(['world','phone','second_chance','cinematic']), nodeId: z.string(),
  lineIndex: z.number().int().min(0), phase: z.enum(['lines','choices','player_line','awaiting_puzzle','ended']),
  completed: z.boolean(), pendingChoiceId: z.string().optional(), awaitingPuzzleId: PuzzleIdSchema.optional(),
  resumeNodeId: z.string().nullable().optional(), pendingZoneId: ZoneIdSchema.optional(),
});
export const SaveRecordSchema = z.object({
  version: z.literal(SAVE_SCHEMA_VERSION),
  slotId: z.enum(SAVE_SLOT_IDS),
  /** Player's case note. Optional so saves written by the 3-slot build still parse unchanged. */
  label: z.string().max(SAVE_LABEL_MAX_LENGTH).optional(),
  revision: z.number().int().positive().optional(),
  separateCopy: z.literal(true).optional(),
  savedAtIso: z.string(),
  progress: ProgressStateSchema,
  nav: z.unknown(),
  secondChance: SecondChanceSnapshotSchema.nullable(),
  seenCinematics: z.array(z.string()).optional(),
  secondChanceFailure: z.object({hazard: HazardSchema, reason:z.string(), gagTreeId:z.string().optional()}).nullable().optional(),
  dialogue: DialogueSessionSchema.nullable().optional(),
});

export interface SaveRecord {
  readonly version: typeof SAVE_SCHEMA_VERSION;
  readonly revision?: number;
  readonly separateCopy?: true;
  readonly slotId: SaveSlotId;
  readonly label?: string;
  readonly savedAtIso: string;
  readonly progress: ProgressState;
  readonly nav: unknown;
  readonly secondChance: SecondChanceSnapshot | null;
  readonly seenCinematics?: readonly string[];
  readonly secondChanceFailure?: SecondChanceFailure | null;
  readonly dialogue?: DialogueSession | null;
}

export interface SaveSummary {
  readonly slotId: SaveSlotId;
  readonly label?: string;
  readonly savedAtIso: string;
  readonly zoneId: ProgressState["zoneId"];
  readonly sleuthMode: ProgressState["sleuthMode"];
  readonly era: ProgressState["era"];
  readonly act: ReturnType<typeof currentAct>;
  readonly playSeconds: number;
  readonly completedNodeCount: number;
}

export interface SaveStorage {
  /** Serialize the revision check and replacement across tabs sharing this storage. */
  exclusive?(write: () => void): Promise<void>;
  read(slotId: SaveSlotId): string | null;
  write(slotId: SaveSlotId, json: string): void;
  remove(slotId: SaveSlotId): void;
  /** `false` when this slot only lives in memory and will be lost on reload. Omitted means durable. */
  durable?(slotId: SaveSlotId): boolean;
}

export function createMemorySaveStorage(): SaveStorage {
  const slots = new Map<SaveSlotId, string>();
  return {
    read: (slotId) => slots.get(slotId) ?? null,
    write: (slotId, json) => void slots.set(slotId, json),
    remove: (slotId) => void slots.delete(slotId),
  };
}

const STORAGE_PREFIX = "sotgg.save.v1.";

/** `localStorage`-backed slots; falls back to memory when storage is blocked or absent. */
export function createBrowserSaveStorage(profile: "case" | "playtest" = "case"): SaveStorage {
  const prefix = profile === "playtest" ? "sotgg.playtest.v1." : STORAGE_PREFIX;
  let backing: Storage | undefined;
  try {
    // Only a real browser window has durable storage worth probing.
    backing = typeof window === "undefined" ? undefined : window.localStorage;
    backing?.getItem(`${prefix}probe`);
  } catch {
    backing = undefined;
  }
  if (!backing) return { ...createMemorySaveStorage(), durable: () => false };
  const store = backing;
  const fallback = createMemorySaveStorage();
  return {
    exclusive: createSaveLock(prefix),
    durable: slotId => fallback.read(slotId) === null,
    read(slotId) {
      try {
        return store.getItem(prefix + slotId) ?? fallback.read(slotId);
      } catch {
        return fallback.read(slotId);
      }
    },
    write(slotId, json) {
      try {
        store.setItem(prefix + slotId, json);
        fallback.remove(slotId);
      } catch (error) {
        fallback.write(slotId, json);
        // An older durable save still takes priority on read. Keep the game
        // open when the requested replacement cannot actually be read back.
        if (this.read(slotId) !== json) throw error;
      }
    },
    remove(slotId) {
      fallback.remove(slotId);
      try {
        store.removeItem(prefix + slotId);
      } catch {
        // Nothing else to clean up.
      }
    },
  };
}

// Web Locks require a secure origin. On plain LAN HTTP, IndexedDB readwrite
// transactions provide the same cross-tab exclusion around the localStorage write.
function createSaveLock(name: string): (write: () => void) => Promise<void> {
  if (typeof navigator !== "undefined" && navigator.locks) {
    return write => navigator.locks.request(name, write);
  }
  let database: Promise<IDBDatabase> | undefined;
  return async write => {
    database ??= new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("sotgg.save-locks", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("locks");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    }).catch((error: unknown) => { database = undefined; throw error; });
    const db = await database;
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("locks", "readwrite");
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      tx.objectStore("locks").get(name).onsuccess = () => {
        try { write(); } catch (error) { tx.abort(); reject(error); }
      };
    });
  };
}

export type SavePayload = Pick<SaveRecord, "progress" | "nav" | "secondChance" | "seenCinematics" | "dialogue" | "secondChanceFailure" | "separateCopy" | "label">;

export function writeSave(
  storage: SaveStorage,
  slotId: SaveSlotId,
  payload: SavePayload,
  now: Date = new Date(),
  expected: string | null = null,
): SaveRecord | null {
  // Compare the whole observed record, including for v1 saves predating revision numbers.
  if (storage.read(slotId) !== expected) return null;
  const previous = parseSave(expected);
  // An omitted label keeps the slot's existing case note; an empty one clears it.
  const { label: requested, ...rest } = payload;
  const label = (requested ?? previous?.label ?? "").trim().slice(0, SAVE_LABEL_MAX_LENGTH);
  const record: SaveRecord = {
    version: SAVE_SCHEMA_VERSION,
    slotId,
    ...(label ? { label } : {}),
    revision: (previous?.revision ?? 0) + 1,
    savedAtIso: now.toISOString(),
    ...rest,
  };
  storage.write(slotId, JSON.stringify(record));
  return record;
}

/** Returns `null` for an empty, corrupt, or incompatible slot rather than throwing. */
export function readSave(storage: SaveStorage, slotId: SaveSlotId): SaveRecord | null {
  return parseSave(storage.read(slotId));
}

export function parseSave(raw: string | null): SaveRecord | null {
  if (!raw) return null;
  try {
    const parsed = SaveRecordSchema.safeParse(JSON.parse(raw));
    return parsed.success ? (parsed.data as SaveRecord) : null;
  } catch {
    return null;
  }
}

export function summarizeSave(record: SaveRecord): SaveSummary {
  return {
    slotId: record.slotId,
    ...(record.label ? { label: record.label } : {}),
    savedAtIso: record.savedAtIso,
    zoneId: record.progress.zoneId,
    sleuthMode: record.progress.sleuthMode,
    era: record.progress.era,
    act: currentAct(record.progress),
    playSeconds: record.progress.playSeconds,
    completedNodeCount: record.progress.completedNodeIds.length,
  };
}

export function listSaves(storage: SaveStorage): readonly SaveSummary[] {
  const summaries: SaveSummary[] = [];
  for (const slotId of SAVE_SLOT_IDS) {
    const record = readSave(storage, slotId);
    if (record) summaries.push(summarizeSave(record));
  }
  return summaries;
}

export function latestSave(storage: SaveStorage): SaveRecord | null {
  let latest: SaveRecord | null = null;
  for (const slotId of SAVE_SLOT_IDS) {
    const record = readSave(storage, slotId);
    if (record && (!latest || record.savedAtIso > latest.savedAtIso)) latest = record;
  }
  return latest;
}
