import { useEffect, useRef, useState } from "react";
import { availableItemArt } from "../art/items-manifest.js";
import { CANONICAL_ITEMS, type ItemId } from "../contracts/items.js";
import {
  documentsForItem,
  useGameStore,
  useTokenResolver,
  visibleInventory,
  type CombineResult,
  type InventoryTrayVisibility,
} from "../state/index.js";
import { PanelFrame, Prompt } from "./common.js";
import { itemSigil } from "./examine/item-sigil.js";

/** The painted tray icon once its art has landed, otherwise the two-letter sigil. */
function SlotIcon({ itemId }: { readonly itemId: ItemId }) {
  const art = availableItemArt(itemId);
  if (art) return <img className="nd-slot__icon" src={art.icon} alt="" aria-hidden="true" width={32} height={32} />;
  return (
    <span className="nd-slot__sigil" aria-hidden="true">
      {itemSigil(itemId)}
    </span>
  );
}

function describeCombine(result: CombineResult, amateur: boolean, resolve: (t: string) => string): string {
  switch (result.kind) {
    case "document":
      return resolve(`These belong with: ${result.document.title}`);
    case "story_pair":
      if (!amateur) return "They fit the same mechanism somewhere in this city.";
      return resolve(
        result.availableNow
          ? `These work together — try them at: ${result.node.title}`
          : `These will work together later: ${result.node.title}`,
      );
    case "no_match":
      return "Those two have nothing to say to each other.";
  }
}

/**
 * Inventory Tray: a always-visible strip of carried items. Selecting one makes it the active
 * item (L1/R1 cycle it in free-roam); opening it shows the inspection card, its lore document
 * and the combine picker.
 */
export function InventoryTray({ visibility = "visible" }: { readonly visibility?: InventoryTrayVisibility } = {}) {
  // The satchel as seen: a ring the culprit snatched back stays held for the story but is not shown.
  const held = useGameStore((state) => state.progress.inventory);
  const flags = useGameStore((state) => state.progress.flags);
  const inventory = visibleInventory({ inventory: held, flags });
  const sleuthMode = useGameStore((state) => state.progress.sleuthMode);
  const selectedItemId = useGameStore((state) => state.selectedItemId);
  const panel = useGameStore((state) => state.panel);
  const selectItem = useGameStore((state) => state.selectItem);
  const openPanel = useGameStore((state) => state.openPanel);
  const closePanel = useGameStore((state) => state.closePanel);
  const combine = useGameStore((state) => state.combineInventoryItems);
  const openDocument = useGameStore((state) => state.openDocument);
  const openExamine = useGameStore((state) => state.openExamine);
  const resolve = useTokenResolver();
  const [combineWith, setCombineWith] = useState<ItemId | null>(null);
  const [combineNote, setCombineNote] = useState<string | null>(null);

  const selected = selectedItemId && inventory.includes(selectedItemId) ? selectedItemId : null;
  const inspected = selected ? CANONICAL_ITEMS[selected] : null;

  const pick = (itemId: ItemId) => {
    if (combineWith && combineWith !== itemId) {
      const result = combine(combineWith, itemId);
      setCombineNote(describeCombine(result, sleuthMode === "amateur", resolve));
      setCombineWith(null);
      return;
    }
    selectItem(itemId);
    setCombineNote(null);
    openPanel("inventory");
  };

  const hidden = visibility === "hidden";

  // A long satchel scrolls. New finds join at the far end, so show that end when the tray appears
  // and whenever something is added; cycling with the keys keeps the active item in view.
  const tray = useRef<HTMLDivElement>(null);
  const shown = visibility !== "collapsed";
  const count = inventory.length;
  useEffect(() => {
    const element = tray.current;
    if (element) element.scrollLeft = element.scrollWidth;
  }, [count, shown]);
  useEffect(() => {
    if (selected) tray.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [selected]);
  // A plain mouse wheel only scrolls up and down; carry it across the tray.
  useEffect(() => {
    const element = tray.current;
    if (!element) return undefined;
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || element.scrollWidth <= element.clientWidth) return;
      event.preventDefault();
      element.scrollLeft += event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [shown]);

  return (
    <>
      {visibility !== "collapsed" && (
        <div
          ref={tray}
          className="nd-hud-frame nd-inventory"
          data-hud-vis={visibility}
          aria-hidden={hidden ? "true" : undefined}
          inert={hidden ? true : undefined}
          role="toolbar"
          aria-label="Inventory"
        >
          {inventory.length === 0 && (
            <span className="nd-btn nd-slot nd-slot--empty" aria-hidden="true">
              Empty
            </span>
          )}
          {inventory.map((itemId) => (
            <button
              key={itemId}
              type="button"
              className="nd-btn nd-slot nd-hud-interactive"
              aria-pressed={selected === itemId}
              title={resolve(CANONICAL_ITEMS[itemId].displayName)}
              onClick={() => pick(itemId)}
            >
              <SlotIcon itemId={itemId} />
              <span>{resolve(CANONICAL_ITEMS[itemId].displayName)}</span>
            </button>
          ))}
        </div>
      )}

      {panel === "inventory" && (
        <PanelFrame
          title={inspected ? resolve(inspected.displayName) : "Inventory"}
          narrow
          onClose={() => {
            setCombineWith(null);
            setCombineNote(null);
            closePanel();
          }}
        >
          {!inspected && <p className="nd-muted">Nothing selected. Pick an item from the tray.</p>}
          {inspected && selected && (
            <div className="nd-list">
              <article className="nd-card">
                <p>{resolve(inspected.inspectionDescription)}</p>
                <p className="nd-muted">
                  {inspected.isReusable ? "Kept after use." : "Used up when it does its job."}
                </p>
              </article>

              <button
                type="button"
                className="nd-btn nd-btn--primary nd-hud-interactive"
                data-hud-default
                onClick={() => openExamine({ kind: "item", itemId: selected })}
              >
                Examine
              </button>

              {documentsForItem(selected).map((doc) => (
                <button
                  key={doc.docId}
                  type="button"
                  className="nd-btn nd-hud-interactive"
                  onClick={() => openDocument(doc.docId)}
                >
                  Read: {resolve(doc.title)}
                </button>
              ))}

              <button
                type="button"
                className="nd-btn nd-hud-interactive"
                aria-pressed={combineWith === selected}
                disabled={inventory.length < 2}
                onClick={() => {
                  setCombineNote(null);
                  setCombineWith(combineWith === selected ? null : selected);
                }}
              >
                {combineWith === selected ? "Pick a second item…" : "Combine with…"}
              </button>

              {combineWith === selected && (
                <div className="nd-segmented" role="group" aria-label="Combine with">
                  {inventory
                    .filter((itemId) => itemId !== selected)
                    .map((itemId) => (
                      <button
                        key={itemId}
                        type="button"
                        className="nd-btn nd-hud-interactive"
                        onClick={() => pick(itemId)}
                      >
                        {resolve(CANONICAL_ITEMS[itemId].displayName)}
                      </button>
                    ))}
                </div>
              )}

              {combineNote && (
                <p className="nd-card" role="status">
                  {combineNote}
                </p>
              )}

              <p className="nd-muted">
                <Prompt action="cycle_item_next" context="free" label="Next item" />{" "}
                <Prompt action="cycle_item_prev" context="free" label="Previous item" />
              </p>
            </div>
          )}
        </PanelFrame>
      )}
    </>
  );
}
