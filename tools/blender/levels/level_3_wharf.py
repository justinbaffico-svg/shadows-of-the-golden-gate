"""level_3_wharf: the Fisherman's Wharf district as one continuous level (Phase 4).

Hosts zone_3a_cable_turnaround (waterfront street, cable-car turnaround plaza, foot of the hill street),
zone_3b_pier43_boardwalk (pier apron, ferry arch, outer pier, boat landing), zone_3c_penny_arcade (pier shed
arcade hall), zone_3d_chandlery_office (chandlery on the pier) and zone_3e_cable_sheave_vault (sheave vault
under the street with the tidal slip under the chandlery), per docs/specs/phase2-level-pipeline.md v1.1.

Blender authoring axes: +X east, +Y north (towards the bay), +Z up. three(x, y, z) = blender(x, z, -y).
Levels: street, plaza and pier deck 0.00; sidewalks 0.15; arcade floor 0.15; chandlery floor 0.50;
vault floor -3.00; bay water -3.60 (engine water plane); boat float -3.25. Stairs rise 0.25 m.

Legacy staging (decision P4): ORIGIN_ per zone, legacy zone-local points mapped with L(zone, x, y, z).
Hand-off note: docs/qa/phase4-wharf-level-notes.md. All layout, names and art are original.

Run: tools/blender/build-level.sh level_3_wharf [--previews] [--only=a,b]
"""

import contextlib
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
import sotgg_kit as K  # noqa: E402
import sotgg_outdoor as O  # noqa: E402
import level_3_wharf_parts as P  # noqa: E402
import presidio_parts as Presidio  # noqa: E402
import sotgg_vehicles as V  # noqa: E402
import wharf_clues as C  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402

LEVEL_ID = "level_3_wharf"
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

Z3A, Z3B, Z3C = "zone_3a_cable_turnaround", "zone_3b_pier43_boardwalk", "zone_3c_penny_arcade"
Z3D, Z3E = "zone_3d_chandlery_office", "zone_3e_cable_sheave_vault"

Z0, ZSW, ZAR, ZCH, ZV = 0.0, 0.15, 0.15, 0.5, -3.0
WATER, ZFLOAT = -3.6, -3.25
RISE = 0.25
SEAWALL_Y = 9.5

# zone origins: Blender position + yaw quarter turns (legacy zone-local three.js frame -> level)
ORIGINS = {
    Z3A: ((0.0, 0.0, Z0), 0),
    Z3B: ((0.0, 18.5, Z0), 0),
    Z3C: ((-19.8, 18.7, ZAR), 1),      # hall entrance (legacy +Z) faces east onto the pier apron
    Z3D: ((18.4, 17.0, ZCH), 3),       # office entrance (legacy +Z) faces west onto the pier apron
    Z3E: ((12.0, 5.6, ZV), 1),         # tidal slip (legacy +Z) lies east, under the chandlery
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


# ------------------------------------------------------------------ palette (each (chunk, material) is one Mobile draw call)
# The shared exterior and room chunks reuse a short palette to limit Mobile draws.
ASPH, CONC, GRAN = ("asphalt", "3e3e40"), ("concrete", "9c978c"), ("rock", "8a857c")
CAST, BRASS = ("castIron", "2e2c2a"), "brass"
GLOW, SHOPGLOW, FROST = ("emissive", "ffc98a"), ("emissive", "a07a4a"), ("emissive", "5a5850")
# Phase 4c: outdoor lamp glass (dim by day), lit windows seen from outdoors (one tint for all three styles so the
# shopfront door transoms, shed frost panes and upper rooms share materials), granite setts on the plaza, bark
LAMPG = ("lamp", "ffc98a")
LIT_HEX = "f2c890"
WIN_SHOP, WIN_ROOM, WIN_FROST = ("window:shop", LIT_HEX), ("window:room", LIT_HEX), ("window:frost", LIT_HEX)
SETTS = ("paving", "8a857c")
SEAL = CAST           # wet sea lion hide: dark iron reads as wet skin and saves the exterior chunk its leather draw call
STONE = SETTS         # exterior dressed stone (kerbs, seawall, piers, plinths): shares the plaza's draw call
PLANK, PILE = ("pierPlanks", "8a7660"), ("varnishedWood", "4a3a2e")
CREAM, MAROON, BLUE = ("paintedTimber", "e8dcc4"), ("paintedTimber", "7a1c26"), ("paintedTimber", "3a4e62")
SAGE, OCHRE = ("siding", "6a7a6a"), ("siding", "b09a78")      # lapped timber everywhere these tints are used (one draw call each)
STUCCO, BRICK = ("stucco", "c4b498"), ("redBrick", "8a4a36")
LEAF, GRASS, AWN, LEATHER = ("foliage", "566a40"), ("grass", "6a7a4a"), ("linen", "8a3a2e"), ("leather", "4a3a2c")
ROOF = ASPH
SAGE_S, BLUE_S, OCHRE_S = SAGE, ("siding", "3a4e62"), OCHRE   # B1-2: horizontal laps, 0.15 m
ARC_BODY, CH_BODY = SAGE_S, BLUE_S
# interiors
MAH = ("varnishedWood", "4a2a1a")                                   # arcade dark wood (trim, machines, trusses)
AR_FLOOR, CH_FLOOR = ("woodFloor", "6a4228"), ("woodFloor", "5a3820")
CH_WALL, TEAK = ("varnishedWood", "7a5236"), ("varnishedWood", "3b2314")
LINEN = ("linen", "c8b890")
VAULT_WALL, VAULT_FLOOR = ("concrete", "7a7872"), ("concrete", "403f41")   # B1-8: the floor is wet, darker than the walls
SOOT = ("sootBrick", "4a3a32")
IRON_V = ("castIron", "4a4a48")                                       # B1-9: vault machine housings (lighter than the 2e2c2a ironwork)
BLUE_V, CREAM_V = ("paintedTimber", "3a4e62"), ("paintedTimber", "e8dcc4")   # vault-chunk boat (own draw calls)
SHELF_MATS = {"china": CREAM, "jar": CREAM, "tin": BRASS, "bottle": "glass", "crate": TEAK, "sack": LINEN}

# ------------------------------------------------------------------ chunks
VIS = {
    # The shared street, park, apron and shed shells supply the views from room windows and doors.
    "waterfront": [Z3A, Z3B, Z3C, Z3D],
    "hatch_plaza": [Z3A, Z3E],
    "hatch_chandlery": [Z3D, Z3E],
    "turnaround_finds": [Z3A],
    "counter_finds": [Z3B],
    "chandlery_lock": [Z3B, Z3D],
    "arcade": [Z3C],
    "chandlery": [Z3D],
    "vault": [Z3E],
    # The south-facing shopfronts, hillside and deep pier are visible outdoors.
    "launch": [Z3A, Z3B],
}
CHUNK_OF = {"street": "waterfront", "pier": "waterfront"}


def part(c):
    c = CHUNK_OF.get(c, c)
    return K.chunk(c, VIS[c])


@contextlib.contextmanager
def laptop_only():
    before = set(o.name for o in bpy.data.objects)
    yield
    for o in bpy.data.objects:
        if o.name not in before and o.type == "MESH" and not K._is_marker(o.name) and o.get("sotgg_tier") != "ultra":
            K.tier(o, "laptop")


WARM = {"lamp": "ffb878", "bulb": "ffbf80", "neon": "ff8a5a", "cool": "d8e2f0", "work": "ffd9a0"}


def light(lid, pos, zones, intensity=4.0, distance=7.0, color=WARM["lamp"], min_tier="mobile", pool=None, bake=None):
    """Point light marker. Outdoor lamps pass `pool` (Phase 4c): True, a radius, or (ground_z, radius).
    `bake` (docs/11 A1): None = default lamp bake, a radius or (radius, strength) to override it."""
    K.marker_light(lid, "point", tuple(pos), color=color, intensity=intensity, distance=distance, zone_ids=zones, min_tier=min_tier,
                   pool=pool, bake=bake)


def spot(lid, pos, target, zones, intensity=24.0, distance=30.0, color="e8eef4", angle=0.7, shadow=True, min_tier="laptop"):
    K.marker_light(lid, "spot", pos, color=color, intensity=intensity, distance=distance, zone_ids=zones, target=target,
                   angle_rad=angle, cast_shadow=shadow, min_tier=min_tier)


K.reset_scene()

# ================================================================== geometry constants
STREET_X0, STREET_X1 = -36.0, 26.0
PLAZA = (-10.5, -7.0, 10.5, SEAWALL_Y)
ROAD_Y0, ROAD_Y1 = -3.0, 4.0
HYDE_Y0 = -14.0
APRON = (-11.8, SEAWALL_Y, 11.8, 27.6)
OUTER = (-6.0, 27.6, 6.0, 64.0)
ARCH_Y0, ARCH_Y1 = 27.6, 29.0
ARC = (-36.0, 10.0, -12.0, 27.4)                 # arcade hall interior
CHN = (12.0, 10.0, 25.08, 25.0)                  # chandlery interior (east face = legacy local z -6.68)
VAULT = (3.0, -2.6, 16.6, 14.8)                  # sheave vault floor (quay to x 16.6)
SLIP = (16.6, -2.6, 23.4, 14.8)                  # tidal slip channel
# substation hatch (stair A) and the shanghai trapdoor (stair B)
# each opening runs one tread past the last tread whose feet are within 1.8 m (+ capsule radius) of the floor above
HA = (3.15, -5.32, 4.45, -2.52)
HB = (15.25, 11.9, 16.35, 14.62)
RUN_A, RUN_B = 0.28, 0.25
LAUNCH_Y = 29.1                                 # charter launch centreline (the radar set sits on its wheelhouse roof)

# ================================================================== STREET chunk: plaza, street, sidewalks, hill street
with part("street"):
    # --- plaza (granite setts) around the substation hatch, split into four slabs + supports
    px0, py0, px1, py1 = PLAZA
    for i, (x0, y0, x1, y1) in enumerate(((px0, py0, px1, HA[1]), (px0, HA[3], px1, py1), (px0, HA[1], HA[0], HA[3]),
                                           (HA[2], HA[1], px1, HA[3]))):
        K.bevel_box(f"plaza_slab_{i}", (x0, y0, Z0 - 0.3), (x1, y1, Z0), SETTS, bevel=0.0, segments=1)
        K.nav_box(f"plaza_{i}", x0, y0, x1, y1, Z0)
    # --- roadway and sidewalks either side of the plaza
    for nm, (x0, x1) in (("w", (STREET_X0, px0)), ("e", (px1, STREET_X1))):
        K.bevel_box(f"road_{nm}", (x0, ROAD_Y0, Z0 - 0.3), (x1, ROAD_Y1, Z0), ASPH, bevel=0.0, segments=1)
        K.nav_box(f"road_{nm}", x0, ROAD_Y0, x1, ROAD_Y1, Z0)
        K.bevel_box(f"walk_s_{nm}", (x0 + (0.15 if nm == "e" else 0.0), -7.0, Z0 - 0.3), (x1 - (0.15 if nm == "w" else 0.0), ROAD_Y0 - 0.15, ZSW), CONC, bevel=0.0, segments=1)
        K.nav_box(f"walk_s_{nm}", x0, -7.0, x1, ROAD_Y0, ZSW)
        K.bevel_box(f"walk_n_{nm}", (x0 + (0.15 if nm == "e" else 0.0), ROAD_Y1 + 0.15, Z0 - 0.3), (x1 - (0.15 if nm == "w" else 0.0), SEAWALL_Y, ZSW), CONC, bevel=0.0, segments=1)
        K.nav_box(f"walk_n_{nm}", x0, ROAD_Y1, x1, SEAWALL_Y, ZSW)
        # granite kerbs (top 10 mm under the sidewalk is not allowed: they are the sidewalk edge, flush top shared material differs
        # -> kerb top sits 12 mm above the sidewalk)
        K.bevel_box(f"kerb_s_{nm}", (x0, ROAD_Y0 - 0.15, Z0 - 0.3), (x1, ROAD_Y0, ZSW + 0.012), STONE, bevel=0.01, segments=1)
        K.bevel_box(f"kerb_n_{nm}", (x0, ROAD_Y1, Z0 - 0.3), (x1, ROAD_Y1 + 0.15, ZSW + 0.012), STONE, bevel=0.01, segments=1)
    # kerb returns where the sidewalks meet the plaza
    for nm, xk in (("w", px0), ("e", px1)):
        sx = -1 if nm == "w" else 1
        for y0, y1 in ((-7.0, ROAD_Y0 - 0.15), (ROAD_Y1 + 0.15, SEAWALL_Y)):
            K.bevel_box(f"kerb_r_{nm}_{y0:.0f}", (min(xk, xk + sx * 0.15), y0, Z0 - 0.3),
                        (max(xk, xk + sx * 0.15), y1, ZSW + 0.012), STONE, bevel=0.01, segments=1)
    # --- hill street (walkable to HYDE_Y0, then a road-works barrier; the street climbs on beyond, drawn only)
    K.bevel_box("hyde_road", (-3.5, HYDE_Y0, Z0 - 0.3), (3.5, py0, Z0), ASPH, bevel=0.0, segments=1)
    K.nav_box("hyde_road", -3.5, HYDE_Y0, 3.5, py0, Z0)
    for nm, (x0, x1) in (("w", (-6.0, -3.65)), ("e", (3.65, 6.0))):
        K.bevel_box(f"hyde_walk_{nm}", (x0, HYDE_Y0, Z0 - 0.3), (x1, py0, ZSW), CONC, bevel=0.0, segments=1)
        xa, xb = (x0, -3.5) if nm == "w" else (3.5, x1)
        K.nav_box(f"hyde_walk_{nm}", xa, HYDE_Y0, xb, py0, ZSW)
        kx0, kx1 = (-3.65, -3.5) if nm == "w" else (3.5, 3.65)
        K.bevel_box(f"hyde_kerb_{nm}", (kx0, HYDE_Y0, Z0 - 0.3), (kx1, py0, ZSW + 0.012), STONE, bevel=0.01, segments=1)
    # the hill beyond the barrier (drawn, not walkable): road and sidewalks climbing at 14 %
    SLOPE = 0.14
    g = K.Geo()
    yA, yB = HYDE_Y0, -62.0
    zA, zB = Z0, Z0 + (yA - yB) * SLOPE
    g.slab([(-3.5, yA, zA - 0.005), (3.5, yA, zA - 0.005), (3.5, yB, zB), (-3.5, yB, zB)], 0.4, ASPH, normal_hint=(0, 0, 1))
    g.build("hill_road")
    g = K.Geo()
    for sx in (-1, 1):
        xa, xb = sorted((sx * 3.5, sx * 6.0))
        g.slab([(xa, yA, zA + 0.15 - 0.005), (xb, yA, zA + 0.15 - 0.005), (xb, yB, zB + 0.15), (xa, yB, zB + 0.15)], 0.6, CONC,
               normal_hint=(0, 0, 1))
    g.build("hill_walks")
    g = K.Geo()
    for sx in (-0.762, 0.762):        # cable slot rails on the hill
        g.slab([(sx - 0.035, yA, zA + 0.03), (sx + 0.035, yA, zA + 0.03), (sx + 0.035, yB, zB + 0.03), (sx - 0.035, yB, zB + 0.03)], 0.06,
               CAST, normal_hint=(0, 0, 1))
    g.build("hill_rails")
    # cable-car rails and the cable slot across the plaza and the hill street (south of the turntable)
    for i, sx in enumerate((-0.762, 0.762)):
        K.bevel_box(f"rail_hyde_{i}", (sx - 0.035, HYDE_Y0, Z0 - 0.1), (sx + 0.035, -4.45, Z0 + 0.012), CAST, bevel=0.0, segments=1)
    K.bevel_box("cable_slot", (-0.02, HYDE_Y0, Z0 - 0.1), (0.02, -4.45, Z0 + 0.012), CAST, bevel=0.0, segments=1)

# ------------------------------------------------------------------ turntable, cable car, gripman kiosk, tool bench (legacy 3a staging)
with part("street"):
    P.turntable("turntable", 0.0, 0.0, Z0, r=4.5, rail_yaw=math.radians(-45.0))
    P.cable_car("cable_car", (0.0, 0.0, Z0 + 0.065), -45.0, length=7.6, glow=LAMPG, lit=LAMPG)
    # saloon lamps: a light marker and a bake source at each ceiling globe (the car is no longer a silhouette at night)
    for k, lp in enumerate(P.cable_car_lamps((0.0, 0.0, Z0 + 0.065), -45.0, length=7.6)):
        light(f"cable_car_lamp_{k}", lp, [Z3A], 2.6, 5.5, WARM["bulb"], min_tier="laptop", bake=(3.6, 0.9))
    half_length, half_width = 3.8, 1.225
    end = half_length * math.sqrt(2)
    side = half_width * math.sqrt(2)
    span = (end + side) / 2
    # Slice the rotated footprint along X. Its four edges are x+y = +/-end
    # and x-y = +/-side. Each AABB conservatively covers its entire slice.
    count = math.ceil(2 * span / 0.18)
    for i in range(count):
        x0 = -span + 2 * span * i / count
        x1 = -span + 2 * span * (i + 1) / count
        ymin = max(-end - x1, x0 - side)
        ymax = min(end - x0, x1 + side)
        # The saloon and underframe share the same sliced footprint. A tall core
        # on an independent grid previously left capsule-width notches at the ends.
        saloon_end = 2.65 * math.sqrt(2)
        cap_min = max(ymin, -saloon_end - x1)
        cap_max = min(ymax, saloon_end - x0)
        K.col_box(f"car_underframe_{i:02d}", x0, ymin, Z0, x1, ymax, Z0 + 0.685)
        if cap_max > cap_min + 0.001:
            K.col_box(f"cable_car_{i:02d}", x0, cap_min, Z0 + 0.685, x1, cap_max, Z0 + 2.63)
    # the kiosk stands 0.6 m east of its legacy spot so the plaque, bell-charm and trainer hotspots sit outside its wall
    P.octagon_kiosk("gripman_kiosk", 6.2, 2.0, Z0, r=1.4, h=2.7, door_dir=math.radians(0.0), window_glow=WIN_ROOM)
    # bell rhythm trainer: oak stand with a brass bell on a bracket, and the prize case with the contest plaque
    tx, ty = LF(Z3A, 3.85, -0.7)    # 0.15 m east of the legacy rig: clear of the kiosk camera node
    T = K.Tiered("bell_trainer")
    g, gl = T["mobile"], T["laptop"]
    g.box((tx - 0.3, ty - 0.28, Z0), (tx + 0.3, ty + 0.28, Z0 + 1.05), PILE, bevel=0.02)
    g.box((tx - 0.35, ty - 0.33, Z0 + 1.05), (tx + 0.35, ty + 0.33, Z0 + 1.1), PILE, bevel=0.01)
    g.box((tx - 0.03, ty - 0.03, Z0 + 1.1), (tx + 0.03, ty + 0.03, Z0 + 1.62), CAST)
    g.box((tx - 0.03, ty - 0.03, Z0 + 1.62), (tx + 0.25, ty + 0.03, Z0 + 1.66), CAST)
    g.lathe([(0.0, 0.0), (0.2, 0.0), (0.17, 0.05), (0.1, 0.22), (0.05, 0.27), (0.0, 0.29)], (tx + 0.22, ty, Z0 + 1.33), "brass", segments=12)
    g.box((tx + 0.3, ty - 0.02, Z0 + 1.1), (tx + 0.34, ty + 0.02, Z0 + 1.45), CAST)
    T.cols.append(((tx - 0.34, ty - 0.32, Z0), (tx + 0.34, ty + 0.32, Z0 + 1.1)))
    # Attach the close-packed kiosk display, so the public approaches it from
    # the west and cannot enter the narrow rear sliver behind the two stands.
    K.col_box("bell_trainer_case_join", tx + 0.33, ty - 0.13, Z0, 4.45, ty + 0.24, Z0 + 1.0)
    K.col_box("bell_case_kiosk_join", 4.93, 0.90, Z0, 5.14, 1.18, Z0 + 1.0)
    T.finish()
    cx_, cy_ = LF(Z3A, 4.7, -1.0)
    T = K.Tiered("bell_prize_case")
    g, gl = T["mobile"], T["laptop"]
    g.box((cx_ - 0.28, cy_ - 0.22, Z0), (cx_ + 0.28, cy_ + 0.22, Z0 + 1.0), PILE, bevel=0.015)
    for dx in (-0.26, 0.26):
        for dy in (-0.2, 0.2):
            g.box((cx_ + dx - 0.009, cy_ + dy - 0.009, Z0 + 1.0),
                  (cx_ + dx + 0.009, cy_ + dy + 0.009, Z0 + 1.35), BRASS)
    g.box((cx_ - 0.12, cy_ - 0.10, Z0 + 1.0), (cx_ + 0.12, cy_ + 0.10, Z0 + 1.045), AWN, bevel=0.018, color=(0.86, 0.26, 0.36))
    g.box((cx_ - 0.28, cy_ - 0.22, Z0 + 1.35), (cx_ + 0.28, cy_ + 0.22, Z0 + 1.39), PILE, bevel=0.01)
    # The plaque hangs from the western stiles, with the charm visible below it.
    K.bevel_box("bell_contest_plaque", (cx_ - 0.291, cy_ - 0.21, Z0 + 1.22),
                (cx_ - 0.255, cy_ + 0.21, Z0 + 1.412), BRASS, bevel=0)
    T.cols.append(((cx_ - 0.27, cy_ - 0.21, Z0), (cx_ + 0.27, cy_ + 0.21, Z0 + 1.0)))
    T.finish()
    with part("turnaround_finds"):
        C.bell_charm(cx_ - 0.01, cy_, Z0 + 1.045)
    # Mechanic's bench with sugar-pine blocks, linseed oil and two finds.
    bx, by = LF(Z3A, -5.4, -2.2)
    K.workbench("tool_bench", (bx, by, Z0), facing="e", size=(2.4, 1.0), height=0.96, wood=PILE)
    T = K.Tiered("tool_bench_kit")
    g, gl = T["mobile"], T["laptop"]
    for i in range(3):
        g.box((bx - 0.25 + i * 0.02, by - 0.75 + i * 0.22, Z0 + 0.96), (bx + 0.15 + i * 0.02, by - 0.57 + i * 0.22, Z0 + 1.1),
              PLANK, bevel=0.01)
    g.box((bx - 0.23, by - 0.99, Z0 + 0.96), (bx + 0.02, by - 0.80, Z0 + 1.18), CAST, bevel=0.016)
    g.lathe([(0, 0), (0.044, 0), (0.044, 0.026), (0, 0.026)],
            (bx - 0.12, by - 0.88, Z0 + 1.18), BRASS, segments=10)
    with part("turnaround_finds"):
        C.substation_wrench(bx + 0.29, by + 0.23, Z0 + 0.96)
        C.otis_journal(bx + 0.20, by + 0.81, Z0 + 0.96)
    # repair stall around the bench: a painted back wall (sign board on the street side), corner posts, a lean-to roof,
    # a pegboard of tools on the inside
    WB = bx - 0.62
    g.box((WB - 0.08, by - 1.4, Z0 - 0.02), (WB, by + 1.4, Z0 + 2.45), MAROON)
    g.box((WB - 0.1, by - 1.42, Z0 - 0.02), (WB - 0.08, by + 1.42, Z0 + 0.3), CREAM)
    g.box((WB - 0.11, by - 0.9, Z0 + 1.3), (WB - 0.08, by + 0.9, Z0 + 1.95), CREAM)
    g.box((WB, by - 1.2, Z0 + 1.0), (WB + 0.03, by + 1.2, Z0 + 2.0), PLANK)
    for i in range(6):
        yy = by - 1.0 + i * 0.38
        gl.box((WB + 0.03, yy - 0.02, Z0 + 1.4), (WB + 0.07, yy + 0.02, Z0 + 1.85), CAST)
    for yy in (by - 1.35, by + 1.35):
        g.box((bx + 0.55, yy - 0.05, Z0 - 0.02), (bx + 0.65, yy + 0.05, Z0 + 2.2), CREAM)
        K.col_box(f"tool_stall_post_{'s' if yy < by else 'n'}", bx + 0.55, yy - 0.05, Z0, bx + 0.65, yy + 0.05, Z0 + 2.2)
    g.slab([(WB - 0.2, by - 1.55, Z0 + 2.5), (WB - 0.2, by + 1.55, Z0 + 2.5), (bx + 0.85, by + 1.55, Z0 + 2.22), (bx + 0.85, by - 1.55, Z0 + 2.22)],
           0.06, ASPH, normal_hint=(0, 0, 1))
    g.box((bx + 0.82, by - 1.55, Z0 + 2.04), (bx + 0.86, by + 1.55, Z0 + 2.2), CREAM)
    T.finish(collide=False)
    K.col_box("tool_bench_back", WB - 0.11, by - 1.42, Z0, WB + 0.07, by + 1.42, Z0 + 2.45)
    lb = P.lamp_pendant("tool_stall_lamp", (bx, by, Z0 + 2.3), drop=0.35, glass=LAMPG, metal=CAST, rose=ASPH)
    light("tool_stall_lamp", lb, [Z3A], 2.5, 5.0, WARM["bulb"], min_tier="laptop", pool=2.6)

# ------------------------------------------------------------------ substation hatch (3a -> 3e) with its guard rails
with part("street"):
    T = K.Tiered("hatch_bollards")
    for i, (bx_, by_) in enumerate(((HA[0] - 0.22, HA[1] - 0.22), (HA[0] - 0.22, HA[3] + 0.22), (HA[2] + 1.62, HA[1] - 0.22),
                                     (HA[2] + 1.62, HA[3] + 0.22))):
        P.bollard(T["mobile"], T["laptop"], bx_, by_, Z0, mat=CAST, h=0.8)
        K.col_box(f"hatch_bollard_{i}", bx_ - 0.13, by_ - 0.13, Z0, bx_ + 0.13, by_ + 0.13, Z0 + 0.85)
    T.finish(collide=False)
    # cast-iron frame around the opening (12 mm proud of the setts) and the slide track north of it
    T = K.Tiered("hatch_frame")
    g = T["mobile"]
    # lining inside the opening (outer faces against the slab edges, top 12 mm proud) and two slide rails east of it
    for (x0, y0, x1, y1) in ((HA[0], HA[1], HA[2], HA[1] + 0.05), (HA[0], HA[3] - 0.05, HA[2], HA[3]),
                             (HA[0], HA[1] + 0.05, HA[0] + 0.05, HA[3] - 0.05), (HA[2] - 0.05, HA[1] + 0.05, HA[2], HA[3] - 0.05)):
        g.box((x0, y0, Z0 - 0.3), (x1, y1, Z0 + 0.012), CAST)
    for yy in (HA[1] + 0.1, HA[3] - 0.1):
        g.box((HA[2], yy - 0.04, Z0 - 0.05), (HA[2] + 1.45, yy + 0.04, Z0 + 0.012), CAST)
    T.finish(collide=False)
    with part("hatch_plaza"):
        P.floor_hatch("substation_hatch_3e", HA[0], HA[1], HA[2], HA[3], Z0,
                      (1.42, 0.0, 0.0), Z3A, Z3E, "hotspot_3a_to_3e_sheave_vault", kind="steel")
    K.bevel_box("substation_hatch_collar_plate", (HA[0] - 0.29, HA[1] + 0.10, Z0 - 0.018),
                (HA[0] - 0.035, HA[1] + 0.76, Z0 + 0.013), CAST, bevel=0)
    # Stairwell walls under the street are built with the vault.

with part("launch"), laptop_only():
    car = K.Tiered("wayfarer_hyde")
    lo, hi = V.wayfarer(
        car, (-5.45, -5.25, Z0), yaw=math.pi / 2,
        look={V.LAMP: GLOW, V.CYAN: ("emissive", "3ad8e8"), V.RED: GLOW},
    )
    car.finish(collide=False)
    K.col_box("wayfarer_hyde", lo.x, lo.y, Z0, hi.x, hi.y, hi.z)

# ------------------------------------------------------------------ street furniture, lamps, trees
with part("street"):
    LAMPS = [(-30.0, -6.2), (-18.0, -6.2), (-8.5, -6.4), (8.5, -6.4), (18.0, -6.04), (-30.0, 8.9), (-18.0, 8.9), (18.0, 8.9),
             (-8.5, 8.9), (8.5, 8.9), (-5.4, -12.5), (5.4, -12.5)]
    for i, (x, y) in enumerate(LAMPS):
        zz = ZSW if (abs(x) > 10.5 or abs(y) > 7.0) and not (abs(x) < 10.5 and y > -7.0) else Z0
        b = K.street_lamp(f"street_lamp_{i}", (x, y, zz), iron=CAST)
        light(f"street_lamp_{i}", b, [Z3A, Z3B] if y > 5 else [Z3A], 5.0, 10.0, pool=True)
    T = K.Tiered("street_furniture")
    g, gl = T["mobile"], T["laptop"]
    for i, (x, y) in enumerate(((-24.0, 8.6), (-14.0, 8.6), (14.0, 8.6), (22.0, 8.6), (-26.0, -6.6), (16.0, -6.6))):
        P.litter_bin(g, x, y, ZSW)
        K.col_box(f"bin_{i}", x - 0.3, y - 0.3, ZSW, x + 0.3, y + 0.3, ZSW + 1.0)
    for i, x in enumerate((-9.6, -7.6, 7.6, 9.6)):
        P.bollard(g, gl, x, 9.0, Z0)
        K.col_box(f"bollard_{i}", x - 0.14, 8.86, Z0, x + 0.14, 9.14, Z0 + 0.8)
    T.finish(collide=False)
    for i, (x, f) in enumerate(((-28.0, "s"), (-21.0, "s"), (12.5, "s"), (20.5, "s"))):
        P.park_bench(f"prom_bench_{i}", (x, 8.85, ZSW), f)
    for i, (x, y) in enumerate(((-33.5, 6.6), (-12.8, 6.6), (12.8, 6.6), (24.0, 6.6))):
        O.tree(f"prom_tree_{i}", (x, y, ZSW - 0.03), kind="broadleaf", height=6.4, spread=2.1, leaf=LEAF)
        K.bevel_box(f"tree_grate_{i}", (x - 0.6, y - 0.6, ZSW - 0.1), (x + 0.6, y + 0.6, ZSW + 0.012), CAST, bevel=0.0, segments=1)
    # cable car stop: post with a sign and a waiting bench at the foot of the hill street (transit to the house)
    T = K.Tiered("car_stop")
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.05, 0.0), (0.05, 2.8), (0.0, 2.8)], (-1.95, -7.4, Z0 - 0.02), CAST, segments=6)
    g.box((-2.35, -7.43, Z0 + 2.15), (-1.55, -7.37, Z0 + 2.7), MAROON, bevel=0.01)
    g.box((-2.3, -7.44, Z0 + 2.2), (-1.6, -7.43, Z0 + 2.65), CREAM)
    T.finish(collide=False)
    K.col_box("car_stop_post", -2.02, -7.47, Z0, -1.88, -7.33, Z0 + 2.8)
    P.park_bench("car_stop_bench", (-4.8, -8.6, ZSW), "e", length=1.6)
    # road-works barrier closing the hill street
    T = K.Tiered("hill_barrier")
    g, gl = T["mobile"], T["laptop"]
    for i, xc in enumerate((-4.6, -1.8, 1.0, 3.8)):
        for zz in (0.55, 0.95):
            g.box((xc - 0.95, HYDE_Y0 - 0.2, Z0 + zz), (xc + 0.95, HYDE_Y0 - 0.16, Z0 + zz + 0.2), OCHRE)
        for sx in (-0.8, 0.8):
            g.box((xc + sx - 0.04, HYDE_Y0 - 0.45, Z0 - 0.02), (xc + sx + 0.04, HYDE_Y0 - 0.15, Z0 + 1.2), CREAM)
    for i, xc in enumerate((-5.6, -0.4, 4.9)):
        gl.lathe([(0.0, 0.0), (0.2, 0.0), (0.2, 0.03), (0.12, 0.05), (0.03, 0.72), (0.0, 0.74)], (xc, HYDE_Y0 + 0.4, Z0), MAROON,
                 segments=8)
    T.finish(collide=False)
    K.col_box("hill_barrier", -6.0, HYDE_Y0 - 0.5, Z0, 6.0, HYDE_Y0 - 0.1, Z0 + 1.3)

