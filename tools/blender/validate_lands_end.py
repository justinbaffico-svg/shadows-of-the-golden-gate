#!/usr/bin/env python3
"""Validate level_5a_lands_end against the legacy zone staging (no Blender needed).

    python3 tools/blender/validate_lands_end.py

Goal B (P4 legacy staging): every legacy hotspot and camera node of zones 5a1, 5a2 and 5a3, transformed by
its zone origin (translation + quarter-turn yaw) or replaced by a marker override, must lie inside that
zone's volumes; hotspots must be within interaction reach of a walkable support of their zone; camera nodes
need a support under them at eye height (1.2 - 1.9 m) whose foot point is not inside a solid (and, as a
warning, has 0.25 m capsule clearance). Every legacy transition between two hosted zones must be carried by
a door; links to other landmarks (the transit to the mansion, the stereoscope flashback to 1907) stay plain
hotspots and must NOT be doors.
Goal C: every support lies inside exactly one zone's volumes; each door's two sides are its from/to zones;
with every story door closed, a flood fill over supports from each zone's spawn never leaves that zone.
Goal D: every flight of treads rises at most 0.30 m per tread and links a lower floor to an upper one; every
zone spawn stands on a support of its own zone.

The legacy tables below were extracted from src/scenes/loc5_cliff_house/zone_5a*.tsx (2026-11-14).
"""

import json
import math
import os
import re
import sys
from collections import deque

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
MARKERS = os.path.join(ROOT, "src", "levels", "data", "level_5a_lands_end.markers.json")
EYE_MIN, EYE_MAX = 1.2, 1.9
AREA_TARGET = 4000          # D10: walkable area of the level, m2 (docs/11 B2-3)
CAPSULE_R = 0.25
# overrides allowed for non-transition legacy anchors, with the reason (mirrored in the hand-off note)
ALLOWED_OVERRIDES = {
    "zone_5a2_sutro_baths_ruins/node_5a2_stair_landing": "Aim the existing Classic eye at the terrace return.",
}
# transitions to zones outside this level: plain hotspots (travel / era-change flows unchanged)
EXTERNAL = {"hotspot_5a1_transit_to_mansion", "hotspot_5a3_flashback_to_1907_parlor"}

