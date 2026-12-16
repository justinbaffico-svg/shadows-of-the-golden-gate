"""level_2_presidio: the Presidio archive and coastal battery as one continuous level.

Hosts zone_2a_military_archive (an army post building: reading room, stacks, curator's office, entry
hall, the front lawn and the post road), zone_2b_battery_overlook (the woodland trail through cypress
and eucalyptus, the battery apron, the concrete battery with two gun emplacements and the overlook over
the strait) and zone_2c_plotting_bunker (behind the sliding map rack: a vestibule, a 20-riser stair
tunnel, the blast door and the plotting bunker under the east emplacement).
Contract: docs/specs/phase2-level-pipeline.md v1.1. Notes: docs/qa/phase4-presidio-level-notes.md.

Blender authoring axes: +X east, +Y north (towards the strait), +Z up.
Three.js / markers: three(x, y, z) = blender(x, z, -y): the strait is three.js -Z, matching the
`goldenGateStrait` backdrop (compass 0 = north = -Z), which the engine centres on the world origin,
here the main gun pedestal.

Elevations: water -3.0 (React WaterSurface in zone 2b Props), bluff top / archive grounds / trail /
battery apron 12.00, archive floor 12.54 (3 risers), battery deck 14.70 (15 risers), bunker floor 11.10
(20 risers below the deck). Every stair rises 0.18 m.

Legacy staging (decision P4): every zone has an ORIGIN_ marker; legacy zone-local positions are mapped
with `L(zone, x, y, z)` and the matching furniture is modelled at those positions.

Run: tools/blender/build-level.sh level_2_presidio [--previews] [--only=a,b]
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
import presidio_parts as P  # noqa: E402

LEVEL_ID = "level_2_presidio"
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

Z2A, Z2B, Z2C = "zone_2a_military_archive", "zone_2b_battery_overlook", "zone_2c_plotting_bunker"

GR, AF, DK, BK = 12.0, 12.54, 14.7, 11.1
RISE = 0.18
T = 0.12
H_ARCH = 4.2          # archive storey (floor 12.54, ceiling 16.74)
EAVE = 17.1

ORIGINS = {
    Z2A: ((0.0, -49.6, AF), 0),
    Z2B: ((0.0, 0.0, DK), 0),
    Z2C: ((18.24, 1.2, BK), 3),   # legacy +Z (blast door side) faces level -X, towards the stair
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


# ------------------------------------------------------------------ palette (every (chunk, material) is one Mobile draw call)
WOOD = ("varnishedWood", "4e2c1c")          # dark oak: archive millwork and furniture
FLOOR = "woodFloor"
PLASTER = ("plaster", "d8cdb2")             # warm cream walls and ceilings
LEATHER = ("leather", "5a3020")             # every leather: chairs, desk tops, ledgers, folders
PAPER = ("linen", "e2d8bc")                 # every paper and card
RUG = ("rug", "5a4a3a")                     # every rug (field and border share it)
GLOW = ("emissive", "ffc98a")               # warm lamp glass (the kit default)
GREEN = "5a9a6a"                            # banker's lamp shades
FLAG = ("paintedTimber", "9a3a2e")          # red of the signal flags
WATER = ("concrete", "4a6670")              # relief-model water
LAND = ("stucco", "a8946a")                 # relief-model and chart land
BOXES = ("paintedTimber", "a8987a")         # archive document boxes
CRATE = ("varnishedWood", "7a5a3c")         # packing crates and bunker woodwork
BRICK = ("redBrick", "8a4a3c")           # calmer than Fort Point red (B7-8; the engine adds the per-brick variation)
TRIM = ("paintedTimber", "e8dcc4")          # white trim (the kit's sash colour)
ROOF = ("concrete", "7a4234")               # red tile roofs
STONE = ("concrete", "b0aa9c")              # foundations, sills, walks, porch
CONC = ("concrete", "9a978e")               # battery and bunker concrete
GRASS = ("grass", "6a7a4a")
LEAF_C = ("foliage", "3e5236")              # cypress and shrub crown cores
LEAF_E = ("foliage", "6e7e62")              # eucalyptus crown cores
CARD_C = O.CARD_DARK                        # cypress and shrub leaf sprays (Laptop)
CARD_E = O.CARD_GREY                        # eucalyptus leaf sprays (Laptop)
BARK_C = O.BARK                             # cypress trunks and limbs
BARK_E = O.BARK_PALE                        # eucalyptus trunks and limbs
ROCK = ("rock", "857b6e")                   # boulders, dry-stone walls, the bluff and the shore (trunks are bark)
GRAVEL = ("sand", "b0a080")
RAIL = ("wroughtIron", "4a5052")
IRON = "castIron"
RUST = "rustedSteel"
STEEL = ("paintedTimber", "6a6e64")         # steel shelving and cabinets (painted grey)

# ------------------------------------------------------------------ chunks and the zones that see them
# Logical areas map onto four chunks: every (chunk, material) pair is one draw call, and the archive, its shell and
# the woodland trail are seen from both 2a (through the windows and the rear door) and 2b, so they share one chunk.
VIS = {
    "post": [Z2A, Z2B],           # archive, trail, lawn, road and barracks visible from both exterior zones
    "front": [Z2A, Z2B],          # trees and shrubs on the front grounds and woodland trail
    "battery": [Z2B, Z2C],        # battery, emplacements, traverse, vestibule behind the rack, glacis, bluff
    "bunker": [Z2C],              # stair tunnel, landing, plotting bunker
}
CHUNK_OF = {"archive": "post", "archive_ext": "post", "woods": "post", "flora": "front", "front": "front", "battery": "battery", "bunker": "bunker"}


def part(area):
    c = CHUNK_OF[area]
    return K.chunk(c, VIS[c])


# ------------------------------------------------------------------ vegetation (shared outdoor library, Phase 4c)
def cypress(name, at, height, spread, lean_deg, collide=True, cards=True, density=1.0):
    """Monterey cypress from the shared library in the level's tints (crown streams towards lean_deg)."""
    return O.tree(name, at, kind="cypress", height=height, spread=spread, lean_deg=lean_deg, bark=BARK_C, leaf=LEAF_C, card=CARD_C,
                  collide=collide, cards=cards, density=density)


def eucalyptus(name, at, height, crown, collide=True, cards=True, density=1.0):
    """Blue gum from the shared library in the level's tints."""
    return O.tree(name, at, kind="eucalyptus", height=height, spread=crown, bark=BARK_E, leaf=LEAF_E, card=CARD_E, collide=collide,
                  cards=cards, density=density)


def far_tree(name, at, kind, height, spread=None, lean_deg=None):
    """Backdrop tree more than ~18 m past the walkable ground: the S3 impostor (24 triangles, every tier) in the level's tints."""
    return O.tree_far(name, at, kind=kind, height=height, spread=spread, lean_deg=lean_deg,
                      card=CARD_E if kind == "eucalyptus" else CARD_C, bark=BARK_E if kind == "eucalyptus" else BARK_C)


def shrub(name, at, radius, height, cards=True):
    return O.shrub(name, at, radius=radius, height=height, leaf=LEAF_C, card=CARD_C, cards=cards)


@contextlib.contextmanager
def laptop_only():
    """Small decor built inside is tagged Laptop (hidden on Mobile); its COL_ solids stay on every tier."""
    before = set(o.name for o in bpy.data.objects)
    yield
    for o in bpy.data.objects:
        if o.name not in before and o.type == "MESH" and not K._is_marker(o.name) and o.get("sotgg_tier") != "ultra":
            K.tier(o, "laptop")


K.reset_scene()
K.window_sash = P.clear_sash        # B7-6: archive windows without the milky engine pane (K.room looks the name up at call time)

# ================================================================== archive rooms (interior rectangles, Blender XY)
READ = (-5.9, -55.4, 5.9, -45.0)
ENTRY = (-5.9, -59.0, 5.9, -55.64)
STACKS = (-12.4, -55.4, -6.14, -45.0)
OFFICE = (6.14, -51.0, 11.6, -45.0)
OPS = {}


def op(key, *a, **kw):
    OPS[key] = K.opening(*a, **kw)
    return OPS[key]


ROOMS = {}


def arch_room(name, rect, openings, **kw):
    ROOMS[name] = rect
    K.room(name, *rect, AF, H_ARCH, floor_mat=FLOOR, wall_mat=PLASTER, ceil_mat=PLASTER, openings=openings, trim_mat=WOOD,
           crown_mat=PLASTER, **kw)


with part("archive"):
    arch_room("reading", READ, wainscot=True, openings=[
        op("read_entry", "s", 4.9, 2.0, 2.8),
        op("read_rear", "n", 8.65, 1.2, 2.4),
        op("read_win_nw", "n", 0.5, 1.1, 2.3, sill=0.95, kind="window", lites=(2, 3)),
        op("read_clere_1", "n", 3.5, 1.1, 1.05, sill=2.75, kind="window", lites=(3, 1)),
        op("read_clere_2", "n", 6.3, 1.1, 1.05, sill=2.75, kind="window", lites=(3, 1)),
        op("read_win_ne", "n", 10.4, 1.0, 2.3, sill=0.95, kind="window", lites=(2, 3)),
        op("read_stacks_s", "w", 1.0, 1.6, 2.6),
        op("read_stacks_n", "w", 5.9, 1.2, 2.4),
        op("read_office", "e", 8.4, 1.0, 2.3),
        op("read_win_e1", "e", 2.4, 1.0, 2.3, sill=0.95, kind="window", lites=(2, 3)),
        op("read_win_e2", "e", 0.6, 1.0, 2.3, sill=0.95, kind="window", lites=(2, 3)),
    ])
    arch_room("entry", ENTRY, wainscot=True, openings=[
        op("entry_read", "n", 4.9, 2.0, 2.8),
        op("entry_front", "s", 5.25, 1.3, 2.6),
        op("entry_win_s1", "s", 0.8, 1.1, 2.2, sill=0.9, kind="window", lites=(2, 3)),
        op("entry_win_s2", "s", 2.9, 1.1, 2.2, sill=0.9, kind="window", lites=(2, 3)),
        op("entry_win_s3", "s", 7.8, 1.1, 2.2, sill=0.9, kind="window", lites=(2, 3)),
        op("entry_win_s4", "s", 9.9, 1.1, 2.2, sill=0.9, kind="window", lites=(2, 3)),
        op("entry_win_w", "w", 1.1, 1.1, 2.2, sill=0.9, kind="window", lites=(2, 3)),
        op("entry_win_e", "e", 1.1, 1.1, 2.2, sill=0.9, kind="window", lites=(2, 3)),
    ])
    arch_room("stacks", STACKS, wainscot=False, openings=[
        op("stacks_read_s", "e", 1.0, 1.6, 2.6),
        op("stacks_read_n", "e", 5.9, 1.2, 2.4),
        op("stacks_win_w1", "w", 2.3, 0.9, 2.0, sill=1.0, kind="window", lites=(2, 3)),
        op("stacks_win_w2", "w", 6.35, 0.9, 2.0, sill=1.0, kind="window", lites=(2, 3)),
        op("stacks_win_w3", "w", 8.85, 0.9, 2.0, sill=1.0, kind="window", lites=(2, 3)),
        op("stacks_win_n", "n", 2.0, 1.0, 2.0, sill=1.0, kind="window", lites=(2, 3)),
        op("stacks_win_s", "s", 4.6, 1.0, 2.0, sill=1.0, kind="window", lites=(2, 3)),
    ])
    arch_room("office", OFFICE, wainscot=True, openings=[
        op("office_read", "w", 4.0, 1.0, 2.3),
        op("office_win_e1", "e", 1.0, 1.1, 2.2, sill=0.95, kind="window", lites=(2, 3)),
        op("office_win_e2", "e", 3.8, 1.1, 2.2, sill=0.95, kind="window", lites=(2, 3)),
        op("office_win_n", "n", 2.2, 1.1, 2.2, sill=0.95, kind="window", lites=(2, 3)),
        op("office_win_s", "s", 0.6, 1.1, 2.2, sill=0.95, kind="window", lites=(2, 3)),
    ])
    # doors: the glazed rear door to the trail (2a -> 2b), the decorative front door, the office door left open
    K.door("archive_rear_door", OPS["read_rear"], kind="hinged", from_zone=Z2A, to_zone=Z2B,
           transition_hotspot="hotspot_2a_transition_battery_overlook", hinge="low", glazed=True, panels=2, leaf_mat=WOOD,
           hardware_mat="brass")
    K.door("archive_front_door", OPS["entry_front"], kind="hinged", from_zone=Z2A, to_zone=Z2A, hinge="low", glazed=True, leaf_mat=WOOD,
           hardware_mat="brass")
    K.static_door("office_door", OPS["read_office"], hinge="high", open_deg=80.0, leaf_mat=WOOD, panels=4)
    # the open office leaf still blocks the walk it stands in
    K.col_box("office_door_leaf", 4.85, -46.12, AF, 5.9, -45.9, AF + 2.25)

# ------------------------------------------------------------------ archive exterior: brick skin, cornice, roofs, porch, stoop
EXT_N, EXT_S = READ[3] + T, ENTRY[1] - T            # -44.88, -59.12
EXT_W_ST, EXT_E_OF = STACKS[0] - T, OFFICE[2] + T   # -12.52, 11.72
EXT_W_C, EXT_E_C = READ[0] - T, READ[2] + T         # -6.02, 6.02
EXT_S_ST, EXT_S_OF = STACKS[1] - T, OFFICE[1] - T   # -55.52, -51.12


def ext_openings(face, keys):
    out = []
    for k in keys:
        o = OPS[k]
        x0, y0, x1, y1 = ROOMS[o.room]
        a = (x0 if face in ("n", "s") else y0) + o.offset
        out.append((a, a + o.width, AF + o.sill, AF + o.sill + o.height, "window" if o.kind == "window" else "door"))
    return out


