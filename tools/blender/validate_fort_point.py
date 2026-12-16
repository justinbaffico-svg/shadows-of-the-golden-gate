#!/usr/bin/env python3
"""Validate level_4_fort_point against the legacy zone staging (no Blender needed).

    python3 tools/blender/validate_fort_point.py

Goal B (P4 legacy staging): every legacy hotspot and camera node of the four Fort Point zones,
transformed by its zone origin (translation + quarter-turn yaw) or replaced by a marker override,
must lie inside that zone's volumes; hotspots must be within interaction reach of a walkable
support of their zone; camera nodes need a support under them at eye height (1.2 - 1.9 m) whose
foot point is not inside a solid (and, as a warning, has 0.25 m capsule clearance). Every legacy
transition between two hosted zones must be carried by a door; the transit hotspot to the Presidio
must sit by the trail gate on the approach plaza.
Story geometry: each story node sits in its chunk on every tier, the roof gun's two solids cover
both of its poses, and the courtyard shot-pile anchor is not buried.
Goal C: every support lies inside exactly one zone's volumes; each door's two sides are its from/to
zones; with every story door closed, a flood fill over supports from each zone's spawn never
leaves that zone. Extra Fort Point checks: every stair tread rises <= 0.30 m, every spawn stands on
a support of its own zone, and the counterscarp door carries the gated 4A -> 4D transition.

The legacy tables below were extracted from src/scenes/loc4_fort_point/zone_4*.tsx (2026-11-14).
"""

import json
import math
import os
import sys
from collections import deque

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
MARKERS = os.path.join(ROOT, "src", "levels", "data", "level_4_fort_point.markers.json")
EYE_MIN, EYE_MAX = 1.2, 1.9
CAPSULE_R = 0.25
GATE = (0.6, 1.4, 28.7)  # three.js position of the Presidio trail gate (Blender (0.6, -28.7, 1.4))
GATE_RADIUS = 2.5
# overrides that are allowed for non-transition legacy anchors, with the reason (mirrored in the hand-off note)
ALLOWED_OVERRIDES = {
    "hotspot_4a_overhead_bridge_arch": "legacy anchor 4.2 m up is beyond the 2.5 m eye-correction reach; lowered to 2.25 m, same spot under the arch",
    "hotspot_4d_puzzle_counterscarp_trunnion_latch": "the latch is on the ashlar's bronze trunnion, which is now at the courtyard end of a 30 m gallery",
    "zone_4a_fort_courtyard/node_4a_spiral_granite_stair": "the stair is a corner tower now; the node faces its courtyard doorway",
    "zone_4d_counterscarp_gallery/node_4d_ashlar_pivot_threshold": "the legacy node stood 25 m from the ashlar it is named after; now just inside it",
}

