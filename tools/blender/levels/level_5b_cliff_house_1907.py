"""level_5b_cliff_house_1907: the 1907 Cliff House throwback as one continuous level.

Hosts zone_5b1_1907_ocean_parlor (main floor: the grand ocean parlor, the penny-arcade promenade, the
bar and buffet, the entry vestibule, the sea veranda, the north terrace over the dynamo cellar and the
carriage forecourt), zone_5b2_1907_camera_obscura (the south stair tower, the upper tea gallery with its
sea balcony and the turret camera obscura on top) and zone_5b3_1907_edison_dynamo (the service stair
down from the parlor and the dynamo cellar cut into the rock under the terrace).
Contract: docs/specs/phase2-level-pipeline.md v1.1. Notes: docs/qa/phase4-cliff-house-1907-level-notes.md.
The 1907 era has no walkable link to the 2026 zones: zone 5b is entered only through the stereoscope beat.

Clue geometry lives in `cliff_house_1907_clues`. Eleven highlight nodes (`Cliff1907*`) carry story state and
are hidden and shown by the runtime; each is one material, so one draw. Budget notes: 5b2 and 5b1 are the
tight zones on Mobile. The parlor and shell chunks are drawn from 5b2 as well.

Blender authoring axes: +X north (towards Sutro Baths and Lands End), +Y west (the Pacific, Seal Rocks),
+Z up. Three.js / markers: three(x, y, z) = blender(x, z, -y): the ocean is three.js -Z, matching the
`pacificFromLandsEnd` backdrop (compass 0 = the ocean, 90 = north).

Elevations: water -3.0 (level atmosphere `exterior.water`), dynamo cellar F0 12.32, main floor F1 17.00,
upper gallery F2 22.04, turret F3 26.36, forecourt 16.46. Every stair rises 0.18 m.

Legacy staging (decision P4): every zone has an ORIGIN_ marker; legacy zone-local positions are mapped with
`L(zone, x, y, z)` and the matching furniture is modelled at those positions.

Run: tools/blender/build-level.sh level_5b_cliff_house_1907 [--previews] [--only=a,b]
"""

import contextlib
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
import sotgg_kit as K  # noqa: E402
import sotgg_outdoor as O  # noqa: E402
import cliff_house_1907_parts as P  # noqa: E402
import cliff_house_1907_clues as C  # noqa: E402

LEVEL_ID = "level_5b_cliff_house_1907"
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

Z1, Z2, Z3 = "zone_5b1_1907_ocean_parlor", "zone_5b2_1907_camera_obscura", "zone_5b3_1907_edison_dynamo"

F0, F1, F2, F3 = 12.32, 17.0, 22.04, 26.36
FC = F1 - 0.54          # carriage forecourt
RISE = 0.18
T = 0.12

ORIGINS = {
    Z1: ((0.0, 0.0, F1), 0),
    Z2: ((-10.05, 0.94, F3), 0),       # turret: legacy +Z (stair landing side) faces the stair tower (land side)
    Z3: ((25.94, 1.1, F0), 3),         # cellar: legacy +Z (stair side) faces south, the switchboard north
}


def L(zone, lx, ly, lz):
    """Legacy zone-local three.js point -> Blender world point (origin translation + quarter-turn yaw)."""
    (ox, oy, oz), q = ORIGINS[zone]
    th = q * math.pi / 2
    x = lx * math.cos(th) + lz * math.sin(th)
    z = -lx * math.sin(th) + lz * math.cos(th)
    return (ox + x, oy - z, oz + ly)


def LF(zone, lx, lz):
    p = L(zone, lx, 0.0, lz)
    return (p[0], p[1])


# ------------------------------------------------------------------ palette (every (chunk, material) is one draw call)
WOOD = ("varnishedWood", "7a4a2e")          # mahogany furniture and millwork: one tint (B6-3); the floor is the lighter one (B6-2)
FLOOR = ("woodFloor", "a06a42")             # B6-2: two steps lighter than the audit (6a4028), so the dado reads against it
MILL = WOOD                                 # the wainscot is the furniture tint: two tints would stand coplanar on the walls
PAPER_W = ("wallpaper", "8a6a4e")           # sepia damask walls
PLASTER = "plaster"
VELVET = ("velvet", "6a2a30")
LEATHER = ("leather", "3a2418")
PAPER = ("linen", "e8e0c8")
BLUE = ("linen", "3a6a9a")                  # blueprints
RUG = ("rug", "6a2e2a")
TIMBER = ("pierPlanks", "8a6a48")           # scaffolding, crates, decks
SIDING = ("paintedTimber", "dcd0b4")        # cream exterior
TRIM = ("paintedTimber", "f0e8d4")
ROOF = ("concrete", "5a5c5e")               # slate roofs
STONE = ("concrete", "8a8478")              # foundations, forecourt paving
ROCK = ("rock", "6e665c")                   # basalt
SAND = ("sand", "c8b48a")
GRASS = ("grass", "6a744a")
LEAF = ("foliage", "3e5236")
DECK = ("pierPlanks", "7a6a58")
BRICK = ("redBrick", "8a4a3c")           # B6-4: the shared calmer brick tint (docs/11 A2 materials note)
CELLAR_CEIL = ("varnishedWood", "5a4030")   # B6-4: joists and boards instead of the near-black slab
ENAMEL = ("paintedTimber", "3e4a44")        # B6-4: green enamel on the dynamo frames
BRIGHT_COPPER = ("copper", "d99058")
CONC = ("concrete", "6a6460")
MARBLE = ("porcelain", "e4e2da")
TILE = ("tile", "d8d0c0")
GLOW = ("emissive", "ffc98a")              # interior lamp globes only (outdoors: LAMP)
# Phase 4c outdoor materials. BARK and LAMP replace foliage-trunk rock and emissive glass in the shell on
# Mobile (net zero draw calls there: the shell no longer uses emissive:ffc98a); LIT, PAVE and SHUTTER are
# Laptop-only geometry.
BARK = ("bark", "4e4236")
LAMP = ("lamp", "ffc98a")                   # same tint as K.street_lamp's lamp glass: one material
LIT = ("window:room", "ffcf94")
PAVE = ("paving", "8a8478")
SHUTTER = ("paintedTimber", "3e4c3c")
COOL = "dcecff"
IRON = "castIron"
BRASS = "brass"
COPPER = "copper"

# ------------------------------------------------------------------ chunks
VIS = {
    "parlor": [Z1, Z2],           # furnished room seen through the open stair doorway
    "main": [Z1],                 # parlor, arcade, bar, vestibule interiors
    "shell": [Z1, Z2, Z3],        # exterior: facades, roofs, verandas, terrace, forecourt, rocks, beach, bluff, Seal Rocks
    "tower": [Z2],                # south stair tower and the upper tea gallery
    "turret": [Z2],               # camera obscura
    "cellar": [Z3],               # service stair and dynamo cellar
}


def part(c):
    return K.chunk(c, VIS[c])


@contextlib.contextmanager
def laptop_only():
    """Small decor built inside is tagged Laptop (hidden on Mobile); its COL_ solids stay on every tier."""
    before = set(o.name for o in bpy.data.objects)
    yield
    for o in bpy.data.objects:
        if o.name not in before and o.type == "MESH" and not K._is_marker(o.name) and o.get("sotgg_tier") != "ultra":
            K.tier(o, "laptop")


WARM = {"lamp": "ffbf80", "globe": "ffd29a", "gas": "ffb65c"}


def light(lid, pos, zones, intensity=4.0, distance=7.0, color=WARM["globe"], min_tier="mobile", pool=None, bake=None):
    K.marker_light(lid, "point", tuple(pos), color=color, intensity=intensity, distance=distance, zone_ids=zones, min_tier=min_tier,
                   pool=pool, bake=bake)


def spot(lid, pos, target, zones, intensity=60.0, distance=20.0, color="c8d4e0", angle=0.55, shadow=True, min_tier="laptop"):
    K.marker_light(lid, "spot", pos, color=color, intensity=intensity, distance=distance, zone_ids=zones, target=target, angle_rad=angle,
                   cast_shadow=shadow, min_tier=min_tier)


K.reset_scene()

# ================================================================== rooms (interior rectangles, Blender XY)
PARLOR = (-8.6, -6.8, 8.6, 7.0)
ARCADE = (8.84, -4.16, 21.0, 7.0)
BAR = (-20.6, -3.76, -8.84, 7.0)
GALLERY = BAR
VEST = (-4.0, -10.4, 4.0, -7.04)
SHAFT_S = (-20.6, -6.8, -8.84, -4.0)
SHAFT_N = (8.84, -6.8, 19.6, -4.4)
CELLAR = (19.84, -6.8, 31.9, 8.0)
TURRET = (-14.75, -3.76, -5.35, 5.64)
H_PARLOR, H_ARCADE, H_BAR, H_GAL, H_VEST, H_CEL, H_TUR = 5.0, 4.8, 4.8, 4.0, 4.0, 4.3, 4.4
H_SHAFT_S = F3 + 3.4 - F1
H_SHAFT_N = F1 + 3.6 - F0
OPS = {}
ROOMS = {}


def op(key, *a, **kw):
    OPS[key] = K.opening(*a, **kw)
    return OPS[key]


def win_x(room, key, wall, centers, width, height, sill, lites=(2, 3)):
    """Windows on an n/s wall at absolute x centres (or e/w at absolute y centres)."""
    x0, y0, _, _ = room
    lo = x0 if wall in ("n", "s") else y0
    return [op(f"{key}_{i}", wall, c - width / 2 - lo, width, height, sill=sill, kind="window", lites=lites) for i, c in enumerate(centers)]


def mk_room(name, rect, z0, h, openings, **kw):
    ROOMS[name] = (rect, z0)
    K.room(name, *rect, z0, h, openings=openings, **kw)


with part("parlor"):
    mk_room("parlor", PARLOR, F1, H_PARLOR, [
        op("parlor_s_door", "w", 0.45, 1.1, 2.4),
        op("parlor_bar_arch", "w", 10.4, 2.8, 3.6, kind="arch"),
        op("parlor_n_door", "e", 0.45, 1.1, 2.4),
        op("parlor_arcade_arch", "e", 6.0, 3.4, 3.8, kind="arch"),
        op("parlor_vest_arch", "s", 7.4, 2.4, 3.0),
        *win_x(PARLOR, "parlor_sea", "n", (-6.4, -3.2, 0.0, 3.2, 6.4), 1.6, 3.2, 0.6, lites=(2, 4)),
        *win_x(PARLOR, "parlor_land", "s", (-6.0, 6.0), 1.2, 2.5, 1.0),
    ], floor_mat=FLOOR, wall_mat=PAPER_W, ceil_mat=PLASTER, wainscot=("n", "s", "e", "w"), trim_mat=MILL, crown_mat=PLASTER)

with part("main"):
    mk_room("arcade", ARCADE, F1, H_ARCADE, [
        op("arcade_parlor_arch", "w", 3.36, 3.4, 3.8, kind="arch"),
        *win_x(ARCADE, "arcade_sea", "n", (11.0, 14.0, 17.0), 1.6, 3.0, 0.7, lites=(2, 4)),
        op("arcade_sea_door", "n", 19.6 - 0.65 - 8.84, 1.3, 2.7),
        op("arcade_terrace_door", "e", 0.8 + 4.16, 1.8, 2.8),
        *win_x(ARCADE, "arcade_north", "e", (-2.3, 5.2), 1.3, 2.8, 0.7, lites=(2, 4)),
    ], floor_mat=FLOOR, wall_mat=PAPER_W, ceil_mat=PLASTER, wainscot=True, trim_mat=MILL, crown_mat=PLASTER)
    mk_room("bar", BAR, F1, H_BAR - 0.06, [
        op("bar_parlor_arch", "e", 3.6 + 3.76, 2.8, 3.6, kind="arch"),
        *win_x(BAR, "bar_sea", "n", (-18.2, -15.0), 1.5, 3.0, 0.7, lites=(2, 4)),
        op("bar_sea_door", "n", -11.6 - 0.65 + 20.6, 1.3, 2.7),
        *win_x(BAR, "bar_south", "w", (-1.0, 2.2, 5.2), 1.3, 2.8, 0.8, lites=(2, 4)),
    ], floor_mat=FLOOR, wall_mat=PAPER_W, ceil_mat=PLASTER, wainscot=True, trim_mat=MILL, crown_mat=PLASTER)
    mk_room("vest", VEST, F1, H_VEST, [
        op("vest_arch", "n", 2.8, 2.4, 3.0),
        op("vest_front", "s", 3.3, 1.4, 2.7),
        *win_x(VEST, "vest_e", "e", (-8.7,), 0.9, 2.2, 1.0),
        *win_x(VEST, "vest_w", "w", (-8.7,), 0.9, 2.2, 1.0),
    ], floor_mat=FLOOR, wall_mat=PAPER_W, ceil_mat=PLASTER, wainscot=True, trim_mat=MILL, crown_mat=PLASTER)
    # doors: story doors to the stair tower (5b2) and the service stair (5b3); decorative glazed doors elsewhere
    K.door("turret_stair_door", OPS["parlor_s_door"], kind="hinged", from_zone=Z1, to_zone=Z2,
           transition_hotspot="hotspot_5b1_to_camera_obscura_stair", hinge="low", leaf_mat=WOOD, hardware_mat=WOOD, panels=4)
    K.door("dynamo_stair_door", OPS["parlor_n_door"], kind="hinged", from_zone=Z1, to_zone=Z3,
           transition_hotspot="hotspot_5b1_to_edison_dynamo_stair", hinge="low", leaf_mat=WOOD, hardware_mat=WOOD, panels=4)
    # wooden furniture like the other glazed doors: brass hardware here was a Mobile draw of its own
    K.door("front_door", OPS["vest_front"], kind="hinged", from_zone=Z1, to_zone=Z1, hinge="low", glazed=True, leaf_mat=WOOD, hardware_mat=WOOD)
    K.door("arcade_sea_door", OPS["arcade_sea_door"], kind="hinged", from_zone=Z1, to_zone=Z1, hinge="low", glazed=True, panels=2,
           leaf_mat=WOOD, hardware_mat=WOOD)
    K.door("bar_sea_door", OPS["bar_sea_door"], kind="hinged", from_zone=Z1, to_zone=Z1, hinge="high", glazed=True, panels=2,
           leaf_mat=WOOD, hardware_mat=WOOD)
    K.door("terrace_door", OPS["arcade_terrace_door"], kind="hinged", from_zone=Z1, to_zone=Z1, hinge="low", glazed=True, panels=2,
           leaf_mat=WOOD, hardware_mat=WOOD)