with part("archive_ext"):
    kw = dict(body=BRICK, trim=TRIM, lap=0.0, corner=False, base=None)
    kw_door = kw
    K.clad_wall("ext_north", "n", EXT_N, EXT_W_ST - 0.04, EXT_E_OF + 0.04, GR - 0.05, EAVE,
                ext_openings("n", ["stacks_win_n", "read_win_nw", "read_clere_1", "read_clere_2", "read_rear", "read_win_ne",
                                   "office_win_n"]), **kw_door)
    K.clad_wall("ext_west_stacks", "w", EXT_W_ST, EXT_S_ST - 0.04, EXT_N, GR - 0.05, EAVE,
                ext_openings("w", ["stacks_win_w1", "stacks_win_w2", "stacks_win_w3"]), **kw)
    K.clad_wall("ext_south_stacks", "s", EXT_S_ST, EXT_W_ST - 0.04, EXT_W_C, GR - 0.05, EAVE, ext_openings("s", ["stacks_win_s"]), **kw)
    K.clad_wall("ext_west_entry", "w", EXT_W_C, EXT_S - 0.04, EXT_S_ST, GR - 0.05, EAVE, ext_openings("w", ["entry_win_w"]), **kw)
    K.clad_wall("ext_south_entry", "s", EXT_S, EXT_W_C - 0.04, EXT_E_C + 0.04, GR - 0.05, EAVE,
                ext_openings("s", ["entry_win_s1", "entry_win_s2", "entry_front", "entry_win_s3", "entry_win_s4"]), **kw_door)
    K.clad_wall("ext_east_entry", "e", EXT_E_C, EXT_S - 0.04, EXT_S_OF, GR - 0.05, EAVE, ext_openings("e", ["entry_win_e"]), **kw)
    K.clad_wall("ext_south_office", "s", EXT_S_OF, EXT_E_C, EXT_E_OF + 0.04, GR - 0.05, EAVE, ext_openings("s", ["office_win_s"]), **kw)
    K.clad_wall("ext_east_office", "e", EXT_E_OF, EXT_S_OF - 0.04, EXT_N, GR - 0.05, EAVE,
                ext_openings("e", ["office_win_e1", "office_win_e2"]), **kw)
    # slabs between storey and eave inside the skin are hidden; cornice around the whole outline (clockwise from above)
    OUT = [(EXT_W_ST - 0.04, EXT_S_ST - 0.04), (EXT_W_ST - 0.04, EXT_N + 0.04), (EXT_E_OF + 0.04, EXT_N + 0.04),
           (EXT_E_OF + 0.04, EXT_S_OF - 0.04), (EXT_E_C + 0.04, EXT_S_OF - 0.04), (EXT_E_C + 0.04, EXT_S - 0.04),
           (EXT_W_C - 0.04, EXT_S - 0.04), (EXT_W_C - 0.04, EXT_S_ST - 0.04)]
    K.cornice("arch_cornice", OUT, EAVE, depth=0.42, height=0.3, body=TRIM, closed=True)
    # stone foundation plinth 30 mm proud of the brick, wrapping the outline (same material where pieces meet)
    g = K.Geo()
    for (p, q) in zip(OUT, OUT[1:] + OUT[:1]):
        (ax_, ay_), (bx_, by_) = p, q
        if abs(ay_ - by_) < 1e-6:
            sgn = 1.0 if bx_ > ax_ else -1.0      # clockwise outline: outside is to the left
            yo = ay_ + sgn * 0.03
            g.box((min(ax_, bx_) - 0.03, min(ay_, yo), GR - 0.05), (max(ax_, bx_) + 0.03, max(ay_, yo), AF - 0.1), STONE)
        else:
            sgn = 1.0 if by_ > ay_ else -1.0
            xo = ax_ - sgn * 0.03
            g.box((min(ax_, xo), min(ay_, by_) - 0.03, GR - 0.05), (max(ax_, xo), max(ay_, by_) + 0.03, AF - 0.1), STONE)
    g.build("arch_plinth")
    K.hip_roof("roof_central", EXT_W_C, EXT_S, EXT_E_C, EXT_N, EAVE, pitch_deg=26.0, overhang=0.45, roof=ROOF)
    K.hip_roof("roof_stacks", EXT_W_ST, EXT_S_ST, EXT_W_C + 0.3, EXT_N, EAVE - 0.01, pitch_deg=26.0, overhang=0.45, roof=ROOF)
    K.hip_roof("roof_office", EXT_E_C - 0.3, EXT_S_OF, EXT_E_OF, EXT_N, EAVE - 0.02, pitch_deg=26.0, overhang=0.45, roof=ROOF)
    # chimney on the central roof
    K.bevel_box("chimney", (-2.6, -50.2, EAVE + 0.3), (-1.8, -49.4, EAVE + 3.9), BRICK, bevel=0.0, segments=1)
    K.bevel_box("chimney_cap", (-2.72, -50.32, EAVE + 3.9), (-1.68, -49.28, EAVE + 4.05), STONE, bevel=0.01, segments=1)
    # front porch: deck, steps, four columns, entablature and a hipped roof, lantern
    PX0, PX1, PY0 = -2.6, 2.6, EXT_S - 2.3
    K.bevel_box("porch_deck", (PX0, PY0, GR - 0.05), (PX1, EXT_S - 0.04, AF), STONE, bevel=0.0, segments=1)
    K.nav_box("porch", PX0, PY0, PX1, EXT_S, AF)
    K.col_box("porch_under", PX0, PY0, GR - 0.05, PX1, EXT_S, AF - 0.4)
    K.stairs("porch_steps", start=(0.0, PY0 - 3 * 0.3, GR), direction="n", rise=RISE, run=0.3, width=2.4, steps=3, mat=STONE,
             riser_mat=STONE, open_side=None)
    for i, x in enumerate((PX0 + 0.18, -1.0, 1.0, PX1 - 0.18)):
        K.porch_post(f"porch_col_{i}", (x, PY0 + 0.18, AF), 3.0, wood=TRIM)
    K.bevel_box("porch_beam", (PX0, PY0, AF + 3.0), (PX1, EXT_S + 0.02, AF + 3.35), TRIM, bevel=0.01, segments=1)
    K.hip_roof("porch_roof", PX0, PY0, PX1, EXT_S + 0.3, AF + 3.35, pitch_deg=22.0, overhang=0.25, roof=ROOF)
    P.pipe_rail("porch_rail_w", [(PX0 + 0.08, EXT_S - 0.05), (PX0 + 0.08, PY0 + 0.1), (-1.25, PY0 + 0.1)], AF, height=0.95, material=TRIM)
    P.pipe_rail("porch_rail_e", [(PX1 - 0.08, EXT_S - 0.05), (PX1 - 0.08, PY0 + 0.1), (1.25, PY0 + 0.1)], AF, height=0.95, material=TRIM)
    porch_lamp = P.porch_lantern("porch_lantern", (0.0, PY0 + 1.1, AF + 3.0), drop=0.45, metal=RAIL, rose=TRIM)
    # rear stoop: deck, three steps down to the trail, side rails, a hood over the door and a bulkhead lamp
    SX0, SX1, SY1 = 2.15, 4.55, EXT_N + 1.38
    K.bevel_box("stoop_deck", (SX0, EXT_N + 0.04, GR - 0.05), (SX1, SY1, AF), STONE, bevel=0.0, segments=1)
    K.nav_box("stoop", SX0, EXT_N, SX1, SY1, AF)
    K.col_box("stoop_under", SX0, EXT_N, GR - 0.05, SX1, SY1, AF - 0.4)
    K.stairs("stoop_steps", start=(3.35, SY1 + 3 * 0.3, GR), direction="s", rise=RISE, run=0.3, width=1.5, steps=3, mat=STONE,
             riser_mat=STONE, open_side=None)
    P.pipe_rail("stoop_rail_w", [(SX0 + 0.06, EXT_N + 0.1), (SX0 + 0.06, SY1 - 0.06), (2.55, SY1 - 0.06)], AF, height=0.95, material=RAIL)
    P.pipe_rail("stoop_rail_e", [(SX1 - 0.06, EXT_N + 0.1), (SX1 - 0.06, SY1 - 0.06), (4.15, SY1 - 0.06)], AF, height=0.95, material=RAIL)
    g = K.Geo()
    g.slab([(2.45, EXT_N + 0.05, AF + 2.95), (4.25, EXT_N + 0.05, AF + 2.95), (4.25, EXT_N + 1.05, AF + 2.75), (2.45, EXT_N + 1.05, AF + 2.75)],
           0.08, ROOF, normal_hint=(0, 0, 1))
    for x in (2.5, 4.2):
        g.prism([(0.0, 0.0), (0.0, -0.5), (0.5, 0.0)], (x - 0.03, EXT_N + 0.05, AF + 2.75), (0, 1, 0), (0, 0, 1), (0.06, 0, 0), TRIM)
    g.build("stoop_hood")
    stoop_lamp = P.bulkhead_light("stoop_lamp", (4.75, EXT_N + 0.04, AF + 2.3), facing="n", outdoor=True)

# ================================================================== archive furniture and fixtures
WARM = {"lamp": "ffbf80", "globe": "ffd29a", "green": "d8f0c0", "bulb": "ffb86b", "street": "ffb878", "cage": "ffd8a0"}


def light(lid, pos, zones, intensity=4.0, distance=7.0, color=WARM["lamp"], min_tier="mobile", pool=None):
    """Point light; outdoor lamps pass `pool` (Phase 4c ground pool, night-only), interior lamps never do."""
    K.marker_light(lid, "point", tuple(pos), color=color, intensity=intensity, distance=distance, zone_ids=zones, min_tier=min_tier,
                   pool=pool)


def spot(lid, pos, target, zones, intensity=24.0, distance=14.0, color="d8e2f0", angle=0.6, shadow=True, min_tier="laptop"):
    K.marker_light(lid, "spot", pos, color=color, intensity=intensity, distance=distance, zone_ids=zones, target=target, angle_rad=angle,
                   cast_shadow=shadow, min_tier=min_tier)


def az(z):
    return AF + z


