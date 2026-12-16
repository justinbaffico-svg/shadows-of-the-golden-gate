import type { ItemId } from "../contracts/items.js";

/**
 * Painted item art for the Examine overlay and the inventory tray (docs/12 section 1.5).
 *
 * Paths are fixed; the files are produced by slice E2. While `available` is false the overlay
 * shows the two-letter sigil on a category-coloured card and the tray keeps its sigil, so the
 * only change needed when a file lands is `available: true` on that item.
 *
 * `back` is listed only for items whose `ExamineSpec` has a back face (slice E3).
 */
export interface ItemArtAsset {
  /** 1024x1024 WebP, transparent background for cutouts. */
  readonly front: string;
  /** Same format; only for two-sided items. */
  readonly back?: string;
  /** 128x128 WebP cropped from the front; replaces the tray sigil. */
  readonly icon: string;
  readonly available: boolean;
}

const ITEM_ART_DIR = "/assets/art/items";

export function itemArtPaths(itemId: ItemId): { readonly front: string; readonly back: string; readonly icon: string } {
  return {
    front: `${ITEM_ART_DIR}/${itemId}__front.webp`,
    back: `${ITEM_ART_DIR}/${itemId}__back.webp`,
    icon: `${ITEM_ART_DIR}/${itemId}__icon.webp`,
  };
}

function entry(itemId: ItemId, available: boolean, hasBack = false): ItemArtAsset {
  const { front, back, icon } = itemArtPaths(itemId);
  return hasBack ? { front, back, icon, available } : { front, icon, available };
}

export const ITEM_ART_MANIFEST: Readonly<Record<ItemId, ItemArtAsset>> = {
  item_silver_trident_cufflink: entry("item_silver_trident_cufflink", true, true),
  item_glass_fuses_set: entry("item_glass_fuses_set", true),
  item_iron_sash_weights: entry("item_iron_sash_weights", true),
  item_rolltop_desk_key: entry("item_rolltop_desk_key", true),
  item_sf_clipper_transit_pass: entry("item_sf_clipper_transit_pass", true, true),
  item_ordnance_map_half_a: entry("item_ordnance_map_half_a", true, true),
  item_wigwag_cipher_disc: entry("item_wigwag_cipher_disc", true),
  item_fort_point_ordnance_pass: entry("item_fort_point_ordnance_pass", true, true),
  item_silver_wharf_quarters: entry("item_silver_wharf_quarters", true),
  item_coco_fog_crisp_bar: entry("item_coco_fog_crisp_bar", true),
  item_brass_bell_charm: entry("item_brass_bell_charm", true),
  item_otis_substation_wrench: entry("item_otis_substation_wrench", true),
  item_rogue_lora_transceiver: entry("item_rogue_lora_transceiver", true),
  item_helmholtz_resonator_gauge: entry("item_helmholtz_resonator_gauge", true),
  item_wooden_elevation_quoins: entry("item_wooden_elevation_quoins", true),
  item_artifact_bastion_ring: entry("item_artifact_bastion_ring", true, true),
  item_civil_war_ramrod_hook_kit: entry("item_civil_war_ramrod_hook_kit", true),
  item_rusted_sluice_valve_wheel: entry("item_rusted_sluice_valve_wheel", true),
  item_ada_copper_stereoscope: entry("item_ada_copper_stereoscope", true),
  item_1907_commutator_brush_set: entry("item_1907_commutator_brush_set", true),
  item_1907_meniscus_lens: entry("item_1907_meniscus_lens", true),
  item_1907_sea_cliff_ring: entry("item_1907_sea_cliff_ring", true),
  item_otis_cabinet_hex_key: entry("item_otis_cabinet_hex_key", true),
  item_infrared_prism_mirror: entry("item_infrared_prism_mirror", true),
  item_artifact_sea_cliff_ring: entry("item_artifact_sea_cliff_ring", true, true),
  item_wayfarer_lidar_capture_drive: entry("item_wayfarer_lidar_capture_drive", true),
  item_crissy_field_ordnance_ledger_key: entry("item_crissy_field_ordnance_ledger_key", true),
  item_pier43_fog_bell_mallet: entry("item_pier43_fog_bell_mallet", true),
  item_cloned_voicemail_microcassette: entry("item_cloned_voicemail_microcassette", true, true),
  item_1915_scintillator_color_gobos: entry("item_1915_scintillator_color_gobos", true),
  item_1915_brass_exposition_chimes: entry("item_1915_brass_exposition_chimes", true),
  item_artifact_sentinel_ring: entry("item_artifact_sentinel_ring", true, true),
  item_powerhouse_synchroscope_fuse: entry("item_powerhouse_synchroscope_fuse", true),
  item_broadway_citadel_hatch_key: entry("item_broadway_citadel_hatch_key", true),
  item_1854_octagonal_gold_slugs: entry("item_1854_octagonal_gold_slugs", true),
};

/** Art for an item, or `undefined` while its files have not landed. */
export function availableItemArt(itemId: ItemId): ItemArtAsset | undefined {
  const art = ITEM_ART_MANIFEST[itemId];
  return art.available ? art : undefined;
}