with part("tower"):
    mk_room("shaft_s", SHAFT_S, F1, H_SHAFT_S, [
        op("shaft_s_parlor", "e", 0.45, 1.1, 2.4),
        op("shaft_s_gallery", "n", 0.3, 1.2, 2.4, sill=F2 - F1),
        op("shaft_s_turret", "n", 10.0, 1.1, 2.4, sill=F3 - F1),
        *[op(f"shaft_s_land_{i}", "s", c, 1.0, 2.2, sill=s, kind="window", lites=(2, 3)) for i, (c, s) in
          enumerate(((2.2, 6.4), (7.0, 3.0), (8.6, 9.6)))],
        op("shaft_s_south", "w", 0.9, 1.0, 2.2, sill=6.0, kind="window", lites=(2, 3)),
    ], floor=False, floor_mat=FLOOR, wall_mat=PAPER_W, ceil_mat=PLASTER, trim_mat=WOOD, crown_mat=PLASTER, skirting=False)
    mk_room("gallery", GALLERY, F2, H_GAL, [
        op("gallery_shaft", "s", 0.3, 1.2, 2.4),
        *win_x(GALLERY, "gallery_sea", "n", (-18.4, -11.6), 1.4, 2.6, 0.6, lites=(2, 4)),
        op("gallery_balcony_door", "n", -15.2 + 20.6, 1.4, 2.7),
        *win_x(GALLERY, "gallery_south", "w", (-1.0, 2.2, 5.2), 1.2, 2.4, 0.8, lites=(2, 4)),
    ], floor_t=0.1, floor_mat=FLOOR, wall_mat=("wallpaper", "6a7a6a"), ceil_mat=PLASTER, wainscot=True, trim_mat=WOOD, crown_mat=PLASTER)
    K.door("balcony_door", OPS["gallery_balcony_door"], kind="hinged", from_zone=Z2, to_zone=Z2, hinge="low", glazed=True, panels=2,
           leaf_mat=WOOD, hardware_mat=WOOD)

with part("turret"):
    mk_room("turret", TURRET, F3, H_TUR, [
        op("turret_door", "s", 4.15, 1.1, 2.4),
        *win_x(TURRET, "turret_sea", "n", (-12.6, -7.5), 1.0, 2.2, 1.0, lites=(2, 3)),
        *win_x(TURRET, "turret_south", "w", (-1.6, 1.34), 1.0, 2.2, 1.0, lites=(2, 3)),
        *win_x(TURRET, "turret_north", "e", (-1.6, 3.4), 1.0, 2.2, 1.0, lites=(2, 3)),
        *win_x(TURRET, "turret_land", "s", (-6.8,), 1.0, 2.2, 1.0, lites=(2, 3)),
    ], floor_mat=("woodFloor", "7a5640"), wall_mat=("wallpaper", "7a5e48"), ceil_mat=("plaster", "6a5648"), wainscot=True, trim_mat=WOOD,
        crown_mat=("plaster", "6a5648"))
    # Mobile: the sashes behind the six closed blackout shutters cannot be seen from the room, so they are
    # Laptop geometry (720 triangles that pay for the story nodes). turret_sash_n1 is the open sea window.
    for key in ("n0", "w0", "w1", "e0", "e1", "s1"):
        K.tier(bpy.data.objects[f"turret_sash_{key}"], "laptop")

with part("cellar"):
    mk_room("shaft_n", SHAFT_N, F0, H_SHAFT_N, [
        op("shaft_n_parlor", "w", 0.45, 1.1, 2.4, sill=F1 - F0),
        op("shaft_n_cellar", "e", 0.6, 1.2, 2.4),
        op("shaft_n_land", "s", 5.2, 1.0, 2.0, sill=F1 - F0 + 1.0, kind="window", lites=(2, 3)),
    ], floor=False, floor_mat=CONC, wall_mat=PLASTER, ceil_mat=PLASTER, trim_mat=WOOD, crown_mat=PLASTER, skirting=False)
    mk_room("cellar", CELLAR, F0, H_CEL, [
        op("cellar_shaft", "w", 0.6, 1.2, 2.4),
        *win_x(CELLAR, "cellar_sea", "n", (21.6, 24.4, 27.0), 1.0, 1.4, 2.2, lites=(3, 2)),
    ], floor_mat=CONC, wall_mat=BRICK, ceil_mat=CELLAR_CEIL, skirting=False, crown=False, trim_mat=WOOD)
    K.static_door("cellar_door_leaf", OPS["cellar_shaft"], hinge="low", open_deg=85.0, leaf_mat=WOOD, panels=4)
    # B6-4: ceiling joists under the boards (the slab above is the lighter CELLAR_CEIL): a beam every 1.2 m across the cellar
    g = K.Geo()
    for yb in [CELLAR[1] + 0.5 + 1.2 * i for i in range(12)]:
        g.box((CELLAR[0] + 0.05, yb - 0.07, F0 + H_CEL - 0.2), (CELLAR[2] - 0.05, yb + 0.07, F0 + H_CEL + 0.05), CELLAR_CEIL)
    g.build("cellar_joists")

# ================================================================== stairs
with part("tower"):
    # flight S1 (parlor -> gallery), land side; flight S2 (gallery -> turret) beside it on the well side
    S1Y, S2Y = (-6.8 + -5.5) / 2, (-5.3 + -4.0) / 2
    K.nav_box("shaft_s_bottom", -10.2, -6.8, -8.84, -4.0, F1)
    K.bevel_box("shaft_s_bottom_floor", (-10.32, -6.92, F1 - 0.2), (-8.72, -3.88, F1), FLOOR, bevel=0.0, segments=1)
    K.stairs("stair_s1a", start=(-10.2, S1Y, F1), direction="w", rise=RISE, run=0.27, width=1.3, steps=14, mat=WOOD, riser_mat=WOOD,
             open_side="right", balusters_per_tread=1)
    LS1 = (-14.98, -13.98)
    K.landing("stair_s1_landing", LS1[0], -6.8, LS1[1], -5.5, F1 + 14 * RISE, base_z=F1, floor_mat=FLOOR, fascia_mat=WOOD, enclose=("e",))
    K.stairs("stair_s1b", start=(LS1[0], S1Y, F1 + 14 * RISE), direction="w", rise=RISE, run=0.27, width=1.3, steps=14, mat=WOOD,
             riser_mat=WOOD, open_side="right", balusters_per_tread=1)
    # top landing at the gallery
    K.bevel_box("shaft_s_top_floor", (-20.6, -6.8, F2 - 0.2), (-18.76, -4.0, F2), FLOOR, bevel=0.0, segments=1)
    K.nav_box("shaft_s_top", -20.6, -6.8, -18.76, -4.0, F2)
    K.col_box("shaft_s_top_under", -20.6, -6.8, F1, -18.76, -4.0, F2 - 0.4)
    K.stairs("stair_s2a", start=(-18.76, S2Y, F2), direction="e", rise=RISE, run=0.27, width=1.3, steps=12, mat=WOOD, riser_mat=WOOD,
             open_side="right", balusters_per_tread=1)
    LS2 = (-15.52, -14.52)
    K.bevel_box("stair_s2_landing", (LS2[0], -5.3, F2 + 12 * RISE - 0.2), (LS2[1], -4.0, F2 + 12 * RISE), FLOOR, bevel=0.0, segments=1)
    K.nav_box("stair_s2_landing", LS2[0], -5.3, LS2[1], -4.0, F2 + 12 * RISE)
    K.col_box("stair_s2_landing_under", LS2[0], -5.3, F2 + 12 * RISE - 0.6, LS2[1], -4.0, F2 + 12 * RISE - 0.4)
    K.stairs("stair_s2b", start=(LS2[1], S2Y, F2 + 12 * RISE), direction="e", rise=RISE, run=0.27, width=1.3, steps=12, mat=WOOD,
             riser_mat=WOOD, open_side="right", balusters_per_tread=1)
    TOPL = (-11.28, -8.84)
    K.bevel_box("shaft_s_turret_floor", (TOPL[0], -6.8, F3 - 0.2), (TOPL[1], -4.0, F3), FLOOR, bevel=0.0, segments=1)
    K.nav_box("shaft_s_turret_landing", TOPL[0], -6.8, TOPL[1], -4.0, F3)
    rail_x = TOPL[0] + 0.05
    P.rail_run("turret_landing_rail", (rail_x, -5.42), (rail_x, -6.75), F3, height=0.92, spacing=0.14,
               material=WOOD, collide=False)
    K.col_box("turret_landing_rail", rail_x - 0.05, -6.84, F3, rail_x + 0.05, -5.33, F3 + 1.12)
    # panelled cupboard front closing the space under flight S2 at the bottom
    g = K.Geo()
    g.box((-10.3, -5.3, F1), (-10.26, -4.0, F2 - 0.2), WOOD)
    g.raised_panel(-5.2, -4.1, F1 + 0.15, F1 + 2.2, WOOD, M=K._axes_frame((-10.26, 0, 0), (0, 1, 0), (1, 0, 0)))
    g.build("under_stair_cupboard")
    K.col_box("under_stair_cupboard", -10.32, -5.3, F1, -10.2, -4.0, F2 - 0.2)

with part("cellar"):
    SNY = (-6.8 + -4.4) / 2
    K.bevel_box("shaft_n_top_floor", (8.84, -6.8, F1 - 0.2), (10.2, -4.4, F1), FLOOR, bevel=0.0, segments=1)
    K.nav_box("shaft_n_top", 8.84, -6.8, 10.2, -4.4, F1)
    K.stairs("stair_n1", start=(13.84, SNY, F1 - 13 * RISE), direction="w", rise=RISE, run=0.28, width=2.4, steps=13, mat=WOOD,
             riser_mat=WOOD, open_side=None)
    K.landing("stair_n_landing", 13.84, -6.8, 14.84, -4.4, F1 - 13 * RISE, base_z=F0, floor_mat=FLOOR, fascia_mat=WOOD, enclose=("w",))
    K.stairs("stair_n2", start=(18.48, SNY, F0), direction="w", rise=RISE, run=0.28, width=2.4, steps=13, mat=WOOD, riser_mat=WOOD,
             open_side=None)
    K.bevel_box("shaft_n_floor", (8.72, -6.92, F0 - 0.2), (19.72, -4.28, F0), CONC, bevel=0.0, segments=1)
    K.nav_box("shaft_n_bottom", 18.48, -6.8, 19.6, -4.4, F0)
    # handrails on both walls (pipe on brackets)
    # B6-6 (rail kink): the sharp 32 degree corners where each flight meets the level landing run read as a
    # zigzag from the stair head. Each corner is eased with a quadratic curve (0.45 m each side) so the rail
    # flows from slope to level to slope; the rail never reverses direction.
    def eased(pts, lead=0.45, n=4):
        out = [pts[0]]
        for a, b, c in zip(pts, pts[1:], pts[2:]):
            ab = [b[k] - a[k] for k in range(3)]
            bc = [c[k] - b[k] for k in range(3)]
            la = sum(v * v for v in ab) ** 0.5
            lc = sum(v * v for v in bc) ** 0.5
            p0 = tuple(b[k] - ab[k] / la * min(lead, la * 0.45) for k in range(3))
            p2 = tuple(b[k] + bc[k] / lc * min(lead, lc * 0.45) for k in range(3))
            for i in range(n + 1):
                t = i / n
                out.append(tuple((1 - t) ** 2 * p0[k] + 2 * (1 - t) * t * b[k] + t * t * p2[k] for k in range(3)))
        out.append(pts[-1])
        return out
    for nm, y in (("l", -6.72), ("r", -4.48)):
        rail = eased([(10.2, y, F1 + 0.9), (13.84, y, F1 - 13 * RISE + 0.9), (14.84, y, F1 - 13 * RISE + 0.9), (18.48, y, F0 + 0.9)], n=6)
        gr = K.Geo()   # plain cylinders, no elbow balls, so the eased corners stay a smooth round rail
        for a, b in zip(rail, rail[1:]):
            P.cyl(gr, a, b, 0.025, WOOD, segments=6)
        gr.build(f"shaft_n_handrail_{nm}")

# B6-6: the parlor door at the head of the north service stair opens, seen from zone 5b3, onto nothing but the
# exterior shell (the parlor chunk is only visible from 5b1). A finished 1 m deep passage lining behind the
# opening, in the cellar chunk (visible from 5b3 only), gives the doorway wall, floor and ceiling surfaces.
with part("cellar"):
    PY0, PY1 = -6.8 + 0.45 + 0.045, -6.8 + 0.45 + 1.1 - 0.045   # inset inside the jambs: no coplanar faces
    PX0, PX1 = 7.95, 8.57
    PZ1 = F1 + 2.4 - 0.045
    K.bevel_box("passage_floor", (PX0, PY0, F1 - 0.1), (PX1, PY1, F1), FLOOR, bevel=0.0, segments=1)
    K.bevel_box("passage_ceiling", (PX0, PY0, PZ1), (PX1, PY1, PZ1 + 0.08), PLASTER, bevel=0.0, segments=1)
    K.bevel_box("passage_wall_s", (PX0, PY0 - 0.037, F1), (PX1, PY0, PZ1 + 0.08), PAPER_W, bevel=0.0, segments=1)
    K.bevel_box("passage_wall_n", (PX0, PY1, F1), (PX1, PY1 + 0.037, PZ1 + 0.08), PAPER_W, bevel=0.0, segments=1)
    K.bevel_box("passage_wall_w", (PX0 - 0.037, PY0 - 0.037, F1), (PX0, PY1 + 0.037, PZ1 + 0.08), PAPER_W, bevel=0.0, segments=1)