with part("archive"):
    # ---------------------------------------------------------------- reading room (legacy origin: local = level - (0, -49.6))
    P.relief_table("harbor_relief_table", LF(Z2A, 0.0, 0.0), size=(2.75, 1.62), height=0.92, wood=WOOD, water=WATER, land=LAND, hills=LAND,
                   z0=AF)
    # curator's U-shaped reference desk flush to the west wall (eliminates west-wall wedge alleys
    # beside the stacks doorway; staff-well blockers below desk height keep the player capsule out
    # of the U while preserving >= 0.24 m clearance around the staged curator standee).
    fx, fy0 = LF(Z2A, -3.45, 2.1)
    _, fy1 = LF(Z2A, -3.45, 0.1)
    _, dy = LF(Z2A, 0.0, 1.1)
    _, drawer_y = LF(Z2A, 0.0, 1.72)
    P.reference_desk("curator_desk", fx, fy0, fy1, -5.85, AF, height=0.78, wood=WOOD, top=LEATHER,
                     drawer_y=drawer_y, drawer_front=True)
    K.col_box("curator_desk_well_n", -5.90, -50.46, AF, -3.97, -50.25, AF + 0.50)
    K.col_box("curator_desk_well_s", -5.90, -51.15, AF, -3.97, -50.94, AF + 0.50)
    K.col_box("curator_desk_well_w", -5.90, -51.15, AF, -5.28, -50.25, AF + 0.50)
    TOP = AF + 0.792
    # Spread tabletop props to either side of the central blotter so none overlap the curator.
    sx_, sy_ = LF(Z2A, -3.70, 0.74)
    K.bevel_box("scans_folder", (sx_ - 0.17, sy_ - 0.13, TOP), (sx_ + 0.17, sy_ + 0.13, TOP + 0.012), LEATHER, bevel=0.003,
                segments=1)
    K.bevel_box("scans_sheets", (sx_ - 0.15, sy_ - 0.115, TOP + 0.012), (sx_ + 0.15, sy_ + 0.115, TOP + 0.03), PAPER,
                bevel=0.0, segments=1)
    cx_, cy_ = LF(Z2A, -3.70, 0.36)
    K.bevel_box("cipher_disc_box", (cx_ - 0.1, cy_ - 0.1, TOP), (cx_ + 0.1, cy_ + 0.1, TOP + 0.08), WOOD, bevel=0.006,
                segments=1)
    K.lathe_prop("cipher_disc_box_lid", [(0.0, 0.0), (0.07, 0.0), (0.07, 0.012), (0.0, 0.012)], (cx_, cy_, TOP + 0.08), "brass", segments=10)
    px_, py_ = LF(Z2A, -3.70, 1.50)
    P.pigeonholes("pass_rack", (px_ - 0.02, py_, TOP), facing="e", width=0.26, height=0.26, depth=0.20, wood=WOOD, paper=PAPER)
    tx_, ty_ = LF(Z2A, -3.65, 1.92)
    P.telephone("curator_telephone", (tx_, ty_, TOP))
    lamp_desk = P.bankers_lamp("curator_lamp", (-4.45, fy1 - 0.27, TOP), shade=GREEN, facing=90.0)
    K.side_chair("curator_chair", (-5.12, dy, AF), facing="e", fabric=LEATHER, wood=WOOD, arms=True, width=0.54)
    # wig-wag flag and bullion manifest vitrine
    vx0, vy0 = LF(Z2A, -4.95, -1.5)
    vx1, vy1 = LF(Z2A, -3.65, -3.4)
    P.vitrine("wigwag_vitrine", vx0, vy0, vx1, vy1, AF, wood=WOOD, flag_a=PAPER, flag_b=FLAG, staff=WOOD, mount=LEATHER)
    # card-catalogue bank on the north wall with the glazed gold-rush ledger niche
    P.catalog_bank("catalog_bank", -3.8, 2.1, READ[3], AF, height=2.25, depth=0.75, wood=WOOD, niche=(-1.45, -0.85, AF + 0.92, AF + 1.42),
                   ledger=LEATHER, page=PAPER)
    # Signal Corps telegraph exhibit table with the lightbox and the cipher-disc mount
    ex0, ey0 = LF(Z2A, 3.45, 2.0)
    ex1, ey1 = LF(Z2A, 4.95, -0.2)
    P.exhibit_table("telegraph_exhibit", ex0, ey0, ex1, ey1, AF, height=0.9, wood=WOOD, glow=GLOW, paper=PAPER)
    # two reading tables with chairs and banker's lamps, a runner, flat files, radiators, pictures, beams, lamps
    lamps_read = []
    for i, (x, ty) in enumerate(((-2.15, -53.25), (2.75, -53.0))):
        K.table(f"reading_table_{i}", (x, ty, AF), size=(2.2, 0.95), height=0.76, material=WOOD)
        for j, dxs in enumerate((-0.6, 0.6)):
            K.side_chair(f"reading_chair_{i}_n{j}", (x + dxs, ty + 0.7, AF), facing="s", fabric=LEATHER, wood=WOOD)
            K.side_chair(f"reading_chair_{i}_s{j}", (x + dxs, ty - 0.7, AF), facing="n", fabric=LEATHER, wood=WOOD)
        lamps_read.append(P.bankers_lamp(f"reading_lamp_{i}", (x, ty, AF + 0.76), shade=GREEN))
        with laptop_only():
            K.bevel_box(f"reading_book_{i}", (x - 0.55, ty - 0.25, AF + 0.76), (x - 0.25, ty - 0.05, AF + 0.8), LEATHER, bevel=0.004,
                        segments=1)
            K.bevel_box(f"reading_paper_{i}", (x + 0.3, ty + 0.05, AF + 0.76), (x + 0.6, ty + 0.25, AF + 0.772), PAPER, bevel=0.0, segments=1)
    K.rug("reading_runner", -1.0, -55.2, 1.0, -50.7, AF, tint=RUG[1], border=RUG[1])
    P.flat_file("flat_file_w", (-4.4, READ[1], AF), facing="n", width=1.5, depth=0.85, height=0.95, wood=WOOD)
    P.flat_file("flat_file_e", (3.95, READ[1], AF), facing="n", width=1.5, depth=0.85, height=0.95, wood=WOOD)
    for i, (y, k) in enumerate(((-52.5, "e1"), (-54.3, "e2"))):
        K.radiator(f"read_radiator_{k}", (READ[2], y, AF), facing="w", sections=10, height=0.75, iron=IRON)
    K.painting("read_map_w", (READ[0], -50.7, az(2.35)), facing="e", width=1.5, height=1.0, subject="paintingLandscape", frame_mat=WOOD)
    K.painting("read_portrait_e", (READ[2], -50.5, az(2.25)), facing="w", width=0.8, height=1.05, subject="paintingPortrait", frame_mat="brass",
               tier_level="laptop")
    K.painting("read_seascape_s1", (-3.2, READ[1], az(2.3)), facing="n", width=1.2, height=0.8, subject="paintingSeascape", frame_mat=WOOD,
               tier_level="laptop")
    K.painting("read_seascape_s2", (3.2, READ[1], az(2.3)), facing="n", width=1.2, height=0.8, subject="paintingLandscape", frame_mat=WOOD,
               tier_level="laptop")
    for i, y in enumerate((-47.0, -49.6, -52.2, -54.4)):
        K.bevel_box(f"read_beam_{i}", (READ[0], y - 0.11, az(H_ARCH - 0.32)), (READ[2], y + 0.11, az(H_ARCH)), WOOD, bevel=0.012, segments=1,
                    tier_level="laptop")
    read_bulbs = []
    for i, (x, y) in enumerate(((-2.8, -47.6), (2.8, -47.6), (0.0, -49.6), (-2.8, -53.0), (2.8, -53.0))):
        read_bulbs.append(K.pendant_lamp(f"read_pendant_{i}", (x, y, az(H_ARCH)), drop=1.5 if i == 2 else 1.25, rose=PLASTER))

    # ---------------------------------------------------------------- stacks: four double rows of bookcases, steel shelving, a work table
    ROWS = (-53.6, -51.6, -49.6, -47.6)
    for r, y in enumerate(ROWS):
        # Each face of the long rack has one continuous back, plinth and cornice.
        # The two thin stiles retain the original three book bays.
        for face, offset in (("n", 0.012), ("s", -0.012)):
            K.bookcase(f"stack_{r}_{face}", (-10.5, y + offset, AF), facing=face, width=3.6,
                       height=2.3, depth=0.34, shelves=5, wood=WOOD, ornaments=("brass",), collide=False)
        for c, x in enumerate((-11.7, -10.5, -9.3)):
            for face, offset in (("n", 0.012), ("s", -0.012)):
                bounds = K._aabb(K.frame((x, y + offset, AF), face), -0.615, 0, 0, 0.615, 0.36, 2.3)
                K.col_box(f"stack_{r}_{c}_{face}", *bounds[0], *bounds[1])
        for i, x in enumerate((-11.1, -9.9)):
            K.bevel_box(f"stack_{r}_stile_{i}", (x - 0.018, y - 0.354, AF + 0.1),
                        (x + 0.018, y + 0.354, AF + 2.23), WOOD, bevel=0.0, segments=1)
        # end panel facing the main aisle with a brass label frame
        K.bevel_box(f"stack_end_{r}", (-8.7, y - 0.36, AF), (-8.672, y + 0.36, AF + 2.3), WOOD, bevel=0.004, segments=1)
        K.bevel_box(f"stack_label_{r}", (-8.672, y - 0.08, AF + 1.5), (-8.66, y + 0.08, AF + 1.6), "brass", bevel=0.0, segments=1,
                    tier_level="laptop")
    P.archive_shelving("stacks_shelf_e", (STACKS[2], -51.15, AF), facing="w", width=2.6, height=2.3, depth=0.45, shelves=6, steel=STEEL,
                       boxes=BOXES, label=PAPER)
    P.archive_shelving("stacks_shelf_n", (-11.0, STACKS[3], AF), facing="s", width=2.4, height=2.3, depth=0.45, shelves=6, steel=STEEL,
                       boxes=BOXES, label=PAPER, seed=3)
    K.table("stacks_work_table", (-7.0, -54.98, AF), size=(1.6, 0.8), height=0.76, material=WOOD)
    K.side_chair("stacks_work_chair", (-7.0, -54.35, AF), facing="s", fabric=LEATHER, wood=WOOD)
    lamp_stacks = P.bankers_lamp("stacks_lamp", (-6.5, -55.02, AF + 0.76), shade=GREEN)
    with laptop_only():
        K.crate("stacks_box_1", (-12.12, -45.66, AF), size=(0.5, 0.36, 0.3), wood=BOXES)
        K.crate("stacks_box_2", (-12.08, -45.68, AF + 0.3), size=(0.42, 0.32, 0.28), facing=10.0, wood=BOXES)
    stack_bulbs = [K.pendant_lamp(f"stacks_pendant_{i}", (-7.45, y, az(H_ARCH)), drop=1.3, rose=PLASTER) for i, y in
                   enumerate((-53.0, -49.8, -46.4))]

    # ---------------------------------------------------------------- curator's office
    K.rug("office_rug", 7.0, -50.4, 10.9, -46.4, AF, tint=RUG[1], border=RUG[1])
    K.rolltop_desk("office_rolltop", (9.8, OFFICE[1], AF), facing="n", width=1.4, depth=0.8, wood=WOOD, locked=False)
    K.side_chair("office_desk_chair", (9.8, -49.65, AF), facing="s", fabric=LEATHER, wood=WOOD, arms=True, width=0.54)
    for i in range(3):
        P.filing_cabinet(f"office_file_{i}", (6.6 + i * 0.52, OFFICE[3] - 0.04, AF), facing="s", body=STEEL, card=PAPER)
    K.bookcase("office_bookcase", (10.6, OFFICE[3], AF), facing="s", width=1.4, height=2.2, depth=0.34, shelves=5, wood=WOOD,
               ornaments=("brass",))
    K.armchair("office_armchair", (10.6, -47.9, AF), facing="w", width=0.82, depth=0.78, fabric=LEATHER, wood=WOOD)
    with laptop_only():
        K.side_table("office_side_table", (10.75, -46.95, AF), size=(0.45, 0.45), wood=WOOD)
        K.coat_stand("office_coat_stand", (6.55, -50.55, AF), wood=WOOD)
    K.painting("office_map", (OFFICE[0], -48.6, az(2.0)), facing="e", width=1.3, height=0.9, subject="paintingLandscape", frame_mat=WOOD)
    K.painting("office_portrait", (8.6, OFFICE[1], az(2.1)), facing="n", width=0.6, height=0.8, subject="paintingPortrait", frame_mat="brass",
               tier_level="laptop")
    office_bulb = K.pendant_lamp("office_pendant", (8.9, -48.0, az(H_ARCH)), drop=1.3, rose=PLASTER)
    # ---------------------------------------------------------------- entry hall
    P.bench("entry_bench_w", (-4.3, ENTRY[3] - 0.32, AF), facing="s", length=1.8, slats=WOOD, ends=WOOD)
    P.bench("entry_bench_e", (4.3, ENTRY[3] - 0.32, AF), facing="s", length=1.8, slats=WOOD, ends=WOOD)
    K.radiator("entry_radiator_w", (ENTRY[0], -57.35, AF), facing="e", sections=10, height=0.75, iron=IRON)
    K.radiator("entry_radiator_e", (ENTRY[2], -57.35, AF), facing="w", sections=10, height=0.75, iron=IRON)
    with laptop_only():
        K.coat_stand("entry_coat_stand", (-1.9, -58.55, AF), wood=WOOD)
        K.potted_plant("entry_palm", (1.9, -58.5, AF), scale=1.3, pot=STONE, leaf=LEAF_C)
    K.painting("entry_pic_w", (-3.0, ENTRY[3], az(2.2)), facing="s", width=1.0, height=0.7, subject="paintingSeascape", frame_mat=WOOD,
               tier_level="laptop")
    K.painting("entry_pic_e", (3.0, ENTRY[3], az(2.2)), facing="s", width=1.0, height=0.7, subject="paintingLandscape", frame_mat=WOOD,
               tier_level="laptop")
    K.rug("entry_mat", -1.0, -58.9, 1.0, -57.2, AF, tint=RUG[1], border=RUG[1])
    entry_bulbs = [K.pendant_lamp(f"entry_pendant_{i}", (x, -57.3, az(H_ARCH)), drop=1.2, rose=PLASTER) for i, x in enumerate((-3.0, 3.0))]

    # lights: the archive is lit like a working reading room (bright pendants, warm desk lamps)
    for i, b in enumerate(read_bulbs):
        light(f"read_pendant_{i}", b, [Z2A, Z2B] if i in (0, 1) else [Z2A], 5.5, 8.0, WARM["globe"])
    light("curator_lamp", lamp_desk, [Z2A], 2.5, 4.5, WARM["green"], min_tier="laptop")
    light("telegraph_lightbox", (ex0 + 0.65, (ey0 + ey1) / 2 + 0.3, AF + 1.3), [Z2A], 2.0, 4.0, "ffd8a0", min_tier="laptop")
    for i, b in enumerate(stack_bulbs):
        light(f"stacks_pendant_{i}", b, [Z2A], 5.0, 7.5, WARM["globe"])
    light("office_pendant", office_bulb, [Z2A, Z2B], 5.0, 7.5, WARM["globe"])
    for i, b in enumerate(entry_bulbs):
        light(f"entry_pendant_{i}", b, [Z2A], 4.5, 7.0, WARM["globe"])
    spot("read_east_windows", (16.0, -53.4, AF + 7.0), (0.0, -52.0, AF), [Z2A], intensity=140.0, distance=26.0, angle=0.45, color="e6ecf2")
    spot("stacks_west_windows", (-24.0, -49.0, AF + 7.0), (-9.5, -49.5, AF), [Z2A], intensity=120.0, distance=24.0, angle=0.4,
         color="e6ecf2", shadow=False)

with part("archive_ext"):
    light("porch_lantern", porch_lamp, [Z2A], 4.0, 7.0, WARM["street"], pool=True)
    light("stoop_lamp", stoop_lamp, [Z2B, Z2A], 4.0, 7.0, WARM["bulb"], pool=True)

