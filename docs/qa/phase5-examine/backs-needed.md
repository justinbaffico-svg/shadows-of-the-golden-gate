# Back faces that need art (handoff from slice E3 to slice E2)

These 12 subjects have a `back` face with hidden details in `src/data/examine/items.ts` and `src/data/examine/documents.ts`. Each `back.src` already points at the path below (docs/12 section 1.5). Budget check: 8 item backs (limit 12) and 4 document backs (limit 8).

Paint each back so the listed features sit inside the given rect. Rects are `[x, y, w, h]` in 0..1 on the back image as the viewer sees it after Flip, origin top-left. Lettering only where noted, and then exactly as written. Character names never appear as lettering.

## Item backs (1024x1024 WebP, transparent background, same light and style as the front)

| Item | File | Paint | Rect(s) |
| :--- | :--- | :--- | :--- |
| Silver twin-trident cufflink | `public/assets/art/items/item_silver_trident_cufflink__back.webp` | Reverse of the cufflink with its toggle; a small sterling hallmark just below the toggle (no words needed) | hallmark `[0.35, 0.55, 0.3, 0.25]` |
| SF Bay heritage and EV transit pass | `public/assets/art/items/item_sf_clipper_transit_pass__back.webp` | Card back with "ALL-ACCESS" printed across the middle | `[0.1, 0.3, 0.8, 0.4]` |
| 1864 harbor defense map, west sheet | `public/assets/art/items/item_ordnance_map_half_a__back.webp` | Linen backing glued to the reverse, torn edge now on the left (west and east swap after Flip) | `[0.1, 0.1, 0.7, 0.8]` |
| Fort Point casemate clearance pass | `public/assets/art/items/item_fort_point_ordnance_pass__back.webp` | Pass back with an ink signature line in the lower part (signature scrawl, illegible) | `[0.15, 0.6, 0.7, 0.2]` |
| Bastion Ring (Triad #1) | `public/assets/art/items/item_artifact_bastion_ring__back.webp` | Ring tilted so the inside of the band faces the viewer, with two rows of fine etched marks inside the band (no legible numbers needed) | row 1 `[0.3, 0.3, 0.4, 0.2]`, row 2 `[0.3, 0.52, 0.4, 0.2]` |
| Sea-Cliff Ring (Triad #2, 2026) | `public/assets/art/items/item_artifact_sea_cliff_ring__back.webp` | Reverse of the ring; the lower edge shaped to interlock with another ring; ring centre clear | edge `[0.25, 0.7, 0.5, 0.22]`, centre `[0.3, 0.3, 0.4, 0.3]` |
| Sentinel Ring (Triad #3) | `public/assets/art/items/item_artifact_sentinel_ring__back.webp` | Ring tilted to show the inner edge of the band, where it would engage a gear train | `[0.3, 0.3, 0.4, 0.4]` |
| 1:30 AM harbor dispatch voicemail | `public/assets/art/items/item_cloned_voicemail_microcassette__back.webp` | Reverse of the cassette with a paper label across the middle (writing may be illegible) | `[0.15, 0.3, 0.7, 0.35]` |

When a back lands, also add `back: itemArtPaths(itemId).back` to that item's entry in `src/art/items-manifest.ts` (the manifest test there currently expects no `back`, so update the test in the same change).

## Document backs (1200x900 WebP, same paper as the plate)

| Document | File | Paint | Rect(s) |
| :--- | :--- | :--- | :--- |
| Leather engineering diary, Sept 6, 1907 (`doc_1907_ada_sea_cave_leather_diary`) | `public/assets/art/plates/docs/doc_1907_ada_sea_cave_leather_diary__back.webp` | Inside front cover, salt-stained morocco leather on the left, flyleaf on the right with a modern block-letter pencil note (docs/09 panel P09). Any stamp on the leather is initials only | leather `[0.1, 0.25, 0.35, 0.5]`, pencil note `[0.55, 0.25, 0.35, 0.45]` |
| Golden Gate Oracle patent (`doc_1907_golden_gate_oracle_patent`) | `public/assets/art/plates/docs/doc_1907_golden_gate_oracle_patent__back.webp` | Back of the schematic sheet with a paper drayage tag tied or pinned on the upper right; a few faded exhibition stamps below it | tag `[0.55, 0.15, 0.3, 0.35]`, stamps `[0.55, 0.55, 0.35, 0.25]` |
| Summons letter (`doc_2026_eleanor_flight_summons_letter`) | `public/assets/art/plates/docs/doc_2026_eleanor_flight_summons_letter__back.webp` | Back of the letter with a curatorial appraisal card clipped on, and a short handwritten note strip below it | card `[0.15, 0.2, 0.7, 0.45]`, note `[0.15, 0.7, 0.7, 0.15]` |
| Salvage pawn tickets and arrears (`doc_2026_julian_north_beach_pawn_and_arrears`) | `public/assets/art/plates/docs/doc_2026_julian_north_beach_pawn_and_arrears__back.webp` | Back of ticket NB-4510 with a handwritten sticky note in the centre | `[0.3, 0.25, 0.4, 0.4]` |

## Known gap until the art lands

Checked in a real browser (Chromium, port 5264) on 2026-11-17:

- Item backs fall back correctly while the item's manifest entry is `available: false`: Flip shows the mirrored, darkened sigil card.
- Document backs do not fall back. `ExamineOverlay` renders an `<img>` for any `back.src`, with no `onError` handling, so a missing document back shows the browser's broken-image icon and the alt text over the paper tint. The same will happen to an item back once that item is marked `available: true` without its `__back.webp`.

Fix for the integrator (in `src/ui/examine/ExamineOverlay.tsx`, outside slice E3): when a face image fails to load, render the generated back instead (for example keep a `failed` flag set by `onError` on the `<img>` in `FaceContent`, and fall through to the blank sheet or silhouette branch when it is set).
