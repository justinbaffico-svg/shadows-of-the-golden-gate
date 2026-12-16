# Wharf environment fixes

Low collision boxes follow the rotated underframe, with the taller saloon core preserving Classic sight lines over the open platforms. The model is byte-identical to the baseline. The sheet includes the requested fixed camera and the actual end position after pushing toward the witness. Approaches at 30, 45 and 60 degrees all reached the original witness before the fix. The corrected collision rejected it in all three trials.

| Finding and contact sheet | Measured before | Measured after | Mobile triangles | Laptop triangles | Ultra triangles |
|---|---|---|---:|---:|---:|
| [W01](./W01.webp) Cable car collision | Capsule centre can enter the body by 0.0703 m | Centre stops 0.3442 to 0.3734 m outside the body from three approaches | 0 | 0 | 0 |

Captures use the published camera coordinates and synchronized time and progress on Mobile and Laptop. Both columns were rendered at 1280 by 720. The baseline is local main at `93d2c40`. Triangle deltas count eligible static triangles at the witness, including geometry already present that the zone now shows and any change in lamp-bake subdivision. Ultra draws the whole level. Each row on a level with multiple fixes is measured against the preceding staged export.

In the original fixed pose the centre ray hit the back of the car mesh at 1.37 cm and a lower Laptop ray hit timber at 4.67 cm. The identical after pose can only be forced through the dev camera. The capsule approach row follows the actual controller result on each revision.

## Perimeter replay

The collision walk covered 20 zone, tier and time combinations and 20 matching ring-closure passes. It recorded 43,024 walk views and 4,004 closure views. At the same camera positions on each export, 19,562 horizontal and downward perimeter rays were compared across the two tiers using one time per zone. 0 rays changed from a level surface within 30 m to a distance over 75 m. The distance comparison uses the zone-eligible exported mesh. The contact sheets also include the rendered backdrop and runtime props.