LEGACY = {
    "zone_5a1_lands_end_terrace": {
        "spawn": (0, 0, 4.2),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_5a1_tide_table_plaque", (-2.4, 1.08, -7.25), 1.85, "clue", None),
            ("hotspot_5a1_rusted_valve_wheel", (-6.5, 0.35, -2.1), 1.9, "item", None),
            ("hotspot_5a1_terrace_discovery_dialogue", (-1.2, 1.15, -6.2), 2.2, "dialogue", None),
            ("hotspot_5a1_phone_nate_consultation", (1.4, 1.25, -2.6), 2.1, "dialogue", None),
            ("hotspot_lands_end_seal_rocks_overlook", (0, 1.25, -7.2), 2.2, "bark", None),
            ("hotspot_lands_end_coin_binoculars", (1.1, 1.38, -6.8), 1.75, "bark", None),
            ("hotspot_cliff_house_timeline_plaque", (5.8, 1.42, -2.2), 2, "bark", None),
            ("hotspot_lands_end_wayfarer_curb", (5.2, 1.1, 5.4), 2.3, "bark", None),
            ("hotspot_5a1_to_sutro_baths_stairs", (-5.5, 0.2, -8.4), 2.4, "transition", "zone_5a2_sutro_baths_ruins"),
            ("hotspot_5a1_transit_to_mansion", (6, 1, 6.2), 2.4, "transition", "zone_1a_parlor"),
        ],
        "cameras": [  # (nodeId, position, (pitch, yaw, roll))
            ("node_5a1_arrival_curb", (3.6, 1.68, 5.2), (0.000, 0.611, 0.0)),
            ("node_5a1_terrace_center", (0, 1.68, 0.8), (0.000, 0.000, 0.0)),
            ("node_5a1_seal_rocks_parapet", (-0.6, 1.68, -5.8), (-0.140, 0.000, 0.0)),
            ("node_5a1_cliff_house_facade", (4.8, 1.68, -1.6), (0.000, -1.571, 0.0)),
            ("node_5a1_cypress_culvert", (-5.8, 1.68, -1.2), (0.000, 1.571, 0.0)),
            ("node_5a1_sutro_stairhead", (-5.6, 1.45, -6.8), (0.000, 0.611, 0.0)),
        ],
    },
    "zone_5a2_sutro_baths_ruins": {
        "spawn": (-5.2, 0, 5.8),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_5a2_sutro_sluice_puzzle", (1.8, 1.05, -2.4), 2.3, "puzzle", None),
            ("hotspot_5a2_sutro_sluice_dialogue", (-1.8, 1.15, -5), 2.2, "dialogue", None),
            ("hotspot_5a2_seawall_surge_fail_dialogue", (-7.8, 0.95, -5.8), 2, "dialogue", None),
            ("hotspot_sutro_sluice_gate_4_stem", (5.4, 1.05, -5.2), 1.95, "bark", None),
            ("hotspot_sutro_west_seawall_weir", (-8, 1.1, -4.2), 2.1, "bark", None),
            ("hotspot_sutro_roman_tide_gauge", (-0.2, 0.95, -5.8), 1.9, "bark", None),
            ("hotspot_sutro_sea_cave_arch", (1.8, 1.25, -8.6), 2.2, "bark", None),
            ("hotspot_sutro_rusted_truss_stumps", (3.2, 1.2, 4.6), 2, "bark", None),
            ("hotspot_5a2_to_lands_end_terrace", (-5.2, 1.35, 6.6), 2.4, "transition", "zone_5a1_lands_end_terrace"),
            ("hotspot_5a2_to_basalt_sea_cave", (1.8, 0.85, -8.9), 2.4, "transition", "zone_5a3_basalt_sea_cave"),
        ],
        "cameras": [  # (nodeId, position, (pitch, yaw, roll))
            ("node_5a2_stair_landing", (-5.2, 1.65, 5.8), (0.000, 0.000, 0.0)),
            ("node_5a2_truss_promenade", (2.4, 1.65, 4.4), (0.000, 0.611, 0.0)),
            ("node_5a2_sluice_gate_1", (-5.4, 1.55, -0.8), (0.000, 0.000, 0.0)),
            ("node_5a2_west_seawall_weir", (-7.6, 1.55, -4.4), (0.000, 1.571, 0.0)),
            ("node_5a2_sluice_gate_2", (-1.8, 1.55, -3.4), (0.000, 0.000, 0.0)),
            ("node_5a2_sluice_gate_3", (1.8, 1.55, -1.2), (0.000, -0.611, 0.0)),
            ("node_5a2_sluice_gate_4", (5.4, 1.55, -3.6), (0.000, 0.000, 0.0)),
            ("node_5a2_cave_mouth_arch", (1.8, 1.5, -7.4), (-0.140, 0.000, 0.0)),
        ],
    },
    "zone_5a3_basalt_sea_cave": {
        "spawn": (0, 0, 7.2),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_5a3_ada_1907_diary", (-0.28, 1.16, -6.15), 1.85, "clue", None),
            ("hotspot_5a3_copper_stereoscope", (0.28, 1.18, -6.12), 1.85, "item", None),
            ("hotspot_5a3_sutro_sluice_drain_channel", (0, 0.2, 2.4), 2, "puzzle", None),
            ("hotspot_5a3_stereoscope_dialogue", (0, 1.22, -5.85), 2.1, "dialogue", None),
            ("hotspot_seacave_1896_benchmark", (2.45, 1.32, -2.6), 1.9, "bark", None),
            ("hotspot_seacave_copper_chest_latch", (0, 1.08, -6.2), 1.85, "bark", None),
            ("hotspot_seacave_collapsed_1907_stair", (2.35, 1.65, -4.8), 2, "bark", None),
            ("hotspot_seacave_west_surf_window", (-2.65, 1.4, -1.8), 2.1, "bark", None),
            ("hotspot_5a3_to_sutro_baths_ruins", (0, 0.85, 7.8), 2.3, "transition", "zone_5a2_sutro_baths_ruins"),
            ("hotspot_5a3_flashback_to_1907_parlor", (0, 1.35, -6.35), 2.1, "transition", "zone_5b1_1907_ocean_parlor"),
        ],
        "cameras": [  # (nodeId, position, (pitch, yaw, roll))
            ("node_5a3_cave_mouth_threshold", (0, 1.62, 6.8), (0.000, 0.000, 0.0)),
            ("node_5a3_tidal_channel_walkway", (0, 1.62, 1.4), (0.000, 0.000, 0.0)),
            ("node_5a3_west_surf_blowhole", (-2.1, 1.58, -1.8), (0.000, 1.571, 0.0)),
            ("node_5a3_benchmark_wall", (1.9, 1.58, -2.4), (0.000, -1.571, 0.0)),
            ("node_5a3_stereoscope_shelf", (0, 1.65, -4.8), (-0.140, 0.000, 0.0)),
        ],
    },

}