# ================================================================== front: lawn, walks, post road and the barracks across it
FRONT_S = -72.0            # kerb line
with part("archive_ext"):
    K.bevel_box("front_lawn", (-90.5, -70.2, GR - 0.3), (90.5, -52.15, GR), GRASS, bevel=0.0, segments=1)
    K.bevel_box("far_lawn", (-90.5, -120.0, GR - 0.3), (90.5, -82.6, GR), GRASS, bevel=0.0, segments=1)
    K.bevel_box("front_lawn_e", (EXT_E_C - 0.02, -52.15, GR - 0.3), (90.5, -50.15, GR), GRASS, bevel=0.0, segments=1)
    # front walk from the porch steps to the sidewalk, the sidewalk, kerb, road and far sidewalk
    K.bevel_box("front_walk", (-1.3, -70.2, GR), (1.3, EXT_S - 3.2, GR + 0.02), STONE, bevel=0.0, segments=1)
    K.bevel_box("sidewalk", (-89.5, FRONT_S, GR - 0.3), (89.5, -70.2, GR + 0.02), STONE, bevel=0.0, segments=1)
    K.bevel_box("kerb", (-89.5, FRONT_S - 0.15, GR - 0.16), (89.5, FRONT_S, GR + 0.02), STONE, bevel=0.0, segments=1)
    K.bevel_box("road", (-89.5, -80.0, GR - 0.46), (89.5, FRONT_S - 0.15, GR - 0.14), "asphalt", bevel=0.0, segments=1)
    K.bevel_box("far_kerb", (-89.5, -80.15, GR - 0.16), (89.5, -80.0, GR + 0.02), STONE, bevel=0.0, segments=1)
    K.bevel_box("far_sidewalk", (-89.5, -82.6, GR - 0.3), (89.5, -80.15, GR + 0.02), STONE, bevel=0.0, segments=1)
    # walkable front grounds (garden walls close them from the trail side)
    K.nav_box("front_lawn", -20.0, FRONT_S, 20.0, EXT_S, GR)
    K.nav_box("front_side_w", -20.0, EXT_S, EXT_W_C, EXT_S_ST, GR)
    K.nav_box("front_side_w2", -20.0, EXT_S_ST, EXT_W_ST, -52.15, GR)
    K.nav_box("front_side_e", EXT_E_C, EXT_S, 20.0, EXT_S_OF, GR)
    K.nav_box("front_side_e2", EXT_E_OF, EXT_S_OF, 20.0, -50.15, GR)
    # two-tone lawn (docs/11 B7-9, Laptop and Ultra: laid 1.2 cm over the flat ground, which Mobile keeps). Rectangles skirt the
    # building footprint; O.paint() writes the greens at the end of the script
    for nm, (lx0, ly0, lx1, ly1) in (("w", (-30.0, -70.2, -13.0, -52.15)), ("wm", (-13.0, -70.2, -6.1, -56.0)), ("c", (-6.1, -70.2, 6.1, -63.0)),
                                     ("em", (6.1, -70.2, 13.0, -52.15)), ("e", (13.0, -70.2, 30.0, -52.15))):
        O.lawn(f"front_lawn_tone_{nm}", lx0, ly0, lx1, ly1, z=GR, cell=2.0, material=GRASS)
    O.grass_tufts("front_tufts", [[(0.0, -70.2), (0.0, -62.4)], [(-9.0, -69.0), (-26.0, -60.0)], [(9.0, -69.0), (26.0, -60.0)]], count=90, reach=7.0, material=CARD_E,
                  z=GR, avoid=[(-3.6, -68.0, 3.6, -63.6), (-1.6, -70.4, 1.6, -62.0)], inside=(-30.0, -70.0, 30.0, -52.2))
    # bollards and a low chain along the kerb, gap at the shuttle stop
    for i in range(-10, 11):
        x = i * 2.0
        K.lathe_prop(f"bollard_{i + 10}", [(0.0, -0.02), (0.09, -0.02), (0.09, 0.62), (0.06, 0.7), (0.0, 0.72)], (x, FRONT_S + 0.35, GR), RAIL,
                     segments=6)
    for i in range(-10, 10):
        x0 = i * 2.0
        with laptop_only():
            for k in range(6):
                a = x0 + 0.25 + k * 0.3
                dz = 0.12 * math.sin(math.pi * (k + 0.5) / 6)
                K.bevel_box(f"chain_{i + 10}_{k}", (a - 0.12, FRONT_S + 0.34, GR + 0.55 - dz), (a + 0.12, FRONT_S + 0.36, GR + 0.57 - dz), RAIL,
                            bevel=0.0, segments=1)
    K.col_box("kerb_chain", -20.0, FRONT_S + 0.2, GR, 20.0, FRONT_S + 0.5, GR + 1.0)
    # garden walls with locked iron gates close the front grounds from the trail behind the building
    P.brick_wall("garden_wall_w", (-20.4, -52.0), (-14.4, -52.0), GR, brick=BRICK, cap=STONE)
    P.iron_gate("garden_gate_w", (-14.4, -52.0), (-12.56, -52.0), GR, iron=RAIL, plate=TRIM)
    P.brick_wall("garden_wall_e", (13.6, -50.0), (20.4, -50.0), GR, brick=BRICK, cap=STONE)
    P.iron_gate("garden_gate_e", (11.76, -50.0), (13.6, -50.0), GR, iron=RAIL, plate=TRIM)
    # side boundaries of the front grounds: clipped hedges with cypress behind
    for nm, x in (("w", -20.6), ("e", 20.6)):
        O.hedge(f"front_hedge_{nm}", (x - 0.5, FRONT_S + 0.6, GR - 0.05), (x + 0.5, -50.4, GR + 1.6), leaf=LEAF_C, card=CARD_C, station=1.2)
    # two display cannons flanking the walk, the flagstaff lawn lamps, the shuttle stop
    P.cannon("cannon_w", (-3.6, -66.0, GR), facing="s", iron=IRON, carriage=RAIL)
    P.cannon("cannon_e", (3.6, -66.0, GR), facing="s", iron=IRON, carriage=RAIL)
    for i, x in enumerate((-1.6, 1.6)):
        K.bevel_box(f"cannon_plinth_{i}", (x * 2.25 - 0.55, -67.4, GR), (x * 2.25 + 0.55, -64.6, GR + 0.05), STONE, bevel=0.01, segments=1)
    front_lamps = [K.street_lamp(f"front_lamp_{i}", (x, -70.7, GR + 0.02), iron=RAIL) for i, x in enumerate((-12.0, -2.2, 8.5))]
    P.shuttle_stop("shuttle_stop", (6.0, -70.9, GR + 0.02), facing="n", plate=("paintedTimber", "2e4a5a"), plate_b=TRIM,
                   bench_slats=WOOD)

with part("front"):
    # trees on the front grounds (shade and silhouettes over the walls), shrubs under the windows
    cypress("front_cypress_w", (-16.5, -62.0, GR), 10.0, 4.6, 60.0)
    cypress("front_cypress_e", (16.0, -64.5, GR), 9.5, 4.4, 70.0)
    eucalyptus("front_euc_w", (-17.5, -55.5, GR - 0.15), 17.0, 3.4)
    eucalyptus("front_euc_e", (17.5, -54.5, GR - 0.15), 15.5, 3.2)
    for i, (x, y) in enumerate(((-4.6, -59.7), (-3.4, -59.7), (3.4, -59.7), (4.6, -59.7), (-6.6, -57.6), (6.6, -57.6), (-10.0, -56.1),
                                (9.0, -51.7))):
        shrub(f"front_shrub_{i}", (x, y, GR), radius=0.55, height=0.9)
    # west strip beside the stacks (seen from the stacks windows), shrubs and a tree
    cypress("strip_cypress", (-16.8, -48.5, GR), 9.0, 4.0, 40.0, collide=False)
    for i, y in enumerate((-50.5, -47.6, -45.6)):
        shrub(f"strip_shrub_{i}", (-13.6, y, GR), radius=0.7, height=1.1)

with part("archive_ext"):
    # across the road: three brick barracks with long porches, street trees between them
    for i, (x0, x1, lit) in enumerate(((-46.0, -16.0, 0.35), (-12.0, 14.0, 0.45), (18.0, 48.0, 0.3))):
        P.post_building(f"barracks_{i}", x0, x1, -86.0, "n", GR, depth=12.0, eave=7.2, body=BRICK, trim=TRIM, roof=ROOF, lit_ratio=lit, bays=7,
                        stone=STONE)

with part("front"):
    for i, x in enumerate((-14.0, 16.0, -52.0, 54.0)):
        far_tree(f"road_euc_{i}", (x, -83.0, GR), "eucalyptus", 16.0 + (i % 2) * 2.0)
    for i, (x, y) in enumerate(((-30.0, -64.0), (-40.0, -58.0), (32.0, -62.0), (44.0, -56.0), (-28.0, -98.0), (30.0, -100.0))):
        far_tree(f"front_far_cypress_{i}", (x, y, GR), "cypress", 10.0 + (i % 3), 4.6, 50.0 + i * 7)
    for i, b in enumerate(front_lamps):
        light(f"front_lamp_{i}", b, [Z2A], 5.0, 10.0, WARM["street"], pool=True)
    spot("front_sky", (-14.0, -78.0, GR + 22.0), (0.0, -62.0, GR), [Z2A], intensity=900.0, distance=45.0, angle=0.6, color="e8ecf0",
         shadow=False)

# ================================================================== woods: the trail from the archive to the battery
WX0, WX1 = -11.5, 15.0
APRON_N = -8.5
# Leaf-spray knobs for the `post` chunk: its Laptop triangles are zone 2a's shadow pass (95k cap, see the notes)
TRAIL_CARDS = 1.0          # density of the leaf sprays on the trail band trees
FAR_CARDS = False          # leaf sprays on the backdrop woodland beyond the boundary walls
WALL_SHRUB_CARDS = True    # leaf sprays on the shrub masses outside the boundary walls
with part("woods"):
    # ground around (never through) the battery: the bunker, landing and stair tunnel lie below grade inside it
    for nm, (x0, y0, x1, y1) in (("s", (-90.0, -50.15, 90.0, -8.5)), ("w", (-90.0, -8.5, -5.0, 12.4)), ("e", (24.6, -8.5, 90.0, 12.4)),
                                 ("n", (-5.0, 6.1, 24.6, 12.4))):
        K.bevel_box(f"ground_{nm}", (x0, y0, GR - 0.3), (x1, y1, GR), GRASS, bevel=0.0, segments=1)
    K.bevel_box("woods_ground_w", (-90.0, -52.15, GR - 0.3), (EXT_W_ST + 0.02, -50.15, GR), GRASS, bevel=0.0, segments=1)
    K.nav_box("woods", WX0, EXT_N, WX1, APRON_N, GR)
    K.nav_box("woods_side_e", EXT_E_OF + 0.08, -49.85, WX1, EXT_N, GR)
    K.col_box("berm_foot", WX0 - 0.45, APRON_N, GR, -5.0, APRON_N + 2.5, GR + 2.6)
    g = K.Geo()
    TRAIL = [(3.35, -42.5), (2.4, -39.5), (-1.6, -35.6), (-5.8, -31.0), (-6.1, -26.0), (-3.0, -21.0), (0.0, -17.4), (0.0, -13.2)]
    P.path_strip(g, TRAIL, 2.0, GR + 0.02, GRAVEL, thickness=0.05)
    P.path_strip(g, [(-1.6, -35.6), (4.0, -34.2), (8.6, -32.4)], 1.6, GR + 0.02, GRAVEL, thickness=0.05)
    # clearing at the end of the branch path
    g.slab([(8.6 + 2.2 * math.cos(math.pi / 8 + k * math.pi / 4), -31.8 + 2.2 * math.sin(math.pi / 8 + k * math.pi / 4), GR + 0.02)
            for k in range(8)], 0.05, GRAVEL, normal_hint=(0, 0, 1))
    g.build("trail_gravel")
    # two-tone lawn between the boundary walls (Laptop and Ultra) with the trail worn into it, and tufts along the paths
    O.lawn("woods_lawn_tone", WX0, EXT_N + 0.1, WX1, APRON_N - 4.1, z=GR, cell=2.5, paths=[TRAIL], path_width=2.4, material=GRASS)
    with part("flora"):
        O.grass_tufts("trail_tufts", [TRAIL, [(-1.6, -35.6), (4.0, -34.2), (8.6, -32.4)]], count=130, reach=6.0, z=GR, material=CARD_E,
                      inside=(WX0, EXT_N + 0.2, WX1, APRON_N - 4.2))
    # the battery apron: an old concrete service slab along the battery's rear wall
    K.bevel_box("apron_slab", (-8.0, -12.6, GR - 0.1), (14.6, APRON_N, GR + 0.03), STONE, bevel=0.0, segments=1)
    # boundary walls (dry stone, 0.85 m) with shrub masses outside them
    for nm, (x0, x1, y0, y1) in (("w", (WX0 - 0.45, WX0, EXT_N + 0.05, APRON_N)), ("e", (WX1, WX1 + 0.45, -49.85, APRON_N - 0.0))):
        K.bevel_box(f"stone_wall_{nm}", (x0, y0, GR - 0.05), (x1, y1, GR + 0.85), ROCK, bevel=0.06, segments=1, collide=True)
        side = -1 if nm == "w" else 1
        xs = x0 - 1.0 if nm == "w" else x1 + 1.0
        n = int((y1 - y0) / 3.2)
        for k in range(n):
            with part("flora"):
                shrub(f"wall_shrub_{nm}_{k}", (xs + side * 0.2 * (k % 2), y0 + 1.6 + k * 3.2, GR), radius=1.1 + 0.2 * (k % 3),
                      height=1.6 + 0.3 * (k % 2), cards=WALL_SHRUB_CARDS)
    # cypress band across the middle (hides the battery from the archive) and specimen trees
    CYP = [(2.5, -27.0, 10.0, 4.6, 35), (6.0, -24.2, 9.0, 4.0, 50), (-0.6, -24.8, 8.5, 3.8, 20), (9.8, -26.2, 11.0, 5.0, 60),
           (12.6, -20.5, 10.0, 4.4, 45), (-9.2, -37.0, 10.0, 4.5, 30), (-9.0, -28.0, 11.0, 5.0, 25), (-9.4, -18.5, 9.0, 4.0, 40),
           (12.6, -40.0, 9.0, 4.0, 55), (12.8, -14.5, 9.5, 4.2, 35), (-8.6, -11.8, 9.0, 4.0, 30), (5.6, -16.8, 8.0, 3.6, 50)]
    for i, (x, y, h, s, lean) in enumerate(CYP):
        with part("flora"):
            cypress(f"cypress_{i}", (x, y, GR), h, s, lean, density=TRAIL_CARDS)
    EUC = [(-7.0, -33.4, 17.0), (-4.1, -38.6, 15.5), (-10.0, -24.0, 18.0), (-6.4, -15.6, 16.0), (-3.6, -14.4, 14.5), (8.2, -17.6, 16.5),
           (10.6, -35.6, 17.5), (5.6, -37.2, 15.0), (-2.4, -30.2, 16.0)]
    for i, (x, y, h) in enumerate(EUC):
        with part("flora"):
            eucalyptus(f"eucalyptus_{i}", (x, y, GR), h, 3.0 + 0.1 * (i % 4), density=TRAIL_CARDS)
    for i, (x, y, r) in enumerate(((1.6, -37.6, 0.7), (-3.9, -27.6, 0.8), (-4.2, -18.6, 0.6), (2.0, -15.0, 0.7), (6.8, -31.0, 0.6),
                                   (-7.6, -22.2, 0.9), (4.8, -41.2, 0.6), (-1.2, -41.0, 0.7), (11.0, -29.6, 0.8))):
        with part("flora"):
            shrub(f"trail_shrub_{i}", (x, y, GR), radius=r, height=r * 1.3)
    for i, (x, y, s) in enumerate(((-4.4, -29.4, (1.4, 1.0, 0.7)), (3.2, -19.8, (1.0, 0.8, 0.5)), (10.8, -33.6, (1.2, 0.9, 0.6)),
                                   (-1.4, -39.0, (0.8, 0.7, 0.45)))):
        O.boulder(f"trail_boulder_{i}", (x, y, GR - 0.1), size=s, material=ROCK, collide=False)
        K.col_box(f"trail_boulder_{i}", x - s[0] * 0.4, y - s[1] * 0.4, GR, x + s[0] * 0.4, y + s[1] * 0.4, GR + s[2])
    # benches, interpretive panel, trail lamps
    P.bench("trail_bench_w", (-8.1, -28.6, GR), facing="e", length=1.8, slats=WOOD, ends=IRON)
    P.bench("clearing_bench_1", (10.4, -30.2, GR), facing=131.6, length=1.6, slats=WOOD, ends=IRON)
    P.bench("clearing_bench_2", (7.0, -30.0, GR), facing=-138.4, length=1.6, slats=WOOD, ends=IRON)
    P.sign_panel("trail_panel", (9.6, -33.6, GR), facing=39.8, width=1.2, height=0.8, face="paintingLandscape",
                 frame=RAIL)
    trail_lamps = [K.street_lamp(f"trail_lamp_{i}", (x, y, GR), iron=RAIL) for i, (x, y) in enumerate(((4.7, -40.6), (-3.9, -32.8), (-4.6, -23.6),
                                                                                             (1.6, -15.6)))]
    for i, b in enumerate(trail_lamps):
        light(f"trail_lamp_{i}", b, [Z2B], 5.0, 10.0, WARM["street"], pool=(GR + 0.02, None))
    # distant woodland beyond the boundary walls and beside the battery (no collision)
    FAR = [(-18.0, -40.0), (-22.0, -30.0), (-17.0, -20.0), (-24.0, -12.0), (-19.0, -4.0), (22.0, -40.0), (19.0, -30.0), (24.0, -22.0),
           (20.0, -12.0), (30.0, -32.0), (-30.0, -26.0), (-34.0, -42.0), (36.0, -44.0), (-40.0, -8.0), (42.0, -10.0)]
    for i, (x, y) in enumerate(FAR):
        with part("flora"):
            kind = "eucalyptus" if i % 3 == 1 else "cypress"
            if x < WX0 - 18.0 or x > WX1 + 12.0:       # S3 impostor: a backdrop tree well past the boundary walls
                far_tree(f"far_{kind[:3]}_{i}", (x, y, GR), kind, 17.0 + (i % 4) if kind == "eucalyptus" else 10.0 + (i % 3),
                         None if kind == "eucalyptus" else 4.8, None if kind == "eucalyptus" else 30.0 + 9 * i)
            elif kind == "eucalyptus":
                eucalyptus(f"far_euc_{i}", (x, y, GR), 17.0 + (i % 4), 3.4, collide=False, cards=FAR_CARDS, density=0.5)
            else:
                cypress(f"far_cypress_{i}", (x, y, GR), 10.0 + (i % 3), 4.8, 30.0 + 9 * i, collide=False, cards=FAR_CARDS, density=0.5)
    spot("woods_sky", (-16.0, -42.0, GR + 26.0), (0.0, -28.0, GR), [Z2B], intensity=1100.0, distance=50.0, angle=0.6, color="e8ecf0",
         shadow=False)

