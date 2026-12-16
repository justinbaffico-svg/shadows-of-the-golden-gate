"""level_6_palace: the Palace of Fine Arts as one continuous level (Phase 4).

Hosts zone_6a_lagoon_pavilion (Marina drop-off, lagoon promenade, keynote stage, AV and catering, VIP
backstage marquee), zone_6b_whispering_rotunda (the rotunda precinct: rotunda under its coffered dome,
weeping figures, colonnade arc, gardens, lagoon terrace) and zone_6c_sub_plinth_chamber (the vault under
the rotunda floor, reached by a 15-tread stair under a sliding travertine hatch), per
docs/specs/phase2-level-pipeline.md v1.1.

Blender axes: +X east, +Y north (towards the bay), +Z up. three(x, y, z) = blender(x, z, -y).
Levels: promenade 0.00; drop-off lane -0.15; keynote stage 0.75; rotunda precinct 0.30; chamber -3.45;
lagoon water -0.50 (engine water plane, LEVEL_ATMOSPHERES level_6_palace.exterior.water).

Legacy staging (decision P4): ORIGIN_ per zone, legacy zone-local points mapped with L(zone, x, y, z).
Hand-off note: docs/qa/phase4-palace-level-notes.md. All layout, names and art are original.

Run: tools/blender/build-level.sh level_6_palace [--previews] [--only=a,b]
"""

import contextlib
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)
import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
import sotgg_kit as K  # noqa: E402
import palace_parts as P  # noqa: E402
import palace_clues as C  # noqa: E402
import sotgg_outdoor as O  # noqa: E402
import sotgg_vehicles as V  # noqa: E402

LEVEL_ID = "level_6_palace"
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

Z6A, Z6B, Z6C = "zone_6a_lagoon_pavilion", "zone_6b_whispering_rotunda", "zone_6c_sub_plinth_chamber"

Z0, ZLANE, ZSTAGE, YR = 0.0, -0.15, 0.75, 0.30
RISE, RUN, NSTEP = 0.25, 0.28, 15
YC = YR - NSTEP * RISE                     # chamber floor -3.45
WATER = -0.5
GROUND = -0.17                             # outer lawns (6a side)
CX, CY = -25.0, 28.0                       # rotunda centre (Blender)

# zone origins: Blender position + yaw quarter turns (legacy zone-local three.js frame -> level)
ORIGINS = {
    Z6A: ((0.0, 0.0, Z0), 0),
    Z6B: ((CX, CY, YR), 1),               # legacy south (+Z, the lagoon arch) faces east onto the lagoon
    Z6C: ((CX + 4.05, CY, YC), 3),        # legacy +Z (the stair landing) faces west, towards the stair
}


def L(zone, lx, ly, lz):
    """Legacy zone-local three.js point -> Blender world point (origin translation + quarter-turn yaw)."""
    (ox, oy, oz), q = ORIGINS[zone]
    th = q * math.pi / 2
    x = lx * math.cos(th) + lz * math.sin(th)
    z = -lx * math.sin(th) + lz * math.cos(th)
    return (ox + x, oy - z, oz + ly)


def lagoon(x, y, z):
    return L(Z6A, x, y, z)


def rotunda(x, y, z):
    return L(Z6B, x, y, z)


def chamber(x, y, z):
    return L(Z6C, x, y, z)


def LF(zone, lx, lz):
    p = L(zone, lx, 0.0, lz)
    return (p[0], p[1])


def RP(r, phi, z=YR):
    """Rotunda polar point (Blender angle phi from +X, CCW)."""
    return (CX + r * math.cos(phi), CY + r * math.sin(phi), z)


# ------------------------------------------------------------------ palette (each (chunk, material) is one Mobile draw call)
TRAV = ("plaster", "d9c6a2")             # travertine-coloured cast stone: columns, dome, balustrades
TRAV_D = ("plaster", "b39c78")           # darker trim (chamber trim, plinths)
PAVE = ("paving", "c9bb9e")              # precinct and promenade paving: Phase 4c dressed setts, pale travertine tint
CONC_D = ("concrete", "8a8478")
ASPH = ("asphalt", "3e3e40")
GRASS, LEAF, LEAF_D = ("grass", "6a7a4a"), ("foliage", "566a40"), ("foliage", "3e5236")
LEAF_E = ("foliage", "6e7e62")           # eucalyptus grey-green (trunks: O.BARK_PALE; cypress and park trees: O.BARK)
LAMP = ("lamp", "ffc98a")                # outdoor lamp glass (dim by day); K.street_lamp uses the same material
SOIL = ("rock", "4a3a2e")
CAST = ("castIron", "2e2c2a")
BRONZE = ("brass", "7a5e3a")
GLOW = ("emissive", "ffc98a")
CYAN = ("emissive", "3ad8e8")
SCREEN = ("emissive", "4a78b4")
WIN = ("emissive", "a07a4a")             # row-house windows (K.rowhouse writes plain boxes, no window:* UVs)
HALL_WIN = ("window:room", "ffd9a0")     # arched windows of the exhibition hall and east pavilion (O.lit_pane)
LINEN_W = ("linen", "ece6da")
BANNER = ("linen", "7a2e3a")
STAGE = ("wroughtIron", "2a3340")
WOOD = ("varnishedWood", "5a4430")
CHAIR = ("paintedTimber", "e8e4dc")
STUCCO = ("stucco", "d8ccb4")
STUCCO2 = ("stucco", "c4b498")
ROOF = ("redBrick", "9a5a40")
LEATHER = ("leather", "4a3a2c")
PLANK = ("pierPlanks", "8a7660")
# chamber
CH_WALL = ("stucco", "b8a888")
CH_FLOOR = ("concrete", "6e6a62")
CH_CEIL = ("plaster", "c9bca6")                # ceiling between the beams (docs/11 B5-6): pale plaster, not the floor concrete
BATTERY = ("castIron", "3a3a3c")               # battery bank cases (the transformer bank tanks)
COPPER = "copper"
PORC = ("porcelain", "e8e0d0")
CRATE = ("varnishedWood", "7a5a3c")
RUST = "rustedSteel"
SHELF_MATS = {"china": PORC, "jar": PORC, "tin": BRONZE, "bottle": "glass", "crate": CRATE, "sack": ("linen", "c8b890")}

# ------------------------------------------------------------------ chunks
VIS = {
    "grounds": [Z6A, Z6B],                # promenade, lane, stage, tents, lagoon, colonnade, gardens, city, trees
    "rotunda": [Z6A, Z6B, Z6C],          # rotunda, dome, figures, rotunda paving, hatch stair and well (seen up the stair)
    "chamber": [Z6C],
    "kerb": [Z6A],                        # the Wayfarer at the drop-off kerb (docs/13)
    "chamber_shell": [Z6B, Z6C],          # walls, vault, beams, the urn mechanism and lamps: seen down the open hatch from 6b
}


def walk_dist(x, y):
    """Metres from (x, y) to the nearest walkable field that carries the camera (promenade, precinct, lagoon stage deck)."""
    d = 1e9
    for x0, y0, x1, y1 in (PROM, PREC, STG, VIP, WALK_S):
        dx = max(x0 - x, 0.0, x - x1)
        dy = max(y0 - y, 0.0, y - y1)
        d = min(d, math.hypot(dx, dy))
    return d


def backdrop_tree(name, at, kind, height, spread, lean_deg=None, leaf=None, seed=None):
    """On distant shores use a sparse silhouette from 20 m and an impostor beyond 36 m."""
    d = walk_dist(at[0], at[1])
    if d > 36.0:
        return O.tree_far(name, at, kind=kind, height=height, spread=spread, lean_deg=lean_deg, seed=seed)
    return O.tree(name, at, kind=kind, height=height, spread=spread, lean_deg=lean_deg, leaf=leaf, seed=seed, collide=False,
                  cards=d <= 20.0, density=0.25 if d <= 20.0 else 0.5)


def part(chunk_id):
    return K.chunk(chunk_id, VIS[chunk_id])


@contextlib.contextmanager
def laptop_only():
    before = set(o.name for o in bpy.data.objects)
    yield
    for o in bpy.data.objects:
        if o.name not in before and o.type == "MESH" and not K._is_marker(o.name) and o.get("sotgg_tier") != "ultra":
            K.tier(o, "laptop")


WARM = {"lamp": "ffbf80", "lantern": "ffb46b", "amber": "ffb060", "cool": "d8e2f0", "cyan": "6ae0f0"}


def light(lid, pos, zones, intensity=4.0, distance=7.0, color=WARM["lamp"], min_tier="mobile", pool=None, night_only=None):
    K.marker_light(lid, "point", tuple(pos), color=color, intensity=intensity, distance=distance, zone_ids=zones, min_tier=min_tier,
                   pool=pool, night_only=night_only)


def spot(lid, pos, target, zones, intensity=24.0, distance=40.0, color="f2ece0", angle=0.7, shadow=True, min_tier="laptop"):
    K.marker_light(lid, "spot", pos, color=color, intensity=intensity, distance=distance, zone_ids=zones, target=target,
                   angle_rad=angle, cast_shadow=shadow, min_tier=min_tier)


K.reset_scene()

# ================================================================== geometry constants
PROM = (-32.0, -13.0, 36.0, 3.3)           # promenade (support to y 3.3)
LANE = (-32.0, -21.0, 36.0, -13.0)
WALK_S = (-32.0, -24.0, 36.0, -21.0)
LAG = (-12.0, 3.7, 42.0, 46.0)             # visible lagoon water (inside the coping)
PREC = (-48.5, 3.9, -12.4, 51.5)           # rotunda precinct support
GATE = (-27.0, -23.0)                      # gate opening x range on the y 3.3..3.9 boundary
STG = (-5.6, 3.3, 5.6, 10.6)               # keynote stage deck
VIP = (6.3, 3.3, 12.4, 7.4)                # backstage deck
HX0, HX1 = CX - 5.45, CX - 2.6             # hatch opening (tread 6..15)
HY0, HY1 = CY - 0.72, CY + 0.72
SX0 = CX - 1.25                            # first riser of the hatch stair (outer face of the chamber west wall)
CH = (CX - 0.95, CY - 4.8, CX + 8.95, CY + 4.8)   # chamber interior
CH_H = 3.1

# ================================================================== GROUNDS: promenade, lane, sidewalk, outer lawns
with part("grounds"):
    x0, y0, x1, y1 = PROM
    K.bevel_box("promenade", (x0, y0, Z0 - 0.3), (x1, y1, Z0), PAVE, bevel=0.0, segments=1)
    # supports: main field, and either side of the stage steps (x -1.5 .. 1.5, y 2.5 .. 3.3)
    K.nav_box("prom_main", x0, y0, x1, 2.5, Z0)
    K.nav_box("prom_w", x0, 2.5, -1.5, y1, Z0)
    K.nav_box("prom_e", 1.5, 2.5, x1, y1, Z0)
    K.bevel_box("lane", (LANE[0], LANE[1] + 0.15, ZLANE - 0.3), (LANE[2], LANE[3] - 0.15, ZLANE), ASPH, bevel=0.0, segments=1)
    K.nav_box("lane", LANE[0], LANE[1], LANE[2], LANE[3], ZLANE)
    K.bevel_box("walk_s", (WALK_S[0], WALK_S[1], Z0 - 0.3), (WALK_S[2], WALK_S[3], Z0), PAVE, bevel=0.0, segments=1)
    K.nav_box("walk_s", *WALK_S[:2], *WALK_S[2:], Z0)
    # granite kerbs 12 mm proud of the walks (the lane edge)
    K.bevel_box("kerb_n", (LANE[0] - 0.012, LANE[3] - 0.15, ZLANE - 0.3), (LANE[2] + 0.012, LANE[3], Z0 + 0.012), CONC_D, bevel=0.01, segments=1)
    K.bevel_box("kerb_s", (LANE[0] - 0.012, LANE[1], ZLANE - 0.3), (LANE[2] + 0.012, LANE[1] + 0.15, Z0 + 0.012), CONC_D, bevel=0.01, segments=1)
    # lane markings: drop-off bay outline (Laptop paint, 6 mm)
    with laptop_only():
        for xx in range(-28, 34, 6):
            K.bevel_box(f"lane_dash_{xx + 40}", (xx, -17.08, ZLANE - 0.01), (xx + 3.0, -16.92, ZLANE + 0.012), CHAIR, bevel=0.0, segments=1)
    # outer lawns, 17 cm below the walks (never under the lane, never over the chamber)
    for i, (a, b, c, d) in enumerate(((-140.0, -70.0, 140.0, -24.0), (-140.0, -24.0, x0 - 0.0, 3.3), (x1, -24.0, 140.0, 3.3),
                                      (-140.0, 3.3, PREC[0] - 0.15, 160.0), (PREC[0] - 0.15, PREC[3] + 0.15, -12.0, 160.0),
                                      (-12.0, LAG[3] + 0.4, 140.0, 160.0), (LAG[2] + 0.4, 3.3, 140.0, LAG[3] + 0.4),
                                      )):
        K.bevel_box(f"lawn_{i}", (a, b, GROUND - 0.3), (c, d, GROUND), GRASS, bevel=0.0, segments=1)
    # docs/11 B5-1: Laptop and Ultra lawns on the faces the eye can reach (two-tone vertex colour, 12 mm over the flat Mobile
    # ground), each ending where the plain lawn takes over; grass tufts along the worn edges
    O.lawn("lawn_fine_w", x0 - 30.0, -24.0, x0, 3.3, z=GROUND, cell=3.0)
    O.lawn("lawn_fine_e", x1, -24.0, x1 + 30.0, 3.3, z=GROUND, cell=3.0)
    O.lawn("lawn_fine_s", x0 - 30.0, -27.0, x1 + 30.0, -24.7, z=GROUND, cell=2.4)
    O.grass_tufts("tufts_w", [[(x0 - 1.2, -22.0), (x0 - 1.2, 2.0)]], count=90, reach=9.0, z=GROUND, seed=61,
                  inside=(x0 - 30.0, -23.5, x0 - 0.4, 3.0))
    O.grass_tufts("tufts_e", [[(x1 + 1.2, -22.0), (x1 + 1.2, 2.0)]], count=90, reach=9.0, z=GROUND, seed=62,
                  inside=(x1 + 0.4, -23.5, x1 + 30.0, 3.0))
    # lagoon basin floor (seen faintly through the water) and coping on every shore
    K.bevel_box("lagoon_bed", (LAG[0] - 0.5, LAG[1] - 0.5, -1.6), (LAG[2] + 0.5, LAG[3] + 0.5, -1.3), CONC_D, bevel=0.0, segments=1)
    K.bevel_box("coping_s", (LAG[0] - 0.4, 3.3, -1.3), (LAG[2] + 0.4, LAG[1], Z0 + 0.012), TRAV, bevel=0.01, segments=1)
    K.bevel_box("coping_n", (LAG[0] - 0.4, LAG[3], -1.3), (LAG[2] + 0.4, LAG[3] + 0.4, GROUND + 0.012), TRAV, bevel=0.01, segments=1)
    K.bevel_box("coping_e", (LAG[2], LAG[1], -1.3), (LAG[2] + 0.4, LAG[3], GROUND + 0.012), TRAV, bevel=0.01, segments=1)
    K.bevel_box("coping_w", (LAG[0] - 0.4, 3.9, -1.3), (LAG[0], LAG[3], YR + 0.012), TRAV, bevel=0.01, segments=1)

