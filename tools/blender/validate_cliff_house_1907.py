#!/usr/bin/env python3
"""Validate level_5b_cliff_house_1907 against the legacy zone staging (no Blender needed).

    python3 tools/blender/validate_cliff_house_1907.py

Goal B (P4 legacy staging): every legacy hotspot and camera node of the three 1907 zones, transformed by
its zone origin (translation + quarter-turn yaw) or replaced by a marker override, must lie inside that
zone's volumes; hotspots must be within interaction reach of a walkable support of their zone; camera
nodes need a support under them at eye height (1.2 - 1.9 m) whose foot point is not inside a solid (and,
as a warning, has 0.25 m capsule clearance). Every legacy transition between two hosted zones must be
carried by a door; the return to 2026 (a scripted era change, not a walk) stays where the legacy scene
put it, just inside the parlor by the vestibule.
Goal C: every support lies inside exactly one zone's volumes; each door's two sides are its from/to
zones; with every story door closed, a flood fill over supports from each zone's spawn never leaves
that zone; every spawn stands on a support of its own zone.
Goal D (clue story nodes): the eleven `Cliff1907*` glb nodes exist, sit in their chunk on every tier,
draw with exactly one material (one draw call each) and enclose their authored zone-local anchor.

The legacy tables below were extracted from src/scenes/loc5_cliff_house/zone_5b*.tsx (2026-11-15).
"""

import json
import math
import os
import struct
import sys
from collections import deque

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
MARKERS = os.path.join(ROOT, "src", "levels", "data", "level_5b_cliff_house_1907.markers.json")
GLB = os.path.join(ROOT, "public", "assets", "levels", "level_5b_cliff_house_1907.glb")
Z1, Z2, Z3 = "zone_5b1_1907_ocean_parlor", "zone_5b2_1907_camera_obscura", "zone_5b3_1907_edison_dynamo"
# goal D: node name -> (chunk, zone, zone-local anchor the node's bounds must enclose)
STORY_NODES = {
    "Cliff1907BrushBox": ("main", Z1, (-5.9, 0.93, -1.2)),
    "Cliff1907OracleAlcoveTag": ("main", Z1, (4.95, 1.45, -2.81)),
    "Cliff1907ObscuraBlurred": ("turret", Z2, (0.0, 1.004, 0.0)),
    "Cliff1907ObscuraSharp": ("turret", Z2, (0.0, 1.013, 0.0)),
    "Cliff1907NicheDoorClosed": ("turret", Z2, (0.0, 1.35, -1.43)),
    "Cliff1907NicheDoorOpen": ("turret", Z2, (0.0, 1.35, -1.43)),
    "Cliff1907LensCarrierStalled": ("cellar", Z3, (5.05, 2.20, -2.70)),
    "Cliff1907LensCarrierArrived": ("cellar", Z3, (4.5, 1.40, -2.70)),
    "Cliff1907LensCarrierEmpty": ("cellar", Z3, (4.5, 1.40, -2.70)),
    "Cliff1907SwitchOpen": ("cellar", Z3, (0.35, 1.35, -5.50)),
    "Cliff1907SwitchClosed": ("cellar", Z3, (0.35, 1.35, -5.50)),
}
EYE_MIN, EYE_MAX = 1.2, 1.9
CAPSULE_R = 0.25
# three.js position of the era exit (the 2026 return is the stereoscope beat; legacy spot kept)
TRANSIT_ANCHORS = {
    "zone_5b1_1907_ocean_parlor": (0.0, 18.0, 6.2),
}
TRANSIT_RADIUS = 0.5
# overrides allowed for non-transition legacy anchors, with the reason (mirrored in the level notes)
ALLOWED_OVERRIDES = {}

