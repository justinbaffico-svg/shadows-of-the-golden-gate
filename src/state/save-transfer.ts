import { z } from "zod";
import { SAVE_SLOT_IDS, SaveRecordSchema, type SaveSlotId, type SaveStorage } from "./save.js";

/** JSON backup of every filled slot, for web builds without durable disk saves. */
export const SAVE_EXPORT_FORMAT = "sotgg.saves";
export const SAVE_EXPORT_VERSION = 1;

const SaveExportSchema = z.object({
  format: z.literal(SAVE_EXPORT_FORMAT),
  exportVersion: z.literal(SAVE_EXPORT_VERSION),
  exportedAtIso: z.string(),
  saves: z.array(SaveRecordSchema),
});

export function exportSaves(storage: SaveStorage, now: Date = new Date()): string {
  const saves: unknown[] = [];
  for (const slotId of SAVE_SLOT_IDS) {
    const raw = storage.read(slotId);
    if (!raw) continue;
    try {
      const parsed = SaveRecordSchema.safeParse(JSON.parse(raw));
      if (parsed.success) saves.push(parsed.data);
    } catch {
      // A corrupt slot is not worth exporting.
    }
  }
  return JSON.stringify({
    format: SAVE_EXPORT_FORMAT,
    exportVersion: SAVE_EXPORT_VERSION,
    exportedAtIso: now.toISOString(),
    saves,
  }, null, 2);
}

export type ImportResult =
  | {
      readonly ok: true;
      readonly slots: readonly SaveSlotId[];
      /** Set when the restore worked but will not survive closing the game (storage blocked). */
      readonly warning?: string;
    }
  | { readonly ok: false; readonly error: string };

/**
 * Validate the whole file first; nothing is written unless every record passes, so a corrupt
 * import can never leave a half-restored set of slots. Slots are restored under their own ids
 * and replace what is there.
 */
export function parseSaveExport(json: string): ImportResult & { readonly records?: readonly z.infer<typeof SaveRecordSchema>[] } {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { ok: false, error: "This file is not valid JSON." };
  }
  const parsed = SaveExportSchema.safeParse(data);
  if (!parsed.success) return { ok: false, error: "This is not a valid case file backup." };
  const ids = parsed.data.saves.map(record => record.slotId);
  if (new Set(ids).size !== ids.length) return { ok: false, error: "This backup lists the same slot twice." };
  return { ok: true, slots: ids, records: parsed.data.saves };
}

/** A write failed during import. `rolledBack` says whether every target slot was put back. */
export class SaveImportError extends Error {
  constructor(readonly rolledBack: boolean, cause: unknown) {
    super(rolledBack ? "Import failed; slots restored." : "Import failed; some slots could not be restored.", { cause });
    this.name = "SaveImportError";
  }
}

export function importSaves(
  storage: SaveStorage,
  json: string,
  onWrite?: (slotId: SaveSlotId, raw: string) => void,
): ImportResult {
  const result = parseSaveExport(json);
  if (!result.ok || !result.records) return result;
  // Remember what each target slot held so a failed write can put everything back.
  const previous = result.records.map(record => [record.slotId, storage.read(record.slotId)] as const);
  const written: [SaveSlotId, string][] = [];
  try {
    for (const record of result.records) {
      const raw = JSON.stringify(record);
      storage.write(record.slotId, raw);
      written.push([record.slotId, raw]);
    }
  } catch (error) {
    // The failing slot may be partly written too, so restore every target slot.
    let rolledBack = true;
    for (const [slotId, raw] of previous) {
      try {
        if (raw === null) storage.remove(slotId);
        else storage.write(slotId, raw);
        if (storage.read(slotId) !== raw) rolledBack = false;
      } catch {
        rolledBack = false;
      }
    }
    throw new SaveImportError(rolledBack, error);
  }
  for (const [slotId, raw] of written) onWrite?.(slotId, raw);
  return { ok: true, slots: result.slots };
}