# ================================================================== parlor dressing (zone 5b1, legacy origin = parlor centre)
with part("parlor"):
    # renovation scaffold against the south wall and the engineer's drafting trestle (legacy obstacle x[-7.4,-3.2] z[-2.8,1.2])
    P.scaffold("renovation_scaffold", -8.35, 2.0, -4.9, 3.2, F1, H_PARLOR - 0.35, decks=(1.6, 3.2), timber=TIMBER)
    P.drafting_trestle("drafting_trestle", (-6.0, 0.8, F1), facing="e", size=(2.0, 1.1), wood=WOOD, blueprint=BLUE, paper=PAPER)
    K.side_chair("trestle_stool", (-6.0, -0.15, F1), facing="n", fabric=LEATHER, wood=WOOD)
    # electrical conduit from the scaffold to the new arc lamps (Laptop)
    with laptop_only():
        P.tube_run("parlor_conduit", [(-6.6, 2.6, F1 + 4.6), (-4.6, 2.6, F1 + 4.6), (-4.6, -3.0, F1 + 4.6), (4.6, -3.0, F1 + 4.6),
                                      (4.6, 2.6, F1 + 4.6)], r=0.022, material=BRASS)
        P.tool_rack("scaffold_board", (-8.6, -0.6, F1 + 1.5), facing="e")
    # reception counter with the brass register and guest register
    zt = P.reception_counter("reception_counter", -2.0, 1.2, -3.275, F1, facing="s", depth=0.95)
    REGISTER = (0.05, -2.8, zt)
    P.cash_register("ncr_register", REGISTER, facing="s", drawer_open=True)
    K.side_chair("reception_chair", (-1.0, -1.85, F1), facing="s", fabric=LEATHER, wood=WOOD)
    # the oracle alcove: a fretwork canopy on two columns and a rug (the cabinet itself is a React prop)
    K.col_box("oracle_cabinet", 5.2, 3.2, F1, 6.8, 4.6, F1 + 2.5)
    for i, x in enumerate((4.95, 6.95)):
        K.porch_post(f"oracle_column_{i}", (x, 2.9, F1), 3.2, wood=WOOD)
    K.bevel_box("oracle_beam", (4.85, 2.82, F1 + 3.2), (7.05, 2.98, F1 + 3.38), WOOD, bevel=0.01, segments=1)
    K.spindle_frieze("oracle_frieze", (5.04, 2.9), (6.86, 2.9), F1 + 2.75, F1 + 3.2, wood=WOOD, spacing=0.22)
    K.rug("oracle_rug", 4.7, 2.95, 7.4, 5.3, F1, tint=RUG[1], border=RUG[1])
    # drayage crates packed for the move, with manifest tags (legacy crates x[5.6,7.8] z[1.2,4.4])
    for i, (x, y, s, f, z0) in enumerate(((6.3, -1.85, (1.3, 1.0, 0.9), 0.0, 0.0), (7.75, -2.0, (0.9, 0.8, 0.7), 8.0, 0.0),
                                          (6.4, -3.55, (1.2, 0.9, 1.0), -4.0, 0.0), (7.75, -3.6, (0.8, 0.9, 0.6), 0.0, 0.0),
                                          (6.3, -1.8, (0.9, 0.8, 0.55), 12.0, 0.9), (6.5, -3.5, (0.7, 0.7, 0.5), -10.0, 1.0))):
        K.crate(f"dray_crate_{i}", (x, y, F1 + z0), size=s, facing=f, wood=TIMBER, collide=(z0 == 0.0))
    g = K.Geo()
    for (x, y, z) in ((5.64, -1.7, F1 + 0.55), (5.79, -3.4, F1 + 0.6)):
        g.box((x - 0.012, y - 0.105, z - 0.075), (x, y + 0.105, z + 0.075), PAPER)     # tag backing, 5 mm round the painted card
    g.build("dray_tags")
    # seating by the sea windows: café tables with bentwood chairs, a settee group, armchairs
    for i, (x, y) in enumerate(((-2.7, 2.0), (2.7, 2.0), (-2.9, 5.1), (2.9, 5.1))):
        P.round_table(f"parlor_table_{i}", (x, y, F1), radius=0.45, wood=WOOD, cloth=PAPER)
        for j, a in enumerate((0.0, 2.1, 4.2)):
            cx, cy = x + 0.75 * math.cos(a + i), y + 0.75 * math.sin(a + i)
            P.bentwood_chair(f"parlor_chair_{i}_{j}", (cx, cy, F1), facing=math.degrees(math.atan2(-(y - cy), (x - cx))) - 90.0 + 180.0,
                             wood=WOOD, seat=VELVET)
    K.armchair("parlor_armchair_w", (-6.9, -3.2, F1), facing="e", fabric=VELVET, wood=WOOD)
    K.settee("parlor_settee_land", (-4.8, -6.3, F1), facing="n", width=1.6, fabric=VELVET, wood=WOOD)
    # piano, buffet sideboard and china cabinet along the land wall
    P.upright_piano("parlor_piano", (-2.8, -6.8, F1), facing="n")
    K.sideboard("parlor_sideboard", (3.9, -6.8, F1), facing="n", width=1.8, wood=WOOD)
    K.china_cabinet("parlor_china", (7.45, -6.8, F1), facing="n", width=1.1, wood=WOOD)
    # interior storm shutters folded beside the centre sea window (the legacy shutters hotspot)
    g = K.Geo()
    gl = K.Geo()
    for sx, a0 in ((-1, -1.45), (1, 0.85)):
        M = K._axes_frame((0.0, 7.0 - 0.06, F1), (1, 0, 0), (0, -1, 0))
        P.louvered_shutter(g, gl, M, a0, a0 + 0.6, 0.6, 3.75, WOOD, louvers=False)
    g.build("parlor_storm_shutters")
    gl.build("parlor_storm_shutters_laptop", tier="laptop")
    # pictures, palms, rugs
    K.painting("parlor_seascape_e", (8.6, -2.8, F1 + 2.6), facing="w", width=1.8, height=1.1, subject="paintingSeascape", frame_mat=BRASS)
    K.painting("parlor_portrait_w", (-8.6, -3.6, F1 + 2.6), facing="e", width=0.8, height=1.05, subject="paintingPortrait", frame_mat=BRASS)
    K.painting("parlor_landscape_s", (-6.0, -6.8, F1 + 4.2), facing="n", width=1.2, height=0.6, subject="paintingLandscape", frame_mat=BRASS,
               tier_level="laptop")
    K.painting("parlor_landscape_s2", (6.0, -6.8, F1 + 4.2), facing="n", width=1.2, height=0.6, subject="paintingSeascape", frame_mat=BRASS,
               tier_level="laptop")
    with laptop_only():
        P.palm_stand("parlor_palm_nw", (8.0, 6.4, F1))
        P.palm_stand("parlor_palm_sw", (-8.0, -2.2, F1))
    K.rug("parlor_rug", -4.2, -1.6, 4.0, 1.2, F1, tint=RUG[1], border=RUG[1])
    # coffered ceiling beams (Laptop), the hybrid gas-and-arc gasolier, arc lamps and sconces
    with laptop_only():
        for i, x in enumerate((-4.3, 0.0, 4.3)):
            K.bevel_box(f"parlor_beam_x_{i}", (x - 0.12, PARLOR[1] + 0.2, F1 + H_PARLOR - 0.3), (x + 0.12, PARLOR[3] - 0.2, F1 + H_PARLOR - 0.012), WOOD, bevel=0.01,
                        segments=1)
        for i, y in enumerate((-3.4, 3.6)):
            K.bevel_box(f"parlor_beam_y_{i}", (PARLOR[0] + 0.2, y - 0.12, F1 + H_PARLOR - 0.28), (PARLOR[2] - 0.2, y + 0.12, F1 + H_PARLOR - 0.03), WOOD,
                        bevel=0.01, segments=1)
    K.gasolier("parlor_gasolier", (0.0, 0.2, F1 + H_PARLOR), arms=6, drop=1.7, span=0.6)
    C.gasolier_electric_loops((0.0, 0.2, F1 + H_PARLOR - 1.7), span=0.6, arms=6)     # hybrid gas and electric
    arcs = [P.arc_lamp(f"parlor_arc_{i}", (x, y, F1 + H_PARLOR), drop=1.3) for i, (x, y) in enumerate(((-4.5, 3.6), (4.5, -3.4)))]
    sconces = [K.wall_sconce(f"parlor_sconce_{i}", (x, -6.8, F1 + 2.3), facing="n") for i, x in enumerate((-1.5, 1.5))]
    light("parlor_gasolier", (0.0, 0.2, F1 + H_PARLOR - 1.6), [Z1], 6.0, 9.0, WARM["gas"])
    light("parlor_arc_0", arcs[0], [Z1], 5.5, 8.0, COOL)
    light("parlor_arc_1", arcs[1], [Z1], 5.5, 8.0, COOL)
    light("parlor_sconces", (0.0, -6.4, F1 + 2.4), [Z1], 3.0, 6.0, WARM["lamp"], min_tier="laptop")
    spot("parlor_sea_windows", (0.0, 26.0, F1 + 11.0), (0.0, 0.0, F1), [Z1], intensity=160.0, distance=36.0, angle=0.42, color="c4d0dc")

with part("main"):
    # ---------------------------------------------------------------- arcade promenade
    for i, x in enumerate((10.3, 11.4, 12.5, 13.6)):
        # portrait and seascape cards (and the orchestrion panel) share the parlor's picture batches: a landscape
        # canvas was one more Mobile draw
        P.mutoscope(f"mutoscope_{i}", (x, -3.75, F1), facing="n", card="paintingPortrait" if i % 2 else "paintingSeascape")
    P.strength_tester("strength_tester", (15.1, -3.85, F1), facing="n")
    P.orchestrion("orchestrion", (18.0, -4.16, F1), facing="n", panel="paintingSeascape")
    P.ticket_kiosk("change_booth", (14.6, 1.6, F1), facing="w")
    for i, y in enumerate((3.4, 5.6)):
        P.mutoscope(f"mutoscope_e_{i}", (20.6, y, F1), facing="w", card="paintingSeascape")
    for i, (x, y, s, f) in enumerate(((19.6, -1.6, (1.1, 0.8, 0.9), 0.0), (19.7, -2.7, (0.9, 0.8, 1.2), 6.0), (18.8, -1.7, (0.6, 0.6, 0.5), -12.0))):
        K.crate(f"arcade_crate_{i}", (x, y, F1), size=s, facing=f, wood=TIMBER)
    for i, x in enumerate((12.5, 15.5)):
        P.slat_bench(f"arcade_bench_{i}", (x, 6.66, F1), facing="s", length=1.7, slats=WOOD)
    K.rug("arcade_runner", 9.4, -0.6, 20.2, 0.8, F1, tint=RUG[1], border=RUG[1])
    for i, x in enumerate((10.6, 14.0, 17.4)):
        K.painting(f"arcade_poster_{i}", (x + 1.0, -4.16, F1 + 2.65), facing="n", width=0.8, height=1.0,
                   subject=("paintingPortrait", "paintingLandscape", "paintingSeascape")[i], frame_mat=WOOD, tier_level="laptop" if i == 1 else None)
    with laptop_only():
        P.palm_stand("arcade_palm", (9.4, 6.4, F1))
    arcade_arcs = [P.arc_lamp(f"arcade_arc_{i}", (x, 1.6, F1 + H_ARCADE), drop=1.2) for i, x in enumerate((11.0, 18.0))]
    light("arcade_arc_0", arcade_arcs[0], [Z1], 5.0, 8.0, COOL)
    light("arcade_arc_1", arcade_arcs[1], [Z1], 5.0, 8.0, COOL)
    light("orchestrion_glow", (18.0, -3.2, F1 + 2.9), [Z1], 2.0, 4.0, "ffd8a0", min_tier="laptop")

    # ---------------------------------------------------------------- bar and buffet
    P.back_bar("back_bar", -19.3, -12.7, -3.76, F1, facing="n", depth=0.5, mirror=IRON)
    P.bar_counter("bar_counter", -19.6, -12.4, -1.5, F1, facing="n")
    for i, x in enumerate((-18.6, -17.2, -15.8, -14.4, -13.0)):
        K.lathe_prop(f"bar_stool_{i}", [(0.0, 0.0), (0.2, 0.0), (0.12, 0.05), (0.04, 0.1), (0.035, 0.68), (0.17, 0.7), (0.17, 0.76), (0.0, 0.77)],
                     (x, -0.8, F1), WOOD, segments=6)
        K.col_box(f"bar_stool_{i}", x - 0.18, -0.98, F1, x + 0.18, -0.62, F1 + 0.77)
    for i, (x, y) in enumerate(((-18.4, 2.6), (-15.0, 3.2), (-18.4, 5.5), (-12.2, 2.6))):
        P.round_table(f"bar_table_{i}", (x, y, F1), radius=0.42, wood=WOOD)
        for j, a in enumerate((0.4, 2.5, 4.6)):
            cx, cy = x + 0.72 * math.cos(a), y + 0.72 * math.sin(a)
            P.bentwood_chair(f"bar_chair_{i}_{j}", (cx, cy, F1), facing=math.degrees(math.atan2(-(y - cy), (x - cx))) + 90.0,
                             wood=WOOD, seat=LEATHER)
    K.sideboard("buffet", (-8.84, 0.6, F1), facing="w", width=2.0, wood=WOOD)
    K.china_cabinet("bar_china", (-8.84, -2.3, F1), facing="w", width=1.1, wood=WOOD)
    K.painting("bar_painting_n", (-8.84, 0.6, F1 + 2.3), facing="w", width=1.4, height=0.9, subject="paintingSeascape", frame_mat=BRASS)
    K.painting("bar_painting_w", (-20.6, 0.6, F1 + 2.6), facing="e", width=0.8, height=0.6, subject="paintingLandscape", frame_mat=BRASS,
               tier_level="laptop")
    K.rug("bar_rug", -19.4, 1.6, -11.2, 6.4, F1, tint=RUG[1], border=RUG[1])
    bar_gas = [K.gasolier(f"bar_gasolier_{i}", (x, 1.8, F1 + H_BAR), arms=4, drop=1.4) for i, x in enumerate((-17.0, -12.6))]
    light("bar_gasolier_0", (-17.0, 1.8, F1 + H_BAR - 1.3), [Z1], 5.0, 8.0, WARM["gas"])
    light("bar_gasolier_1", (-12.6, 1.8, F1 + H_BAR - 1.3), [Z1], 5.0, 8.0, WARM["gas"])
    light("back_bar_glow", (-16.0, -2.6, F1 + 2.2), [Z1], 2.5, 5.0, WARM["lamp"], min_tier="laptop")

    # ---------------------------------------------------------------- vestibule
    K.coat_stand("vest_coat_stand", (-3.4, -9.8, F1), wood=WOOD)
    K.settee("vest_bench", (3.5, -8.7, F1), facing="w", width=1.4, fabric=LEATHER, wood=WOOD)
    K.painting("vest_painting", (-2.6, -7.04, F1 + 1.9), facing="s", width=0.7, height=0.9, subject="paintingPortrait", frame_mat=BRASS)
    K.rug("vest_mat", -1.0, -10.2, 1.0, -7.2, F1, tint=RUG[1], border=RUG[1])
    vest_lamp = K.pendant_lamp("vest_pendant", (0.0, -8.7, F1 + H_VEST), drop=1.2, rose=PLASTER)
    light("vest_pendant", vest_lamp, [Z1], 4.0, 6.0, WARM["globe"])

    # ---------------------------------------------------------------- 1907 clue geometry (zone 5b1 only)
    # the brush box on the trestle (centre x -5.9, three.js z -1.2) and the Oracle's drayage tag
    C.brush_box((-5.9, 1.2), F1 + 0.9)
    C.oracle_alcove_tag((4.95, 2.9), F1)
    C.storm_bar(6.915, F1)
    # tar buckets by the flue on the land wall near the trestle (bark_act3_1907_cliff_003)
    C.flue_breast(-8.15, -7.45, PARLOR[1], 0.30, F1, H_PARLOR - 0.012)
    C.tar_bucket("tar_bucket_0", (-7.24, -6.55, F1), ladle=True)
    C.tar_bucket("tar_bucket_1", (-6.92, -6.60, F1))
    C.open_till_drawer(REGISTER, "s", WOOD)
    # drop cloths over the half-crated arcade pieces (act3_1907_parlor_010)
    C.drop_cloth("arcade_drop_cloth_0", (19.6, -1.6), (1.1, 0.8), F1 + 0.9)
    C.drop_cloth("arcade_drop_cloth_1", (19.7, -2.7), (0.9, 0.8), F1 + 1.2, yaw=6.0, drop=0.62)
    C.drop_cloth("arcade_drop_cloth_2", (18.8, -1.7), (0.6, 0.6), F1 + 0.5, yaw=-12.0, drop=0.34)