LEGACY = {
    "zone_5b1_1907_ocean_parlor": {
        "spawn": (0, 0, 5.2),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_5b1_oracle_cam_ratios_clue", (5.9, 0.72, -3.85), 1.9, "clue", None),
            ("hotspot_5b1_commutator_brush_set_item", (-5.1, 0.95, -0.6), 1.95, "item", None),
            ("hotspot_5b1_oracle_1907_escapement", (5.9, 1.35, -3.9), 2, "puzzle", None),
            ("hotspot_5b1_parlor_arrival_dialogue", (-3.8, 1.15, -0.4), 2.3, "dialogue", None),
            ("hotspot_5b1_oracle_ring_hide_dialogue", (5.4, 1.25, -3.6), 2.2, "dialogue", None),
            ("hotspot_1907_west_veranda_shutters", (-0.4, 1.45, -6.4), 2.1, "bark", None),
            ("hotspot_1907_hybrid_gasolier", (0, 1.85, -0.2), 2.4, "bark", None),
            ("hotspot_1907_drafting_trestle", (-4.6, 1.05, -0.8), 2, "bark", None),
            ("hotspot_1907_brass_ncr_register", (-0.4, 1.18, 2.8), 1.9, "bark", None),
            ("hotspot_1907_dray_wagon_tags", (6.2, 0.95, 2.6), 2, "bark", None),
            ("hotspot_1907_golden_gate_oracle", (5.9, 1.45, -3.95), 2, "bark", None),
            ("hotspot_5b1_to_camera_obscura_stair", (-6.8, 1.1, -5.8), 2.3, "transition", "zone_5b2_1907_camera_obscura"),
            ("hotspot_5b1_to_edison_dynamo_stair", (6.8, 1, -5.8), 2.3, "transition", "zone_5b3_1907_edison_dynamo"),
            ("hotspot_5b1_return_to_2026_seacave", (0, 1, 6.2), 2.3, "transition", "zone_5a3_basalt_sea_cave"),
        ],
        "cameras": [  # (nodeId, position)
            ("node_5b1_parlor_entry", (0, 1.65, 4.8)),
            ("node_5b1_grand_gasolier_center", (0, 1.65, 0.2)),
            ("node_5b1_storm_bay_windows", (0, 1.65, -4.8)),
            ("node_5b1_drafting_scaffolding", (-4.6, 1.65, -0.8)),
            ("node_5b1_turret_spiral_stair", (-6.2, 1.65, -4.6)),
            ("node_5b1_arcade_promenade", (4.4, 1.65, 0.8)),
            ("node_5b1_oracle_alcove", (4.8, 1.65, -3.4)),
        ],
    },
    "zone_5b2_1907_camera_obscura": {
        "spawn": (0, 0, 3.8),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_5b2_cutter_semaphore_clue", (0, 0.98, 0), 2.1, "clue", None),
            ("hotspot_5b2_sea_cliff_ring_item", (0, 1.35, -1.48), 1.95, "item", None),
            ("hotspot_5b2_camera_obscura_puzzle", (1.35, 1.25, -0.2), 2.2, "puzzle", None),
            ("hotspot_5b2_pneumatic_hoist_receiver", (3, 1.2, 1.9), 2, "puzzle", None),
            ("hotspot_5b2_camera_obscura_dialogue", (0.4, 1.15, 1.65), 2.2, "dialogue", None),
            ("hotspot_1907_concave_projection_table", (-0.2, 0.95, 1.35), 2, "bark", None),
            ("hotspot_1907_turret_mirror_crank", (1.45, 1.32, -0.35), 1.9, "bark", None),
            ("hotspot_1907_projected_cutter_horizon", (0, 1.02, -0.25), 2.1, "bark", None),
            ("hotspot_1907_periscope_ring_niche", (0, 1.38, -1.52), 1.9, "bark", None),
            ("hotspot_1907_turret_blackout_shutter", (-3.8, 1.55, -0.4), 2.1, "bark", None),
            ("hotspot_1907_ada_engineering_ledger", (2.75, 1.08, 1.85), 1.95, "bark", None),
            ("hotspot_5b2_to_ocean_parlor_stair", (0, 0.85, 4.35), 2.2, "transition", "zone_5b1_1907_ocean_parlor"),
        ],
        "cameras": [  # (nodeId, position)
            ("node_5b2_turret_stair_landing", (0, 1.65, 3.8)),
            ("node_5b2_projection_table_south", (0, 1.65, 2.05)),
            ("node_5b2_periscope_crank_station", (2.1, 1.65, -0.4)),
            ("node_5b2_pneumatic_receiver_desk", (2.6, 1.65, 2.1)),
            ("node_5b2_west_shutter_walk", (-2.4, 1.65, -0.2)),
            ("node_5b2_north_azimuth_niche", (0, 1.65, -2.35)),
        ],
    },
    "zone_5b3_1907_edison_dynamo": {
        "spawn": (0, 0, 4.8),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_5b3_meniscus_lens_item", (4.4, 1.15, -2.8), 2, "item", None),
            ("hotspot_5b3_edison_dynamo_puzzle", (0, 1.35, -5.1), 2.3, "puzzle", None),
            ("hotspot_5b3_edison_dynamo_dialogue", (1.6, 1.15, 0.6), 2.2, "dialogue", None),
            ("hotspot_1907_dynamo_b_commutator", (2.8, 1.05, 0.95), 2, "bark", None),
            ("hotspot_1907_marble_weston_gauges", (-0.6, 1.75, -5.2), 2, "bark", None),
            ("hotspot_1907_pneumatic_lens_hoist", (4.5, 1.25, -2.6), 2, "bark", None),
            ("hotspot_1907_apprentice_chalk_slate", (-3.2, 1.25, -4.8), 1.95, "bark", None),
            ("hotspot_1907_centrifugal_governor", (-2.8, 1.45, 0.6), 2, "bark", None),
            ("hotspot_1907_emergency_seacave_stair", (-5.6, 1.15, -3.4), 2.1, "bark", None),
            ("hotspot_5b3_to_ocean_parlor_stair", (0, 0.85, 5.4), 2.3, "transition", "zone_5b1_1907_ocean_parlor"),
        ],
        "cameras": [  # (nodeId, position)
            ("node_5b3_dynamo_gallery_entry", (0, 1.65, 4.8)),
            ("node_5b3_dynamo_center_aisle", (0, 1.65, 0.4)),
            ("node_5b3_marble_switchboard", (0, 1.65, -3.8)),
            ("node_5b3_dynamo_a_governor", (-2.8, 1.65, 2.2)),
            ("node_5b3_dynamo_b_commutator", (2.8, 1.65, 2.2)),
            ("node_5b3_pneumatic_hoist_bay", (3.8, 1.65, -2.6)),
            ("node_5b3_seacave_escape_door", (-4.2, 1.65, -3.2)),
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


def story_nodes(m):
    """Goal D, read from the glb's JSON chunk (highlight nodes keep float positions with accessor bounds)."""
    with open(GLB, "rb") as fh:
        data = fh.read()
    gltf = json.loads(data[20:20 + struct.unpack_from("<I", data, 12)[0]])
    nodes = {n.get("name"): n for n in gltf["nodes"]}
    zones = {z["zoneId"]: z for z in m["zones"]}
    chunk_of = {n: c["chunkId"] for c in m["chunks"] for n in c["nodes"]}
    tiered = set(m["tierNodes"]["laptopOnly"]) | set(m["tierNodes"]["ultraOnly"])
    extra = sorted(n for n in nodes if n and n.startswith("Cliff1907") and n not in STORY_NODES)
    if extra:
        err(f"D: unlisted story nodes {extra}")
    for name, (chunk, zid, anchor) in STORY_NODES.items():
        node = nodes.get(name)
        if node is None or "mesh" not in node:
            err(f"D: story node {name} missing from the glb")
            continue
        if chunk_of.get(name) != chunk:
            err(f"D: {name} is in chunk {chunk_of.get(name)}, expected {chunk}")
        if name in tiered:
            err(f"D: {name} must exist on every tier")
        prims = gltf["meshes"][node["mesh"]]["primitives"]
        if len(prims) != 1:
            err(f"D: {name} has {len(prims)} materials (one draw each)")
        t = node.get("translation", (0.0, 0.0, 0.0))
        sc = node.get("scale", (1.0, 1.0, 1.0))
        acc = [gltf["accessors"][p["attributes"]["POSITION"]] for p in prims]
        lo = [min(a["min"][k] for a in acc) * sc[k] + t[k] for k in range(3)]
        hi = [max(a["max"][k] for a in acc) * sc[k] + t[k] for k in range(3)]
        p = transform(zones[zid]["origin"], anchor)
        if not all(lo[k] - 0.02 <= p[k] <= hi[k] + 0.02 for k in range(3)):
            err(f"D: {name} bounds {[round(v, 2) for v in lo]}..{[round(v, 2) for v in hi]} miss its anchor "
                f"{[round(v, 2) for v in p]}")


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
        c = ((s["minXZ"][0] + s["maxXZ"][0]) / 2, s["y"] + 0.01, (s["minXZ"][1] + s["maxXZ"][1]) / 2)
        zs = sorted(set(zones_of(m, c)))
        if len(zs) != 1:
            err(f"C: support {s['id']} centre lies in zones {zs} (need exactly one)")
        else:
            support_zone[s["id"]] = zs[0]
        # the whole rectangle must be inside one zone's volumes too (zone tracking follows the feet)
        for (x, z) in ((s["minXZ"][0] + 0.01, s["minXZ"][1] + 0.01), (s["maxXZ"][0] - 0.01, s["maxXZ"][1] - 0.01),
                       (s["minXZ"][0] + 0.01, s["maxXZ"][1] - 0.01), (s["maxXZ"][0] - 0.01, s["minXZ"][1] + 0.01)):
            zc = sorted(set(zones_of(m, (x, s["y"] + 0.01, z))))
            if len(zs) == 1 and zc != zs:
                err(f"C: support {s['id']} corner ({x:.2f}, {z:.2f}) lies in {zc}, its centre in {zs}")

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
            if zid not in zones_of(m, p):
                err(f"B: hotspot {hid} at {tuple(round(v, 2) for v in p)} is outside {zid} volumes")
            reach = [s for s in sup if support_zone.get(s["id"]) == zid and p[1] - 2.3 <= s["y"] <= p[1] + 0.3]
            best = min((rect_dist(s, p[0], p[2]) for s in reach), default=99.0)
            if best > r:
                err(f"B: hotspot {hid} is {best:.2f} m from any {zid} support (radius {r})")
            if kind == "transition" and target not in LEGACY:
                anchor = TRANSIT_ANCHORS.get(zid)
                if anchor is None or math.dist(p, anchor) > TRANSIT_RADIUS:
                    err(f"B: transit hotspot {hid} at {tuple(round(v, 2) for v in p)} is not at its diegetic exit")
                continue
            if kind == "transition" and target in LEGACY:
                same = hid in door_hotspots
                rev = any(d["fromZoneId"] in (zid, target) and d["toZoneId"] in (zid, target) and d["fromZoneId"] != d["toZoneId"]
                          for d in m["doors"])
                if not (same or rev):
                    err(f"B: transition {hid} ({zid} -> {target}) has no door")
                # a door-carried transition sits within 1.5 m of its door, on its own side
                for d in m["doors"]:
                    if {d["fromZoneId"], d["toZoneId"]} == {zid, target}:
                        c = next(x for x in solids if x["id"] == d["solidId"])
                        if solid_xz_dist(c, p[0], p[2]) > 1.5:
                            err(f"B: transition {hid} is {solid_xz_dist(c, p[0], p[2]):.2f} m from door {d['doorId']}")
    # ---------------------------------------------------------------- goal B: camera nodes
    for zid, leg in LEGACY.items():
        org = zones[zid]["origin"]
        for nid, pos in leg["cameras"]:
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
        if any(support_zone.get(s) != zid for s in start):
            err(f"C: spawn of {zid} stands on a support of another zone")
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
    story_nodes(m)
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
    print(f"validate: level_5b_cliff_house_1907 OK (goals B, C and D: {len(STORY_NODES)} story nodes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
