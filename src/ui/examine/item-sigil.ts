import { CANONICAL_ITEMS, type ItemCategory, type ItemId } from "../../contracts/items.js";

/** Two-letter sigil so every item is distinguishable before its painted art exists. */
export function itemSigil(itemId: ItemId): string {
  const words = CANONICAL_ITEMS[itemId].displayName
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 || /\d/.test(word));
  return ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? "")).toUpperCase() || "··";
}

/** Card colour for the art fallback, one per item category. */
export const ITEM_CATEGORY_COLORS: Readonly<Record<ItemCategory, string>> = {
  key_tool: "#7a5c2a",
  electrical_part: "#2f5f68",
  historical_artifact: "#6a4630",
  triad_ring: "#8a6a1c",
  forensic_media: "#3f4766",
  currency_collectible: "#566238",
  throwback_1907: "#6a3a4c",
};