# ------------------------------------------------------------------ boundaries: lagoon balustrade, west/east ends, south hedge
with part("grounds"):
    P.balustrade("lagoon_bal_w", [(LAG[0] - 0.2, 3.5), (STG[0] - 0.05, 3.5)], Z0 + 0.012, TRAV, pier_every=4.0)
    P.balustrade("lagoon_bal_e", [(VIP[2] + 0.05, 3.5), (PROM[2] + 0.2, 3.5)], Z0 + 0.012, TRAV, pier_every=4.0)
    T = K.Tiered("stage_vip_planter")
    P.planter(T, (STG[2] + VIP[0]) / 2, 3.6, Z0, 0.62, 0.6, 0.7, TRAV, LEAF, SOIL)
    T.finish(collide=False)
    K.col_box("stage_vip_planter", STG[2], 3.25, Z0, VIP[0], 3.95, Z0 + 0.9)
    P.balustrade("prom_end_w", [(PROM[0] - 0.2, WALK_S[1]), (PROM[0] - 0.2, PROM[3])], Z0, TRAV, pier_every=6.0)
    P.balustrade("prom_end_e", [(PROM[2] + 0.2, WALK_S[1]), (PROM[2] + 0.2, PROM[3] + 0.2)], Z0, TRAV, pier_every=6.0)
    O.hedge("hedge_s", (WALK_S[0], WALK_S[1] - 0.65, GROUND - 0.03), (WALK_S[2], WALK_S[1] - 0.05, 1.25), leaf=LEAF_D)
    K.col_box("walk_s_edge", WALK_S[0], WALK_S[1] - 0.06, Z0, WALK_S[2], WALK_S[1], Z0 + 1.2)
    # kerb under the hedge facing the walk (stone edging 12 mm proud)
    K.bevel_box("walk_s_edging", (WALK_S[0] - 0.012, WALK_S[1] - 0.062, GROUND - 0.05), (WALK_S[2] + 0.012, WALK_S[1], Z0 + 0.1), TRAV_D, bevel=0.0,
                segments=1)

# ------------------------------------------------------------------ 6a / 6b boundary wall with the precinct gate
with part("grounds"):
    BY0, BY1 = 3.3, 3.9
    # retaining plinth under the balustrade (precinct sits 0.30 above the promenade)
    for nm, (a, b) in (("w", (PREC[0], GATE[0] - 0.6)), ("e", (GATE[1] + 0.6, LAG[0] - 0.4))):
        K.bevel_box(f"bound_plinth_{nm}", (a, BY0, GROUND - 0.05), (b, BY1, YR + 0.1), TRAV_D, bevel=0.01, segments=1)
        P.balustrade(f"bound_bal_{nm}", [(a + 0.1, (BY0 + BY1) / 2), (b - 0.1, (BY0 + BY1) / 2)], YR + 0.1, TRAV, pier_every=5.0,
                     collide=False)
        K.col_box(f"bound_{nm}", a, BY0, Z0, b, BY1, YR + 1.2)
    # gate pylons with lanterns and a bronze cartouche, two travertine steps through the opening
    T = K.Tiered("gate_pylons")
    g, gl = T["mobile"], T["laptop"]
    for nm, xa in (("w", GATE[0] - 0.6), ("e", GATE[1])):
        g.box((xa, BY0 - 0.1, GROUND - 0.05), (xa + 0.6, BY1 + 0.1, 3.6), TRAV, bevel=0.02)
        g.box((xa - 0.06, BY0 - 0.16, 3.6), (xa + 0.66, BY1 + 0.16, 3.85), TRAV, bevel=0.03)
        gl.box((xa - 0.03, BY0 - 0.13, 0.25), (xa + 0.63, BY1 + 0.13, 0.55), TRAV, bevel=0.01)
        P.urn(g, xa + 0.3, (BY0 + BY1) / 2, 3.85, 0.9, TRAV)
        K.col_box(f"gate_pylon_{nm}", xa, BY0 - 0.1, Z0, xa + 0.6, BY1 + 0.1, 3.6)
        lb = P.bracket_lantern(f"gate_lamp_{nm}", (xa + 0.3, BY0 - 0.1, 2.75), "s", CAST, glass=LAMP)
        light(f"gate_lamp_{nm}", lb, [Z6A, Z6B], 3.5, 7.0, pool=(Z0, 4.0))
    T.finish(collide=False)
    C.face("PalaceGatePylonSouthFace", lagoon, (-22.70, 2.20, -3.19), (0, 0, 1), (.36, .60), BRONZE, .015)
    # The opposite face is at the actual back of the pylon (+X in the 6b frame).
    C.face("PalaceGatePylonNorthFace", rotunda, (BY1 + .112 - CY, 1.90, 2.30), (1, 0, 0), (.36, .60), BRONZE)
    K.bevel_box("gate_step_1", (GATE[0], BY0, Z0 - 0.3), (GATE[1], BY1, Z0 + 0.15), TRAV, bevel=0.0, segments=1)
    K.nav_box("gate_step", GATE[0], BY0, GATE[1], BY1, Z0 + 0.15)
    K.bevel_box("gate_step_2", (GATE[0], BY1 - 0.05, Z0 - 0.1), (GATE[1], BY1 + 0.3, YR + 0.012), TRAV, bevel=0.0, segments=1)
    # the gate leaf runs on the promenade side and stands open (rolled west behind the balustrade line)
    P.bronze_gate("palace_gate_6a_6b", GATE[0], GATE[1], BY0 - 0.2, Z0, 2.6, -4.2, Z6A, Z6B, "hotspot_6a_to_6b_whispering_rotunda",
                  iron=CAST, bronze=BRONZE, starts_open=True)

# ================================================================== GROUNDS: keynote stage, truss, LED wall, AV
with part("grounds"):
    sx0, sy0, sx1, sy1 = STG
    K.bevel_box("stage_deck", (sx0, sy0 - 0.012, -0.28), (sx1, sy1, ZSTAGE), STAGE, bevel=0.01, segments=1)
    K.nav_box("stage_deck", sx0 + 0.2, sy0, sx1 - 0.2, sy1 - 0.2, ZSTAGE)
    # front LED rim 12 mm proud of the fascia, and black skirting below the deck edge (Laptop pleats)
    K.bevel_box("stage_rim", (sx0, sy0 - 0.024, ZSTAGE - 0.06), (sx1, sy0 - 0.012, ZSTAGE - 0.02), CYAN, bevel=0.0, segments=1)
    K.bevel_box("stage_under", (sx0 + 0.3, LAG[1], WATER - 0.6), (sx1 - 0.3, sy1 - 0.3, -0.28), CAST, bevel=0.0, segments=1)
    for nm, (a, b) in (("w", (sx0, -1.5)), ("e", (1.5, sx1))):
        K.col_box(f"stage_front_{nm}", a, sy0 - 0.05, Z0, b, sy0 + 0.02, ZSTAGE - 0.05)
    P.utility_stair("stage_steps", (0.0, 2.5, Z0), "n", RISE, 0.8 / 3, 3.0, 3, mat=STAGE, rails=(), z_base=Z0 - 0.05)
    for nm, xa in (("w", -1.62), ("e", 1.5)):
        K.bevel_box(f"stage_cheek_{nm}", (xa, 2.5, Z0 - 0.02), (xa + 0.12, sy0 - 0.012, ZSTAGE - 0.03), STAGE, bevel=0.005, segments=1)
        K.col_box(f"stage_cheek_{nm}", xa, 2.5, Z0, xa + 0.12, sy0, ZSTAGE - 0.05)
    # lectern (2.8 m behind the founder's mark), stage monitors, potted palms
    T = K.Tiered("stage_dressing")
    g, gl = T["mobile"], T["laptop"]
    lx, ly = 0.0, 5.6
    g.box((lx - 0.45, ly - 0.264, ZSTAGE - 0.01), (lx + 0.45, ly + 0.28, ZSTAGE + 1.02), STAGE, bevel=0.03)
    g.slab([(lx - 0.55, ly - 0.42, ZSTAGE + 1.12), (lx + 0.55, ly - 0.42, ZSTAGE + 1.12), (lx + 0.55, ly + 0.3, ZSTAGE + 1.02),
            (lx - 0.55, ly + 0.3, ZSTAGE + 1.02)], 0.05, STAGE, normal_hint=(0, -0.3, 1))
    g.box((lx - 0.4, ly - 0.278, ZSTAGE + 0.15), (lx + 0.4, ly - 0.264, ZSTAGE + 0.22), CYAN)
    gl.lathe([(0.0, 0.0), (0.008, 0.0), (0.006, 0.38), (0.0, 0.38)], (lx, ly - 0.3, ZSTAGE + 1.08), CAST, segments=4)
    K.col_box("lectern", lx - 0.5, ly - 0.42, ZSTAGE, lx + 0.5, ly + 0.3, ZSTAGE + 1.15)
    for sxm in (-2.2, 2.2):
        g.slab([(sxm - 0.3, sy0 + 0.3, ZSTAGE + 0.02), (sxm + 0.3, sy0 + 0.3, ZSTAGE + 0.02), (sxm + 0.3, sy0 + 0.7, ZSTAGE + 0.36),
                (sxm - 0.3, sy0 + 0.7, ZSTAGE + 0.36)], 0.3, CAST, normal_hint=(0, -1, 1))
        K.col_box(f"stage_monitor_{'w' if sxm < 0 else 'e'}", sxm - .31, sy0 + .24, ZSTAGE,
                  sxm + .31, sy0 + .71, ZSTAGE + .37)
    C.face("PalaceLecternFascia", lagoon, (0, 1.20, -5.32), (0, 0, 1), (.72, .18), CAST, .018)
    # Recess the lectern body 16 mm so the signed fascia is the actual front.
    for sxm in (-4.3, 4.3):
        g.lathe([(0.0, 0.0), (0.24, 0.0), (0.28, 0.42), (0.0, 0.42)], (sxm, 9.6, ZSTAGE - 0.01), TRAV_D, segments=8)
        O.shrub(f"stage_palm_{'w' if sxm < 0 else 'e'}", (sxm, 9.6, ZSTAGE + 0.38), radius=0.45, height=1.1, leaf=LEAF)
        K.col_box(f"stage_palm_{'w' if sxm < 0 else 'e'}", sxm - 0.3, 9.3, ZSTAGE, sxm + 0.3, 9.9, ZSTAGE + 1.4)
    T.finish(collide=False)
    # truss: four towers, front and back beams at 7.2 m, LED wall hung from the back beam, line arrays on the front towers
    T = K.Tiered("stage_truss")
    g, gl = T["mobile"], T["laptop"]
    TRUSS = ("castIron", "8a8c90")
    zt = ZSTAGE + 6.6
    towers = [(-5.25, 3.7), (5.25, 3.7), (-5.25, 10.25), (5.25, 10.25)]
    for i, (tx, ty) in enumerate(towers):
        g.box((tx - 0.3, ty - 0.3, ZSTAGE - 0.01), (tx + 0.3, ty + 0.3, ZSTAGE + 0.03), TRUSS)
        P.truss(g, (tx, ty, ZSTAGE + 0.03), (tx, ty, zt + 0.15), 0.3, TRUSS, gl)
        K.col_box(f"truss_tower_{i}", tx - 0.2, ty - 0.2, ZSTAGE, tx + 0.2, ty + 0.2, zt)
    for (ax, ay), (bx, by) in ((towers[0], towers[1]), (towers[2], towers[3]), (towers[0], towers[2]), (towers[1], towers[3])):
        P.truss(g, (ax, ay, zt), (bx, by, zt), 0.3, TRUSS, gl)
    # spot cans on the front beam
    for k in range(8):
        px = -4.2 + k * 1.2
        g.add(K._p_lathe([(0.0, 0.0), (0.1, 0.0), (0.12, 0.32), (0.0, 0.32)], segments=8), CAST,
              P._tr(px, 3.7, zt - 0.2) @ P._rx(2.4))
        g.add(K._p_lathe([(0.0, 0.0), (0.105, 0.0), (0.105, 0.012), (0.0, 0.012)], segments=8), GLOW,
              P._tr(px, 3.7, zt - 0.2) @ P._rx(2.4) @ P._tr(0, 0, 0.32))
    # LED wall: dark frame, glowing face 12 mm in front of it, a slim rigging bar to the beam
    g.box((-3.8, 10.25, ZSTAGE + 1.5), (3.8, 10.45, ZSTAGE + 5.8), CAST)
    g.box((-3.7, 10.226, ZSTAGE + 1.6), (3.7, 10.238, ZSTAGE + 5.7), SCREEN)
    # docs/11 B5-7: the slide. Keynote art is a `painting*` canvas with 0..1 UVs (the engine paints it; nothing in it is a name or a
    # hardcoded string), inset 0.3 m inside the glowing LED bezel, with 0.5 m module seams over it (the module seams are Laptop detail)
    cvx0, cvx1, cvz0, cvz1 = -3.4, 3.4, ZSTAGE + 1.9, ZSTAGE + 5.4
    g.box((cvx0, 10.212, cvz0), (cvx1, 10.224, cvz1), "paintingSeascape",
          uv=lambda co, n: ((co.x - cvx0) / (cvx1 - cvx0), 1.0 - (co.z - cvz0) / (cvz1 - cvz0)))
    for k in range(1, 14):
        xs = cvx0 + 0.5 * k
        gl.box((xs - 0.006, 10.2, cvz0 + 0.01), (xs + 0.006, 10.2135, cvz1 - 0.01), CAST)
    for k in range(1, 7):
        zs = cvz0 + 0.5 * k
        gl.box((cvx0 + 0.01, 10.2, zs - 0.006), (cvx1 - 0.01, 10.2135, zs + 0.006), CAST)
    for sxm in (-3.0, 3.0):
        g.box((sxm - 0.02, 10.33, ZSTAGE + 5.8), (sxm + 0.02, 10.37, zt - 0.15), CAST)
    K.col_box("led_wall", -3.8, 10.2, ZSTAGE, 3.8, 10.5, ZSTAGE + 5.8)
    for sxm in (-4.75, 4.75):
        for k in range(4):
            P.speaker_box(g, gl, sxm, 3.95, ZSTAGE + 3.6 + k * 0.62, -math.pi / 2 + (0.06 if sxm < 0 else -0.06) + math.pi, w=0.6, d=0.45,
                          h=0.6)
        g.box((sxm - 0.02, 3.93, ZSTAGE + 6.08), (sxm + 0.02, 3.97, zt - 0.15), CAST)
    # vertical banners hung on the outside of the front towers
    for sign, label in ((-1, "West"), (1, "East")):
        x = sign * 5.625
        C.face(f"PalaceStageBanner{label}", lagoon, (x, 4.55, -3.70), (sign, 0, 0), (.90, 4.80), BANNER, .010)
        for z in (2.15, 6.95):
            back = x - sign * .0195
            g.box((min(sign * 5.36, back), 3.67, z - .021), (max(sign * 5.36, back), 3.73, z + .021), TRUSS)
            g.box((back - .010, 3.225, z - .021), (back + .010, 4.175, z + .021), TRUSS)
    # Six neutral frieze targets hang in front of the screen's lower module row.
    for i, x in enumerate((-4.5, -2.7, -.9, .9, 2.7, 4.5), 1):
        C.face(f"PalaceFriezeFace{i:02d}", lagoon, (x, 3.10, -9.95), (0, 0, 1), (.57, .19), BRONZE, .028)
        g.box((x - .035, 9.97, ZSTAGE - .01), (x + .035, 10.09, 3.065), TRUSS)
        g.box((x - .22, 9.976, 3.025), (x + .22, 10.09, 3.164), CAST)
    T.finish(collide=False)
    light("stage_key", (0.0, 4.6, ZSTAGE + 5.8), [Z6A], 7.0, 9.0, WARM["cool"])
    light("stage_wash", (0.0, 8.4, ZSTAGE + 5.8), [Z6A], 4.0, 8.0, "9ab8e8", min_tier="laptop")