# ================================================================== battery (zone 2b deck; legacy origin = main gun pedestal)
TRV_X0, TRV_X1 = 4.9, 12.5         # magazine traverse between the two emplacements
PAR_Y0, PAR_Y1 = 4.25, 5.15        # seaward parapet
DECK_Y0 = APRON_N                  # rear edge of the deck (loading walkway)
EMP1_X1 = 24.0
VEST = (5.02, 0.45, 6.8, 1.95)     # vestibule behind the map rack (zone 2c), 1.5 m wide
with part("battery"):
    # body of the battery: one concrete mass whose top is the deck
    # (split around the stair tunnel: a body face at deck level must not cross the tunnel where it rises above the deck)
    for nm, (x0, y0, x1, y1) in (("w", (-5.0, DECK_Y0, VEST[2] - T, PAR_Y1)), ("s", (VEST[2] - T, DECK_Y0, TRV_X1, VEST[1] - T)),
                                 ("n", (VEST[2] - T, VEST[3] + T, TRV_X1, PAR_Y1))):
        K.bevel_box(f"battery_body_{nm}", (x0, y0, GR - 0.1), (x1, y1, DK), CONC, bevel=0.0, segments=1)
    K.bevel_box("battery_deck_e", (TRV_X1, DECK_Y0, DK - 0.3), (EMP1_X1, PAR_Y1, DK), CONC, bevel=0.0, segments=1)
    K.bevel_box("battery_rear_e", (TRV_X1, DECK_Y0, GR - 0.1), (EMP1_X1, DECK_Y0 + 0.3, DK - 0.3), CONC, bevel=0.0, segments=1)
    K.nav_box("deck_west", -5.0, DECK_Y0, TRV_X0, PAR_Y0, DK)
    K.nav_box("deck_walk", TRV_X0, DECK_Y0, TRV_X1, -6.2, DK)
    K.nav_box("deck_east", TRV_X1, DECK_Y0, EMP1_X1, PAR_Y0, DK)
    K.col_box("battery_rear", -5.0, DECK_Y0, GR - 0.1, EMP1_X1, DECK_Y0 + 1.6, DK - 0.4)
    K.col_box("battery_west", -5.0, DECK_Y0 + 1.6, GR - 0.1, TRV_X0, PAR_Y1, DK - 0.4)
    # parapets: vertical inner face 1.1 m high, sloping top falling seaward
    for nm, (x0, x1) in (("w", (-5.0, TRV_X0)), ("e", (TRV_X1, EMP1_X1))):
        g = K.Geo()
        g.prism([(PAR_Y0, DK - 0.02), (PAR_Y0, DK + 1.1), (PAR_Y0 + 0.12, DK + 1.14), (PAR_Y1, DK + 0.98), (PAR_Y1 + 0.25, DK + 0.7),
                 (PAR_Y1 + 0.25, DK - 0.02)], (x0, 0, 0), (0, 1, 0), (0, 0, 1), (x1 - x0, 0, 0), CONC)
        g.build(f"parapet_{nm}")
        K.col_box(f"parapet_{nm}", x0, PAR_Y0, DK - 0.3, x1, PAR_Y1, DK + 1.1)
    # east end wall of the battery
    K.bevel_box("east_end_wall", (EMP1_X1, DECK_Y0, GR - 0.1), (EMP1_X1 + 0.6, PAR_Y1 + 0.25, DK + 1.1), CONC, bevel=0.02, segments=1,
                collide=True)
    # traverse: south block, north block, top block over the vestibule; coping
    TZ1 = DK + 3.0
    K.bevel_box("traverse_s", (TRV_X0, -6.2, DK - 0.05), (TRV_X1, VEST[1] - T, TZ1), CONC, bevel=0.0, segments=1)
    K.bevel_box("traverse_n", (TRV_X0, VEST[3] + T, DK - 0.05), (TRV_X1, PAR_Y1, TZ1), CONC, bevel=0.0, segments=1)
    K.bevel_box("traverse_top", (TRV_X0, VEST[1] - T, DK + 2.65), (TRV_X1, VEST[3] + T, TZ1), CONC, bevel=0.0, segments=1)
    K.col_box("traverse_s", TRV_X0, -6.2, DK - 0.3, TRV_X1, VEST[1] - T, TZ1)
    K.col_box("traverse_n", TRV_X0, VEST[3] + T, DK - 0.3, TRV_X1, PAR_Y1, TZ1)
    K.bevel_box("traverse_coping", (TRV_X0 - 0.06, -6.26, TZ1), (TRV_X1 + 0.06, PAR_Y1, TZ1 + 0.12), CONC, bevel=0.02, segments=1)
    # vestibule behind the rack (zone 2c): concrete room; its west face is the traverse face with the rack doorway
    K.room("vestibule", *VEST, DK, 2.5, floor_mat=CONC, wall_mat=CONC, ceil_mat=CONC, walls=("s", "n"), skirting=False, crown=False,
           trim_mat=IRON)
    rack_op = K.opening("w", 0.0, VEST[3] - VEST[1], 2.3)
    d = K._wall_defs(*VEST, DK, T)["w"]
    rack_op.M = K._axes_frame(d["base"], d["A"], d["N"])
    rack_op.t = T
    rack_op.room = "vestibule"
    K.bevel_box("rack_lintel", (TRV_X0, VEST[1] - T, DK + 2.38), (VEST[0], VEST[3] + T, DK + 2.65), CONC, bevel=0.0, segments=1)
    K.nav_box("vestibule_door", TRV_X0, VEST[1], VEST[0], VEST[3], DK)
    # steel door frame around the doorway
    g = K.Geo()
    for (y0, y1, z0, z1) in ((VEST[1] - 0.06, VEST[1] + 0.02, DK, DK + 2.38), (VEST[3] - 0.02, VEST[3] + 0.06, DK, DK + 2.38),
                             (VEST[1] - 0.06, VEST[3] + 0.06, DK + 2.3, DK + 2.38)):
        g.box((TRV_X0 - 0.02, y0, z0), (TRV_X0 + 0.14, y1, z1), IRON)
    g.build("rack_doorframe")
    P.map_rack_door("bunker_map_rack", rack_op, Z2B, Z2C, "hotspot_2b_transition_plotting_bunker", slide=1.75,
                    frame=IRON, board=PAPER, land=LAND, grid=IRON)
    # overhead runner rail for the rack
    RAIL_Z = DK + 2.3 + 0.2 + 0.21
    K.bevel_box("rack_rail", (TRV_X0 - 0.11, VEST[1] - 0.3, RAIL_Z), (TRV_X0 - 0.03, VEST[3] + 1.95, RAIL_Z + 0.1), IRON, bevel=0.0, segments=1)
    for i, y in enumerate((VEST[1] - 0.25, VEST[3] + 0.4, VEST[3] + 1.9)):
        K.bevel_box(f"rack_rail_bracket_{i}", (TRV_X0 - 0.11, y - 0.04, RAIL_Z + 0.1), (TRV_X0, y + 0.04, RAIL_Z + 0.18), IRON, bevel=0.0,
                    segments=1)
    vest_lamp = P.bulkhead_light("vestibule_lamp", (VEST[2] - 0.6, VEST[3], DK + 2.05), facing="s")
    # gun emplacements: the legacy main emplacement at the origin, the east one beyond the traverse
    P.gun_emplacement("emplacement_main", (0.0, 0.0), DK, ring_r=2.7, ped_r=0.82, ped_h=0.68, conc=CONC, iron=IRON, rust=RUST)
    P.gun_emplacement("emplacement_east", (18.2, -0.6), DK, ring_r=2.9, ped_r=1.0, ped_h=0.6, conc=CONC, iron=IRON, rust=RUST)
    P.carriage_remnant("carriage_remnant", (18.2, -0.6), DK, ped_h=0.6, rust=RUST, iron=IRON, collide=True)
    P.iron_door_static("ammo_door_w", (TRV_X0, -3.6, DK + 0.02), facing="w", width=1.0, height=1.6, steel=RUST, frame=IRON)
    P.iron_door_static("ammo_door_e", (TRV_X1, -1.2, DK + 0.02), facing="e", width=1.0, height=1.6, steel=RUST, frame=IRON)
    P.iron_door_static("ammo_door_e2", (TRV_X1, 2.8, DK + 0.02), facing="e", width=1.0, height=1.6, steel=RUST, frame=IRON)
    # azimuth plaque on the parapet, the foghorn reference post and the resonator gauge cradle (legacy positions)
    ax, ay = LF(Z2B, -0.45, -4.15)
    g = K.Geo()
    g.box((ax - 0.42, PAR_Y0 - 0.02, DK + 0.86), (ax + 0.42, PAR_Y0 + 0.22, DK + 1.12), CONC, bevel=0.01)
    g.box((ax - 0.36, PAR_Y0 + 0.04, DK + 1.11), (ax + 0.36, PAR_Y0 + 0.21, DK + 1.17), CONC, bevel=0.008)
    Ma = P._tr(ax, PAR_Y0 + 0.1, DK + 1.18) @ P._rx(math.radians(26))
    g.add(K._p_box(-0.34, -0.12, 0.0, 0.34, 0.12, 0.025), "brass", Ma)
    g.build("azimuth_plaque")
    with laptop_only():
        gt = K.Geo()
        for k in range(5):
            tx = -0.25 + k * 0.125
            gt.add(K._p_box(tx - 0.005, -0.07, 0.022, tx + 0.005, 0.07, 0.035), IRON, Ma)
        gt.build("azimuth_ticks")
    fx_, fy_ = LF(Z2B, -1.25, -4.1)
    K.lathe_prop("foghorn_reference_post", [(0.0, 0.0), (0.09, 0.0), (0.09, 0.04), (0.035, 0.06), (0.03, 0.22), (0.09, 0.24), (0.09, 0.27),
                                            (0.0, 0.28)], (fx_, PAR_Y0 + 0.14, DK + 1.1), "brass", segments=10)
    gx_, gy_ = LF(Z2B, 0.55, -4.05)
    g = K.Geo()
    g.box((gx_ - 0.2, PAR_Y0 + 0.04, DK + 1.1), (gx_ + 0.2, PAR_Y0 + 0.3, DK + 1.14), IRON)
    for sx in (-1, 1):
        g.box((gx_ + sx * 0.14 - 0.015, PAR_Y0 + 0.08, DK + 1.14), (gx_ + sx * 0.14 + 0.015, PAR_Y0 + 0.26, DK + 1.22), IRON)
    g.add(K._p_lathe([(0.0, -0.18), (0.06, -0.18), (0.1, -0.12), (0.1, 0.1), (0.04, 0.16), (0.04, 0.2), (0.0, 0.2)], segments=10), "brass",
          P._tr(gx_, PAR_Y0 + 0.17, DK + 1.26) @ P._ry(math.pi / 2))
    # weather hood over the gauge (roof, two cheeks, back), in the cradle's iron so it adds no Mobile draw
    g.box((gx_ - 0.24, PAR_Y0 + 0.05, DK + 1.4475), (gx_ + 0.24, PAR_Y0 + 0.33, DK + 1.4725), IRON)
    for sx in (-1, 1):
        g.box((gx_ + sx * 0.23 - 0.01, PAR_Y0 + 0.05, DK + 1.13), (gx_ + sx * 0.23 + 0.01, PAR_Y0 + 0.33, DK + 1.45), IRON)
    g.box((gx_ - 0.225, PAR_Y0 + 0.31, DK + 1.13), (gx_ + 0.225, PAR_Y0 + 0.33, DK + 1.45), IRON)
    g.build("resonator_cradle")
    # the eucalyptus windbreak berm on the west, with the chained coastal trailhead at its north end
    K.bevel_box("berm_wall", (-5.32, DECK_Y0, DK - 0.1), (-5.0, 2.85, DK + 0.72), CONC, bevel=0.02, segments=1)
    K.col_box("berm", -9.0, DECK_Y0, GR, -5.0, 2.85, DK + 2.6)
    K.col_box("berm_north", -9.0, 4.15, GR, -5.0, PAR_Y1, DK + 2.6)
    g = K.Geo()
    BERM = [[(-14.0, y, GR - 0.1), (-9.5, y, DK + 1.2), (-6.6, y, DK + 1.55), (-5.3, y, DK + 0.7)] for y in (DECK_Y0 - 1.5, -4.0, 0.5, 2.7)]
    P.surface(g, BERM, GRASS)
    BERM_N = [[(-14.0, y, GR - 0.1), (-9.5, y, DK + 1.0), (-6.6, y, DK + 1.2), (-5.3, y, DK + 0.6)] for y in (4.15, 6.0, 10.0)]
    P.surface(g, BERM_N, GRASS)
    # Return the exposed turf edges down to the glacis on both sides of the trail cut.
    for ridge in (BERM, BERM_N):
        for end in (ridge[0], ridge[-1]):
            foot = [(x, y, GR - 0.12) for x, y, z in end]
            P.surface(g, [end, foot], ROCK, flip=end == ridge[0])
        edge = [row[-1] for row in ridge]
        toe = [(x + 0.28, y, GR - 0.12) for x, y, z in edge]
        P.surface(g, [edge, toe], ROCK, flip=True)
    g.build("berm_slope")
    # trail steps descending west through the gap, closed by a chained pipe gate and a sign
    g = K.Geo()
    for k in range(6):
        x0 = -5.3 - k * 0.42
        z = DK - 0.16 * (k + 1)
        g.box((x0 - 0.42, 2.85, z - 0.3), (x0, 4.15, z), CONC)
    g.slab([(-5.3, 2.85, DK + 0.6), (-5.3, 2.85, DK - 0.02), (-7.9, 2.85, DK - 1.02), (-7.9, 2.85, DK + 0.2)], 0.25, CONC, normal_hint=(0, 1, 0))
    g.slab([(-5.3, 4.15, DK + 0.6), (-7.9, 4.15, DK + 0.2), (-7.9, 4.15, DK - 1.02), (-5.3, 4.15, DK - 0.02)], 0.25, CONC, normal_hint=(0, -1, 0))
    g.build("trail_steps")
    P.trail_gate("trailhead_gate", (-5.15, 2.85), (-5.15, 4.15), DK, pipe=RAIL, sign=WOOD)
    tx_, ty_ = LF(Z2B, -4.25, -3.85)
    g = K.Geo()
    g.box((-4.98, 3.95, DK), (-4.90, 4.03, DK + 1.48), WOOD)
    g.box((-4.92, 3.95, DK + 1.15), (-4.86, 4.03, DK + 1.25), WOOD)
    Ms = P._tr(-4.86, 3.91, DK + 1.2) @ P._ry(math.radians(-12))
    g.add(K._p_box(-0.02, -0.29, -0.25, 0.02, 0.29, 0.25), WOOD, Ms)
    g.add(K._p_box(0.02, -0.25, -0.21, 0.03, 0.25, 0.21), PAPER, Ms)
    g.build("trailhead_sign")
    K.col_box("trailhead_sign", -5.0, 3.6, DK, -4.8, 4.22, DK + 1.6)
    for i, (x, y, h) in enumerate(((-7.2, -5.6, 16.0), (-8.0, -1.4, 18.0), (-6.9, 1.6, 15.0), (-10.5, -3.5, 17.0), (-11.0, 3.0, 16.5),
                                   (-9.0, 6.5, 15.5))):
        eucalyptus(f"berm_euc_{i}", (x, y, DK + 1.0 if x > -9.5 else DK), h, 3.2, collide=False)
    for i, (x, y) in enumerate(((-6.0, -7.0), (-6.2, -2.6), (-6.0, 0.4), (-6.3, 2.2))):
        shrub(f"berm_shrub_{i}", (x, y, DK + 1.2), radius=0.7, height=0.9)
    # east embankment beyond the end wall
    g = K.Geo()
    EMB = [[(EMP1_X1 + 0.6, y, DK + 0.9), (EMP1_X1 + 3.0, y, DK + 0.6), (EMP1_X1 + 9.0, y, GR - 0.1)] for y in (DECK_Y0 - 1.0, -2.0, 4.0, 8.0)]
    P.surface(g, EMB, GRASS)
    g.build("east_embankment")
    # battery stair from the apron to the loading walkway, with concrete cheeks
    K.stairs("battery_stair", start=(0.0, DECK_Y0 - 15 * 0.3, GR), direction="n", rise=RISE, run=0.3, width=1.6, steps=15, mat=CONC,
             riser_mat=CONC, open_side=None)
    for nm, x0 in (("w", -1.02), ("e", 0.8)):
        g = K.Geo()
        g.prism([(DECK_Y0 - 4.6, GR - 0.05), (DECK_Y0 - 4.6, GR + 0.95), (DECK_Y0, DK + 0.95), (DECK_Y0, GR - 0.05)], (x0, 0, 0), (0, 1, 0),
                (0, 0, 1), (0.22, 0, 0), CONC)
        g.build(f"stair_cheek_{nm}")
        K.col_box(f"stair_cheek_{nm}", x0, DECK_Y0 - 4.6, GR, x0 + 0.22, DECK_Y0, DK + 0.95)
    # pipe railing along the rear edge of the deck and on the cheeks
    P.pipe_rail("deck_rail_w", [(-4.95, DECK_Y0 + 0.08), (-1.05, DECK_Y0 + 0.08)], DK, material=RAIL)
    P.pipe_rail("deck_rail_e", [(1.05, DECK_Y0 + 0.08), (EMP1_X1 - 0.05, DECK_Y0 + 0.08)], DK, material=RAIL, post_every=2.2)
    # ---- Phase 4c exterior detail: the battery was plain concrete masses. Coping lips and a parapet crest catch the
    # key light, expansion joints and deck drains break the long faces, downpipes weather the rear wall, handrails on
    # the stair cheeks. Existing materials only (no new draw calls), joints 12 mm proud.
    T_ = K.Tiered("battery_weathering")
    g, gl = T_["mobile"], T_["laptop"]
    # coping lip along the rear wall top (cut around the stair head), and a crest bead on the parapets' inner edge
    for (x0, x1) in ((-5.0, -1.02), (1.02, EMP1_X1)):
        g.box((x0, DECK_Y0 - 0.05, DK - 0.16), (x1, DECK_Y0 + 0.2, DK + 0.05), CONC, bevel=0.012)
    for (x0, x1) in ((-5.0, -1.6), (1.0, TRV_X0), (TRV_X1, EMP1_X1)):     # the instrument mounts (-1.6..1.0) keep the plain top
        g.box((x0, PAR_Y0 - 0.04, DK + 1.04), (x1, PAR_Y0 + 0.18, DK + 1.17), CONC, bevel=0.012)
    # expansion joints: dark sealant strips on the rear wall and the parapets' inner faces
    for x in (-4.35, 5.6, 10.6, 14.8, 19.6, 22.6):
        g.box((x - 0.012, DECK_Y0 - 0.012, GR - 0.05), (x + 0.012, DECK_Y0 + 0.01, DK - 0.17), IRON)
    for x in (-2.6, 2.4, 16.4, 20.6):
        g.box((x - 0.012, PAR_Y0 - 0.012, DK - 0.01), (x + 0.012, PAR_Y0 + 0.01, DK + 1.03), IRON)
    # deck drains at the parapet foot: a cast-iron grate (bars on Laptop) in a rust-stained patch of deck
    for x in (-3.6, 3.6, 13.4, 22.0):
        g.box((x - 0.18, PAR_Y0 - 0.42, DK - 0.02), (x + 0.18, PAR_Y0 - 0.12, DK + 0.012), IRON)
        for k in range(5):
            xx = x - 0.13 + k * 0.065
            gl.box((xx - 0.01, PAR_Y0 - 0.4, DK + 0.012), (xx + 0.01, PAR_Y0 - 0.14, DK + 0.026), RUST)
        g.slab([(x - 0.14, PAR_Y0 - 0.42, DK + 0.014), (x + 0.14, PAR_Y0 - 0.42, DK + 0.014), (x + 0.07, PAR_Y0 - 0.72, DK + 0.014),
                (x - 0.07, PAR_Y0 - 0.72, DK + 0.014)], 0.03, RUST, normal_hint=(0, 0, 1))
    # downpipes from the deck scuppers to the apron (shoe at the foot, brackets on Laptop)
    for x in (6.2, 15.6, -4.72):
        py = DECK_Y0 - 0.11
        # B7-5: the foot used to stop 0.07 m above the apron (shoe end at GR + 0.03, bore radius 0.055); the shoe now
        # lies on the apron (axis at GR + 0.055 = bottom at GR) and the pipe runs down to it
        P.pipe(g, (x, py, GR + 0.055), (x, py, DK - 0.12), 0.055, IRON)
        P.pipe(g, (x, py, DK - 0.12), (x, DECK_Y0 + 0.05, DK - 0.12), 0.06, IRON)
        P.pipe(g, (x, py, GR + 0.055), (x, py - 0.22, GR + 0.055), 0.055, IRON)
        for zz in (GR + 0.8, GR + 1.8):
            gl.box((x - 0.07, DECK_Y0 - 0.17, zz), (x + 0.07, DECK_Y0, zz + 0.04), IRON)
    # stair handrails on the inner faces of the cheeks, 0.85 m above the nosing line, on three brackets each
    for sx in (-1.0, 1.0):
        xr = sx * 0.73
        y0, y1 = DECK_Y0 - 4.35, DECK_Y0 - 0.15
        zl = lambda y: GR + 0.18 + (y - (DECK_Y0 - 4.5)) / 0.3 * RISE + 0.85
        P.pipe(g, (xr, y0, zl(y0)), (xr, y1, zl(y1)), 0.022, RAIL)
        for f in (0.08, 0.5, 0.92):
            yb = y0 + (y1 - y0) * f
            g.box((min(xr, sx * 0.8), yb - 0.015, zl(yb) - 0.05), (max(xr, sx * 0.8), yb + 0.015, zl(yb) - 0.02), RAIL)
    T_.finish(collide=False)
    # magazine doors in the rear wall (shut, rusted) and bulkhead lamps
    for i, x in enumerate((-3.4, 3.4, 8.7, 17.0)):
        P.iron_door_static(f"magazine_door_{i}", (x, DECK_Y0, GR + 0.03), facing="s", width=1.3, height=2.1, steel=RUST, frame=IRON)
    bat_lamps = [P.bulkhead_light(f"rear_wall_lamp_{i}", (x, DECK_Y0, GR + 2.35), facing="s", outdoor=True)
                 for i, x in enumerate((-2.0, 2.0, 12.0))]
    deck_lamps = [P.bulkhead_light("traverse_lamp_w", (TRV_X0, -2.4, DK + 2.1), facing="w", outdoor=True),
                  P.bulkhead_light("traverse_lamp_e", (TRV_X1, -3.0, DK + 2.1), facing="e", outdoor=True)]
    # overlook furniture on the east emplacement: a bench and an interpretive panel at the parapet
    P.bench("overlook_bench", (21.0, -4.4, DK), facing="n", length=1.8, slats=WOOD, ends=IRON)
    P.sign_panel("overlook_panel", (14.6, PAR_Y0 - 0.35, DK), facing="s", width=1.3, height=0.8, z_bottom=0.55, face="paintingLandscape",
                 frame=RAIL)
    # glacis from the parapets down to the bluff edge, then the bluff falling to the water and a rocky shore
    g = K.Geo()
    xs = [-60.0, -30.0, -14.0, -5.0, 4.9, 12.5, EMP1_X1 + 0.6, 34.0, 60.0]
    gl_rows = []
    for (y, zf) in ((PAR_Y1 + 0.2, None), (9.0, 12.9), (12.5, GR - 0.05)):
        row = []
        for x in xs:
            if zf is None:
                z = DK + 0.72 if -5.0 <= x <= EMP1_X1 + 0.6 else GR + 1.1
            else:
                z = zf if -5.0 <= x <= EMP1_X1 + 0.6 else GR + 0.4 if y < 10 else GR - 0.05
            row.append((x, y, z))
        gl_rows.append(row)
    P.surface(g, gl_rows, GRASS)
    g.build("glacis")
    g = K.Geo()
    cliff_x = [-90.0 + 7.5 * i for i in range(25)]
    rows = []
    for j, (y, z) in enumerate(((12.5, GR - 0.05), (16.0, 8.0), (21.0, 3.2), (27.0, -1.0), (33.0, -3.6))):
        row = []
        for i, x in enumerate(cliff_x):
            jig = ((i * 37 + j * 11) % 7 - 3) * 0.35 if 0 < j < 4 else 0.0
            row.append((x, y + jig, z + (((i * 13 + j * 5) % 5) - 2) * 0.25 * (0 < j < 4)))
        rows.append(row)
    P.surface(g, rows, ROCK)
    bluff = g.build("bluff")
    # bedded outcrops standing out of the bluff face (Phase 4c rock; the face alone read as one flat sheet)
    BLUFF_Z = ((12.5, GR - 0.05), (16.0, 8.0), (21.0, 3.2), (27.0, -1.0), (33.0, -3.6))

    def bluff_z(y):
        for (ya, za), (yb, zb) in zip(BLUFF_Z, BLUFF_Z[1:]):
            if y <= yb:
                return za + (zb - za) * (y - ya) / (yb - ya)
        return BLUFF_Z[-1][1]
    g = K.Geo()
    for i, (x, y, s) in enumerate(((-52.0, 15.5, 3.4), (-41.0, 18.5, 4.2), (-33.0, 14.8, 2.8), (-25.0, 19.5, 3.8), (-16.0, 16.2, 3.0),
                                   (-7.0, 20.5, 4.4), (3.0, 16.8, 3.2), (11.0, 21.5, 4.0), (19.0, 15.6, 2.9), (27.0, 19.0, 4.2),
                                   (35.0, 16.2, 3.0), (44.0, 20.0, 3.8), (54.0, 17.0, 3.2))):
        O.rock(g, (x, y, bluff_z(y) + s * 0.08), (s * 0.9, s * 0.55, s * 0.6), ROCK, seed=2200 + i, yaw=0.25 * ((i % 3) - 1),
               ledges=0.09, tilt=(-0.35, 0.0), subdiv=3 if O.hero_near((x, y), 16.0) else 2)
    g.build("bluff_outcrops")
    # grass skirt cards where the turf runs onto the rock (Laptop and Ultra; the level's own leaf card, so no new draw call)
    T_ = K.Tiered("bluff_skirt")
    O.rock_skirt(T_["laptop"], [(x, 12.9) for x in (-45.0, -20.0, 5.0, 30.0, 55.0)], z=GR - 0.1, kind="iceplant", seed=2302, spacing=0.7, material=CARD_C)
    T_.finish(collide=False)
    for i, x in enumerate((-40.0, -24.0, -10.0, 6.0, 22.0, 38.0, 52.0)):
        O.boulder(f"shore_rock_{i}", (x, 29.0 + (i % 3), -3.4), size=(5.0, 3.2, 2.2 + (i % 2)), material=ROCK, collide=False)
    for i, (x, y) in enumerate(((-30.0, 13.5), (-18.0, 14.2), (28.0, 13.8), (40.0, 14.0), (-44.0, 13.0))):
        tree = cypress(f"bluff_cypress_{i}", (x, y, GR - 0.6), 8.0 + (i % 3), 4.6, 110.0, collide=False)
        O.seat_trunk_on_mesh(tree[0], bluff)
    for i, (x, y) in enumerate(((-22.0, 10.5), (-34.0, 9.0), (30.0, 9.5), (44.0, 8.0), (26.0, -2.0), (34.0, -12.0))):
        shrub(f"bluff_shrub_{i}", (x, y, GR), radius=1.4, height=1.2)
    # lights
    light("vestibule_lamp", vest_lamp, [Z2C, Z2B], 4.0, 6.0, WARM["cage"])
    for i, b in enumerate(bat_lamps):
        light(f"rear_wall_lamp_{i}", b, [Z2B], 4.5, 8.0, WARM["cage"], pool=True)
    light("traverse_lamp_w", deck_lamps[0], [Z2B], 4.5, 8.0, WARM["cage"], pool=True)
    light("traverse_lamp_e", deck_lamps[1], [Z2B], 4.5, 8.0, WARM["cage"], pool=True)
    spot("battery_sky", (-14.0, -22.0, DK + 30.0), (6.0, -1.0, DK), [Z2B], intensity=1500.0, distance=55.0, angle=0.55, color="e8ecf0",
         shadow=True)