LEGACY = {
    "zone_4a_fort_courtyard": {
        "spawn": (0, 0, 9.5),
        "hotspots": [
            ("hotspot_4a_dialogue_courtyard_survey", (-1.8, 1.4, -3.2), 2.4, "dialogue", None),
            ("hotspot_4a_dialogue_phone_ordnance_trivia", (2.2, 1.5, 6.4), 2.2, "dialogue", None),
            ("hotspot_4a_item_wooden_elevation_quoins", (-7.2, 1.2, -2.4), 2.1, "item", None),
            ("hotspot_4a_puzzle_columbiad_boresight_target", (-5.6, 1.25, -10.5), 2.1, "puzzle", None),
            ("hotspot_4a_oak_sally_port", (0, 1.6, 12.2), 2.5, "bark", None),
            ("hotspot_4a_cannonball_pyramid", (4.8, 0.9, -2.5), 2.3, "bark", None),
            ("hotspot_4a_overhead_bridge_arch", (0, 4.2, -5), 3.5, "bark", None),
            ("hotspot_4a_transition_to_4b_powder_magazine", (-7.8, 1.6, -4.8), 2.2, "transition", "zone_4b_powder_magazine"),
            ("hotspot_4a_transition_to_4c_barbette_roof", (-8.6, 2.4, -6.4), 2.3, "transition", "zone_4c_barbette_roof"),
            ("hotspot_4a_transition_to_4d_counterscarp_gallery", (-5.6, 1.1, -10.8), 2.2, "transition", "zone_4d_counterscarp_gallery"),
            ("hotspot_4a_transition_to_2a_presidio_trail", (0, 1.5, 14.2), 2.6, "transition", "zone_2a_military_archive"),
        ],
        "cameras": [
            ("node_4a_sally_port_entry", (0, 1.7, 11)),
            ("node_4a_courtyard_center", (0, 1.7, 2)),
            ("node_4a_west_casemate_arcade", (-6.8, 1.7, 1.2)),
            ("node_4a_east_cannonball_battery", (5.4, 1.7, 1)),
            ("node_4a_bridge_arch_look_up", (0.6, 1.7, -3.6)),
            ("node_4a_spiral_granite_stair", (-6.4, 1.7, -4.6)),
            ("node_4a_counterscarp_ashlar_wall", (-4.2, 1.7, -8.2)),
        ],
    },
    "zone_4b_powder_magazine": {
        "spawn": (0, 0, 5.2),
        "hotspots": [
            ("hotspot_4b_dialogue_magazine_ambush", (0, 1.5, -2.1), 2.3, "dialogue", None),
            ("hotspot_4b_dialogue_second_chance_clatter", (0.8, 1.4, -2.5), 2, "dialogue", None),
            ("hotspot_4b_item_civil_war_ramrod_hook_kit", (-2.85, 1.05, -4.9), 2.1, "item", None),
            ("hotspot_4b_item_wooden_elevation_quoins", (2.8, 1.1, 1.8), 2.1, "item", None),
            ("hotspot_4b_puzzle_magazine_escape", (0, 2.2, -2.4), 2.4, "puzzle", None),
            ("hotspot_4b_saltpetre_brickwork", (4.6, 1.8, -2.8), 2.3, "bark", None),
            ("hotspot_4b_copper_powder_bench", (-2.9, 1.05, -5.1), 2.2, "bark", None),
            ("hotspot_4b_iron_munition_grate", (0, 1.55, -2.4), 2.3, "bark", None),
            ("hotspot_4b_transition_to_4a_fort_courtyard", (-6.4, 1.5, 5.6), 2.3, "transition", "zone_4a_fort_courtyard"),
            ("hotspot_4b_transition_to_4c_barbette_roof", (-6.4, 2.2, 4.2), 2.3, "transition", "zone_4c_barbette_roof"),
        ],
        "cameras": [
            ("node_4b_casemate_tier2_gallery", (0, 1.68, 5.2)),
            ("node_4b_spiral_stair_landing", (-5.4, 1.68, 3.6)),
            ("node_4b_magazine_iron_grate", (0, 1.68, -0.6)),
            ("node_4b_copper_ordnance_bench", (-2.4, 1.68, -4.2)),
            ("node_4b_ventilation_embrasure", (0, 1.68, -3.8)),
            ("node_4b_saltpetre_barrel_vault", (3.2, 1.68, -1.2)),
        ],
    },
    "zone_4c_barbette_roof": {
        "spawn": (0, 0, 5.8),
        "hotspots": [
            ("hotspot_4c_dialogue_barbette_gun_tier", (-1.4, 1.5, -1.8), 2.4, "dialogue", None),
            ("hotspot_4c_puzzle_foghorn_rangefinder", (-6.1, 1.35, -5.4), 2.3, "puzzle", None),
            ("hotspot_4c_puzzle_columbiad_cannon_sight", (0, 1.45, -1.9), 2.4, "puzzle", None),
            ("hotspot_4c_clue_foghorn_triangulation_bearing", (0, 1.65, -1.55), 2.2, "clue", None),
            ("hotspot_4c_ten_inch_columbiad", (0, 1.38, -2.4), 2.5, "bark", None),
            ("hotspot_4c_iron_traverse_arc", (2.8, 0.25, -2.6), 2.3, "bark", None),
            ("hotspot_4c_transition_to_4a_fort_courtyard", (-7.2, 1.4, 4.8), 2.3, "transition", "zone_4a_fort_courtyard"),
            ("hotspot_4c_transition_to_4b_powder_magazine", (-7.2, 1.1, 3.8), 2.3, "transition", "zone_4b_powder_magazine"),
        ],
        "cameras": [
            ("node_4c_barbette_stair_head", (-5.8, 1.7, 5.2)),
            ("node_4c_courtyard_parapet_lookdown", (0, 1.7, 5.6)),
            ("node_4c_columbiad_breech_sight", (0.4, 1.7, 0.4)),
            ("node_4c_traverse_rail_arc", (3.6, 1.7, -1.2)),
            ("node_4c_foghorn_parapet_west", (-5.2, 1.7, -3.8)),
            ("node_4c_bridge_belly_truss_view", (4.8, 1.7, 3.2)),
            ("node_4c_north_strait_overlook", (0, 1.7, -5.8)),
        ],
    },
    "zone_4d_counterscarp_gallery": {
        "spawn": (0, 0, 5.2),
        "hotspots": [
            ("hotspot_4d_dialogue_counterscarp_discovery", (0, 1.35, -5.1), 2.2, "dialogue", None),
            ("hotspot_4d_item_artifact_bastion_ring", (0, 1.22, -5.5), 2.1, "item", None),
            ("hotspot_4d_clue_bastion_ring_tidal_coordinates", (0.25, 1.25, -5.45), 2.1, "clue", None),
            ("hotspot_4d_puzzle_counterscarp_trunnion_latch", (-1.6, 1.3, 6.1), 2, "puzzle", None),
            ("hotspot_4d_harbor_mine_conduit", (1.75, 1.35, -1.7), 2.2, "bark", None),
            ("hotspot_4d_triad_ring_pedestal", (0, 1.28, -5.5), 2.2, "bark", None),
            ("hotspot_4d_transition_to_4a_fort_courtyard", (0, 1.4, 6.6), 2.3, "transition", "zone_4a_fort_courtyard"),
        ],
        "cameras": [
            ("node_4d_ashlar_pivot_threshold", (0, 1.65, 5.2)),
            ("node_4d_gallery_north_passage", (0, 1.65, 1.2)),
            ("node_4d_loophole_embrasure_bay", (-1.2, 1.65, -0.8)),
            ("node_4d_harbor_mine_junction", (0.8, 1.65, -1.8)),
            ("node_4d_bastion_ring_reliquary", (0, 1.65, -3.4)),
        ],
    },

}


