# Palace of Fine Arts environment fixes

The projection has the same image, framing and UVs on all tiers. The stage and kerb reuse an existing warm emissive material. The screen itself costs 12 triangles on Mobile and zero additional triangles on Laptop and Ultra.

| Finding and contact sheet | Measured before | Measured after | Mobile triangles | Laptop triangles | Ultra triangles |
|---|---|---|---:|---:|---:|
| [F01](./F01.webp) Keynote projection | Mobile blank panel at 4.3092 m, Laptop image at 4.2944 m | Both hit the 6.8 by 3.5 m image at 4.2944 m | +12 | -24 | -24 |

Captures use the published camera coordinates and synchronized time and progress on Mobile and Laptop. Both columns were rendered at 1280 by 720. The baseline is local main at `93d2c40`. Triangle deltas count eligible static triangles at the witness, including geometry already present that the zone now shows and any change in lamp-bake subdivision. Ultra draws the whole level. Each row on a level with multiple fixes is measured against the preceding staged export.

The ray is at pixel (640, 145). Laptop and Ultra already included the image. Their net deltas reflect the complete material-batched rebuild.

## Perimeter replay

The collision walk covered 12 zone, tier and time combinations and 12 matching ring-closure passes. It recorded 38,088 walk views and 5,544 closure views. At the same camera positions on each export, 17,384 horizontal and downward perimeter rays were compared across the two tiers using one time per zone. 0 rays changed from a level surface within 30 m to a distance over 75 m. The distance comparison uses the zone-eligible exported mesh. The contact sheets also include the rendered backdrop and runtime props.
