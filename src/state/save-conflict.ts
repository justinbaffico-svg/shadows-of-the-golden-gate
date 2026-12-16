import { MANUAL_SAVE_SLOT_IDS, saveSlotLabel, type SaveStorage, type SaveSlotId } from "./save.js";

export interface CopyDestination {
  slot: SaveSlotId;
  expected: string | null;
}

export type SaveConflictChoice = "reload" | "cancel" | SaveSlotId;

export function copyDestinations(storage: SaveStorage, source: SaveSlotId): CopyDestination[] {
  const candidates = (MANUAL_SAVE_SLOT_IDS as readonly SaveSlotId[]).filter(slot => slot !== source)
    .map(slot => ({ slot, expected: storage.read(slot) }));
  const empty = candidates.find(candidate => candidate.expected === null);
  return empty ? [empty] : candidates;
}

/** Keep the choice modal even when a story beat autosaves behind another panel. */
export function chooseSaveConflict(
  source: SaveSlotId,
  destinations: readonly CopyDestination[],
): Promise<SaveConflictChoice> {
  const label = saveSlotLabel;
  const dialog = document.createElement("dialog");
  dialog.className = "nd-scrim";
  dialog.setAttribute("aria-label", "Case file changed in another tab");
  const card = document.createElement("section");
  card.className = "nd-hud-frame nd-panel__body";
  dialog.append(card);
  const message = document.createElement("p");
  message.textContent = `${label(source)} changed in another tab. Reload it or keep this session as a separate copy.`;
  card.append(message);
  return new Promise(resolve => {
    const finish = (choice: SaveConflictChoice) => {
      dialog.close();
      dialog.remove();
      resolve(choice);
    };
    const button = (text: string, choice: SaveConflictChoice) => {
      const element = document.createElement("button");
      element.type = "button";
      element.className = "nd-btn nd-hud-interactive";
      element.textContent = text;
      element.onclick = () => finish(choice);
      card.append(element);
    };
    button("Reload newer save", "reload");
    for (const { slot, expected } of destinations) {
      button(expected !== null ? `Replace ${label(slot)} with this copy` : `Save separate copy in ${label(slot)}`, slot);
    }
    button("Keep playing without saving", "cancel");
    dialog.oncancel = event => {
      event.preventDefault();
      finish("cancel");
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}
