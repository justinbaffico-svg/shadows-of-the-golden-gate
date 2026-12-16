"""level_1_hawthorne_house: Hawthorne House, an 1886 Queen Anne "Painted Lady" on Alamo Square.

Hosts zone_1a_parlor (street, porch, entry hall, parlor, dining room, kitchen, upper hall),
zone_1b_turret_library, zone_1c_guest_bedroom, zone_1d_cellar_workshop and
zone_1e_hidden_staircase as one continuous level (docs/specs/phase2-level-pipeline.md v1.1).

Blender authoring axes: +X east, +Y north (towards Steiner Street), +Z up.
Three.js / markers: three(x, y, z) = blender(x, z, -y), so the street is three.js -Z.

Storeys: cellar floor -2.70, main floor 0.00 (ceiling 3.60), upper floor 3.96 (ceiling 7.16),
sidewalk -1.44, road -1.59. Stairs rise 0.18 m.

Legacy staging (decision P4): every zone has an ORIGIN_ marker; legacy zone-local positions are
mapped with `L(zone, x, y, z)` below and the matching furniture is modelled at those positions.
The hand-off note is docs/qa/phase3-hawthorne-house-level-notes.md.

Run: tools/blender/build-level.sh level_1_hawthorne_house [--previews]
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hawthorne_clues as clues  # noqa: E402
import bpy  # noqa: E402
import bmesh  # noqa: E402
import contextlib  # noqa: E402
import sotgg_kit as K  # noqa: E402
import sotgg_outdoor as O  # noqa: E402
import sotgg_vehicles as V  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

LEVEL_ID = "level_1_hawthorne_house"
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

Z1A, Z1B, Z1C = "zone_1a_parlor", "zone_1b_turret_library", "zone_1c_guest_bedroom"
Z1D, Z1E = "zone_1d_cellar_workshop", "zone_1e_hidden_staircase"

Z_CEL, Z_MAIN, Z_UP = -2.7, 0.0, 3.96
Z_WALK, Z_ROAD, Z_PORCH = -1.44, -1.59, -0.18
H_MAIN, H_UP, H_CEL = 3.6, 3.2, 2.4
Z_EAVE = 7.5
T = 0.12
RISE = 0.18

# zone origins: Blender position + yaw quarter turns (legacy zone-local three.js frame -> level)
ORIGINS = {
    Z1A: ((0.0, 0.0, Z_MAIN), 0),
    Z1B: ((0.0, 0.7, Z_UP), 0),
    Z1C: ((4.09, -7.84, Z_UP), 0),
    Z1D: ((-5.34, 0.5, Z_CEL), 0),
    Z1E: ((-7.19, 2.1, Z_MAIN), 1),
}


def L(zone, lx, ly, lz):
    """Legacy zone-local three.js point -> Blender world point (origin translation + quarter-turn yaw)."""
    (ox, oy, oz), q = ORIGINS[zone]
    th = q * math.pi / 2
    x = lx * math.cos(th) + lz * math.sin(th)
    z = -lx * math.sin(th) + lz * math.cos(th)
    return (ox + x, oy - z, oz + ly)


def LF(zone, lx, lz):
    """Legacy floor point (y = 0) as Blender (x, y)."""
    p = L(zone, lx, 0.0, lz)
    return (p[0], p[1])


def _street_lamp(name, at, height=3.7, iron="wroughtIron"):
    """K.street_lamp with the lantern glass on the level's shared GLOW material. The kit's version moved the glass to
    the dusk-following `lamp:` material (Phase 4c), which adds one Mobile draw call to the street chunk; the Mobile
    budget of zone_1c is 64 of 64, so the glass stays on the emissive the street's windows already use."""
    x, y, z = at
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.16, 0.0), (0.16, 0.08), (0.12, 0.14), (0.1, 0.5), (0.13, 0.56), (0.07, 0.66), (0.06, height - 0.6),
             (0.08, height - 0.55), (0.06, height - 0.5), (0.0, height - 0.5)], (x, y, z), iron, segments=8)
    gl.box((x - 0.3, y - 0.012, z + height - 0.9), (x + 0.3, y + 0.012, z + height - 0.86), iron, bevel=0.004)
    zl = z + height - 0.5
    g.lathe([(0.0, 0.0), (0.1, 0.0), (0.16, 0.06), (0.0, 0.06)], (x, y, zl), iron, segments=4, phase=math.pi / 4)
    g.lathe([(0.0, 0.06), (0.15, 0.06), (0.19, 0.42), (0.0, 0.42)], (x, y, zl), GLOW, segments=4, phase=math.pi / 4)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        px, py = x + 0.17 * math.cos(a), y + 0.17 * math.sin(a)
        gl.box((px - 0.012, py - 0.012, zl + 0.06), (px + 0.012, py + 0.012, zl + 0.43), iron)
    g.lathe([(0.0, 0.0), (0.26, 0.0), (0.24, 0.04), (0.06, 0.22), (0.03, 0.3), (0.0, 0.34)], (x, y, zl + 0.42), iron, segments=4,
            phase=math.pi / 4)
    T.cols.append(((x - 0.17, y - 0.17, z), (x + 0.17, y + 0.17, z + height)))
    T.finish(True)
    return K.Vector((x, y, zl + 0.26))


# ------------------------------------------------------------------ palette (mobile draw calls are budgeted per chunk)
WOOD, FLOOR, PLASTER = "varnishedWood", "woodFloor", "plaster"
GLOW = ("emissive", "ffc98a")   # the one lamp-glass glow used everywhere (kit default)
WALLS = {
    # light-to-mid tints only: the wallpaper damask reads as blotches when dark (engine note)
    # the hall shares the parlor's paper and the hidden rooms plain plaster: each tint is a Mobile draw call
    # in the "house" chunk, which every zone sees
    "parlor": ("wallpaper", "b3a37a"), "hall": ("wallpaper", "b3a37a"), "dining": ("wallpaper", "93a07e"),
    "library": ("wallpaper", "8e9c8e"), "bedroom": ("wallpaper", "9aa6b4"), "hidden": "plaster",
}
ACCENT = {
    # one rug tint per chunk (each tint is a Mobile draw call): the whole "house" chunk shares plum
    "parlor": ("rug", "6a4a5a"), "hall": ("rug", "6a4a5a"), "dining": ("rug", "6a4a5a"), "kitchen": ("rug", "6a4a5a"),
    "library": ("rug", "4e5a6a"), "bedroom": ("rug", "7a5a6a"), "cellar": ("rug", "6a5a44"), "street": ("grass", "6a7a4a"),
}
# upholstery, one per chunk: rug is for rugs only, never furniture
UPH = {"house": ("velvet", "6a3040"), "library": ("leather", "5a3020"), "bedroom": ("velvet", "5a4a6a")}
LINEN = ("linen", "e8e2d4")
PAINT_FRAME = "brass"   # gilt frames
BRICK, CONC, IRON = ("redBrick", "8a4a3c"), "concrete", "wroughtIron"
STONE = CONC                                 # kerbs, water tables, steps, gate piers: one concrete draw for all of them
CARD = O.CARD_GREEN                          # the one leaf-card tint: street trees, hedges and grass tufts share a draw call
HEDGE_CORE = ("foliage", "5a6e44")
NB_TAN, NB_SAGE = ("paintedTimber", "a6967a"), ("paintedTimber", "7f8f84")   # neighbour bodies: the tints the chunk already draws
ROOM_WINDOW = ("window:room", "ffd9a0")
O.INTERIOR = IRON                            # the dark room boxes behind the lit windows use the iron draw, not a new material
O.GROUND_CARD_BEND = True
HOUSE_BODY = ("paintedTimber", "7f8f84")     # sage
HOUSE_TRIM = ("paintedTimber", "e8dcc4")     # cream
HOUSE_ACCENT = ("paintedTimber", "6e5a78")   # muted plum (laptop accents)
ROOF = ("concrete", "5c5a57")

# ------------------------------------------------------------------ chunks and the zones they are visible from
# Logical areas map onto fewer chunks: every (chunk, material) pair is one Mobile draw call, and
# zone_1a_parlor sees almost the whole house, so areas with identical visibility share a chunk.
VIS = {
    "street": [Z1A, Z1B, Z1C],                 # facades, turret, porch, garden, street (library bay and bedroom window look out)
    "house": [Z1A, Z1B, Z1C, Z1D, Z1E],        # entry hall, grand stair, upper hall, parlor, dining, kitchen, cellar stair, hidden stair
    "library": [Z1A, Z1B, Z1C],
    "bedroom": [Z1A, Z1B, Z1C],
    "cellar": [Z1D, Z1E],
}
# The cellar-stair flight/corridor and the hidden-stair shaft sit in "cellar" (seen from 1d/1e only); the passage behind the
# parlor's cellar door and the hidden chamber behind the pocket door stay in "house" so 1a sees through those doors.
CHUNK_OF = {"street": "street", "hall": "house", "upper_hall": "house", "parlor": "house", "dining": "house", "passage": "house",
            "chamber": "house", "kitchen": "house", "library": "library", "bedroom": "bedroom", "cellar": "cellar",
            "cellar_stair": "cellar", "shaft": "cellar"}


@contextlib.contextmanager
def laptop_only():
    """Small decor built inside is tagged Laptop (hidden on Mobile); its COL_ solids stay on every tier."""
    before = set(o.name for o in bpy.data.objects)
    yield
    for o in bpy.data.objects:
        if o.name not in before and o.type == "MESH" and not K._is_marker(o.name) and o.get("sotgg_tier") != "ultra":
            K.tier(o, "laptop")


def part(area):
    c = CHUNK_OF[area]
    return K.chunk(c, VIS[c])


K.reset_scene()

# ================================================================== rooms (interior rectangles)
PARLOR = (-4.65, -4.5, 4.65, 4.5)
HALL = (4.89, -4.5, 8.09, 4.5)
DINING = (-4.65, -11.44, 3.0, -4.74)
KITCHEN = (3.24, -11.44, 8.09, -4.74)
CHAMBER = (-9.6, 0.1, -4.89, 4.1)
SHAFT = (-10.74, -3.25, -9.84, 2.7)
PASSAGE = (-5.95, -3.6, -4.89, -2.0)
STAIRROOM = (-7.15, -8.69, -4.89, -3.84)
CELLAR = (-9.6, -3.6, -0.84, 4.5)
LIBRARY = (-4.0, -4.0, 4.65, 4.5)
UPHALL = (4.89, -4.0, 8.09, 4.5)
BEDROOM = (0.09, -11.44, 8.09, -4.24)
STAIR_X0, STAIR_X1 = 6.95, 8.09      # grand stair (rises south)
WELL_Y0, WELL_Y1 = -2.94, 0.4        # upper-floor opening over the grand stair

OPS = {}


def op(key, *a, **kw):
    OPS[key] = K.opening(*a, **kw)
    return OPS[key]


# ------------------------------------------------------------------ main floor
with part("parlor"):
    K.room("parlor", *PARLOR, Z_MAIN, H_MAIN, floor_mat=FLOOR, wall_mat=WALLS["parlor"], ceil_mat=PLASTER, wainscot=True,
           openings=[op("parlor_bay", "n", 2.45, 4.4, 2.5, sill=0.55, kind="window", sash=False),
                     op("parlor_hall", "e", 5.7, 1.7, 2.75),
                     op("parlor_dining", "s", 3.15, 3.0, 2.8),
                     op("parlor_pocket", "w", 5.8, 1.0, 2.3),
                     op("parlor_cellar", "w", 1.5, 0.9, 2.1)])

with part("hall"):
    K.room("hall", *HALL, Z_MAIN, H_MAIN, floor_mat=FLOOR, wall_mat=WALLS["hall"], ceil_mat=PLASTER, wainscot=("w", "n", "s"),
           ceiling=False,
           openings=[op("hall_front", "n", 0.61, 1.0, 2.45),
                     op("hall_parlor", "w", 5.7, 1.7, 2.75),
                     op("hall_kitchen", "s", 0.41, 0.9, 2.2)])

with part("dining"):
    K.room("dining", *DINING, Z_MAIN, H_MAIN, floor_mat=FLOOR, wall_mat=WALLS["dining"], ceil_mat=PLASTER, wainscot=True,
           openings=[op("dining_parlor", "n", 3.15, 3.0, 2.8),
                     op("dining_kitchen", "e", 5.44, 0.9, 2.2),
                     op("dining_win_s1", "s", 1.25, 1.0, 1.95, sill=0.75, kind="window"),
                     op("dining_win_s2", "s", 5.05, 1.0, 1.95, sill=0.75, kind="window"),
                     op("dining_win_w", "w", 0.84, 0.9, 1.95, sill=0.75, kind="window")])

with part("kitchen"):
    K.room("kitchen", *KITCHEN, Z_MAIN, H_MAIN, floor_mat=FLOOR, wall_mat=PLASTER, ceil_mat=PLASTER, wainscot=True,
           openings=[op("kitchen_hall", "n", 2.06, 0.9, 2.2),
                     op("kitchen_dining", "w", 5.44, 0.9, 2.2),
                     op("kitchen_win_s", "s", 2.16, 1.0, 1.4, sill=1.05, kind="window"),
                     op("kitchen_win_e", "e", 3.94, 1.0, 1.4, sill=1.05, kind="window")])

# ------------------------------------------------------------------ hidden staircase (1e): chamber + shaft to the cellar
with part("chamber"):
    K.room("chamber", *CHAMBER, Z_MAIN, H_MAIN, floor_mat=FLOOR, wall_mat=WALLS["hidden"], ceil_mat=WALLS["hidden"], crown=False,
           openings=[op("chamber_pocket", "e", 1.2, 1.0, 2.3),
                     op("chamber_shaft", "w", 1.55, 0.9, 2.1)])
with part("shaft"):
    K.room("shaft", *SHAFT, Z_CEL, H_MAIN - Z_CEL, floor_mat=FLOOR, wall_mat=WALLS["hidden"], ceil_mat=WALLS["hidden"], crown=False,
           openings=[op("shaft_bottom", "e", 0.1, 0.9, 2.1),
                     op("shaft_top", "e", 4.9, 0.9, 2.1, sill=-Z_CEL)])
    K.stairs("hidden_stair", start=(-10.29, -2.15, Z_CEL), direction="n", rise=RISE, run=0.25, width=0.9, steps=15, open_side=None,
             riser_mat=WOOD)
    K.landing("hidden_top", SHAFT[0], 1.6, SHAFT[2], SHAFT[3], Z_MAIN, base_z=Z_CEL, enclose=())

# ------------------------------------------------------------------ cellar stair (1d): passage behind the parlor wall, flight, corridor
with part("passage"):
    K.room("passage", *PASSAGE, Z_MAIN, H_MAIN, floor_mat=FLOOR, wall_mat=PLASTER, ceil_mat=PLASTER, crown=False,
           openings=[op("passage_parlor", "e", 0.6, 0.9, 2.1),
                     op("passage_stair", "s", 0.04, 0.98, 2.4)])
with part("cellar_stair"):
    K.room("stairroom", *STAIRROOM, Z_CEL, H_MAIN - Z_CEL, floor_mat=FLOOR, wall_mat=PLASTER, ceil_mat=PLASTER, crown=False,
           openings=[op("stairroom_corridor", "n", 0.05, 0.86, 2.1),
                     op("stairroom_top", "n", 1.24, 0.98, 2.4, sill=-Z_CEL)])
    K.stairs("cellar_stair", start=(-5.42, -7.59, Z_CEL), direction="n", rise=RISE, run=0.25, width=1.06, steps=15, open_side=None,
             riser_mat=WOOD)
    # partition between the flight and the cellar corridor, and the corridor ceiling
    K.bevel_box("stairroom_partition", (-6.19, -7.59, Z_CEL), (-5.95, STAIRROOM[3], H_MAIN), PLASTER, bevel=0.0, segments=1,
                collide=True)
    K.bevel_box("corridor_ceiling", (STAIRROOM[0], -7.59, Z_CEL + H_CEL), (-6.19, STAIRROOM[3], Z_CEL + H_CEL + 0.12), PLASTER,
                bevel=0.0, segments=1)