# ------------------------------------------------------------------ audience chairs, FOH desk, searchlight console, holo pedestal
with part("grounds"):
    T = K.Tiered("audience_chairs")
    g, gl = T["mobile"], T["laptop"]
    for side in (-1, 1):
        for row in range(5):
            for col in range(4):
                px = side * (1.3 + col * 0.6)
                py = -1.3 - row * 1.0
                P.folding_chair(g, gl, px, py, Z0, math.pi / 2, CAST, CHAIR)
        K.col_box(f"chairs_{'w' if side < 0 else 'e'}", min(side * 1.0, side * 3.6), -5.65, Z0, max(side * 1.0, side * 3.6), -1.0, Z0 + 0.9)
    T.finish(collide=False)
    # FOH mixing position behind the audience (west side)
    T = K.Tiered("foh_desk")
    g, gl = T["mobile"], T["laptop"]
    fx, fy = -8.2, -8.2
    g.box((fx - 1.1, fy - 0.45, Z0 - 0.02), (fx + 1.1, fy + 0.45, Z0 + 0.8), CAST, bevel=0.02)
    g.slab([(fx - 0.95, fy - 0.35, Z0 + 0.82), (fx + 0.95, fy - 0.35, Z0 + 0.82), (fx + 0.95, fy + 0.35, Z0 + 0.98),
            (fx - 0.95, fy + 0.35, Z0 + 0.98)], 0.03, STAGE, normal_hint=(0, -0.3, 1))
    for k in range(4):
        gl.box((fx - 0.85 + k * 0.45, fy - 0.2, Z0 + 0.9), (fx - 0.5 + k * 0.45, fy + 0.25, Z0 + 0.92), CYAN)
    g.box((fx - 0.5, fy + 0.3, Z0 + 0.98), (fx + 0.5, fy + 0.34, Z0 + 1.55), CAST)
    g.box((fx - 0.45, fy + 0.288, Z0 + 1.02), (fx + 0.45, fy + 0.3, Z0 + 1.5), SCREEN)
    P.road_case(g, gl, fx + 1.75, fy, Z0, 0.9, 0.6, 0.7, CAST, TRAV_D)
    P.road_case(g, gl, fx + 1.75, fy, Z0 + 0.724, 0.7, 0.5, 0.45, STAGE, TRAV_D)
    P.road_case(g, gl, fx - 1.7, fy + 0.2, Z0, 0.7, 0.9, 0.6, STAGE, TRAV_D)
    T.finish(collide=False)
    K.col_box("foh_desk", fx - 2.1, fy - 0.5, Z0, fx + 2.25, fy + 0.65, Z0 + 1.55)
    # 1915 searchlight cabinet. The control face swaps out when the live puzzle mounts.
    T = K.Tiered("searchlight_console")
    g, gl = T["mobile"], T["laptop"]
    C.box(g, lagoon, (-7.05, -.02, 1.42), (-4.75, 1.16, 2.438), BRONZE, bevel=.018)
    C.box(g, lagoon, (-7.027, 1.155, 1.44), (-4.773, 1.24, 2.425), STAGE, bevel=.01)
    C.box(g, lagoon, (-6.80, .57, 2.430), (-6.00, .83, 2.453), TRAV_D)
    C.box(g, lagoon, (-6.50, .69, 2.450), (-6.30, .73, 2.48), CAST)
    C.searchlight_controls(lagoon, (-5.90, 1.057, 2.48), BRONZE)
    for i, x in enumerate((-6.75, -6.19, -5.63, -5.07), 1):
        # Neutral barrel and rim, with a dark glass recess pointed toward the stage.
        g.lathe([(0, 0), (.085, 0), (.065, .17), (0, .17)], lagoon(x, 1.24, 2.04), CAST, segments=8)
        barrel = P._tr(*lagoon(x, 1.57, 2.03)) @ P._rx(-math.pi / 2 + .087)
        g.lathe([(.111, -.27), (.174, -.27), (.169, -.15), (.181, .21), (.185, .26),
                 (.147, .26), (.144, .20), (.111, -.27)], (0, 0, 0), BRONZE, M=barrel, segments=12)
        g.lathe([(0, .192), (.145, .192), (.145, .197), (0, .197)], (0, 0, 0), STAGE, M=barrel, segments=12)
        C.box(g, lagoon, (x - .135, 1.403, 2.241), (x + .135, 1.53, 2.418), CAST)
        C.face(f"PalaceScintillatorHeadFace{i:02d}", lagoon, (x, 1.46, 2.43), (0, 0, 1), (.24, .08), BRONZE)
    C.box(g, lagoon, (-4.64, -.02, 2.058), (-4.56, 1.21, 2.110), CAST)
    C.box(g, lagoon, (-4.629, 1.196, 2.104), (-4.571, 1.210, 2.128), CAST)
    C.face("PalaceMaybeckChartTray", lagoon, (-4.60, 1.235, 2.135), (0, .375, .927), (.56, .43), CAST, .025)
    shelf = (-5.12, 1.08, 2.68)
    C.face("PalaceGoboSideShelf", lagoon, shelf, (0, 1, 0), (.61, .47), WOOD, .044)
    for x in (-5.36, -4.88):
        C.box(g, lagoon, (x - .025, .78, 2.43), (x + .025, 1.05, 2.52), CAST)
        C.box(g, lagoon, (x - .025, 1.010, 2.50), (x + .025, 1.045, 2.86), CAST)
    C.gobo_crate(lagoon, shelf)
    gl.box((-4.75, -1.4, -.01), (2.0, -1.3, .03), CAST)
    T.finish(collide=False)
    C.collider("searchlight_console", lagoon, (-7.05, 0, 1.42), (-4.75, 1.72, 2.435))
    C.collider("gobo_shelf", lagoon, (-5.425, .78, 2.45), (-4.815, 1.078, 2.908))
    C.collider("chart_stand", lagoon, (-4.64, 0, 2.058), (-4.56, 1.12, 2.11))
    light("console_glow", (-5.9, -3.1, 2.2), [Z6A], 2.5, 5.0, WARM["amber"], min_tier="laptop")
    # holographic 1906 point-cloud pedestal (legacy (5.8, 1.6)): the projection itself is a React prop
    hx_, hy_ = LF(Z6A, 5.8, 1.6)
    T = K.Tiered("holo_pedestal")
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(1.28, 0.0), (1.28, 0.12), (1.18, 0.2), (1.15, 0.92), (1.173, 1.0), (1.173, 1.10), (0.0, 1.10)], (hx_, hy_, Z0 - 0.02), STAGE,
            segments=20)
    g.lathe([(1.0, 0.0), (1.1, 0.0), (1.1, 0.012), (1.0, 0.012)], (hx_, hy_, Z0 + 1.081), CYAN, segments=20)
    g.lathe([(0.0, 0.0), (0.3, 0.0), (0.3, 0.012), (0.0, 0.012)], (hx_, hy_, Z0 + 1.081), CYAN, segments=12)
    T.finish(collide=False)
    C.face("PalaceHoloBezelFace", lagoon, (5.80, .99, 2.78), (0, 0, 1), (.39, .13), CAST, .068)
    K.col_box("holo_pedestal", hx_ - 1.17, hy_ - 1.171, Z0, hx_ + 1.17, hy_ + 1.17, Z0 + 1.08)
    light("holo_glow", (hx_, hy_, Z0 + 2.2), [Z6A], 2.2, 5.0, WARM["cyan"], min_tier="laptop")

# ------------------------------------------------------------------ matcha tent with the SDR tripod, VIP backstage marquee
with part("grounds"):
    mx, my = LF(Z6A, 8.8, 6.2)
    T = K.Tiered("matcha_tent")
    g, gl = T["mobile"], T["laptop"]
    P.popup_tent(T, mx - 1.7, my - 1.7, mx + 1.7, my + 1.3, Z0, 2.4, LINEN_W, CHAIR, "matcha_tent")
    # Public serving counter. Its z+ lip is open above the worktop and readable from the aisle.
    g.box((mx - 1.4, my - .72, -.02), (mx + 1.4, my + .7, 1.0), WOOD, bevel=.02)
    C.face("PalaceMatchaCounter", lagoon, (8.80, 1.05, 6.20), (0, 1, 0), (2.9, 1.5), CHAIR, .05)
    for k in range(3):
        g.lathe([(0, 0), (.065, 0), (.092, .028), (.127, .099), (.117, .1),
                 (.08, .04), (0, .028)], (mx - 1.08 + k * .28, my - .39, 1.05), PORC,
                segments=12, color=("6e8954", "d1cab7", "769b98")[k])
    whisk_base = (mx - .45, my - .59, 1.05)
    g.lathe([(0, 0), (.043, 0), (.053, .016), (.032, .026), (.025, .147), (.020, .155), (0, .155)],
            whisk_base, WOOD, segments=10)
    for j in range(10):
        ang = j * math.tau / 10
        dx, dy = math.cos(ang), math.sin(ang)
        C.rod(g, (whisk_base[0] + .019 * dx, whisk_base[1] + .019 * dy, 1.179),
              (whisk_base[0] + .056 * dx, whisk_base[1] + .056 * dy, 1.279), .0028, CHAIR, 4, "cbae75")
    g.prism([(-.061, 0), (.061, 0), (.061, .168), (.0, .219), (-.061, .168)],
            (mx + 1.02, my - .34, 1.05), (0, 1, 0), (0, 0, 1), (.105, 0, 0), CHAIR, color="d4c198")
    g.box((mx + 1.032, my - .404, 1.09), (mx + 1.113, my - .399, 1.155), CHAIR, color="709281")
    for x in (8.55, 9.05):
        C.box(g, lagoon, (x - .015, 1.05, 6.79), (x + .015, 1.51, 6.857), CAST)
    C.face("PalaceMatchaMenuFace", lagoon, (8.80, 1.46, 6.87), (0, 0, 1), (.624, .26), WOOD, .025)
    g.box((mx - 1.3, my + .95, -.02), (mx + 1.3, my + 1.2, .9), WOOD, bevel=.01)
    T.finish(collide=False)
    K.col_box("matcha_bar", mx - 1.45, my - .735, Z0, mx + 1.45, my + .75, 1.05)
    K.col_box("matcha_back_cabinet", mx - 1.3, my + .95, Z0, mx + 1.3, my + 1.2, .9)
    tlb = Vector((mx, my, Z0 + 2.3))
    light("matcha_bulb", tlb, [Z6A], 2.5, 5.0, WARM["lamp"])
    # directional SDR antenna on a tripod, behind the tent (legacy (10.2, 4.5) -> north of the bar)
    sdx, sdy = LF(Z6A, 10.2, 4.5)
    T = K.Tiered("sdr_tripod")
    g, gl = T["mobile"], T["laptop"]
    for k in range(3):
        a = k * 2 * math.pi / 3
        g.add(K._p_lathe([(0.0, 0.0), (0.012, 0.0), (0.012, 1.3), (0.0, 1.3)], segments=4), CAST,
              P._tr(sdx + 0.38 * math.cos(a), sdy + 0.38 * math.sin(a), Z0 - 0.02) @ P._rz(a) @ P._ry(-0.28))
    g.lathe([(0.0, 0.0), (0.018, 0.0), (0.018, 0.6), (0.0, 0.6)], (sdx, sdy, Z0 + 1.15), CAST, segments=5)
    g.add(K._p_lathe([(0.0, 0.0), (0.01, 0.0), (0.01, 0.9), (0.0, 0.9)], segments=4), CAST, P._tr(sdx, sdy - 0.45, Z0 + 1.7) @ P._rx(-math.pi / 2))
    for k in range(6):
        g.box((sdx - 0.18 + 0.02 * k, sdy - 0.4 + k * 0.16, Z0 + 1.69), (sdx + 0.18 - 0.02 * k, sdy - 0.385 + k * 0.16, Z0 + 1.71), CAST)
    C.box(g, lagoon, (10.16, .959, 4.278), (10.539, 1.199, 4.722), CAST, bevel=.016)
    C.face("PalaceSdrReceiverFace", lagoon, (10.55, 1.08, 4.50), (1, 0, 0), (.33, .11), STAGE)
    C.rod(g, lagoon(10.27, 1.19, 4.34), lagoon(10.29, 1.49, 4.49), .012, CAST)
    C.rod(g, lagoon(10.29, 1.49, 4.49), lagoon(10.20, 1.70, 4.50), .012, CAST)
    T.finish(collide=False)
    C.collider("sdr_tripod_legs", lagoon, (9.98, 0, 4.2), (10.425, .83, 4.82))
    C.collider("sdr_receiver", lagoon, (10.14, .92, 4.27), (10.535, 1.23, 4.73))
    # VIP backstage: timber deck over the lagoon under a marquee open to the promenade; compute rack enclosure,
    # drone docking case, a lounge behind
    vx0, vy0, vx1, vy1 = VIP
    T = K.Tiered("vip_deck")
    g, gl = T["mobile"], T["laptop"]
    g.box((vx0, vy0, Z0 - 0.12), (vx1, vy1, Z0), PLANK)
    for px in (vx0 + 0.3, (vx0 + vx1) / 2, vx1 - 0.3):
        for py in (vy0 + 1.4, vy1 - 0.3):
            g.lathe([(0.0, 0.0), (0.16, 0.0), (0.15, -0.12 - (Z0 + 0.12 - WATER) - 0.8), (0.0, -0.12 - (Z0 + 0.12 - WATER) - 0.8)],
                    (px, py, Z0 - 0.12), WOOD, segments=6)
    g.box((vx0, vy1, Z0 - 0.4), (vx1, vy1 + 0.025, Z0 - 0.03), WOOD)
    g.box((vx0 - 0.025, vy0 + 0.4, Z0 - 0.4), (vx0, vy1, Z0 - 0.03), WOOD)
    g.box((vx1, vy0 + 0.4, Z0 - 0.4), (vx1 + 0.025, vy1, Z0 - 0.03), WOOD)
    P.marquee(T, vx0, 2.4, vx1, vy1, Z0, 2.8, LINEN_W, CHAIR, open_side="s")
    T.finish(collide=False)
    K.nav_box("vip_deck", vx0 + 0.07, vy0, vx1 - 0.07, vy1 - 0.07, Z0)
    rx, ry = LF(Z6A, 9.3, -3.9)
    T = K.Tiered("compute_rack")
    g, gl = T["mobile"], T["laptop"]
    g.box((rx - 1.45, ry - .8, -.02), (rx + 1.45, ry + .8, 2.4), STAGE, bevel=.02)
    for k in range(3):
        bx = rx - .95 + k * .95
        g.box((bx - .42, ry - .812, .15), (bx + .42, ry - .8, 2.25), CAST)
        for j in range(10):
            y = .3 + j * .19
            if k == 1 and .89 < y < 1.50:
                continue
            (g if j % 2 == 0 else gl).box((bx - .36, ry - .83, y), (bx + .36, ry - .812, y + .1), STAGE)
            gl.box((bx + .25, ry - .842, y + .03), (bx + .31, ry - .83, y + .07), CYAN)
    # Four jambs define the recess. Keep the entire 0.60 x 0.40 screen field planar.
    for x in (8.954, 9.60):
        C.box(g, lagoon, (x, 1.027, -3.089), (x + .046, 1.473, -3.01), CAST)
    for y in (1.018, 1.45):
        C.box(g, lagoon, (9.0, y, -3.09), (9.60, y + .032, -3.015), CAST)
    C.face("PalaceVipScreenRecess", lagoon, (9.30, 1.25, -3.04), (0, 0, 1), (.60, .40), STAGE, .052)
    C.vip_devices(lagoon, STAGE)
    C.box(g, lagoon, (7.816, -.015, -2.70), (7.884, 1.58, -2.552), CAST)
    C.face("PalaceVipCurtainSign", lagoon, (7.85, 1.50, -2.54), (0, 0, 1), (.60, .20), STAGE, .028)
    T.finish(collide=False)
    C.collider("compute_rack", lagoon, (7.85, 0, -4.70), (10.75, 2.4, -3.055))
    C.collider("vip_sign_post", lagoon, (7.816, 0, -2.70), (7.884, 1.59, -2.552))
    dx_, dy_ = LF(Z6A, 10.4, -2.2)
    T = K.Tiered("drone_case")
    g, gl = T["mobile"], T["laptop"]
    P.road_case(g, gl, dx_, dy_, Z0, 1.10, .95, .62, CAST, TRAV_D)
    C.face("PalaceDroneDockFace", lagoon, (10.40, .48, -1.715), (0, 0, 1), (.51, .17), STAGE, .024)
    # Twin physical strobe rails attached to the charging deck lid.
    for x in (dx_ - .43, dx_ + .43):
        g.box((x - .026, dy_ - .26, .62), (x + .026, dy_ + .26, .661), CAST)
        g.box((x - .022, dy_ - .245, .661), (x + .022, dy_ + .245, .676), CYAN)
    C.box(g, lagoon, (10.25, .715, -2.31), (10.54, .81, -2.08), STAGE, bevel=.025)
    C.box(g, lagoon, (10.33, .74, -2.09), (10.47, .795, -2.061), CAST, bevel=.008)
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = dx_ + sx * .263, dy_ + sy * .203
            C.rod(g, (dx_, dy_, .754), (x, y, .759), .021, CAST)
            g.lathe([(0, 0), (.042, 0), (.043, .069), (.034, .088), (0, .092)], (x, y, .725), CAST, segments=8)
            g.box((x - .112, y - .011, .806), (x + .112, y + .011, .82), STAGE,
                  P._tr(x, y, 0) @ P._rz(sx * sy * .64) @ P._tr(-x, -y, 0))
            g.box((x - .021, y - .017, .619), (x + .021, y + .017, .734), CAST)
    tether = [lagoon(*p) for p in ((10.54, .743, -2.18), (10.68, .692, -2.29), (10.73, .629, -2.22),
                                   (10.66, .635, -2.03), (10.58, .633, -2.012))]
    for start, end in zip(tether, tether[1:]):
        C.rod(g, start, end, .009, CAST)
    T.finish(collide=False)
    C.collider("drone_case", lagoon, (9.85, 0, -2.675), (10.95, .805, -1.733))
    # lounge behind the rack: two low sofas and a table
    T = K.Tiered("vip_lounge")
    g, gl = T["mobile"], T["laptop"]
    for sxm in (7.4, 11.3):
        g.box((sxm - 0.45, 5.4, Z0 - 0.01), (sxm + 0.45, 7.0, Z0 + 0.42), LEATHER, bevel=0.06)
        g.box((sxm - 0.45 + (0.0 if sxm < 9 else 0.65), 5.4, Z0 + 0.42), (sxm - 0.45 + (0.25 if sxm < 9 else 0.9), 7.0, Z0 + 0.8), LEATHER,
              bevel=0.06)
        K.col_box(f"vip_sofa_{int(sxm)}", sxm - 0.45, 5.4, Z0, sxm + 0.45, 7.0, Z0 + 0.8)
    g.box((8.8, 5.7, Z0 - 0.01), (9.9, 6.7, Z0 + 0.4), CHAIR, bevel=0.02)
    g.lathe([(0.0, 0.0), (0.05, 0.0), (0.06, 0.12), (0.0, 0.12)], (9.35, 6.2, Z0 + 0.4), PORC, segments=8)
    K.col_box("vip_table", 8.8, 5.7, Z0, 9.9, 6.7, Z0 + 0.45)
    T.finish(collide=False)
    light("vip_lamp", (9.35, 5.2, Z0 + 2.5), [Z6A], 3.0, 6.0, WARM["lamp"])

