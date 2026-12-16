# Lands End and Sutro Baths environment fixes

A bedrock return closes the flood-door gaps. Four stair flights use their upper landing as the last rise. Flat landing stones meet the rough shelf, and driftwood stays clear of the apron approach. Heightfield samples follow the tide-pool lips. The ocean uses the same animated two-triangle surface at 1,600 by 1,600 m. Bench bolts now pass through their supports.

| Finding and contact sheet | Measured before | Measured after | Mobile triangles | Laptop triangles | Ultra triangles |
|---|---|---|---:|---:|---:|
| [L01](./L01.webp) Bedrock beside the flood door | 16 of 16 rays clear to 260 m | 16 of 16 hit bedrock at 20.139 to 20.376 m | +352 | +352 | +352 |
| [L02](./L02.webp) Shelf staircase | First rise +0.4165 m, exit drops 1.0146 m | First and final rise +0.1800 m | +4 | +4 | +4 |
| [L03](./L03.webp) Cove staircase | First rise +0.3987 m, exit level | First and final rise +0.1800 m | -8 | -8 | -8 |
| [L04](./L04.webp) Seawall breach staircase | First rise +0.3885 m, exit level | First and final rise +0.1800 m | -8 | -8 | -8 |
| [L05](./L05.webp) Apron staircase | First +0.6300 m at 5 mm and +0.1800 m at 4 cm, exit drops 0.2748 m | First and final rise +0.1800 m | -8 | -8 | -8 |
| [L06](./L06.webp) Ocean beneath the bridge | South edge Z = 80 m, last water sample Z = 79.7534 m | South edge Z = 690 m, water behind the old edge and beneath the bridge | 0 | 0 | 0 |
| [L07](./L07.webp) Walking surface at the tide shelf | Support at -1.6200 m, rock at -2.3443 m, clearance 0.7243 m | Rock at -1.6304 m, clearance 0.0104 m | -359 | -359 | -359 |
| [L08](./L08.webp) Bench fitting at the paving | Lowest fitting 0.806 m below pavement on 12 benches | Lowest metal at paving height on all 12 benches | 0 | 0 | 0 |

Captures use the published camera coordinates and synchronized time and progress on Mobile and Laptop. Both columns were rendered at 1280 by 720. The baseline is local main at `93d2c40`. Triangle deltas count eligible static triangles at the witness, including geometry already present that the zone now shows and any change in lamp-bake subdivision. Ultra draws the whole level. Each row on a level with multiple fixes is measured against the preceding staged export.

Stair values use the direction of ascent and the 5 mm probes on the two ends. The first and final rises also measure 0.1800 m at offsets of 4, 9, 18 and 35 cm on both tiers. L01 uses column 220 and rows 223 through 283 at four-pixel intervals. L06 uses column 1100. In the baseline the first sampled water is at row 508. After the fix water is sampled at row 436, Z = 136.1175 m. L08 measures the exported metal below the benches at the fixed camera.

## Perimeter replay

The collision walk covered 12 zone, tier and time combinations and 12 matching ring-closure passes. It recorded 63,188 walk views and 9,944 closure views. At the same camera positions on each export, 28,782 horizontal and downward perimeter rays were compared across the two tiers using one time per zone. 0 rays changed from a level surface within 30 m to a distance over 75 m. The distance comparison uses the zone-eligible exported mesh. The contact sheets also include the rendered backdrop and runtime props.