# ================================================================== bunker: stair tunnel, landing, plotting room (zone 2c)
TUN = (VEST[2], VEST[1], 12.38, VEST[3])
LANDING = (12.4, VEST[1], 13.9, VEST[3])
ROOM = (14.14, -3.4, 22.64, 5.8)
H_ROOM = 3.0
with part("bunker"):
    K.room("tunnel", *TUN, BK, DK + 2.5 - BK, floor_mat=CONC, wall_mat=CONC, ceil_mat=CONC, walls=("s", "n"), floor=False, ceiling=False,
           skirting=False, crown=False, trim_mat=IRON)
    K.stairs("bunker_stair", start=(LANDING[0], (VEST[1] + VEST[3]) / 2, BK), direction="w", rise=RISE, run=0.28, width=VEST[3] - VEST[1],
             steps=20, mat=CONC, riser_mat=CONC, open_side=None)
    g = K.Geo()
    g.slab([(TUN[0] - 0.12, TUN[1] - T, DK + 2.5 + 0.12 * 0.6429), (LANDING[0], TUN[1] - T, BK + 2.5), (LANDING[0], TUN[3] + T, BK + 2.5),
            (TUN[0] - 0.12, TUN[3] + T, DK + 2.5 + 0.12 * 0.6429)], 0.15, CONC, normal_hint=(0, 0, -1))
    g.build("tunnel_ceiling")
    K.room("landing", *LANDING, BK, 2.5, floor_mat=CONC, wall_mat=CONC, ceil_mat=CONC, walls=("s", "n", "e"), skirting=False, crown=False,
           trim_mat=IRON, openings=[op("landing_blast", "e", 0.0, VEST[3] - VEST[1], 2.2)])
    K.room("bunker", *ROOM, BK, H_ROOM, floor_mat=CONC, wall_mat=CONC, ceil_mat=CONC, skirting=False, crown=False, trim_mat=IRON,
           openings=[op("bunker_blast", "w", VEST[1] - ROOM[1], VEST[3] - VEST[1], 2.2)])
    # the steel blast door stands open against the landing's north wall; deep steel frame on the bunker side
    P.blast_door_leaf("blast_door", (LANDING[2], VEST[3] - 0.3, BK), (-1.0, 0.0), width=1.34, height=2.15, steel=IRON, trim=RUST)
    g = K.Geo()
    for (y0, y1, z0, z1) in ((VEST[1] - 0.14, VEST[1], BK, BK + 2.34), (VEST[3], VEST[3] + 0.14, BK, BK + 2.34),
                             (VEST[1] - 0.14, VEST[3] + 0.14, BK + 2.2, BK + 2.34)):
        g.box((ROOM[0], y0, z0), (ROOM[0] + 0.16, y1, z1), RUST)
    for z in (BK + 0.5, BK + 1.7):
        g.box((ROOM[0] + 0.16, VEST[3] + 0.02, z - 0.06), (ROOM[0] + 0.22, VEST[3] + 0.12, z + 0.06), RUST)
    g.build("blast_frame")
    # plotting table at the legacy centre; relay switchboard rack (free-standing, service aisle behind)
    P.plotting_table("plotting_table", LF(Z2C, 0.0, 0.0), size=(2.18, 1.38), height=0.94, steel=IRON, grid=("emissive", "7ad8a0"), arm="brass",
                     edge=STEEL, z0=BK)
    P.relay_rack("relay_rack", 16.0, 20.6, -2.2, BK, 1, height=2.25, depth=0.62, steel=STEEL, relay=IRON,
                 lamp=("emissive", "ffb060"), lamp_g=("emissive", "7ad8a0"), cable=RUST)
    P.switchboard_desk("switchboard", (21.88, ROOM[1] + 0.37, BK), facing="n", wood=CRATE, steel=STEEL, jack=IRON, lamp=("emissive", "ffb060"),
                       book=LEATHER)
    K.side_chair("switchboard_chair", (21.88, ROOM[1] + 1.05, BK), facing="s", fabric=CRATE, wood=CRATE)
    # range-table drums (legacy west wall of the bunker = level north), free-standing with the chart wall behind
    rd_x0, rd_x1 = 17.44, 20.34
    # drums run along X, front faces -Y (towards the table)
    _pp = P
    T_ = K.Tiered("range_drums")
    g_, gl_ = T_["mobile"], T_["laptop"]
    yb_, yf_ = 4.37, 3.75
    g_.box((rd_x0 + 0.03, yf_, BK), (rd_x1 - 0.03, yb_, BK + 0.1), IRON)
    g_.box((rd_x0, yf_, BK + 0.1), (rd_x1, yb_, BK + 0.95), IRON, bevel=0.008)
    for (a0, a1) in ((rd_x0 + 0.08, (rd_x0 + rd_x1) / 2 - 0.04), ((rd_x0 + rd_x1) / 2 + 0.04, rd_x1 - 0.08)):
        g_.box((a0, yf_ - 0.012, BK + 0.2), (a1, yf_, BK + 0.85), IRON)
    for xx in (rd_x0 + 0.05, rd_x1 - 0.11):
        g_.box((xx, yf_ + 0.12, BK + 0.95), (xx + 0.06, yb_ - 0.08, BK + 1.42), IRON)
    for k in range(3):
        xc = rd_x0 + (rd_x1 - rd_x0) * (k + 0.5) / 3
        Md = _pp._tr(xc, (yf_ + yb_) / 2, BK + 1.18) @ _pp._ry(math.pi / 2)
        g_.add(K._p_lathe([(0.0, -0.17), (0.22, -0.17), (0.22, 0.17), (0.0, 0.17)], segments=12), "brass", Md)
        for dz in (-0.1, 0.0, 0.1):
            gl_.add(K._p_lathe([(0.0, -0.012), (0.226, -0.012), (0.226, 0.012), (0.0, 0.012)], segments=12), IRON, Md @ _pp._tr(0, 0, dz))
    g_.add(K._p_lathe([(0.0, 0.0), (0.025, 0.0), (0.025, rd_x1 - rd_x0 - 0.1), (0.0, rd_x1 - rd_x0 - 0.1)], segments=6), IRON,
           _pp._tr(rd_x0 + 0.05, (yf_ + yb_) / 2, BK + 1.18) @ _pp._ry(math.pi / 2))
    gl_.box((rd_x1 + 0.05, (yf_ + yb_) / 2 - 0.02, BK + 1.16), (rd_x1 + 0.09, (yf_ + yb_) / 2 + 0.02, BK + 1.42), IRON)
    gl_.lathe([(0.0, 0.0), (0.02, 0.0), (0.02, 0.1), (0.0, 0.1)], (rd_x1 + 0.07, (yf_ + yb_) / 2 - 0.06, BK + 1.36), CRATE,
              segments=6)
    T_.cols.append(((rd_x0, yf_, BK), (rd_x1 + 0.1, yb_, BK + 1.44)))
    T_.finish(collide=True)
    # stolen archive crates and the open chime crate at the legacy north end (level east), shelves behind
    P.ledger_crate("archive_crate", (21.29, 1.88, BK), facing="w", size=(1.15, 0.82, 0.92), wood=CRATE, paper=PAPER, ledger=LEATHER)
    P.chime_crate("chime_crate", (21.29, 0.55, BK), facing="w", size=(1.08, 0.78, 0.88), wood=CRATE, straw=GRAVEL)
    for i, (x, y, s, f) in enumerate(((22.1, -1.4, (0.7, 0.55, 0.6), 0.0), (22.1, -1.35, (0.55, 0.5, 0.45), 8.0), (22.15, 3.6, (0.8, 0.6, 0.65), 0.0),
                                      (22.1, 4.4, (0.6, 0.5, 0.5), -6.0), (16.0, 5.2, (0.7, 0.5, 0.5), 4.0))):
        z0 = BK + (0.6 if i == 1 else 0.0)
        K.crate(f"bunker_crate_{i}", (x, y, z0), size=s, facing=f, wood=CRATE)
    K.open_shelves("bunker_shelves", (ROOM[2], -0.3, BK), facing="w", width=1.4, height=2.0, depth=0.42, shelves=3,
                   wood=CRATE, kinds=("crate", "tins", "crate", "crate"), bottom="crate",
                   materials={"crate": CRATE, "tin": IRON, "jar": IRON, "china": IRON, "sack": PAPER})
    # wall chart rack on the north wall (pull-out chart boards) and a chart board
    g = K.Geo()
    for k in range(5):
        x0 = 14.6 + k * 0.5
        g.box((x0, ROOM[3] - 0.5, BK + 0.4), (x0 + 0.04, ROOM[3], BK + 2.5), IRON)
        g.box((x0 + 0.06, ROOM[3] - 0.46, BK + 0.5), (x0 + 0.44, ROOM[3] - 0.44, BK + 2.4), PAPER)
        # B7-3: the chart is drawn on the paper's room-side face (it used to sit behind the sheet, so every sheet read blank)
        P.chart_sheet(g, (x0 + 0.06, ROOM[3] - 0.46, BK + 1.0), (1, 0, 0), (0, 0, 1), (0, -1, 0), 0.38, 1.0, k, IRON, LAND, "brass", "brass")
        g.box((x0 + 0.06, ROOM[3] - 0.472, BK + 2.15), (x0 + 0.44, ROOM[3] - 0.46, BK + 2.3), IRON)          # title strip
    g.box((14.6, ROOM[3] - 0.5, BK + 2.5), (17.14, ROOM[3], BK + 2.56), IRON)
    g.build("chart_rack")
    K.col_box("chart_rack", 14.6, ROOM[3] - 0.5, BK, 17.14, ROOM[3], BK + 2.56)
    g = K.Geo()
    g.box((18.4, ROOM[3] - 0.04, BK + 0.9), (21.6, ROOM[3], BK + 2.5), IRON)
    g.box((18.5, ROOM[3] - 0.055, BK + 1.0), (21.5, ROOM[3] - 0.04, BK + 2.4), PAPER)
    P.chart_sheet(g, (18.5, ROOM[3] - 0.055, BK + 1.0), (1, 0, 0), (0, 0, 1), (0, -1, 0), 3.0, 1.4, 3, IRON, LAND, "brass", "brass", margin=0.06)
    g.build("chart_board")
    # B7-2: painted dado 1.2 m high round the plotting room (steel grey, 12 mm proud, brass-free rail on top). The concrete
    # speckle itself is the shared S2 material; the dado and the form-board ribs below break the wall into scales it can hold
    g = K.Geo()
    DD, DH = 0.012, 1.2
    wx0, wx1, wy0, wy1 = ROOM[0], ROOM[2], ROOM[1], ROOM[3]
    gap0, gap1 = VEST[1] - 0.16, VEST[3] + 0.16           # the blast door frame stands in the west wall
    for (a0, a1, b0, b1) in ((wx0, wx0 + DD, wy0, gap0), (wx0, wx0 + DD, gap1, wy1), (wx1 - DD, wx1, wy0, wy1)):
        g.box((a0, b0, BK), (a1, b1, BK + DH), STEEL)
        g.box((a0 - (0.014 if a0 < wx1 - 1 else 0.0), b0, BK + DH), (a1 + (0.0 if a0 < wx1 - 1 else 0.014), b1, BK + DH + 0.035), IRON)
    for (a0, a1, b0, b1) in ((wx0, wx1, wy0, wy0 + DD), (wx0, wx1, wy1 - DD, wy1)):
        g.box((a0, b0, BK), (a1, b1, BK + DH), STEEL)
        g.box((a0, b0 - (0.014 if b0 > wy0 + 1 else 0.0), BK + DH), (a1, b1 + (0.0 if b0 > wy0 + 1 else 0.014), BK + DH + 0.035), IRON)
    g.build("plotting_dado")
    # B7-2: form-board ribs every 0.6 m (Laptop and Ultra): 15 mm proud, 20 mm tall, same concrete, so the 0.6 m pour lifts
    # catch the lamp light. Room walls above the dado, and the stair tunnel walls where a band is clear of the stair and the slab
    with laptop_only():
        g = K.Geo()
        for z in (BK + 1.8, BK + 2.4):
            for (a0, a1, b0, b1) in ((wx0, wx0 + 0.015, wy0, gap0), (wx0, wx0 + 0.015, gap1, wy1), (wx1 - 0.015, wx1, wy0, wy1),
                                     (wx0, wx1, wy0, wy0 + 0.015), (wx0, wx1, wy1 - 0.015, wy1)):
                g.box((a0, b0, z - 0.01), (a1, b1, z + 0.01), CONC)
        slope = 0.18 / 0.28
        for i in range(1, 13):
            z = BK + 0.6 * i
            x_lo = max(TUN[0] + 0.05, LANDING[0] - (z - BK - 0.15) / slope)
            x_hi = min(TUN[2] - 0.02, LANDING[0] - (z - (BK + 2.5) - 0.3) / slope)
            if x_hi - x_lo < 0.5:
                continue
            g.box((x_lo, TUN[1], z - 0.01), (x_hi, TUN[1] + 0.015, z + 0.01), CONC)
            g.box((x_lo, TUN[3] - 0.015, z - 0.01), (x_hi, TUN[3], z + 0.01), CONC)
        g.build("form_ribs")
    # key cabinet beside the blast door (the ordnance-ledger key hangs inside)
    g = K.Geo()
    g.box((ROOM[0], 2.35, BK + 0.85), (ROOM[0] + 0.12, 2.85, BK + 1.35), STEEL, bevel=0.006)
    g.box((ROOM[0] + 0.12, 2.39, BK + 0.89), (ROOM[0] + 0.132, 2.81, BK + 1.31), STEEL)
    g.build("key_cabinet")
    # wall ribs, cable trays and a ventilation duct (Laptop), ceiling cage lamps
    with laptop_only():
        for i in range(6):
            x = ROOM[0] + 0.8 + i * 1.4
            for (y0, y1) in ((ROOM[1], ROOM[1] + 0.08), (ROOM[3] - 0.08, ROOM[3])):
                if not (14.6 <= x <= 17.14 and y1 == ROOM[3]):
                    K.bevel_box(f"bunker_rib_{i}_{int(y0)}", (x - 0.06, y0, BK), (x + 0.06, y1, BK + H_ROOM), RUST, bevel=0.0, segments=1)
        K.bevel_box("cable_tray_s", (ROOM[0] + 0.3, ROOM[1] + 0.1, BK + 2.55), (ROOM[2] - 0.3, ROOM[1] + 0.4, BK + 2.62), RUST, bevel=0.0,
                    segments=1)
    K.bevel_box("vent_duct", (ROOM[0] + 0.4, 4.6, BK + H_ROOM - 0.45), (ROOM[2] - 0.1, 5.2, BK + H_ROOM - 0.05), STEEL,
                bevel=0.02, segments=1)
    cages = [P.cage_lamp(f"bunker_cage_{i}", (x, y, BK + H_ROOM), drop=0.3, shade=STEEL) for i, (x, y) in
             enumerate(((15.6, -1.0), (15.6, 3.2), (18.24, 1.2), (20.9, -1.0), (20.9, 3.2)))]
    land_lamp = P.bulkhead_light("landing_lamp", (13.15, VEST[1], BK + 2.0), facing="n")
    tun_lamps = [P.bulkhead_light(f"tunnel_lamp_{i}", (x, VEST[3], z), facing="s") for i, (x, z) in
                 enumerate(((8.4, DK - 1.0 + 1.9), (10.8, BK + 1.5 + 1.9)))]
    for i, b in enumerate(cages):
        light(f"bunker_cage_{i}", b, [Z2C], 6.0 if i == 2 else 5.0, 7.0, WARM["cage"])
    light("plotting_glow", (18.24, 1.2, BK + 1.4), [Z2C], 2.5, 4.0, "8ae0b0", min_tier="laptop")
    light("landing_lamp", land_lamp, [Z2C], 4.0, 6.0, WARM["cage"])
    for i, b in enumerate(tun_lamps):
        light(f"tunnel_lamp_{i}", b, [Z2C], 4.0, 6.0, WARM["cage"])