# ------------------------------------------------------------------ promenade lamps, banners, urns, benches, transit signs, van
with part("grounds"):
    for i, (x, y) in enumerate(((-31.0, 2.6), (-19.0, 2.6), (-7.0, 2.6), (15.5, 2.6), (24.0, 2.6), (33.0, 2.6),
                                (-27.0, -12.4), (-16.0, -12.4), (-6.5, -12.4), (6.5, -12.4), (16.0, -12.4), (27.0, -12.4))):
        b = K.street_lamp(f"prom_lamp_{i}", (x, y, Z0), height=4.2, iron=CAST)
        light(f"prom_lamp_{i}", b, [Z6A], 5.0, 9.0, pool=6.5)
    T = K.Tiered("prom_banners")
    g, gl = T["mobile"], T["laptop"]
    for i, x in enumerate((-21.5, -11.0, 11.0, 21.5, 31.0)):
        g.lathe([(0.0, 0.0), (0.05, 0.0), (0.04, 5.4), (0.0, 5.45)], (x, -12.6, Z0 - 0.02), CAST, segments=6)
        g.box((x - 0.012, -12.55, Z0 + 2.4), (x + 0.012, -11.75, Z0 + 5.0), BANNER)
        g.box((x - 0.02, -12.6, Z0 + 4.98), (x + 0.02, -11.7, Z0 + 5.04), CAST)
        K.col_box(f"banner_pole_{i}", x - 0.08, -12.68, Z0, x + 0.08, -12.52, Z0 + 2.4)
    T.finish(collide=False)
    T = K.Tiered("prom_urns")
    g, gl = T["mobile"], T["laptop"]
    for i, x in enumerate((-15.0, 14.0, 20.0, 28.0)):
        g.box((x - 0.4, 2.55, Z0 - 0.02), (x + 0.4, 3.25, Z0 + 0.9), TRAV, bevel=0.02)
        gl.box((x - 0.44, 2.51, Z0 + 0.82), (x + 0.44, 3.29, Z0 + 0.92), TRAV, bevel=0.01)
        P.urn(g, x, 2.9, Z0 + 0.92, 1.0, TRAV, segments=8)
        O.shrub(f"prom_urn_shrub_{i}", (x, 2.9, Z0 + 1.58), radius=0.3, height=0.45, leaf=LEAF, tier_level="laptop")
        K.col_box(f"prom_urn_{i}", x - 0.42, 2.53, Z0, x + 0.42, 3.27, Z0 + 1.7)
    T.finish(collide=False)
    T = K.Tiered("prom_planters")
    for i, (x, y) in enumerate(((-24.0, -11.7), (-13.5, -11.7), (13.5, -11.7), (24.0, -11.7), (33.0, -11.7), (-30.0, -2.0), (33.5, -4.0))):
        P.planter(T, x, y, Z0, 1.6, 0.8, 0.6, TRAV, LEAF, SOIL)
        K.col_box(f"prom_planter_{i}", x - 0.82, y - 0.42, Z0, x + 0.82, y + 0.42, Z0 + 1.1)
    T.finish(collide=False)
    T = K.Tiered("prom_benches")
    g, gl = T["mobile"], T["laptop"]
    for i, (x, y, phi) in enumerate(((-30.5, 1.2, math.pi / 2), (-18.5, 1.2, math.pi / 2), (18.0, 1.4, math.pi / 2),
                                     (27.0, 1.4, math.pi / 2))):
        M = P._tr(x, y, Z0) @ P._rz(phi - math.pi / 2)
        for sxm in (-0.8, 0.8):
            g.prism([(-0.24, 0.0), (-0.2, 0.0), (-0.16, 0.38), (0.2, 0.38), (0.22, 0.0), (0.26, 0.0), (0.24, 0.42), (0.26, 0.62),
                     (-0.18, 0.86), (-0.22, 0.84), (-0.2, 0.42)], (sxm - 0.02, 0, -0.02), (0, 1, 0), (0, 0, 1), (0.04, 0, 0), CAST, M)
        for k in range(4):
            g.box((-0.9, -0.2 + k * 0.1, 0.4), (0.9, -0.12 + k * 0.1, 0.43), WOOD, M)
        for k in range(2):
            g.box((-0.9, -0.25, 0.52 + k * 0.14), (0.9, -0.22, 0.62 + k * 0.14), WOOD, M)
        lo, hi = K._aabb(M, -0.95, -0.3, 0.0, 0.95, 0.3, 0.9)
        K.col_box(f"prom_bench_{i}", *lo, *hi)
    T.finish(collide=False)
    # driverless pick-up point at the kerb: two sign posts (the transit links) and a robotaxi waiting
    T = K.Tiered("pickup_point")
    g, gl = T["mobile"], T["laptop"]
    for i, x in enumerate((-1.8, 1.8)):
        g.lathe([(0.0, 0.0), (0.05, 0.0), (0.05, 2.7), (0.0, 2.7)], (x, -12.75, Z0 - 0.02), CAST, segments=6)
        g.box((x - 0.35, -12.8, Z0 + 1.95), (x + 0.35, -12.7, Z0 + 2.65), STAGE, bevel=0.01)
        label = "West" if i == 0 else "East"
        C.face(f"PalacePickupPost{label}Face", lagoon, (x, 2.30, 12.688), (0, 0, -1), (.60, .60), STAGE)
        C.face(f"PalacePickupPost{label}Reverse", lagoon, (x, 2.30, 12.812), (0, 0, 1), (.60, .60), STAGE)
        K.col_box(f"pickup_post_{i}", x - 0.1, -12.85, Z0, x + 0.1, -12.65, Z0 + 2.7)
    T.finish(collide=False)
    # the Wayfarer waiting at the kerb (docs/13). Its body is one material (paint, with the glass and charcoal
    # parts darkened by vertex colour) in its own chunk seen from the drop-off zone only: the rotunda zone has
    # no Mobile triangles to spare and 6a one Mobile draw call. Lamps, running light and dome ring stay in
    # this grounds chunk on emissive tints it already draws (warm white with a red lens on the tail, plus sign cyan).
    G = K.Tiered("wayfarer_kerb_glow")
    with part("kerb"):
        T = K.Tiered("wayfarer_kerb")
        lo, hi = V.wayfarer(T, (4.2, -14.25, ZLANE - 0.01), 0.0, glow=G,
                            look={V.LAMP: GLOW, V.CYAN: CYAN, V.RED: GLOW})
        K.col_box("robotaxi", lo.x, lo.y, ZLANE, hi.x, hi.y, hi.z)
        # Dissolve only coplanar panels on the same material/normal side of the hero shell.
        car = T["mobile"].bm
        car.normal_update()
        bmesh.ops.dissolve_limit(car, angle_limit=1e-5, verts=car.verts[:], edges=car.edges[:],
                                 delimit={"MATERIAL", "NORMAL", "SHARP"})
        # The distant pair sits beyond the end balustrade, outside the playable lane.
        for x in (38.75, 44.16):
            C.distant_ev(T["laptop"], x, -14.25, V.PAINT)
        T.finish(collide=False)
    K.bevel_box("kerb_lane_extension", (36, -20.85, -.36), (48.5, -13.15, ZLANE), ASPH, bevel=0,
                tier_level="laptop")
    G.finish(collide=False)

# ------------------------------------------------------------------ city beyond: Marina boulevard and houses, east pavilion, exhibition hall
with part("grounds"):
    K.bevel_box("blvd", (-141.0, -35.0, GROUND - 0.2), (141.0, -27.0, GROUND + 0.02), ASPH, bevel=0.0, segments=1)
    K.bevel_box("blvd_walk", (-141.5, -38.0, GROUND - 0.2), (141.5, -35.0, GROUND + 0.15), PAVE, bevel=0.0, segments=1)
    for i, x in enumerate(range(-54, 64, 18)):
        O.tree(f"blvd_tree_{i}", (float(x), -25.6, GROUND), kind="broadleaf", height=9.0, leaf=LEAF, seed=200 + i, collide=False,
               density=0.3)
    tints = [STUCCO, STUCCO2, ("stucco", "e2d6be"), ("stucco", "c8b8a0")]
    # Marina houses (docs/11 B5-5): A4 facades with real reveals and lit room panes at the far LOD (the nearest eye is 14 m
    # away), a canted-looking bay 0.6 m proud on every second house, and a hipped tile roof on a solid body behind.
    for i, xx in enumerate(range(-63, 63, 9)):
        x0h, x1h = float(xx) + 0.02, float(xx) + 8.98
        zg = GROUND + 0.15
        storey = (3.1, 2.9, 3.0)[i % 3]
        top = 3.1 + 2 * storey
        O.facade(f"marina_house_{i}", x0h, x1h, -38.0, zg, storeys=3, style="stucco", facing="n", ground="windows", ground_h=3.1,
                 storey_h=storey, bays=3, window=(1.0, 1.6), sill_h=0.85, body=tints[i % 4], trim=CHAIR, base=TRAV_D, parapet=0.0,
                 cornice=0.4, pilaster=(0.3, 0.1), far=True, collide=False)
        T = K.Tiered(f"marina_body_{i}")
        T["mobile"].box((x0h, -48.0, zg - 0.05), (x1h, -38.0 - O.FACADE_BACK, zg + top + 0.26), tints[i % 4])
        T.finish(collide=False)
        K.hip_roof(f"marina_roof_{i}", x0h, -48.0, x1h, -38.0 - O.FACADE_BACK + 0.4, zg + top + 0.26, pitch_deg=28.0, overhang=0.4,
                   roof=ROOF, ridge_mat=TRAV_D)
        if i % 2 == 0:
            xc = (x0h + x1h) / 2
            O.facade(f"marina_bay_{i}", xc - 1.0, xc + 1.0, -37.4, zg, storeys=3, style="stucco", facing="n", ground="blank",
                     ground_h=3.1, storey_h=storey - 0.06, bays=1, window=(1.2, 1.6), sill_h=0.85, body=tints[i % 4], trim=CHAIR, base=TRAV_D,
                     parapet=0.0, cornice=0.3, pilaster=(0.2, 0.08), far=True, collide=False)
    # east pavilion across the lagoon (a long low arcaded hall facing west)
    T = K.Tiered("east_pavilion")
    g, gl = T["mobile"], T["laptop"]
    ex = 60.0
    g.box((ex, -20.0, GROUND - 0.1), (ex + 14.0, 50.0, 9.0), STUCCO)
    g.box((ex - 0.4, -20.4, 9.0), (ex + 14.0, 50.4, 9.6), TRAV, bevel=0.04)
    g.slab([(ex - 0.2, -20.2, 9.6), (ex - 0.2, 50.2, 9.6), (ex + 7.0, 50.2, 12.4), (ex + 7.0, -20.2, 12.4)], 0.2, ROOF, normal_hint=(-1, 0, 1))
    Mw = K._axes_frame((ex, 50.0, 0.0), (0, -1, 0), (-1, 0, 0))
    for k in range(10):
        a0 = 2.0 + k * 7.0
        P.arched_window(g, gl, Mw, a0, a0 + 3.0, GROUND + 1.2, GROUND + 6.8, TRAV, HALL_WIN)
    T.finish(collide=False)
    # exhibition hall behind the colonnade (north-west), its long arcaded front facing south-east
    T = K.Tiered("exhibition_hall")
    g, gl = T["mobile"], T["laptop"]
    hy = 64.0
    g.box((-90.0, hy, GROUND - 0.1), (-8.0, hy + 22.0, 16.0), STUCCO2)
    g.box((-90.4, hy - 0.4, 16.0), (-7.6, hy + 22.4, 16.8), TRAV, bevel=0.05)
    g.slab([(-90.2, hy - 0.2, 16.8), (-7.8, hy - 0.2, 16.8), (-7.8, hy + 11.0, 21.0), (-90.2, hy + 11.0, 21.0)], 0.25, ROOF,
           normal_hint=(0, -1, 1))
    g.slab([(-7.8, hy + 22.2, 16.8), (-90.2, hy + 22.2, 16.8), (-90.2, hy + 11.0, 21.0), (-7.8, hy + 11.0, 21.0)], 0.25, ROOF,
           normal_hint=(0, 1, 1))
    Mh = K._axes_frame((-90.0, hy, 0.0), (1, 0, 0), (0, -1, 0))
    for k in range(11):
        a0 = 4.0 + k * 7.0
        P.arched_window(g, gl, Mh, a0, a0 + 3.6, GROUND + 2.0, GROUND + 11.0, TRAV, HALL_WIN)
    Me = K._axes_frame((-8.0, hy, 0.0), (0, 1, 0), (1, 0, 0))
    for k in range(3):
        P.arched_window(g, gl, Me, 3.0 + k * 6.5, 6.6 + k * 6.5, GROUND + 2.0, GROUND + 11.0, TRAV, HALL_WIN)
    T.finish(collide=False)
    # trees around the lagoon's far shores and behind the precinct
    for i, (x, y, kind) in enumerate(((48.0, -8.0, "e"), (50.0, 6.0, "c"), (47.0, 18.0, "e"), (52.0, 30.0, "c"), (48.0, 42.0, "e"),
                                      (44.0, 54.0, "c"), (30.0, 52.0, "e"), (16.0, 55.0, "c"), (2.0, 52.0, "e"), (-8.0, 56.0, "c"),
                                      (-60.0, 40.0, "e"), (-62.0, 20.0, "c"), (-58.0, 4.0, "e"), (-52.0, -6.0, "c"), (-40.0, -4.0, "e"),
                                      (40.0, -8.0, "c"), (-66.0, 56.0, "c"), (-30.0, 58.0, "e"), (-48.0, 58.0, "c"))):
        if kind == "e":
            backdrop_tree(f"far_tree_{i}", (x, y, GROUND), "eucalyptus", 15.0 + (i % 3) * 2.0, 3.2, leaf=LEAF_E, seed=300 + i)
        else:
            backdrop_tree(f"far_tree_{i}", (x, y, GROUND), "cypress", 10.0 + (i % 2) * 2.0, 4.6, lean_deg=200.0 + i * 7, leaf=LEAF_D,
                          seed=400 + i)
    for i, (x, y) in enumerate(((-36.0, -6.0), (-44.0, -16.0), (-38.0, -20.0))):
        O.tree(f"west_lawn_tree_{i}", (x, y, GROUND), kind="cypress", height=9.0, spread=4.0, lean_deg=30.0 * i, leaf=LEAF_D, seed=500 + i,
               collide=False, density=0.7)

