#!/usr/bin/env python3
"""Validate level_2_presidio against the legacy zone staging (no Blender needed).

    python3 tools/blender/validate_presidio.py

Goal B (P4 legacy staging): every legacy hotspot and camera node of the three Presidio zones,
transformed by its zone origin (translation + quarter-turn yaw) or replaced by a marker override,
must lie inside that zone's volumes; hotspots must be within interaction reach of a walkable support
of their zone; camera nodes need a support under them at eye height (1.2 - 1.9 m) whose foot point
is not inside a solid (and, as a warning, has 0.25 m capsule clearance). Every legacy transition
between two hosted zones must be carried by a door; transit hotspots to other levels must sit at
their diegetic exit (the post shuttle stop for 2a, the chained coastal trailhead for 2b).
Goal C: every support lies inside exactly one zone's volumes; each door's two sides are its from/to
zones; with every story door closed, a flood fill over supports from each zone's spawn never leaves
that zone; every spawn stands on a support of its own zone.

The legacy tables below were extracted from src/scenes/loc2_presidio/zone_2*.tsx (2026-11-14).
"""

import json
import math
import os
import sys
from collections import deque

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
MARKERS = os.path.join(ROOT, "src", "levels", "data", "level_2_presidio.markers.json")
EYE_MIN, EYE_MAX = 1.2, 1.9
CAPSULE_R = 0.25
# three.js positions of the diegetic exits that carry the transit links to other levels
TRANSIT_ANCHORS = {
    "zone_2a_military_archive": (6.0, 12.02, 70.9),    # post shuttle stop (Blender (6.0, -70.9, 12.02))
    "zone_2b_battery_overlook": (-5.15, 14.7, -3.5),   # chained coastal-trail gate (Blender (-5.15, 3.5, 14.7))
}
TRANSIT_RADIUS = 2.5
# overrides allowed for non-transition legacy anchors, with the reason (mirrored in the level notes)
ALLOWED_OVERRIDES = {
    "hotspot_2c_item_crissy_field_ordnance_ledger_key": "legacy spot floats in the middle of the blast doorway; now in the key cabinet beside it",
    "zone_2c_plotting_bunker/node_2c_plotting_table_center": "legacy node stood inside the plotting table (0.35 m from its centre)",
}