# ================================================================== markers
for zid, (pos, q) in ORIGINS.items():
    K.marker_origin(zid, pos, q)

K.marker_spawn(Z2A, L(Z2A, 0.0, 0.0, 4.4), 0.0)
K.marker_spawn(Z2B, L(Z2B, 0.0, 0.0, 4.8), 0.0)
K.marker_spawn(Z2C, L(Z2C, 0.0, 0.0, 3.3), -math.pi / 2)

# zone volumes (no overlaps; boundaries in the wall planes of the doors)
ZT = 30.0
K.marker_zone(Z2A, EXT_W_ST - 0.04, EXT_S, 11.0, EXT_E_OF + 0.04, EXT_N, ZT)      # archive building
K.marker_zone(Z2A, -25.0, -76.0, 11.0, 25.0, EXT_S, ZT)                                   # porch, front lawn, sidewalk
K.marker_zone(Z2A, -25.0, EXT_S, 11.0, EXT_W_ST - 0.04, -52.0, ZT)                         # west side yard (to the garden wall)
K.marker_zone(Z2A, EXT_E_OF + 0.04, EXT_S, 11.0, 25.0, -50.0, ZT)                          # east side yard (to the garden wall)
K.marker_zone(Z2B, -25.0, EXT_N, 11.0, 25.0, APRON_N, ZT)                          # trail, woods, apron
K.marker_zone(Z2B, EXT_E_OF + 0.04, -50.0, 11.0, 25.0, EXT_N, ZT)                   # east side yard behind the garden wall
K.marker_zone(Z2B, -25.0, -52.0, 11.0, EXT_W_ST - 0.04, EXT_N, ZT)                  # west strip behind the garden wall
K.marker_zone(Z2B, -25.0, APRON_N, 11.0, VEST[0], 40.0, ZT)                         # west emplacement, berm, glacis
VX = VEST[0]
K.marker_zone(Z2B, VX, APRON_N, 17.3, 30.0, 40.0, ZT)                                     # above the traverse
K.marker_zone(Z2B, VX, APRON_N, 14.25, 30.0, VEST[1] - T, 17.3)                           # walkway and east emplacement (south)
K.marker_zone(Z2B, VX, VEST[3] + T, 14.25, 30.0, 40.0, 17.3)                              # east emplacement (north)
K.marker_zone(Z2B, TRV_X1, VEST[1] - T, 14.25, 30.0, VEST[3] + T, 17.3)                   # east deck over the stair landing
K.marker_zone(Z2C, VX, VEST[1] - T, 11.0, TRV_X1, VEST[3] + T, 17.3)                      # vestibule and stair tunnel
K.marker_zone(Z2C, TRV_X1, VEST[1] - T, 11.0, ROOM[0] - 0.06, VEST[3] + T, 14.25)         # landing
K.marker_zone(Z2C, ROOM[0] - 0.06, ROOM[1] - T, 11.0, ROOM[2] + T, ROOM[3] + T, 14.25)    # plotting bunker