# ================================================================== tower and gallery (zone 5b2)
with part("tower"):
    s_lamps = [K.wall_sconce(f"shaft_s_sconce_{i}", (x, -6.8, z), facing="n") for i, (x, z) in
               enumerate(((-12.2, F1 + 2.2), (-18.0, F2 + 0.4), (-13.0, F2 + 3.6)))]
    light("shaft_s_low", s_lamps[0], [Z2, Z1], 4.0, 7.0, WARM["gas"])
    light("shaft_s_mid", s_lamps[1], [Z2], 4.0, 7.0, WARM["gas"])
    light("shaft_s_high", s_lamps[2], [Z2], 4.0, 7.0, WARM["gas"])
    K.painting("shaft_s_portrait", (-14.5, -6.8, F1 + 4.0), facing="n", width=0.9, height=1.2, subject="paintingPortrait", frame_mat=BRASS)
    # upper tea gallery: settee groups, tea tables, a bookcase, palms, a telescope by the balcony door
    K.settee("gal_settee_0", (-17.2, 4.8, F2), facing="e", width=1.7, fabric=("velvet", "3a5a4a"), wood=WOOD)
    K.armchair("gal_armchair_0", (-15.4, 6.2, F2), facing="s", fabric=("velvet", "3a5a4a"), wood=WOOD)
    K.armchair("gal_armchair_1", (-15.4, 3.4, F2), facing="n", fabric=("velvet", "3a5a4a"), wood=WOOD)
    P.round_table("gal_tea_table_0", (-16.0, 4.8, F2), radius=0.4, height=0.55, wood=WOOD, cloth=PAPER, segments=10)
    K.settee("gal_settee_1", (-11.0, -1.9, F2), facing="n", width=1.7, fabric=("velvet", "3a5a4a"), wood=WOOD)
    K.armchair("gal_armchair_2", (-12.8, -0.4, F2), facing="e", fabric=("velvet", "3a5a4a"), wood=WOOD)
    P.round_table("gal_tea_table_1", (-11.0, -0.6, F2), radius=0.4, height=0.55, wood=WOOD, cloth=PAPER, segments=10)
    for i, (x, y) in enumerate(((-18.6, 1.0), (-11.4, 4.6))):
        P.round_table(f"gal_table_{i}", (x, y, F2), radius=0.42, wood=WOOD, cloth=PAPER, segments=10)
        for j, a in enumerate((0.5, 2.6, 4.7)):
            cx, cy = x + 0.72 * math.cos(a), y + 0.72 * math.sin(a)
            P.bentwood_chair(f"gal_chair_{i}_{j}", (cx, cy, F2), facing=math.degrees(math.atan2(-(y - cy), (x - cx))) + 90.0,
                             wood=WOOD, seat=("velvet", "3a5a4a"))
    K.bookcase("gal_bookcase", (-8.84, 2.0, F2), facing="w", width=1.4, height=2.2, depth=0.34, shelves=5, wood=WOOD, ornaments=(BRASS,))
    P.telescope("gal_telescope", (-12.4, 6.2, F2), facing=10.0)
    K.painting("gal_seascape", (-8.84, -1.6, F2 + 2.1), facing="w", width=1.4, height=0.9, subject="paintingSeascape", frame_mat=BRASS)
    K.painting("gal_landscape", (-20.6, 0.6, F2 + 2.2), facing="e", width=1.1, height=0.7, subject="paintingLandscape", frame_mat=BRASS,
               tier_level="laptop")
    K.rug("gal_rug", -18.4, 3.0, -13.0, 6.6, F2, tint="3a4a5a", border="1a2a3a")
    with laptop_only():
        P.palm_stand("gal_palm_0", (-20.0, 6.4, F2))
        P.palm_stand("gal_palm_1", (-9.5, 6.4, F2))
    gal_lamps = [K.gasolier(f"gal_gasolier_{i}", (x, 1.6, F2 + H_GAL), arms=4, drop=1.1) for i, x in enumerate((-17.4, -12.0))]
    light("gal_gasolier_0", (-17.4, 1.6, F2 + H_GAL - 1.0), [Z2], 5.0, 8.0, WARM["gas"])
    light("gal_gasolier_1", (-12.0, 1.6, F2 + H_GAL - 1.0), [Z2], 5.0, 8.0, WARM["gas"])
    spot("gal_sea_windows", (-14.0, 24.0, F2 + 9.0), (-14.0, 1.0, F2), [Z2], intensity=120.0, distance=32.0, angle=0.45, color="c4d0dc")

# ================================================================== turret camera obscura (zone 5b2, legacy origin = table centre)
with part("turret"):
    TC = LF(Z2, 0.0, 0.0)
    P.projection_table("projection_table", TC, F3, gap_dir=(0.0, 1.0))
    # B6-1: the table carries the picture of the shore and lights the room as a bake source: cool white, from
    # above the table. The picture is now two story nodes: a dim blur before Puzzle 11 and the sharp view after
    # (a hole for the flash spot, which sits at zone-local (-0.38, -0.42)).
    C.obscura_blurred(TC, F3 + 1.004)
    P.table_image("Cliff1907ObscuraSharp", TC, F3, hole=(TC[0] - 0.38, TC[1] + 0.42), lift=1.013, highlight=True)
    K.bake_source("projection_table", (TC[0], TC[1], F3 + 1.7), color="cfe4ff", radius=6.0, strength=1.0, zone_ids=[Z2])
    C.vernier_post((TC[0] + 1.35, TC[1] + 0.2, F3 + 1.25), F3 + 1.02)     # the object under the camera obscura puzzle hotspot
    PED = (TC[0], TC[1] + 1.64, F3)
    P.azimuth_pedestal("azimuth_pedestal", PED, facing="s")
    C.niche_doors(PED, "s")
    # a framed Seal Rocks print over the desk (it also keeps a seascape batch in the turret chunk)
    K.painting("turret_seal_rocks_print", (TURRET[2], 0.5, F3 + 1.85), facing="w", width=0.5, height=0.36, subject="paintingSeascape",
               frame_mat=WOOD)
    # B6-1: a shaded oil lamp on a side table by the door (the door is in the land wall, x -10.6 .. -9.5)
    K.bevel_box("door_table_top", (-8.9, -3.6, F3 + 0.72), (-8.3, -3.2, F3 + 0.76), WOOD, bevel=0.005, segments=1)
    for dx, dy in ((-8.86, -3.56), (-8.34, -3.56), (-8.86, -3.24), (-8.34, -3.24)):
        K.bevel_box(f"door_table_leg_{dx}_{dy}".replace(".", "p").replace("-", "m"), (dx - 0.015, dy - 0.015, F3), (dx + 0.015, dy + 0.015, F3 + 0.72), WOOD,
                    bevel=0.0, segments=1)
    K.col_box("zz_obscura_door_table", -8.9, -3.6, F3, -8.3, -3.2, F3 + 0.8)
    oil = P.oil_lamp("obscura_oil_lamp", (-8.6, -3.4, F3 + 0.76))
    light("obscura_oil_lamp", oil, [Z2], 3.0, 5.0, WARM["lamp"], bake=(5.5, 1.1))
    P.engineer_desk("obscura_desk", (-6.45, -0.96, F3), facing="w", ceiling=F3 + H_TUR)
    K.side_chair("obscura_desk_chair", (-7.55, -0.4, F3), facing="e", fabric=LEATHER, wood=WOOD)
    # periscope collar and fixed lens tube in the ceiling (the revolving hood below it is a React prop)
    g = K.Geo()
    g.lathe([(0.0, 0.0), (0.5, 0.0), (0.42, -0.06), (0.32, -0.1), (0.0, -0.1)], (TC[0], TC[1], F3 + H_TUR), BRASS, segments=12)
    g.lathe([(0.0, 0.0), (0.3, 0.0), (0.3, H_TUR - 3.95), (0.0, H_TUR - 3.95)], (TC[0], TC[1], F3 + 3.95), BRASS, segments=10)
    g.build("periscope_collar")
    # octagonal corner panels and radial ceiling ribs
    g = K.Geo()
    for (cx, cy, sx, sy) in ((TURRET[0], TURRET[1], 1, 1), (TURRET[2], TURRET[1], -1, 1), (TURRET[0], TURRET[3], 1, -1),
                             (TURRET[2], TURRET[3], -1, -1)):
        g.prism([(cx, cy), (cx + sx * 0.9, cy), (cx, cy + sy * 0.9)], (0, 0, F3), (1, 0, 0), (0, 1, 0), (0, 0, H_TUR - 0.02), WOOD)
    g.build("turret_corners")
    for (cx, cy, sx, sy) in ((TURRET[0], TURRET[1], 1, 1), (TURRET[2], TURRET[1], -1, 1), (TURRET[0], TURRET[3], 1, -1),
                             (TURRET[2], TURRET[3], -1, -1)):
        K.col_box(f"turret_corner_{int(sx > 0)}{int(sy > 0)}", min(cx, cx + sx * 0.45), min(cy, cy + sy * 0.45), F3,
                  max(cx, cx + sx * 0.45), max(cy, cy + sy * 0.45), F3 + H_TUR)
    with laptop_only():
        for k in range(8):
            a = k * math.pi / 4
            g = K.Geo()
            P.cyl(g, (TC[0] + 0.55 * math.cos(a), TC[1] + 0.55 * math.sin(a), F3 + H_TUR - 0.06),
                  (TC[0] + 4.5 * math.cos(a), TC[1] + 4.5 * math.sin(a), F3 + H_TUR - 0.06), 0.05, WOOD, segments=4)
            g.build(f"turret_rib_{k}")
    # blackout shutters: closed over every window but the north sea window, which stands open on the storm
    g = K.Geo()
    gl = K.Geo()
    for key in ("turret_sea_0", "turret_south_0", "turret_south_1", "turret_north_0", "turret_north_1", "turret_land_0",
                "turret_sea_1"):
        o = OPS[key]
        M = o.M @ K._axes_frame((0, 0.03, 0), (1, 0, 0), (0, 1, 0))
        if key == "turret_sea_1":
            for a0, a1 in ((o.offset - 0.62, o.offset - 0.12), (o.offset + o.width + 0.12, o.offset + o.width + 0.62)):
                P.louvered_shutter(g, gl, M, a0, a1, o.sill + 0.02, o.head - 0.02, WOOD, trim_on_laptop=True)
        else:
            P.louvered_shutter(g, gl, M, o.offset - 0.04, o.offset + o.width / 2, o.sill - 0.04, o.head + 0.04, WOOD, louvers=False, trim_on_laptop=True)
            P.louvered_shutter(g, gl, M, o.offset + o.width / 2, o.offset + o.width + 0.04, o.sill - 0.04, o.head + 0.04, WOOD, louvers=False, trim_on_laptop=True)
    g.build("turret_shutters")
    gl.build("turret_shutters_laptop", tier="laptop")
    K.rug("turret_rug", TC[0] - 2.4, TC[1] - 2.4, TC[0] + 2.4, TC[1] + 2.4, F3, tint="2a2a3a", border="1a1a24")
    # the same warm-white globe as every other lamp (an amber globe was a Mobile draw of its own); the light stays amber
    t_sconces = [K.wall_sconce(f"turret_sconce_{i}", (x, TURRET[1], F3 + 2.2), facing="n") for i, x in enumerate((-12.0, -8.2))]
    light("turret_sconces", ((t_sconces[0].x + t_sconces[1].x) / 2, TURRET[1] + 0.4, F3 + 2.3), [Z2], 5.0, 8.0, "ffb070")
    light("turret_table_glow", (TC[0], TC[1], F3 + 2.2), [Z2], 4.5, 7.0, "9ce0ff")
    light("turret_desk", (-6.6, -0.9, F3 + 1.4), [Z2], 2.0, 4.0, WARM["lamp"], min_tier="laptop")
    spot("turret_sea_window", (-7.5, 16.0, F3 + 6.0), (TC[0], TC[1], F3 + 0.9), [Z2], intensity=70.0, distance=24.0, angle=0.35,
         color="b8d0e8", shadow=False)