# ------------------------------------------------------------------ south-side waterfront shops and the hill street houses
CELL = [100]          # running U cell for lit panes, so every window shows its own fake room


def next_cell():
    CELL[0] += 1
    return CELL[0]


SF_DOOR_W = 1.05      # O.shopfront door width (its door leaf is recessed 0.16..0.2 m behind the wall plane)


def shop_block(name, x0, x1, y_front, depth, storeys, body, trim, sign, awn=None, side_l=False, side_r=False, base=STONE, plain_bays=()):
    """Two- or three-storey waterfront commercial building facing the street (+Y), B1 item 1: the A4 facade kit.
    Every bay is a real shopfront (0.18 m window reveal, 0.9 m deep display room with props, 0.6 m door recess,
    transom, fascia, awning with valance and arms), the upper floors have two real windows a bay (0.18 m reveal,
    0.06 m sill, 0.5 m room box), and a cornice stands 0.35 m proud. The wall is sheets with openings; the
    building mass starts 1.15 m behind the wall plane (see P.street_block)."""
    P.street_block(name, x0, x1, y_front, depth, storeys, body, trim, sign, z=ZSW, awn=awn, side_l=side_l, side_r=side_r, base=base,
                   far_bays=plain_bays)


with part("launch"):
    # (x0 -40.8: four 4.7 m bays put a pilaster, not a shopfront, where the park fence meets the facade at x -36.1)
    shop_block("shops_w2", STREET_X0 - 4.8, -22.0, -7.0, 10.0, 2, STUCCO, CREAM, BLUE, awn=AWN, plain_bays=(0,))
    shop_block("shops_w1", -22.0, -6.0, -7.0, 10.0, 3, STUCCO, CREAM, MAROON, awn=AWN, side_r=True)
    shop_block("shops_e1", 6.0, 18.0, -7.0, 10.0, 3, BRICK, CREAM, BLUE, awn=AWN, side_l=True)
    shop_block("shops_e2", 18.0, STREET_X1 + 0.5, -7.0, 10.0, 2, STUCCO, CREAM, SAGE, awn=AWN)
    # hill street houses climbing south (drawn; facades face the hill street)
    for side, xf, fac in (("w", -6.0, "e"), ("e", 6.0, "w")):
        y = -17.0
        k = 0
        tints = [SAGE, OCHRE, BLUE, CREAM, STUCCO]
        while y > -62.0:
            ya, yb = y - 7.2, y
            zg = Z0 + max(0.0, (HYDE_Y0 - (ya + yb) / 2)) * 0.14
            K.rowhouse(f"hill_house_{side}{k}", ya, yb, xf, facing=fac, z_ground=zg + 0.15, z_floor=zg + 1.1, eave=zg + 8.2, depth=11.0,
                       body=tints[(k + (2 if side == "e" else 0)) % len(tints)], trim=CREAM, base=STONE, door=PILE, lit=LAMPG, dark=CAST,
                       bay="left" if k % 2 else "right", lit_ratio=0.5)
            y = ya
            k += 1
    # far end of the hill: a crest of houses across the street so the hill never ends in sky at eye level
    for i, (x0, x1) in enumerate(((-12.0, -4.0), (-4.0, 4.0), (4.1, 11.6))):
        zg = Z0 + (HYDE_Y0 + 62.0) * 0.14
        K.rowhouse(f"hill_crest_{i}", x0, x1, -62.0, facing="n", z_ground=zg, z_floor=zg + 1.0, eave=zg + 8.0, depth=8.0,
                   body=[OCHRE, SAGE, BLUE][i], trim=CREAM, base=STONE, door=PILE, lit=LAMPG, dark=CAST, bay="left" if i % 2 else "right", lit_ratio=0.55)
    K.col_box("hill_houses_w", -16.0, -64.0, Z0, -6.0, -7.0, Z0 + 12.0)
    K.col_box("hill_houses_e", 6.0, -64.0, Z0, 16.0, -7.0, Z0 + 12.0)

# ------------------------------------------------------------------ street ends: park and cove to the west, warehouse to the east
with part("launch"):
    # west: low granite wall and railing, lawn and trees, the cove beach beyond
    g = K.Geo()
    g.slab([(-69.6, SEAWALL_Y - 0.6, ZSW + 0.24), (STREET_X0 - 0.75, SEAWALL_Y - 0.6, ZSW + 0.24), (STREET_X0 - 0.75, SEAWALL_Y + 9.0, WATER - 0.6),
            (-69.6, SEAWALL_Y + 9.0, WATER - 0.6)], 0.4, ("sand", "c2b088"), normal_hint=(0, 0, 1))
    g.build("cove_beach")
    K.iron_fence("west_fence", (STREET_X0 - 0.1, -7.0), (STREET_X0 - 0.1, SEAWALL_Y), ZSW, height=1.1, iron=CAST, plinth=STONE)
    K.bevel_box("park_lawn", (-70.0, -30.0, Z0 - 0.3), (STREET_X0 - 0.25, SEAWALL_Y - 0.6, ZSW + 0.25), GRASS, bevel=0.0, segments=1)
    K.bevel_box("park_path", (-58.0, -6.5, ZSW + 0.25), (STREET_X0 - 0.3, -4.0, ZSW + 0.27), CONC, bevel=0.0, segments=1)
    for i, (x, y) in enumerate(((-40.0, -3.0), (-46.0, 3.5), (-52.0, -6.0), (-44.5, -13.0), (-58.0, 1.0), (-63.0, -10.0))):
        O.tree(f"park_tree_{i}", (x, y, ZSW + 0.22), kind="broadleaf", height=7.5 + 0.6 * (i % 3), spread=2.9, leaf=LEAF, collide=False,
               cards=i < 4, density=1.0 if i < 2 else 0.6)
    for i, (x, y) in enumerate(((-41.0, 2.0), (-49.0, -1.0))):
        P.park_bench(f"park_bench_{i}", (x, y, ZSW + 0.25), "e", collide=False)
    # east: brick warehouse closing the street end
    T = K.Tiered("warehouse_e")
    g, gl = T["mobile"], T["laptop"]
    xw = STREET_X1 + 0.5
    g.box((xw, -14.0, Z0 - 0.1), (xw + 16.0, SEAWALL_Y + 1.5, 11.5), BRICK)
    for k in range(4):
        y0 = -12.5 + k * 5.6
        g.box((xw - 0.04, y0, Z0), (xw, y0 + 3.6, 4.0), PILE)          # cargo doors
        g.box((xw - 0.05, y0 + 1.79, Z0), (xw - 0.04, y0 + 1.81, 4.0), CAST)
        for zf in (5.2, 8.4):
            g.box((xw - 0.03, y0 + 0.6, zf), (xw, y0 + 3.0, zf + 2.0), CREAM)
            # Phase 4c: warehouse offices behind obscured panes (frost), a few dark (castIron)
            if (k + int(zf)) % 3 == 1:
                g.box((xw - 0.045, y0 + 0.7, zf + 0.1), (xw - 0.03, y0 + 2.9, zf + 1.9), CAST)
            else:
                P.lit_pane_cell(g, (xw - 0.045, y0 + 0.7, zf + 0.1), (xw - 0.03, y0 + 2.9, zf + 1.9), WIN_FROST, cell=next_cell())
            gl.box((xw - 0.065, y0 + 1.78, zf + 0.1), (xw - 0.045, y0 + 1.82, zf + 1.9), CREAM)            # glazing bar
            gl.box((xw - 0.1, y0 + 0.5, zf - 0.08), (xw, y0 + 3.1, zf), CREAM)                              # sill
    g.box((xw - 0.4, -14.2, 11.1), (xw, SEAWALL_Y + 1.7, 11.5), CREAM)
    gl.box((xw - 0.3, -14.0, 4.1), (xw, SEAWALL_Y + 1.5, 4.35), CREAM)
    T.finish(collide=False)
    K.col_box("warehouse_e", xw, -14.0, Z0, xw + 16.0, SEAWALL_Y + 1.5, 11.5)
    # seawall railings where the street meets open water
    P.timber_rail("seawall_rail_e", [(CHN[2] + 0.2, SEAWALL_Y - 0.12), (xw, SEAWALL_Y - 0.12)], ZSW, height=1.05, wood=CREAM)

# ------------------------------------------------------------------ Phase 4c: street-end dressing (park and cove west, warehouse dock east)
LAWN_Z = ZSW + 0.25


def cove_z(x, y):
    """Top of the cove beach slab (it falls from the lawn edge to below the water line)."""
    y0 = SEAWALL_Y - 0.6
    return ZSW + 0.24 + (y - y0) / 9.6 * (WATER - 0.6 - ZSW - 0.24)


