# Lands End finds and story timing

Level `level_5a_lands_end` includes the Lands End terrace, the Sutro Baths ruins and the basalt sea cave. Find placements and gates live in `src/data/finds/lands-end.ts`. The pixel rectangles in `lands-end-atlas.json` map the shared painted atlas. `LandsEndFinds.tsx` renders one indexed mesh per zone and keeps the diary spread and cave benchmark in the same batch.

## Finds and supports

| Zone | Find or decal | Support | Reveal and inspection |
|---|---|---|---|
| 5a1 | Tide table and 1907 photograph | Bronze plaque and the adjoining enamel-photo bezel on the parapet | From arrival. The plaque records the tide-table clue and opens its plate. |
| 5a1 | Sutro Baths monument | Inclined bronze tablet on the monument plinth | From arrival. Inspect the new monument exhibit. |
| 5a1 | Cliff House timeline | Bronze plaque on the facade | From arrival. The exhibit retains the recorded history narration. |
| 5a1 | Trail lectern, Wayfarer kiosk, coast caution sign, both headland signs, bay plaque | Their measured GLB sign faces | From arrival. The kiosk holds the curb inspection and return-to-mansion prompts. |
| 5a1 | Five-spoke sluice wheel | Needle litter by the culvert curb | The paid binocular sighting reveals it. Pickup removes it for good. |
| 5a2 | Stair sign and tide staff | Sloped timber sign and the bronze staff backing | From arrival. The flooded-gauge bark retires after the solve. |
| 5a2 | Refitted wheel | Gate 4 gearbox boss | Appears after Puzzle 17 drains the basins. |
| 5a2 | Survey marks on the arch | Concrete crown stone above the tunnel | After Puzzle 17. Inspect the marks to play `act3_sluice_005–006`. The flood door is a separate interaction. |
| 5a3 | Copper dispatch chest | Dry basalt shelf | The Bastion Ring opens it in C3. Its riveted body stays on the shelf while only the lid rotates around the back edge. |
| 5a3 | Engineering diary | Cedar-wool bed inside the chest, with the painted spread seated on paper | When the chest is open. Inspect it to record the clue and reread the plate anytime afterward. |
| 5a3 | Brass stereoscope and silvered plate | Cedar-wool bed on the other side of the open chest | When the chest is open. The item leaves the chest on pickup and is drawn again for the C4 raise shot. |
| 5a3 | Sutro datum benchmark | Dressed basalt wall | From cave entry. The exhibit retains the recorded inscription narration. |

The geometry lane measured 14 GLB footprints. Each painted face projects 4 mm from its backing. All 14 centers and 56 corners are ray-checked on Mobile, Laptop and Ultra. The diary uses a separate 1 mm offset over its paper surface. The width axes follow the direction in which the artwork is read.

## Story steps

1. Examine the tide-table plaque. The clue stays at its original world position for rereading, even after the matching blueprint enters the notebook.
2. Use the terrace binoculars. The approach plays the incoming call before the Wharf quarter is accepted. The sighting reveals the wheel by the culvert. A viewer bark points players who arrive at the binoculars before reading the plaque toward the coin requirement.
3. Pick up the wheel at the culvert. At the baths, the Gate 3 interaction opens Puzzle 17 once the wheel and tide clues are in hand. Gate 4 has a separate inspection when the stem is bare. The four-gate puzzle is the only way to drain the cave.
4. Inspect the chest latch with the Bastion Ring and choose to open it. C3 sets `opened_sea_cave_copper_chest`. The diary and stereoscope each have their own physical inspection or pickup.
5. After both finds, use the stereoscope dialogue and choose to look through the viewer. This plays C4 and enters 1907. The already-started portal can only be offered before the scripted return. After the return the chest dialogue offers the reflection beat.

Legacy saves retain completed objectives. An acquired or spent sluice wheel credits the older terrace survey. A diary clue earned in the world, an acquired stereoscope or an already-started 1907 chapter opens the chest on reload. Crediting these steps does not hand the player another wheel or replay either scene.

The retired floor interactions were the floating phone consultation, the free-standing sluice dialogue, the unconditional seawall failure and the cave's redundant puzzle launcher. The phone menu still takes the consultation call. Puzzle 17 still uses its S6 Second-Chance mapping.

## Verification

`tests/find-standard-lands-end.test.ts` checks the manifest, the five-point decal probes, the seven shipped plates, rereading, both story walks, the actual hotspot actions, old saves, chest cue isolation, the Classic stair return and the Mobile limit for 5a2.