# ================================================================== dynamo cellar (zone 5b3, legacy origin = cellar centre, yaw 3)
with part("cellar"):
    DA, DB = LF(Z3, -2.8, 0.6), LF(Z3, 2.8, 0.6)
    P.dynamo("dynamo_a", DA, F0, governor=True, paint=ENAMEL, copper=BRIGHT_COPPER)
    P.dynamo("dynamo_b", DB, F0, paint=ENAMEL, copper=BRIGHT_COPPER)
    # overhead line shaft with belts down to each dynamo's flywheel (the rims are React, centre x + 0.45, z + 1.15, r 0.62)
    LSX = DA[0] + 0.45
    P.line_shaft("line_shaft", LSX, -6.75, 7.9, F0 + 3.75, [(DA[1], 0.32, (DA[1], F0 + 1.15, 0.6)), (DB[1], 0.32, (DB[1], F0 + 1.15, 0.6)),
                                                            (-5.8, 0.55, None)], ceiling=F0 + H_CEL)
    SW_Y = (-2.25, 3.75)
    SW_MID = LF(Z3, 0.35, 0)[1]       # the paralleling switch bay, zone-local x 0.35
    P.switchboard("switchboard", 31.47, SW_Y[0], SW_Y[1], F0, height=2.8, gauges=[(LF(Z3, 1.4, 0)[1], 2.15), (LF(Z3, -1.4, 0)[1], 2.15)],
                  skip=[(SW_MID, 1.35)])
    C.paralleling_switch(31.47, SW_MID, F0)
    # apprentice's chalk slate on the wall beside the switchboard
    g = K.Geo()
    sy = LF(Z3, -3.2, 0)[1]
    g.box((31.84, sy - 0.52, F0 + 1.0), (31.9, sy + 0.52, F0 + 1.72), WOOD)
    g.box((31.83, sy - 0.47, F0 + 1.05), (31.84, sy + 0.47, F0 + 1.67), ("paintedTimber", "2e3b37"))      # 1 cm round the painted slate
    g.box((31.78, sy - 0.4, F0 + 1.0), (31.84, sy + 0.4, F0 + 1.04), WOOD)
    g.build("chalk_slate")
    HC = LF(Z3, 4.5, -2.7)
    P.pneumatic_hoist("lens_hoist", HC, F0, F0 + H_CEL)
    C.lens_carriers(HC, F0, HC[1] - 0.55)
    P.tube_run("tube_run_land", [(HC[0] - 0.4, CELLAR[1] + 0.15, F0 + 3.9), (31.6, CELLAR[1] + 0.15, F0 + 3.9), (31.6, SW_Y[0], F0 + 3.9),
                                 (31.6, SW_Y[0], F0 + 2.95)])
    P.tube_run("tube_run_land_2", [(22.0, CELLAR[1] + 0.25, F0 + 3.75), (HC[0] - 0.4, CELLAR[1] + 0.25, F0 + 3.75),
                                   (HC[0] - 0.4, HC[1] - 0.55, F0 + 3.75)])
    P.tube_station("tube_station", (24.5, CELLAR[1], F0 + 1.5), facing="n")
    P.coal_bunker_door("seacave_door", (L(Z3, -6.2, 0, -3.4)[0], CELLAR[3], F0), facing="s")
    K.col_box("seacave_door", L(Z3, -6.2, 0, -3.4)[0] - 0.75, CELLAR[3] - 0.18, F0, L(Z3, -6.2, 0, -3.4)[0] + 0.75, CELLAR[3], F0 + 2.6)
    # clear of the wall (it stood half inside it), so the whole top takes the painted dynamo chart, and 0.4 m along it
    # so that the open cellar door leaf (to x 20.98) misses the end
    K.workbench("cellar_bench", (22.0, CELLAR[1] + 0.39, F0), facing="n", size=(1.8, 0.75), wood=WOOD)
    P.tool_rack("cellar_tool_rack", (21.6, CELLAR[1], F0 + 1.6), facing="n")
    K.open_shelves("cellar_shelves", (CELLAR[0], 5.6, F0), facing="e", width=1.6, height=2.0, depth=0.42, shelves=3, wood=WOOD,
                   kinds=("tins", "jars", "crate", "tins"), bottom="crate", materials={"crate": TIMBER, "tin": IRON, "jar": "porcelain",
                                                                                     "china": "porcelain", "sack": PAPER})
    for i, (x, y, s, f) in enumerate(((22.4, 7.2, (0.8, 0.6, 0.6), 0.0), (23.3, 7.3, (0.7, 0.6, 0.5), 12.0), (22.5, 7.3, (0.6, 0.5, 0.4), -8.0))):
        K.crate(f"cellar_crate_{i}", (x, y, F0 + (0.6 if i == 2 else 0.0)), size=s, facing=f, wood=TIMBER, collide=(i != 2))
    # floor cable trench covers (cast iron, 12 mm proud) from the dynamos to the switchboard
    g = K.Geo()
    for y in (DA[1], DB[1]):
        g.box((DA[0] - 1.4, y - 0.18, F0), (DA[0] - 0.78, y + 0.18, F0 + 0.012), IRON)
    g.box((DA[0] - 1.4, DB[1] + 0.18, F0), (DA[0] - 1.04, DA[1] - 0.18, F0 + 0.012), IRON)
    g.build("trench_covers")
    c_arcs = [P.arc_lamp(f"cellar_arc_{i}", (x, y, F0 + H_CEL), drop=0.9) for i, (x, y) in enumerate(((22.6, 1.1), (28.8, 1.1), (28.6, -4.6)))]
    light("cellar_arc_0", c_arcs[0], [Z3], 7.5, 9.0, COOL)
    light("cellar_arc_1", c_arcs[1], [Z3], 7.5, 9.0, COOL)
    light("cellar_arc_2", c_arcs[2], [Z3], 6.0, 8.0, COOL, min_tier="laptop")
    light("switchboard_gauges", (30.9, 1.1, F0 + 2.2), [Z3], 2.0, 4.0, "ffbd59", min_tier="laptop")
    n_lamps = [K.wall_sconce(f"shaft_n_sconce_{i}", (x, -6.8, z), facing="n") for i, (x, z) in enumerate(((11.6, F1 + 1.8), (16.6, F0 + 2.2)))]
    light("shaft_n_high", n_lamps[0], [Z3, Z1], 4.0, 7.0, WARM["gas"])
    light("shaft_n_low", n_lamps[1], [Z3], 4.0, 7.0, WARM["gas"])
    spot("cellar_sea_windows", (24.0, 22.0, F0 + 8.0), (25.0, 1.0, F0), [Z3], intensity=90.0, distance=30.0, angle=0.45, color="b8c8d8")

# ================================================================== exterior shell: facades, roofs, verandas, terrace, forecourt
EXT = {}


def ext_ops(face, keys):
    out = []
    for k in keys:
        o = OPS[k]
        (x0, y0, x1, y1), z0 = ROOMS[o.room]
        a = (x0 if face in ("n", "s") else y0) + o.offset
        out.append((a, a + o.width, z0 + o.sill, z0 + o.sill + o.head - o.sill, "window" if o.kind == "window" else "door"))
    return out