# ================================================================== GROUNDS: rotunda precinct (lawn, paths, colonnade, garden)
with part("grounds"):
    px0, py0, px1, py1 = PREC
    # lawn (3 cm under the paving), split around the hatch opening
    for i, (a, b, c, d) in enumerate(((px0, py0, px1, HY0 - 0.1), (px0, HY1 + 0.1, px1, py1), (px0, HY0 - 0.1, HX0 - 0.1, HY1 + 0.1),
                                      (HX1 + 0.1, HY0 - 0.1, px1, HY1 + 0.1))):
        K.bevel_box(f"prec_lawn_{i}", (a, b, YR - 0.23), (c, d, YR - 0.03), GRASS, bevel=0.0, segments=1)
        O.lawn(f"prec_lawn_fine_{i}", a, b, c, d, z=YR - 0.03, cell=3.0)
    # supports: the whole precinct, split around the hatch opening
    K.nav_box("prec_s", px0, py0, px1, HY0, YR)
    K.nav_box("prec_n", px0, HY1, px1, py1, YR)
    K.nav_box("prec_w", px0, HY0, HX0, HY1, YR)
    K.nav_box("prec_e", HX1, HY0, px1, HY1, YR)
    # stone edging round the outer edges (covers the slab edge above the outer lawn)
    K.bevel_box("prec_edge_w", (px0 - 0.15, py0, GROUND - 0.05), (px0, py1 + 0.15, YR + 0.012), TRAV_D, bevel=0.005, segments=1)
    K.bevel_box("prec_edge_n", (px0, py1, GROUND - 0.05), (LAG[0] - 0.4, py1 + 0.15, YR + 0.012), TRAV_D, bevel=0.005, segments=1)
    K.bevel_box("prec_edge_ne", (LAG[0] - 0.4, LAG[3] + 0.4, GROUND - 0.05), (LAG[0] - 0.25, py1 + 0.15, YR + 0.012), TRAV_D,
                bevel=0.005, segments=1)
    # paved colonnade walk (r 17 .. 22, phi 56 .. 304 deg), radial paths, gate path
    g = K.Geo()
    P.annulus_sector(g, CX, CY, 17.0, 22.0, math.radians(56), math.radians(304), YR - 0.2, YR, PAVE, n=34)
    for phi in (90, 180, 270):
        a = math.radians(phi)
        ux, uy = math.cos(a), math.sin(a)
        vx, vy = -uy, ux
        p0 = (CX + ux * 12.5, CY + uy * 12.5)
        p1 = (CX + ux * 17.5, CY + uy * 17.5)
        quad = [(p0[0] + vx * 1.6, p0[1] + vy * 1.6), (p0[0] - vx * 1.6, p0[1] - vy * 1.6), (p1[0] - vx * 1.6, p1[1] - vy * 1.6),
                (p1[0] + vx * 1.6, p1[1] + vy * 1.6)]
        P.slab_poly(g, quad, YR, 0.2, PAVE)
    P.slab_poly(g, [(GATE[0] + 0.05, py0 + 0.1), (GATE[1] - 0.05, py0 + 0.1), (GATE[1] - 0.05, CY - 17.5), (GATE[0] + 0.05, CY - 17.5)], YR, 0.2,
                PAVE)
    # lagoon terrace in front of the east arch
    P.slab_poly(g, [(CX + 11.0, CY - 7.5), (px1, CY - 7.5), (px1, CY + 7.5), (CX + 11.0, CY + 7.5)], YR, 0.2, PAVE)
    g.build("prec_paving")
    # lagoon-side balustrade along the precinct's east shore (the terrace looks over the water)
    P.balustrade("prec_shore_bal", [(LAG[0] - 0.2, py0 + 0.1), (LAG[0] - 0.2, LAG[3] + 0.2)], YR + 0.012, TRAV, pier_every=5.0)
    C.face("PalaceTerraceRailFace", rotunda, (0, 1.04, 12.57), (0, 0, -1), (.56, .14), BRONZE, .28)
    O.hedge("prec_hedge_ne", (LAG[0] - 0.85, LAG[3] + 0.3, YR - 0.05), (LAG[0] - 0.3, py1, YR + 1.3), leaf=LEAF_D)
    O.hedge("prec_hedge_w", (px0 + 0.05, py0 + 0.6, YR - 0.05), (px0 + 0.65, py1 - 0.05, YR + 1.4), leaf=LEAF_D)
    O.hedge("prec_hedge_n", (px0 + 0.65, py1 - 0.65, YR - 0.05), (LAG[0] - 0.85, py1 - 0.05, YR + 1.4), leaf=LEAF_D)
    K.col_box("prec_bound_w", px0 - 0.1, py0, YR, px0 + 0.1, py1, YR + 1.2)
    K.col_box("prec_bound_n", px0, py1 - 0.1, YR, px1, py1 + 0.1, YR + 1.2)

# ------------------------------------------------------------------ colonnade arc: two rows of Corinthian columns, entablature, roof slab
# In the rotunda chunk (it is the rotunda's colonnade, and 6b casts its shadow pass from that chunk): zone 6a's shadow pass draws
# the grounds chunk only, and with the fluted columns it was 125,199 triangles against the 110,000 manifest cap.
with part("rotunda"):
    T = K.Tiered("colonnade")
    g, gl = T["mobile"], T["laptop"]
    RI, RO = 17.6, 21.4
    NB = 20
    PH0, PH1 = math.radians(60.0), math.radians(300.0)
    zc0 = YR
    HC = 6.2
    for k in range(NB + 1):
        phi = PH0 + (PH1 - PH0) * k / NB
        for rr in (RI, RO):
            x, y = P.polar(CX, CY, rr, phi)
            P.column(T, x, y, zc0, HC, 0.34, TRAV, mobile_seg=6, lite=True, flutes=16)
            K.col_box(f"colonnade_{'i' if rr == RI else 'o'}{k:02d}", x - 0.4, y - 0.4, zc0, x + 0.4, y + 0.4, zc0 + HC)
    ze = zc0 + HC
    for k in range(NB):
        a, b = PH0 + (PH1 - PH0) * k / NB, PH0 + (PH1 - PH0) * (k + 1) / NB
        for rr in (RI, RO):
            pa0, pa1 = P.polar(CX, CY, rr - 0.45, a), P.polar(CX, CY, rr + 0.45, a)
            pb0, pb1 = P.polar(CX, CY, rr - 0.45, b), P.polar(CX, CY, rr + 0.45, b)
            pts = [pa0, pa1, pb1, pb0]
            P.add_hexa(g, [(p[0], p[1], ze) for p in pts] + [(p[0], p[1], ze + 0.95) for p in pts], TRAV)
            qa0, qa1 = P.polar(CX, CY, rr - 0.6, a), P.polar(CX, CY, rr + 0.6, a)
            qb0, qb1 = P.polar(CX, CY, rr - 0.6, b), P.polar(CX, CY, rr + 0.6, b)
            pq = [qa0, qa1, qb1, qb0]
            P.add_hexa(g, [(p[0], p[1], ze + 0.95) for p in pq] + [(p[0], p[1], ze + 1.15) for p in pq], TRAV)
        # roof slab between the rows, coffered soffit beams (Laptop) and an attic planter box over every other outer column
        ra0, ra1 = P.polar(CX, CY, RI + 0.45, a), P.polar(CX, CY, RO - 0.45, a)
        rb0, rb1 = P.polar(CX, CY, RI + 0.45, b), P.polar(CX, CY, RO - 0.45, b)
        pr = [ra0, ra1, rb1, rb0]
        P.add_hexa(g, [(p[0], p[1], ze + 0.55) for p in pr] + [(p[0], p[1], ze + 0.95) for p in pr], TRAV)   # soffit: stone, not setts
    for k in range(0, NB + 1, 2):
        phi = PH0 + (PH1 - PH0) * k / NB
        x, y = P.polar(CX, CY, RO, phi)
        (gl if k % 4 == 2 else g).box((x - .7, y - .7, ze + 1.15), (x + .7, y + .7, ze + 2.4), TRAV)
        O.shrub(f"attic_shrub_{k}", (x, y, ze + 2.38), radius=0.55, height=0.8, leaf=LEAF, tier_level="laptop")
    T.finish(collide=False)

# ------------------------------------------------------------------ precinct garden: trees, lamps, benches, urns
with part("grounds"):
    for i, (x, y, kind) in enumerate(((-45.0, 8.5, "c"), (-45.5, 47.5, "e"), (-16.0, 49.0, "c"), (-36.0, 49.5, "c"),
                                      (-36.0, 6.5, "e"), (-15.0, 5.5, "c"))):
        if kind == "e":
            O.tree(f"prec_tree_{i}", (x, y, YR - 0.03), kind="eucalyptus", height=16.0, spread=3.0, leaf=LEAF_E, seed=700 + i)
        else:
            O.tree(f"prec_tree_{i}", (x, y, YR - 0.03), kind="cypress", height=9.5, spread=3.8, lean_deg=40.0 + i * 20, leaf=LEAF_D,
                   seed=800 + i)
    for k in range(16):
        phi = math.radians(30 + k * 22.5)
        if abs(math.degrees(phi) % 360 - 0) < 30 or abs(math.degrees(phi) % 360 - 360) < 30:
            continue
        if any(abs(math.degrees(phi) % 360 - p) < 14 for p in (90, 180, 270)):
            continue
        x, y = P.polar(CX, CY, 15.0, phi)
        O.shrub(f"prec_shrub_{k}", (x, y, YR - 0.06), radius=1.0, height=1.1, leaf=LEAF, tier_level=None if k % 2 == 0 else "laptop")
    for i, phi in enumerate((40.0, 140.0, 220.0, 320.0)):
        x, y, _ = RP(12.6, math.radians(phi))
        b = K.street_lamp(f"prec_lamp_{i}", (x, y, YR), height=4.0, iron=CAST)
        light(f"prec_lamp_{i}", b, [Z6B], 5.0, 9.0, pool=6.5)
    for i, (x, y) in enumerate(((-20.5, 5.0), (-38.0, 12.0), (-40.0, 44.0), (-17.5, 15.5))):
        b = K.street_lamp(f"prec_post_{i}", (x, y, YR), height=4.0, iron=CAST)
        light(f"prec_post_{i}", b, [Z6B], 4.5, 8.0, min_tier="laptop" if i > 1 else "mobile", pool=6.5)
    T = K.Tiered("prec_benches")
    g, gl = T["mobile"], T["laptop"]
    for i, (phi, off) in enumerate(((90, 1), (90, -1), (270, 1), (270, -1), (180, 1), (180, -1))):
        a = math.radians(phi)
        ux, uy = math.cos(a), math.sin(a)
        vx, vy = -uy, ux
        bx, by = CX + ux * 15.2 + vx * off * 2.2, CY + uy * 15.2 + vy * off * 2.2
        facing = math.atan2(-vy * off, -vx * off)
        M = P._tr(bx, by, YR) @ P._rz(facing - math.pi / 2)
        for sxm in (-0.8, 0.8):
            g.box((sxm - 0.04, -0.25, -0.02), (sxm + 0.04, 0.25, 0.42), TRAV_D, M, bevel=0.01)
        g.box((-0.95, -0.25, 0.42), (0.95, 0.25, 0.48), TRAV, M, bevel=0.015)
        lo, hi = K._aabb(M, -0.95, -0.25, 0.0, 0.95, 0.25, 0.5)
        K.col_box(f"prec_bench_{i}", *lo, *hi)
    T.finish(collide=False)

# ------------------------------------------------------------------ Phase 4c: corner gardens outside the colonnade, trees beyond the hedges
# Five raised beds in the precinct corners (all beyond r 22, clear of the colonnade walk, the gate path and every
# 6b node), each round one of the existing trees, with shrubs (one per bed on Mobile, the rest Laptop) and two
# more trees; three more trees on the outer lawn west of the hedge frame the colonnade from inside.
with part("grounds"):
    ZB = YR - 0.03                                          # lawn top
    ZS_ = ZB + 0.18 - 0.06                                  # soil top in a bed
    BEDS = {
        "sw": ((-47.4, 5.0, -41.8, 10.6), [(-46.6, 5.9, 0.8), (-42.7, 9.7, 0.7), (-46.5, 9.9, 0.6), (-44.0, 5.8, 0.55)]),
        "ss": ((-38.5, 4.5, -34.5, 7.6), [(-37.6, 5.4, 0.7), (-35.2, 7.0, 0.55), (-37.8, 7.0, 0.5)]),
        "nw": ((-47.6, 44.6, -42.4, 50.6), [(-46.8, 45.4, 0.75), (-43.2, 45.4, 0.6), (-47.0, 50.0, 0.55), (-44.6, 49.9, 0.5)]),
        "nn": ((-38.6, 48.6, -33.4, 50.7), [(-37.8, 49.6, 0.7), (-34.2, 49.6, 0.65), (-35.0, 50.2, 0.45)]),
        "ne": ((-17.0, 48.6, -13.2, 50.6), [(-13.9, 49.4, 0.65), (-16.4, 50.1, 0.5)]),
        "se": ((-16.8, 4.4, -13.2, 7.0), [(-13.9, 6.3, 0.6), (-16.1, 5.0, 0.55), (-14.2, 4.9, 0.45)]),
    }
    for nm, ((a, b, c, d), shrubs) in BEDS.items():
        P.garden_bed(f"prec_bed_{nm}", a, b, c, d, ZB, TRAV_D, SOIL)
        for k, (x, y, rr) in enumerate(shrubs):
            O.shrub(f"prec_bed_{nm}_shrub_{k}", (x, y, ZS_ - 0.04), radius=rr, height=rr * 1.4, leaf=LEAF if k % 2 else LEAF_D,
                    tier_level=None if k == 0 else "laptop")
    O.tree("prec_tree_6", (-43.0, 6.4, ZS_ - 0.05), kind="broadleaf", height=8.0, leaf=LEAF, seed=760)
    O.tree("prec_tree_7", (-43.2, 48.6, ZS_ - 0.05), kind="cypress", height=8.5, spread=3.4, lean_deg=150.0, leaf=LEAF_D, seed=770)
    for i, (x, y, kind, h) in enumerate(((-54.0, 30.0, "eucalyptus", 17.0), (-53.0, 15.0, "cypress", 10.5), (-55.0, 45.0, "cypress", 11.0))):
        O.tree(f"west_lawn_tree_{3 + i}", (x, y, GROUND), kind=kind, height=h, spread=3.2 if kind == "eucalyptus" else 4.4,
               lean_deg=None if kind == "eucalyptus" else 200.0 + 25 * i, leaf=LEAF_E if kind == "eucalyptus" else LEAF_D, seed=510 + i,
               collide=False, density=0.4)