ERRORS, WARNINGS = [], []


def err(msg):
    ERRORS.append(msg)


def warn(msg):
    WARNINGS.append(msg)


def transform(origin, p):
    (ox, oy, oz), q = origin["position"], origin["yawQuarterTurns"]
    th = q * math.pi / 2
    x = p[0] * math.cos(th) + p[2] * math.sin(th)
    z = -p[0] * math.sin(th) + p[2] * math.cos(th)
    return (ox + x, oy + p[1], oz + z)


def in_box(p, b, eps=1e-4):
    return all(b["min"][k] - eps <= p[k] <= b["max"][k] + eps for k in range(3))


def zones_of(m, p):
    return [z["zoneId"] for z in m["zones"] for b in z["volumes"] if in_box(p, b)]


def rect_dist(s, x, z):
    dx = max(s["minXZ"][0] - x, 0.0, x - s["maxXZ"][0])
    dz = max(s["minXZ"][1] - z, 0.0, z - s["maxXZ"][1])
    return math.hypot(dx, dz)


def solid_xz_dist(c, x, z):
    dx = max(c["min"][0] - x, 0.0, x - c["max"][0])
    dz = max(c["min"][2] - z, 0.0, z - c["max"][2])
    return math.hypot(dx, dz)


def segment_crosses_box(start, end, box):
    entry, leave = 0.0, 1.0
    for a, b, lo, hi in zip(start, end, box["min"], box["max"]):
        delta = b - a
        if abs(delta) < 1e-9:
            if not lo <= a <= hi:
                return False
            continue
        near, far = sorted(((lo - a) / delta, (hi - a) / delta))
        entry, leave = max(entry, near), min(leave, far)
        if entry > leave:
            return False
    return True


def check_approaches(zones, hot_ovr, cam_ovr, static_solids):
    ruins = "zone_5a2_sutro_baths_ruins"
    cave = "zone_5a3_basalt_sea_cave"
    landing = cam_ovr.get((ruins, "node_5a2_stair_landing"))
    return_hotspot = hot_ovr.get("hotspot_5a2_to_lands_end_terrace")
    if landing is None or return_hotspot is None:
        err("B: missing Classic landing camera or terrace return override")
        return
    target = return_hotspot["position"]
    # GLB/Three camera forward is -Z. The exported neutral shot must centre the return marker.
    qx, qy, qz, qw = landing["quaternion"]
    forward = (-2 * (qx * qz + qy * qw), 2 * (qx * qw - qy * qz), 2 * (qx * qx + qy * qy) - 1)
    delta = [b - a for a, b in zip(landing["position"], target)]
    if sum(a * b for a, b in zip(forward, delta)) < 0.999 * math.hypot(*delta):
        err("B: Classic landing camera does not face the terrace return")
    probes = [("terrace return", landing["position"], target)]
    # The scene lane attaches these markerPosition points to its chest interactions.
    cave_origin = zones[cave]["origin"]
    for view, eye_local in (("Classic", (0, 1.65, -4.8)), ("Free-Roam", (0, 1.62, -4.8))):
        eye = transform(cave_origin, eye_local)
        for name, aim in (
            ("latch", (0, 1.15, -5.88)),
            ("chest dialogue", (0, 1.22, -5.86)),
            ("diary", (-0.18, 1.34, -5.92)),
            ("stereoscope", (0.18, 1.36, -5.90)),
            ("flashback", (0, 1.42, -5.84)),
        ):
            probes.append((f"{view} chest {name}", eye, transform(cave_origin, aim)))
    for name, start, end in probes:
        blockers = [box["id"] for box in static_solids if segment_crosses_box(start, end, box)]
        if blockers:
            err(f"B: {name} sight line crosses {blockers}")