# ------------------------------------------------------------------ cellar (1d)
with part("cellar"):
    K.room("cellar", *CELLAR, Z_CEL, H_CEL, floor_mat=CONC, wall_mat=BRICK, ceil_mat=FLOOR, crown=False, skirting=False,
           openings=[op("cellar_corridor", "s", 2.5, 0.86, 2.1),
                     op("cellar_hidden", "w", 0.45, 0.9, 2.1),
                     op("cellar_tradesman", "e", 1.1, 0.9, 2.0, nav=False),
                     op("cellar_win_1", "n", 2.0, 0.9, 0.5, sill=1.65, kind="window", lites=(2, 2)),
                     op("cellar_win_2", "n", 6.4, 0.9, 0.5, sill=1.65, kind="window", lites=(2, 2))])

# ------------------------------------------------------------------ upper floor
with part("library"):
    K.room("library", *LIBRARY, Z_UP, H_UP, floor_mat=FLOOR, wall_mat=WALLS["library"], ceil_mat=PLASTER, wainscot=True,
           openings=[op("library_bay", "n", 1.8, 4.4, 2.4, sill=0.45, kind="window", sash=False),
                     op("library_hall", "e", 2.1, 0.9, 2.2),
                     op("library_bedroom", "s", 7.55, 0.9, 2.2)])

with part("upper_hall"):
    K.room("uphall", *UPHALL, Z_UP, H_UP, floor_mat=FLOOR, wall_mat=WALLS["hall"], ceil_mat=PLASTER, wainscot=("w", "s", "n"),
           floor=False,
           openings=[op("uphall_library", "w", 2.1, 0.9, 2.2),
                     op("uphall_bedroom", "s", 0.41, 0.9, 2.2),
                     op("uphall_win_n", "n", 1.01, 1.0, 1.75, sill=0.85, kind="window")])

with part("bedroom"):
    K.room("bedroom", *BEDROOM, Z_UP, H_UP, floor_mat=FLOOR, wall_mat=WALLS["bedroom"], ceil_mat=PLASTER, wainscot=True,
           openings=[op("bedroom_library", "n", 3.46, 0.9, 2.2),
                     op("bedroom_hall", "n", 5.21, 0.9, 2.2),
                     op("bedroom_win_e", "e", 5.225, 1.15, 1.75, sill=0.8, kind="window"),
                     op("bedroom_win_s", "s", 3.41, 1.1, 1.75, sill=0.8, kind="window"),
                     op("bedroom_win_s2", "s", 0.9, 1.1, 1.75, sill=0.8, kind="window")])

# ------------------------------------------------------------------ grand stair, upper floor slabs, stair well
with part("hall"):
    gs = K.stairs("grand_stair", start=((STAIR_X0 + STAIR_X1) / 2, 3.0, Z_MAIN), direction="s", rise=RISE, run=0.27,
                  width=STAIR_X1 - STAIR_X0, steps=22, open_side="right", balusters_per_tread=2)
    # main-hall ceiling around the well
    for i, (x0, y0, x1, y1) in enumerate(((HALL[0], WELL_Y1, HALL[2], HALL[3]), (HALL[0], HALL[1], STAIR_X0, WELL_Y1),
                                           (STAIR_X0, HALL[1], HALL[2], WELL_Y0))):
        K.bevel_box(f"hall_ceiling_{i}", (x0 - T, y0 - (T if i != 0 else 0), H_MAIN), (x1 + T, y1 + (T if i == 0 else 0), H_MAIN + 0.15),
                    PLASTER, bevel=0.0, segments=1)
    # well fascia and the wall strip between storeys on the well's east side
    # fascias stand 20 mm proud of the slab edges they dress (they used to share the edge planes)
    K.bevel_box("well_fascia_w", (STAIR_X0, WELL_Y0, H_MAIN - 0.02), (STAIR_X0 + 0.02, WELL_Y1, Z_UP), WOOD, bevel=0.004, segments=1)
    K.bevel_box("well_fascia_n", (STAIR_X0, WELL_Y1 - 0.02, H_MAIN - 0.02), (HALL[2], WELL_Y1, Z_UP), WOOD, bevel=0.004, segments=1)
    K.bevel_box("well_wall_e", (HALL[2], WELL_Y0, H_MAIN), (HALL[2] + T, WELL_Y1, Z_UP), WALLS["hall"], bevel=0.0, segments=1)
    for nm, (x0, y0, x1, y1) in (("up_a", (UPHALL[0], WELL_Y1, UPHALL[2], UPHALL[3])), ("up_b", (UPHALL[0], WELL_Y0, STAIR_X0, WELL_Y1)),
                                 ("up_c", (UPHALL[0], UPHALL[1], UPHALL[2], WELL_Y0))):
        K.bevel_box(f"floor_{nm}", (x0, y0, H_MAIN + 0.15), (x1, y1, Z_UP), FLOOR, bevel=0.0, segments=1)
        K.nav_box(f"uphall_{nm}", x0, y0, x1, y1, Z_UP)
    K.balustrade("well_rail_w", (STAIR_X0 + 0.02, WELL_Y0 + 0.06), (STAIR_X0 + 0.02, WELL_Y1 + 0.02), Z_UP, newel_start=False, newel_end=True,
                 collide=False)
    K.balustrade("well_rail_n", (STAIR_X0 + 0.02, WELL_Y1 + 0.02), (HALL[2], WELL_Y1 + 0.02), Z_UP, newel_start=False, newel_end=False,
                 collide=False)
    # Phase 3 engine fix: the well rails' solids start 8 cm above the upper floor. The player
    # capsule climbing the grand stair passes under the rail line with only 1.80 m between tread
    # 12 and the floor edge; a solid down to the floor face blocked the climb by 2 mm. A capsule
    # standing upstairs still meets the rail (its body spans the whole rail height).
    RAIL_BASE = Z_UP + 0.08
    K.col_box("well_rail_w", STAIR_X0 + 0.02 - 0.05, WELL_Y0 + 0.06 - 0.09 * 0, RAIL_BASE, STAIR_X0 + 0.02 + 0.05, WELL_Y1 + 0.02 + 0.09, Z_UP + 1.12)
    K.col_box("well_rail_n", STAIR_X0 + 0.02, WELL_Y1 + 0.02 - 0.05, RAIL_BASE, HALL[2], WELL_Y1 + 0.02 + 0.05, Z_UP + 1.12)

# ================================================================== doors
with part("parlor"):
    K.door("pocket_door_1e", OPS["parlor_pocket"], kind="slide", from_zone=Z1A, to_zone=Z1E,
           transition_hotspot="hotspot_1a_to_1e_hidden_staircase", hinge="low", hardware_mat=WOOD)
    K.door("cellar_door_1d", OPS["parlor_cellar"], kind="hinged", from_zone=Z1A, to_zone=Z1D,
           transition_hotspot="hotspot_1a_to_1d_cellar_workshop", hinge="low", hardware_mat=WOOD)
with part("library"):
    K.door("library_door_1b", OPS["library_hall"], kind="hinged", from_zone=Z1A, to_zone=Z1B,
           transition_hotspot="hotspot_1a_to_1b_turret_library", hinge="low", hardware_mat=WOOD)
    K.door("connecting_door_1b_1c", OPS["library_bedroom"], kind="hinged", from_zone=Z1B, to_zone=Z1C,
           transition_hotspot="hotspot_1b_to_1c_guest_bedroom", hinge="high", hardware_mat=WOOD)
with part("bedroom"):
    K.door("bedroom_door_1c", OPS["bedroom_hall"], kind="hinged", from_zone=Z1A, to_zone=Z1C,
           transition_hotspot="hotspot_1a_to_1c_guest_bedroom", hinge="high", hardware_mat=WOOD)
with part("cellar"):
    K.door("hidden_cellar_door_1e", OPS["cellar_hidden"], kind="hinged", from_zone=Z1D, to_zone=Z1E,
           transition_hotspot="hotspot_1d_to_1e_hidden_staircase", hinge="low", hardware_mat=WOOD)
    K.static_door("cellar_tradesman_door", OPS["cellar_tradesman"], hinge="low", leaf_mat=("paintedTimber", "6a6250"), panels=2)
with part("hall"):
    K.door("front_door", OPS["hall_front"], kind="hinged", from_zone=Z1A, to_zone=Z1A, hinge="high", glazed=True, hardware_mat=WOOD)

# ================================================================== exterior ground (pass 1: supports only)
with part("street"):
    K.bevel_box("garden_ground", (-10.9, 4.62, Z_WALK - 0.3), (8.25, 9.78, Z_WALK), ACCENT["street"], bevel=0.0, segments=1)
    K.nav_box("garden", -10.9, 4.62, 8.25, 9.78, Z_WALK)
    K.bevel_box("sidewalk", (-30.0, 9.78, Z_WALK - 0.3), (15.0, 12.85, Z_WALK), CONC, bevel=0.0, segments=1)
    K.nav_box("sidewalk", -17.0, 9.78, 15.0, 13.0, Z_WALK)
    K.bevel_box("road", (-30.0, 13.0, Z_ROAD - 0.3), (15.0, 21.0, Z_ROAD), ROOF, bevel=0.0, segments=1)
    K.nav_box("road", -17.0, 13.0, 15.0, 21.0, Z_ROAD)
    # porch deck and steps
    K.bevel_box("porch_deck", (4.6, 4.62, Z_WALK), (8.4, 6.4, Z_PORCH), HOUSE_BODY, bevel=0.0, segments=1)
    K.nav_box("porch", 4.6, 4.62, 8.4, 6.4, Z_PORCH)
    K.col_box("porch_base", 4.6, 4.62, Z_WALK, 8.4, 6.4, Z_PORCH - 0.4)
    K.stairs("porch_steps", start=(6.0, 6.4 + 7 * 0.3, Z_WALK), direction="s", rise=RISE, run=0.3, width=1.6, steps=7,
             open_side=None, mat=HOUSE_BODY, riser_mat=HOUSE_TRIM)
    for i, x in enumerate((5.17, 6.83)):       # just outboard of the stair strings (their side faces used to coincide)
        K.balustrade(f"porch_step_rail_{i}", (x, 8.45), (x, 6.45), Z_WALK + 0.63, height=0.9, material=HOUSE_TRIM, newel_start=True,
                     newel_end=False, spacing=0.3)

# ================================================================== furniture, fixtures and lights
WARM = {"gas": "ffb46b", "lamp": "ffa95e", "candle": "ff9a48", "street": "ffb878", "bulb": "ffbf80"}
LIGHT_N = [0]


def light(lid, pos, zones, intensity=4.0, distance=7.0, color=WARM["gas"], min_tier="mobile", pool=None, bake=None):
    K.marker_light(lid, "point", tuple(pos), color=color, intensity=intensity, distance=distance, zone_ids=zones, min_tier=min_tier,
                   pool=pool, bake=bake)


def win_spot(lid, pos, target, zones, intensity=24.0, distance=12.0, color="d8e2f0", angle=0.6, shadow=True, min_tier="laptop"):
    K.marker_light(lid, "spot", pos, color=color, intensity=intensity, distance=distance, zone_ids=zones, target=target,
                   angle_rad=angle, cast_shadow=shadow, min_tier=min_tier)


def up(z):
    return Z_UP + z




# ------------------------------------------------------------------ small decor helpers (Laptop and Ultra only: Mobile is at its triangle budget)
def _decor(name, build, tier="laptop"):
    """One merged Laptop object from build(g): g is a K.Geo."""
    g = K.Geo()
    build(g)
    return g.build(name, tier=tier)


def _pendant_round(name, ceiling_at, drop=0.9, segments=16):
    """K.pendant_lamp with a 16-sided globe (the kit's is 8-sided and shows its facets under a bright lamp): same parts, same
    materials, same bulb position. A change in the kit (docs/11 B8-4) would replace this."""
    x, y, zc = ceiling_at
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.2, 0.0), (0.16, -0.03), (0.06, -0.05), (0.0, -0.052)], (x, y, zc), "plaster", segments=10)
    g.lathe([(0.0, 0.0), (0.012, 0.0), (0.012, -drop + 0.12), (0.0, -drop + 0.12)], (x, y, zc - 0.05), "brass", segments=5)
    zb = zc - 0.05 - drop
    g.lathe([(0.0, 0.17), (0.03, 0.17), (0.05, 0.13), (0.075, 0.1), (0.0, 0.1)], (x, y, zb), "brass", segments=10)
    g.lathe([(0.0, -0.11), (0.06, -0.095), (0.095, -0.04), (0.1, 0.03), (0.07, 0.09), (0.0, 0.1)], (x, y, zb), GLOW, segments=segments)
    gl.lathe([(0.0, -0.105), (0.02, -0.105), (0.025, -0.12), (0.008, -0.14), (0.0, -0.145)], (x, y, zb), "brass", segments=6)
    T.finish(collide=False)
    return Vector((x, y, zb))

# ------------------------------------------------------------------ parlor (zone 1a; legacy origin = level origin)
with part("parlor"):
    clues.gasoliers()
    clues.spirit_level()
    with K.chunk("parlor_hardware", [Z1A]):
        clues.cellar_padlock()
    A = ACCENT["parlor"]
    # legacy static pieces at their legacy positions
    cx, cy = LF(Z1A, -2.75, -0.95)
    K.cabinet("parlor_display_case_base", (cx - 0.575, cy, Z_MAIN), facing="e", size=(0.72, 1.15, 1.1), doors=2, drawers=0)
    gx, gy = LF(Z1A, 2.15, -3.92)
    K.bevel_box("parlor_clock_plinth", (gx - 0.31, gy - 0.22, Z_MAIN), (gx + 0.31, gy + 0.22, Z_MAIN + 0.2), WOOD, bevel=0.012,
                segments=1, collide=True)
    wx, wy = LF(Z1A, 4.0, 0.5)
    K.workbench("parlor_restoration_bench", (wx, wy, Z_MAIN), facing="w", size=(2.1, 0.72), height=0.92, wood=WOOD)
    for i, (y0, h) in enumerate(((-1.2, 0.05), (-0.6, 0.04), (0.1, 0.06))):
        K.bevel_box(f"parlor_bench_moulding_{i}", (wx - 0.25, wy + y0, Z_MAIN + 0.92), (wx + 0.2, wy + y0 + 0.08, Z_MAIN + 0.92 + h), WOOD,
                    bevel=0.004, segments=1, tier_level="laptop")
    tx, ty = LF(Z1A, 0.0, -0.15)
    K.rug("parlor_rug", tx - 2.1, ty - 1.6, tx + 2.1, ty + 1.6, Z_MAIN, tint=A[1], border="5a4a3a")
    K.table("parlor_tea_table", (tx, ty + 0.05, Z_MAIN), size=(1.25, 0.62), height=0.74)
    U = UPH["house"]
    K.settee("parlor_settee", (0.0, 1.17, Z_MAIN), facing="s", width=1.65, depth=0.78, fabric=U)
    K.armchair("parlor_armchair_e", (1.75, 0.15, Z_MAIN), facing="w", width=0.84, depth=0.78, fabric=U)
    K.armchair("parlor_armchair_s", (-0.95, -1.55, Z_MAIN), facing=-30.0, width=0.84, depth=0.78, fabric=U)
    with laptop_only():
        K.side_table("parlor_lamp_table", (1.75, 1.05, Z_MAIN), size=(0.48, 0.48))
        lamp_p = K.table_lamp("parlor_table_lamp", (1.75, 1.05, Z_MAIN + 0.68))
    K.window_seat("parlor_window_seat", -1.8, 3.72, 1.72, 4.47, Z_MAIN, cushion=U)
    K.spindle_frieze("parlor_bay_fretwork", (-2.35, 4.42), (2.35, 4.42), 3.08, 3.44)
    with laptop_only():
        K.potted_plant("parlor_fern", (-2.5, 3.85, Z_MAIN), stand=0.75)
        K.potted_plant("parlor_palm", (3.9, 3.9, Z_MAIN), scale=1.4)
    K.painting("parlor_pic_e", (4.65, -0.5, 2.05), facing="w", width=1.1, height=0.8, subject="paintingLandscape", tier_level="laptop")
    K.painting("parlor_pic_s1", (-3.1, -4.5, 2.0), facing="n", width=0.7, height=0.9, subject="paintingSeascape", tier_level="laptop")
    K.painting("parlor_pic_s2", (3.1, -4.5, 2.0), facing="n", width=0.7, height=0.9, subject="paintingLandscape", tier_level="laptop")
    bulbs = K.gasolier("parlor_gasolier", (0.0, 0.2, H_MAIN), arms=5, drop=1.05, span=0.45)
    sc = [K.wall_sconce("parlor_sconce_w", (-4.65, 0.75, 1.75), facing="e"),
          K.wall_sconce("parlor_sconce_s1", (-2.2, -4.5, 1.8), facing="n"),
          K.wall_sconce("parlor_sconce_s2", (2.2, -4.5, 1.8), facing="n"),
          K.wall_sconce("parlor_sconce_e", (4.65, -2.9, 1.8), facing="w")]
    light("parlor_gasolier", (0.0, 0.2, bulbs[0].z + 0.05), [Z1A, Z1E], 6.0, 9.0)
    light("parlor_sconce_w", sc[0], [Z1A, Z1E, Z1D], 3.0, 6.0)
    light("parlor_sconce_s", (0.0, -4.2, 1.95), [Z1A], 3.0, 6.0, min_tier="laptop")
    light("parlor_sconce_e", sc[3], [Z1A], 3.0, 6.0, min_tier="laptop")
    light("parlor_lamp", lamp_p, [Z1A], 2.5, 5.0, WARM["lamp"], min_tier="laptop")
    K.canted_bay("parlor_bay", 0.0, 4.62, 2.62, 1.45, 1.0, Z_MAIN, Z_UP, 0.55, 3.05, room_wall_t=T - 0.01, lining=WALLS["parlor"], body=HOUSE_TRIM,
                 trim=HOUSE_TRIM, ceiling_z=3.3, lites=(3, 2))
    win_spot("parlor_bay_window", (0.0, 7.2, 3.4), (0.0, 0.5, 0.0), [Z1A], angle=0.7)

