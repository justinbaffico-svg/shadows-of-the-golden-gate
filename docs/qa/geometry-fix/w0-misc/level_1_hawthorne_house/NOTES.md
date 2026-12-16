# Hawthorne House 1e: tilted slabs (B8 item 1)

Finding: the "tilted slabs" are the three `chamber_lath_gap_*` backing boards (bare varnished-wood rectangles flush on the plaster), not door leaves. Door nodes (`DOOR_pocket_door_1e`, `DOOR_hidden_cellar_door_1e`) measured correct in the glb. All three boards are on the wall plane (0 degrees off).
Fix: backing board now `wroughtIron` (dark), laths keep wood so the gaps read, plus a 0.05 m plaster lip 0.03 m proud on all four sides so each patch reads as broken plaster over lath.
Cost: +1 Laptop draw (1a: 107 of 110), Mobile unchanged (laptop-only).
Stills: before-04-cross-day.jpg, after-04-cross-day.jpg.

Budget note: the committed glb was older than the Phase 4c kit; any rebuild picks up the kit's `lamp:` street-lamp glass, which adds one Mobile draw to the street chunk and put zone_1c at 65 of 64 in `verify:levels`. The level now builds its street lamps with a local copy of the kit function that keeps the glass on the shared GLOW emissive (as the committed glb had), so 1c stays at 64 of 64.