with part("street"):
    # park lamps on the path (pools paint the path and lawn at night)
    for i, x in enumerate((-43.0, -53.5)):
        b = K.street_lamp(f"park_lamp_{i}", (x, -3.75, LAWN_Z - 0.02), iron=CAST)
        light(f"park_lamp_{i}", b, [Z3A], 4.0, 9.0, pool=(LAWN_Z + 0.02, 5.0))
    with laptop_only():
        # shrubs along the inside of the park fence and round the lawn, cove rocks and boulders at the water line
        for i, (x, y, rr) in enumerate(((-39.2, -2.4, 0.7), (-39.5, 1.6, 0.8), (-39.1, 5.8, 0.7), (-41.2, -8.4, 1.0), (-47.6, 6.2, 1.2),
                                         (-55.0, -2.6, 0.9), (-39.5, 7.6, 0.7))):
            O.shrub(f"park_shrub_{i}", (x, y, LAWN_Z - 0.04), radius=rr, height=0.9 + 0.3 * (i % 2), leaf=LEAF)
        g = K.Geo()
        O.rock_scatter(g, (-60.0, 13.6, -37.6, 17.9), 18, material=GRAN, seed=31, size=(0.45, 1.5), z_of=cove_z)
        g.build("cove_rocks")
        for i, (x, y, sz) in enumerate(((-40.5, 16.6, (2.2, 1.6, 1.3)), (-47.8, 17.4, (2.8, 2.0, 1.5)), (-56.0, 16.2, (1.8, 1.5, 1.1)))):
            O.boulder(f"cove_boulder_{i}", (x, y, cove_z(x, y) - 0.1), size=sz, material=GRAN, collide=False)
    # east: lanterns, crates and barrels at the warehouse dock end of the street
    for i, y in enumerate((-3.1, 2.9)):
        b = P.bracket_lantern(f"warehouse_lamp_{i}", (xw, y, Z0 + 4.65), "w", iron=CAST, glass=LAMPG)
        light(f"warehouse_lamp_{i}", b, [Z3A], 4.0, 8.0, pool=True)
    with laptop_only():
        K.crate("dock_crate_0", (25.55, 7.9, ZSW), size=(1.0, 0.8, 0.75), wood=PLANK, facing=6.0)
        K.crate("dock_crate_1", (25.6, 7.85, ZSW + 0.75), size=(0.7, 0.6, 0.5), wood=PLANK, facing=-9.0, collide=False)
        K.crate("dock_crate_2", (25.4, -6.2, ZSW), size=(0.9, 0.7, 0.7), wood=PLANK, facing=-4.0)
        T = K.Tiered("dock_barrels")
        g = T["mobile"]
        for (x, y) in ((25.75, 6.6), (25.2, 6.35), (25.8, -5.3)):
            g.lathe([(0.0, 0.0), (0.27, 0.0), (0.31, 0.2), (0.33, 0.45), (0.31, 0.7), (0.27, 0.9), (0.0, 0.9)], (x, y, ZSW - 0.02), PILE,
                    segments=10)
            for zz in (0.18, 0.7):
                g.lathe([(0.305, zz), (0.325, zz), (0.325, zz + 0.05), (0.305, zz + 0.05)], (x, y, ZSW - 0.02), CAST, segments=10)
        T.finish(collide=False)
    for i, (x, y) in enumerate(((25.75, 6.6), (25.2, 6.35), (25.8, -5.3))):
        K.col_box(f"dock_barrel_{i}", x - 0.3, y - 0.3, ZSW, x + 0.3, y + 0.3, ZSW + 0.9)

# ================================================================== PIER chunk: seawall, apron, arch, outer pier, boats, sheds
with part("pier"):
    # seawall face along the street (seen from the water and the boats) and its capping
    # (cut where the sheave vault and the tidal slip pass through it)
    K.bevel_box("seawall_w", (STREET_X0 - 14.0, SEAWALL_Y - 0.6, WATER - 2.0), (VAULT[0] - 0.3, SEAWALL_Y, Z0 - 0.5), STONE, bevel=0.0, segments=1)
    K.bevel_box("seawall_e", (SLIP[2] + 0.3, SEAWALL_Y - 0.6, WATER - 2.0), (STREET_X1 + 16.0, SEAWALL_Y, Z0 - 0.5), STONE, bevel=0.0, segments=1)
    # apron deck (pier planks) and outer pier with pilings
    P.pier_deck("apron", *APRON, Z0, WATER, edges=("n",), pile_every=4.0)
    with part("launch"):
        P.pier_deck("outer_pier", OUTER[0], ARCH_Y0, OUTER[2], OUTER[3], Z0, WATER, edges=("n", "e", "w"), pile_every=4.0)
    # rolling pier gate between the street and the apron (starts open)
    P.rolling_gate("pier_gate_3a_3b", -4.0, 4.0, SEAWALL_Y - 0.3, Z0, 2.2, -7.9, Z3A, Z3B, "hotspot_3a_to_3b_pier43_boardwalk")
    for i, x in enumerate((-4.2, 4.2)):
        K.bevel_box(f"gate_pier_{i}", (x - 0.25, SEAWALL_Y - 0.55, Z0), (x + 0.25, SEAWALL_Y - 0.05, Z0 + 2.9), STONE, bevel=0.02, segments=1,
                    collide=True)
        K.lathe_prop(f"gate_lamp_{i}", [(0.0, 0.0), (0.18, 0.0), (0.18, 0.08), (0.12, 0.1), (0.14, 0.45), (0.0, 0.5)],
                     (x, SEAWALL_Y - 0.3, Z0 + 2.9), LAMPG, segments=8)
        light(f"gate_lamp_{i}", (x, SEAWALL_Y - 0.3, Z0 + 3.2), [Z3A, Z3B], 3.5, 7.0, pool=(Z0, 4.0))
    # fixed railings either side of the gate along the seawall (the gate rolls in front of the west one)
    P.timber_rail("apron_rail_sw", [(APRON[0], SEAWALL_Y - 0.12), (-4.45, SEAWALL_Y - 0.12)], Z0, height=1.05, wood=CREAM)
    P.timber_rail("apron_rail_se", [(4.45, SEAWALL_Y - 0.12), (APRON[2], SEAWALL_Y - 0.12)], Z0, height=1.05, wood=CREAM)
    K.col_box("apron_rail_se_return", APRON[2] - 0.10, SEAWALL_Y - 0.19, Z0,
              APRON[2] + 0.10, CHN[1] + 0.02, Z0 + 1.1)
    # The solid continues across the tenon into the building's plinth.
    P.timber_rail("apron_rail_se_return", [(APRON[2], SEAWALL_Y), (APRON[2], CHN[1] + 0.02)],
                  Z0 + 0.012, height=1.038, wood=CREAM, collide=False)
    # apron north and east railings, the charter gangway gap at x 8.0 .. 9.2
    P.timber_rail("apron_rail_nw", [(APRON[0], APRON[3] - 0.1), (-6.25, APRON[3] - 0.1)], Z0, wood=CREAM)
    P.timber_rail("apron_rail_ne", [(6.25, APRON[3] - 0.1), (8.0, APRON[3] - 0.1)], Z0, wood=CREAM)
    P.timber_rail("apron_rail_ne2", [(9.2, APRON[3] - 0.1), (APRON[2] - 0.1, APRON[3] - 0.1), (APRON[2] - 0.1, CHN[3] + 0.2)], Z0, wood=CREAM)
    K.col_box("charter_gangway_chain", 8.0, APRON[3] - 0.15, Z0 + 0.6, 9.2, APRON[3] - 0.05, Z0 + 1.0)
    # ferry arch: two rusticated pilasters, an entablature with a cornice and a keystone, the arch rib (original Beaux-Arts design)
    T = K.Tiered("ferry_arch")
    g, gl = T["mobile"], T["laptop"]
    AW = CONC
    for sx in (-1, 1):
        xa, xb = sorted((sx * 4.8, sx * 6.2))
        g.box((xa - 0.1, ARCH_Y0 - 0.1, Z0 - 0.02), (xb + 0.1, ARCH_Y1 + 0.1, Z0 + 0.6), AW, bevel=0.02)
        g.box((xa, ARCH_Y0, Z0 + 0.6), (xb, ARCH_Y1, Z0 + 6.0), AW)
        for k in range(8):
            zz = Z0 + 0.9 + k * 0.62
            gl.box((xa - 0.012, ARCH_Y0 - 0.012, zz), (xb + 0.012, ARCH_Y1 + 0.012, zz + 0.05), CONC)
        g.box((xa - 0.12, ARCH_Y0 - 0.12, Z0 + 6.0), (xb + 0.12, ARCH_Y1 + 0.12, Z0 + 6.35), AW, bevel=0.03)
        K.col_box(f"ferry_arch_{'w' if sx < 0 else 'e'}", xa - 0.1, ARCH_Y0 - 0.1, Z0, xb + 0.1, ARCH_Y1 + 0.1, Z0 + 6.4)
    g.box((-6.4, ARCH_Y0 - 0.1, Z0 + 6.35), (6.4, ARCH_Y1 + 0.1, Z0 + 7.6), AW)
    g.box((-6.6, ARCH_Y0 - 0.25, Z0 + 7.6), (6.6, ARCH_Y1 + 0.25, Z0 + 7.85), AW, bevel=0.04)
    g.box((-6.7, ARCH_Y0 - 0.32, Z0 + 7.85), (6.7, ARCH_Y1 + 0.32, Z0 + 7.95), AW, bevel=0.02)
    g.box((-0.45, ARCH_Y0 - 0.14, Z0 + 5.6), (0.45, ARCH_Y1 + 0.14, Z0 + 6.9), CONC, bevel=0.02)
    # name panel (blank cartouche) and the arch rib under the entablature
    g.box((-2.6, ARCH_Y0 - 0.12, Z0 + 6.55), (2.6, ARCH_Y1 + 0.12, Z0 + 7.4), BLUE)
    rib = []
    for i in range(13):
        a = math.pi * i / 12
        rib.append((4.8 * math.cos(a), Z0 + 4.0 + 1.9 * math.sin(a)))
    for i in range(12):
        (xa, za), (xb, zb) = rib[i], rib[i + 1]
        g.prism([(xa, za), (xb, zb), (xb * 1.06, zb + 0.3), (xa * 1.06, za + 0.3)], (0, ARCH_Y0 + 0.2, 0), (1, 0, 0), (0, 0, 1),
                (0, ARCH_Y1 - ARCH_Y0 - 0.4, 0), AW)
    g.box((-4.8, ARCH_Y0 + 0.2, Z0 + 5.9), (4.8, ARCH_Y1 - 0.2, Z0 + 6.35), AW)
    T.finish(collide=False)
    # flagpole on the arch
    K.lathe_prop("arch_flagpole", [(0.0, 0.0), (0.06, 0.0), (0.04, 4.5), (0.07, 4.55), (0.0, 4.65)], (0.0, (ARCH_Y0 + ARCH_Y1) / 2, Z0 + 7.95),
                 CAST, segments=6)

# ------------------------------------------------------------------ apron dressing: chowder stand, charter booth, telescope, fog bell, crate, phones
with part("pier"):
    # sourdough chowder and oat-matcha stand (legacy origin (-5.8, -1.2) in 3b): counter facing south and east, awning, cauldron, tap tower
    sx_, sy_ = LF(Z3B, -5.8, -1.2)
    T = K.Tiered("chowder_stand")
    g, gl = T["mobile"], T["laptop"]
    STAND = OCHRE_S
    x0, x1, y0, y1 = sx_ - 1.9, sx_ + 1.9, sy_ - 0.75, sy_ + 0.75
    g.box((x0, y0, Z0 - 0.02), (x1, y1, Z0 + 1.02), STAND, bevel=0.02)
    g.box((x0 - 0.06, y0 - 0.12, Z0 + 1.02), (x1 + 0.06, y1 + 0.06, Z0 + 1.08), PILE, bevel=0.01)
    for k in range(4):                         # beadboard panels on the counter front (12 mm proud)
        xa = x0 + 0.15 + k * (x1 - x0 - 0.3) / 4
        gl.box((xa + 0.05, y0 - 0.012, Z0 + 0.15), (xa + (x1 - x0 - 0.3) / 4 - 0.05, y0, Z0 + 0.88), PILE)
    # back counter, posts and the awning roof
    g.box((x0, y1 - 0.35, Z0 + 1.08), (x1, y1, Z0 + 1.9), STAND)
    for px in (x0 + 0.05, x1 - 0.05):
        for py in (y0 + 0.05, y1 - 0.05):
            g.box((px - 0.05, py - 0.05, Z0 + 1.08), (px + 0.05, py + 0.05, Z0 + 2.6), STAND)
    g.slab([(x0 - 0.3, y0 - 0.5, Z0 + 2.45), (x1 + 0.3, y0 - 0.5, Z0 + 2.45), (x1 + 0.3, y1 + 0.1, Z0 + 2.85), (x0 - 0.3, y1 + 0.1, Z0 + 2.85)],
           0.05, AWN, normal_hint=(0, -0.3, 1))
    g.box((x0 - 0.3, y0 - 0.53, Z0 + 2.2), (x1 + 0.3, y0 - 0.5, Z0 + 2.45), AWN)
    # menu board (blank chalkboard) and the copper chowder cauldron, oat-matcha tap tower, snack rack
    g.box((x0 + 0.4, y1 - 0.37, Z0 + 1.95), (x0 + 1.6, y1 - 0.35, Z0 + 2.4), CAST)
    g.lathe([(0.0, 0.0), (0.36, 0.0), (0.42, 0.42), (0.44, 0.48), (0.0, 0.48)], (sx_ - 0.95, sy_ + 0.05, Z0 + 1.08), BRASS, segments=12)
    g.lathe([(0.0, 0.0), (0.4, 0.0), (0.4, 0.04), (0.0, 0.04)], (sx_ - 0.95, sy_ + 0.05, Z0 + 1.56), BRASS, segments=12)
    g.lathe([(0.0, 0.0), (0.2, 0.0), (0.16, 0.62), (0.0, 0.66)], (sx_ + 0.85, sy_ + 0.1, Z0 + 1.08), BRASS, segments=10)
    for k in range(3):
        g.box((sx_ + 0.62 + k * 0.18, sy_ - 0.22, Z0 + 1.45), (sx_ + 0.66 + k * 0.18, sy_ - 0.05, Z0 + 1.5), "brass")
    rx, ry = LF(Z3B, -4.15, -0.85)
    g.box((rx - 0.28, ry - 0.2, Z0 + 1.08), (rx + 0.28, ry + 0.25, Z0 + 1.9), PILE)
    for k in range(4):
        shelf = Z0 + 1.15 + k * 0.18
        g.box((rx - 0.26, ry - 0.22, shelf), (rx + 0.26, ry - 0.19, shelf + 0.023), OCHRE)
        for dx in (-0.16, 0, 0.16):
            x = rx + dx
            g.box((x - 0.058, ry - 0.246, shelf + 0.023),
                  (x + 0.058, ry - 0.207, shelf + 0.144), MAROON, bevel=0.004)
            gl.box((x - 0.054, ry - 0.244, shelf + 0.144),
                   (x + 0.054, ry - 0.209, shelf + 0.158), BRASS, bevel=0.002)
    for k in range(6):
        gl.lathe([(0, 0), (0.07, 0), (0.075, 0.05), (0.04, 0.08), (0, 0.085)],
                 (x0 + 0.44 + (k % 3) * 0.16, sy_ - 0.37 + (k // 3) * 0.17, Z0 + 1.08),
                 OCHRE, segments=6)
    P.chowder_counter_details(g, x0, y0, y1, Z0, CAST, BRICK, CREAM, PILE, OCHRE, SHOPGLOW)
    T.finish(collide=False)
    K.col_box("chowder_stand", x0, y0 - 0.10, Z0, x1, y1, Z0 + 1.08)
    K.col_box("chowder_stand_back", x0, y1 - 0.35, Z0 + 1.08, x1, y1, Z0 + 1.9)
    for index, (px, py) in enumerate((px, py) for px in (x0 + 0.05, x1 - 0.05) for py in (y0 + 0.05, y1 - 0.05)):
        K.col_box(f"chowder_awning_post_{index}", px - 0.05, py - 0.05, Z0 + 1.08, px + 0.05, py + 0.05, Z0 + 2.45)
    with part("counter_finds"):
        C.coco_fog_bar(x0 + 2.40, y0 + 0.10, Z0 + 1.095)
        C.quarter_roll(x0 + 2.82, y0 + 0.065, Z0 + 1.08)
    # charter boat booth (legacy origin (5.6, -2.0)): small clapboard ticket office with a service window and a sign
    bx0, by0 = LF(Z3B, 5.6, -2.0)
    T = K.Tiered("charter_booth")
    g, gl = T["mobile"], T["laptop"]
    BOOTH = BLUE_S
    xa, xb, ya, yb = bx0 - 1.4, bx0 + 1.4, by0 - 1.2, by0 + 1.2
    g.box((xa, ya, Z0 - 0.02), (xb, yb, Z0 + 0.95), BOOTH)
    g.box((xa, ya, Z0 + 0.95), (xa + 0.1, yb, Z0 + 2.5), BOOTH)
    g.box((xb - 0.1, ya, Z0 + 0.95), (xb, yb, Z0 + 2.5), BOOTH)
    g.box((xa + 0.1, yb - 0.1, Z0 + 0.95), (xb - 0.1, yb, Z0 + 2.5), BOOTH)
    g.box((xa + 0.1, ya, Z0 + 0.95), (xa + 0.9, ya + 0.1, Z0 + 2.5), BOOTH)
    g.box((xb - 0.9, ya, Z0 + 0.95), (xb - 0.1, ya + 0.1, Z0 + 2.5), BOOTH)
    g.box((xa + 0.9, ya, Z0 + 2.05), (xb - 0.9, ya + 0.1, Z0 + 2.5), BOOTH)
    g.box((xa + 0.1, ya + 0.1, Z0 + 0.95), (xb - 0.1, yb - 0.1, Z0 + 0.98), PILE)       # inner shelf / floor top
    g.box((xa - 0.05, ya - 0.25, Z0 + 0.95), (xb + 0.05, ya + 0.15, Z0 + 1.0), PILE, bevel=0.01)  # service ledge
    g.box((xa - 0.18, ya - 0.18, Z0 + 2.5), (xb + 0.18, yb + 0.18, Z0 + 2.62), CREAM, bevel=0.02)
    g.slab([(xa - 0.26, ya - 0.26, Z0 + 2.62), (xb + 0.26, ya - 0.26, Z0 + 2.62), (xb + 0.26, yb + 0.26, Z0 + 2.9), (xa - 0.26, yb + 0.26, Z0 + 2.9)],
           0.06, ROOF, normal_hint=(0, 0, 1))
    g.box((xa + 0.3, ya - 0.06, Z0 + 2.62), (xb - 0.3, ya - 0.04, Z0 + 3.1), CREAM)
    # A vertical card seat on the service ledge, supported by rear easel legs.
    K.bevel_box("charter_radar_easel", (bx0 - 0.45, ya - 0.205, Z0 + 1.015),
                (bx0 + 0.45, ya - 0.18, Z0 + 1.575), PILE, bevel=0)
    for dx in (-0.32, 0.32):
        P._rod(g, (bx0 + dx, ya + 0.08, Z0 + 1.0),
               (bx0 + dx, ya - 0.18, Z0 + 1.44), 0.013, PILE, 5)
    g.box((bx0 - 0.46, ya - 0.21, Z0 + 1.0), (bx0 + 0.46, ya - 0.17, Z0 + 1.016), PILE)
    gl.box((xa + 0.3, yb - 0.5, Z0 + 0.98), (xa + 0.8, yb - 0.15, Z0 + 1.25), CAST, bevel=0.01)
    T.finish(collide=False)
    K.col_box("charter_booth", xa - 0.05, ya - 0.25, Z0, xb + 0.05, yb, Z0 + 1.0)
    K.col_box("charter_booth_back", xa, yb - 0.10, Z0 + 1.0, xb, yb, Z0 + 2.50)
    lb = P.lamp_pendant("charter_booth_lamp", (bx0, by0, Z0 + 2.5), drop=0.5, glass=LAMPG, metal="brass", rose=CREAM)
    light("charter_booth_lamp", lb, [Z3B], 3.0, 6.0, pool=(Z0, 2.4))
    # vintage cedar shipping crate (legacy (4.2, 0.75, -3.5)) and a stack of pots beside the booth
    cx0, cy0 = LF(Z3B, 4.2, -3.5)
    K.crate("shipping_crate", (cx0, cy0 + 0.15, Z0), size=(1.1, 0.8, 0.72), wood=PLANK, facing=8.0)
    stamp = K.Geo()
    m = K.frame((cx0, cy0 + 0.15, Z0), 8.0)
    stamp.box((-0.41, -0.412, 0.133), (0.41, -0.398, 0.587), PLANK, m)
    stamp.build("shipping_crate_stencil")
    K.crate("shipping_crate_2", (cx0 - 1.0, cy0 + 0.3, Z0), size=(0.7, 0.6, 0.5), wood=PLANK, facing=-12.0)
    # coin telescope aimed across the bay (legacy (3.2, -6.4))
    tx0, ty0 = LF(Z3B, 3.2, -6.4)
    T = K.Tiered("coin_telescope")
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.22, 0.0), (0.22, 0.08), (0.12, 0.14), (0.08, 1.05), (0.12, 1.12), (0.0, 1.14)], (tx0, ty0, Z0 - 0.02), "brass",
            segments=10)
    g.box((tx0 - 0.14, ty0 - 0.1, Z0 + 1.1), (tx0 + 0.14, ty0 + 0.12, Z0 + 1.32), "brass", bevel=0.03)
    g.lathe([(0.0, 0.0), (0.09, 0.0), (0.12, 0.55), (0.13, 0.7), (0.0, 0.7)], (0, 0, 0), "brass", segments=10,
            M=P._tr(tx0, ty0 - 0.2, Z0 + 1.3) @ P._rx(-math.pi / 2 + 0.12) @ P._rz(0.0))
    for sx in (-1, 1):
        g.box((tx0 + sx * 0.14 - 0.01, ty0 - 0.03, Z0 + 1.05), (tx0 + sx * 0.14 + 0.01, ty0 + 0.03, Z0 + 1.32), "brass")
    T.finish(collide=False)
    K.col_box("coin_telescope", tx0 - 0.215, ty0 - 0.215, Z0, tx0 + 0.215, ty0 + 0.215, Z0 + 0.18)
    K.col_box("coin_telescope_pedestal", tx0 - 0.12, ty0 - 0.12, Z0 + 0.18, tx0 + 0.12, ty0 + 0.12, Z0 + 1.16)
    # bronze fog-bell post (legacy (-4.5, -6.6))
    fx0, fy0 = LF(Z3B, -4.5, -6.6)
    T = K.Tiered("fog_bell")
    g, gl = T["mobile"], T["laptop"]
    g.box((fx0 - 0.15, fy0 - 0.15, Z0 - 0.02), (fx0 + 0.15, fy0 + 0.15, Z0 + 2.5), PILE, bevel=0.02)
    g.box((fx0 - 0.04, fy0 - 0.04, Z0 + 2.3), (fx0 + 0.04, fy0 + 0.5, Z0 + 2.38), CAST)
    g.lathe([(0.0, 0.0), (0.32, 0.0), (0.3, 0.06), (0.22, 0.3), (0.12, 0.4), (0.0, 0.42)], (fx0, fy0 + 0.4, Z0 + 1.9), BRASS, segments=12)
    g.box((fx0 - 0.02, fy0 + 0.38, Z0 + 2.32), (fx0 + 0.02, fy0 + 0.42, Z0 + 2.38), CAST)
    T.finish(collide=False)
    K.col_box("fog_bell", fx0 - 0.15, fy0 - 0.15, Z0, fx0 + 0.15, fy0 + 0.15, Z0 + 2.5)
    # Diagonal brass face across the post's bevelled south-east corner.
    badge = K.Geo()
    badge.box((-0.098, 0.0, -0.082), (0.098, 0.014, 0.082), BRASS,
              P._tr(fx0, fy0, Z0 + 1.45) @ P._rz(-3 * math.pi / 4) @ P._tr(0, 0.19, 0))
    badge.build("fog_bell_delivery_plate")
    # phones (legacy (+-2.2, 1.25, 4.6)): two old pay telephones back to back with benches
    for i, lx in enumerate((-2.2, 2.2)):
        ppx, ppy = LF(Z3B, lx, 4.6)
        P.payphone(f"payphone_{i}", (ppx, ppy - 0.3, Z0), "n")
    P.park_bench("apron_bench_0", (-6.5, 12.6, Z0), "e")
    P.park_bench("apron_bench_1", (6.5, 12.6, Z0), "w")
    # apron lamps
    for i, (x, y) in enumerate(((-9.8, 14.0), (9.8, 14.0), (-9.8, 24.0), (9.8, 24.0))):
        b = K.street_lamp(f"apron_lamp_{i}", (x, y, Z0), height=3.9, iron=CAST)
        light(f"apron_lamp_{i}", b, [Z3B, Z3A] if y < 20 else [Z3B], 5.0, 10.0, pool=True)
    # string lights across the apron (bulbs Laptop, wire Mobile)
    T = K.Tiered("string_lights")
    g, gl = T["mobile"], T["laptop"]
    for (ya, yb) in ((14.0, 24.0),):
        for sx in (-9.8, 9.8):
            pass
    bulbs = []
    for k, (xa, ya, xb, yb) in enumerate(((-9.8, 14.0, 9.8, 24.0), (9.8, 14.0, -9.8, 24.0))):
        n = 18
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            sag0 = 0.6 * math.sin(math.pi * t0)
            sag1 = 0.6 * math.sin(math.pi * t1)
            p0 = (xa + (xb - xa) * t0, ya + (yb - ya) * t0, Z0 + 3.75 - sag0)
            p1 = (xa + (xb - xa) * t1, ya + (yb - ya) * t1, Z0 + 3.75 - sag1)
            d = (p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2])
            Ld = math.sqrt(d[0] ** 2 + d[1] ** 2 + d[2] ** 2)
            yaw = math.atan2(d[1], d[0])
            pitch = math.asin(d[2] / Ld)
            g.lathe([(0.0, 0.0), (0.008, 0.0), (0.008, Ld), (0.0, Ld)], (0, 0, 0), CAST, segments=3,
                    M=P._tr(*p0) @ P._rz(yaw) @ P._ry(math.pi / 2 - pitch))
            if i in (2, 5, 11, 14):          # B1-3: four bulbs a string (not at the crossing), each one a lamp marker and a bake source
                gl.lathe([(0.0, 0.0), (0.035, 0.02), (0.04, 0.06), (0.0, 0.1)], (p1[0], p1[1], p1[2] - 0.12), LAMPG, segments=6)
                bulbs.append((f"string_bulb_{k}_{i}", (p1[0], p1[1], p1[2] - 0.08), i in (5, 11)))
    T.finish(collide=False)
    for bid, bpos, pooled in bulbs:
        light(bid, bpos, [Z3B], 1.7, 5.0, WARM["bulb"], min_tier="laptop", pool=(Z0, 3.4) if pooled else None, bake=(3.5, 0.55))
    # life ring posts and cleats along the outer pier, mooring bollards at the apron edge
    T = K.Tiered("pier_fittings")
    g, gl = T["mobile"], T["laptop"]
    for i, y in enumerate((34.0, 46.0, 58.0)):
        P.life_ring_post(g, gl, -5.6, y, Z0, -math.pi / 2)
        P.life_ring_post(g, gl, 5.6, y + 4.0, Z0, math.pi / 2)
        K.col_box(f"life_ring_w{i}", -5.75, y - 0.2, Z0, -5.4, y + 0.2, Z0 + 1.5)
        K.col_box(f"life_ring_e{i}", 5.4, y + 3.8, Z0, 5.75, y + 4.2, Z0 + 1.5)
    for y in (31.0, 36.0, 41.0, 51.0, 56.0, 61.0):
        P.cleat(g, -5.75, y, Z0, math.pi / 2)
        P.cleat(g, 5.75, y, Z0, math.pi / 2)
    for x in (6.6, 10.6):
        P.bollard(g, gl, x, APRON[3] - 0.45, Z0, mooring=True)
    T.finish(collide=False)
    for i, x in enumerate((6.6, 10.6)):
        K.col_box(f"mooring_bollard_{i}", x - 0.2, APRON[3] - 0.65, Z0, x + 0.2, APRON[3] - 0.25, Z0 + 0.5)