# ================================================================== ROTUNDA: piers, columns, arches, entablature, drum, dome, figures
PIER_PHI = [math.radians(22.5 + 45 * k) for k in range(8)]
with part("rotunda"):
    # rotunda floor: round paving (r 13, clipped at the lagoon shore), split around the hatch opening
    g = K.Geo()
    disc = P.circle_poly(CX, CY, 13.0, 40)
    disc = P.clip_poly(disc, 1, 0, PREC[2])
    for (a, b, c) in ((0, 1, HY0), (0, -1, -HY1)):
        P.slab_poly(g, P.clip_poly(disc, a, b, c), YR + 0.012, 0.2, TRAV)
    mid = P.clip_poly(P.clip_poly(disc, 0, -1, -HY0), 0, 1, HY1)
    P.slab_poly(g, P.clip_poly(mid, 1, 0, HX0), YR + 0.012, 0.2, TRAV)
    P.slab_poly(g, P.clip_poly(mid, -1, 0, -HX1), YR + 0.012, 0.2, TRAV)
    # compass inlay ring and radial bands in the floor (bronze, 6 mm proud of the paving)
    P.annulus_sector(g, CX, CY, 3.0, 3.15, 0.0, 2 * math.pi, YR + 0.0, YR + 0.036, BRONZE, n=32)
    g.build("rotunda_floor")
    # docs/11 B5-4 (Laptop and Ultra): radial paving in three rings of 16 sectors with 0.01 m joints (the Mobile slab shows through),
    # and a darker border ring 0.4 m wide; each tile is one face 26 mm over the slab, clipped round the hatch opening
    gp = K.Geo()
    RING_MAT = (("paving", "d6c8a8"), ("paving", "c8b896"), ("paving", "d2c3a2"))
    RING_R = ((0.05, 3.0), (3.15, 7.55), (7.55, 12.6))
    JOINT = 0.005

    def clipped(poly):
        poly = P.clip_poly(poly, 1, 0, PREC[2])
        parts = [P.clip_poly(poly, 0, 1, HY0), P.clip_poly(poly, 0, -1, -HY1)]
        mid = P.clip_poly(P.clip_poly(poly, 0, -1, -HY0), 0, 1, HY1)
        parts += [P.clip_poly(mid, 1, 0, HX0), P.clip_poly(mid, -1, 0, -HX1)]
        return [q for q in parts if len(q) >= 3]

    def tile(r0, r1, a0, a1, mat, n_arc=2):
        da = JOINT / max(r0, 1.0)
        for k in range(n_arc):
            ka = a0 + (a1 - a0) * k / n_arc + (da if k == 0 else 0.0)
            kb = a0 + (a1 - a0) * (k + 1) / n_arc - (da if k == n_arc - 1 else 0.0)
            poly = [P.polar(CX, CY, r0 + JOINT, ka), P.polar(CX, CY, r1 - JOINT, ka), P.polar(CX, CY, r1 - JOINT, kb),
                    P.polar(CX, CY, r0 + JOINT, kb)]
            for q in clipped(poly):
                gp.add(P.flat_bm(q, YR + 0.026), mat)

    for ri, (r0, r1) in enumerate(RING_R):
        for sct in range(16):
            tile(r0, r1, 2 * math.pi * sct / 16, 2 * math.pi * (sct + 1) / 16, RING_MAT[ri])
    for sct in range(32):
        tile(12.6, 13.0, 2 * math.pi * sct / 32, 2 * math.pi * (sct + 1) / 32, ("paving", "a89878"), n_arc=1)
    gp.build("rotunda_floor_paving", tier="laptop")
    T = K.Tiered("rotunda_piers")
    g, gl = T["mobile"], T["laptop"]
    RP_ = 10.2
    for k, phi in enumerate(PIER_PHI):
        tang = phi + math.pi / 2
        px, py, _ = RP(RP_, phi)
        Mp = P._tr(px, py, YR) @ P._rz(tang)      # local X tangential, Y inward
        g.box((-1.6, -0.8, -0.05), (1.6, 0.8, 0.8), TRAV, Mp, bevel=0.02)
        gl.box((-1.64, -0.84, 0.62), (1.64, 0.84, 0.72), TRAV, Mp, bevel=0.01)
        for s in (-0.95, 0.95):
            cxp, cyp = px + math.cos(tang) * s, py + math.sin(tang) * s
            P.column(T, cxp, cyp, YR + 0.8, 6.8, 0.42, TRAV, mobile_seg=10, lite=True, flutes=20, two_tier=True)
        g.box((-1.75, -0.9, 7.6), (1.75, 0.9, 8.6), TRAV, Mp, bevel=0.02)
        gl.box((-1.8, -0.95, 8.45), (1.8, 0.95, 8.6), TRAV, Mp, bevel=0.01)
        g.box((-1.6, -0.8, 8.6), (1.6, 0.8, 11.3), TRAV, Mp)
        gl.box((-1.3, -0.812, 9.0), (1.3, -0.8, 10.9), TRAV, Mp)      # recessed panel frame on the outer face (12 mm proud)
        P.rot_rect_cols(f"pier_{k}", px, py, 3.2, 1.6, tang, YR, YR + 8.6)
    # arches between piers: archivolt rib and spandrels in each side plane
    APO = RP_ * math.cos(math.pi / 8)
    for k in range(8):
        phi = math.radians(45 * k)
        mx_, my_ = CX + APO * math.cos(phi), CY + APO * math.sin(phi)
        Ma = P._tr(mx_, my_, YR) @ P._rz(phi - math.pi / 2)   # local X along the side, Y outward
        r0, r1, spring, top = 2.05, 2.42, 8.6, 11.3
        n = 12
        for i in range(n):
            a0, a1 = math.pi * i / n, math.pi * (i + 1) / n
            poly = [(r0 * math.cos(a0), spring + r0 * math.sin(a0)), (r1 * math.cos(a0), spring + r1 * math.sin(a0)),
                    (r1 * math.cos(a1), spring + r1 * math.sin(a1)), (r0 * math.cos(a1), spring + r0 * math.sin(a1))]
            g.prism(poly, (0, -0.85, 0), (1, 0, 0), (0, 0, 1), (0, 1.7, 0), TRAV, Ma)
        for sg in (-1, 1):
            arc = [(sg * r1 * math.cos(math.pi * i / 8), spring + r1 * math.sin(math.pi * i / 8)) for i in range(9)]
            arc = list(reversed(arc)) if sg > 0 else arc
            poly = [(sg * 2.75, spring), (sg * 2.75, top)] + ([(0.0, top)] + list(reversed(arc)) if sg < 0 else [(0.0, top)] + arc)
            # keep the outline simple (ear-clipped by the exporter)
            g.prism(poly, (0, -0.72, 0), (1, 0, 0), (0, 0, 1), (0, 1.44, 0), TRAV, Ma)
        g.box((-0.3, -0.87, spring + r1 - 0.25), (0.3, 0.87, spring + r1 + 0.2), TRAV, Ma, bevel=0.02)   # keystone
    # entablature ring, drum, cornice, dome shells
    oct_path = [(CX + RP_ * math.cos(a), CY + RP_ * math.sin(a)) for a in PIER_PHI]
    prof = [(-1.0, 0.0), (1.0, 0.0), (1.0, 0.85), (1.18, 0.95), (1.18, 1.2), (-1.18, 1.2), (-1.18, 0.95), (-1.0, 0.85)]
    g.sweep(prof, oct_path, YR + 11.3, TRAV, closed=True)
    ZD = YR + 12.5
    g.add(P.rev_bm([(9.3, 0.0), (10.3, 0.0), (10.3, 1.8), (9.3, 1.8)], segments=24, closed=True), TRAV, P._tr(CX, CY, ZD), recalc=False)
    for k in range(24):
        a = 2 * math.pi * (k + 0.5) / 24
        Mq = P._tr(CX + 10.3 * math.cos(a), CY + 10.3 * math.sin(a), ZD) @ P._rz(a - math.pi / 2)
        gl.box((-0.25, -0.02, 0.1), (0.25, 0.08, 1.7), TRAV, Mq)
    ZS = ZD + 1.8
    g.add(P.rev_bm([(10.15, -0.25), (10.8, -0.25), (10.8, 0.12), (10.15, 0.12)], segments=24, closed=True), TRAV, P._tr(CX, CY, ZS),
          recalc=False)
    RD_O, RD_I = 10.5, 9.6
    outer = [(RD_O * math.cos(math.radians(t)), ZS + RD_O * 0.9 * math.sin(math.radians(t))) for t in range(0, 91, 10)]
    outer[-1] = (0.0, outer[-1][1])
    g.add(P.rev_bm(outer[:-1] + [(0.35, outer[-1][1])], segments=24), TRAV, P._tr(CX, CY, 0.0), recalc=False)
    g.lathe([(0.35, 0.0), (0.0, 0.01)], (CX, CY, outer[-1][1]), TRAV, segments=24)
    # lantern on the crown
    g.lathe([(0.0, 0.0), (1.2, 0.0), (1.1, 0.6), (0.9, 0.7), (0.9, 1.6), (1.05, 1.7), (0.4, 2.3), (0.0, 2.5)], (CX, CY, outer[-1][1] - 0.3),
            TRAV, segments=12)
    inner = [(9.25, ZS - 0.02)] + [(RD_I * math.cos(math.radians(t)), ZS + RD_I * 0.9 * math.sin(math.radians(t))) for t in range(0, 85, 6)]
    bm = P.rev_bm(inner, segments=24)
    bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    g.add(bm, ("plaster", "cbb894"), P._tr(CX, CY, 0.0), recalc=False)
    # oculus disc inside the crown (gilded rosette)
    zt_in = ZS + RD_I * 0.9 * math.sin(math.radians(84))
    rt_in = RD_I * math.cos(math.radians(84))
    bmo = K._p_lathe([(rt_in + 0.05, 0.0), (0.0, 0.02)], segments=24)
    bmesh.ops.reverse_faces(bmo, faces=bmo.faces[:])
    g.add(bmo, BRONZE, P._tr(CX, CY, zt_in), recalc=False)
    T.finish(collide=False)
    # coffers: meridian and ring ribs standing 18 cm in from the inner shell, rosettes (Laptop)
    T = K.Tiered("dome_coffers")
    g, gl = T["mobile"], T["laptop"]

    def dp(t_deg, a, r):
        t = math.radians(t_deg)
        return (CX + r * math.cos(t) * math.cos(a), CY + r * math.cos(t) * math.sin(a), ZS + r * 0.9 * math.sin(t))

    BANDS = [6, 20, 34, 48, 62, 76]
    NM = 24
    RO_, RI_ = RD_I + 0.02, RD_I - 0.2
    for bi in range(len(BANDS) - 1):
        t0, t1 = BANDS[bi], BANDS[bi + 1]
        for m in range(NM):
            a = 2 * math.pi * m / NM
            ca, sa = math.cos(a), math.sin(a)
            w = 0.1

            def rq(tt, a=a, ca=ca, sa=sa):
                out = []
                for rr, s_ in ((RO_, -1), (RO_, 1), (RI_, 1), (RI_, -1)):
                    p = dp(tt, a, rr)
                    out.append((p[0] - sa * w * s_, p[1] + ca * w * s_, p[2]))
                return out

            P.add_hexa(gl if m % 2 else g, rq(t0) + rq(t1), TRAV)
            a2 = 2 * math.pi * (m + 1) / NM
            ring_lo = [dp(t1 - 1.2, a, RO_), dp(t1 - 1.2, a2, RO_), dp(t1 - 1.2, a2, RI_), dp(t1 - 1.2, a, RI_)]
            ring_hi = [dp(t1 + 1.2, a, RO_), dp(t1 + 1.2, a2, RO_), dp(t1 + 1.2, a2, RI_), dp(t1 + 1.2, a, RI_)]
            P.add_hexa(g, ring_lo + ring_hi, TRAV)
            ac = a + math.pi / NM
            c = Vector(dp((t0 + t1) / 2, ac, RD_I - 0.04))
            nrm = (Vector((CX, CY, ZS)) - c).normalized()
            rot = nrm.to_track_quat("Z", "Y").to_matrix().to_4x4()
            gl.add(K._p_lathe([(0.0, 0.0), (0.26, 0.0), (0.2, 0.05), (0.08, 0.1), (0.0, 0.11)], segments=8), BRONZE, P._tr(*c) @ rot)
    T.finish(collide=False)
    # The puzzle uses geographic N/E/S/W (6b local +X/+Z/-X/-Z).
    # East is shifted north across the arch, so the center route to the terrace stays open.
    T = K.Tiered("weeping_figures")
    g, gl = T["mobile"], T["laptop"]
    cardinal = {
        "North": ((8.20, .55, 0), (-1, 0, 0)),
        "East": ((1.55, .55, 8.20), (0, 0, -1)),
        "South": ((-8.20, .55, 0), (1, 0, 0)),
        "West": ((0, .55, -8.20), (0, 0, 1)),
    }
    sockets = {}
    for label, (center, normal) in cardinal.items():
        frame = C.face_frame(rotunda, center, normal)
        # Build the dressed stone surround on the same plane as the flush central marks.
        g.box((-.69, -.57, -1.24), (.69, -.41, -.014), TRAV_D, frame)
        g.box((-.64, -.41, -1.19), (.64, .23, -.016), TRAV_D, frame)
        g.box((-.69, .232, -1.24), (.69, .32, -.016), TRAV_D, frame, bevel=.008)
        C.face(f"PalacePlinth{label}Face", rotunda, center, normal, (.72, .50), TRAV_D, .024)
        sockets[label] = (tuple(center[i] + .28 * (normal[2], 0, -normal[0])[i] for i in range(3)), normal)
        outward = frame.to_3x3().col[2]
        statue = frame @ Vector((-.24, .32, -.66))
        P.weeping_figure(T, *statue, math.atan2(outward.y, outward.x), TRAV)
        lo, hi = K._aabb(frame, -.69, -.55, -1.24, .69, .32, -.016)
        K.col_box(f"plinth_{label.lower()}_base", *lo, *hi)
        lo, hi = K._aabb(frame, -.63, .32, -1.04, .57, 2.15, -.35)
        K.col_box(f"plinth_{label.lower()}_statue", *lo, *hi)
    C.chime_hardware(rotunda, sockets, BRONZE)

    for i in range(4):
        phi = math.radians(45 + 90 * i)
        px, py, _ = RP(8.85, phi)
        frame = P._tr(px, py, YR) @ P._rz(phi + math.pi / 2)
        g.box((-.67, -.62, -.025), (.67, .62, .81), TRAV_D, frame)
        gl.box((-.69, -.64, .73), (.69, .64, .85), TRAV_D, frame, bevel=.01)
        fx_, fy_ = px + .14 * math.sin(phi), py - .14 * math.cos(phi)
        P.weeping_figure(T, fx_, fy_, YR + .81, phi, TRAV, simple=True)
        P.rot_rect_cols(f"decorative_plinth_{i}", px, py, 1.34, 1.24, phi + math.pi / 2, YR, YR + 2.5, n=3)
    T.finish(collide=False)

    # The static stepped base carries the separate moving urn/pedestal prop. The upper
    # guide extends to the +X parked pose (.75 m). The recessed seam runs to the hatch.
    g = K.Geo()
    for radius, bottom, top in ((1.85, -.015, .13), (1.60, .13, .28)):
        footprint = [(radius * math.cos(math.pi / 8 + i * math.tau / 8),
                      radius * math.sin(math.pi / 8 + i * math.tau / 8)) for i in range(8)]
        footprint = [(CX + x, CY + y + (.75 if y > 0 else 0)) for x, y in footprint]
        P.slab_poly(g, footprint, YR + top, top - bottom, TRAV_D)
    for z in (-.47, .47):
        C.box(g, rotunda, (-.89, .267, z - .015), (1.68, .295, z + .015), BRONZE)
    for z in (-.17, .17):
        C.box(g, rotunda, (-.08 + z, .022, -2.60), (-.04 + z, .038, -1.68), CAST)
    C.box(g, rotunda, (-.07, .025, -2.04), (.07, .045, -1.92), BRONZE)
    g.build("urn_base_and_track")
    # Common solid inscribed in both the rest and parked pedestal footprints.
    C.collider("urn_pedestal_core", rotunda, (-.10, 0, -.70), (.84, 1.62, .70))

    g = K.Geo()
    C.box(g, rotunda, (1.035, -.015, -3.05), (1.125, 1.20, -2.95), BRONZE)
    C.box(g, rotunda, (.92, -.015, -3.15), (1.24, .08, -2.85), TRAV_D)
    g.build("dome_lectern_stand")
    C.face("PalaceDomeLecternFace", rotunda, (1.08, 1.22, -2.90), (0, .50, .8660254), (.45, .30), BRONZE, .045)
    C.collider("dome_lectern_stand", rotunda, (1.035, 0, -3.05), (1.125, 1.14, -2.95))
    # hanging bronze lantern under the dome
    T = K.Tiered("dome_lantern")
    g, gl = T["mobile"], T["laptop"]
    ZL = YR + 5.0
    g.lathe([(0.0, 0.0), (0.015, 0.0), (0.015, ZS + 7.0 - (ZL + 1.3)), (0.0, ZS + 7.0 - (ZL + 1.3))], (CX, CY, ZL + 1.3), CAST, segments=4)
    g.lathe([(0.0, 0.8), (0.52, 0.84), (0.34, 1.26), (0.0, 1.32)], (CX, CY, ZL), BRONZE, segments=8)
    g.lathe([(0.0, -0.22), (0.18, -0.02), (0.22, 0.0), (0.0, 0.03)], (CX, CY, ZL), BRONZE, segments=8)
    g.lathe([(0.0, 0.0), (0.4, 0.18), (0.46, 0.8), (0.0, 0.83)], (CX, CY, ZL), GLOW, segments=8)
    for k in range(8):
        a = math.pi / 8 + k * math.pi / 4
        gl.box((CX + 0.46 * math.cos(a) - 0.015, CY + 0.46 * math.sin(a) - 0.015, ZL + 0.15), (CX + 0.47 * math.cos(a) + 0.02,
               CY + 0.47 * math.sin(a) + 0.02, ZL + 0.82), BRONZE)
    T.finish(collide=False)
    light("dome_lantern", (CX, CY, YR + 5.2), [Z6B], 8.0, 10.0, WARM["lantern"])
    # the rotunda is open air: the lantern's light painted on the floor round the urn at night, on every tier (past the
    # 2-nearest Mobile clamp). A separate, dimmer marker: a pool at the lantern's own intensity 8 burnt the pale floor
    # out. It is a real light on Ultra only (6 lights there); the lantern glass stays emissive (it hangs under the dome)
    light("dome_lantern_pool", (CX, CY, YR + 5.1), [Z6B], 3.0, 8.0, WARM["lantern"], min_tier="ultra", pool=(YR + 0.012, 7.0))
    light("rotunda_arch_e", RP(9.0, 0.0, YR + 3.5), [Z6B], 3.0, 7.0, WARM["lamp"], min_tier="laptop")