SEA = 7.12
LAND = -6.92
CW = dict(body=SIDING, trim=SIDING, lap=0.0, corner=False)
E_PARLOR, E_ARC, E_SOUTH, E_SHS, E_SHN, E_VEST, E_TUR = 22.3, 21.95, 26.35, F3 + 3.55, F1 + 3.75, 21.25, 31.0
with part("shell"):
    # sea facade (the veranda side) and the gallery above
    K.clad_wall("ext_sea_main", "n", SEA, -8.72, 21.08, F1, E_ARC,
                ext_ops("n", ["parlor_sea_0", "parlor_sea_1", "parlor_sea_2", "parlor_sea_3", "parlor_sea_4", "arcade_sea_0", "arcade_sea_1",
                              "arcade_sea_2", "arcade_sea_door"]), **CW)
    K.clad_wall("ext_sea_parlor_top", "n", SEA, -8.72, 8.72, E_ARC, E_PARLOR, (), **CW)
    K.clad_wall("ext_sea_south", "n", SEA, -20.72, -8.72, F1, E_SOUTH,
                ext_ops("n", ["bar_sea_0", "bar_sea_1", "bar_sea_door", "gallery_sea_0", "gallery_sea_1", "gallery_balcony_door"]), **CW)
    # south facade (towards Ocean Beach)
    K.clad_wall("ext_south_bar", "w", -20.72, -3.88, SEA, F1, E_SOUTH,
                ext_ops("w", ["bar_south_0", "bar_south_1", "bar_south_2", "gallery_south_0", "gallery_south_1", "gallery_south_2"]), **CW)
    K.clad_wall("ext_south_shaft", "w", -20.72, LAND, -3.88, F1, E_SHS, ext_ops("w", ["shaft_s_south"]), **CW)
    # land facade
    K.clad_wall("ext_land_shaft_s", "s", LAND, -20.72, -8.72, FC, E_SHS, ext_ops("s", ["shaft_s_land_0", "shaft_s_land_1", "shaft_s_land_2"]), **CW)
    K.clad_wall("ext_land_parlor_w", "s", LAND, -8.72, -4.12, FC, E_PARLOR, ext_ops("s", ["parlor_land_0"]), **CW)
    K.clad_wall("ext_land_parlor_e", "s", LAND, 4.12, 8.72, FC, E_PARLOR, ext_ops("s", ["parlor_land_1"]), **CW)
    K.clad_wall("ext_land_parlor_top", "s", LAND, -4.12, 4.12, F1 + H_VEST + 0.16, E_PARLOR, (), **CW)
    K.clad_wall("ext_land_shaft_n", "s", LAND, 8.72, 19.72, FC, E_SHN, ext_ops("s", ["shaft_n_land"]), **CW)
    K.clad_wall("ext_land_arcade", "s", -4.28, 19.72, 21.12, F1, E_ARC, (), **CW)
    K.clad_wall("ext_vest_front", "s", -10.52, -4.12, 4.12, F1, E_VEST, ext_ops("s", ["vest_front"]), **CW)
    K.clad_wall("ext_vest_e", "e", 4.12, -10.52, LAND, FC, E_VEST, ext_ops("e", ["vest_e_0"]), **CW)
    K.clad_wall("ext_vest_w", "w", -4.12, -10.52, LAND, FC, E_VEST, ext_ops("w", ["vest_w_0"]), **CW)
    # north faces (towards the terrace)
    K.clad_wall("ext_north_arcade", "e", 21.12, -4.28, SEA, F1, E_ARC,
                ext_ops("e", ["arcade_north_0", "arcade_north_1", "arcade_terrace_door"]), **CW)
    K.clad_wall("ext_north_shaft_n", "e", 19.72, LAND, -4.28, F1, E_SHN, (), **CW)
    # faces above lower roofs
    K.clad_wall("ext_parlor_over_shaft_n", "e", 8.72, LAND, -4.28, E_SHN + 0.01, E_PARLOR, (), **CW)
    K.clad_wall("ext_gallery_e", "e", -8.72, -3.88, SEA, E_PARLOR - 0.14, E_SOUTH, (), **CW)
    K.clad_wall("ext_shaft_s_e", "e", -8.72, LAND, -3.88, E_PARLOR - 0.14, E_SHS, (), **CW)
    # turret tower
    K.clad_wall("ext_tur_n_low", "n", 5.76, -8.72, -5.23, E_PARLOR - 0.14, F3 - 0.2, (), **CW)
    K.clad_wall("ext_tur_n", "n", 5.76, -14.87, -5.23, F3 - 0.2, E_TUR, ext_ops("n", ["turret_sea_0", "turret_sea_1"]), **CW)
    K.clad_wall("ext_tur_e", "e", -5.23, -3.88, 5.76, E_PARLOR - 0.14, E_TUR, ext_ops("e", ["turret_north_0", "turret_north_1"]), **CW)
    K.clad_wall("ext_tur_w", "w", -14.87, -3.88, 5.76, E_SOUTH - 0.2, E_TUR, ext_ops("w", ["turret_south_0", "turret_south_1"]), **CW)
    K.clad_wall("ext_tur_s_low", "s", -3.88, -8.72, -5.23, E_PARLOR - 0.14, E_SHS, ext_ops("s", ["turret_land_0"]), **CW)
    K.clad_wall("ext_tur_s", "s", -3.88, -14.87, -5.23, E_SHS, E_TUR, (), **CW)
    # roofs (slate hips) and bracketed cornices
    K.hip_roof("roof_parlor", -8.72, LAND, 8.72, SEA, E_PARLOR, pitch_deg=20.0, overhang=0.5, roof=ROOF)   # ridge below the turret floor
    K.hip_roof("roof_arcade", 8.72, -4.28, 21.12, SEA, E_ARC - 0.01, pitch_deg=30.0, overhang=0.5, roof=ROOF)
    # the turret stands on the east part of the south block: hip over the west part, a flat lead roof in front of the turret
    K.hip_roof("roof_south", -20.72, -3.88, -15.45, SEA, E_SOUTH, pitch_deg=32.0, overhang=0.5, roof=ROOF)
    K.bevel_box("roof_south_flat", (-14.8, 5.8, E_SOUTH - 0.14), (-8.6, SEA + 0.3, E_SOUTH + 0.02), ROOF, bevel=0.0, segments=1)
    K.hip_roof("roof_shaft_s", -20.72, LAND, -8.72, -3.88, E_SHS, pitch_deg=32.0, overhang=0.4, roof=ROOF)
    K.hip_roof("roof_shaft_n", 8.72, LAND, 19.72, -4.28, E_SHN, pitch_deg=30.0, overhang=0.4, roof=ROOF)
    K.gable_roof("roof_vest", -4.12, -13.0, 4.12, LAND, E_VEST, pitch_deg=48.0, overhang=0.3, roof=ROOF, gable=TRIM, shingle=None, ends=("s",),
                 along="y")
    ridge = K.hip_roof("roof_turret", -14.87, -3.88, -5.23, 5.76, E_TUR, pitch_deg=60.0, overhang=0.45, roof=ROOF)
    # periscope cupola and flagstaff on the turret peak
    TCx, TCy = -10.05, 0.94
    K.lathe_prop("periscope_cupola", [(0.0, 0.0), (0.7, 0.0), (0.7, 1.1), (0.85, 1.15), (0.85, 1.25), (0.3, 1.9), (0.0, 2.0)], (TCx, TCy, ridge - 1.4),
                 BRASS, segments=10)
    K.lathe_prop("turret_flagstaff", [(0.0, 0.0), (0.06, 0.0), (0.04, 5.0), (0.07, 5.05), (0.07, 5.2), (0.0, 5.3)], (TCx, TCy, ridge + 0.5),
                 TRIM, segments=6)
    K.bevel_box("turret_pennant", (TCx + 0.04, TCy - 0.01, ridge + 4.0), (TCx + 1.6, TCy + 0.01, ridge + 4.5), TRIM, bevel=0.0,
                segments=1)
    # open paths: no cornice runs along a wall that a taller block (gallery, stair tower) stands against
    K.cornice("cornice_parlor", [(-8.68, SEA), (8.72, SEA), (8.72, LAND), (-8.68, LAND)], E_PARLOR, depth=0.4, height=0.3, body=TRIM,
              brackets=1.2, closed=False)
    K.cornice("cornice_arcade", [(8.78, SEA), (21.12, SEA), (21.12, -4.28), (8.78, -4.28)], E_ARC, depth=0.4, height=0.3, body=TRIM, brackets=1.2, closed=False)
    # the east run (x -8.72) stood inside the turret room as a white plank across its floor (audit still 5b2 04-cross): dropped
    K.cornice("cornice_south", [(-20.72, -3.88), (-20.72, SEA), (-8.86, SEA)], E_SOUTH, depth=0.4, height=0.3, body=TRIM,
              brackets=1.2, closed=False)
    K.cornice("cornice_turret", [(-5.23, -3.88), (-14.87, -3.88), (-14.87, 5.76), (-5.23, 5.76)], E_TUR, depth=0.45, height=0.35, body=TRIM,
              brackets=1.2, closed=True)
    # corner turrets (bartizans) on the sea corners
    P.bartizan("bartizan_nw", 21.12, SEA, 1.3, E_ARC + 0.05, 2.2, 4.2, body=SIDING, trim=SIDING, roof=ROOF, finial=IRON, lit=LIT)
    P.bartizan("bartizan_sw", -20.72, SEA, 1.3, E_SOUTH + 0.05, 2.0, 4.0, body=SIDING, trim=SIDING, roof=ROOF, finial=IRON, lit=LIT)
    P.bartizan("bartizan_ne", 21.12, -4.28, 1.1, E_ARC + 0.05, 1.8, 3.6, body=SIDING, trim=SIDING, roof=ROOF, finial=IRON, lit=LIT)
    # stone plinths below the main floor (the building stands on the basalt), 60 mm proud of the siding plane
    g = K.Geo()
    g.box((-20.78, SEA, 10.5), (19.72, SEA + 0.06, F1 - 0.26), STONE)
    g.box((-20.78, LAND, 10.5), (-20.72, SEA + 0.06, F1 - 0.01), STONE)
    g.box((19.72, CELLAR[3] + T, 10.5), (32.04, CELLAR[3] + T + 0.04, F1 - 0.15), STONE)
    g.box((CELLAR[2] + T, LAND - 0.02, 10.5), (CELLAR[2] + T + 0.04, CELLAR[3] + T + 0.04, F1 - 0.15), STONE)
    g.build("foundations")

    # ---------------------------------------------------------------- the sea veranda and the gallery balcony
    VY0, VY1 = SEA, 10.4
    K.bevel_box("veranda_deck", (-20.72, VY0, F1 - 0.25), (21.12, VY1, F1), DECK, bevel=0.0, segments=1)
    K.nav_box("veranda", -20.6, VY0, 21.12, VY1 - 0.1, F1)
    K.col_box("veranda_under", -20.72, VY0, F1 - 4.0, 21.12, VY1, F1 - 0.4)
    posts = [-20.5 + 3.0 * i for i in range(14)] + [20.9]
    for i, x in enumerate(posts):
        K.porch_post(f"veranda_post_{i}", (x, VY1 - 0.15, F1), F2 - F1 - 0.25, wood=TRIM)
    P.rail_run("veranda_rail", (-20.6, VY1 - 0.15), (21.0, VY1 - 0.15), F1, material=TRIM, collide=False)
    K.col_box("veranda_rail", -20.72, VY1 - 0.25, F1, 21.12, VY1 + 0.05, F1 + 1.15)
    P.rail_run("veranda_rail_s", (-20.6, VY0 + 0.1), (-20.6, VY1 - 0.15), F1, material=TRIM)
    for i in range(len(posts) - 1):
        if posts[i + 1] - posts[i] > 0.5:
            P.fret_valance(f"veranda_frieze_{i}", (posts[i] + 0.1, VY1 - 0.15), (posts[i + 1] - 0.1, VY1 - 0.15), F2 - 0.85, F2 - 0.35, material=TRIM)
    # lean-to veranda roof (parlor and arcade) and brackets under the deck edge
    g = K.Geo()
    g.slab([(-8.72, SEA + 0.01, E_ARC - 0.6), (21.04, SEA + 0.01, E_ARC - 0.6), (21.04, VY1 + 0.45, E_ARC - 1.2), (-8.72, VY1 + 0.45, E_ARC - 1.2)],
           0.1, ROOF, normal_hint=(0, 0, 1))
    g.build("veranda_roof")
    g = K.Geo()
    for x in posts:
        g.prism([(0.0, 0.0), (0.0, -1.6), (1.6, 0.0)], (x - 0.06, SEA + 0.02, F1 - 0.27), (0, 1, 0), (0, 0, 1), (0.12, 0, 0), DECK)
    g.build("veranda_brackets")
    # balcony over the south half (zone 5b2)
    K.bevel_box("balcony_deck", (-20.72, VY0 + 0.045, F2 - 0.25), (-8.72, VY1, F2), DECK, bevel=0.0, segments=1)
    K.nav_box("balcony", -20.6, SEA, -8.84, VY1 - 0.1, F2)
    P.rail_run("balcony_rail", (-20.6, VY1 - 0.15), (-8.84, VY1 - 0.15), F2, material=TRIM)
    P.rail_run("balcony_rail_e", (-8.84, VY0 + 0.1), (-8.84, VY1 - 0.15), F2, material=TRIM)
    P.rail_run("balcony_rail_w", (-20.6, VY0 + 0.1), (-20.6, VY1 - 0.15), F2, material=TRIM)
    veranda_lamps = [P.bracket_lantern(f"veranda_lantern_{i}", (x, SEA, F1 + 2.6), facing="n") for i, x in enumerate((-14.0, -5.0, 5.0, 14.0))]
    # Phase 4c: sawn brackets under the fret valance at every post head (Laptop)
    g = K.Geo()
    for i, x in enumerate(posts):
        P.post_brackets(g, [x], F2 - 0.85, VY1 - 0.15, span=0.5, drop=0.5, material=TRIM,
                        sides=(1,) if i == 0 else ((-1,) if i == len(posts) - 1 else (-1, 1)))
    g.build("veranda_post_brackets", tier="laptop")

    # ---------------------------------------------------------------- north terrace over the dynamo cellar
    TX1, TY0, TY1 = CELLAR[2] + T, LAND, CELLAR[3] + T
    K.bevel_box("terrace_deck_a", (21.12, TY0, F1 - 0.22), (TX1, TY1, F1), STONE, bevel=0.0, segments=1)
    K.bevel_box("terrace_deck_b", (19.72, TY0, F1 - 0.22), (21.12, -4.28, F1), STONE, bevel=0.0, segments=1)
    K.nav_box("terrace", 21.12, TY0 + 0.1, TX1 - 0.1, TY1 - 0.1, F1)
    K.nav_box("terrace_corner", 19.84, TY0 + 0.1, 21.12, -4.28, F1)
    P.rail_run("terrace_rail_n", (TX1 - 0.12, TY0 + 0.12), (TX1 - 0.12, TY1 - 0.12), F1, material=TRIM)
    P.rail_run("terrace_rail_sea", (21.3, TY1 - 0.12), (TX1 - 0.12, TY1 - 0.12), F1, material=TRIM)
    P.rail_run("terrace_rail_land", (19.84, TY0 + 0.12), (TX1 - 0.12, TY0 + 0.12), F1, material=TRIM)
    terrace_lamps = [K.street_lamp(f"terrace_lamp_{i}", (x, y, F1), iron=IRON) for i, (x, y) in enumerate(((31.2, -5.9), (31.2, 7.3)))]
    # Phase 4c: dressed stone setts over the terrace slab (Laptop; 14 mm proud, the slab stays on Mobile)
    g = K.Geo()
    g.box((19.74, TY0 + 0.02, F1 - 0.02), (21.17, -4.3, F1 + 0.014), PAVE)
    g.box((21.17, TY0 + 0.02, F1 - 0.02), (TX1 - 0.02, TY1 - 0.02, F1 + 0.014), PAVE)
    g.build("terrace_paving", tier="laptop")
    P.telescope("terrace_telescope", (29.5, 7.4, F1), facing=20.0, wood=DECK)
    for i, x in enumerate((24.5, 28.0)):
        P.slat_bench(f"terrace_bench_{i}", (x, TY0 + 0.5, F1), facing="n", length=1.7, slats=DECK)
    # ---------------------------------------------------------------- east porch, steps and the carriage forecourt
    PY0 = -12.9
    K.bevel_box("porch_deck", (-5.0, PY0, FC - 0.1), (5.0, -10.52, F1), STONE, bevel=0.0, segments=1)
    K.nav_box("porch", -5.0, PY0, 5.0, -10.52, F1)
    K.col_box("porch_under", -5.0, PY0, FC - 0.1, 5.0, -10.52, F1 - 0.4)
    K.stairs("porch_steps", start=(0.0, PY0 - 3 * 0.3, FC), direction="n", rise=RISE, run=0.3, width=2.2, steps=3, mat=STONE, riser_mat=STONE,
             open_side=None)
    for i, x in enumerate((-4.85, -1.3, 1.3, 4.85)):
        K.porch_post(f"porch_post_{i}", (x, PY0 + 0.15, F1), E_VEST - F1 - 0.3, wood=TRIM)
    P.rail_run("porch_rail_w", (-4.85, PY0 + 0.15), (-1.3, PY0 + 0.15), F1, material=TRIM)
    P.rail_run("porch_rail_e", (1.3, PY0 + 0.15), (4.85, PY0 + 0.15), F1, material=TRIM)
    P.rail_run("porch_rail_ws", (-4.85, PY0 + 0.15), (-4.85, -10.6), F1, material=TRIM)
    P.rail_run("porch_rail_es", (4.85, PY0 + 0.15), (4.85, -10.6), F1, material=TRIM)
    P.fret_valance("porch_frieze", (-4.75, PY0 + 0.15), (4.75, PY0 + 0.15), E_VEST - 0.9, E_VEST - 0.35, material=TRIM)
    # Phase 4c: hanging lantern with lamp glass (was the kit pendant with always-on emissive glass)
    porch_lamp = P.porch_lantern("porch_lantern", (0.0, -11.7, E_VEST - 0.3), drop=0.55, metal=IRON)
    # ---------------------------------------------------------------- Phase 4c land facade dressing (Laptop)
    g = K.Geo()
    P.post_brackets(g, [-4.85], E_VEST - 0.9, PY0 + 0.15, span=0.5, drop=0.55, material=TRIM, sides=(1,))
    P.post_brackets(g, [-1.3, 1.3], E_VEST - 0.9, PY0 + 0.15, span=0.5, drop=0.55, material=TRIM)
    P.post_brackets(g, [4.85], E_VEST - 0.9, PY0 + 0.15, span=0.5, drop=0.55, material=TRIM, sides=(-1,))
    g.build("porch_post_brackets", tier="laptop")
    # the porch gable: belt band, lit attic window, king-post stick work (fish-scale shingles come with the roof on Ultra)
    P.gable_dressing("vest_gable_dressing", -4.12, 4.12, -13.0, E_VEST, 48.0, TRIM, LIT)
    # open louvred shutters beside the parlor's two land windows (the windows themselves are looked through: unchanged)
    g = K.Geo()
    o = OPS["parlor_land_0"]
    P.window_shutters(g, g, (-6.0, 6.0), LAND - 0.04, F1 + o.sill + 0.05, F1 + o.head, o.width, SHUTTER)
    g.build("parlor_land_shutters", tier="laptop")
    # square oriel bays on the blank land walls of the two stair blocks (no opening behind them; lit panes)
    P.box_bay("land_bay_south", -19.6, -16.2, LAND - 0.04, 0.75, F1 + 0.6, F1 + 3.0, SIDING, TRIM, ROOF, LIT)
    P.box_bay("land_bay_north", 9.5, 12.9, LAND - 0.04, 0.75, F1 + 0.3, F1 + 2.7, SIDING, TRIM, ROOF, LIT, room=1)
    # forecourt paving block (fills the ground in front of the land facades), walkable drive, parapet wall
    K.bevel_box("forecourt", (-21.0, -21.0, 11.0), (19.66, LAND, FC), STONE, bevel=0.0, segments=1)
    K.nav_box("forecourt", -8.6, -20.4, 8.6, PY0 - 0.9, FC)
    g = K.Geo()
    g.box((-21.0, -21.3, FC - 0.05), (19.72, -21.0, FC + 0.7), STONE, bevel=0.02)
    g.box((-21.3, -21.3, 11.0), (-21.0, LAND, FC + 0.7), STONE, bevel=0.02)
    g.build("forecourt_parapet")
    K.col_box("forecourt_parapet", -21.0, -21.2, FC, 19.72, -20.4, FC + 1.2)
    for sx in (-1, 1):
        O.hedge(f"forecourt_hedge_{sx}", (sx * 8.7 - 0.45, -20.4, FC - 0.05), (sx * 8.7 + 0.45, PY0 + 0.05, FC + 1.1),
                face_cards=4, station=0.5)
        K.col_box(f"forecourt_side_{sx}", sx * 8.7 - 0.5, -20.4, FC, sx * 8.7 + 0.5, LAND, FC + 1.2)
        for k in range(3):
            K.lathe_prop(f"forecourt_urn_{sx}_{k}", [(0.0, 0.0), (0.25, 0.0), (0.2, 0.1), (0.12, 0.35), (0.32, 0.7), (0.3, 0.78), (0.0, 0.7)],
                         (sx * (11.5 + 3.5 * k), -14.0, FC), STONE, segments=8)
    hitching = [(-6.5, -19.6), (6.5, -19.6)]
    forecourt_lamps = [K.street_lamp(f"forecourt_lamp_{i}", (x, y, FC), iron=IRON) for i, (x, y) in enumerate(hitching)]
    # Phase 4c: setts on the carriage drive (Laptop; 14 mm proud of the paving block, which stays on Mobile)
    # and shrubs in the beds under the parlor's land windows (Laptop)
    g = K.Geo()
    g.box((-8.24, -20.98, FC - 0.02), (8.24, PY0 - 0.04, FC + 0.014), PAVE)
    g.build("forecourt_setts", tier="laptop")
    for i, (x, y, r, h) in enumerate(((-6.9, -8.3, 0.8, 1.1), (-5.2, -8.0, 0.6, 0.9), (6.9, -8.3, 0.8, 1.1), (5.3, -8.1, 0.6, 0.85),
                                      (-7.9, -11.6, 0.7, 1.0), (7.9, -11.6, 0.7, 1.0))):
        O.shrub(f"forecourt_shrub_{i}", (x, y, FC), radius=r, height=h, leaf=LEAF, card=O.CARD_DARK, tier_level="laptop")
    with laptop_only():
        g = K.Geo()
        P.cyl(g, (-3.0, -20.0, FC + 0.95), (3.0, -20.0, FC + 0.95), 0.03, IRON, segments=6)
        for x in (-3.0, 0.0, 3.0):
            g.box((x - 0.04, -20.04, FC), (x + 0.04, -19.96, FC + 1.0), IRON)
        g.build("hitching_rail")
    K.col_box("hitching_rail", -3.05, -20.1, FC, 3.05, -19.9, FC + 1.0)
    # every outdoor lamp paints a ground pool (Phase 4c): one instanced draw call per zone that lists one
    light("veranda_lanterns_s", veranda_lamps[1], [Z1], 4.0, 8.0, WARM["lamp"], pool=True)
    light("veranda_lanterns_n", veranda_lamps[2], [Z1], 4.0, 8.0, WARM["lamp"], pool=True)
    light("veranda_lanterns_ss", veranda_lamps[0], [Z1, Z2], 3.5, 8.0, WARM["lamp"], min_tier="laptop", pool=True)
    light("veranda_lanterns_nn", veranda_lamps[3], [Z1], 3.5, 8.0, WARM["lamp"], min_tier="laptop", pool=True)
    light("terrace_lamp_0", terrace_lamps[0], [Z1], 4.5, 9.0, WARM["lamp"], pool=True)
    light("terrace_lamp_1", terrace_lamps[1], [Z1], 4.5, 9.0, WARM["lamp"], pool=True)
    light("porch_lantern", porch_lamp, [Z1], 4.0, 7.0, WARM["lamp"], pool=True)
    for i, b in enumerate(forecourt_lamps):
        light(f"forecourt_lamp_{i}", b, [Z1], 4.5, 9.0, WARM["lamp"], min_tier="laptop", pool=True)

    # ---------------------------------------------------------------- terrain: the basalt promontory, Ocean Beach, Sutro Heights, Lands End
    def tz(x, y):
        # building footprint (and the forecourt / terrace): the rock top sits under the floors
        if -21.4 <= x <= 32.6 and -21.4 <= y <= SEA + 1.4:
            return 10.6
        jag = (math.sin(x * 0.37 + y * 0.11) + math.sin(x * 0.13 - y * 0.29)) * 0.9
        # sea side of the promontory: cliff from the building line down to the sea floor
        edge = SEA + 1.4 if -21.4 <= x <= 32.6 else (4.0 if x > -40 else -6.0)
        land = 16.1
        if x < -40:  # Ocean Beach: sand falling gently into the surf
            land = max(0.6, 16.1 - (-40 - x) * 0.55)
        elif x > 46:  # the cove in front of the baths
            land = max(-1.0, 16.1 - (x - 46) * 0.6)
        if y > edge:
            d = y - edge
            if x < -45:
                z = land - d * 0.1
            else:
                z = land - d * 1.25 + jag
            z = max(z, -6.0)
        else:
            z = land + (jag * 0.3 if y > -21.4 else 0.0)
        # Sutro Heights bluff behind the road, wrapping north-east into the Lands End headland
        if y < -27.0:
            z = max(z, 16.3 + min(1.0, (-27.0 - y) / 38.0) ** 0.8 * (38.0 + 6.0 * math.sin(x / 31.0)))
        if x > 40.0 and y < 2.0:
            z = max(z, 16.0 + min(1.0, (x - 40.0) / 30.0) * min(1.0, (2.0 - y) / 24.0) * 40.0 + jag)
        return z

    def tmat(nz, z, x, y):
        if -21.4 <= x <= 32.6 and -21.4 <= y <= SEA + 1.4:
            return None
        if z < -5.5 and y > 60:
            return None
        if x < -42 and z < 3.0:
            return SAND
        if nz > 0.6 and z > 14.0:
            return GRASS
        return ROCK

    xs = sorted({-420.0, -260.0, -160.0, -100.0, -70.0, -52.0, -42.0, -36.0, -30.0, -25.0, -21.4, -14.0, -6.0, 2.0, 10.0, 18.0, 26.0, 32.6, 38.0,
                 44.0, 52.0, 64.0, 80.0, 110.0, 150.0, 200.0, 280.0})
    ys = sorted({-200.0, -120.0, -80.0, -60.0, -46.0, -36.0, -30.0, -27.0, -24.0, -21.4, -14.0, -6.0, 2.0, SEA + 1.4, 11.0, 14.0, 18.0, 23.0, 30.0,
                 40.0, 60.0})
    g = K.Geo()
    # Keep the crest above the east walk on its uphill diagonal during lamp subdivision.
    P.heightfield(g, xs, ys, tz, tmat, ridge_cells={(44.0, -6.0)})
    terrain = g.build("terrain")
    # the road below the bluff (macadam) and the sea wall of Ocean Beach
    K.bevel_box("road", (-260.0, -27.0, 15.0), (60.0, -21.4, 16.3), SAND, bevel=0.0, segments=1)
    # surf rocks at the foot of the cliff and Seal Rocks offshore, from the shared rock (Phase 4c): one smooth
    # displaced piece each on Mobile (80 tris, as cheap as the old lathe lumps); Laptop stacks ledged pieces on
    # them so they read as bedded basalt, and scatters small stones in the surf
    g = K.Geo()
    gl = K.Geo()
    SURF = ((-12.0, 24.0, (6.0, 4.0, 3.0)), (6.0, 27.0, (7.0, 5.0, 4.0)), (22.0, 22.0, (5.0, 4.0, 3.5)), (36.0, 18.0, (6.0, 5.0, 5.0)),
            (-30.0, 20.0, (5.0, 3.5, 2.5)), (14.0, 31.0, (4.0, 3.0, 2.0)))
    for i, (x, y, sz) in enumerate(SURF):
        hz = (sz[2] + 0.5) / 1.35
        O.rock(g, (x, y, -4.5 + 0.35 * hz), (sz[0] / 2, sz[1] / 2, hz), ROCK, seed=41 + 7 * i, yaw=1.1 * i, subdiv=1)
        O.rock(gl, (x + sz[0] * 0.28, y - sz[1] * 0.22, -3.6 + 0.3 * hz), (sz[0] * 0.3, sz[1] * 0.3, hz * 0.62), ROCK, seed=91 + 5 * i,
               yaw=0.7 * i + 0.4, subdiv=2, ledges=0.1)
    O.rock_scatter(gl, (-34.0, 17.0, 40.0, 33.0), 18, ROCK, seed=7, size=(0.8, 2.2), z=-3.4)
    SEAL = ((8.0, 150.0, 14.0, 22.0), (-18.0, 175.0, 10.0, 15.0), (34.0, 168.0, 9.0, 12.0), (-4.0, 196.0, 7.0, 9.0))
    for i, (x, y, r, h) in enumerate(SEAL):
        O.rock(g, (x, y, -3.0 + 0.36 * h), (r, r * 0.8, 0.62 * h), ROCK, seed=211 + 13 * i, yaw=0.9 * i, subdiv=2 if i == 0 else 1,
               rough=0.36, flat=1.0)
        if i:   # a lower shoulder on Mobile too, so the small stacks do not read as single peaked lumps
            O.rock(g, (x + r * 0.7, y + r * 0.2, -3.0 + 0.2 * h), (r * 0.7, r * 0.6, 0.4 * h), ROCK, seed=263 + 13 * i, yaw=1.9 * i,
                   subdiv=1, rough=0.36, flat=1.0)
        O.rock(gl, (x - r * 0.3, y + r * 0.15, -3.0 + 0.66 * h), (r * 0.58, r * 0.5, 0.36 * h), ROCK, seed=307 + 11 * i, yaw=0.5 + i,
               subdiv=1, ledges=0.11, flat=1.0)
        O.rock(gl, (x + r * 0.6, y - r * 0.35, -3.0 + 0.16 * h), (r * 0.62, r * 0.52, 0.3 * h), ROCK, seed=401 + 17 * i, yaw=1.7 + i,
               subdiv=1, ledges=0.09, flat=0.6)
        O.rock(gl, (x - r * 0.65, y - r * 0.3, -3.0 + 0.3 * h), (r * 0.5, r * 0.45, 0.38 * h), ROCK, seed=457 + 19 * i, yaw=2.3 + i,
               subdiv=1, ledges=0.12, flat=0.8)
    # bedded outcrops breaking up the smooth heightfield (Laptop): the promontory's sea face under the veranda
    # (near pieces subdiv 2 with ledges) and the Sutro Heights bluff face behind the road (distant, subdiv 1)
    for j, (yy, sub, sx, sz) in enumerate(((12.4, 1, 4.6, 2.6), (17.2, 1, 4.2, 2.4), (22.0, 1, 3.8, 2.0))):
        for k in range(10):
            x = -20.0 + k * 5.8 + (2.9 if j % 2 else 0.0)
            if x > 33.0:
                continue
            O.rock(gl, (x, yy, min(tz(x, yy) - 0.3, F1 - 4.0)), (sx, 2.0, sz), ROCK, seed=500 + 29 * j + 7 * k, yaw=0.12 * ((k * 3) % 5 - 2),
                   subdiv=sub, rough=0.3, ledges=0.12)
    # the cove cliff under the headland, seen from the terrace towards the baths
    for k in range(6):
        x, y = 42.0 + 3.6 * k, 5.0 + 1.6 * (k % 2)
        O.rock(gl, (x, y, tz(x, y) - 0.2), (3.4, 2.2, 2.6), ROCK, seed=640 + 13 * k, yaw=0.4 * k, subdiv=1, rough=0.3, ledges=0.12)
    for k in range(9):
        x, y = -62.0 + k * 12.5, -31.5 - 2.5 * (k % 3)
        O.rock(gl, (x, y, tz(x, y) + 0.3), (3.4, 1.6, 2.4), ROCK, seed=700 + 31 * k, yaw=0.2 * k, subdiv=1, ledges=0.1, tilt=(0.3, 0.0))
    g.build("rocks")
    gl.build("rocks_laptop", tier="laptop")
    # Sutro Baths in the cove to the north: a long glass-roofed hall on its sea wall (Laptop: clerestories, piers, portico)
    P.sutro_baths("sutro_baths", 92.0, 170.0, -8.0, 34.0, STONE, SIDING, TRIM, lit=LIT)
    # wind-sculpted Monterey cypress on the bluff and the headland (shared tree; crowns stream inland, away from the sea).
    # B6-3: by distance from the nearest walkable ground (the forecourt, the terrace): full trees under 30 m,
    # card-less backdrop trees from 30 to 40 m, 24-triangle impostors beyond 40 m
    for i, (x, y, h, lod) in enumerate(((-40.0, -40.0, 12.0, "back"), (-12.0, -44.0, 13.0, "near"), (14.0, -42.0, 12.0, "near"),
                                        (36.0, -38.0, 11.0, "back"), (-70.0, -48.0, 12.0, "far"), (58.0, -22.0, 12.0, "back"),
                                        (70.0, -8.0, 11.0, "far"), (-24.0, -52.0, 12.0, "back"), (2.0, -56.0, 13.0, "back"),
                                        (82.0, -30.0, 12.0, "far"))):
        kw = dict(kind="cypress", height=h, spread=5.0, lean_deg=262.0 + 9.0 * ((i * 5) % 7 - 3), bark=BARK, card=O.CARD_DARK)
        if lod == "far":
            # The distant trees grow on the exported terrain facets, which interpolate between
            # widely spaced samples of tz. Seat the crossed trunk through its downhill edge.
            radius = 0.028 * h
            root_z = min(terrain.ray_cast((x + dx, y + dy, 120), (0, 0, -1))[1].z
                         for dx in (-radius, radius) for dy in (-radius, radius))
            O.tree_far(f"bluff_cypress_{i}", (x, y, root_z), **kw)
        else:
            O.tree(f"bluff_cypress_{i}", (x, y, tz(x, y) - 0.3), leaf=LEAF, collide=False, cards=(lod == "near"), **kw)
    spot("storm_sky", (-30.0, 60.0, 70.0), (0.0, 0.0, F1), [Z1], intensity=900.0, distance=110.0, angle=0.5, color="b8c4d0", shadow=False)