LEGACY = {
    "zone_2a_military_archive": {
        "spawn": (0.0, 0.0, 4.4),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_2a_clue_wigwag_codeword_bastion", (3.95, 1.04, 0.85), 1.5, "clue", None),
            ("hotspot_2a_clue_scorched_1907_archive_scans", (-3.7, 0.84, 0.74), 1.55, "clue", None),
            ("hotspot_2a_item_wigwag_cipher_disc", (-3.7, 0.88, 0.36), 1.55, "item", None),
            ("hotspot_2a_item_fort_point_ordnance_pass", (-3.7, 0.96, 1.5), 1.55, "item", None),
            ("hotspot_2a_item_crissy_field_ordnance_ledger_key", (-3.43, 0.59, 1.72), 1.55, "item", None),
            ("hotspot_2a_puzzle_07_presidio_wigwag_cipher", (4.1, 1.02, 0.9), 1.65, "puzzle", None),
            ("hotspot_2a_dialogue_act1_curator_interrogation", (-4.22, 1.35, 1.1), 2.55, "dialogue", None),
            ("hotspot_2a_dialogue_act2_curator_followup", (-4.22, 1.35, 1.1), 2.55, "dialogue", None),
            ("hotspot_2a_dialogue_act4_bunker_snoop", (-4.22, 1.35, 1.1), 2.55, "dialogue", None),
            ("hotspot_2a_dialogue_phone_cousins_act4", (-3.65, 1.0, 1.92), 1.55, "dialogue", None),
            ("hotspot_2a_1864_harbor_relief_table", (0.0, 0.98, 0.0), 1.75, "bark", None),
            ("hotspot_2a_telegraph_lightbox", (4.05, 1.0, 0.45), 1.5, "bark", None),
            ("hotspot_2a_tessa_locked_desk_drawer", (-3.43, 0.59, 1.72), 1.55, "bark", None),
            ("hotspot_2a_wigwag_flag_exhibit", (-4.25, 1.35, -2.35), 1.55, "bark", None),
            ("hotspot_2a_gold_rush_ledger_case", (-1.15, 1.15, -4.05), 1.55, "bark", None),
            ("hotspot_2a_transition_battery_overlook", (3.35, 1.1, -4.35), 1.75, "transition", "zone_2b_battery_overlook"),
            ("hotspot_2a_transit_victorian_parlor", (-1.1, 1.1, 5.55), 1.75, "transition", "zone_1a_parlor"),
            ("hotspot_2a_transit_fort_courtyard", (0.0, 1.1, 5.55), 1.75, "transition", "zone_4a_fort_courtyard"),
            ("hotspot_2a_transit_lagoon_pavilion", (1.1, 1.1, 5.55), 1.75, "transition", "zone_6a_lagoon_pavilion"),
        ],
        "cameras": [  # (nodeId, position)
            ("node_2a_entry_vestibule", (0.0, 1.65, 5.1)),
            ("node_2a_harbor_relief_center", (0.0, 1.65, 1.35)),
            ("node_2a_curator_desk_view", (-2.85, 1.65, 1.1)),
            ("node_2a_telegraph_exhibit_view", (2.85, 1.65, 0.95)),
            ("node_2a_wigwag_flag_alcove", (-2.9, 1.65, -2.4)),
            ("node_2a_ordnance_catalog_wall", (0.0, 1.65, -2.95)),
            ("node_2a_battery_terrace_door", (2.95, 1.65, -2.65)),
        ],
    },
    "zone_2b_battery_overlook": {
        "spawn": (0.0, 0.0, 4.8),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_2b_clue_battery_azimuth_plaque", (-0.45, 1.18, -4.15), 1.6, "clue", None),
            ("hotspot_2b_item_helmholtz_resonator_gauge", (0.55, 1.16, -4.05), 1.55, "item", None),
            ("hotspot_2b_puzzle_22_foghorn_reference_post", (-1.25, 1.24, -4.1), 1.55, "puzzle", None),
            ("hotspot_2b_dialogue_act1_battery_survey", (0.0, 1.22, -3.75), 1.85, "dialogue", None),
            ("hotspot_2b_dialogue_act2_battery_survey", (0.35, 1.22, -3.85), 1.85, "dialogue", None),
            ("hotspot_2b_disappearing_gun_bolts", (0.0, 0.72, 0.0), 1.75, "bark", None),
            ("hotspot_2b_golden_gate_narrows_view", (-1.6, 1.35, -4.2), 1.85, "bark", None),
            ("hotspot_2b_fort_point_trailhead", (-4.25, 1.25, -3.85), 1.7, "bark", None),
            ("hotspot_2b_eucalyptus_grove", (-4.55, 1.45, 0.85), 1.8, "bark", None),
            ("hotspot_2b_disappearing_carriage_bolts", (0.65, 0.75, 0.55), 1.65, "bark", None),
            ("hotspot_2b_army_azimuth_plaque", (-0.35, 1.18, -4.12), 1.65, "bark", None),
            ("hotspot_2b_eucalyptus_windbreak", (-4.45, 1.5, -1.1), 1.75, "bark", None),
            ("hotspot_2b_transition_military_archive", (0.0, 1.1, 5.75), 1.8, "transition", "zone_2a_military_archive"),
            ("hotspot_2b_transition_plotting_bunker", (4.45, 1.2, -1.2), 1.65, "transition", "zone_2c_plotting_bunker"),
            ("hotspot_2b_transition_fort_courtyard", (-4.45, 1.15, -3.95), 1.8, "transition", "zone_4a_fort_courtyard"),
        ],
        "cameras": [  # (nodeId, position)
            ("node_2b_archive_terrace_steps", (0.0, 1.7, 5.2)),
            ("node_2b_gun_pit_center", (0.0, 1.65, 1.1)),
            ("node_2b_azimuth_parapet", (0.0, 1.75, -3.35)),
            ("node_2b_eucalyptus_windbreak", (-3.6, 1.7, 1.2)),
            ("node_2b_bunker_map_alcove", (3.45, 1.65, -1.15)),
            ("node_2b_coastal_trailhead", (-3.75, 1.7, -3.1)),
        ],
    },
    "zone_2c_plotting_bunker": {
        "spawn": (0.0, 0.0, 3.3),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_2c_clue_presidio_bunker_embezzlement_audit", (-0.45, 0.98, -2.85), 1.55, "clue", None),
            ("hotspot_2c_item_1915_brass_exposition_chimes", (0.55, 0.96, -2.9), 1.55, "item", None),
            ("hotspot_2c_item_crissy_field_ordnance_ledger_key", (-0.15, 1.08, 3.85), 1.5, "item", None),
            ("hotspot_2c_dialogue_bunker_snoop_discovery", (0.1, 1.02, -2.75), 1.65, "dialogue", None),
            ("hotspot_2c_steel_blast_door", (0.0, 1.25, 3.95), 1.65, "bark", None),
            ("hotspot_2c_coastal_plotting_board", (0.0, 0.98, 0.0), 1.65, "bark", None),
            ("hotspot_2c_stolen_archive_crates", (-0.65, 0.88, -2.95), 1.65, "bark", None),
            ("hotspot_2c_ordnance_crates", (0.65, 0.88, -2.95), 1.65, "bark", None),
            ("hotspot_2c_artillery_plotting_table", (0.25, 0.98, -0.15), 1.65, "bark", None),
            ("hotspot_2c_transition_battery_overlook", (0.0, 1.15, 3.98), 1.75, "transition", "zone_2b_battery_overlook"),
        ],
        "cameras": [  # (nodeId, position)
            ("node_2c_blast_door_threshold", (0.0, 1.62, 3.55)),
            ("node_2c_sliding_map_rack", (-2.25, 1.62, 2.15)),
            ("node_2c_plotting_table_center", (0.0, 1.65, 0.35)),
            ("node_2c_relay_switchboard_rack", (2.15, 1.62, 0.35)),
            ("node_2c_range_drum_alcove", (-2.2, 1.62, -1.45)),
            ("node_2c_stolen_crates_corner", (0.2, 1.62, -2.35)),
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
    print("validate: level_2_presidio OK (goals B and C)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