# ------------------------------------------------------------------ dining room
with part("dining"):
    A = ACCENT["dining"]
    dcx, dcy = (DINING[0] + DINING[2]) / 2, (DINING[1] + DINING[3]) / 2
    K.rug("dining_rug", dcx - 2.0, dcy - 1.55, dcx + 2.0, dcy + 1.55, Z_MAIN, tint=A[1], border="4a4038")
    K.table("dining_table", (dcx, dcy, Z_MAIN), size=(2.4, 1.1), height=0.76)
    for i, sx in enumerate((-0.6, 0.6)):
        K.side_chair(f"dining_chair_n{i}", (dcx + sx, dcy + 0.78, Z_MAIN), facing="s", fabric=UPH["house"])
        K.side_chair(f"dining_chair_s{i}", (dcx + sx, dcy - 0.78, Z_MAIN), facing="n", fabric=UPH["house"])
    K.side_chair("dining_chair_w", (dcx - 1.5, dcy, Z_MAIN), facing="e", fabric=UPH["house"], arms=True, width=0.54)
    K.side_chair("dining_chair_e", (dcx + 1.5, dcy, Z_MAIN), facing="w", fabric=UPH["house"], arms=True, width=0.54)
    K.fireplace("dining_fireplace", (DINING[0], -7.6, Z_MAIN), facing="e", breast_top=H_MAIN, breast_width=1.9, wall_mat=WALLS["dining"],
                hearth_mat="redBrick", crown_mat=PLASTER, iron_mat="castIron")
    K.sideboard("dining_sideboard", (-3.2, DINING[3], Z_MAIN), facing="s", width=1.9, depth=0.55, height=0.92)
    K.painting("dining_pic_sideboard", (-3.2, DINING[3], 1.95), facing="s", width=0.9, height=0.65, subject="paintingLandscape",
               tier_level="laptop")
    K.china_cabinet("dining_china", (DINING[2], -8.1, Z_MAIN), facing="w", width=1.2, depth=0.46, height=2.2)
    K.painting("dining_pic_s", (-1.0, DINING[1], 2.0), facing="n", width=1.0, height=0.7, subject="paintingSeascape", tier_level="laptop")
    K.painting("dining_pic_w", (DINING[0], -5.6, 2.05), facing="e", width=0.6, height=0.8, subject="paintingPortrait", tier_level="laptop")
    with laptop_only():
        K.mantel_clock("dining_mantel_clock", (DINING[0] + 0.52, -7.6, 1.185),
                       facing="e", highlight=False, dial_time=(10, 10))
    bulbs = K.gasolier("dining_gasolier", (dcx, dcy, H_MAIN), arms=4, drop=1.25, span=0.4)
    s1 = K.wall_sconce("dining_sconce_1", (DINING[0], -6.35, 1.85), facing="e")
    K.wall_sconce("dining_sconce_2", (DINING[0], -8.85, 1.85), facing="e")
    light("dining_gasolier", (dcx, dcy, bulbs[0].z + 0.05), [Z1A], 5.5, 8.0)
    light("dining_sconces", (DINING[0] + 0.3, -7.6, 1.95), [Z1A], 3.0, 6.0)
    light("dining_sideboard", (-3.2, DINING[3] - 0.5, 2.2), [Z1A], 2.0, 4.5, WARM["candle"], min_tier="laptop")
    win_spot("dining_window", (-1.0, DINING[1] - 2.5, 2.8), (-1.0, -7.5, 0.0), [Z1A], intensity=14.0, shadow=False)

# ------------------------------------------------------------------ kitchen
with part("kitchen"):
    A = ACCENT["kitchen"]
    K.kitchen_stove("kitchen_range", (KITCHEN[0], -9.2, Z_MAIN), facing="e", width=1.1, depth=0.66, flue_top=H_MAIN)
    K.base_cabinets("kitchen_sink_run", (5.9, KITCHEN[1], Z_MAIN), facing="n", length=2.64, depth=0.6, height=0.9, body=HOUSE_TRIM,
                    sink_at=0.0)
    K.workbench("kitchen_work_table", (5.8, -7.9, Z_MAIN), facing="n", size=(1.6, 0.85), height=0.82, wood=WOOD, vise=False)
    K.side_chair("kitchen_chair_1", (5.4, -8.65, Z_MAIN), facing="n", fabric=WOOD)
    K.side_chair("kitchen_chair_2", (6.3, -7.15, Z_MAIN), facing="s", fabric=WOOD)
    # Welsh dresser: closed base cupboard with an open plate rack of crockery above
    K.cabinet("kitchen_dresser", (KITCHEN[2], -9.7, Z_MAIN), facing="w", size=(1.4, 0.5, 0.92), doors=2, drawers=2, wood=HOUSE_TRIM)
    K.open_shelves("kitchen_dresser_rack", (KITCHEN[2], -9.7, Z_MAIN + 0.92), facing="w", width=1.3, height=1.2, depth=0.3, shelves=3,
                   wood=HOUSE_TRIM, kinds=("plate_up", "plate_up", "bowls", "cups", "jars"), bottom=None)
    # pantry: stocked shelves, sacks and a crate underneath
    K.open_shelves("kitchen_pantry", (3.95, KITCHEN[3], Z_MAIN), facing="s", width=1.25, height=2.2, depth=0.4, shelves=4,
                   kinds=("jars", "tins", "bottles", "plates", "jars", "crate"), bottom="crate")
    K.box_prop("kitchen_icebox", (7.6, -5.32, Z_MAIN), (0.75, 0.6, 1.3), WOOD, facing="w")
    K.bevel_box("kitchen_breadboard", (5.5, -8.1, 0.82), (5.9, -7.8, 0.85), WOOD, bevel=0.006, segments=1, tier_level="laptop")
    b1 = K.pendant_lamp("kitchen_pendant_1", (5.8, -7.0, H_MAIN), drop=1.1)
    b2 = K.pendant_lamp("kitchen_pendant_2", (5.8, -10.0, H_MAIN), drop=1.1)
    light("kitchen_pendant_1", b1, [Z1A], 4.5, 7.0)
    light("kitchen_pendant_2", b2, [Z1A], 4.0, 6.0)
    win_spot("kitchen_window", (5.9, KITCHEN[1] - 2.5, 3.0), (5.9, -8.0, 0.0), [Z1A], intensity=14.0, shadow=False)

# ------------------------------------------------------------------ entry hall, grand stair, upper hall
with part("hall"):
    A = ACCENT["hall"]
    K.rug("hall_runner", 5.3, -4.1, 6.55, 3.9, Z_MAIN, tint=A[1], border="4a3a30")
    with laptop_only():
        K.coat_stand("hall_coat_stand", (5.25, 3.95, Z_MAIN))
    K.table("hall_console", (5.12, -1.6, Z_MAIN), size=(1.1, 0.4), height=0.82, facing="e")
    K.picture_frame("hall_mirror", (4.89, -1.6, 1.75), facing="e", width=0.8, height=1.0, canvas=PLASTER)
    K.side_chair("hall_bench_chair", (5.2, -3.4, Z_MAIN), facing="e", fabric=UPH["house"])
    K.painting("hall_pic_1", (4.89, 0.8, 1.9), facing="e", width=0.6, height=0.8, subject="paintingPortrait", tier_level="laptop")
    b1 = K.pendant_lamp("hall_lantern_1", (5.9, 2.6, H_MAIN), drop=0.9)
    b2 = K.pendant_lamp("hall_lantern_2", (5.9, -2.4, H_MAIN), drop=0.9)
    light("hall_lantern_1", b1, [Z1A], 4.5, 7.0)
    light("hall_lantern_2", b2, [Z1A], 4.5, 7.0)
    sc = K.wall_sconce("stair_sconce", (HALL[2] - 0.02, -0.4, 4.15), facing="w")
    light("stair_sconce", sc, [Z1A, Z1B, Z1C], 3.5, 7.0)
    # upper hall
    K.rug("uphall_runner", 5.2, -3.8, 6.6, 4.2, Z_UP, tint=A[1], border="4a3a30")
    K.table("uphall_console", (5.12, 2.3, Z_UP), size=(1.0, 0.38), height=0.8, facing="e")
    with laptop_only():
        K.side_chair("uphall_chair", (7.2, 3.6, Z_UP), facing="s", fabric=UPH["house"])
    K.painting("uphall_pic_1", (4.89, 2.3, up(1.75)), facing="e", width=0.7, height=0.9, subject="paintingSeascape", tier_level="laptop")
    K.painting("uphall_pic_2", (UPHALL[2], 2.6, up(1.75)), facing="w", width=0.9, height=0.7, subject="paintingLandscape", tier_level="laptop")
    b3 = K.pendant_lamp("uphall_lantern_1", (6.4, 2.6, Z_UP + H_UP), drop=0.8)
    b4 = K.pendant_lamp("uphall_lantern_2", (6.3, -3.45, Z_UP + H_UP), drop=0.8)
    light("uphall_lantern_1", b3, [Z1A, Z1B], 4.0, 7.0)
    light("uphall_lantern_2", b4, [Z1A, Z1C], 4.0, 7.0)
    light("stairwell_mid", (7.5, -1.5, Z_UP + 1.6), [Z1A], 2.5, 6.0, min_tier="laptop")
    win_spot("hall_front_fanlight", (6.0, 7.5, 3.0), (6.0, 1.5, 0.0), [Z1A], intensity=12.0, angle=0.45)

# ------------------------------------------------------------------ cellar stair passage
with part("passage"):
    b = K.pendant_lamp("passage_bulb", (-5.42, -2.8, H_MAIN), drop=0.6)
    light("cellar_stair_top", b, [Z1D, Z1A], 3.0, 6.0, WARM["bulb"])
with part("cellar_stair"):
    b = K.pendant_lamp("stairroom_bulb", (-6.0, -8.15, H_MAIN), drop=2.0)
    light("cellar_stair_foot", b, [Z1D], 3.0, 6.0, WARM["bulb"])
    light("cellar_corridor", (-6.67, -5.6, Z_CEL + 2.1), [Z1D], 2.0, 5.0, WARM["bulb"])

# ------------------------------------------------------------------ hidden chamber and shaft (zone 1e)
with part("chamber"):
    clues.writing_leaf()
    clues.bell_plate()
    clues.chimney()
    # Furniture behind the pocket door shares the hidden-stair chunk. The parlor's
    # open-door peek brings it in only when there is a sightline into the chamber.
    with part("shaft"):
        nx, ny = LF(Z1E, -1.3, -1.1)
        K.cabinet("niche_desk", (nx, CHAMBER[1], Z_MAIN), facing="n", size=(0.95, 0.5, 0.76), doors=1, drawers=1, upper=(0.5, 0.22, 1))
        dx, dy = LF(Z1E, 1.3, -1.3)
        K.dumbwaiter("chamber_dumbwaiter", (dx, dy, Z_MAIN), facing="s", size=(0.85, 0.82), height=H_MAIN - 0.05, pulley=False, hatch_z=0.8,
                     wood=WOOD)
        bx, _ = LF(Z1E, 1.28, 1.05)
        clues.blueprint_closet(bx, CHAMBER[3])
        K.open_shelves("chamber_shelves", (CHAMBER[0], 3.25, Z_MAIN), facing="e", width=1.0, height=1.9, depth=0.32, shelves=3,
                       kinds=("crate", "jars", "bottles", "tins"), bottom="crate")
        K.crate("chamber_crate_1", (-6.0, 0.55, Z_MAIN), size=(0.6, 0.45, 0.4), wood=WOOD)
        K.crate("chamber_crate_2", (-6.05, 0.6, Z_MAIN + 0.4), size=(0.45, 0.4, 0.32), facing=12.0, wood=WOOD)
    for i, (x0, y0, z0) in enumerate(((-9.6, 0.3, 1.4), (-6.2, 0.1, 1.7), (-7.9, 4.1, 2.2))):
        # exposed lath patch: a dark iron-tone backing board 12 mm off the plaster, laths standing proud of it
        # with visible gaps, and a broken plaster lip around the edge so the patch reads as a hole in the wall
        # (a bare wood rectangle on the wall read as a slab hanging at the wrong angle)
        west = abs(x0 - CHAMBER[0]) < 0.01
        sg = 1 if (west or y0 < 1) else -1
        with laptop_only():
            if west:
                K.bevel_box(f"chamber_lath_gap_{i}", (x0, y0 - 0.08, z0 - 0.08), (x0 + 0.012, y0 + 1.18, z0 + 0.5), IRON, bevel=0.0, segments=1)
            else:
                yy = y0 if sg > 0 else y0 - 0.012
                K.bevel_box(f"chamber_lath_gap_{i}", (x0 - 0.08, yy, z0 - 0.08), (x0 + 1.18, yy + 0.012, z0 + 0.5), IRON, bevel=0.0, segments=1)
            # plaster lip, 0.05 m wide and 0.03 m proud, on the four sides of the backing board
            ax0, ax1, zl0, zl1 = -0.08, 1.18, z0 - 0.08, z0 + 0.5
            for j, (a0, a1, b0, b1) in enumerate(((ax0 - 0.05, ax1 + 0.05, zl0 - 0.05, zl0), (ax0 - 0.05, ax1 + 0.05, zl1, zl1 + 0.05),
                                                  (ax0 - 0.05, ax0, zl0, zl1), (ax1, ax1 + 0.05, zl0, zl1))):
                if west:
                    K.bevel_box(f"chamber_lath_lip_{i}_{j}", (x0, y0 + a0, b0), (x0 + 0.03, y0 + a1, b1), PLASTER, bevel=0.0, segments=1)
                else:
                    yy0 = y0 if sg > 0 else y0 - 0.03
                    K.bevel_box(f"chamber_lath_lip_{i}_{j}", (x0 + a0, yy0, b0), (x0 + a1, yy0 + 0.03, b1), PLASTER, bevel=0.0, segments=1)
        for k in range(7):
            if west:
                K.bevel_box(f"chamber_lath_{i}_{k}", (x0 + 0.012, y0 + 0.0, z0 + k * 0.06), (x0 + 0.024, y0 + 1.1, z0 + k * 0.06 + 0.035),
                            WOOD, bevel=0.0, segments=1, tier_level="laptop")
            else:
                yy = y0 + 0.012 if sg > 0 else y0 - 0.024
                K.bevel_box(f"chamber_lath_{i}_{k}", (x0, yy, z0 + k * 0.06), (x0 + 1.1, yy + 0.012, z0 + k * 0.06 + 0.035),
                            WOOD, bevel=0.0, segments=1, tier_level="laptop")
    lp = K.table_lamp("niche_lamp", (nx + 0.3, CHAMBER[1] + 0.3, Z_MAIN + 0.76))
    sc = K.wall_sconce("chamber_sconce", (-5.09, 3.62, 1.85), facing="w")
    light("niche_lamp", lp, [Z1E], 3.0, 5.0, WARM["candle"])
    light("chamber_sconce", sc, [Z1E, Z1A], 3.0, 6.0)