# ================================================================== markers
for zid, (pos, q) in ORIGINS.items():
    K.marker_origin(zid, pos, q)

K.marker_spawn(Z1, L(Z1, 0.0, 0.0, 5.2), 0.0)
K.marker_spawn(Z2, L(Z2, 0.0, 0.0, 3.8), 0.0)
K.marker_spawn(Z3, L(Z3, 0.0, 0.0, 4.8), -math.pi / 2)

# zone volumes (no overlaps; boundaries in the wall planes of the doors)
K.marker_zone(Z1, -8.72, -22.0, 14.5, 8.72, 12.0, 21.5)          # parlor, vestibule, porch, forecourt, central veranda
K.marker_zone(Z1, -20.72, -3.88, 14.5, -8.72, 12.0, 21.7)         # bar and the south veranda
K.marker_zone(Z1, 8.72, -4.28, 16.75, 21.12, 12.0, 21.5)          # arcade and the north veranda
K.marker_zone(Z1, 21.12, -7.5, 16.75, 33.0, 12.0, 21.5)           # terrace
K.marker_zone(Z1, 19.72, -7.5, 16.75, 21.12, -4.28, 21.5)         # terrace corner by the service stair
K.marker_zone(Z2, -20.72, -6.92, 14.5, -8.72, -3.88, 31.0)        # stair tower
K.marker_zone(Z2, -20.72, -3.88, 21.7, -8.72, 12.0, 26.1)         # tea gallery and balcony
K.marker_zone(Z2, -14.87, -3.88, 26.1, -5.23, 5.76, 31.0)         # turret
K.marker_zone(Z3, 8.72, -6.92, 11.8, 19.72, -4.28, 21.5)          # service stair
K.marker_zone(Z3, 19.72, -6.92, 11.8, 32.1, 8.2, 16.75)           # dynamo cellar

