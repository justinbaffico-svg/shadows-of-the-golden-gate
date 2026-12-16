# Hidden-detail rectangles adjusted after the painted art landed

Contact sheets with every rectangle drawn on its image: `detail-rects-items.jpg` (35 item fronts, drawn with the final rectangles) and `detail-rects-backs.jpg` (8 item backs and 4 document backs). Rects are `[x, y, w, h]` in 0..1. No detail text changed. Only rectangles that clearly missed the painted feature were moved; the other 104 of 109 checked sit on their features. Document fronts were not re-checked (they were placed on the real plates earlier).

| detailId | File | Old rect | New rect | Why |
| :--- | :--- | :--- | :--- | :--- |
| `item_iron_sash_weights__stamps` | `src/data/examine/items.ts` | 0.2, 0.12, 0.6, 0.25 | 0.1, 0.27, 0.8, 0.15 | The 20, 15 and 7 stamps sit at the shoulder of each cylinder, below the old rect, which covered the lifting rings. |
| `item_fort_point_ordnance_pass__tiers` | `src/data/examine/items.ts` | 0.1, 0.45, 0.8, 0.25 | 0.1, 0.56, 0.8, 0.2 | The printed tiers line sits lower on the tag; the old rect missed the second line. |
| `item_rogue_lora_transceiver__frequency` | `src/data/examine/items.ts` | 0.15, 0.3, 0.4, 0.25 | 0.15, 0.42, 0.4, 0.2 | "915MHz" is on the lower half of the case face; the old rect ended just above it. |
| `item_1915_scintillator_color_gobos__colors` | `src/data/examine/items.ts` | 0.1, 0.1, 0.8, 0.5 | 0.1, 0.08, 0.8, 0.62 | The lower two filters (emerald, cobalt) were cut off. |
| `item_artifact_sentinel_ring__gear_train` | `src/data/examine/items.ts` | 0.3, 0.3, 0.4, 0.4 | 0.2, 0.23, 0.5, 0.62 | The gear teeth run around the inside of the band; the old rect covered only the empty centre. |