with part("shaft"):
    b = K.pendant_lamp("shaft_lamp_top", (-10.29, 0.5, H_MAIN), drop=1.2)
    light("shaft_top", b, [Z1E], 2.5, 5.0, WARM["candle"])
    sc = K.wall_sconce("shaft_sconce_low", (SHAFT[0], -2.6, Z_CEL + 1.9), facing="e")
    light("shaft_bottom", sc, [Z1E, Z1D], 2.5, 5.0, WARM["candle"])

# ------------------------------------------------------------------ cellar workshop (zone 1d)
with part("cellar"):
    A = ACCENT["cellar"]
    sx_, sy_ = LF(Z1D, -1.8, -0.5)
    K.workbench("cellar_sorting_bench", (sx_, sy_, Z_CEL), facing="n", size=(1.65, 1.95), height=0.92, vise=False, wood=WOOD)
    fx, fy = LF(Z1D, 3.6, -1.6)
    K.bevel_box("fuse_backboard", (fx - 0.05, fy - 0.85, Z_CEL + 0.25), (fx + 0.04, fy + 0.85, Z_CEL + 2.25), ("varnishedWood", "6a5440"),
                bevel=0.008, segments=1, collide=True)
    for i, yy in enumerate((fy - 0.8, fy + 0.8)):
        K.bevel_box(f"fuse_post_{i}", (fx - 0.02, yy - 0.05, Z_CEL), (fx + 0.12, yy + 0.05, Z_CEL + H_CEL), ("varnishedWood", "6a5440"),
                    bevel=0.0, segments=1, collide=True)
        K.bevel_box(f"fuse_foot_{i}", (fx - 0.3, yy - 0.06, Z_CEL), (fx + 0.35, yy + 0.06, Z_CEL + 0.1), ("varnishedWood", "6a5440"),
                    bevel=0.0, segments=1)
    for i, yy in enumerate((fy - 0.5, fy, fy + 0.5)):
        K.lathe_prop(f"fuse_conduit_{i}", [(0.0, 0.0), (0.018, 0.0), (0.018, Z_CEL + H_CEL - (Z_CEL + 2.0)), (0.0, 0.42)],
                     (fx + 0.06, yy, Z_CEL + 2.0), IRON, segments=6, tier_level="laptop")
    # --- the sorting bench: a bench vice on the front edge, a tray of tools and tins on the top (B8-5)
    MB = K.frame((sx_, sy_, Z_CEL), "n")
    bt = 0.92       # bench top height

    def bench_tools(g):
        # vice: cast body, fixed and moving jaw, screw and tommy bar
        g.box((0.45, 0.975, bt - 0.12), (0.7, 1.095, bt + 0.07), IRON, MB, bevel=0.006)
        g.box((0.47, 1.095, bt - 0.02), (0.68, 1.125, bt + 0.07), IRON, MB)
        g.box((0.47, 0.975, bt + 0.07), (0.68, 1.0, bt + 0.1), IRON, MB)
        g.lathe([(0.0, 0.0), (0.012, 0.0), (0.012, 0.22), (0.0, 0.22)], (0, 0, 0), IRON, segments=6,
                M=MB @ Matrix.Translation(Vector((0.575, 1.125, bt + 0.03))) @ Matrix.Rotation(-math.pi / 2, 4, "X"))
        g.box((0.5, 1.33, bt + 0.015), (0.65, 1.35, bt + 0.045), IRON, MB)
        # a wooden tool tray with a hammer, a saw and pliers
        g.box((-0.7, -0.55, bt), (-0.1, -0.2, bt + 0.012), WOOD, MB)
        g.box((-0.7, -0.55, bt + 0.012), (-0.1, -0.535, bt + 0.07), WOOD, MB)
        g.box((-0.7, -0.215, bt + 0.012), (-0.1, -0.2, bt + 0.07), WOOD, MB)
        g.box((-0.7, -0.55, bt + 0.012), (-0.685, -0.2, bt + 0.07), WOOD, MB)
        g.box((-0.115, -0.55, bt + 0.012), (-0.1, -0.2, bt + 0.07), WOOD, MB)
        Mh_ = MB @ Matrix.Translation(Vector((-0.4, -0.37, bt + 0.014))) @ Matrix.Rotation(0.5, 4, "Z")
        g.box((-0.14, -0.012, 0.0), (0.12, 0.012, 0.024), WOOD, Mh_)                      # hammer handle
        g.box((0.1, -0.02, -0.004), (0.17, 0.02, 0.04), IRON, Mh_)                        # head
        g.box((0.17, -0.014, 0.004), (0.2, 0.014, 0.03), IRON, Mh_)
        Ms_ = MB @ Matrix.Translation(Vector((-0.1, 0.1, bt))) @ Matrix.Rotation(-0.35, 4, "Z")
        g.box((-0.5, -0.03, 0.004), (-0.05, 0.02, 0.012), IRON, Ms_)                      # saw blade
        g.box((-0.05, -0.04, 0.0), (0.06, 0.03, 0.03), WOOD, Ms_)                         # saw handle
        Mp_ = MB @ Matrix.Translation(Vector((-0.5, 0.35, bt + 0.004))) @ Matrix.Rotation(1.2, 4, "Z")
        g.box((0.0, -0.01, 0.0), (0.2, 0.0, 0.016), IRON, Mp_)                            # pliers
        g.box((0.0, 0.0, 0.0), (0.2, 0.01, 0.016), IRON, Mp_)
        g.box((0.2, -0.014, 0.0), (0.26, 0.014, 0.016), IRON, Mp_)
        # tins and an oil can
        for k, (tx_, ty_, r_, h_) in enumerate(((0.1, -0.5, 0.05, 0.11), (0.22, -0.42, 0.04, 0.09), (0.28, -0.6, 0.055, 0.13))):
            g.lathe([(0.0, 0.0), (r_, 0.0), (r_, h_), (r_ * 0.9, h_ + 0.012), (0.0, h_ + 0.012)], (0, 0, 0), "brass", segments=12,
                    M=MB @ Matrix.Translation(Vector((tx_, ty_, bt))))
        g.lathe([(0.0, 0.0), (0.045, 0.0), (0.05, 0.07), (0.03, 0.12), (0.01, 0.18), (0.0, 0.18)], (0, 0, 0), IRON, segments=10,
                M=MB @ Matrix.Translation(Vector((0.35, 0.3, bt))))
        g.box((0.38, 0.29, bt + 0.1), (0.5, 0.31, bt + 0.115), IRON, MB)                  # its spout
    _decor("cellar_bench_tools", bench_tools)

    clues.fuse_board(fx, fy, Z_CEL)
    clues.spare_fuses(Z_CEL + .965)
    dx, dy = LF(Z1D, -3.15, -2.9)
    # the dumbwaiter rig and the padlocked spare-parts locker beside it are React props
    # (CellarDumbwaiterProps.tsx); the level keeps only their collision solids
    K.col_box("cellar_dumbwaiter", dx - 0.625, dy - 0.575, Z_CEL, dx + 0.625, dy + 0.575, Z_CEL + 2.2)
    lkx, lky = LF(Z1D, -2.05, -3.72)
    K.col_box("cellar_weight_locker", lkx - 0.32, lky - 0.19, Z_CEL, lkx + 0.32, lky + 0.19, Z_CEL + 0.98)
    for i, (lx, lz) in enumerate(((3.8, -3.2), (3.8, 0.0), (3.8, 3.2), (-3.8, 0.0))):
        px, py = LF(Z1D, lx, lz)
        x0, x1 = (px - 0.26, CELLAR[2]) if lx > 0 else (CELLAR[0], px + 0.26)
        K.bevel_box(f"cellar_pier_{i}", (x0, py - 0.2, Z_CEL), (x1, py + 0.2, Z_CEL + H_CEL), BRICK, bevel=0.0, segments=1, collide=True)
    px, py = LF(Z1D, 2.0, 1.65)
    K.bevel_box("cellar_pier_free", (px - 0.5, py - 0.35, Z_CEL), (px + 0.5, py + 0.35, Z_CEL + H_CEL), BRICK, bevel=0.0, segments=1,
                collide=True)
    for i in range(10):
        x = CELLAR[0] + 0.45 + i * (CELLAR[2] - CELLAR[0] - 0.9) / 9
        K.bevel_box(f"cellar_joist_{i}", (x - 0.06, CELLAR[1], Z_CEL + H_CEL - 0.22), (x + 0.06, CELLAR[3], Z_CEL + H_CEL), WOOD,
                    bevel=0.0, segments=1)
    for i in range(20):
        x = CELLAR[0] + 0.45 + (i % 10) * (CELLAR[2] - CELLAR[0] - 0.9) / 9 + 0.06
        y = -1.5 if i < 10 else 2.4
        K.lathe_prop(f"cellar_insulator_{i}", [(0.0, 0.0), (0.03, 0.0), (0.035, 0.05), (0.02, 0.09), (0.0, 0.09)],
                     (x, y, Z_CEL + H_CEL - 0.2), PLASTER, segments=6, tier_level="laptop")
    K.open_shelves("cellar_shelves", (-5.0, CELLAR[3], Z_CEL), facing="s", width=1.6, height=1.9, depth=0.45, shelves=3,
                   kinds=("jars", "crate", "tins", "bottles"), bottom="crate")
    K.crate("cellar_crate_1", (-2.6, -3.15, Z_CEL), size=(0.7, 0.5, 0.5), wood=WOOD)
    K.crate("cellar_crate_2", (-2.62, -3.15, Z_CEL + 0.5), size=(0.55, 0.45, 0.4), facing=8.0, wood=WOOD)
    K.crate("cellar_crate_3", (-3.5, -3.2, Z_CEL), size=(0.6, 0.6, 0.45), facing=-10.0, wood=WOOD)
    K.workbench("cellar_bench_old", (-9.25, -1.1, Z_CEL), facing="e", size=(1.6, 0.6), height=0.88, wood=WOOD)
    clues.reed_contact()
    for i, (x, y) in enumerate(((-7.3, 1.0), (-3.4, 2.0), (-4.6, -2.4))):
        b = _pendant_round(f"cellar_bulb_{i}", (x, y, Z_CEL + H_CEL - 0.2), drop=0.5)
        light(f"cellar_bulb_{i}", b, [Z1D], 3.5, 6.5, WARM["bulb"])
    win_spot("cellar_window", (-2.75, 6.6, Z_WALK + 0.9), (-3.5, 0.5, Z_CEL), [Z1D], intensity=10.0, angle=0.5)

# ------------------------------------------------------------------ turret library (zone 1b)
with part("library"):
    A = ACCENT["library"]
    rx, ry = LF(Z1B, 2.6, -1.4)
    # Satin antique brass stays visible in the low-light library with the cast-metal roughness.
    K.rolltop_desk("library_rolltop", (3.22, ry, Z_UP), facing="w", width=1.3, depth=0.8, locked=False,
                   lock_rail=True, shutter_node="RolltopShutter", gallery_node="RolltopPigeonholes",
                   blotter=("linen", "c8b890"), escutcheon=("castIron", "d5a555"), keyhole=UPH["library"])
    with K.chunk("library_optics", [Z1B]):
        clues.silvered_prism(Z_UP)
    clues.lamp_yoke(Z_UP + .78)
    tx, ty = LF(Z1B, 0.0, -0.4)
    K.table("library_reading_table", (tx, ty, Z_UP), size=(1.4, 0.8), height=0.78)
    lamp_p = K.table_lamp("library_bankers_lamp", (tx + 0.35, ty + 0.1, Z_UP + 0.78))   # the legacy "observatory lamp" bark
    K.side_chair("library_chair_1", (tx - 0.42, ty + 0.72, Z_UP), facing="s", fabric=UPH["library"])
    K.side_chair("library_chair_2", (tx + 0.42, ty + 0.72, Z_UP), facing="s", fabric=UPH["library"])
    K.rug("library_rug", -2.2, -2.6, 2.2, 3.0, Z_UP, tint=A[1], border="3e4448")
    K.bookcase("library_heritage_case", (-3.1, LIBRARY[3], Z_UP), facing="s", width=1.6, height=2.6, shelves=6)
    for i, x in enumerate((-3.15, -1.45)):
        K.bookcase(f"library_case_s{i}", (x, LIBRARY[1], Z_UP), facing="n", width=1.6, height=2.4, shelves=6)
    for i, y in enumerate((-0.0, 2.1)):
        K.bookcase(f"library_case_e{i}", (LIBRARY[2], y, Z_UP), facing="w", width=1.5, height=2.4, shelves=6)
    with laptop_only():
        K.potted_plant("library_palm", (4.2, 3.9, Z_UP), scale=1.3)
    for i, (lz, w, h, dz) in enumerate(((-0.5, 0.72, 0.95, 0.0), (0.4, 0.82, 1.1, 0.1), (1.3, 0.68, 0.9, -0.05))):
        px, py = LF(Z1B, -4.0, lz)
        # the three ancestor portraits (story hotspots): on every tier
        K.painting(f"library_portrait_{i}", (LIBRARY[0], py, up(1.75 + dz)), facing="e", width=w, height=h, subject="paintingPortrait",
                   moulding=0.08)
    K.armchair("library_armchair", (-2.7, -2.6, Z_UP), facing=-45.0, width=0.84, depth=0.78, fabric=UPH["library"])
    with laptop_only():
        K.side_table("library_side_table", (-3.45, -1.95, Z_UP), size=(0.46, 0.46))
        lamp2 = K.table_lamp("library_side_lamp", (-3.45, -1.95, Z_UP + 0.68))
    gxp, gyp = 2.45, -2.75
    with laptop_only():
        def globe_stand(g):
            g.lathe([(0.0, 0.0), (0.3, 0.0), (0.3, 0.035), (0.2, 0.07), (0.07, 0.11), (0.045, 0.2), (0.05, 0.5), (0.035, 0.74), (0.0, 0.75)],
                    (gxp, gyp, Z_UP), WOOD, segments=14)
            g.lathe([(0.3, 0.0), (0.33, 0.0), (0.33, 0.012), (0.3, 0.012)], (gxp, gyp, Z_UP), "brass", segments=14)
            g.lathe([(0.0, 0.76), (0.1, 0.77), (0.19, 0.82), (0.25, 0.92), (0.27, 1.03), (0.25, 1.14), (0.19, 1.24), (0.1, 1.29), (0.0, 1.3)],
                    (gxp, gyp, Z_UP), ("linen", "c8b890"), segments=16)
            for k in range(3):                                                    # three turned feet
                a_ = k * 2.0944 + 0.4
                g.lathe([(0.0, 0.0), (0.035, 0.0), (0.03, 0.05), (0.0, 0.06)], (gxp + 0.27 * math.cos(a_), gyp + 0.27 * math.sin(a_), Z_UP), WOOD,
                        segments=8)
            g.lathe([(0.0, 0.0), (0.012, 0.0), (0.012, 0.7), (0.0, 0.7)], (gxp, gyp, Z_UP + 0.76 - 0.02), "brass", segments=6,
                    M=Matrix.Translation(Vector((0.0, 0.0, 0.0))))                # the polar axis
            ring = [(0.285 + 0.012 * math.cos(t * 0.7854), 0.012 * math.sin(t * 0.7854)) for t in range(0, 9)]
            g.lathe(ring, (gxp, gyp, Z_UP + 1.03), "brass", segments=20)                                   # the horizon ring
            g.lathe(ring, (0, 0, 0), "brass", segments=20,
                    M=Matrix.Translation(Vector((gxp, gyp, Z_UP + 1.03))) @ Matrix.Rotation(math.pi / 2, 4, "X"))   # the meridian ring
            g.lathe([(0.0, 0.0), (0.016, 0.0), (0.016, 0.03), (0.0, 0.03)], (gxp, gyp, Z_UP + 1.3), "brass", segments=8)   # the pole cap
        _decor("library_globe_stand", globe_stand)
        # library steps: three treads on a pair of stringers with a rail, beside the south cases
        sxp, syp = 0.2, -3.55
        MS = K.frame((sxp, syp, Z_UP), "n")

        def library_steps(g):
            g.box((-0.3, -0.3, 0.0), (0.3, 0.3, 0.2), WOOD, MS, bevel=0.006)
            g.box((-0.3, -0.18, 0.2), (0.3, 0.3, 0.4), WOOD, MS, bevel=0.006)
            g.box((-0.3, -0.06, 0.4), (0.3, 0.3, 0.6), WOOD, MS, bevel=0.006)
            g.box((-0.28, 0.26, 0.6), (0.28, 0.29, 1.05), WOOD, MS)                                    # back board
            g.box((-0.28, 0.0, 0.62), (-0.24, 0.3, 0.98), WOOD, MS)
            g.box((0.24, 0.0, 0.62), (0.28, 0.3, 0.98), WOOD, MS)
            g.box((-0.31, -0.06, 0.98), (0.31, 0.31, 1.04), "brass", MS)                               # brass rail
        _decor("library_steps", library_steps)
    K.col_box("library_globe_stand", gxp - 0.34, gyp - 0.34, Z_UP, gxp + 0.34, gyp + 0.34, Z_UP + 1.3)
    K.col_box("library_steps", sxp - 0.32, syp - 0.32, Z_UP, sxp + 0.32, syp + 0.32, Z_UP + 1.05)
    bulbs = K.gasolier("library_gasolier", (0.0, 0.6, Z_UP + H_UP), arms=4, drop=0.85, span=0.38)
    s1 = K.wall_sconce("library_sconce_w1", (LIBRARY[0], -1.55, up(1.85)), facing="e")
    K.wall_sconce("library_sconce_w2", (LIBRARY[0], 2.1, up(1.85)), facing="e")
    light("library_gasolier", (0.0, 0.6, bulbs[0].z + 0.05), [Z1B], 5.0, 8.0)
    light("library_bankers_lamp", lamp_p, [Z1B], 2.5, 5.0, WARM["lamp"])
    light("library_side_lamp", lamp2, [Z1B], 2.0, 4.5, WARM["lamp"], min_tier="laptop")
    light("library_sconces", (LIBRARY[0] + 0.3, 0.3, up(1.95)), [Z1B], 2.5, 6.0)
    K.canted_bay("library_bay", 0.0, 4.62, 2.62, 1.45, 1.0, Z_UP, Z_EAVE - Z_UP, 0.45, 2.85, room_wall_t=T - 0.01, lining=WALLS["library"], body=HOUSE_TRIM,
                 trim=HOUSE_TRIM, ceiling_z=3.2, lites=(3, 2))
    K.window_seat("library_bay_seat", -1.4, 4.66, 1.4, 5.36, Z_UP, cushion=UPH["library"], front="s")
    win_spot("library_turret_window", (0.0, 8.0, up(3.0)), (0.0, 1.0, Z_UP), [Z1B], angle=0.7)