# hotspot overrides (transition hotspots carried by the story doors)
K.marker_hotspot("hotspot_5b1_to_camera_obscura_stair", Z1, (-8.1, -5.8, F1 + 1.1))
K.marker_hotspot("hotspot_5b1_to_edison_dynamo_stair", Z1, (8.1, -5.8, F1 + 1.0))
K.marker_hotspot("hotspot_5b2_to_ocean_parlor_stair", Z2, (-9.45, -5.8, F1 + 0.85))
K.marker_hotspot("hotspot_5b3_to_ocean_parlor_stair", Z3, (9.45, -5.6, F1 + 0.85))

# ================================================================== storm light through the windows (B6-2, B6-4: bake sources)
# The storm sky is a cool grey and falls through every glazed window of the evening. Each window is a one-sided bake panel just
# inside the glass (radius `r`, facing into the room), so the walls, wainscot and floor near a window pick up the cool light the
# gaslamps do not reach. No runtime light: bake only.
def window_lights(keys, color, r, strength, zones, depth=0.12):
    for k in keys:
        o = OPS[k]
        (x0, y0, x1, y1), z0 = ROOMS[o.room]
        c = o.offset + o.width / 2
        zc = z0 + (o.sill + o.head) / 2
        pos, nrm = {"n": ((x0 + c, y1 - depth, zc), (0, -1, 0)), "s": ((x0 + c, y0 + depth, zc), (0, 1, 0)),
                    "e": ((x1 - depth, y0 + c, zc), (-1, 0, 0)), "w": ((x0 + depth, y0 + c, zc), (1, 0, 0))}[o.wall]
        K.bake_source(f"win_{k}", pos, color=color, radius=r, strength=strength, normal=nrm, zone_ids=zones)


STORM = "bcd0e6"
window_lights([f"parlor_sea_{i}" for i in range(5)] + [f"arcade_sea_{i}" for i in range(3)] + [f"bar_sea_{i}" for i in range(2)], STORM, 6.0, 1.1, [Z1])
window_lights([f"arcade_north_{i}" for i in range(2)] + [f"bar_south_{i}" for i in range(3)] + ["parlor_land_0", "parlor_land_1"], STORM, 5.0, 0.6, [Z1])
window_lights([f"gallery_sea_{i}" for i in range(2)] + [f"gallery_south_{i}" for i in range(3)], STORM, 6.0, 1.0, [Z2])
window_lights(["turret_sea_1"], STORM, 6.0, 1.2, [Z2])
window_lights([f"cellar_sea_{i}" for i in range(3)], "aab8c8", 5.0, 0.8, [Z3])

# ================================================================== palette merge (B6-3: draw calls and file size)
# Every (chunk, tier, material) is one draw call, and the kit's props bring their own defaults (porcelain keys and
# china, leather pads, linen paper, two emissive tints). Folding them here, after everything is built, covers the
# kit props too: porcelain and paper go to the cream painted timber, leather to the mahogany, both lamp globes to
# one warm white. The dynamo cellar keeps its marble and brass (zone 5b3 has the draw calls to spare).
def merge_palette():
    cream = K.mat("paintedTimber", "e8dcc4")
    rules = {
        "pbr:leather:3a2418": K.mat(*WOOD),
        "pbr:linen:e8e0c8": cream,
        "pbr:pierPlanks:8a6a48": K.mat("pierPlanks", "7a6a58"),
        "emissive:dcecff": K.mat("emissive", "fff0d8"),
        "emissive:ffc98a": K.mat("emissive", "fff0d8"),
    }
    prefix_rules = (("pbr:porcelain", cream), ("pbr:varnishedWood", K.mat(*WOOD)))
    shell_rules = {"pbr:brass": K.mat(IRON)}
    moved = 0
    for o in bpy.data.objects:
        if o.type != "MESH" or K._is_marker(o.name) or o.name.startswith("PREVIEW_") or o.get("sotgg_chunk") == "cellar":
            continue
        for i, m in enumerate(o.data.materials):
            target = rules.get(m.name) or (shell_rules.get(m.name) if o.get("sotgg_chunk") == "shell" else None)
            if target is None:
                target = next((t for pre, t in prefix_rules if m.name.startswith(pre)), None)
            if target is not None and target.name != m.name:
                o.data.materials[i] = target
                moved += 1
    print(f"[level_5b] palette merge: {moved} material slots folded")


def drop_crate_battens():
    """B6-3: the kit crate adds corner battens and bands on Laptop (264 triangles a crate, 12 crates); a packing crate
    reads as a box at the distances they are seen from."""
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.endswith("_laptop") and "crate" in o.name:
            bpy.data.objects.remove(o, do_unlink=True)


drop_crate_battens()
merge_palette()

# The lamp bake fills every zone up to its triangle ceiling by default. The parlor is the tightest zone of the game
# (docs/11 A1: "zone_5b1 caps the split at 2.5 m edges"), and the glb is the largest level file, so the split stays
# coarse: the bake is a per-vertex term and a 2.5 m grid carries it well on walls and ceilings.
K.bake_settings(max_edge=4.0, thin_edge=5.0)

if os.environ.get("TRI_DEBUG"):
    rows = []
    for o in bpy.data.objects:
        if o.type == "MESH" and not K._is_marker(o.name):
            tri = sum(len(p.vertices) - 2 for p in o.data.polygons)
            rows.append((o.get("sotgg_chunk"), o.get("sotgg_tier") or "mobile", tri, o.name, tuple(m.name for m in o.data.materials)))
    import collections
    mats = collections.defaultdict(set)
    for c, t, tri, nm, ms in rows:
        if t == "mobile":
            mats[c].update(ms)
    for c in mats:
        print("[mat]", c, len(mats[c]), sorted(mats[c]))
    want = os.environ.get("TRI_DEBUG").split(",")
    for c, t, tri, nm, ms in sorted(rows, key=lambda r: -r[2]):
        if c in want and t == "mobile" and tri > 300:
            print("[tri]", c, t, tri, nm)
    if os.environ.get("TRI_DEBUG_ALL"):
        # every tier: triangles per object, biggest first (file-size and budget triage)
        for c, t, tri, nm, ms in sorted(rows, key=lambda r: -r[2])[:int(os.environ["TRI_DEBUG_ALL"])]:
            print("[all]", c, t, tri, nm, ",".join(ms))

# Floors, rugs and framed canvas faces extend through the open arches. Share
# those material batches with the furnished parlor and the adjoining stair.
shared_surfaces = {
    (room, material): "parlor"
    for room in ("main", "tower")
    for material in ("pbr:woodFloor:a06a42", "pbr:rug:6a2e2a", "pbr:paintingPortrait", "pbr:paintingSeascape")
}
# Keep the ironwork in the existing exterior batch. Combine the small interior
# finish batches used on both sides of the parlor arches.
for room in ("parlor", "main"):
    shared_surfaces[room, "pbr:castIron"] = "shell"
    shared_surfaces[room, "pbr:pierPlanks:7a6a58"] = "shell"
for finish in ("emissive:fff0d8", "pbr:wallpaper:8a6a4e"):
    shared_surfaces["main", finish] = "parlor"
K.export_level(LEVEL_ID, shared_material_chunks=shared_surfaces)

if "--previews" in ARGS:
    PV = LEVEL_ID + "/"
    SHOTS = {
        "parlor_entry": ((0.0, -5.6, F1 + 1.65), (0.0, 7.0, F1 + 1.4), 16),
        "parlor_sea": ((0.0, 4.6, F1 + 1.65), (0.0, 30.0, F1 - 1.0), 16),
        "parlor_scaffold": ((-3.6, -1.0, F1 + 1.65), (-7.2, 2.0, F1 + 1.4), 18),
        "parlor_oracle": ((3.0, 0.6, F1 + 1.65), (6.0, 3.9, F1 + 1.2), 18),
        "parlor_land": ((0.0, 3.6, F1 + 1.65), (0.0, -7.0, F1 + 1.3), 16),
        "arcade": ((9.6, 5.8, F1 + 1.65), (19.0, -3.0, F1 + 1.2), 16),
        "bar": ((-10.0, 5.6, F1 + 1.65), (-17.0, -2.8, F1 + 1.4), 16),
        "veranda": ((-6.0, 9.6, F1 + 1.65), (18.0, 9.0, F1 + 1.4), 16),
        "veranda_sea": ((2.0, 9.8, F1 + 1.65), (-10.0, 60.0, F1 - 6.0), 16),
        "terrace": ((22.0, -5.0, F1 + 1.65), (30.0, 8.0, F1 + 0.5), 16),
        "terrace_back": ((31.0, 7.0, F1 + 1.65), (0.0, -2.0, F1 + 6.0), 16),
        "forecourt": ((6.0, -19.5, FC + 1.65), (-3.0, -6.0, F1 + 6.0), 16),
        "shaft_s": ((-9.6, -4.6, F1 + 1.65), (-16.0, -6.0, F1 + 3.0), 16),
        "gallery": ((-9.6, -2.6, F2 + 1.65), (-18.0, 6.0, F2 + 1.0), 16),
        "balcony": ((-12.0, 9.6, F2 + 1.65), (-30.0, 40.0, F2 - 4.0), 16),
        "turret": ((-10.05, -2.7, F3 + 1.65), (-10.05, 2.6, F3 + 0.8), 16),
        "turret_desk": ((-9.0, 1.6, F3 + 1.65), (-6.5, -1.0, F3 + 1.0), 18),
        "shaft_n": ((9.4, -5.6, F1 + 1.65), (19.0, -5.6, F0 + 1.0), 16),
        "cellar": ((20.6, -5.6, F0 + 1.65), (30.0, 4.0, F0 + 1.2), 16),
        "cellar_dynamos": ((22.4, 1.1, F0 + 1.75), (25.6, 1.1, F0 + 1.3), 18),
        "cellar_switchboard": ((28.0, 1.1, F0 + 1.65), (31.5, 1.1, F0 + 1.7), 18),
        "exterior_sea": ((10.0, 70.0, 20.0), (0.0, 0.0, 22.0), 20),
        "exterior_land": ((-30.0, -40.0, 30.0), (0.0, 0.0, 22.0), 20),
    }
    only = [a.split("=", 1)[1] for a in ARGS if a.startswith("--only=")]
    for nm, (cam, tgt, lens) in SHOTS.items():
        if only and nm not in only[0].split(","):
            continue
        K.render_preview(PV + nm + ".png", cam, tgt, lens=lens, resolution=(960, 540), samples=16)