# ------------------------------------------------------------------ the hatch, its stair and well (rotunda chunk: seen from 6b and 6c)
with part("rotunda"):
    # bronze stanchions with velvet ropes along both long sides of the opening
    T = K.Tiered("hatch_stanchions")
    g, gl = T["mobile"], T["laptop"]
    for yy in (HY0 - 0.16, HY1 + 0.16):
        for xx in (HX0 + 0.25, (HX0 + HX1) / 2, HX1 - 0.1):
            g.lathe([(0.0, 0.0), (0.14, 0.0), (0.14, 0.04), (0.03, 0.08), (0.025, 0.9), (0.05, 0.93), (0.0, 0.97)], (xx, yy, YR + 0.012),
                    BRONZE, segments=8)
        g.add(K._p_lathe([(0.0, 0.0), (0.03, 0.0), (0.03, HX1 - 0.1 - (HX0 + 0.25)), (0.0, HX1 - 0.1 - (HX0 + 0.25))], segments=6),
              ("velvet", "6a1e2a"), P._tr(HX0 + 0.25, yy, YR + 0.82) @ P._ry(math.pi / 2))
    C.box(g, rotunda, (.966, -.01, -6.226), (1.035, 1.076, -6.167), BRONZE)
    C.box(g, rotunda, (.855, .81, -6.20), (.93, .86, -5.20), BRONZE)
    C.box(g, rotunda, (.91, .812, -6.215), (1.03, .86, -6.177), BRONZE)
    C.face("PalaceHatchRailFace", rotunda, (1.0, 1.02, -6.15), (0, 0, 1), (.36, .12), BRONZE, .024)
    T.finish(collide=False)
    C.collider("hatch_sign_post", rotunda, (.966, 0, -6.226), (1.035, 1.06, -6.167))
    K.col_box("hatch_rope_s", HX0 + 0.1, HY0 - 0.32, YR, HX1 + 0.05, HY0 - 0.02, YR + 1.0)
    K.col_box("hatch_rope_n", HX0 + 0.1, HY1 + 0.02, YR, HX1 + 0.05, HY1 + 0.32, YR + 1.0)
    K.col_box("hatch_rope_e", HX1 + 0.02, HY0 - 0.3, YR, HX1 + 0.3, HY1 + 0.3, YR + 1.0)
    # the sliding floor slab (6b -> 6c door): it sinks and slides east under the floor towards the urn
    P.stone_hatch("sub_plinth_hatch_6c", HX0, HY0, HX1, HY1, YR, (2.95, 0.0, -0.09), Z6B, Z6C, "hotspot_6b_to_6c_sub_plinth_chamber",
                  TRAV, BRONZE)
    # stair: 15 travertine treads descending east into the chamber (uphill = west), bronze wall rails both sides
    P.utility_stair("hatch_stair", (SX0, CY, YC), "w", RISE, RUN, 1.4, NSTEP, mat=TRAV, nosing=BRONZE, rails=("l", "r"),
                    rail_mat=BRONZE, z_base=YC - 0.25, rail_to=9)
    # well walls, end wall, soffit over the lower flight
    for nm, (ya, yb) in (("s", (CY - 0.92, CY - 0.7)), ("n", (CY + 0.7, CY + 0.92))):
        K.bevel_box(f"well_wall_{nm}", (HX0 - 0.2, ya, YC - 0.3), (SX0, yb, YR - 0.02), CH_WALL, bevel=0.0, segments=1)
        K.col_box(f"well_wall_{nm}", HX0 - 0.2, ya, YC, SX0, yb, YR)
    K.bevel_box("well_end", (HX0 - 0.2, CY - 0.92, YC - 0.3), (HX0, CY + 0.92, YR - 0.02), CH_WALL, bevel=0.0, segments=1)
    K.bevel_box("well_soffit", (HX1, CY - 0.92, -0.14), (SX0, CY + 0.92, 0.05), CH_WALL, bevel=0.0, segments=1)
    T = K.Tiered("well_lamp")
    g = T["mobile"]
    g.lathe([(0.0, 0.0), (0.16, 0.0), (0.16, 0.012), (0.0, 0.012)], (SX0 - 0.65, CY, -0.152), GLOW, segments=10)
    g.lathe([(0.16, 0.0), (0.2, 0.0), (0.2, 0.03), (0.16, 0.03)], (SX0 - 0.65, CY, -0.17), BRONZE, segments=10)
    T.finish(collide=False)
    lb = (SX0 - 0.65, CY, -0.4)
    light("well_lamp", lb, [Z6C, Z6B], 3.0, 6.0, WARM["amber"])

# ================================================================== CHAMBER: the vault under the rotunda (legacy 6c staging)


def LC(lx, lz, ly=0.0):
    return L(Z6C, lx, ly, lz)


with part("chamber_shell"):
    cx0, cy0, cx1, cy1 = CH
    K.room("chamber", cx0, cy0, cx1, cy1, YC, CH_H, floor_mat=CH_FLOOR, wall_mat=CH_WALL, ceil_mat=CH_CEIL,
           openings=[K.opening("w", (CY - 0.75) - cy0, 1.5, 2.55, kind="door")], wall_t=0.3, floor_t=0.3, ceil_t=0.15,
           trim_mat=TRAV_D, crown_mat=TRAV_D)
    T = K.Tiered("chamber_structure")
    g, gl = T["mobile"], T["laptop"]
    # transverse ceiling beams and pilasters (12 mm proud of the walls; beams clear of the crown)
    for k in range(1, 5):
        xb = cx0 + (cx1 - cx0) * k / 5
        g.box((xb - 0.18, cy0 + 0.2, YC + CH_H - 0.32), (xb + 0.18, cy1 - 0.2, YC + CH_H - 0.012), TRAV_D)
        for sy, yw in ((1, cy0), (-1, cy1)):
            if k in (2, 3) or (k == 4 and sy < 0):
                continue
            ya, yb_ = (yw + 0.012, yw + 0.2) if sy > 0 else (yw - 0.2, yw - 0.012)
            g.box((xb - 0.22, ya, YC + 0.25), (xb + 0.22, yb_, YC + CH_H - 0.3), TRAV_D)
    # floor border band and a drain grate (Laptop)
    gl.box((cx0 + 2.0, CY - 0.25, YC - 0.01), (cx0 + 2.5, CY + 0.25, YC + 0.012), CAST)
    T.finish(collide=False)

with part("chamber"):
    # 1915 transformer bank (legacy east wall x 3.1..4.4): cast-iron tanks on a plinth, porcelain bushings, copper bus bars, dials
    T = K.Tiered("transformer_bank")
    g, gl = T["mobile"], T["laptop"]
    bx0, bx1 = LC(0, 2.2)[0], LC(0, -2.6)[0]
    by0, by1 = cy0 + 0.02, LC(3.1, 0)[1]
    g.box((bx0, by0, YC - 0.02), (bx1, by1, YC + 0.25), CONC_D, bevel=0.01)
    for k in range(3):
        tx0 = bx0 + 0.15 + k * (bx1 - bx0 - 0.3) / 3
        tx1 = tx0 + (bx1 - bx0 - 0.3) / 3 - 0.15
        g.box((tx0, by0 + 0.1, YC + 0.25), (tx1, by1 - 0.1, YC + 1.25), BATTERY, bevel=0.03)
        for sxt in (0.2, 0.8):          # brass terminal posts on the lid
            g.lathe([(0.0, 0.0), (0.06, 0.0), (0.06, 0.07), (0.035, 0.1), (0.035, 0.16), (0.0, 0.16)],
                    (tx0 + (tx1 - tx0) * sxt, (by0 + by1) / 2, YC + 1.25), BRONZE, segments=6)
        for j in range(6):
            (g if j % 2 == 0 else gl).box((tx0 + 0.08 + j * (tx1 - tx0 - 0.16) / 6, by1 - 0.1, YC + 0.35),
                                          (tx0 + 0.12 + j * (tx1 - tx0 - 0.16) / 6, by1 - 0.06, YC + 1.15), CAST)
        for j in range(3):
            g.lathe([(0.0, 0.0), (0.09, 0.0), (0.07, 0.06), (0.09, 0.1), (0.06, 0.16), (0.08, 0.2), (0.05, 0.26), (0.06, 0.3), (0.0, 0.36)],
                    (tx0 + 0.25 + j * (tx1 - tx0 - 0.5) / 2, (by0 + by1) / 2, YC + 1.25), PORC, segments=8)
        if k != 1:
            g.add(K._p_lathe([(0, 0), (.09, 0), (.09, .012), (0, .012)], segments=10), ("emissive", "f2c870"),
                  P._tr((tx0 + tx1) / 2, by1 - .058, YC + 1.0) @ P._rx(-math.pi / 2))
    g.box((bx0 + 0.2, (by0 + by1) / 2 - 0.03, YC + 1.66), (bx1 - 0.2, (by0 + by1) / 2 + 0.03, YC + 1.72), COPPER)
    for k in range(4):
        xk = bx0 + 0.5 + k * (bx1 - bx0 - 1.0) / 3
        gl.box((xk - 0.03, (by0 + by1) / 2 - 0.03, YC + 1.72), (xk + 0.03, (by0 + by1) / 2 + 0.03, YC + CH_H - 0.33), COPPER)
    T.finish(collide=False)
    K.col_box("transformer_bank_plinth", bx0, by0, YC, bx1, by1, YC + .25)
    K.col_box("transformer_bank", bx0 + .15, by0 + .09, YC + .25, bx1 - .30, by1 - .055, YC + 1.72)
    g = K.Geo()
    C.box(g, chamber, (3.014, .84, -.65), (3.25, 1.12, -.17), BATTERY)
    g.build("transformer_plate_mount")
    C.face("PalaceTransformerInspectionFace", chamber, (3.00, .98, -.41), (-1, 0, 0), (.42, .22), BRONZE, .021)
    C.collider("transformer_inspection_mount", chamber, (3.015, .84, -.65), (3.24, 1.12, -.17))
    light("bank_glow", (0.5 * (bx0 + bx1), by1 + 0.6, YC + 2.2), [Z6C], 2.6, 5.0, WARM["amber"], min_tier="mobile")
    # Four steel forks, their anchor shoes and a visibly linked counterweighted pawl.
    T = K.Tiered("reed_bench")
    g, gl = T["mobile"], T["laptop"]
    rx0, rx1 = LC(0, 1.8)[0], LC(0, -2.2)[0]
    ry0, ry1 = LC(-3.1, 0)[1], cy1 - .02
    g.box((rx0, ry0, YC - .02), (rx1, ry1, YC + 1), TRAV_D, bevel=.02)
    g.box((rx0 - .05, ry0 - .05, YC + 1), (rx1 + .05, ry1, YC + 1.08), TRAV, bevel=.015)
    for i, z in enumerate((-1.23, -.60, .03, .66)):
        C.box(g, chamber, (-3.44, 1.08, z - .14), (-3.16, 1.153, z + .14), BRONZE, bevel=.009)
        C.rod(g, chamber(-3.28, 1.153, z), chamber(-3.28, 1.35, z), .022, BATTERY, color="aab6c2")
        frame = C.face_frame(chamber, (-3.28, 1.34, z), (1, 0, 0))
        height = .43 - .049 * i
        # A rounded U profile, two open steel tines with the same root.
        g.prism([(-.070, .045), (-.057, .013), (-.028, 0), (.028, 0), (.057, .013), (.070, .045),
                 (.070, height), (.040, height), (.040, .056), (.024, .035), (-.024, .035),
                 (-.040, .056), (-.040, height), (-.070, height)],
                (0, 0, -.018), (1, 0, 0), (0, 1, 0), (0, 0, .036), BATTERY, frame, color="aab6c2")
        C.rod(g, chamber(-3.291, 1.265, z), chamber(-3.69, 1.282, z), .017, BRONZE)
        C.box(g, chamber, (-3.75, 1.08, z - .033), (-3.65, 1.322, z + .033), CAST)
    C.rod(g, chamber(-3.69, 1.282, -1.40), chamber(-3.69, 1.282, 1.02), .027, BRONZE)
    C.box(g, chamber, (-3.79, 1.08, .91), (-3.42, 1.38, 1.08), CAST)
    pawl = C.face_frame(chamber, (-3.39, 1.303, .98), (1, 0, 0))
    g.prism([(-.29, .14), (.03, -.04), (.27, .14), (.23, .208), (.04, .064), (-.24, .209)],
            (0, 0, -.018), (1, 0, 0), (0, 1, 0), (0, 0, .05), BRONZE, pawl)
    C.box(g, chamber, (-3.43, 1.435, 1.17), (-3.31, 1.55, 1.31), BRONZE, bevel=.018)
    C.rod(g, chamber(-3.76, 1.29, .98), chamber(-3.33, 1.29, .98), .036, BRONZE)
    T.finish(collide=False)
    K.col_box("reed_bench", rx0 - .05, ry0 - .04, YC, rx1 + .05, ry1, YC + 1.08)
    C.collider("reed_fork_backs", chamber, (-3.80, 1.08, -1.42), (-3.36, 1.75, 1.32))

    # Time-capsule drum with a flattened aisle facet and fitted velvet cushion.
    ccx, ccy, _ = LC(0, -3.4)
    T = K.Tiered("PalaceSentinelVelvetCradle")
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(1.24, 0), (1.24, .12), (1.17, .16), (0, .16)], (ccx, ccy, YC - .02), TRAV_D, segments=16)
    drum = K._p_lathe([(1.17, 0), (1.10, .12), (1.075, .82), (1.087, 1.00), (1.126, 1.12),
                       (1.128, 1.16), (.92, 1.19), (0, 1.19)], segments=24)
    for v in drum.verts:
        v.co.x = max(v.co.x, -1.014)
    g.add(drum, BRONZE, P._tr(ccx, ccy, YC + .14))
    velvet = ("velvet", "6a1e2a")
    g.lathe([(.85, 0), (.916, .012), (.904, .051), (.845, .076), (.76, .064), (.63, .032),
             (.43, .051), (0, .051)], (ccx, ccy, YC + 1.314), velvet, segments=20)
    g.lathe([(.42, .005), (.435, .005), (.45, .017), (.43, .02), (.42, .005)],
            (ccx, ccy, YC + 1.354), velvet, segments=16, color="751e27")
    C.face("PalaceVaultDedicationFace", chamber, (0, 1.10, -2.37), (0, 0, 1), (.62, .22), BRONZE, .024)
    for i in range(6):
        ang = i * math.pi / 3
        qx, qy = ccx + 1.08 * math.cos(ang), ccy + 1.08 * math.sin(ang)
        if qx > ccx - 1.01:
            gl.box((qx - .025, qy - .025, YC + .3), (qx + .025, qy + .025, YC + 1.0), BRONZE)

    # Stone arch remains as architectural trim, with no blank plaque on the wall.
    Mn = K._axes_frame((cx1, CY - 1.6, YC), (0, 1, 0), (-1, 0, 0))
    g.box((0, 0, 0), (.35, .045, 2.4), TRAV, Mn)
    g.box((2.85, 0, 0), (3.2, .045, 2.4), TRAV, Mn)
    pts = [(1.6 + 1.6 * math.cos(math.pi * i / 10), 2.4 + .55 * math.sin(math.pi * i / 10)) for i in range(11)]
    pin = [(1.6 + 1.25 * math.cos(math.pi * i / 10), 2.4 + .3 * math.sin(math.pi * i / 10)) for i in range(11)]
    g.prism(pts + list(reversed(pin)), (0, 0, 0), (1, 0, 0), (0, 0, 1), (0, .03, 0), TRAV, Mn)
    T.finish(collide=False)
    # Overlapping boxes follow the drum's curved edges and leave the entire top rim reachable.
    C.collider("capsule_cradle_front", chamber, (-.73, 0, -4.36), (.73, 1.25, -2.385))
    C.collider("capsule_cradle_sides", chamber, (-1.13, 0, -4.13), (1.13, 1.25, -2.67))
    C.collider("capsule_cradle_back", chamber, (-.53, 0, -4.58), (.53, 1.25, -4.31))

    g = K.Geo()
    C.box(g, chamber, (.563, -.012, 4.72), (.604, 1.37, 4.768), BRONZE)
    C.box(g, chamber, (.60, 1.11, 4.745), (.771, 1.167, 4.81), CAST)
    g.build("stair_return_post")
    C.face("PalaceStairReturnFace", chamber, (.58, 1.32, 4.70), (0, 0, -1), (.30, .10), BRONZE, .026)