ERRORS, WARNINGS = [], []

# Story nodes the runtime shows and hides: glb node -> the chunk that must carry it.
STORY_NODES = {
    "FortColumbiadStowed": "gun",
    "FortColumbiadSighted": "gun",
    "FortMagazineRigKit": "hall",
    "FortDropBarScuffs": "hall",
}
ROOF_PIVOT = (1.0, 10.8, -20.3)          # three.js, the 10-inch Columbiad's pintle
GUN_POSES = (60.0, 48.0)                 # stowed (300 deg) and sighted (312 deg), ccw from north
PYRAMID_ANCHOR = (4.8, 0.25, -1.56)      # south-face ball of the courtyard shot pile


def check_story_geometry(m, solids):
    """The story nodes, the two-pose gun solids and the shot-pile anchor (no Blender needed)."""
    chunks = {c["chunkId"]: c for c in m["chunks"]}
    for node, chunk_id in STORY_NODES.items():
        owners = [c for c, entry in chunks.items() if node in entry["nodes"]]
        if owners != [chunk_id]:
            err(f"story: node {node} is in chunks {owners}, expected ['{chunk_id}']")
        if node in m["tierNodes"]["laptopOnly"] + m["tierNodes"]["ultraOnly"]:
            err(f"story: node {node} must draw on every tier (it carries a hotspot or a story beat)")
    if chunks.get("gun", {}).get("visibleFromZones") != ["zone_4c_barbette_roof"]:
        err("story: chunk gun must be visible from zone_4c_barbette_roof only")
    by = {c["id"]: c for c in solids}
    for facing in GUN_POSES:
        a = math.radians(facing)
        for part, (x0, x1, y0, y1, top) in {"carriage": (-0.55, 0.55, -1.5, 0.9, 1.2), "barrel": (-0.45, 0.45, 0.9, 2.55, 2.2)}.items():
            solid = by.get(f"columbiad_roof_c_{part}")
            if solid is None:
                err(f"story: solid columbiad_roof_c_{part} is missing")
                continue
            for x in (x0, x1):
                for y in (y0, y1):
                    bx, by_ = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)   # Blender offsets
                    p = (ROOF_PIVOT[0] + bx, ROOF_PIVOT[1] + top / 2, ROOF_PIVOT[2] - by_)
                    if not in_box(p, solid, 1e-3):
                        err(f"story: columbiad_roof_c_{part} does not cover the {facing:.0f} degree pose at {p}")
    for c in solids:
        if in_box(PYRAMID_ANCHOR, c, 0.0):
            err(f"story: the shot-pile anchor {PYRAMID_ANCHOR} is buried in solid {c['id']}")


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
                if math.dist(p, GATE) > GATE_RADIUS:
                    err(f"B: transit hotspot {hid} at {p} is not by the Presidio trail gate")
                if zones_of(m, p) != [zid]:
                    err(f"B: transit hotspot {hid} outside {zid} volumes")
                continue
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

    # ---------------------------------------------------------------- Fort Point extras
    for a, b in m["nav"]["stepLinks"]:
        sa = next(s for s in sup if s["id"] == a)
        sb = next(s for s in sup if s["id"] == b)
        if abs(sa["y"] - sb["y"]) > 0.30 + 1e-6:
            err(f"stair: link {a}-{b} rises {abs(sa['y'] - sb['y']):.3f} m")
    for zid, z in zones.items():
        p = z["spawn"]["position"]
        on = [s for s in sup if s["minXZ"][0] - 1e-4 <= p[0] <= s["maxXZ"][0] + 1e-4 and s["minXZ"][1] - 1e-4 <= p[2] <= s["maxXZ"][1] + 1e-4
              and abs(s["y"] - p[1]) < 1e-3]
        if not any(support_zone.get(s["id"]) == zid for s in on):
            err(f"spawn of {zid} does not stand on a support of its own zone")
    ashlar = [d for d in m["doors"] if d.get("transitionHotspotId") == "hotspot_4a_transition_to_4d_counterscarp_gallery"]
    if len(ashlar) != 1 or ashlar[0]["fromZoneId"] != "zone_4a_fort_courtyard" or ashlar[0]["toZoneId"] != "zone_4d_counterscarp_gallery":
        err("the counterscarp ashlar door must carry the gated 4A -> 4D transition")
    check_story_geometry(m, static_solids)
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
    print("validate: level_4_fort_point OK (goals B and C)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