# ------------------------------------------------------------------ the protagonist's travel trunk (zone 1c)
TRUNK_CASE = ("leather", "8e6c48")          # tan canvas-and-leather case: the bedroom chunk's one new Mobile draw
TRUNK_STRAP = (0.30, 0.16, 0.10)             # vertex colour on the case material: dark oxblood straps and handles, no extra draw
LABEL = ("paintedTimber", "e8dcc4")          # labels and tag ride the cream trim draw the bedroom already has, tinted per vertex
LABEL_RED, LABEL_BLUE, LABEL_GREEN, LABEL_OCHRE = (0.78, 0.2, 0.14), (0.22, 0.36, 0.7), (0.32, 0.5, 0.3), (1.0, 0.72, 0.25)
LABEL_CREAM, TAG_MANILA, TAG_STRING = (1.0, 1.0, 1.0), (1.0, 0.86, 0.6), (0.85, 0.82, 0.74)


def _travel_trunk(name, at, facing="e", W=0.92, D=0.52):
    """A dome-top steamer trunk about 0.92 x 0.52 x 0.58 m: tan case with rounded corners, a lid on a dark seam band,
    two oxblood straps over the lid and down the front with brass buckles, wooden bands, steel corner caps, a brass lock
    plate and carry handles. Laptop adds the hasp, draw bolts, buckle tongues, keepers and hanging strap tails, lid slats,
    edge binding, handle caps, three plain travel labels (circle, diamond, striped rectangle) and a paper tag on a string.
    Local frame: x along the width, +y the front, z up; the case sits on the floor."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    HB, ZL, ZE, ZC = 0.352, 0.376, 0.462, 0.548    # body top, lid bottom, lid eave, lid crown
    a, b = D / 2, ZC - ZE                           # lid dome: half an ellipse over the depth
    ARC = [math.radians(d) for d in (30, 60, 90, 120, 150)]

    def dome(t, off=0.0):
        """Point on the lid dome at angle t (0 = front eave, pi = back eave), pushed `off` along the normal."""
        y, z = a * math.cos(t), ZE + b * math.sin(t)
        ny, nz = math.cos(t) / a, math.sin(t) / b
        n = math.hypot(ny, nz)
        return y + off * ny / n, z + off * nz / n

    def on_facet(t0, t1, off):
        """Frame on the flat lid facet between dome angles t0 and t1 (the lid is a polygon, not the true ellipse)."""
        (y0, z0), (y1, z1) = dome(t0), dome(t1)
        ang = math.atan2(z1 - z0, y1 - y0) + math.pi        # facet runs back to front so local z points out
        return M @ Matrix.Translation(Vector((0.0, (y0 + y1) / 2, (z0 + z1) / 2))) @ Matrix.Rotation(ang, 4, "X") @ \
            Matrix.Translation(Vector((0.0, 0.0, off)))

    def yz_prism(geo, poly, x0, x1, material, color=None):
        geo.prism(poly, (x0, 0.0, 0.0), (0.0, 1.0, 0.0), (0.0, 0.0, 1.0), (x1 - x0, 0.0, 0.0), material, M, color=color)

    # Clearances: every overlay stands at least 9 mm proud of a parallel face of another draw (check_level's coplanar
    # gap is 8 mm); the flat labels instead tilt 2.5 degrees off their face, like paper stickers lifting at one edge.
    P = 0.009
    # ---- Mobile: case, lid, seam band, wooden bands, straps and buckles, corner caps, lock plate, handles (about 360 tris)
    g.box((-W / 2, -D / 2, 0.0), (W / 2, D / 2, HB), TRUNK_CASE, M, bevel=0.03, edges={"v+x", "v-x"})
    lid = [(a, ZL), (a, ZE)] + [dome(t) for t in ARC] + [(-a, ZE), (-a, ZL)]
    yz_prism(g, lid, -W / 2, W / 2, TRUNK_CASE)
    g.box((-W / 2 - P, -D / 2 - P, HB - 0.012), (W / 2 + P, D / 2 + P, ZL - 0.004), IRON, M)                         # the lid seam
    for z0, z1 in ((0.02, 0.062), (0.262, 0.302)):                                                                    # wooden bands
        g.box((-W / 2 - P, -D / 2 - P, z0), (W / 2 + P, D / 2 + P, z1), WOOD, M)
    # the straps: a rectangle swept along the case outline (front, over the lid, down the back), 12.5 to 19 mm off it;
    # the sweep runs in its own plane, turned so sweep x -> trunk y, sweep y -> trunk z and sweep z -> trunk x
    outline = [(a, 0.004), (a, ZE)] + [dome(t) for t in ARC] + [(-a, ZE), (-a, 0.004)]
    SW = Matrix(((0.0, 0.0, 1.0, 0.0), (1.0, 0.0, 0.0, 0.0), (0.0, 1.0, 0.0, 0.0), (0.0, 0.0, 0.0, 1.0)))
    for sx in (-0.24, 0.24):
        g.sweep([(-0.0125, -0.027), (-0.019, -0.027), (-0.019, 0.027), (-0.0125, 0.027)], outline, 0.0, TRUNK_CASE,
                M=M @ Matrix.Translation(Vector((sx, 0.0, 0.0))) @ SW, color=TRUNK_STRAP)
        g.box((sx - 0.038, a + 0.017, 0.165), (sx + 0.038, a + 0.029, 0.232), "brass", M)                            # buckle
    for sx in (-1, 1):                                                                                                # steel corner caps
        for sy in (-1, 1):
            cx, cy = sx * (W / 2 + 0.018), sy * (D / 2 + 0.018)
            tri = [(cx, cy), (cx - sx * 0.085, cy), (cx, cy - sy * 0.085)]
            for z0, z1 in ((0.0, 0.07), (ZE - 0.062, ZE + 0.002)):
                g.prism(tri, (0.0, 0.0, z0), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0), (0.0, 0.0, z1 - z0), IRON, M)
    g.box((-0.065, a, 0.285), (0.065, a + 0.022, 0.36), "brass", M)                                                   # lock plate
    for sx in (-1, 1):                                                                                                # carry handles
        x0 = sx * W / 2
        g.box((x0, -0.09, 0.232), (x0 + sx * 0.034, 0.09, 0.258), TRUNK_CASE, M, color=TRUNK_STRAP)

    # ---- Laptop: hardware, slats, binding, labels and the tag (only draws the bedroom already has)
    gl.box((-0.026, a + 0.022, 0.31), (0.026, a + 0.032, ZL), "brass", M)                                             # hasp
    gl.box((-0.03, a, ZL - 0.004), (0.03, a + 0.03, ZE - 0.02), "brass", M)
    for sx in (-0.37, 0.37):                                                                                          # draw bolts
        gl.box((sx - 0.03, a, 0.305), (sx + 0.03, a + 0.02, HB - 0.002), "brass", M)
        gl.box((sx - 0.022, a, ZL + 0.01), (sx + 0.022, a + 0.02, ZL + 0.044), "brass", M)
        gl.box((sx - 0.006, a + 0.02, 0.33), (sx + 0.006, a + 0.03, ZL + 0.034), IRON, M)
    for sx in (-0.24, 0.24):                                                                                          # buckle tongues, keepers, tails
        gl.box((sx - 0.005, a + 0.029, 0.17), (sx + 0.005, a + 0.039, 0.228), IRON, M)
        gl.box((sx - 0.034, a + 0.019, 0.118), (sx + 0.034, a + 0.029, 0.142), LABEL, M, color=(0.16, 0.08, 0.05))
        MT = M @ Matrix.Translation(Vector((sx, a + 0.024, 0.165))) @ Matrix.Rotation(math.radians(7), 4, "X")
        gl.box((-0.021, 0.0, -0.105), (0.021, 0.006, 0.0), LABEL, MT, color=(0.16, 0.08, 0.05))
    for t0, t1 in ((ARC[0], ARC[1]), (ARC[3], ARC[4])):                                                              # lid slats
        gl.box((-W / 2 + 0.03, -0.024, 0.0), (W / 2 - 0.03, 0.024, 0.01), WOOD, on_facet(t0, t1, 0.0))
    for sx in (-1, 1):
        x0 = sx * W / 2
        for sy in (-1, 1):                                                                                            # body edge binding
            Mc = M @ Matrix.Translation(Vector((sx * (W / 2 - 0.015 + 0.0035), sy * (D / 2 - 0.015 + 0.0035), 0.0))) @ \
                Matrix.Rotation(math.atan2(sy, sx) - math.pi / 2, 4, "Z")
            gl.box((-0.024, -0.005, 0.075), (0.024, 0.005, HB - 0.012), IRON, Mc)
        for hy in (-0.09, 0.09):                                                                                      # handle caps
            gl.box((x0, hy - 0.022, 0.222), (x0 + sx * 0.045, hy + 0.022, 0.268), "brass", M)
    # travel labels: plain colour shapes, no lettering, each pivoted on one edge and lifted 2.5 degrees
    TILT = math.radians(2.5)
    Mf = M @ Matrix.Translation(Vector((-0.355, a + 0.002, 0.108))) @ Matrix.Rotation(-TILT, 4, "X") @ \
        Matrix.Translation(Vector((0.0, 0.0, 0.062))) @ Matrix.Rotation(-math.pi / 2, 4, "X")
    gl.lathe([(0.0, 0.0), (0.062, 0.0), (0.062, 0.003), (0.0, 0.003)], (0, 0, 0), LABEL, segments=14, M=Mf, color=LABEL_RED)
    gl.lathe([(0.0, 0.003), (0.03, 0.003), (0.03, 0.0045), (0.0, 0.0045)], (0, 0, 0), LABEL, segments=10, M=Mf, color=LABEL_CREAM)
    Mr = M @ Matrix.Translation(Vector((0.37, a + 0.002, 0.09))) @ Matrix.Rotation(math.radians(6), 4, "Y") @ \
        Matrix.Rotation(-TILT, 4, "X")
    gl.box((-0.06, 0.0, 0.0), (0.06, 0.003, 0.08), LABEL, Mr, color=LABEL_OCHRE)
    gl.box((-0.06, 0.003, 0.03), (0.06, 0.0045, 0.05), LABEL, Mr, color=LABEL_RED)
    Me = M @ Matrix.Translation(Vector((W / 2 + 0.002, -0.214, 0.145))) @ Matrix.Rotation(-TILT, 4, "Z") @ \
        Matrix.Translation(Vector((0.0, 0.064, 0.0))) @ Matrix.Rotation(math.pi / 4, 4, "X")
    gl.box((0.0, -0.045, -0.045), (0.003, 0.045, 0.045), LABEL, Me, color=LABEL_BLUE)
    gl.box((0.003, -0.02, -0.02), (0.0045, 0.02, 0.02), LABEL, Me, color=LABEL_CREAM)
    Ml = on_facet(ARC[1], ARC[2], 0.0) @ Matrix.Translation(Vector((0.05, -0.05, 0.002))) @ Matrix.Rotation(TILT, 4, "X") @ \
        Matrix.Translation(Vector((0.0, 0.05, 0.0))) @ Matrix.Rotation(math.radians(8), 4, "Z")
    gl.box((-0.075, -0.045, 0.0), (0.075, 0.045, 0.003), LABEL, Ml, color=LABEL_GREEN)
    gl.box((-0.075, -0.012, 0.003), (0.075, 0.012, 0.0045), LABEL, Ml, color=LABEL_CREAM)
    # paper luggage tag on a string from the +x handle
    xs = W / 2 + 0.028
    gl.box((xs - 0.0015, 0.035, 0.16), (xs + 0.0015, 0.039, 0.236), LABEL, M, color=TAG_STRING)
    Mt = M @ Matrix.Translation(Vector((xs, 0.037, 0.16))) @ Matrix.Rotation(math.radians(-9), 4, "X")
    gl.box((-0.0015, -0.028, -0.095), (0.0015, 0.028, 0.0), LABEL, Mt, color=TAG_MANILA)
    T.cols.append(K._aabb(M, -W / 2 - 0.04, -D / 2 - 0.03, 0.0, W / 2 + 0.04, D / 2 + 0.03, ZC + 0.02))
    return T.finish(True)


# ------------------------------------------------------------------ guest bedroom (zone 1c)
with part("bedroom"):
    A = ACCENT["bedroom"]
    bx, by = LF(Z1C, -2.0, -1.45)
    K.bed("bedroom_four_poster", (bx, by, Z_UP), facing="s", width=1.9, length=2.12, post_h=2.15, cover=UPH["bedroom"], linen=LINEN,
          quilt=LINEN)
    nx, ny = LF(Z1C, -0.55, -2.25)
    clues.bedside_phone(Z_UP + .84)
    K.cabinet("bedroom_nightstand", (nx, ny + 0.26, Z_UP), facing="s", size=(0.58, 0.52, 0.84), doors=1, drawers=1)
    with laptop_only():
        K.side_table("bedroom_side_table", (0.6, -5.6, Z_UP), size=(0.42, 0.42), height=0.66, round_top=False)
        lamp_p = K.table_lamp("bedroom_lamp", (0.6, -5.6, Z_UP + 0.66))
    tx, ty = LF(Z1C, -2.1, 1.05)
    _travel_trunk("bedroom_detective_trunk", (tx, ty, Z_UP), facing="e")
    wx, wy = LF(Z1C, 2.4, -0.65)
    K.workbench("bedroom_forensics_bench", (wx, wy, Z_UP), facing="w", size=(2.15, 1.2), height=0.9, vise=False, shelf=True, wood=WOOD)
    K.cabinet("bedroom_wardrobe", (BEDROOM[0], -9.6, Z_UP), facing="e", size=(1.4, 0.62, 2.25), doors=2, drawers=1)
    K.cabinet("bedroom_dresser", (6.3, BEDROOM[1], Z_UP), facing="n", size=(1.3, 0.5, 0.88), doors=0, drawers=3)
    K.picture_frame("bedroom_pinboard", (6.3, BEDROOM[1], up(1.55)), facing="n", width=0.8, height=0.9, canvas=PLASTER)
    # the pinboard: a cork sheet over the plain canvas with six pinned notes (Laptop and Ultra; one extra material)
    MP = K.frame((6.3, BEDROOM[1], 0.0), "n")

    def pinboard(g):
        g.box((-0.33, 0.026, up(1.55) - 0.38), (0.33, 0.034, up(1.55) + 0.38), ("sand", "b3865a"), MP)
        for k, (cx_, cz_, w_, h_, a_) in enumerate(((-0.17, 0.2, 0.2, 0.26, 0.08), (0.12, 0.22, 0.24, 0.17, -0.1), (0.2, -0.05, 0.14, 0.2, 0.05),
                                                    (-0.12, -0.08, 0.22, 0.15, -0.06), (-0.2, -0.27, 0.15, 0.17, 0.12), (0.05, -0.28, 0.2, 0.14, -0.04))):
            MQ = MP @ Matrix.Translation(Vector((cx_, 0.0, up(1.55) + cz_))) @ Matrix.Rotation(a_, 4, "Y")
            g.box((-w_ / 2, 0.034, -h_ / 2), (w_ / 2, 0.043, h_ / 2), ("linen", "e8e2d4"), MQ)
            g.box((-0.008, 0.043, h_ / 2 - 0.03), (0.008, 0.052, h_ / 2 - 0.014), "brass", MQ)           # the pin
    _decor("bedroom_pinboard_cork", pinboard)
    # reading nook: an armchair and a side table in the empty east end of the room, clear of the spawn, with their solids (B8-6)
    with laptop_only():
        K.armchair("bedroom_reading_chair", (7.3, -9.9, Z_UP), facing=160.0, width=0.82, depth=0.76, fabric=UPH["bedroom"])
        K.side_table("bedroom_reading_table", (7.5, -8.95, Z_UP), size=(0.44, 0.44), height=0.62)
    K.side_chair("bedroom_chair", (2.0, -10.5, Z_UP), facing=20.0, fabric=UPH["bedroom"])
    K.rug("bedroom_rug", 0.9, -8.9, 3.3, -4.9, Z_UP, tint=A[1], border="4a4450")
    K.radiator("bedroom_radiator", (BEDROOM[2], -5.64, Z_UP), facing="w", sections=11, height=0.7, iron=IRON)
    K.painting("bedroom_pic_w", (BEDROOM[0], -7.2, up(1.8)), facing="e", width=0.7, height=0.9, subject="paintingSeascape", tier_level="laptop")
    b = K.pendant_lamp("bedroom_pendant", (4.3, -8.0, Z_UP + H_UP), drop=0.9)
    s1 = K.wall_sconce("bedroom_sconce_1", (1.2, BEDROOM[3], up(1.75)), facing="s")
    s2 = K.wall_sconce("bedroom_sconce_2", (3.05, BEDROOM[3], up(1.75)), facing="s")
    light("bedroom_pendant", b, [Z1C], 4.5, 8.0)
    light("bedroom_bed_sconces", (2.1, BEDROOM[3] - 0.3, up(1.9)), [Z1C], 2.5, 5.5)
    light("bedroom_lamp", lamp_p, [Z1C], 2.0, 4.5, WARM["lamp"], min_tier="laptop")
    win_spot("bedroom_alley_window", (11.0, -5.64, up(3.2)), (5.5, -6.0, Z_UP), [Z1C], angle=0.55)


# ------------------------------------------------------------------ neighbouring Painted Ladies on the S3 facade kit (docs/11 A4)
def _rowhouse(name, x0, x1, y, facing="n", z_ground=Z_WALK, z_floor=Z_MAIN, eave=7.8, depth=10.0, body=NB_TAN, trim=HOUSE_TRIM,
              bay=None, porch=True, flank=None, flank_window_offset=0.0, far=False, sides=("l", "r"), lit=None):
    """A neighbouring house with real depth: siding front with true window reveals and fake rooms behind the panes
    (O.facade), a canted two-storey bay 0.75 m proud (three facades on a rotated frame), a porch 1.5 m deep on its own
    steps in front of the door, a 0.3 m cornice, a gable roof, and walls that close the volume. Everything is built in the
    house's own frame (u along the street, v out of the wall plane, z up) and placed with one matrix, so the same call
    serves the houses facing the street from the north and from the south. `flank` = "l" | "r" puts windows on that side
    wall; the other side is closed with a blank wall."""
    a0, a1 = sorted((x0, x1))
    w = a1 - a0
    if facing == "n":
        Mh = K._axes_frame((a0, y, 0.0), (1, 0, 0), (0, 1, 0))
    else:
        Mh = K._axes_frame((a1, y, 0.0), (-1, 0, 0), (0, -1, 0))
    top = eave - z_floor - 0.26
    gh = round(top * 0.47, 2)
    sh = round(top - gh, 2)
    wh = round(min(2.0, gh * 0.52), 2)
    nb = max(2, int(round((w - 0.28) / 2.6)))
    cell = (w - 0.28) / nb
    T = K.Tiered(name)
    g = T["mobile"]

    def facade_in(nm, u0, u1, M, n, win, v=0.0, sill=0.8, drop=0.0):
        O.facade(nm, u0, u1, v, z_floor, storeys=2, style="siding", M=M, facing="n", ground="windows", ground_h=gh, storey_h=sh - drop,
                 bays=n, window=win, sill_h=sill, body=body, trim=trim, base=trim, cornice=0.3, parapet=0.0, far=far, lit=lit, collide=False)

    facade_in(f"{name}_front", 0.0, w, Mh, nb, (1.0, wh))
    g.box((-0.02, -0.4, z_ground - 0.05), (w + 0.02, 0.05, z_floor - 0.04), STONE, Mh)         # water table and basement front
    has_bay = bay in ("left", "right")
    door_u = w * (0.78 if bay == "left" else 0.22) if has_bay else w * 0.5
    dcell = min(range(nb), key=lambda b: abs(0.14 + cell * (b + 0.5) - door_u))
    door_u = 0.14 + cell * (dcell + 0.5)
    if has_bay:
        bay_u = w * (0.3 if bay == "left" else 0.7)
        bh, fh, dd = min(1.25, w * 0.17), min(1.25, w * 0.17) * 0.62, 0.75
        pts = [Vector((bay_u - bh, 0.0)), Vector((bay_u - fh, dd)), Vector((bay_u + fh, dd)), Vector((bay_u + bh, 0.0))]
        if far:
            # across the street the bay is one canted block with a lit window per storey on its front face
            zt = z_floor + top
            g.prism([(p.x, p.y) for p in pts], (0, 0, z_floor - 0.04), (1, 0, 0), (0, 1, 0), (0, 0, zt - z_floor + 0.04), body, Mh)
            g.prism([(p.x - (0.12 if i in (0, 3) else 0.0), p.y + (0.1 if i in (1, 2) else 0.0)) for i, p in enumerate(pts)], (0, 0, zt),
                    (1, 0, 0), (0, 1, 0), (0, 0, 0.26), trim, Mh)
            for zf in (z_floor, z_floor + gh):
                h0 = zf + 0.8
                O._Face(0, 0, "n", Mh).pane(g, ROOM_WINDOW, bay_u - 0.5, bay_u + 0.5, dd + 0.03,
                                             h0, h0 + wh, key=(name, "bay", zf))
        else:
            for k in range(3):
                P, Q = pts[k], pts[k + 1]
                A = (Q - P).normalized()
                No = Vector((-A.y, A.x))
                Lk = (Q - P).length
                Mo = Mh @ K._axes_frame((P.x, P.y, 0.0), (A.x, A.y, 0), (No.x, No.y, 0))
                facade_in(f"{name}_bay{k}", 0.0, Lk, Mo, 1, (min(0.9, Lk - 0.4), wh - 0.02), sill=0.9, drop=0.06)
        g.prism([(p.x, p.y) for p in pts], (0, 0, z_ground - 0.05), (1, 0, 0), (0, 1, 0), (0, 0, z_floor - 0.04 - (z_ground - 0.05)), STONE, Mh)
    # entry: door in front of the window cell it stands on, framed, with a lit transom; porch, posts, roof, steps
    if porch and facing in ("n", "s"):
        if far:
            # Distant flush doors are drawn against the closed facade.
            face = O._Face(0, 0, "n", Mh)
            face.box(g, trim, door_u - 0.64, door_u + 0.64, 0.05, 0.07, z_floor, z_floor + 2.95, faces="f")
            face.box(g, body, door_u - 0.5, door_u + 0.5, 0.07, 0.1, z_floor, z_floor + 2.3, faces="f")
            face.flush()
        else:
            g.box((door_u - 0.64, 0.05, z_floor), (door_u + 0.64, 0.07, z_floor + 2.95), trim, Mh)
            g.box((door_u - 0.5, 0.07, z_floor), (door_u + 0.5, 0.1, z_floor + 2.3), body, Mh)
            O.lit_pane(g, (door_u - 0.46, 0.075, z_floor + 2.38), (door_u + 0.46, 0.085, z_floor + 2.88), bays=1, M=Mh, key=(name, "transom"), lit=True)
        g.box((door_u - 1.05, 0.05, z_floor - 0.14), (door_u + 1.05, 1.5, z_floor - 0.04), STONE, Mh)     # deck, 1.5 m deep
        g.box((door_u - 1.1, 0.05, z_floor + 2.8), (door_u + 1.1, 1.6, z_floor + 2.95), trim, Mh)          # porch roof slab
        for sx in (-0.98, 0.98):
            if not far or sx > 0:
                g.box((door_u + sx - 0.07, 1.36, z_floor - 0.04), (door_u + sx + 0.07, 1.5, z_floor + 2.8), trim, Mh)
        steps = max(1, int(round((z_floor - z_ground) / (0.18 if not far else 0.36))))
        for k in range(steps):
            zt = z_ground + (k + 1) * (z_floor - 0.04 - z_ground) / steps
            g.box((door_u - 0.8, 1.5, z_ground - 0.02), (door_u + 0.8, 1.5 + 0.3 * (steps - k), zt), STONE, Mh)
    # volume: back wall and side walls closed (the facade ends already return 1.15 m behind the wall plane)
    lid = eave
    FB = O.FACADE_BACK
    g.box((0.05, -depth - 0.05, z_ground - 0.05), (w - 0.05, -depth, lid - 0.03), body, Mh)
    for side in sides:
        u = 0.0 if side == "l" else w
        sg = -1.0 if side == "l" else 1.0
        g.box((min(u, u - sg * 0.05), -depth, z_ground - 0.05), (max(u, u - sg * 0.05), -FB, lid - 0.03), body, Mh)
        if side == flank:
            # Closed panes preserve the flank wall in enclosure probes.
            Ms = Mh @ (K._axes_frame((u, -depth, 0.0), (0, 1, 0), (-1, 0, 0)) if side == "l" else K._axes_frame((u, -FB, 0.0), (0, -1, 0), (1, 0, 0)))
            gl = T["laptop"]
            span = depth - FB
            n = max(3, int(round(span / 3.0)))
            for i in range(n):
                cx = span * (i + 0.5) / n + flank_window_offset
                for fl, zf in enumerate((z_floor, z_floor + gh)):
                    h0, h1 = zf + 0.8, zf + 0.8 + wh
                    O.lit_pane(g, (cx - 0.5, 0.012, h0), (cx + 0.5, 0.03, h1), bays=1, M=Ms, key=(name, "flank", i, fl))
                    gl.box((cx - 0.58, 0.0, h0 - 0.1), (cx + 0.58, 0.09, h0), trim, Ms)                       # sill
                    gl.box((cx - 0.58, 0.0, h1), (cx + 0.58, 0.07, h1 + 0.1), trim, Ms)                       # head
                    gl.box((cx - 0.58, 0.0, h0), (cx - 0.5, 0.06, h1), trim, Ms)                              # jambs
                    gl.box((cx + 0.5, 0.0, h0), (cx + 0.58, 0.06, h1), trim, Ms)
                    gl.box((cx - 0.02, 0.0, h0), (cx + 0.02, 0.05, h1), trim, Ms)                             # mullion
    T.finish(collide=False)
    # roof: a slate prism with the siding gable in front of it (one tier: a shingled roof would add 7,000+ Ultra triangles a house)
    rise = (w / 2 + 0.3) * math.tan(math.radians(40.0))
    g2 = K.Geo()
    g2.prism([(-0.3, 0.0), (w + 0.3, 0.0), (w / 2, rise)], (0, 0.14, lid), (1, 0, 0), (0, 0, 1), (0, -depth - 0.28, 0), ROOF, Mh)
    g2.prism([(0.0, 0.0), (w, 0.0), (w / 2, rise - 0.3)], (0, 0.2, lid - 0.02), (1, 0, 0), (0, 0, 1), (0, -0.1, 0), body, Mh)
    g2.build(f"{name}_roof")


# ------------------------------------------------------------------ exterior: own facade, bays, roof, porch
with part("street"):
    B, TR = HOUSE_BODY, HOUSE_TRIM
    front_ops = [(-2.62, 2.62, Z_WALK, Z_EAVE, "void"), (5.5, 6.5, 0.0, 2.45, "door"),
                 (5.9, 6.9, up(0.85), up(2.6), "window"), (-3.2, -2.3, Z_CEL + 1.65, Z_CEL + 2.15, "window")]
    K.clad_wall("facade_front", "n", 4.62, -4.77, 8.21, Z_WALK, Z_EAVE, front_ops, body=B, trim=TR, base=(Z_MAIN - 0.05, STONE))
    K.clad_wall("facade_east", "e", 8.21, -11.56, 4.62, Z_WALK, Z_EAVE,
                [(-7.5, -6.5, 1.05, 2.45, "window"), (-6.215, -5.065, up(0.8), up(2.55), "window")], body=B, trim=TR,
                base=(Z_MAIN - 0.05, STONE))
    K.clad_wall("facade_back", "s", -11.56, -4.77, 8.21, Z_WALK, Z_EAVE,
                [(-3.4, -2.4, 0.75, 2.7, "window"), (0.4, 1.4, 0.75, 2.7, "window"), (5.4, 6.4, 1.05, 2.45, "window"),
                 (3.5, 4.6, up(0.8), up(2.55), "window"), (1.0, 2.1, up(0.8), up(2.55), "window")], body=B, trim=TR, lap=0.0,
                hoods=False)
    K.clad_wall("facade_west_up", "w", -4.77, -11.56, 4.62, 4.4, Z_EAVE, (), body=B, trim=TR, hoods=False, lap=0.0)
    K.clad_wall("facade_west_low", "w", -4.77, -11.56, -8.81, Z_WALK, 4.4, [(-10.6, -9.7, 0.75, 2.7, "window")], body=B, trim=TR,
                lap=0.0)
    K.clad_wall("wing_front", "n", 4.62, -10.86, -4.77, Z_WALK, 3.8, [(-7.6, -6.7, Z_CEL + 1.65, Z_CEL + 2.15, "window")], body=B, trim=TR,
                base=(Z_MAIN - 0.05, STONE))
    K.clad_wall("wing_south", "s", -8.81, -10.86, -4.77, Z_WALK, 3.8, (), body=B, trim=TR, hoods=False, lap=0.0)
    K.clad_wall("wing_west", "w", -10.86, -8.81, 4.62, Z_WALK, 3.8, (), body=B, trim=TR, hoods=False, lap=0.0)
    g = K.Geo()
    g.slab([(-4.77, -8.95, 4.55), (-4.77, 4.75, 4.55), (-11.0, 4.75, 3.85), (-11.0, -8.95, 3.85)], 0.12, ROOF, normal_hint=(0, 0, 1))
    for yy, sg in ((4.62, 1), (-8.81, -1)):
        g.prism([(-10.86, 3.8), (-4.77, 3.8), (-4.77, 4.45), (-10.86, 3.79 + 0.07)], (0, yy, 0), (1, 0, 0), (0, 0, 1), (0, sg * 0.04, 0), B)
    g.build("wing_roof")
    # wraps the wing on three sides; its ends die 2 cm inside the main house's siding (no exposed end caps)
    K.cornice("wing_cornice", [(-4.79, -8.81), (-10.86, -8.81), (-10.86, 4.62), (-4.79, 4.62)], 3.8, depth=0.3, height=0.25, body=TR)
    g = K.Geo()
    g.prism([(-2.62, 4.62), (-1.45, 5.62), (1.45, 5.62), (2.62, 4.62)], (0, 0, Z_WALK), (1, 0, 0), (0, 1, 0), (0, 0, Z_MAIN - 0.2 - Z_WALK),
            STONE)
    g.prism([(-2.8, 4.64), (-1.55, 5.76), (1.55, 5.76), (2.8, 4.64)], (0, 0, Z_EAVE - 0.05), (1, 0, 0), (0, 1, 0), (0, 0, 0.12), TR)
    g.build("bay_foundation_cap")
    # The detailed library bay is culled below the upper floor. From the street, draw a
    # simplified facade 6 cm outside it using existing materials. Only the three outward
    # faces belong here: a closed prism puts a visible back wall across the library windows.
    _off = 0.06
    _bp = [Vector((-2.62, 4.62)), Vector((-1.45, 5.62)), Vector((1.45, 5.62)), Vector((2.62, 4.62))]
    _lines = []
    for p_, q_ in zip(_bp, _bp[1:]):
        u_ = (q_ - p_).normalized()
        o_ = Vector((-u_.y, u_.x)) * _off          # outward normal of an edge walked left to right along the front
        _lines.append((p_ + o_, q_ + o_))

    def _meet(a_, b_):
        d1, d2 = a_[1] - a_[0], b_[1] - b_[0]
        return a_[0] + d1 * (((b_[0].x - a_[0].x) * d2.y - (b_[0].y - a_[0].y) * d2.x) / (d1.x * d2.y - d1.y * d2.x))

    def _at_x(l_, x_):                              # point of an offset side line at a given x
        return l_[0] + (l_[1] - l_[0]) * ((x_ - l_[0].x) / (l_[1].x - l_[0].x))

    _xe = 2.58                                      # ends stop 4 cm inside the facade's void, clear of its jambs
    _l0, _r0 = _at_x(_lines[0], -_xe), _at_x(_lines[2], _xe)
    _shell = [_l0, _meet(_lines[0], _lines[1]), _meet(_lines[1], _lines[2]), _r0]
    g = K.Geo()
    sill, head = up(0.45), up(2.85)
    mid = (sill + head) / 2
    jamb = 0.13
    for i, (p, q) in enumerate(zip(_shell, _shell[1:])):
        width = (q - p).length
        along = (q - p).normalized()
        wall = K._axes_frame((*p, 0), (*along, 0), (-along.y, along.x, 0))
        face = O._Face(0, 0, "n", wall)
        for lo, hi, bottom, top in (
            (0, width, Z_UP, sill),
            (0, width, head, Z_EAVE - 0.05),
            (0, jamb, sill, head),
            (width - jamb, width, sill, head),
        ):
            face.box(g, TR, lo, hi, 0.0, 0.0, bottom, top, faces="f")
        face.pane(g, ROOM_WINDOW, jamb, width - jamb, -0.012, sill, head, key=("library_bay", i), lit=True)
        face.box(g, TR, jamb, width - jamb, 0.0, 0.0, mid - 0.035, mid + 0.035, faces="f")
        face.flush()
    g.build("library_bay_shell")
    K.turret_top("library_turret", 0.0, 4.85, 1.1, Z_EAVE + 0.07, 1.3, 3.4, body=B, trim=TR, roof=ROOF, window=GLOW)
    K.cornice("main_cornice", [(-4.77, -11.56), (-4.77, 4.62), (8.21, 4.62), (8.21, -11.56)], Z_EAVE, body=TR, closed=True)
    K.hip_roof("main_roof", -4.77, -11.56, 8.21, 4.62, Z_EAVE, pitch_deg=30.0, overhang=0.42, roof=ROOF)
    K.gable_roof("entry_gable", 4.75, -1.5, 8.45, 4.62, Z_EAVE + 0.15, pitch_deg=50.0, overhang=0.2, roof=ROOF, gable=TR, shingle=HOUSE_ACCENT)
    # porch: posts, frieze, rail, roof
    for i, x in enumerate((4.72, 5.12, 6.88, 8.28)):
        K.porch_post(f"porch_post_{i}", (x, 6.28, Z_PORCH), 2.95, wood=TR)
    K.spindle_frieze("porch_frieze", (4.62, 6.3), (8.38, 6.3), Z_PORCH + 2.45, Z_PORCH + 2.9, wood=TR)
    K.balustrade("porch_rail_w", (4.72, 6.28), (5.12, 6.28), Z_PORCH, height=0.85, material=TR, newel_start=False, newel_end=False)
    K.balustrade("porch_rail_e", (6.88, 6.28), (8.28, 6.28), Z_PORCH, height=0.85, material=TR, newel_start=False, newel_end=False)
    K.balustrade("porch_rail_side", (8.28, 6.28), (8.28, 4.7), Z_PORCH, height=0.85, material=TR, newel_start=False, newel_end=False)
    K.balustrade("porch_rail_side_w", (4.72, 6.28), (4.72, 4.7), Z_PORCH, height=0.85, material=TR, newel_start=False, newel_end=False)
    K.hip_roof("porch_roof", 4.6, 4.9, 8.4, 6.4, Z_PORCH + 2.95, pitch_deg=22.0, overhang=0.25, roof=ROOF)   # overhang stops at the wall
    K.bevel_box("porch_ceiling", (4.5, 4.62, Z_PORCH + 2.85), (8.5, 6.5, Z_PORCH + 2.95), TR, bevel=0.0, segments=1)
    pb = K.pendant_lamp("porch_lantern", (6.0, 5.4, Z_PORCH + 2.85), drop=0.55, metal=IRON, rose=TR)
    light("porch_lantern", pb, [Z1A], 4.0, 7.0, WARM["street"], pool=(Z_PORCH, 3.2))
    # garden: path, hedges, fence and gate, side gate to the alley
    K.bevel_box("front_path", (5.15, 8.5, Z_WALK), (6.85, 9.78, Z_WALK + 0.02), STONE, bevel=0.0, segments=1)
    O.hedge("hedge_front_w", (-10.7, 5.0, Z_WALK), (-3.0, 5.6, Z_WALK + 0.8), leaf=HEDGE_CORE, card=CARD, station=1.0)
    O.hedge("hedge_front_e", (3.0, 5.0, Z_WALK), (4.45, 5.6, Z_WALK + 0.8), leaf=HEDGE_CORE, card=CARD, station=1.0)
    K.potted_plant("garden_urn_1", (4.1, 8.8, Z_WALK), scale=1.6, pot=STONE, leaf=("foliage", "5a6e44"))
    K.potted_plant("garden_urn_2", (7.9, 8.8, Z_WALK), scale=1.6, pot=STONE, leaf=("foliage", "5a6e44"))
    K.iron_fence("fence_w", (-10.86, 9.66), (5.2, 9.66), Z_WALK, height=1.15, spacing=0.16, plinth=STONE)
    K.iron_fence("fence_e", (6.8, 9.66), (8.21, 9.66), Z_WALK, height=1.15, plinth=STONE)
    K.iron_fence("side_gate", (8.46, 4.75), (9.0, 4.75), Z_WALK, height=1.6, plinth=STONE)
    for i, x in enumerate((5.2, 6.8)):
        K.bevel_box(f"gate_pier_{i}", (x - 0.16, 9.5, Z_WALK), (x + 0.16, 9.82, Z_WALK + 1.4), STONE, bevel=0.02, segments=1, collide=True)
        K.lathe_prop(f"gate_pier_cap_{i}", [(0.0, 0.0), (0.2, 0.0), (0.2, 0.05), (0.1, 0.12), (0.0, 0.2)], (x, 9.66, Z_WALK + 1.4), STONE,
                     segments=8)
    # street: kerb, lamps, neighbours, street-end blockers, park edge across the road
    K.bevel_box("kerb", (-30.0, 12.85, Z_ROAD), (15.0, 13.0, Z_WALK), STONE, bevel=0.0, segments=1)
    for i, x in enumerate((-12.0, 0.5, 11.5)):
        lb = _street_lamp(f"street_lamp_{i}", (x, 12.55, Z_WALK))
        light(f"street_lamp_{i}", lb, [Z1A], 6.0, 11.0, WARM["street"], pool=(Z_WALK, 6.5))
    # Steiner Street kerb: parked Wayfarer waiting by the front gate on Laptop/Ultra (Mobile 1c is at 36 tris / 0 draws).
    with laptop_only():
        car = K.Tiered("wayfarer_steiner")
        lo, hi = V.wayfarer(
            car,
            (3.2, 14.25, Z_ROAD - 0.01),
            yaw=0.0,
            look={V.LAMP: GLOW, V.CYAN: ("emissive", "3ad8e8"), V.RED: GLOW},
        )
        car.finish(collide=False)
    K.col_box("robotaxi", lo.x, lo.y, Z_ROAD, hi.x, hi.y, hi.z)
    # neighbours either side: deep enough that the side windows look at their clad, windowed flanks
    NB_DEPTH = 16.0
    _rowhouse("neighbour_west", -18.4, -11.0, 4.62, facing="n", z_ground=Z_WALK, z_floor=Z_MAIN, eave=Z_EAVE + 0.3, depth=NB_DEPTH,
              body=NB_TAN, bay="left", flank="r", lit=True)
    # The wider side yard and lower eave give the bedroom a roofline and both rooms a view of the same sash stack.
    _rowhouse("neighbour_east", 10.25, 16.6, 4.62, facing="n", z_ground=Z_WALK, z_floor=Z_MAIN, eave=Z_EAVE - 0.75, depth=NB_DEPTH,
              body=NB_SAGE, bay="right", flank="l", flank_window_offset=0.6, lit=True)
    for nm, (x0, x1) in (("nw", (-18.4, -11.0)), ("ne", (9.2, 16.6))):
        K.iron_fence(f"fence_{nm}", (x0, 9.66), (x1, 9.66), Z_WALK, height=1.15, spacing=0.16, plinth=STONE)
        O.hedge(f"hedge_{nm}", (x0 + 0.3, 8.6, Z_WALK), (x1 - 0.3, 9.3, Z_WALK + 0.9), leaf=HEDGE_CORE, card=CARD, station=1.0, collide=False)
    K.col_box("neighbour_gardens_w", -18.4, 4.62, Z_WALK, -10.9, 9.66, Z_WALK + 3.0)
    K.col_box("neighbour_gardens_e", 8.25, 4.62, Z_WALK, 16.6, 9.66, Z_WALK + 3.0)
    for nm, x in (("w", -16.6), ("e", 14.6)):
        O.hedge(f"street_end_hedge_{nm}", (x - 0.4, 9.82, Z_WALK), (x + 0.4, 12.8, Z_WALK + 1.5), leaf=HEDGE_CORE, card=CARD, station=1.0)
        K.workbench(f"street_end_barrier_{nm}", (x, 17.0, Z_ROAD), facing="e", size=(7.6, 0.4), height=1.1, wood=HOUSE_TRIM,
                    shelf=False, vise=False)
        K.col_box(f"street_end_{nm}", x - 0.4, 13.0, Z_ROAD, x + 0.4, 21.0, Z_ROAD + 1.5)
    # Beyond the rail, a pair of houses closes the street at a raised crosswalk.
    K.bevel_box("west_crosswalk", (-31.0, 3.6, Z_ROAD - 0.35), (-29.3, 30.4, Z_WALK), STONE, bevel=0.0, segments=1)
    # The return along the north sidewalk joins the existing row houses at the corner.
    street_fronts = (
        ((-31.1, 16.5, 0), (0, -1, 0), (1, 0, 0), 13.5, NB_SAGE),
        ((-31.1, 30.0, 0), (0, -1, 0), (1, 0, 0), 13.5, NB_TAN),
        ((-17.0, 26.8, 0), (-1, 0, 0), (0, -1, 0), 14.1, NB_SAGE),
    )
    for i, (origin, along, outward, width, body) in enumerate(street_fronts):
        wall = K._axes_frame(origin, along, outward)
        g = K.Geo()
        eaves = Z_WALK + 5.8 + i * 0.4
        g.box((0, -6.9, Z_ROAD - 0.4), (width, 0, eaves), body, wall)
        g.box((0, -1.25, eaves), (width, 0.28, eaves + 0.18), HOUSE_TRIM, wall)
        face = O._Face(0, 0, "n", wall)
        for floor in (Z_WALK + 0.8, Z_WALK + 3.5):
            for bay in range(4):
                u = width * (bay + 0.5) / 4
                face.box(g, HOUSE_TRIM, u - 0.62, u + 0.62, 0, 0.07, floor, floor + 1.5, faces="f")
                face.pane(g, ROOM_WINDOW, u - 0.54, u + 0.54, 0.09, floor + 0.08, floor + 1.42,
                          key=("west", i, floor, bay))
        face.flush()
        g.build(f"west_house_{i}")
    # Close the view past the east rail from the angled library pane without extending walkable space.
    east_end_x = 22.4
    K.bevel_box("east_street_end", (15.0, 12.85, Z_ROAD - 0.3), (east_end_x, 31.5, Z_ROAD), ROOF, bevel=0.0, segments=1)
    g = K.Geo()
    for i, (y, body, eave) in enumerate(((13.0, NB_TAN, 5.8), (22.25, NB_SAGE, 6.4))):
        width = 9.25
        wall = K._axes_frame((east_end_x, y, 0), (0, 1, 0), (-1, 0, 0))
        g.prism([(0, Z_ROAD), (width, Z_ROAD), (width, eave), (width / 2, eave + 2.2), (0, eave)],
                (0, 0, 0), (1, 0, 0), (0, 0, 1), (0, -5.0, 0), body, wall)
        face = O._Face(0, 0, "n", wall)
        for bay, cx in enumerate((2.25, 6.9)):
            face.pane(g, ROOM_WINDOW, cx - 0.55, cx + 0.55, 0.025, eave - 2.3, eave - 0.85,
                      key=("east_end", i, bay), lit=(i + bay) % 2 == 0)
    g.build("east_street_houses")
    # across the street: kerb, sidewalk, street trees and a terrace of row houses facing the house
    K.bevel_box("far_kerb", (-30.0, 21.0, Z_ROAD), (15.0, 21.15, Z_WALK), STONE, bevel=0.0, segments=1)
    K.bevel_box("far_sidewalk", (-30.0, 21.15, Z_WALK - 0.3), (15.0, 24.6, Z_WALK), CONC, bevel=0.0, segments=1)
    K.bevel_box("corner_forecourt", (-31.1, 24.6, Z_WALK - 0.3), (-17.0, 26.8, Z_WALK), CONC, bevel=0.0, segments=1)
    K.col_box("far_kerb", -17.0, 21.0, Z_ROAD, 15.0, 21.5, Z_ROAD + 1.2)
    FAR = [(-17.0, -10.2, NB_SAGE, "right", 7.7), (-10.2, -3.6, NB_TAN, "left", 7.4), (-3.6, 3.2, NB_SAGE, "right", 7.9),
           (3.2, 9.8, NB_TAN, "left", 7.5), (9.8, 15.0, NB_SAGE, "right", 7.3)]
    for i, (x0, x1, tint, bay, eave) in enumerate(FAR):
        _rowhouse(f"far_house_{i}", x0, x1, 27.2, facing="s", z_ground=Z_WALK, z_floor=Z_WALK + 1.26, eave=Z_WALK + eave + 1.26,
                  depth=8.0, body=tint, bay=bay, far=True,
                  sides=("l",) if i == 0 else (("r",) if i == len(FAR) - 1 else ()))
        K.bevel_box(f"far_wall_{i}", (x0 + 0.1, 24.45, Z_WALK - 0.02), (x1 - 0.1, 24.65, Z_WALK + 0.5), STONE, bevel=0.0, segments=1)
        if i % 2 == 0:
            O.hedge(f"far_hedge_{i}", (x0 + 0.3, 24.75, Z_WALK), (x1 - 0.3, 25.35, Z_WALK + 0.95), leaf=HEDGE_CORE, card=CARD, station=1.0, collide=False)
    for i, x in enumerate((-13.6, -6.9, 0.0, 6.5, 12.4)):
        O.tree(f"far_tree_{i}", (x, 22.4, Z_WALK), kind="plane", height=6.5, spread=2.0, card=CARD, collide=False, density=0.5)

    # side yards: close-boarded fences on both property lines, the west one past the wing
    YARD_S = -20.0
    FENCE = ("paintedTimber", "a6967a")
    K.board_fence("side_fence_e", (9.05, 4.62), (9.05, YARD_S), Z_WALK, height=1.9, boards=FENCE, collide=False)
    K.board_fence("side_fence_w", (-10.95, -8.88), (-10.95, YARD_S), Z_WALK, height=1.9, boards=FENCE, collide=False)
    # back yard: grass, back fence, hedge, a yard tree, a shed, a laundry line, a rain barrel and a flower bed
    K.bevel_box("back_yard", (-10.9, YARD_S + 0.05, Z_WALK - 0.3), (9.0, -11.6, Z_WALK), ACCENT["street"], bevel=0.0, segments=1)
    K.board_fence("back_fence", (-10.95, YARD_S), (9.05, YARD_S), Z_WALK, height=1.9, boards=FENCE, collide=False)
    O.hedge("back_hedge", (-4.5, YARD_S + 0.25, Z_WALK), (1.5, YARD_S + 0.95, Z_WALK + 1.25), leaf=HEDGE_CORE, card=CARD, station=1.0, collide=False)
    O.tree("yard_tree", (-7.6, -17.4, Z_WALK), kind="plane", height=7.0, spread=2.4, card=CARD, collide=False, density=0.5)
    K.garden_shed("yard_shed", (6.6, -18.3, Z_WALK), facing="n", width=2.4, depth=1.9, height=2.1, boards=FENCE, roof=ROOF, trim=TR,
                  collide=False)
    K.laundry_line("yard_laundry", (-5.5, -15.2), (-0.5, -15.2), Z_WALK, cloth=HOUSE_TRIM, post=FENCE)
    K.rain_barrel("yard_barrel", (7.75, -12.2, Z_WALK), wood=FENCE, collide=False)
    K.flower_bed("yard_bed", -3.6, -12.6, 1.6, -11.95, Z_WALK, edging=STONE, soil=ROOF, leaf=("foliage", "5a6e44"), plants=7)
    # beyond the back fence: the rear terrace's back walls (lit windows at night)
    REAR = [(-17.0, -9.6, NB_SAGE, 7.0), (-9.6, -2.2, NB_TAN, 7.3), (-2.2, 5.2, NB_SAGE, 6.9), (5.2, 12.6, NB_TAN, 7.2)]
    for i, (x0, x1, tint, eave) in enumerate(REAR):
        _rowhouse(f"rear_house_{i}", x0, x1, -25.0, facing="n", z_ground=Z_WALK, z_floor=Z_WALK + 0.9, eave=Z_WALK + eave, depth=7.0,
                  body=tint, bay=None, porch=False, far=True,
                  sides=("l",) if i == 0 else (("r",) if i == len(REAR) - 1 else ()))

# the ground: lawn quads over the flat grass the Mobile tier keeps (two-tone vertex colour from O.paint)
with part("street"):
    O.lawn("front_lawn", -10.9, 4.62, 8.25, 9.78, z=Z_WALK, cell=2.0)
    O.lawn("back_lawn", -10.9, -20.0, 9.0, -11.6, z=Z_WALK, cell=2.0)
    O.paint()


# ================================================================== markers
for zid, (pos, q) in ORIGINS.items():
    K.marker_origin(zid, pos, q)

K.marker_spawn(Z1A, L(Z1A, 0.0, 0.0, 3.2), 0.0)
K.marker_spawn(Z1B, L(Z1B, 0.0, 0.0, 2.8), 0.0)
K.marker_spawn(Z1C, L(Z1C, 0.0, 0.0, 2.7), 0.0)
K.marker_spawn(Z1D, L(Z1D, 0.0, 0.0, 3.2), 0.0)
K.marker_spawn(Z1E, L(Z1E, 0.0, 0.0, 1.8), math.pi / 2)

# zone volumes (Blender boxes; walls split on their centre lines; no overlaps)
K.marker_zone(Z1A, -4.77, -11.56, -0.25, 8.21, 4.62, 3.78)              # main floor: parlor, hall, dining, kitchen
K.marker_zone(Z1A, 4.77, -4.12, 3.78, 8.21, 4.62, 7.3)                 # upper hall and stair head
K.marker_zone(Z1A, -20.0, 5.75, -2.2, 20.0, 22.0, 14.0)                # street, sidewalk, front garden
K.marker_zone(Z1A, -20.0, 4.62, -2.2, 20.0, 5.75, 3.78)                # garden strip and porch along the facade
K.marker_zone(Z1A, -20.0, 4.62, 3.78, -2.9, 5.75, 14.0)
K.marker_zone(Z1A, 2.9, 4.62, 3.78, 20.0, 5.75, 14.0)
K.marker_zone(Z1B, -4.12, -4.12, 3.78, 4.77, 4.62, 7.3)                # library
K.marker_zone(Z1B, -2.9, 4.62, 3.78, 2.9, 5.75, 7.3)                   # library turret bay
K.marker_zone(Z1C, -0.03, -11.56, 3.78, 8.21, -4.12, 7.3)              # guest bedroom
K.marker_zone(Z1D, -9.72, -3.72, -2.8, -0.72, 4.62, -0.25)             # cellar
K.marker_zone(Z1D, -7.27, -8.81, -2.8, -4.77, -3.72, 3.7)              # cellar stair and corridor
K.marker_zone(Z1D, -6.07, -3.72, -0.25, -4.77, -1.88, 3.7)             # passage behind the parlor's cellar door
K.marker_zone(Z1E, -9.72, -0.02, -0.25, -4.77, 4.22, 3.7)              # hidden chamber
K.marker_zone(Z1E, -10.86, -3.37, -2.8, -9.72, 2.82, 3.7)              # hidden shaft

# ------------------------------------------------------------------ hotspot overrides (legacy IDs; everything else uses the origin transform)
GATE_Z = Z_WALK + 1.25
for hid, x in (("hotspot_1a_transit_to_2a_military_archive", 5.4), ("hotspot_1a_transit_to_3a_cable_turnaround", 5.8),
               ("hotspot_1a_transit_to_5a1_lands_end_terrace", 6.2), ("hotspot_1a_transit_to_6a_lagoon_pavilion", 6.6)):
    K.marker_hotspot(hid, Z1A, (x, 10.15, GATE_Z))                       # transit links leave through the front gate
K.marker_hotspot("hotspot_1a_alamo_front_stoop_transit", Z1A, (6.0, 9.25, GATE_Z))
# reverse / same-level transitions sit on their side of the door that now carries them
K.marker_hotspot("hotspot_1a_to_1b_turret_library", Z1A, (5.3, -1.45, up(1.35)))
K.marker_hotspot("hotspot_1b_to_1a_parlor", Z1B, (4.05, -1.45, up(1.35)))
K.marker_hotspot("hotspot_1a_to_1c_guest_bedroom", Z1A, (5.75, -3.45, up(1.35)))
K.marker_hotspot("hotspot_1c_to_1a_parlor", Z1C, (5.75, -4.85, up(1.35)))
K.marker_hotspot("hotspot_1b_to_1c_guest_bedroom", Z1B, (4.0, -3.4, up(1.35)))
K.marker_hotspot("hotspot_1c_to_1b_turret_library", Z1C, (4.0, -4.85, up(1.35)))
K.marker_hotspot("hotspot_1d_to_1a_parlor", Z1D, (-5.35, -2.55, Z_MAIN + 1.35))
K.marker_hotspot("hotspot_1d_to_1e_hidden_staircase", Z1D, (-9.0, -2.7, Z_CEL + 1.35))
K.marker_hotspot("hotspot_1e_to_1d_cellar_workshop", Z1E, (-10.29, -2.7, Z_CEL + 1.35))
K.marker_hotspot("hotspot_1e_spiral_servant_treads", Z1E, (-10.29, -0.3, Z_CEL + 8 * RISE + 0.9))
# camera node overrides (same IDs and neighbours)
K.marker_camera(Z1E, "staircase_mid_landing", (-10.29, -0.28, Z_CEL + 8 * RISE + 1.62), (-10.29, 2.6, Z_MAIN + 1.2))
# Level with the engraved plate, so the exported yaw stays horizon-locked after marker rounding.
K.marker_camera(Z1E, "staircase_dumbwaiter_access", (-8.0, 2.24, 1.62), (-8.63, 3.002, 1.62))
# Leave room in front of the unfolded leaf for the player capsule on a Classic-to-Free handoff.
K.marker_camera(Z1E, "staircase_secret_study_niche", (-8.29, 1.74, 1.58), (-8.29, .78, .79))

K.export_level(
    LEVEL_ID,
    shared_material_chunks={
        **{(c, "emissive:ffc98a"): "house" for c in ("street", "library", "bedroom")},
        # The upstairs rooms share visibility and eye-height bands. Batch their common
        # finishes together while preserving a separate shadow-casting furniture mesh per room.
        **{("bedroom", material): "library" for material in
           ("glass", "pbr:plaster", "pbr:woodFloor", "pbr:paintedTimber:e8dcc4", "pbr:brass")},
        ("cellar", "glass"): "house",
        ("cellar", "pbr:wroughtIron"): "house",
    },
)

if "--previews" in ARGS:
    P = "level_1_hawthorne_house/"
    SHOTS = {
        "parlor_from_entry": ((0.0, -3.7, 1.65), (0.0, 3.5, 1.4), 17),
        "parlor_west": ((1.8, -0.2, 1.6), (-4.6, 2.0, 1.4), 18),
        "hall": ((5.5, 4.0, 1.65), (7.0, -3.0, 2.2), 17),
        "dining": ((2.6, -5.2, 1.65), (-3.2, -9.5, 1.2), 17),
        "kitchen": ((7.7, -5.1, 1.65), (4.0, -10.5, 1.0), 17),
        "library": ((3.6, -3.4, up(1.6)), (-1.0, 4.4, up(1.1)), 16),
        "bedroom": ((6.6, -10.9, up(1.65)), (1.5, -5.5, up(0.9)), 17),
        "upper_hall": ((6.0, 4.1, up(1.6)), (6.4, -3.6, up(0.9)), 18),
        "cellar": ((-5.3, -3.0, Z_CEL + 1.6), (-7.5, 4.0, Z_CEL + 0.6), 16),
        "chamber": ((-5.2, 1.0, 1.6), (-9.2, 3.0, 1.0), 17),
        "street": ((1.5, 18.5, Z_WALK + 1.7), (1.5, 4.6, 4.2), 18),
        "parlor_bay_corner": ((-0.6, 2.4, 1.7), (-2.4, 4.7, 2.1), 22),
        "stair_from_hall": ((5.4, -4.0, 1.6), (7.4, 1.5, 2.6), 17),
        "shaft": ((-10.3, 2.4, 1.6), (-10.3, -1.5, -1.0), 17),
        "street_wide": ((16.0, 19.5, Z_WALK + 3.0), (0.0, 4.6, 3.5), 18),
        # phase 3b review set (props, dressing, views out of the windows)
        "kitchen_sink": ((5.9, -8.6, 1.55), (5.9, -11.4, 0.9), 20),
        "kitchen_stove": ((6.0, -8.4, 1.55), (3.3, -9.3, 0.85), 20),
        "kitchen_dresser": ((5.4, -8.6, 1.6), (8.0, -9.8, 1.35), 20),
        "pantry": ((4.7, -7.3, 1.5), (3.95, -4.9, 1.1), 20),
        "dining_china": ((-0.6, -6.6, 1.6), (2.9, -8.1, 1.2), 20),
        "dining_sideboard": ((-2.2, -8.6, 1.55), (-3.2, -4.8, 1.0), 20),
        "bedroom_bed": ((3.9, -9.7, up(1.6)), (2.0, -6.1, up(0.55)), 20),
        "library_desk": ((1.3, 1.7, up(1.45)), (3.2, 2.1, up(0.95)), 22),
        "library_cases_n": ((0.3, 1.3, up(1.6)), (-3.1, 4.4, up(1.3)), 20),
        "library_cases_s": ((-1.8, -1.3, up(1.55)), (-2.3, -4.0, up(1.2)), 20),
        "library_portraits": ((-1.2, 0.7, up(1.65)), (-4.0, 0.7, up(1.8)), 20),
        "hall_chair": ((6.7, -2.4, 1.35), (5.2, -3.4, 0.6), 22),
        "parlor_seating": ((2.8, -2.8, 1.6), (0.0, 0.8, 0.6), 18),
        "view_front_library": ((0.0, 3.4, up(1.65)), (0.0, 22.0, up(0.2)), 18),
        "view_side_bedroom": ((6.6, -5.65, up(1.6)), (10.0, -5.65, up(1.0)), 20),
        "view_side_kitchen": ((6.7, -7.0, 1.7), (10.0, -7.0, 1.5), 20),
        "view_back_bedroom": ((4.05, -9.4, up(1.65)), (4.05, -20.0, up(-2.2)), 18),
        "view_west_dining": ((-2.6, -10.15, 1.6), (-10.0, -10.15, 1.2), 20),
        "back_yard": ((1.0, -19.2, Z_WALK + 1.7), (0.0, -11.5, 2.6), 18),
        "cellar_rig": ((-5.2, 1.6, Z_CEL + 1.6), (-8.2, 3.8, Z_CEL + 0.9), 18),
    }
    only = [a.split("=", 1)[1] for a in ARGS if a.startswith("--only=")]
    for nm, (cam, tgt, lens) in SHOTS.items():
        if only and nm not in only[0].split(","):
            continue
        K.render_preview(P + nm + ".png", cam, tgt, lens=lens, resolution=(960, 540), samples=16)