with part("launch"):
    # Outer pier: railings, landing stair gap, end shelter, benches and lamps.
    P.timber_rail("outer_rail_w1", [(OUTER[0] + 0.1, ARCH_Y1 + 0.2), (OUTER[0] + 0.1, 37.0)], Z0, wood=CREAM)
    P.timber_rail("outer_rail_w2", [(OUTER[0] + 0.1, 38.0), (OUTER[0] + 0.1, OUTER[3] - 0.1), (OUTER[2] - 0.1, OUTER[3] - 0.1),
                                    (OUTER[2] - 0.1, ARCH_Y1 + 0.2)], Z0, wood=CREAM)
    for i, y in enumerate((36.0, 48.0, 60.0)):
        b = K.street_lamp(f"outer_lamp_{i}", (5.2 if i % 2 else -5.2, y, Z0), height=3.9, iron=CAST)
        light(f"outer_lamp_{i}", b, [Z3B], 5.0, 10.0, pool=True)
    for i, y in enumerate((42.0, 54.0)):
        P.park_bench(f"outer_bench_{i}w", (-4.9, y, Z0), "e")
        P.park_bench(f"outer_bench_{i}e", (4.9, y, Z0), "w")
    # working-pier clutter: stacked fish boxes, crab pots, coiled lines, an ice chest
    T = K.Tiered("pier_gear")
    g, gl = T["mobile"], T["laptop"]
    for (x0, y0, n, yaw) in ((3.6, 44.5, 4, 0.1), (-3.8, 50.5, 3, -0.15), (3.8, 57.5, 2, 0.05)):
        for k in range(n):
            M = P._tr(x0 + (k % 2) * 0.05, y0 + (k // 2) * 0.62, Z0 + (k % 2) * 0.3) @ P._rz(yaw)
            g.box((-0.45, -0.3, 0.0), (0.45, 0.3, 0.28), PLANK, M, bevel=0.01)
            gl.box((-0.4, -0.25, 0.28), (0.4, 0.25, 0.3), ("castIron", "2e2c2a"), M)
        K.col_box(f"fish_boxes_{x0:+.0f}_{y0:.0f}", x0 - 0.55, y0 - 0.4, Z0, x0 + 0.6, y0 + 0.4 + (n // 2) * 0.62, Z0 + 0.6)
    for k, (x, y) in enumerate(((-4.2, 31.5), (-3.4, 31.9), (-4.0, 32.6), (4.3, 49.0), (3.5, 49.4))):
        g.box((x - 0.35, y - 0.35, Z0), (x + 0.35, y + 0.35, Z0 + 0.04), CAST)
        for sx in (-0.33, 0.33):
            g.box((x + sx - 0.015, y - 0.33, Z0 + 0.04), (x + sx + 0.015, y + 0.33, Z0 + 0.42), CAST)
        g.box((x - 0.33, y - 0.015, Z0 + 0.42), (x + 0.33, y + 0.015, Z0 + 0.45), CAST)
        gl.box((x - 0.31, y - 0.31, Z0 + 0.05), (x + 0.31, y + 0.31, Z0 + 0.4), ("linen", "8a3a2e"))
    K.col_box("crab_pots_w", -4.6, 31.1, Z0, -3.0, 33.0, Z0 + 0.5)
    K.col_box("crab_pots_e", 3.1, 48.6, Z0, 4.7, 49.8, Z0 + 0.5)
    for (x, y) in ((-4.9, 39.0), (4.9, 46.5), (-4.9, 58.0)):
        g.lathe([(0.12, 0.0), (0.38, 0.0), (0.4, 0.06), (0.38, 0.12), (0.12, 0.12), (0.1, 0.06)], (x, y, Z0), AWN, segments=10)
    g.box((-2.6, 61.0, Z0), (-1.4, 61.7, Z0 + 0.7), CREAM, bevel=0.03)
    g.box((-2.62, 60.98, Z0 + 0.7), (-1.38, 61.72, Z0 + 0.76), BLUE, bevel=0.01)
    T.finish(collide=False)
    K.col_box("ice_chest", -2.62, 60.98, Z0, -1.38, 61.72, Z0 + 0.76)
    # end-of-pier shelter (open timber pavilion) so the pier ends in something
    T = K.Tiered("pier_shelter")
    g, gl = T["mobile"], T["laptop"]
    for x in (-3.0, 3.0):
        for y in (59.0, 63.4):
            g.box((x - 0.12, y - 0.12, Z0 - 0.02), (x + 0.12, y + 0.12, Z0 + 2.8), CREAM)
            K.col_box(f"shelter_post_{x:+.0f}_{y:.0f}", x - 0.12, y - 0.12, Z0, x + 0.12, y + 0.12, Z0 + 2.8)
    g.box((-3.3, 58.7, Z0 + 2.8), (3.3, 63.7, Z0 + 2.95), CREAM)
    K.hip_roof("pier_shelter_roof", -3.3, 58.7, 3.3, 63.7, Z0 + 2.95, pitch_deg=26.0, overhang=0.35, roof=ROOF)
    g.box((-2.6, 63.25, Z0 + 0.42), (2.6, 63.55, Z0 + 0.47), PILE)
    T.finish(collide=False)
    K.col_box("shelter_seat", -2.6, 63.2, Z0, 2.6, 63.6, Z0 + 0.5)
    # Phase 4c: working-pier dressing on the outer pier (Laptop: the Mobile waterfront chunk is near its cap in 3c):
    # a net-mending rack with a draped net, a fish-cleaning table, barrels by the shelter, mooring dolphins off the end
    with laptop_only():
        T = K.Tiered("outer_pier_dressing")
        g = T["mobile"]
        # net rack (two trestles, a pole, a sagging net as a thin folded slab) on the west side
        nx, ny0, ny1 = -4.7, 44.2, 47.6
        for yy in (ny0, ny1):
            for sx in (-0.35, 0.35):
                g.box((nx + sx - 0.04, yy - 0.04, Z0 - 0.02), (nx + sx * 0.2 + 0.04, yy + 0.04, Z0 + 1.7), PILE)
        g.lathe([(0.0, 0.0), (0.04, 0.0), (0.04, ny1 - ny0 + 0.4), (0.0, ny1 - ny0 + 0.4)], (0, 0, 0), PILE, segments=6,
                M=P._tr(nx, ny0 - 0.2, Z0 + 1.68) @ P._rx(-math.pi / 2))
        for sx in (-1, 1):
            g.slab([(nx + sx * 0.05, ny0 + 0.1, Z0 + 1.64), (nx + sx * 0.05, ny1 - 0.1, Z0 + 1.64), (nx + sx * 0.5, ny1 - 0.25, Z0 + 0.35),
                    (nx + sx * 0.5, ny0 + 0.25, Z0 + 0.45)], 0.02, ("linen", "8a3a2e"), normal_hint=(sx, 0, 0.5))
        # fish-cleaning table with a tap post on the east side
        fx, fy = 4.6, 35.0
        g.box((fx - 0.45, fy - 1.0, Z0 + 0.86), (fx + 0.45, fy + 1.0, Z0 + 0.92), PLANK, bevel=0.01)
        for sx in (-0.38, 0.38):
            for sy in (-0.9, 0.9):
                g.box((fx + sx - 0.04, fy + sy - 0.04, Z0 - 0.02), (fx + sx + 0.04, fy + sy + 0.04, Z0 + 0.86), PILE)
        g.lathe([(0.0, 0.0), (0.03, 0.0), (0.03, 1.3), (0.0, 1.3)], (fx + 0.5, fy + 0.95, Z0 - 0.02), CAST, segments=6)
        g.box((fx + 0.2, fy + 0.92, Z0 + 1.22), (fx + 0.53, fy + 0.98, Z0 + 1.27), CAST)
        # barrels by the shelter
        for (bx_, by_) in ((-3.7, 58.2), (-3.1, 57.7), (2.55, 58.15)):
            g.lathe([(0.0, 0.0), (0.26, 0.0), (0.3, 0.2), (0.32, 0.45), (0.3, 0.7), (0.26, 0.9), (0.0, 0.9)], (bx_, by_, Z0 - 0.02), PILE,
                    segments=10)
        # mooring dolphins (three-pile clusters lashed together) off the pier end and beside the float
        for (dx, dy) in ((-4.0, 67.0), (4.0, 67.5), (-12.6, 48.5)):
            for a in range(3):
                ang = a * 2 * math.pi / 3
                P.piling(g, dx + 0.22 * math.cos(ang), dy + 0.22 * math.sin(ang), Z0 + 1.2 - 0.15 * a, WATER - 1.5, r=0.19)
            g.lathe([(0.42, 0.0), (0.46, 0.0), (0.46, 0.18), (0.42, 0.18)], (dx, dy, Z0 + 0.6), ("linen", "c8b890"), segments=8)
        T.finish(collide=False)
    K.col_box("net_rack", -5.15, 44.1, Z0, -4.25, 47.7, Z0 + 1.75)
    K.col_box("fish_table", 4.1, 33.95, Z0, 5.1, 36.0, Z0 + 1.3)
    K.col_box("shelter_barrels", -4.05, 57.35, Z0, -2.75, 58.55, Z0 + 0.9)
    K.col_box("shelter_barrel_e", 2.2, 57.8, Z0, 2.9, 58.5, Z0 + 0.9)

# ------------------------------------------------------------------ boat landing (stair down to a float), moored boats, sea lion floats
with part("launch"):
    K.nav_box("landing_top", -7.6, 37.0, OUTER[0], 38.0, Z0)
    K.bevel_box("landing_top", (-7.6, 37.0, Z0 - 0.12), (OUTER[0], 38.0, Z0), PLANK, bevel=0.0, segments=1)
    stairL = P.utility_stair("landing_stair", (-6.9, 38.0 + 13 * 0.27, ZFLOAT), "s", RISE, 0.27, 1.4, 13, mat=PLANK, nosing=CAST,
                             rails=("l", "r"), rail_mat=CREAM, z_base=WATER - 0.3)
    for k, y in enumerate((38.4, 41.0)):
        P.piling(K.Geo(), -7.7, y, Z0, WATER - 1.5)
    K.bevel_box("float_deck", (-9.6, 38.0 + 13 * 0.27, ZFLOAT - 0.45), (-6.2, 50.0, ZFLOAT), PLANK, bevel=0.01, segments=1)
    K.nav_box("float", -9.6, 38.0 + 13 * 0.27, -6.2, 50.0, ZFLOAT)
    T = K.Tiered("float_fittings")
    g, gl = T["mobile"], T["laptop"]
    for y in (42.0, 46.0, 49.6):
        P.cleat(g, -9.45, y, ZFLOAT, math.pi / 2)
    for y in (44.0, 50.4):
        P.piling(g, -6.0, y, Z0 + 0.6, WATER - 1.5, r=0.2)
    T.finish(collide=False)
    P.pipe_rail("float_rail_n", [(-9.55, 49.9), (-6.25, 49.9)], ZFLOAT, height=0.9, mat=CREAM)
    K.col_box("float_edge_w", -9.75, 38.0 + 13 * 0.27, ZFLOAT, -9.6, 50.0, ZFLOAT + 1.0)
    # moored boats: two along the float, two at the outer pier's east side, the charter launch at the apron gangway
    P.fishing_boat("boat_float_1", (-11.2, 44.0, WATER), facing="n", length=7.6, beam=2.5, hull=BLUE)
    P.fishing_boat("boat_float_2", (-11.4, 54.5, WATER), facing="s", length=8.6, beam=2.7, hull=MAROON)
    P.fishing_boat("boat_east_1", (7.8, 40.0, WATER), facing="n", length=9.0, beam=2.8, hull=CREAM,
                   topsides=BLUE)
    P.fishing_boat("boat_east_2", (7.7, 52.0, WATER), facing="s", length=7.4, beam=2.4, hull=SAGE)
    # Phase 5: moored 0.6 m closer to the apron (fendered, sheer 0.2 m off the deck edge) so its radar faces the gangway
    P.fishing_boat("charter_launch", (10.4, LAUNCH_Y, WATER), facing="e", length=8.2, beam=2.6, hull=BLUE,
                   topsides=OCHRE, mast=False)
    # sea lion floats west of the outer pier, beyond the apron's north rail
    T = K.Tiered("sea_lion_floats")
    g, gl = T["mobile"], T["laptop"]
    for i, (x0, y0, x1, y1) in enumerate(((-16.0, 29.5, -11.0, 32.5), (-13.0, 33.5, -8.5, 36.5))):
        g.box((x0, y0, WATER - 0.2), (x1, y1, WATER + 0.3), PLANK, bevel=0.04)
        for k in range(3):
            P.sea_lion(g, x0 + 0.9 + k * 1.4, (y0 + y1) / 2 + (0.5 if k % 2 else -0.4), WATER + 0.3, 0.6 + k * 1.1 + i, scale=1.0 + 0.1 * k,
                       mat=SEAL)
    P.sea_lion(g, -13.6, 31.0, WATER + 0.3, 2.4, scale=1.1, pose="up", mat=SEAL)
    P.sea_lion(g, -10.0, 35.0, WATER + 0.3, -0.5, scale=1.0, pose="up", mat=SEAL)
    T.finish(collide=False)

# ------------------------------------------------------------------ penny arcade: pier shed exterior (pier chunk) and hall interior (arcade chunk)
OPS = {}


def op(key, *a, **kw):
    OPS[key] = K.opening(*a, **kw)
    return OPS[key]


def frost_pane(key):
    """Obscured shed window (docs/11 B1-6). Opening frame: local +y points into the room, the wall runs -0.2 .. 0.
    From the pier: a 10 mm interior-mapped `window:frost` pane (lit at night) at the outer rim. From the room: a
    0.1 m reveal, a 0.05 m sash frame with 0.03 m muntins (2 x 3 lites) and glass, and behind the glass a dim
    exterior card (a thin stucco board, the neighbouring wall seen through the frost). The card is lit by the outdoor
    light, so the pane is bright by day and dark blue at night: it follows the daylight, not the lamps. Every piece is
    a closed box (the level checks read open sheets as holes in the solid test)."""
    o = OPS[key]
    a0, a1, z0, z1 = o.offset + 0.03, o.offset + o.width - 0.03, o.sill + 0.03, o.head - 0.03
    width, dz = a1 - a0, z1 - z0
    T = K.Tiered(f"{key}_frost")
    g, gl = T["mobile"], T["laptop"]
    cell = next_cell()

    def uv(co, _n):
        return (cell + (co.x - a0) / max(width, 1e-6), 1.0 - (co.z - z0) / max(dz, 1e-6))

    g.box((a0, -0.17, z0), (a1, -0.16, z1), WIN_FROST, o.M, uv=uv)             # outer pane, seen from the pier
    g.box((a0, -0.15, z0), (a1, -0.14, z1), STUCCO, o.M)                       # the dim exterior card, seen from the room
    gp, fw = -0.09, 0.05                                                        # glass plane and sash frame
    for (xa, xb, za, zb) in ((a0, a0 + fw, z0, z1), (a1 - fw, a1, z0, z1), (a0 + fw, a1 - fw, z1 - fw, z1), (a0 + fw, a1 - fw, z0, z0 + fw)):
        g.box((xa, gp - 0.02, za), (xb, gp + 0.02, zb), CREAM, o.M)
    ga0, ga1, gz0, gz1 = a0 + fw, a1 - fw, z0 + fw, z1 - fw
    gl.box((ga0, gp - 0.004, gz0), (ga1, gp + 0.004, gz1), "glass", o.M)
    xm = (ga0 + ga1) / 2
    gl.box((xm - 0.015, gp - 0.012, gz0), (xm + 0.015, gp + 0.012, gz1), CREAM, o.M)
    for r_ in (1, 2):
        zm = gz0 + (gz1 - gz0) * r_ / 3
        gl.box((ga0, gp - 0.012, zm - 0.015), (ga1, gp + 0.012, zm + 0.015), CREAM, o.M)
    T.finish(collide=False)


AR_H = 5.2
with part("arcade"):
    door_off = ORIGINS[Z3C][0][1] - 0.6 - ARC[1]
    K.room("arcade", *ARC, ZAR, AR_H, floor_mat=AR_FLOOR, wall_mat=CREAM, ceil_mat=PLANK,
           wall_t=0.2, ceiling=False, crown=False, wainscot=True, trim_mat=MAH,
           openings=[op("arcade_door", "e", door_off, 1.2, 2.45),
                     op("arcade_w1", "w", 3.0, 1.6, 2.2, sill=1.0, kind="window", sash=False, lites=(2, 3)),
                     op("arcade_w2", "w", 8.0, 1.6, 2.2, sill=1.0, kind="window", sash=False, lites=(2, 3)),
                     op("arcade_w3", "w", 13.0, 1.6, 2.2, sill=1.0, kind="window", sash=False, lites=(2, 3)),
                     op("arcade_n1", "n", 4.0, 2.0, 1.1, sill=3.3, kind="window", sash=False),
                     op("arcade_n2", "n", 11.0, 2.0, 1.1, sill=3.3, kind="window", sash=False),
                     op("arcade_n3", "n", 18.0, 2.0, 1.1, sill=3.3, kind="window", sash=False),
                     op("arcade_s1", "s", 4.0, 2.0, 1.1, sill=3.3, kind="window", sash=False),
                     op("arcade_s2", "s", 11.0, 2.0, 1.1, sill=3.3, kind="window", sash=False),
                     op("arcade_s3", "s", 18.0, 2.0, 1.1, sill=3.3, kind="window", sash=False),
                     op("arcade_e1", "e", 2.2, 2.0, 1.1, sill=3.3, kind="window", sash=False),
                     op("arcade_e2", "e", 13.6, 2.0, 1.1, sill=3.3, kind="window", sash=False)])
    for key in ("arcade_w1", "arcade_w2", "arcade_w3"):
        Presidio.clear_sash(f"{key}_sash", OPS[key], CREAM)
    # roof structure seen from inside: board ceiling following the gable, tie beams and king posts
    xa, ya, xb, yb = ARC
    zt = ZAR + AR_H
    ridge = zt + (yb - ya) / 2 * math.tan(math.radians(22.0))
    g = K.Geo()
    yc = (ya + yb) / 2
    for sg in (-1, 1):
        ye = ya if sg < 0 else yb
        g.slab([(xa - 0.2, ye, zt + 0.02), (xb + 0.2, ye, zt + 0.02), (xb + 0.2, yc, ridge + 0.02), (xa - 0.2, yc, ridge + 0.02)], 0.04, PLANK,
               normal_hint=(0, 0, -1))
    # gable infill (inside) at the west and east ends
    for xx, sg in ((xa, 1), (xb, -1)):
        g.prism([(ya, zt), (yb, zt), (yc, ridge + 0.03)], (xx - (0.07 if sg > 0 else 0.0), 0, 0), (0, 1, 0), (0, 0, 1), (0.07, 0, 0),
                CREAM)
    g.build("arcade_ceiling")
    T = K.Tiered("arcade_trusses")
    g, gl = T["mobile"], T["laptop"]
    TW = MAH
    for k in range(7):
        x = xa + 1.7 + k * (xb - xa - 3.4) / 6
        g.box((x - 0.1, ya, zt - 0.3), (x + 0.1, yb, zt - 0.05), TW)
        g.box((x - 0.08, yc - 0.08, zt - 0.05), (x + 0.08, yc + 0.08, ridge - 0.02), TW)
        for sg in (-1, 1):
            ye = ya + 0.4 if sg < 0 else yb - 0.4
            gl.prism([(ye, zt - 0.05), (ye + sg * 0.0, zt + 0.1), (yc - sg * 0.1, ridge - 0.05), (yc - sg * 0.1, ridge - 0.25)],
                     (x - 0.07, 0, 0), (0, 1, 0), (0, 0, 1), (0.14, 0, 0), TW)
    T.finish(collide=False)
    # pendant lights over the aisles
    for k, (x, y) in enumerate(((-15.0, 15.0), (-15.0, 22.5), (-21.0, 14.0), (-21.0, 23.5), (-27.0, 15.0), (-27.0, 22.5), (-33.0, 18.7))):
        b = K.pendant_lamp(f"arcade_pendant_{k}", (x, y, zt - 0.3), drop=1.6, glass_hex="ffc98a", rose=PLANK)
        light(f"arcade_pendant_{k}", b, [Z3C], 4.0, 8.0, WARM["bulb"], min_tier="mobile" if k % 2 == 0 else "laptop")
    spot("arcade_west_windows", (ARC[0] - 6.0, 18.7, 6.0), (ARC[0] + 6.0, 18.7, ZAR), [Z3C], intensity=14.0, angle=0.6)

with part("pier"):
    # the door and the frosted clerestory panes live in the exterior chunk: they are seen from the pier and from inside
    K.door("arcade_door_3c", OPS["arcade_door"], kind="hinged", from_zone=Z3B, to_zone=Z3C, transition_hotspot="hotspot_3b_to_3c_penny_arcade",
           hinge="high", leaf_mat=PILE, hardware_mat="brass", panels=2)
    for key in ("arcade_n1", "arcade_n2", "arcade_n3", "arcade_s1", "arcade_s2", "arcade_s3", "arcade_e1", "arcade_e2"):
        frost_pane(key)
    # arcade shed exterior: siding on all four faces, the street gable with a sign board, gable roof, pilings
    xa, ya, xb, yb = ARC
    T_ = 0.2
    zt = ZAR + AR_H
    K.clad_wall("arcade_clad_e", "e", xb + T_, ya - T_, yb + T_, ZAR - 0.2, zt,
                [(ORIGINS[Z3C][0][1] - 0.6, ORIGINS[Z3C][0][1] + 0.6, ZAR, ZAR + 2.45, "door"),
                 (ya + 2.2, ya + 4.2, ZAR + 3.3, ZAR + 4.4, "window"), (ya + 13.6, ya + 15.6, ZAR + 3.3, ZAR + 4.4, "window")],
                body=ARC_BODY, trim=CREAM, hoods=False, base=(0.25, CREAM))
    K.clad_wall("arcade_clad_s", "s", ya - T_, xa - T_, xb + T_, ZAR - 0.2, zt,
                [(xa + 4.0, xa + 6.0, ZAR + 3.3, ZAR + 4.4, "window"), (xa + 11.0, xa + 13.0, ZAR + 3.3, ZAR + 4.4, "window"),
                 (xa + 18.0, xa + 20.0, ZAR + 3.3, ZAR + 4.4, "window")], body=ARC_BODY, trim=CREAM, hoods=False, base=(0.25, CREAM))
    K.clad_wall("arcade_clad_n", "n", yb + T_, xa - T_, xb + T_, ZAR - 0.2, zt,
                [(xa + 4.0, xa + 6.0, ZAR + 3.3, ZAR + 4.4, "window"), (xa + 11.0, xa + 13.0, ZAR + 3.3, ZAR + 4.4, "window"),
                 (xa + 18.0, xa + 20.0, ZAR + 3.3, ZAR + 4.4, "window")], body=ARC_BODY, trim=CREAM, hoods=False, base=(0.25, CREAM))
    K.clad_wall("arcade_clad_w", "w", xa - T_, ya - T_, yb + T_, ZAR - 0.22, zt,
                [(ya + 3.0, ya + 4.6, ZAR + 1.0, ZAR + 3.2, "window"), (ya + 8.0, ya + 9.6, ZAR + 1.0, ZAR + 3.2, "window"),
                 (ya + 13.0, ya + 14.6, ZAR + 1.0, ZAR + 3.2, "window")], body=ARC_BODY, trim=CREAM, base=(0.25, CREAM))
    rz = K.gable_roof("arcade_roof", xa - T_, ya - T_, xb + T_, yb + T_, zt, pitch_deg=22.0, overhang=0.45, roof=ROOF, gable=ARC_BODY,
                      ends=("e", "w"), along="x")
    # street-side sign board on the south face (blank, framed) and a marquee strip of bulbs
    K.bevel_box("arcade_sign", (xa + 6.0, ya - T_ - 0.15, ZAR + 2.6), (xb - 6.0, ya - T_ - 0.04, ZAR + 3.15), MAROON,
                bevel=0.01, segments=1)
    K.bevel_box("arcade_sign_e", (xb + T_ + 0.04, ORIGINS[Z3C][0][1] - 1.6, ZAR + 2.75), (xb + T_ + 0.15, ORIGINS[Z3C][0][1] + 1.6, ZAR + 3.25),
                MAROON, bevel=0.01, segments=1)
    T = K.Tiered("arcade_marquee")
    g, gl = T["mobile"], T["laptop"]
    for k in range(16):
        y = ORIGINS[Z3C][0][1] - 1.5 + k * 0.2
        gl.lathe([(0.0, 0.0), (0.03, 0.0), (0.03, 0.03), (0.0, 0.045)], (0, 0, 0), LAMPG, segments=6,
                 M=P._tr(xb + T_ + 0.15, y, ZAR + 3.3) @ P._ry(math.pi / 2))
    T.finish(collide=False)
    light("arcade_marquee", (xb + T_ + 0.6, ORIGINS[Z3C][0][1], ZAR + 3.0), [Z3B, Z3C], 3.0, 7.0, WARM["bulb"], pool=(Z0, 3.6))
    # pier deck and pilings under the shed (deck top 6 cm under the hall floor slab)
    P.pier_deck("arcade_deck", xa - T_ - 0.1, ya, xb, yb + T_ + 0.1, ZAR - 0.26, WATER, edges=("n", "w"), nav=False, pile_every=4.0)

# ------------------------------------------------------------------ penny arcade interior dressing (legacy 3c staging)
with part("arcade"):

    def machine(name, at, facing, kind="cabinet", tint=MAH, marquee=None):
        """Coin-operated parlour machine: cabinet with a lit display and a marquee crest, or an upright
        viewer with a hooded eyepiece."""
        M = K.frame(at, facing)
        T = K.Tiered(name)
        g, gl = T["mobile"], T["laptop"]
        if kind == "cabinet":
            g.box((-0.43, -0.39, 0.0), (0.43, 0.39, 0.12), MAH, M)
            g.box((-0.41, -0.37, 0.12), (0.41, 0.37, 1.15), tint, M, bevel=0.015)
            for dx in (-0.37, 0.37):
                for dy in (-0.33, 0.33):
                    gl.box((dx - 0.022, dy - 0.022, 1.15), (dx + 0.022, dy + 0.022, 1.75), tint, M)
            g.box((-0.34, -0.3, 1.16), (0.34, 0.3, 1.4), SHOPGLOW, M)
            g.box((-0.43, -0.39, 1.75), (0.43, 0.39, 1.82), tint, M, bevel=0.01)
            g.prism([(-0.43, 1.82), (0.43, 1.82), (0.3, 2.05), (-0.3, 2.05)], (0, -0.06, 0), (1, 0, 0), (0, 0, 1), (0, 0.12, 0), tint, M)
            g.box((-0.07, 0.37, 0.95), (0.07, 0.39, 1.08), "brass", M)
            gl.box((-0.3, 0.37, 0.3), (0.3, 0.385, 0.85), MAH, M)
        else:
            g.lathe([(0.0, 0.0), (0.28, 0.0), (0.24, 0.1), (0.12, 0.2), (0.1, 0.9), (0.0, 0.9)], at, CAST, segments=8)
            g.box((-0.26, -0.3, 0.9), (0.26, 0.3, 1.5), tint, M, bevel=0.02)
            g.box((-0.15, 0.3, 1.25), (0.15, 0.45, 1.45), CAST, M, bevel=0.02)
            g.lathe([(0.0, 0.0), (0.06, 0.0), (0.06, 0.18), (0.0, 0.18)], (0, 0, 0), "brass", segments=6,
                    M=M @ P._tr(0.3, 0.0, 1.2) @ P._ry(math.pi / 2))
        if marquee == "mutoscope":
            face = K.Geo()
            face.box((-0.233, 0.245, 1.48), (0.233, 0.282, 1.72), MAH, M)
            face.build("mutoscope_marquee")
        elif marquee == "pennant":
            face = K.Geo()
            face.box((-0.34, 0.058, 1.84), (0.34, 0.073, 2.01), MAH, M)
            face.box((-0.249, 0.19, 1.40), (0.249, 0.20, 1.717), CREAM, M)
            face.build("pennant_pitch_marquee_and_target")
        T.finish(collide=False)
        if kind == "viewer":
            lo, hi = K._aabb(M, -0.273, -0.28, 0.0, 0.273, 0.28, 1.25)
        else:
            lo, hi = K._aabb(M, -0.43, -0.39, 0.0, 0.43, 0.39, 1.82)
        K.col_box(name, *lo, *hi)

    # rows of machines along the north and south walls and two islands in the west half (the legacy floor stays clear)
    k = 0
    for x in (-34.6, -33.4, -32.2, -31.0, -29.8, -28.6, -27.4, -26.2):
        machine(f"arc_mach_n{k}", (x, ARC[3] - 0.55, ZAR), "s", "cabinet" if k % 3 else "viewer")
        machine(f"arc_mach_s{k}", (x, ARC[1] + 0.55, ZAR), "n", "viewer" if k % 3 == 1 else "cabinet")
        k += 1
    for x in (-24.6, -16.6, -15.4, -14.2):
        machine(f"arc_mach_nb{k}", (x, ARC[3] - 0.55, ZAR), "s", "cabinet")
        k += 1
    for x in (-17.0, -15.8, -14.6):
        machine(f"arc_mach_sb{k}", (x, ARC[1] + 0.55, ZAR), "n", "cabinet" if k % 2 else "viewer")
        k += 1
    for i, y in enumerate((15.6, 21.8)):
        for j, x in enumerate((-33.0, -31.8, -30.6)):
            machine(f"arc_island_{i}{j}", (x, y, ZAR), "s" if j % 2 else "n", "cabinet")
    # coin changer booth at the east end, by the door
    T = K.Tiered("arc_change_booth")
    g, gl = T["mobile"], T["laptop"]
    cbx, cby = -13.0, 25.6
    g.box((cbx - 0.8, cby - 0.9, ZAR), (cbx + 0.8, cby + 0.9, ZAR + 1.1), MAH, bevel=0.02)
    g.box((cbx - 0.85, cby - 0.95, ZAR + 1.1), (cbx + 0.85, cby + 0.95, ZAR + 1.16), MAH, bevel=0.01)
    for sx in (-0.75, 0.75):
        for sy in (-0.85, 0.85):
            g.box((cbx + sx - 0.04, cby + sy - 0.04, ZAR + 1.16), (cbx + sx + 0.04, cby + sy + 0.04, ZAR + 2.3), "brass")
    g.box((cbx - 0.9, cby - 1.0, ZAR + 2.3), (cbx + 0.9, cby + 1.0, ZAR + 2.45), MAH, bevel=0.02)
    T.finish(collide=False)
    K.col_box("arc_change_booth", cbx - 0.9, cby - 1.0, ZAR, cbx + 0.9, cby + 1.0, ZAR + 2.45)
    # Oracle booth base. The React Oracle owns the cam train, grille, drawer and figure.
    ox_, oy_ = LF(Z3C, 0.0, -3.2)
    T = K.Tiered("oracle_base")
    g, gl = T["mobile"], T["laptop"]
    # local frame: legacy +Z (toward the door) is Blender +X
    g.box((ox_ - 0.8, oy_ - 0.9, ZAR), (ox_ + 0.8, oy_ + 0.9, ZAR + 0.12), MAH)
    g.box((ox_ - 0.72, oy_ - 0.82, ZAR + 0.12), (ox_ + 0.72, oy_ + 0.82, ZAR + 1.1), MAH, bevel=0.02)
    g.box((ox_ - 0.8, oy_ - 0.9, ZAR + 1.1), (ox_ + 0.8, oy_ + 0.9, ZAR + 1.16), MAH, bevel=0.01)
    # back panel with painted canopy above the glass case
    g.box((ox_ - 0.8, oy_ - 0.9, ZAR + 1.16), (ox_ - 0.7, oy_ + 0.9, ZAR + 2.6), MAH)
    g.box((ox_ - 0.8, oy_ - 0.95, ZAR + 2.6), (ox_ + 0.85, oy_ + 0.95, ZAR + 2.95), "brass", bevel=0.03)
    g.box((ox_ - 0.7, oy_ - 0.85, ZAR + 2.95), (ox_ + 0.75, oy_ + 0.85, ZAR + 3.1), MAH, bevel=0.02)
    T.finish(collide=False)
    K.col_box("oracle_booth", ox_ - 0.80, oy_ - 0.90, ZAR, ox_ + 0.80, oy_ + 0.90, ZAR + 1.16)
    K.col_box("oracle_back_panel", ox_ - 0.80, oy_ - 0.90, ZAR + 1.16,
              ox_ - 0.70, oy_ + 0.90, ZAR + 2.6)
    K.col_box("oracle_glass_case", ox_ - 0.69, oy_ - 0.68, ZAR + 1.16,
              ox_ + 0.654, oy_ + 0.68, ZAR + 2.60)
    K.bevel_box("oracle_provenance_plate", (ox_ + 0.718, oy_ - 0.26, ZAR + 0.63),
                (ox_ + 0.734, oy_ + 0.26, ZAR + 0.75), BRASS, bevel=0)
    # The stool sits just south of the booth, so the key is reachable from the inner aisle.
    stool_x, stool_y = ox_ + 0.87, oy_ - 1.32
    K.workbench("otis_key_stool", (stool_x, stool_y, ZAR), facing="e",
                size=(0.40, 0.38), height=0.64, wood=MAH, shelf=False, vise=False)
    C.otis_hex_key(stool_x, stool_y - 0.017, ZAR + 0.64)
    machine("pennant_pitch", (ox_ + 0.12, oy_ - 2.18, ZAR), "e", marquee="pennant")
    # steam calliope (legacy (-5.2, -2.5)): pipe chest with a row of brass whistles, a paper-roll window
    cx2, cy2 = LF(Z3C, -5.2, -2.5)
    T = K.Tiered("steam_calliope")
    g, gl = T["mobile"], T["laptop"]
    g.box((cx2 - 0.55, cy2 - 0.9, ZAR), (cx2 + 0.55, cy2 + 0.9, ZAR + 1.75), MAH, bevel=0.02)
    g.box((cx2 - 0.6, cy2 - 0.95, ZAR + 1.75), (cx2 + 0.6, cy2 + 0.95, ZAR + 1.82), MAH, bevel=0.01)
    for i in range(9):
        yy = cy2 - 0.72 + i * 0.18
        h = 0.5 + 0.12 * (i if i < 5 else 8 - i)
        g.lathe([(0.0, 0.0), (0.05, 0.0), (0.05, h), (0.065, h + 0.03), (0.0, h + 0.05)], (cx2 - 0.1, yy, ZAR + 1.82), "brass", segments=8)
    g.box((cx2 + 0.55, cy2 - 0.5, ZAR + 0.9), (cx2 + 0.565, cy2 + 0.5, ZAR + 1.4), SHOPGLOW)
    gl.lathe([(0.0, 0.0), (0.09, 0.0), (0.09, 0.9), (0.0, 0.9)], (0, 0, 0), CREAM, segments=8,
             M=P._tr(cx2 + 0.3, cy2 - 0.45, ZAR + 1.15) @ P._rx(-math.pi / 2))
    T.finish(collide=False)
    K.bevel_box("steam_calliope_nameplate", (cx2 + 0.55, cy2 - 0.35, ZAR + 1.51),
                (cx2 + 0.565, cy2 + 0.35, ZAR + 1.69), BRASS, bevel=0)
    K.col_box("steam_calliope", cx2 - 0.55, cy2 - 0.90, ZAR, cx2 + 0.55, cy2 + 0.90, ZAR + 1.82)
    # Mutoscope and the new coax leaving the rear of the Oracle cabinet.
    mx2, my2 = LF(Z3C, 4.8, -1.8)
    machine("mutoscope", (mx2, my2, ZAR), "e", kind="viewer", tint=CAST, marquee="mutoscope")
    coax = K.Geo()
    cx = ox_ - 0.93
    path = [(ox_ - 0.78, oy_ + 0.33, ZAR + 0.22), (cx, oy_ + 0.33, ZAR + 0.22),
            (cx, oy_ + 0.43, ZAR + 0.032), (cx, ARC[3] - 0.25, ZAR + 0.032),
            (cx, ARC[3] - 0.093, ZAR + 0.18)]
    for start, end in zip(path, path[1:]):
        P._rod(coax, start, end, 0.014, CAST, 6)
    coax.box((cx - 0.095, ARC[3] - 0.105, ZAR + 0.11), (cx + 0.095, ARC[3] - 0.023, ZAR + 0.27), CAST, bevel=0.006)
    for dx in (-0.067, 0.067):
        P._rod(coax, (cx + dx, ARC[3] - 0.107, ZAR + 0.235),
               (cx + dx, ARC[3] - 0.102, ZAR + 0.235), 0.007, BRASS, 6)
    P._rod(coax, (cx, ARC[3] - 0.04, ZAR + 0.20), (cx, ARC[3] + 0.01, ZAR + 0.20), 0.014, CAST, 6)
    coax.build("coax_run_and_splice")
    # benches and a velvet rope
    P.park_bench("arc_bench_0", (-19.0, ARC[1] + 0.5, ZAR), "n", length=1.6, collide=True)
    P.park_bench("arc_bench_1", (-23.6, ARC[3] - 0.5, ZAR), "s", length=1.6, collide=True)

# ------------------------------------------------------------------ chandlery: exterior (pier chunk) and office interior (chandlery chunk)
CH_H = 3.6
with part("chandlery"):
    xa, ya, xb, yb = CHN
    door_y0 = 19.1
    K.room("chandlery", xa, ya, xb, yb, ZCH, CH_H, floor_mat=CH_FLOOR, wall_mat=CH_WALL,
           ceil_mat=CREAM, crown_mat=CREAM, wall_t=0.2, floor=False, wainscot=True, trim_mat=TEAK,
           openings=[op("chn_door", "w", door_y0 - ya, 1.0, 2.25),
                     op("chn_porthole", "w", 18.1 - 0.32 - ya, 0.64, 0.64, sill=1.18, kind="window", sash=False),
                     op("chn_w_n1", "n", 3.0, 1.2, 1.4, sill=1.0, kind="window", sash=False),
                     op("chn_w_n2", "n", 8.0, 1.2, 1.4, sill=1.0, kind="window", sash=False),
                     op("chn_w_s1", "s", 3.0, 1.2, 1.4, sill=1.0, kind="window", sash=False),
                     op("chn_w_s2", "s", 8.5, 1.2, 1.4, sill=1.0, kind="window", sash=False),
                     op("chn_w_e1", "e", 9.0, 1.2, 1.5, sill=0.95, kind="window", sash=False, lites=(2, 2)),
                     op("chn_w_e2", "e", 12.0, 1.2, 1.5, sill=0.95, kind="window", sash=False, lites=(2, 2))])
    for key in ("chn_w_e1", "chn_w_e2"):
        Presidio.clear_sash(f"{key}_sash", OPS[key], CREAM)
    # floor slab around the trapdoor opening, with supports
    FT = 0.2
    for i, (x0, y0, x1, y1) in enumerate(((xa, ya, xb, HB[1]), (xa, HB[3], xb, yb), (xa, HB[1], HB[0], HB[3]), (HB[2], HB[1], xb, HB[3]))):
        K.bevel_box(f"chn_floor_{i}", (x0 - (0.2 if x0 == xa else 0.0), y0 - (0.2 if y0 == ya else 0.0), ZCH - FT),
                    (x1 + (0.2 if x1 == xb else 0.0), y1 + (0.2 if y1 == yb else 0.0), ZCH), CH_FLOOR, bevel=0.0, segments=1)
        K.nav_box(f"chandlery_floor_{i}", x0, y0, x1, y1, ZCH)

with part("pier"):
    # door, frosted windows, porthole and the trapdoor live in the exterior chunk (seen from the pier, the office and the vault)
    xa, ya, xb, yb = CHN
    K.door("chandlery_door_3d", OPS["chn_door"], kind="hinged", from_zone=Z3B, to_zone=Z3D, transition_hotspot="hotspot_3b_to_3d_chandlery_office",
           hinge="high", leaf_mat=PILE, hardware_mat="brass", panels=2)
    # Closed leaf exterior is x = 11.948. The keeper reaches the south jamb.
    with part("chandlery_lock"):
        C.chandlery_deadbolt(xa - 0.052, door_y0 + 0.177, ZCH + 1.08, door_y0 + 0.018)
    for key in ("chn_w_n1", "chn_w_n2", "chn_w_s1", "chn_w_s2"):
        frost_pane(key)
    # porthole: an iron plate filling the opening with a round frosted glass in a brass ring (the legacy porthole bark)
    o = OPS["chn_porthole"]
    # B1-5: the plate sits mid-wall (local depth -0.09..-0.05), the glass is recessed 0.03 m behind its room face,
    # and both brass rings are flush with the wall (room ring ends 0.01 m inside the wall plane, outer ring 0.01 m
    # proud of the outer face). Every revolve axis is the wall normal (local +Y), 24 segments.
    lo, hi = K._aabb(o.M, o.offset + 0.02, -0.09, o.sill + 0.02, o.offset + o.width - 0.02, -0.05, o.head - 0.02)
    T = K.Tiered("chn_porthole_plate")
    g = T["mobile"]
    pcx, pcy, pcz = (lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2
    for zz0, zz1 in ((lo.z, pcz - 0.22), (pcz + 0.22, hi.z)):
        g.box((lo.x, lo.y, zz0), (hi.x, hi.y, zz1), CAST)
    for yy0, yy1 in ((lo.y, pcy - 0.22), (pcy + 0.22, hi.y)):
        g.box((lo.x, yy0, pcz - 0.22), (hi.x, yy1, pcz + 0.22), CAST)
    uc, zc = o.offset + o.width / 2, (o.sill + o.head) / 2
    axis = P._rx(-math.pi / 2)          # lathe axis Z -> wall normal (local +Y, into the room)
    def at(depth):
        return o.M @ P._tr(uc, depth, zc) @ axis
    g.lathe([(0.0, -0.005), (0.22, -0.005), (0.22, 0.005), (0.0, 0.005)], (0, 0, 0), FROST, segments=24, M=at(-0.08))
    g.lathe([(0.2, 0.0), (0.27, 0.0), (0.27, 0.04), (0.2, 0.04)], (0, 0, 0), "brass", segments=24, M=at(-0.05))
    g.lathe([(0.2, -0.04), (0.27, -0.04), (0.27, 0.0), (0.2, 0.0)], (0, 0, 0), "brass", segments=24, M=at(-0.09))
    T.finish(collide=False)
    # trapdoor frame (12 mm proud) and the hatch itself
    T = K.Tiered("trapdoor_frame")
    g = T["mobile"]
    for (x0, y0, x1, y1) in ((HB[0], HB[1], HB[2], HB[1] + 0.05), (HB[0], HB[3] - 0.05, HB[2], HB[3]),
                             (HB[0], HB[1] + 0.05, HB[0] + 0.05, HB[3] - 0.05), (HB[2] - 0.05, HB[1] + 0.05, HB[2], HB[3] - 0.05)):
        g.box((x0, y0, ZCH - 0.205), (x1, y1, ZCH + 0.012), PILE)
    T.finish(collide=False)
    with part("hatch_chandlery"):
        P.floor_hatch("shanghai_trapdoor_3e", HB[0], HB[1], HB[2], HB[3], ZCH,
                      (-1.25, 0.0, 0.0), Z3D, Z3E, "hotspot_3d_to_3e_sheave_vault_trapdoor",
                      plate=PILE, bolt=CAST, kind="planks", solid_z=(-0.35, 1.0))

with part("pier"):
    xa, ya, xb, yb = CHN
    T_ = 0.2
    zt = ZCH + CH_H
    door_y0 = 19.1
    K.clad_wall("chn_clad_w", "w", xa - T_, ya - T_, yb + T_, Z0, zt,
                [(door_y0, door_y0 + 1.0, ZCH, ZCH + 2.25, "door"), (18.1 - 0.32, 18.1 + 0.32, ZCH + 1.18, ZCH + 1.82, "window")],
                body=CH_BODY, trim=CREAM, hoods=False, base=(ZCH, CREAM))
    K.clad_wall("chn_clad_n", "n", yb + T_, xa - T_, xb + T_, Z0 - 0.3, zt,
                [(xa + 3.0, xa + 4.2, ZCH + 1.0, ZCH + 2.4, "window"), (xa + 8.0, xa + 9.2, ZCH + 1.0, ZCH + 2.4, "window")], body=CH_BODY,
                trim=CREAM, base=(ZCH, CREAM))
    K.clad_wall("chn_clad_s", "s", ya - T_, xa - T_, xb + T_, Z0 - 0.3, zt,
                [(xa + 3.0, xa + 4.2, ZCH + 1.0, ZCH + 2.4, "window"), (xa + 8.5, xa + 9.7, ZCH + 1.0, ZCH + 2.4, "window")], body=CH_BODY,
                trim=CREAM, base=(ZCH, CREAM))
    K.clad_wall("chn_clad_e", "e", xb + T_, ya - T_, yb + T_, Z0 - 0.3, zt,
                [(ya + 9.0, ya + 10.2, ZCH + 0.95, ZCH + 2.45, "window"), (ya + 12.0, ya + 13.2, ZCH + 0.95, ZCH + 2.45, "window")], body=CH_BODY,
                trim=CREAM, base=(ZCH, CREAM))
    K.cornice("chn_cornice", [(xa - T_, ya - T_), (xb + T_, ya - T_), (xb + T_, yb + T_), (xa - T_, yb + T_)], zt, depth=0.35, height=0.3,
              body=CREAM, closed=True)
    K.hip_roof("chn_roof", xa - T_, ya - T_, xb + T_, yb + T_, zt + 0.3, pitch_deg=18.0, overhang=0.15, roof=ROOF)
    K.bevel_box("chn_sign", (xa - T_ - 0.14, 17.4, ZCH + 2.64), (xa - T_ - 0.03, 21.8, ZCH + 3.24), MAROON, bevel=0.01,
                segments=1)
    # stoop: one step and a landing at the threshold height, with an iron boot scraper
    K.bevel_box("chn_stoop_step", (xa - T_ - 0.75, door_y0 - 0.3, Z0 - 0.05), (xa - T_ - 0.4, door_y0 + 1.3, Z0 + RISE - 0.012), STONE, bevel=0.01,
                segments=1)
    K.nav_box("chn_stoop_step", xa - T_ - 0.75, door_y0 - 0.3, xa - T_ - 0.4, door_y0 + 1.3, Z0 + RISE)
    K.bevel_box("chn_stoop", (xa - T_ - 0.4, door_y0 - 0.3, Z0 - 0.05), (xa - T_ - 0.045, door_y0 + 1.3, ZCH - 0.012), STONE, bevel=0.01, segments=1)
    K.nav_box("chn_stoop", xa - T_ - 0.4, door_y0 - 0.3, xa - T_, door_y0 + 1.3, ZCH)
    # outdoor lantern on a bracket (lamp glass, dim by day; K.wall_sconce has emissive glass, an indoor fitting)
    b = P.bracket_lantern("chn_door_lamp", (xa - T_ - 0.04, door_y0 + 1.55, ZCH + 2.45), "w", iron=CAST, glass=LAMPG)
    light("chn_door_lamp", b, [Z3B, Z3D], 3.0, 6.0, pool=(Z0, 3.2))
    # chandlery deck and pilings (deck top 6 cm under the office floor slab)
    P.pier_deck("chn_deck", xa, ya, xb + T_ + 0.1, yb + T_ + 0.1, ZCH - FT - 0.06, WATER, edges=("n", "e"), nav=False, pile_every=4.0)
    # neighbouring pier shed east across the water (the office's east windows look at it)
    T = K.Tiered("east_shed")
    g, gl = T["mobile"], T["laptop"]
    ex0 = xb + 3.4
    g.box((ex0, ya - 1.0, WATER - 1.0), (ex0 + 14.0, 44.0, Z0 + 6.5), OCHRE_S)
    # B1-2: a 0.25 m skirt board at the deck and 0.14 m corner boards on the face the office looks at
    g.box((ex0 - 0.03, ya - 1.0, Z0 - 0.13), (ex0, 44.0, Z0 + 0.25), CREAM)
    for yc0 in (ya - 1.0, 44.0 - 0.14):
        g.box((ex0 - 0.03, yc0, Z0 + 0.25), (ex0, yc0 + 0.14, Z0 + 6.3), CREAM)
    for k in range(6):
        y0 = ya + k * 5.4
        g.box((ex0 - 0.03, y0 + 1.2, Z0 + 1.2), (ex0, y0 + 3.4, Z0 + 3.0), CREAM)
        if k % 2:
            P.lit_pane_cell(g, (ex0 - 0.045, y0 + 1.3, Z0 + 1.3), (ex0 - 0.03, y0 + 3.3, Z0 + 2.9), WIN_FROST, cell=next_cell())
        else:
            g.box((ex0 - 0.045, y0 + 1.3, Z0 + 1.3), (ex0 - 0.03, y0 + 3.3, Z0 + 2.9), CAST)
    g.box((ex0 - 0.3, ya - 1.2, Z0 + 6.3), (ex0, 44.2, Z0 + 6.6), CREAM)
    g.slab([(ex0 - 0.42, ya - 1.35, Z0 + 6.62), (ex0 + 7.0, ya - 1.35, Z0 + 8.6), (ex0 + 7.0, 44.35, Z0 + 8.6), (ex0 - 0.42, 44.35, Z0 + 6.62)], 0.12,
           ROOF, normal_hint=(0, 0, 1))
    for y in range(int(ya), 44, 3):
        P.piling(g, ex0 - 0.25, y, Z0 - 0.4, WATER - 1.5)
    T.finish(collide=False)

# ------------------------------------------------------------------ chandlery interior dressing (painting and safe are React props)
with part("chandlery"):
    # The raised AIS plate occupies one end of the table. Leave the rest clear for the binder and dividers.
    tx_, ty_ = LF(Z3D, 0.0, -1.2)
    T = K.Tiered("chn_chart_table")
    g, gl = T["mobile"], T["laptop"]
    # local: legacy x -> Blender -y, legacy z -> Blender -x; table 2.8 (legacy x) by 1.75 (legacy z)
    hx, hy = 0.875, 1.4
    g.box((tx_ - hx + 0.1, ty_ - hy + 0.1, ZCH), (tx_ + hx - 0.1, ty_ + hy - 0.1, ZCH + 0.86), TEAK, bevel=0.02)
    g.box((tx_ - hx, ty_ - hy, ZCH + 0.86), (tx_ + hx, ty_ + hy, ZCH + 0.94), TEAK, bevel=0.01)
    for (x0, y0, x1, y1) in ((tx_ - hx, ty_ - hy, tx_ + hx, ty_ - hy + 0.12), (tx_ - hx, ty_ + hy - 0.12, tx_ + hx, ty_ + hy),
                             (tx_ - hx, ty_ - hy, tx_ - hx + 0.12, ty_ + hy), (tx_ + hx - 0.12, ty_ - hy, tx_ + hx, ty_ + hy)):
        g.box((x0, y0, ZCH + 0.94), (x1, y1, ZCH + 1.0), MAH)
    for k in range(3):
        gl.box((tx_ + hx - 0.02, ty_ - 1.0 + k * 0.7, ZCH + 0.5), (tx_ + hx + 0.002, ty_ - 0.5 + k * 0.7, ZCH + 0.75), MAH)
    T.finish(collide=False)
    K.col_box("ais_chart_table", tx_ - hx, ty_ - hy, ZCH, tx_ + hx, ty_ + hy, ZCH + 1.0)
    K.bevel_box("chn_ais_chart_plate", (tx_ - 0.65, ty_ - 0.51, ZCH + 0.94),
                (tx_ + 0.65, ty_ + 1.18, ZCH + 0.952), SHOPGLOW, bevel=0)
    C.harbor_binder(tx_ - 0.25, ty_ - 0.92, ZCH + 0.94)
    # twin engine-order telegraphs (legacy (-3.6, -3.4) +- 0.45 along legacy x)
    for i, dx in enumerate((-0.45, 0.45)):
        ex, ey = LF(Z3D, -3.6 + dx, -3.4)
        T = K.Tiered(f"telegraph_{i}")
        g, gl = T["mobile"], T["laptop"]
        g.lathe([(0.0, 0.0), (0.2, 0.0), (0.2, 0.06), (0.11, 0.12), (0.09, 1.15), (0.0, 1.15)], (ex, ey, ZCH - 0.01), "brass", segments=10)
        g.lathe([(0.0, -0.1), (0.27, -0.1), (0.27, 0.1), (0.0, 0.1)], (0, 0, 0), "brass", segments=14,
                M=P._tr(ex, ey, ZCH + 1.4) @ P._ry(math.pi / 2))
        g.lathe([(0.0, -0.105), (0.23, -0.105), (0.23, -0.1), (0.0, -0.1)], (0, 0, 0), CREAM, segments=14,
                M=P._tr(ex - 0.012, ey, ZCH + 1.4) @ P._ry(math.pi / 2))
        g.box((ex - 0.14, ey - 0.03, ZCH + 1.15), (ex - 0.1, ey + 0.03, ZCH + 1.62), CAST)
        T.finish(collide=False)
    lo_x, lo_y = LF(Z3D, -4.4, -2.8)
    hi_x, hi_y = LF(Z3D, -2.8, -4.0)
    K.col_box("telegraphs", min(lo_x, hi_x), min(lo_y, hi_y), ZCH, max(lo_x, hi_x), max(lo_y, hi_y), ZCH + 1.8)
    # Immediately left of the painting's swing envelope on the east wall.
    C.watch_bell_frame(CHN[2], 16.12, ZCH + 1.62)
    # coiled anchor rope beside the trapdoor (legacy rope at trapdoor + (0.45, 0.18, -0.35))
    rope = K.Geo()
    path = [(HB[2] + 0.75, 13.17, ZCH + 0.14), (HB[2] + 0.47, 13.41, ZCH + 0.07),
            (HB[2] + 0.29, 13.53, ZCH + 0.026), (HB[2] + 0.13, 13.75, ZCH + 0.026),
            (HB[2] + 0.20, 13.98, ZCH + 0.026)]
    for start, end in zip(path, path[1:]):
        P._rod(rope, start, end, 0.027, LINEN, 8)
    rope.build("shanghai_trapdoor_rope_tail")
    K.lathe_prop("hawser_coil", [(0.15, 0.0), (0.46, 0.0), (0.5, 0.1), (0.46, 0.2), (0.15, 0.2), (0.11, 0.1)], (HB[2] + 0.55, 13.0, ZCH),
                 LINEN, segments=14)
    K.col_box("hawser_coil", HB[2] + 0.05, 12.5, ZCH, HB[2] + 1.05, 13.5, ZCH + 0.2)
    # chandlery stock: shelving with rope, lanterns and tins along the north wall, chart tube rack, a desk with the VHF set
    K.open_shelves("chn_shelves_n1", (15.0, CHN[3], ZCH), facing="s", width=2.4, height=2.3, depth=0.45, shelves=4, wood=TEAK,
                   kinds=("jars", "tins", "bottles", "crate", "tins"), bottom="crate", materials=SHELF_MATS)
    K.open_shelves("chn_shelves_n2", (18.0, CHN[3], ZCH), facing="s", width=2.4, height=2.3, depth=0.45, shelves=4, wood=TEAK,
                   kinds=("tins", "bottles", "jars", "crate"), bottom="sack", materials=SHELF_MATS)
    K.open_shelves("chn_shelves_w", (CHN[0], 23.2, ZCH), facing="e", width=2.6, height=2.3, depth=0.45, shelves=4, wood=TEAK,
                   kinds=("crate", "jars", "tins", "bottles"), bottom="crate", materials=SHELF_MATS)
    T = K.Tiered("chart_tubes")
    g, gl = T["mobile"], T["laptop"]
    g.box((CHN[0] + 0.05, 11.0, ZCH), (CHN[0] + 0.55, 12.6, ZCH + 0.9), TEAK, bevel=0.01)
    for i in range(12):
        yy = 11.1 + (i % 6) * 0.25
        xx = CHN[0] + 0.18 + (i // 6) * 0.22
        g.lathe([(0.0, 0.0), (0.05, 0.0), (0.05, 0.85), (0.0, 0.85)], (xx, yy, ZCH + 0.9), LINEN, segments=6)
    T.finish(collide=False)
    K.col_box("chart_tubes", CHN[0], 11.0, ZCH, CHN[0] + 0.6, 12.6, ZCH + 1.8)
    K.cabinet("chn_desk", (CHN[2], 21.5, ZCH), facing="w", size=(1.6, 0.7, 0.78), doors=2, drawers=2, wood=TEAK)
    T = K.Tiered("vhf_set")
    g, gl = T["mobile"], T["laptop"]
    g.box((CHN[2] - 0.6, 21.0, ZCH + 0.78), (CHN[2] - 0.15, 21.6, ZCH + 1.0), CAST, bevel=0.01)
    g.box((CHN[2] - 0.615, 21.08, ZCH + 0.82), (CHN[2] - 0.59, 21.35, ZCH + 0.96), SHOPGLOW)
    g.box((CHN[2] - 0.5, 21.75, ZCH + 0.78), (CHN[2] - 0.2, 22.15, ZCH + 0.8), LINEN)
    T.finish(collide=False)
    K.side_chair("chn_desk_chair", (CHN[2] - 1.1, 21.5, ZCH), facing="e", wood=TEAK, fabric=TEAK)
    # ship's wheel on the south wall, a barometer, a framed chart (Laptop)
    T = K.Tiered("ships_wheel")
    g, gl = T["mobile"], T["laptop"]
    wcx, wcy = 18.0, CHN[1] + 0.06
    g.lathe([(0.48, -0.03), (0.55, -0.03), (0.55, 0.03), (0.48, 0.03)], (0, 0, 0), TEAK, segments=16, M=P._tr(wcx, wcy, ZCH + 2.0) @ P._rx(-math.pi / 2))
    g.lathe([(0.0, -0.05), (0.1, -0.05), (0.1, 0.05), (0.0, 0.05)], (0, 0, 0), "brass", segments=10, M=P._tr(wcx, wcy, ZCH + 2.0) @ P._rx(-math.pi / 2))
    for k in range(8):
        a = math.pi * k / 4
        g.box((-0.02, -0.02, 0.1), (0.02, 0.02, 0.7), TEAK, P._tr(wcx, wcy, ZCH + 2.0) @ P._ry(a))
    T.finish(collide=False)
    K.painting("chn_chart_frame", (22.6, CHN[1], ZCH + 1.9), facing="n", width=1.2, height=0.85, subject="paintingSeascape",
               frame_mat=TEAK, tier_level="laptop")
    # B1-7: the floor was 13 x 16 m of nothing. A counter facing the door, two free-standing shelf runs (two units
    # back to back, 3.0 x 0.5 x 2.1 m) and rope, sailcloth and crates on the floor; every piece is a solid.
    K.counter("chn_counter", (CHN[0] + 4.15, 19.6, ZCH), facing="w", length=3.6, depth=0.7, height=1.05, body=TEAK, top=MAH)
    for nm, cx, cy in (("a", 20.7, 13.2), ("b", 20.6, 22.6)):
        for sd, face in (("s", "s"), ("n", "n")):
            K.open_shelves(f"chn_run_{nm}_{sd}", (cx, cy, ZCH), facing=face, width=3.0, height=2.1, depth=0.25, shelves=3, wood=TEAK,
                           kinds=("jars", "tins", "bottles", "crate") if sd == "s" else ("tins", "jars", "crate", "bottles"),
                           bottom="crate" if sd == "s" else None, materials=SHELF_MATS)
    T = K.Tiered("chn_floor_stock")
    g, gl = T["mobile"], T["laptop"]
    # rope coils (three stacked) and a coil on its own, near the south-west corner
    for (rx0, ry0, nrings, rr) in ((13.7, 13.9, 3, 0.46), (14.6, 12.9, 1, 0.36)):
        for k in range(nrings):
            g.lathe([(rr * 0.35, 0.0), (rr, 0.0), (rr + 0.03, 0.08), (rr, 0.16), (rr * 0.35, 0.16)], (rx0, ry0, ZCH + k * 0.16), LINEN, segments=14)
    K.col_box("chn_rope_coils", 13.2, 13.4, ZCH, 14.2, 14.4, ZCH + 0.5)
    K.col_box("chn_rope_coil_b", 14.2, 12.5, ZCH, 15.0, 13.3, ZCH + 0.2)
    # sailcloth rolls (a stacked heap) against the west shelves, a bale in the south-east corner
    for (ax, ay, az) in ((14.0, 22.5, 0.0), (14.0, 23.15, 0.0), (14.0, 22.82, 0.27)):
        g.lathe([(0.0, 0.0), (0.13, 0.0), (0.13, 1.4), (0.0, 1.4)], (0, 0, 0), LINEN, segments=8,
                M=P._tr(ax - 0.7, ay, ZCH + 0.13 + az) @ P._ry(math.pi / 2))
    K.col_box("chn_sail_rolls", 13.3, 22.3, ZCH, 14.7, 23.4, ZCH + 0.6)
    g.box((22.9, 11.2, ZCH), (23.9, 11.9, ZCH + 0.45), LINEN, bevel=0.03)
    g.box((23.0, 11.3, ZCH + 0.45), (23.8, 11.85, ZCH + 0.82), LINEN, bevel=0.03)
    K.col_box("chn_sail_bale", 22.9, 11.2, ZCH, 23.9, 11.9, ZCH + 0.82)
    T.finish(collide=False)
    K.crate("chn_stock_crate_0", (14.4, 16.2, ZCH), size=(0.8, 0.6, 0.55), wood=TEAK, facing=8.0)
    K.crate("chn_stock_crate_1", (14.5, 16.25, ZCH + 0.55), size=(0.6, 0.5, 0.4), wood=TEAK, facing=-12.0, collide=False)
    # lamps
    for k, (x, y) in enumerate(((15.5, 16.0), (19.4, 17.0), (19.0, 22.5))):
        b = K.pendant_lamp(f"chn_pendant_{k}", (x, y, ZCH + CH_H), drop=0.9, glass_hex="ffc98a", metal="brass", rose=CREAM)
        light(f"chn_pendant_{k}", b, [Z3D], 4.0, 7.0, min_tier="mobile" if k < 2 else "laptop")
    b = K.table_lamp("chn_desk_lamp", (CHN[2] - 0.35, 22.3, ZCH + 0.78), metal="brass")
    light("chn_desk_lamp", b, [Z3D], 2.0, 4.0, min_tier="laptop")
    spot("chn_east_windows", (CHN[2] + 5.0, 19.0, ZCH + 4.0), (CHN[0] + 4.0, 19.0, ZCH), [Z3D], intensity=12.0, angle=0.6)

# ================================================================== VAULT chunk: stair A, sheave gallery, tidal slip, stair B
with part("vault"):
    vx0, vy0, vx1, vy1 = VAULT
    # stair A from the substation hatch: 12 treads descending north (uphill 's'), tread 12 level with the plaza
    stA = P.utility_stair("hatch_stair", ((HA[0] + HA[2]) / 2, HA[1] + 12 * RUN_A, ZV), "s", RISE, RUN_A, HA[2] - HA[0], 12,
                          mat=VAULT_WALL, rails=("l",), z_base=ZV - 0.25, rail_to=4)
    ironwork = K.Geo()
    P.grab_rungs(ironwork, HA[0], HA[1] + 0.53, (Z0 - 0.57, Z0 - 0.29, Z0 - 0.07), CAST)
    ironwork.box((HA[0] - 0.015, HA[1] + 0.24, Z0 - 0.21),
                 (HA[0] + 0.035, HA[1] + 0.82, Z0 - 0.018), CAST)
    ironwork.build("hatch_stair_ironwork")
    # Stairwell walls and the street slab underside over the lower flight.
    K.bevel_box("hatch_well_w", (HA[0] - 0.2, HA[1] - 0.2, ZV - 0.3), (HA[0], vy0, Z0 - 0.3), VAULT_WALL, bevel=0.0, segments=1)
    K.bevel_box("hatch_well_e", (HA[2], HA[1] - 0.2, ZV - 0.3), (HA[2] + 0.2, vy0, Z0 - 0.3), VAULT_WALL, bevel=0.0, segments=1)
    K.bevel_box("hatch_well_s", (HA[0] - 0.2, HA[1] - 0.2, ZV - 0.3), (HA[2] + 0.2, HA[1], Z0 - 0.3), VAULT_WALL, bevel=0.0, segments=1)
    K.bevel_box("hatch_well_lid", (HA[0] - 0.2, HA[3], Z0 - 0.5), (HA[2] + 0.2, vy0 + 0.2, Z0 - 0.3), VAULT_WALL, bevel=0.0, segments=1)
    K.col_box("hatch_well_w", HA[0] - 0.2, HA[1] - 0.2, ZV, HA[0], vy0, Z0 + 0.0 - 0.3)
    K.col_box("hatch_well_e", HA[2], HA[1] - 0.2, ZV, HA[2] + 0.2, vy0, Z0 - 0.3)
    # vault room: floor (split around stair B), walls, ceiling with the stair B shaft
    for i, (x0, y0, x1, y1) in enumerate(((vx0, vy0, vx1, 11.12), (vx0, 11.12, HB[0], vy1))):
        K.bevel_box(f"vault_floor_{i}", (x0, y0, ZV - 0.3), (x1, y1, ZV), VAULT_FLOOR, bevel=0.0, segments=1)
        K.nav_box(f"vault_floor_{i}", x0, y0, x1, y1, ZV)
    K.bevel_box("vault_floor_strip", (HB[2], 11.12, ZV - 0.3), (vx1, vy1, ZV), VAULT_FLOOR, bevel=0.0, segments=1)
    WT = 0.3
    # west, north walls of the gallery; south wall with the stairwell opening; east wall beyond the slip
    K.bevel_box("vault_wall_w", (vx0 - WT, vy0 - WT, ZV - 0.3), (vx0, vy1 + WT, Z0 - 0.5), VAULT_WALL, bevel=0.0, segments=1, collide=True)
    K.bevel_box("vault_wall_n", (vx0, vy1, ZV - 0.3), (vx1, vy1 + WT, Z0 - 0.5), VAULT_WALL, bevel=0.0, segments=1, collide=True)
    K.bevel_box("vault_wall_s_a", (HA[2] + 0.2, vy0 - WT, ZV - 0.3), (SLIP[2] + WT, vy0, Z0 - 0.5), VAULT_WALL, bevel=0.0, segments=1, collide=True)
    K.bevel_box("vault_wall_s_b", (vx0, vy0 - WT, ZV - 0.3), (HA[0] - 0.2, vy0, Z0 - 0.5), VAULT_WALL, bevel=0.0, segments=1, collide=True)
    K.bevel_box("vault_wall_e", (SLIP[2], vy0 - WT, WATER - 1.0), (SLIP[2] + WT, vy1 + WT, Z0 - 0.5), VAULT_WALL, bevel=0.0, segments=1)
    # B1-8: a 0.15 m cove at the wall foot (same concrete as the wall, bevelled) so floor and wall are not one plane of speckle
    T = K.Tiered("vault_cove")
    g = T["mobile"]
    for (ca, cb, da, db) in ((vx0, vx0 + 0.15, vy0, vy1), (vx0 + 0.15, vx1, vy1 - 0.15, vy1),
                              (HA[2] + 0.2, vx1, vy0, vy0 + 0.15)):
        g.box((ca, da, ZV), (cb, db, ZV + 0.15), VAULT_WALL, bevel=0.03)
    T.finish(collide=False)
    # ceiling (the street slab underside) with the stair B shaft cut out
    for i, (x0, y0, x1, y1) in enumerate(((vx0 - WT, vy0 - WT, SLIP[2] + WT, HB[1]), (vx0 - WT, HB[3], SLIP[2] + WT, vy1 + WT),
                                           (vx0 - WT, HB[1], HB[0], HB[3]), (HB[2], HB[1], SLIP[2] + WT, HB[3]))):
        K.bevel_box(f"vault_ceiling_{i}", (x0, y0, Z0 - 0.5), (x1, y1, Z0 - 0.42), VAULT_WALL, bevel=0.0, segments=1)
    # B1-8: board-form lines every 0.3 m on the ceiling (dark seams in the floor concrete, 25 mm wide, sunk 1 cm into the slab)
    T = K.Tiered("vault_board_lines")
    gl = T["laptop"]
    xk = vx0 + 0.15
    while xk < SLIP[2] - 0.1:
        gl.box((xk, vy0 + 0.1, Z0 - 0.512), (xk + 0.025, HB[1] - 0.02 if HB[0] - 0.1 <= xk <= HB[2] + 0.1 else vy1 - 0.2, Z0 - 0.49), VAULT_FLOOR)
        xk += 0.3
    T.finish(collide=False)
    # shaft lining between the vault ceiling and the chandlery floor
    for nm, (x0, y0, x1, y1) in (("w", (HB[0] - 0.1, HB[1], HB[0], HB[3])), ("e", (HB[2], HB[1], HB[2] + 0.1, HB[3])),
                                 ("s", (HB[0] - 0.1, HB[1] - 0.1, HB[2] + 0.1, HB[1])), ("n", (HB[0] - 0.1, HB[3], HB[2] + 0.1, HB[3] + 0.1))):
        K.bevel_box(f"shaft_lining_{nm}", (x0, y0, Z0 - 0.42), (x1, y1, ZCH - 0.2 - 0.01), TEAK, bevel=0.0, segments=1)
    # stair B to the shanghai trapdoor: 14 treads rising north, timber, open-sided with an iron rail on the quay side
    stB = P.utility_stair("trap_stair", ((HB[0] + HB[2]) / 2, 11.12, ZV), "n", RISE, RUN_B, HB[2] - HB[0], 14, mat=TEAK,
                          nosing=CAST, rails=("r",), z_base=ZV - 0.25, rail_to=6)
    ironwork = K.Geo()
    P.grab_rungs(ironwork, HB[2], HB[3] - 0.48, (ZCH - 0.70, ZCH - 0.42, ZCH - 0.14), CAST, side=-1)
    ironwork.build("trap_stair_grab_rungs")
    # Quay coping along the slip edge and the slip's water walls.
    K.bevel_box("quay_coping", (SLIP[0] - 0.35, vy0, ZV - 0.25), (SLIP[0] + 0.012, 11.0, ZV + 0.012), GRAN, bevel=0.01, segments=1)
    K.bevel_box("slip_wall_w", (SLIP[0], vy0, WATER - 1.0), (SLIP[0] + 0.25, vy1, ZV - 0.3), SOOT, bevel=0.0, segments=1)
    K.bevel_box("slip_wall_s", (SLIP[0], vy0, WATER - 1.0), (SLIP[2], vy0 + 0.25, ZV - 0.3), SOOT, bevel=0.0, segments=1)
    K.bevel_box("slip_bed", (SLIP[0], vy0, WATER - 1.3), (SLIP[2], vy1 + 12.0, WATER - 1.0), GRAN, bevel=0.0, segments=1)
    P.pipe_rail("quay_rail", [(SLIP[0] - 0.12, vy0 + 0.3), (SLIP[0] - 0.12, 7.6)], ZV, height=1.0)
    K.col_box("quay_edge", SLIP[0] - 0.05, 7.6, ZV, SLIP[0] + 0.3, 11.0, ZV + 1.0)
    # brick arch where the slip runs out under the pier (north end)
    T = K.Tiered("slip_arch")
    g, gl = T["mobile"], T["laptop"]
    SB = SOOT
    g.box((SLIP[0], vy1, WATER - 0.95), (SLIP[0] + 0.6, vy1 + WT, Z0 - 0.5), SB)
    g.box((SLIP[2] - 0.6, vy1, WATER - 0.95), (SLIP[2], vy1 + WT, Z0 - 0.5), SB)
    g.box((SLIP[0] + 0.6, vy1, Z0 - 1.3), (SLIP[2] - 0.6, vy1 + WT, Z0 - 0.5), SB)
    T.finish(collide=False)
    K.col_box("vault_north_quay", vx0, vy1, ZV, SLIP[0] + 0.6, vy1 + WT, Z0 - 0.5)
    # B1-9: two work lamps over the sheave pits (the pits sat between the four wall lamps)
    for k, (x, y) in enumerate(((9.8, 3.4), (9.8, 6.3))):
        b = K.pendant_lamp(f"vault_pit_lamp_{k}", (x, y, Z0 - 0.42), drop=0.55, glass_hex="ffc98a", metal=CAST, rose=VAULT_WALL)
        light(f"vault_pit_lamp_{k}", b, [Z3E], 4.6, 7.0, WARM["work"], min_tier="mobile" if k == 0 else "laptop")
    # sheave pits with guard rails (the spinning sheaves themselves are React props)
    # (legacy x -2.6 and 2.2 moved to -2.2 and 2.0 so the legacy busbar and tensioner camera nodes stand outside the guards;
    #  the React sheaves use the same centres)
    for nm, (lx, lz) in (("w", (-2.2, -2.2)), ("e", (2.0, -2.2))):
        scx, scy = LF(Z3E, lx, lz)
        T = K.Tiered(f"sheave_pit_{nm}")
        g, gl = T["mobile"], T["laptop"]
        g.lathe([(1.9, -0.25), (2.0, -0.25), (2.0, 0.25), (1.9, 0.25)], (scx, scy, ZV), VAULT_FLOOR, segments=20)
        g.lathe([(0.0, 0.0), (0.3, 0.0), (0.3, 0.06), (0.16, 0.12), (0.16, 0.5), (0.0, 0.5)], (scx, scy, ZV), CAST, segments=12)
        T.finish(collide=False)
        # octagonal guard (axis-aligned solids approximate the octagon: two crossing bars and a core square)
        ap = 2.05 * math.cos(math.pi / 8)
        for k, (hx_, hy_) in enumerate(((ap, 0.82), (0.82, ap), (1.4, 1.4))):
            K.col_box(f"sheave_{nm}_{k}", scx - hx_, scy - hy_, ZV, scx + hx_, scy + hy_, ZV + 1.5)
        pts = [(scx + 2.05 * math.cos(math.pi / 8 + i * math.pi / 4), scy + 2.05 * math.sin(math.pi / 8 + i * math.pi / 4)) for i in range(9)]
        P.pipe_rail(f"sheave_rail_{nm}", pts, ZV, height=1.0, collide=False, post_every=1.6)
    # The rims and horizontal return runs sit at the same height as the rotating wheels.
    P.haulage_cable(LF(Z3E, -2.2, -2.2), LF(Z3E, 2.0, -2.2), LF(Z3E, 5.0, -3.5), ZV, CAST)
    # Cage, feeder wires and cloth tags. The existing React prop supplies the copper busbar.
    bx_, by_ = LF(Z3E, -6.2, -1.8)
    T = K.Tiered("busbar_rack")
    g, gl = T["mobile"], T["laptop"]
    g.box((bx_ - 1.6, by_ - 0.45, ZV), (bx_ + 1.6, by_ + 0.4, ZV + 2.3), IRON_V, bevel=0.01)
    for k in range(3):                      # brass oil caps on the housing top (Laptop)
        gl.lathe([(0.0, 0.0), (0.045, 0.0), (0.05, 0.05), (0.0, 0.06)], (bx_ - 1.0 + k * 1.0, by_ - 0.05, ZV + 2.3), "brass", segments=8)
    for k in range(6):
        xx = bx_ - 1.4 + k * 0.56
        g.box((xx - 0.2, by_ + 0.4, ZV + 0.3), (xx + 0.2, by_ + 0.42, ZV + 1.1), CAST)
        gl.lathe([(0.0, 0.0), (0.03, 0.0), (0.03, 0.04), (0.0, 0.04)], (0, 0, 0), CREAM, segments=6,
                 M=P._tr(xx, by_ + 0.42, ZV + 1.9) @ P._rx(-math.pi / 2))
    # Feeder positions follow the five labelled exits below the copper bar.
    feeder_y = by_ + 0.54
    for dx in (-1.08, -0.70, -0.26, 0.85, 1.20):
        x = bx_ + dx
        P._rod(g, (x, by_ + 0.43, ZV + 1.64), (x, feeder_y, ZV + 1.58), 0.011, CAST, 6)
        P._rod(g, (x, feeder_y, ZV + 1.58), (x, feeder_y, ZV + 0.84), 0.011, CAST, 6)
        P._rod(g, (x, feeder_y, ZV + 0.84), (x, by_ + 0.43, ZV + 0.76), 0.011, CAST, 6)
        g.box((x - 0.118, feeder_y + 0.011, ZV + 1.46), (x + 0.022, feeder_y + 0.018, ZV + 1.515), LINEN)
    g.box((bx_ - 0.46, by_ + 0.87, ZV + 1.92), (bx_ + 0.46, by_ + 0.91, ZV + 2.16), CREAM_V)
    for dx in (-0.435, 0.435):
        g.box((bx_ + dx - 0.012, by_ + 0.41, ZV + 2.00),
              (bx_ + dx + 0.012, by_ + 0.875, ZV + 2.07), CAST)
    C.lora_transceiver(bx_ + 0.85, feeder_y, ZV + 1.33)
    # Cage frame; the aperture remains clear of the radio and aiming ray.
    for xx in (bx_ - 1.6, bx_ - 0.53, bx_ + 0.53, bx_ + 1.6):
        g.box((xx - 0.025, by_ + 0.85, ZV), (xx + 0.025, by_ + 0.9, ZV + 2.3), CAST)
    g.box((bx_ - 1.6, by_ + 0.85, ZV + 2.25), (bx_ + 1.6, by_ + 0.9, ZV + 2.3), CAST)
    g.box((bx_ - 1.6, by_ + 0.4, ZV + 2.25), (bx_ - 1.55, by_ + 0.85, ZV + 2.3), CAST)
    g.box((bx_ + 1.55, by_ + 0.4, ZV + 2.25), (bx_ + 1.6, by_ + 0.85, ZV + 2.3), CAST)
    T.finish(collide=False)
    K.col_box("busbar_rack", bx_ - 1.6, by_ - 0.45, ZV, bx_ + 1.6, by_ + 0.42, ZV + 2.3)
    # hydraulic tensioner rig: idler pulley stack on a frame along the north side (legacy around (4.6..5.35, -4.8..))
    tx2, ty2 = LF(Z3E, 5.0, -3.5)
    T = K.Tiered("tensioner_rig")
    g, gl = T["mobile"], T["laptop"]
    g.box((tx2 - 2.2, ty2 - 0.45, ZV), (tx2 + 2.2, ty2 + 0.45, ZV + 0.3), IRON_V, bevel=0.01)
    for k in range(4):
        xx = tx2 - 1.6 + k * 1.05
        g.box((xx - 0.06, ty2 - 0.3, ZV + 0.3), (xx + 0.06, ty2 + 0.3, ZV + 1.6), IRON_V)
        g.lathe([(0.0, -0.07), (0.32, -0.07), (0.32, 0.07), (0.0, 0.07)], (0, 0, 0), IRON_V, segments=14,
                M=P._tr(xx + 0.2, ty2, ZV + 1.2) @ P._ry(math.pi / 2))
        gl.lathe([(0.0, 0.0), (0.04, 0.0), (0.045, 0.05), (0.0, 0.055)], (xx, ty2, ZV + 1.6), "brass", segments=8)      # oil cap
    g.lathe([(0.0, 0.0), (0.12, 0.0), (0.12, 3.6), (0.0, 3.6)], (0, 0, 0), IRON_V, segments=10,
            M=P._tr(tx2 - 1.8, ty2, ZV + 0.6) @ P._ry(math.pi / 2))
    T.finish(collide=False)
    K.col_box("tensioner_rig", tx2 - 2.2, ty2 - 0.45, ZV, tx2 + 2.2, ty2 + 0.45, ZV + 1.6)
    # The tensioner sits east of the radio to clear the Classic close-up camera.
    # Its wire-rope link runs north on hangers under
    # the ribs, then west to a drop onto the rig's last idler axle
    rib_ys = [(vy0 + 0.8 + k * 3.2, vy0 + 1.3 + k * 3.2, Z0 - 0.86) for k in range(6)]
    P.tensioner_station("tensioner_station", 11.75, by_ + 0.91, ZV, Z0 - 1.05, (ty2, ZV + 1.2, tx2 - 1.6 + 3 * 1.05 + 0.27, 10.5),
                        Z0 - 0.5, rib_ys=rib_ys, iron=IRON_V, dark=CAST, brass=BRASS, dial=CREAM_V, wheel=("castIron", "7a2e24"))
    # brick pilasters along the west wall and across the gallery, with soot-brick ribs under the ceiling every 3.2 m
    T = K.Tiered("vault_ribs")
    g, gl = T["mobile"], T["laptop"]
    for k in range(6):
        yy = vy0 + 0.8 + k * 3.2
        if yy + 0.25 > vy1:
            break
        g.box((vx0 + 0.012, yy, ZV - 0.02), (vx0 + 0.36, yy + 0.5, Z0 - 0.5), SOOT)              # west pilaster (12 mm proud)
        g.box((vx0 + 0.012, yy, Z0 - 0.86), (SLIP[2] - 0.012, yy + 0.5, Z0 - 0.5), SOOT)         # rib across the vault
        g.box((SLIP[2] - 0.36, yy, ZV - 0.3), (SLIP[2] - 0.012, yy + 0.5, Z0 - 0.86), SOOT)      # east pilaster in the slip
    # haulage cable conduits (two big pipes) along the ceiling, north-south over the sheaves
    for xx in (11.95, 12.35):
        g.lathe([(0.0, 0.0), (0.11, 0.0), (0.11, vy1 - vy0 - 0.4), (0.0, vy1 - vy0 - 0.4)], (0, 0, 0), CAST, segments=8,
                M=P._tr(xx, vy0 + 0.2, Z0 - 1.05) @ P._rx(-math.pi / 2))
    # chain hoist on a beam trolley over the east sheave
    g.box((8.0, 7.5, Z0 - 0.98), (11.6, 7.7, Z0 - 0.86), CAST)
    g.box((9.6, 7.45, Z0 - 1.2), (10.0, 7.75, Z0 - 0.98), CAST, bevel=0.02)
    for k in range(10):
        gl.box((9.79, 7.59, Z0 - 1.25 - k * 0.12), (9.81, 7.61, Z0 - 1.15 - k * 0.12), CAST)
    g.lathe([(0.0, 0.0), (0.06, 0.0), (0.09, 0.08), (0.03, 0.18), (0.0, 0.2)], (9.8, 7.6, Z0 - 2.55), CAST, segments=6)
    T.finish(collide=False)
    # cable trays and conduit along the walls, granite blocks stacked on the west wall (Laptop detail)
    T = K.Tiered("vault_services")
    g, gl = T["mobile"], T["laptop"]
    g.box((vx0 + 0.01, vy0 + 0.5, Z0 - 0.95), (vx0 + 0.32, vy1 - 0.5, Z0 - 0.88), CAST)
    g.box((vx0 + 0.5, vy1 - 0.32, Z0 - 0.95), (SLIP[0] - 0.5, vy1 - 0.01, Z0 - 0.88), CAST)
    for k in range(6):
        yy = 3.0 + k * 1.8
        gl.box((vx0 + 0.012, yy, ZV), (vx0 + 0.9, yy + 0.42, ZV + 0.48), GRAN)
        gl.box((vx0 + 0.012, yy + 0.2, ZV + 0.48), (vx0 + 0.9, yy + 0.62, ZV + 0.96), GRAN)
    T.finish(collide=False)
    K.col_box("vault_blocks", vx0, 3.0, ZV, vx0 + 0.9, 3.0 + 5 * 1.8 + 0.62, ZV + 1.0)
    # the harbour launch moored in the tidal slip (legacy (3.6, -0.2, 5.4)), bow to the bay, with a lit radar hood
    P.fishing_boat("slip_launch", (19.0, 9.2, WATER), facing="e", length=4.6, beam=2.0, depth=0.95, hull=BLUE_V, topsides=CREAM_V, cabin=CREAM_V,
                   trim=TEAK, mast=False)
    T = K.Tiered("slip_launch_radar")
    g = T["mobile"]
    rcx, rcy = 17.25, 9.2
    zr0 = WATER - 0.55 + 0.95 + 0.06
    g.box((rcx - 0.3, rcy - 0.3, zr0), (rcx + 0.3, rcy + 0.3, zr0 + 0.85), CAST, bevel=0.01)
    g.box((rcx - 0.24, rcy - 0.24, zr0 + 0.85), (rcx + 0.24, rcy + 0.24, zr0 + 1.25), CAST, bevel=0.02)
    g.box((rcx + 0.24, rcy - 0.18, zr0 + 0.92), (rcx + 0.255, rcy + 0.18, zr0 + 1.18), ("emissive", "2ecc71"))
    T.finish(collide=False)
    # crate with the fog-bell mallet spot by the quay (legacy item (2.8, 0.75, 3.6))
    mx3, my3 = LF(Z3E, 2.8, 3.6)
    K.crate("quay_crate", (mx3, my3, ZV), size=(0.64, 0.60, 0.62), wood=TEAK)
    C.fog_bell_mallet(mx3, my3, ZV + 0.62)
    # work lights (caged bulbs on brackets)
    for k, (x, y) in enumerate(((5.0, 0.5), (5.0, 9.0), (12.8, 4.5), (13.5, 12.4), (8.0, 13.6), (14.5, -1.4))):
        b = K.pendant_lamp(f"vault_bulb_{k}", (x, y, Z0 - 0.42), drop=0.5, glass_hex="ffc98a", metal=CAST, rose=VAULT_WALL)
        light(f"vault_bulb_{k}", b, [Z3E], 4.0, 7.5, WARM["work"], min_tier="mobile" if k < 4 else "laptop")
    light("hatch_stair_bulb", (3.8, -2.4, Z0 - 0.7), [Z3E], 3.0, 6.0, WARM["work"])
    light("slip_glow", (20.0, 12.0, ZV + 0.4), [Z3E], 3.0, 9.0, "8aa8c8", min_tier="laptop")

# Phase 5: the charter launch's radar set (hotspot_3b_puzzle_midnight_radar_launch, worked from the gangway gap):
# display unit on a pedestal at the aft starboard corner of the wheelhouse roof, screen tilted up toward the apron,
# open-array scanner on a short mast amidships of the roof
with part("launch"):
    roof_z = WATER - 0.55 + 1.32 + 1.85                  # fishing_boat(): keel 0.55 m under the waterline, deck +1.32, roof +1.85
    P.radar_set("charter_launch_radar", (10.32, LAUNCH_Y - 0.832 + 0.27), (11.6, LAUNCH_Y), roof_z, tilt_deg=55.0, pedestal_h=0.95, yaw_deg=-90.0,
                body=("castIron", "6a6e6c"), brass=BRASS, screen=("emissive", "0f3d24"), trace=("emissive", "2ecc71"), cable=CAST)

# The slip retains a shallow horizon and under-pier framing with the waterfront unloaded.
with part("vault"):
    T = K.Tiered("underpier_slip")
    g, gl = T["mobile"], T["laptop"]
    for y in range(int(VAULT[3]) + 2, int(CHN[3]) + 2, 3):
        for x in (17.4, 20.0, 22.6):
            P.piling(g, x, y + 0.5, ZCH - 0.46, WATER - 1.5, r=0.18)
    g.box((SLIP[0] + 0.04, VAULT[3] - 0.03, WATER - 0.10),
          (SLIP[2] - 0.04, CHN[3] + 4.0, WATER - 0.043), VAULT_FLOOR, color=(0.54, 0.75, 0.92))
    g.box((SLIP[0], VAULT[3] + 0.3, Z0 - 0.60), (SLIP[2], CHN[3] + 4.0, Z0 - 0.42), PILE)
    T.finish(collide=False)

# ================================================================== lights: outdoor key spots (shadows on Laptop/Ultra)
spot("sun_plaza", (-14.0, -18.0, 26.0), (2.0, 4.0, 0.0), [Z3A], intensity=60.0, distance=60.0, angle=0.75)
spot("sun_pier", (-16.0, 6.0, 26.0), (0.0, 30.0, 0.0), [Z3B], intensity=60.0, distance=70.0, angle=0.8)

# ================================================================== markers
for zid, (pos, q) in ORIGINS.items():
    K.marker_origin(zid, pos, q)

K.marker_spawn(Z3A, L(Z3A, 0.0, 0.0, 5.4), 0.0)
K.marker_spawn(Z3B, L(Z3B, 0.0, 0.0, 6.0), 0.0)
K.marker_spawn(Z3C, L(Z3C, 0.0, 0.0, 5.8), math.pi / 2)
K.marker_spawn(Z3D, L(Z3D, 0.0, 0.0, 4.4), -math.pi / 2)
K.marker_spawn(Z3E, L(Z3E, -1.5, 0.0, -5.6), -math.pi / 2)

# zone volumes (Blender boxes; no overlaps; every support inside exactly one)
K.marker_zone(Z3A, STREET_X0 - 0.5, HYDE_Y0 - 0.6, -0.1, STREET_X1 + 0.5, SEAWALL_Y, 15.0)                 # street, plaza, hill street
K.marker_zone(Z3B, APRON[0], SEAWALL_Y, -0.1, APRON[2], APRON[3], 15.0)                                   # apron
K.marker_zone(Z3B, -10.0, APRON[3], WATER - 0.1, 6.5, OUTER[3] + 0.5, 15.0)                              # arch, outer pier, landing, float
K.marker_zone(Z3C, ARC[0] - 0.2, ARC[1] - 0.2, -0.1, APRON[0], ARC[3] + 0.2, 10.0)                      # arcade hall (to the outer wall face)
K.marker_zone(Z3D, APRON[2], CHN[1] - 0.2, 0.3, CHN[2] + 0.2, CHN[3] + 0.2, 7.0)                        # chandlery office (above its floor)
K.marker_zone(Z3E, VAULT[0] - 0.3, VAULT[1] - 0.3, WATER - 0.1, SLIP[2] + 0.3, SEAWALL_Y, -0.1)          # vault under the street
K.marker_zone(Z3E, VAULT[0] - 0.3, SEAWALL_Y, WATER - 0.1, APRON[2], VAULT[3] + 0.3, -0.1)               # vault under the apron
K.marker_zone(Z3E, APRON[2], SEAWALL_Y, WATER - 0.1, SLIP[2] + 0.3, VAULT[3] + 0.3, 0.3)                 # vault and stair B under the office
K.marker_zone(Z3E, HA[0] - 0.25, HA[1] - 0.25, WATER - 0.1, HA[2] + 0.25, VAULT[1] - 0.3, -0.1)           # substation stairwell

# ------------------------------------------------------------------ hotspot overrides (legacy IDs; everything else uses the origin transform)
K.marker_hotspot("hotspot_3b_to_3c_penny_arcade", Z3B, (APRON[0] + 0.55, ORIGINS[Z3C][0][1], Z0 + 1.1))
K.marker_hotspot("hotspot_3b_to_3d_chandlery_office", Z3B, (APRON[2] - 0.75, 19.6, Z0 + 1.1))
K.marker_hotspot("hotspot_3e_to_3a_cable_turnaround_hatch", Z3E, (3.8, -3.15, Z0 - 0.9))

# Step east to clear the tensioner base. Keep the horizon locked on the radio close-up.
K.marker_camera(Z3E, "node_3e_lora_wiretap_closeup", L(Z3E, -4.9, 1.42, -0.80),
                L(Z3E, -5.74, 1.33, -0.80))
K.marker_hotspot("hotspot_3e_item_pier43_fog_bell_mallet", Z3E, L(Z3E, 2.8, 0.70, 3.60),
                 highlight=["WharfFogBellMallet"])
K.export_level(LEVEL_ID)

if "--previews" in ARGS:
    PV = "level_3_wharf/"
    SHOTS = {
        "plaza_from_hill": ((0.0, -12.5, 1.7), (0.0, 6.0, 1.6), 18),
        "plaza_car_kiosk": ((-4.0, -5.0, 1.7), (4.0, 2.0, 1.4), 18),
        "street_west": ((-4.0, 2.0, 1.7), (-34.0, 2.0, 2.5), 18),
        "street_east": ((-2.0, 2.0, 1.7), (26.0, 1.0, 3.0), 18),
        "hill_street": ((0.0, -6.0, 1.7), (0.0, -40.0, 4.0), 18),
        "pier_entrance": ((0.0, 6.0, 1.7), (0.0, 26.0, 2.5), 18),
        "apron_stand": ((-2.0, 15.0, 1.7), (-6.0, 19.7, 1.2), 20),
        "apron_booth": ((1.0, 17.0, 1.7), (5.6, 20.5, 1.4), 20),
        "arch": ((0.0, 21.0, 1.7), (0.0, 32.0, 4.0), 18),
        "outer_pier": ((0.0, 33.0, 1.7), (0.0, 62.0, 1.5), 18),
        "pier_back": ((0.0, 60.0, 1.7), (0.0, 15.0, 3.0), 18),
        "landing_float": ((-4.5, 36.0, 1.8), (-8.5, 46.0, -3.0), 18),
        "sea_lions": ((-6.5, 26.0, 1.7), (-13.0, 33.0, -3.4), 20),
        "arcade_entry": ((-13.4, 18.7, ZAR + 1.68), (-30.0, 18.7, ZAR + 1.5), 18),
        "arcade_oracle": ((-19.0, 17.0, ZAR + 1.6), (-23.0, 18.7, ZAR + 1.4), 20),
        "arcade_west": ((-27.0, 18.7, ZAR + 1.7), (-36.0, 16.0, ZAR + 2.0), 18),
        "chandlery": ((13.2, 18.8, ZCH + 1.65), (23.0, 15.0, ZCH + 1.2), 18),
        "chandlery_trap": ((17.6, 15.6, ZCH + 1.6), (15.8, 13.6, ZCH), 20),
        "vault_gallery": ((6.2, 4.0, ZV + 1.68), (14.0, 5.0, ZV + 0.8), 18),
        "vault_busbar": ((10.2, 2.2, ZV + 1.6), (10.2, -0.6, ZV + 1.1), 20),
        "vault_slip": ((14.0, 4.0, ZV + 1.6), (20.0, 14.0, ZV + 0.2), 18),
        "vault_stairB": ((14.8, 10.0, ZV + 1.65), (15.8, 14.0, ZV + 2.5), 18),
        "vault_stairA": ((3.8, 1.0, ZV + 1.6), (3.8, -4.5, ZV + 2.6), 18),
        "street_from_pier": ((0.0, 26.0, 1.7), (0.0, -6.0, 3.0), 18),
        "overview": ((-30.0, -20.0, 30.0), (0.0, 22.0, 0.0), 18),
    }
    only = [a.split("=", 1)[1] for a in ARGS if a.startswith("--only=")]
    for nm, (cam, tgt, lens) in SHOTS.items():
        if only and nm not in only[0].split(","):
            continue
        K.render_preview(PV + nm + ".png", cam, tgt, lens=lens, resolution=(960, 540), samples=16)