# ------------------------------------------------------------------ hotspot overrides (legacy ids; everything else uses the origin transform)
for hid, x in (("hotspot_2a_transit_victorian_parlor", 5.6), ("hotspot_2a_transit_fort_courtyard", 6.0),
               ("hotspot_2a_transit_lagoon_pavilion", 6.4)):
    K.marker_hotspot(hid, Z2A, (x, -70.75, GR + 1.45))                # transit links leave from the post shuttle stop
K.marker_hotspot("hotspot_2a_transition_battery_overlook", Z2A, (3.35, EXT_N - 0.04, AF + 1.54), highlight=["DOOR_archive_rear_door"])
K.marker_hotspot("hotspot_2b_transition_military_archive", Z2B, (3.35, EXT_N + 0.04, AF + 1.54), highlight=["DOOR_archive_rear_door"])
K.marker_hotspot("hotspot_2b_transition_plotting_bunker", Z2B, (TRV_X0 + 0.06, (VEST[1] + VEST[3]) / 2, DK + 1.52), radius=1.8, highlight=["DOOR_bunker_map_rack"])
K.marker_hotspot("hotspot_2c_transition_battery_overlook", Z2C, (VEST[0] + 0.03, (VEST[1] + VEST[3]) / 2, DK + 1.52), radius=2.0, highlight=["DOOR_bunker_map_rack"])
K.marker_hotspot("hotspot_2c_item_crissy_field_ordnance_ledger_key", Z2C, (ROOM[0] + 0.2, 2.6, BK + 1.08))  # in the key cabinet
# camera node overrides (same ids and neighbours)
K.marker_camera(Z2B, "node_2b_archive_rear_stoop", (3.35, -43.0, AF + 1.65), (3.35, EXT_N + 0.04, AF + 1.54))
K.marker_camera(Z2C, "node_2c_plotting_table_center", (16.85, 1.2, BK + 1.65), (18.4, 1.2, BK + 0.85))
K.marker_camera(Z2C, "node_2c_stair_landing", (13.2, (VEST[1] + VEST[3]) / 2, BK + 1.62), (7.6, (VEST[1] + VEST[3]) / 2, DK + 1.25))
K.marker_camera(Z2C, "node_2c_vestibule_map_rack", (6.2, (VEST[1] + VEST[3]) / 2, DK + 1.65), (VEST[0] + 0.03, (VEST[1] + VEST[3]) / 2, DK + 1.52))

O.paint(water_z=-3.0, seed=2)        # two-tone lawn, rock strata and the wet band (vertex colour, exported as COLOR_0)
K.export_level(LEVEL_ID)

if "--previews" in ARGS:
    PV = "level_2_presidio/"
    SHOTS = {
        "reading_from_entry": ((0.0, -54.9, AF + 1.65), (0.0, -46.0, AF + 1.2), 16),
        "reading_desk": ((-1.6, -51.6, AF + 1.6), (-4.6, -50.2, AF + 0.9), 18),
        "reading_catalog": ((0.8, -48.4, AF + 1.6), (-1.0, -45.0, AF + 1.2), 18),
        "reading_telegraph": ((1.7, -51.2, AF + 1.6), (4.3, -50.3, AF + 0.9), 18),
        "reading_vitrine": ((-2.0, -48.6, AF + 1.6), (-4.4, -47.0, AF + 1.1), 18),
        "relief_table": ((1.6, -51.6, AF + 1.9), (0.0, -49.6, AF + 0.9), 18),
        "stacks": ((-7.2, -54.8, AF + 1.65), (-8.4, -45.8, AF + 1.2), 16),
        "stacks_aisle": ((-7.6, -52.6, AF + 1.6), (-12.3, -52.6, AF + 1.4), 18),
        "office": ((6.8, -46.0, AF + 1.65), (10.5, -50.5, AF + 1.0), 16),
        "entry": ((4.8, -56.0, AF + 1.65), (-4.5, -58.5, AF + 1.2), 16),
        "front": ((10.0, -76.0, GR + 1.7), (0.0, -57.0, GR + 4.0), 18),
        "front_wide": ((-14.0, -78.5, GR + 2.0), (2.0, -55.0, GR + 3.0), 16),
        "rear_facade": ((-2.0, -36.0, GR + 1.7), (2.0, -44.9, GR + 3.0), 18),
        "trail_mid": ((-5.8, -31.0, GR + 1.7), (-3.0, -21.0, GR + 1.5), 18),
        "trail_to_battery": ((0.0, -19.5, GR + 1.7), (0.0, -6.0, DK + 1.0), 18),
        "apron": ((7.0, -14.0, GR + 1.7), (0.0, -8.5, GR + 2.0), 18),
        "deck_north": ((0.0, -5.2, DK + 1.7), (0.0, 30.0, DK - 4.0), 16),
        "deck_rack": ((1.8, 1.2, DK + 1.65), (4.9, 1.2, DK + 1.3), 18),
        "deck_parapet": ((-0.6, 2.6, DK + 1.6), (-0.4, 4.5, DK + 1.0), 20),
        "deck_west": ((2.0, -3.0, DK + 1.7), (-5.0, 3.5, DK + 1.4), 18),
        "deck_east": ((14.0, -6.0, DK + 1.7), (22.0, 3.0, DK + 1.0), 16),
        "battery_wide": ((31.0, -16.0, DK + 4.0), (6.0, 0.0, DK + 0.5), 16),
        "overlook": ((-2.0, 3.6, DK + 1.62), (-20.0, 200.0, 10.0), 16),
        "tunnel_down": ((5.6, 1.2, DK + 1.6), (13.5, 1.2, BK + 1.2), 18),
        "tunnel_up": ((13.6, 1.2, BK + 1.6), (6.0, 1.2, DK + 1.4), 18),
        "bunker": ((14.7, -2.8, BK + 1.65), (21.5, 4.0, BK + 0.8), 16),
        "bunker_table": ((16.6, -0.6, BK + 1.7), (18.3, 1.3, BK + 0.9), 18),
        "bunker_crates": ((19.4, 1.0, BK + 1.62), (21.3, 1.2, BK + 0.8), 18),
        "bunker_rack": ((18.0, -0.6, BK + 1.62), (18.0, -2.2, BK + 1.2), 18),
        "bunker_door": ((19.6, 2.6, BK + 1.6), (14.1, 1.2, BK + 1.1), 18),
    }
    only = [a.split("=", 1)[1] for a in ARGS if a.startswith("--only=")]
    for nm, (cam, tgt, lens) in SHOTS.items():
        if only and nm not in only[0].split(","):
            continue
        K.render_preview(PV + nm + ".png", cam, tgt, lens=lens, resolution=(960, 540), samples=16)