with part("chamber_shell"):
    # urn-lift mechanism on the stair wall: two gear wheels, chains into the ceiling, counterweights in guides
    T = K.Tiered("urn_mechanism")
    g, gl = T["mobile"], T["laptop"]
    for s in (-1, 1):
        gy = CY + s * 2.3
        Mg = P._tr(cx0 + 0.25, gy, YC + 2.2) @ P._ry(math.pi / 2)
        g.add(K._p_lathe([(0.0, 0.0), (0.55, 0.0), (0.55, 0.08), (0.0, 0.08)], segments=16), CAST, Mg)
        for k in range(16):
            a = 2 * math.pi * k / 16
            gl.box((cx0 + 0.25, gy + 0.55 * math.cos(a) - 0.04, YC + 2.2 + 0.55 * math.sin(a) - 0.04),
                   (cx0 + 0.33, gy + 0.62 * math.cos(a) + 0.04, YC + 2.2 + 0.62 * math.sin(a) + 0.04), CAST)
        g.add(K._p_lathe([(0.0, 0.0), (0.12, 0.0), (0.12, 0.2), (0.0, 0.2)], segments=8), BRONZE, Mg @ P._tr(0, 0, -0.06))
        g.box((cx0 + 0.012, gy - 0.2, YC + 1.9), (cx0 + 0.25, gy + 0.2, YC + 2.5), CAST)
        g.box((cx0 + 0.3, gy + 0.5, YC + 0.9), (cx0 + 0.34, gy + 0.56, YC + CH_H - 0.01), CAST)
        g.box((cx0 + 0.25, gy + 0.36, YC + 0.9), (cx0 + 0.45, gy + 0.7, YC + 1.5), CAST, bevel=0.02)
        for xg in (cx0 + 0.15, cx0 + 0.55):
            g.box((xg - 0.02, gy + 0.32, YC - 0.01), (xg + 0.02, gy + 0.36, YC + 2.0), CAST)
        K.col_box(f"urn_mech_{'s' if s < 0 else 'n'}", cx0, gy - 0.6, YC, cx0 + 0.6, gy + 0.75, YC + CH_H)
    T.finish(collide=False)

with part("chamber"):
    # stocked shelving (NE corner), crates (SE corner), a switch cabinet (SW corner), tarp over spare coils
    K.open_shelves("chamber_shelves", (cx1 - 1.4, cy1, YC), facing="s", width=1.9, height=2.3, depth=0.45, shelves=4, wood=CRATE,
                   kinds=("jars", "tins", "crate", "bottles"), materials=SHELF_MATS, bottom="crate")
    for i, (x, y, sz, ph) in enumerate(((cx1 - 0.55, cy0 + 0.5, (0.8, 0.65, 0.6), "n"), (cx1 - 1.35, cy0 + 0.45, (0.7, 0.6, 0.55), "n"),
                                        (cx1 - 0.6, cy0 + 0.5 - 0.0, (0.6, 0.5, 0.45), "e"))):
        z = YC + (0.6 if i == 2 else 0.0)
        K.crate(f"chamber_crate_{i}", (x, y, z), size=sz, facing=ph, wood=CRATE, collide=(i != 2))
    T = K.Tiered("switch_cabinet")
    g, gl = T["mobile"], T["laptop"]
    sw_x0, sw_x1 = cx0 + 0.9, cx0 + 1.6
    g.box((sw_x0, cy0 + 0.012, YC + 0.6), (sw_x1, cy0 + 0.32, YC + 2.2), CAST, bevel=0.015)
    for k in range(3):
        g.add(K._p_lathe([(0.0, 0.0), (0.08, 0.0), (0.08, 0.012), (0.0, 0.012)], segments=10), ("emissive", "f2c870"),
              P._tr(sw_x0 + 0.17 + k * 0.18, cy0 + 0.32, YC + 1.8) @ P._rx(-math.pi / 2))
        gl.box((sw_x0 + 0.13 + k * 0.18, cy0 + 0.32, YC + 1.0), (sw_x0 + 0.21 + k * 0.18, cy0 + 0.4, YC + 1.35), BRONZE)
    T.finish(collide=False)
    K.col_box("switch_cabinet", sw_x0, cy0, YC, sw_x1, cy0 + 0.4, YC + 2.2)
    # conduits along the ceiling line on both long walls (with elbows down to the bank and the bench on Laptop)
    T = K.Tiered("chamber_conduits")
    g, gl = T["mobile"], T["laptop"]
    for yy in (cy0 + 0.35, cy1 - 0.35):
        for zz in (YC + CH_H - 0.45, YC + CH_H - 0.62):
            g.add(K._p_lathe([(0.0, 0.0), (0.045, 0.0), (0.045, cx1 - cx0 - 1.4), (0.0, cx1 - cx0 - 1.4)], segments=6), CAST,
                  P._tr(cx0 + 0.9, yy, zz) @ P._ry(math.pi / 2))
    for xx in (bx0 + 0.6, bx1 - 0.6):
        gl.add(K._p_lathe([(0.0, 0.0), (0.045, 0.0), (0.045, 1.0), (0.0, 1.0)], segments=6), CAST, P._tr(xx, cy0 + 0.35, YC + 1.75))
    T.finish(collide=False)
with part("chamber_shell"):
    # lamps: caged pendants
    for k, (x, y) in enumerate(((cx0 + 2.2, CY), (cx0 + 6.2, CY), (cx0 + 4.2, CY - 2.6), (cx0 + 4.2, CY + 2.6))):
        T = K.Tiered(f"chamber_pendant_{k}")
        g, gl = T["mobile"], T["laptop"]
        g.lathe([(0.0, 0.0), (0.06, 0.0), (0.05, -0.04), (0.0, -0.045)], (x, y, YC + CH_H), CAST, segments=6)
        g.lathe([(0.0, 0.0), (0.012, 0.0), (0.012, -0.5), (0.0, -0.5)], (x, y, YC + CH_H - 0.04), CAST, segments=4)
        zs_ = YC + CH_H - 0.54
        g.lathe([(0.0, 0.0), (0.05, 0.0), (0.22, -0.12), (0.23, -0.14), (0.0, -0.14)], (x, y, zs_), BRONZE, segments=10)
        g.lathe([(0.0, -0.13), (0.07, -0.15), (0.075, -0.24), (0.0, -0.28)], (x, y, zs_), GLOW, segments=8)
        T.finish(collide=False)
        light(f"chamber_lamp_{k}", (x, y, zs_ - 0.25), [Z6C], 4.4 if k < 2 else 3.2, 6.0, WARM["amber"], min_tier="mobile" if k < 2 else "laptop")

# ================================================================== lights: sun keys (Laptop/Ultra shadows; never a point light)
spot("sun_lagoon", (30.0, -30.0, 34.0), (0.0, 0.0, 0.0), [Z6A], intensity=60.0, distance=80.0, angle=0.8)
spot("sun_rotunda", (5.0, 0.0, 34.0), (CX, CY, YR), [Z6B], intensity=60.0, distance=80.0, angle=0.75)

# ================================================================== markers
for zid, (pos, q) in ORIGINS.items():
    K.marker_origin(zid, pos, q)

K.marker_spawn(Z6A, L(Z6A, 0.0, 0.0, 9.5), 0.0)
K.marker_spawn(Z6B, L(Z6B, 0.0, 0.0, 8.2), math.pi / 2)
K.marker_spawn(Z6C, L(Z6C, 0.0, 0.0, 3.6), -math.pi / 2)

K.marker_zone(Z6A, PROM[0] - 0.5, WALK_S[1] - 0.7, -0.6, PROM[2] + 0.5, 3.3, 15.0)                 # drop-off, promenade
K.marker_zone(Z6A, LAG[0], 3.3, -1.5, LAG[2], 12.5, 15.0)                                        # stage, backstage deck over the water
K.marker_zone(Z6B, PREC[0] - 0.2, 3.3, 0.1, LAG[0], PREC[3] + 0.2, 30.0)                          # rotunda precinct
K.marker_zone(Z6C, HX0 - 0.4, CH[1] - 0.4, YC - 0.8, CH[2] + 0.4, CH[3] + 0.4, 0.1)                  # hatch stair and chamber

# ------------------------------------------------------------------ hotspot overrides at the two doors. Story aims and camera staging are owned by the scene.
K.marker_hotspot("hotspot_6a_to_6b_whispering_rotunda", Z6A, ((GATE[0] + GATE[1]) / 2, 2.5, Z0 + 1.4))
K.marker_hotspot("hotspot_6b_to_6a_lagoon_pavilion", Z6B, ((GATE[0] + GATE[1]) / 2, 4.9, YR + 1.4))
K.marker_hotspot("hotspot_6b_to_6c_sub_plinth_chamber", Z6B, (HX0 - 0.7, CY, YR + 0.9))

# Seat moved legacy anchors where the old points fall inside the rebuilt exhibits.
# The scene lane adds facing, proof gates and Classic camera changes.
for zone, suffix, pos in (
    (Z6A, "item_1915_scintillator_gobos", (-5.12, 1.19, 2.894)),
    (Z6A, "puzzle_23_tensor_firewall", (9.30, 1.25, -3.034)),
    (Z6A, "ceremonial_matcha_bar", (8.80, 1.46, 6.883)),
    (Z6B, "monumental_urn_pedestal", (0, .83, 1.06)),
    (Z6C, "item_artifact_sentinel_ring", (0, 1.47, -3.03)),
):
    K.marker_hotspot(f"hotspot_{zone[5:7]}_{suffix}", zone, L(zone, *pos))

if os.environ.get("PALACE_STATS"):
    rows = []
    for o in bpy.data.objects:
        if o.type == "MESH" and not K._is_marker(o.name):
            rows.append((K._tri_count(o.data), o.get("sotgg_tier", "mobile"), o.get("sotgg_chunk"), o.name))
    for r in sorted(rows, reverse=True)[:int(os.environ.get("PALACE_STATS_N", "45"))]:
        print("[stats]", *r)
O.paint(water_z=WATER)
# Keep the authored albedos as vertex tints. Use one runtime material per finish/chunk
# so lights and windows can keep their own shaders and the adjoining zones have draw headroom.
tints_by_chunk = {}
for chunk_id, groups in {
    "grounds": (
        (("castIron", "8a8c90"), ("1e1e20", "2e2c2a", "3a3a3e")),
        (("stucco", "e2d6be"), ("c4b498", "c8b8a0", "d8ccb4")),
        (TRAV, ("b39c78",)),
        (LINEN_W, ("7a2e3a",)),
        (LEAF, ("3e5236",)),
        (("bark", "b3a892"), ("5a4a3c",)),
        (("foliageCard", "688253"), ("3c5131", "445a30", "4c6636", "506839", "55662f", "66755a")),
        (("emissive", "ffd8e8"), ("3ad8e8", "4a78b4", "ffc98a")),
    ),
    "rotunda": ((TRAV, ("b39c78", "cbb894")),),
    "chamber_shell": ((CH_CEIL, ("b39c78",)),),
}.items():
    tints_by_chunk[chunk_id] = {K._m((base[0], tint)).name: K._m(base)
                                for base, variants in groups for tint in variants}

for obj in bpy.data.objects:
    palette = tints_by_chunk.get(obj.get("sotgg_chunk"))
    if palette and obj.type == "MESH" and not K._is_marker(obj.name) and not obj.get("sotgg_highlight"):
        P.batch_tints(obj, palette)

K.export_level(LEVEL_ID)

if "--previews" in ARGS:
    PV = "level_6_palace/"
    SHOTS = {
        "curb": ((0.0, -14.0, 1.7), (0.0, 10.0, 3.0), 18),
        "promenade_stage": ((0.0, -5.0, 1.7), (0.0, 8.0, 3.0), 18),
        "promenade_rotunda": ((-6.0, -2.0, 1.7), (-25.0, 28.0, 8.0), 18),
        "stage_from_side": ((-9.0, 1.5, 1.7), (2.0, 7.0, 2.5), 18),
        "console": ((-5.9, -4.4, 1.7), (-5.9, -1.5, 1.2), 20),
        "vip": ((8.0, 1.6, 1.7), (9.4, 4.6, 1.5), 20),
        "matcha": ((7.8, -8.6, 1.7), (9.0, -5.5, 1.3), 20),
        "gate": ((-22.0, -2.0, 1.7), (-22.0, 10.0, 2.5), 18),
        "colonnade": ((-24.0, 8.5, YR + 1.7), (-40.0, 20.0, YR + 3.0), 18),
        "rotunda_arch": ((-13.0, CY, YR + 1.7), (CX, CY, YR + 4.0), 18),
        "rotunda_inside": ((CX + 7.0, CY - 2.0, YR + 1.7), (CX - 8.0, CY + 2.0, YR + 3.0), 16),
        "dome_up": ((CX + 3.0, CY, YR + 1.7), (CX - 1.0, CY, YR + 16.0), 14),
        "hatch": ((HX0 - 2.2, CY - 1.6, YR + 1.7), (HX1, CY, YR - 1.5), 18),
        "terrace": ((-13.5, CY - 5.0, YR + 1.7), (10.0, 10.0, 1.0), 18),
        "stair_down": ((HX0 + 0.3, CY, YR + 1.6), (SX0 + 2.0, CY, YC + 1.0), 18),
        "chamber_in": ((CX + 0.2, CY, YC + 1.65), (CX + 8.0, CY, YC + 1.0), 16),
        "chamber_bank": ((CX + 3.6, CY - 1.0, YC + 1.65), (CX + 4.5, CY - 4.5, YC + 1.0), 18),
        "chamber_bench": ((CX + 3.6, CY + 1.0, YC + 1.65), (CX + 4.5, CY + 4.5, YC + 1.2), 18),
        "chamber_back": ((CX + 7.6, CY, YC + 1.65), (CX - 1.0, CY, YC + 1.5), 16),
        "overview": ((40.0, -40.0, 30.0), (-10.0, 20.0, 0.0), 18),
    }
    only = [a.split("=", 1)[1] for a in ARGS if a.startswith("--only=")]
    for nm, (cam, tgt, lens) in SHOTS.items():
        if only and nm not in only[0].split(","):
            continue
        K.render_preview(PV + nm + ".png", cam, tgt, lens=lens, resolution=(960, 540), samples=16)