def main():
    with open(MARKERS, encoding="utf-8") as fh:
        m = json.load(fh)
    zones = {z["zoneId"]: z for z in m["zones"]}
    sup = m["nav"]["supports"]
    solids = m["nav"]["solids"]
    door_solids = {d["solidId"] for d in m["doors"]}
    static_solids = [c for c in solids if c["id"] not in door_solids]
    hot_ovr = {h["hotspotId"]: h for h in m["hotspots"]}
    cam_ovr = {(c["zoneId"], c["nodeId"]): c for c in m["cameraNodes"]}
    support_zone = {}

    # ---------------------------------------------------------------- goal C: supports in exactly one zone
    for s in sup:
        if any(high <= low for low, high in zip(s["minXZ"], s["maxXZ"])):
            err(f"C: support {s['id']} has a degenerate footprint")
        c = ((s["minXZ"][0] + s["maxXZ"][0]) / 2, s["y"] + 0.01, (s["minXZ"][1] + s["maxXZ"][1]) / 2)
        zs = sorted(set(zones_of(m, c)))
        if len(zs) != 1:
            err(f"C: support {s['id']} centre lies in zones {zs} (need exactly one)")
        else:
            support_zone[s["id"]] = zs[0]

    # ---------------------------------------------------------------- goal B: hotspots
    n_h = n_c = 0
    door_hotspots = {d.get("transitionHotspotId") for d in m["doors"]}
    for zid, leg in LEGACY.items():
        if zid not in zones:
            err(f"B: zone {zid} not hosted")
            continue
        org = zones[zid]["origin"]
        for hid, pos, radius, kind, target in leg["hotspots"]:
            n_h += 1
            ov = hot_ovr.get(hid)
            if ov and ov["zoneId"] != zid:
                err(f"B: override for {hid} names zone {ov['zoneId']}, expected {zid}")
            p = tuple(ov["position"]) if ov else transform(org, pos)
            r = ov.get("interactionRadiusMeters", radius) if ov else radius
            if ov and kind != "transition" and hid not in ALLOWED_OVERRIDES:
                err(f"B: non-transition hotspot {hid} overridden without a documented reason")
            if kind == "transition" and target not in LEGACY:
                if hid not in EXTERNAL:
                    err(f"B: unexpected external transition {hid}")
                if hid in door_hotspots:
                    err(f"B: external transition {hid} must stay a plain hotspot, not a door")
                if zones_of(m, p) != [zid]:
                    err(f"B: external transition {hid} outside {zid} volumes")
            if zid not in zones_of(m, p):
                err(f"B: hotspot {hid} at {tuple(round(v, 2) for v in p)} is outside {zid} volumes")
            reach = [s for s in sup if support_zone.get(s["id"]) == zid and p[1] - 2.3 <= s["y"] <= p[1] + 0.3]
            best = min((rect_dist(s, p[0], p[2]) for s in reach), default=99.0)
            if best > r:
                err(f"B: hotspot {hid} is {best:.2f} m from any {zid} support (radius {r})")
            if kind == "transition" and target in LEGACY:
                same = hid in door_hotspots
                rev = any(d["fromZoneId"] in (zid, target) and d["toZoneId"] in (zid, target) and d["fromZoneId"] != d["toZoneId"]
                          for d in m["doors"])
                if not (same or rev):
                    err(f"B: transition {hid} ({zid} -> {target}) has no door")
    # ---------------------------------------------------------------- goal B: camera nodes
    for zid, leg in LEGACY.items():
        org = zones[zid]["origin"]
        for nid, pos, euler in leg["cameras"]:
            n_c += 1
            ov = cam_ovr.get((zid, nid))
            if ov and f"{zid}/{nid}" not in ALLOWED_OVERRIDES:
                err(f"B: camera {zid}/{nid} overridden without a documented reason")
            p = tuple(ov["position"]) if ov else transform(org, pos)
            if zid not in zones_of(m, p):
                err(f"B: camera {zid}/{nid} at {tuple(round(v, 2) for v in p)} outside its zone volumes")
            under = [s for s in sup if s["minXZ"][0] - 1e-4 <= p[0] <= s["maxXZ"][0] + 1e-4 and s["minXZ"][1] - 1e-4 <= p[2] <= s["maxXZ"][1] + 1e-4
                     and EYE_MIN <= p[1] - s["y"] <= EYE_MAX]
            if not under:
                err(f"B: camera {zid}/{nid} has no support 1.2-1.9 m below it")
                continue
            foot = max(s["y"] for s in under)
            for c in static_solids:
                if c["max"][1] > foot + 0.05 and c["min"][1] < foot + 1.6:
                    d = solid_xz_dist(c, p[0], p[2])
                    if d <= 1e-6:
                        err(f"B: camera {zid}/{nid} foot point is inside solid {c['id']}")
                    elif d < CAPSULE_R:
                        warn(f"camera {zid}/{nid} foot is {d:.2f} m from solid {c['id']} (< capsule radius {CAPSULE_R})")
    check_approaches(zones, hot_ovr, cam_ovr, static_solids)
    # ---------------------------------------------------------------- goal C: doors straddle their zones
    sol = {c["id"]: c for c in solids}
    for d in m["doors"]:
        c = sol[d["solidId"]]
        size = [c["max"][k] - c["min"][k] for k in range(3)]
        thin = 0 if size[0] < size[2] else 2
        mid = [(c["min"][k] + c["max"][k]) / 2 for k in range(3)]
        mid[1] = c["min"][1] + 0.3
        sides = set()
        for sg in (-1, 1):
            q = list(mid)
            q[thin] = (c["max"][thin] if sg > 0 else c["min"][thin]) + sg * 0.3
            sides.update(zones_of(m, q))
        want = {d["fromZoneId"], d["toZoneId"]}
        if sides != want:
            err(f"C: door {d['doorId']} sides are in {sorted(sides)}, expected {sorted(want)}")
    # ---------------------------------------------------------------- goal C: closed story doors gate every zone
    by = {s["id"]: s for s in sup}
    adj = {s["id"]: set() for s in sup}
    for a, b in m["nav"]["stepLinks"]:
        adj[a].add(b)
        adj[b].add(a)
    for i, a in enumerate(sup):
        for b in sup[i + 1:]:
            if abs(a["y"] - b["y"]) < 1e-6:
                ox = min(a["maxXZ"][0], b["maxXZ"][0]) - max(a["minXZ"][0], b["minXZ"][0])
                oz = min(a["maxXZ"][1], b["maxXZ"][1]) - max(a["minXZ"][1], b["minXZ"][1])
                if (ox > 1e-4 and oz > 1e-4) or (abs(ox) <= 1e-4 and oz >= 0.3) or (abs(oz) <= 1e-4 and ox >= 0.3):
                    adj[a["id"]].add(b["id"])
                    adj[b["id"]].add(a["id"])
    blocked = set()
    for d in m["doors"]:
        if d["fromZoneId"] == d["toZoneId"]:
            continue
        c = sol[d["solidId"]]
        for s in sup:
            ox = min(s["maxXZ"][0], c["max"][0]) - max(s["minXZ"][0], c["min"][0])
            oz = min(s["maxXZ"][1], c["max"][2]) - max(s["minXZ"][1], c["min"][2])
            if ox > 1e-3 and oz > 1e-3 and c["min"][1] - 0.05 <= s["y"] <= c["max"][1]:
                blocked.add(s["id"])
    for zid, z in zones.items():
        p = z["spawn"]["position"]
        start = [s["id"] for s in sup if s["minXZ"][0] - 1e-4 <= p[0] <= s["maxXZ"][0] + 1e-4 and s["minXZ"][1] - 1e-4 <= p[2] <= s["maxXZ"][1] + 1e-4
                 and abs(s["y"] - p[1]) < 1e-3]
        if not start:
            err(f"C: spawn of {zid} not on a support")
            continue
        seen, q = set(start), deque(start)
        while q:
            cur = q.popleft()
            for n in adj[cur]:
                if n not in seen and n not in blocked:
                    seen.add(n)
                    q.append(n)
        leaks = sorted({support_zone.get(s) for s in seen} - {zid})
        if leaks:
            err(f"C: with story doors closed, {zid} spawn reaches {leaks}")
    # ---------------------------------------------------------------- goal D: flights and spawns
    chains = {}
    for s in sup:
        mt = re.match(r"(.+)_tread_(\d+)$", s["id"])
        if mt:
            chains.setdefault(mt.group(1), []).append((int(mt.group(2)), s))
    n_treads = 0
    for name, treads in chains.items():
        treads.sort()
        n_treads += len(treads)
        for (k0, a), (k1, b2) in zip(treads, treads[1:]):
            if not (0 < b2["y"] - a["y"] <= 0.30 + 1e-6):
                err(f"D: stair {name} tread {k1} rises {b2['y'] - a['y']:.3f} m")
            if b2["id"] not in adj[a["id"]]:
                err(f"D: stair {name} tread {k1} not linked to tread {k0}")
        lo = [n for n in adj[treads[0][1]["id"]] if by[n]["y"] < treads[0][1]["y"] and "_tread_" not in n]
        hi = [n for n in adj[treads[-1][1]["id"]] if abs(by[n]["y"] - treads[-1][1]["y"]) < 1e-6 and "_tread_" not in n]
        if not lo or not hi:
            err(f"D: stair {name} does not join a lower floor ({lo}) to an upper one ({hi})")
    for zid, z in zones.items():
        p = z["spawn"]["position"]
        on = [s["id"] for s in sup if s["minXZ"][0] - 1e-4 <= p[0] <= s["maxXZ"][0] + 1e-4 and s["minXZ"][1] - 1e-4 <= p[2] <= s["maxXZ"][1] + 1e-4
              and abs(s["y"] - p[1]) < 1e-3]
        if not on or any(support_zone.get(i) != zid for i in on):
            err(f"D: spawn of {zid} is not on a support of its own zone ({on})")
    print(f"validate: {len(chains)} flights, {n_treads} treads, max rise 0.30 m")
    # ---------------------------------------------------------------- goal D10: walkable area, and every support reachable
    area = sum((s["maxXZ"][0] - s["minXZ"][0]) * (s["maxXZ"][1] - s["minXZ"][1]) for s in sup)
    print(f"validate: walkable area {area:,.0f} m2 over {len(sup)} supports (target {AREA_TARGET:,} m2; before the L5a look slice 4,130 m2)")
    if area < AREA_TARGET:
        err(f"D10: walkable area {area:.0f} m2 is under {AREA_TARGET} m2")
    spawn1 = zones["zone_5a1_lands_end_terrace"]["spawn"]["position"]
    start = [s["id"] for s in sup if s["minXZ"][0] - 1e-4 <= spawn1[0] <= s["maxXZ"][0] + 1e-4 and s["minXZ"][1] - 1e-4 <= spawn1[2] <= s["maxXZ"][1] + 1e-4
             and abs(s["y"] - spawn1[1]) < 1e-3]
    seen, q = set(start), deque(start)
    while q:
        cur = q.popleft()
        for n in adj[cur]:
            if n not in seen:
                seen.add(n)
                q.append(n)
    lost = sorted(set(by) - seen)
    if lost:
        err(f"D10: supports not reachable from the terrace spawn with every door open: {lost[:12]}")
    # ---------------------------------------------------------------- report
    for w in WARNINGS:
        print("validate WARN:", w)
    for e in ERRORS:
        print("validate FAIL:", e, file=sys.stderr)
    print(f"validate: {n_h} legacy hotspots, {n_c} camera nodes, {len(m['hotspots'])} hotspot overrides, "
          f"{len(m['cameraNodes'])} camera overrides, {len(m['doors'])} doors, {len(sup)} supports")
    if ERRORS:
        print(f"validate: {len(ERRORS)} failure(s)", file=sys.stderr)
        return 1
    print("validate: level_5a_lands_end OK (goals B, C and D)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
