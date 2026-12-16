#!/usr/bin/env python3
"""Validate level_6_palace against the legacy Palace of Fine Arts staging (no Blender needed).

    python3 tools/blender/validate_palace.py

Staging (decision P4): every legacy hotspot and camera node of the three palace zones, transformed by
its zone origin (translation + quarter-turn yaw) or replaced by a documented marker override, lies
inside its zone's volumes; hotspots are within interaction reach of a support of their zone that is
reachable on foot; camera nodes stand on a reachable support at eye height (1.2 - 1.9 m) whose foot
point is not inside a solid (warning under 0.25 m capsule clearance). Same-level transitions are
carried by doors.
Reachability: every support, every spawn and every hotspot is reachable on foot from the first spawn
(6a) with all doors open; spawns stand on a support, in their zone, clear of solids.
Stairs: tread chains are linked tread to tread with rises of 0.30 m or less, meet a lower floor at
the foot and their floor at the head.
Doors: each door's two sides are its from/to zones (above/below for the floor hatch); an open story
door lets its from-zone reach its to-zone with every other story door shut; with every story door
shut (the starts-open precinct gate stays open) a zone's spawn never reaches a zone beyond its doors.
Palace extras: the 6b -> 6c hatch carries the legacy hotspot whose condition is the passage gate
(requiredFlags passage_6c_palace_sub_plinth_open), the lagoon water rectangle registered in
src/levels/atmospheres/level_6_palace.ts never cuts the chamber or the hatch stair, and the chamber is walled on four sides.

The legacy tables below were extracted from src/scenes/loc6_palace/zone_6*.tsx (2026-11-15).
The capsule-exact version of the reachability checks is `npm run verify:levels`.
"""

import json
import math
import os
import re
import sys
from collections import deque

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
MARKERS = os.path.join(ROOT, "src", "levels", "data", "level_6_palace.markers.json")
EYE_MIN, EYE_MAX = 1.2, 1.9
CAPSULE_R = 0.25
RISE_MAX = 0.30
HATCHES = {"sub_plinth_hatch_6c"}
# Existing door overrides move the legacy anchors to the actual doors.
ALLOWED_OVERRIDES = {
    "hotspot_6a_to_6b_whispering_rotunda": "carried by the precinct gate: on the promenade in front of it (legacy spot was at the lagoon edge)",
    "hotspot_6b_to_6a_lagoon_pavilion": "carried by the precinct gate: just inside it (legacy spot was on the lagoon terrace, 22 m away)",
    "hotspot_6b_to_6c_sub_plinth_chamber": "carried by the floor hatch: at the head of the stair (legacy spot was inside the urn pedestal)",
    "hotspot_6a_item_1915_scintillator_gobos": "rim of the crate on the new side shelf",
    "hotspot_6a_puzzle_23_tensor_firewall": "aisle-facing compute rack recess",
    "hotspot_6a_ceremonial_matcha_bar": "supported menu board above the counter lip",
    "hotspot_6b_monumental_urn_pedestal": "aisle-facing edge of the closed pedestal",
    "hotspot_6c_item_artifact_sentinel_ring": "the pickup side of the velvet cradle",
}

# Integration witnesses in zone-local metres. The scene lane supplies the actual aim and
# camera orientations. Check every proposed approach against the rebuilt collision now.
# (legacy hotspot suffix, proposed face aim, Classic eye, Free-Roam eye)
FRONT_APPROACHES = (
    ("6a_puzzle_23_tensor_firewall", (9.30, 1.25, -3.034), (9.13, 1.70, -1.54), (9.29, 1.62, -2.10)),
    ("6a_ceremonial_matcha_bar", (8.80, 1.46, 6.883), (8.50, 1.70, 8.25), (8.83, 1.62, 7.71)),
    ("6a_item_1915_scintillator_gobos", (-5.12, 1.19, 2.894), (-5.90, 1.70, 4.20), (-5.13, 1.62, 3.48)),
    ("6a_hidden_sdr_tripod", (10.56, 1.08, 4.50), (11.86, 1.70, 4.52), (11.50, 1.62, 4.50)),
    ("6b_puzzle_12_rotunda_resonance", (8.169, .55, .28), (6.56, 1.70, .20), (7.07, 1.62, .30)),
    ("6b_monumental_urn_pedestal", (0, .83, 1.06), (0, 1.70, 2.60), (0, 1.62, 2.18)),
    ("6c_item_artifact_sentinel_ring", (0, 1.47, -3.03), (0, 1.60, -1.70), (0, 1.62, -1.83)),
    ("6c_1915_ge_transformer", (2.99, .98, -.41), (2.50, 1.65, .40), (2.06, 1.62, -.41)),
    ("6c_sympathetic_reed_lock", (-3.248, 1.385, .03), (-2.50, 1.65, .40), (-2.25, 1.62, .12)),
)

STORY_NODES = {
    "grounds": {
        "PalaceGoboCrate", "PalaceVipShutter",
        "PZLSTAND_puzzle_05_keynote_rgb_searchlight", "PZLSTAND_puzzle_23_pythia_tensor_firewall",
    },
    "rotunda": {
        "PalaceAcousticCollars", "PalaceChimesMounted", "PZLSTAND_puzzle_12_whispering_rotunda_resonance",
    },
}


def blocks_ray(solid, eye, aim):
    """Slab intersection on the approach segment, including its endpoint."""
    enter, leave = 0.0, 1.0
    for i, (start, end) in enumerate(zip(eye, aim)):
        lo, hi = solid["min"][i], solid["max"][i]
        delta = end - start
        if abs(delta) < 1e-8:
            if start <= lo or start >= hi:
                return False
            continue
        a, b = sorted(((lo - start) / delta, (hi - start) / delta))
        enter, leave = max(enter, a), min(leave, b)
        if enter >= leave - 1e-8:
            return False
    return True


LEGACY = {
    "zone_6a_lagoon_pavilion": {
        "spawn": (0, 0, 9.5),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_6a_clue_maybeck_1915_color_notes", (-4.8, 1.25, 2.1), 2, "clue", None),
            ("hotspot_6a_clue_conspiracy_emails", (9.4, 1.45, -3.9), 2, "clue", None),
            ("hotspot_6a_item_1915_scintillator_gobos", (-5.2, 0.95, 2.4), 2.1, "item", None),
            ("hotspot_6a_puzzle_05_rgb_searchlight", (-5.9, 1.35, 1.9), 2.2, "puzzle", None),
            ("hotspot_6a_puzzle_23_tensor_firewall", (9.3, 1.5, -4.1), 2.2, "puzzle", None),
            ("hotspot_6a_dialogue_keynote_founder", (0, 1.65, -4.6), 2.6, "dialogue", None),
            ("hotspot_6a_dialogue_vip_terminal_snoop", (8.8, 1.6, -3.5), 2.4, "dialogue", None),
            ("hotspot_6a_dialogue_fail_drone_catch", (9.8, 2.2, -4.2), 2.2, "dialogue", None),
            ("hotspot_6a_dialogue_phone_partner_act4", (-2.4, 1.5, 9.8), 2.2, "dialogue", None),
            ("hotspot_6a_holo_1906_mesh", (5.8, 1.65, 1.6), 2.3, "bark", None),
            ("hotspot_6a_ceremonial_matcha_bar", (8.8, 1.35, 6.2), 2.2, "bark", None),
            ("hotspot_6a_rgb_searchlight_console", (-6.1, 1.3, 2.1), 2.2, "bark", None),
            ("hotspot_6a_maybeck_lighting_chart", (-4.6, 1.25, 2), 2, "bark", None),
            ("hotspot_6a_backstage_compute_terminal", (9.1, 1.5, -3.9), 2.2, "bark", None),
            ("hotspot_6a_hidden_sdr_tripod", (10.2, 1.4, 4.5), 2.1, "bark", None),
            ("hotspot_6a_marina_curb_zone", (2.8, 1.3, 11.8), 2.6, "bark", None),
            ("hotspot_6a_drone_docking_case", (10.4, 1.1, -2.2), 2.1, "bark", None),
            ("hotspot_6a_to_6b_whispering_rotunda", (-10.5, 1.6, -3.2), 2.6, "transition", "zone_6b_whispering_rotunda"),
            ("hotspot_6a_transit_to_1a_parlor", (-1.8, 1.4, 12.2), 2.5, "transition", "zone_1a_parlor"),
            ("hotspot_6a_transit_to_2a_military_archive", (1.8, 1.4, 12.2), 2.5, "transition", "zone_2a_military_archive"),
        ],
        "cameras": [  # (nodeId, position)
            ("node_6a_marina_curb_entry", (0, 1.7, 11.2)),
            ("node_6a_lagoon_promenade_center", (0, 1.7, 5)),
            ("node_6a_searchlight_console", (-5.9, 1.7, 4.2)),
            ("node_6a_holo_1906_display", (5.6, 1.7, 4.2)),
            ("node_6a_matcha_catering_tent", (7.8, 1.7, 8.2)),
            ("node_6a_keynote_podium_bridge", (0, 1.8, -2.2)),
            ("node_6a_vip_backstage_rack", (8, 1.7, -1.8)),
            ("node_6a_rotunda_colonnade_arch", (-8.4, 1.7, -1.6)),
        ],
    },
    "zone_6b_whispering_rotunda": {
        "spawn": (0, 0, 8.2),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_6b_clue_weeping_maiden_inscriptions", (0, 1.45, -8.4), 2.2, "clue", None),
            ("hotspot_6b_puzzle_12_rotunda_resonance", (6.1, 1.55, -6.1), 2.4, "puzzle", None),
            ("hotspot_6b_dialogue_rotunda_acoustic_study", (-0.8, 1.6, -7.6), 2.5, "dialogue", None),
            ("hotspot_6b_octagonal_dome_vault", (1.6, 2.2, -1.6), 2.8, "bark", None),
            ("hotspot_6b_weeping_maiden_plinth_north", (0, 1.6, -8.6), 2.3, "bark", None),
            ("hotspot_6b_plinth_chime_socket", (-6.1, 1.5, -6.1), 2.2, "bark", None),
            ("hotspot_6b_monumental_urn_pedestal", (0, 1.35, 0), 2.4, "bark", None),
            ("hotspot_6b_lagoon_water_edge", (4.2, 1.2, 9.8), 2.5, "bark", None),
            ("hotspot_6b_to_6a_lagoon_pavilion", (0, 1.5, 11.2), 2.6, "transition", "zone_6a_lagoon_pavilion"),
            ("hotspot_6b_to_6c_sub_plinth_chamber", (0, 0.85, -0.6), 2.2, "transition", "zone_6c_sub_plinth_chamber"),
        ],
        "cameras": [  # (nodeId, position)
            ("node_6b_south_lagoon_arch", (0, 1.7, 9.6)),
            ("node_6b_central_urn_plinth", (0, 1.7, 2.2)),
            ("node_6b_north_weeping_maiden_plinth", (0, 1.7, -7.2)),
            ("node_6b_northeast_focal_plinth", (5.8, 1.7, -5.4)),
            ("node_6b_northwest_focal_plinth", (-5.8, 1.7, -5.4)),
            ("node_6b_southeast_plinth", (6, 1.7, 5.4)),
            ("node_6b_southwest_plinth", (-6, 1.7, 5.4)),
        ],
    },
    "zone_6c_sub_plinth_chamber": {
        "spawn": (0, 0, 3.6),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_6c_item_artifact_sentinel_ring", (0, 1.22, -3.35), 2.1, "item", None),
            ("hotspot_6c_1915_ge_transformer", (3.5, 1.35, -0.4), 2.1, "bark", None),
            ("hotspot_6c_sympathetic_reed_lock", (-3.5, 1.35, -0.4), 2.1, "bark", None),
            ("hotspot_6c_hawthorne_triad_cradle", (0, 1.18, -3.4), 2.1, "bark", None),
            ("hotspot_6c_shattered_drone_prop", (2.6, 0.45, -2.7), 2, "bark", None),
            ("hotspot_6c_to_6b_whispering_rotunda", (0, 1.8, 4.4), 2.4, "transition", "zone_6b_whispering_rotunda"),
        ],
        "cameras": [  # (nodeId, position)
            ("node_6c_hatch_stair_landing", (0, 1.65, 4.1)),
            ("node_6c_vault_center_aisle", (0, 1.65, 0.8)),
            ("node_6c_triad_time_capsule_cradle", (0, 1.6, -1.7)),
            ("node_6c_ge_transformer_bank", (2.5, 1.65, 0.4)),
            ("node_6c_sympathetic_reed_bench", (-2.5, 1.65, 0.4)),
            ("node_6c_ambush_stairwell_scorch", (2.1, 1.6, -1.9)),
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
    return sorted({z["zoneId"] for z in m["zones"] for b in z["volumes"] if in_box(p, b)})


def rect_dist(s, x, z):
    dx = max(s["minXZ"][0] - x, 0.0, x - s["maxXZ"][0])
    dz = max(s["minXZ"][1] - z, 0.0, z - s["maxXZ"][1])
    return math.hypot(dx, dz)


def solid_xz_dist(c, x, z):
    dx = max(c["min"][0] - x, 0.0, x - c["max"][0])
    dz = max(c["min"][2] - z, 0.0, z - c["max"][2])
    return math.hypot(dx, dz)


def touching(a, b):
    ox = min(a["maxXZ"][0], b["maxXZ"][0]) - max(a["minXZ"][0], b["minXZ"][0])
    oz = min(a["maxXZ"][1], b["maxXZ"][1]) - max(a["minXZ"][1], b["minXZ"][1])
    return (ox > 1e-4 and oz > 1e-4) or (abs(ox) <= 1e-4 and oz >= 0.3) or (abs(oz) <= 1e-4 and ox >= 0.3)


def support_under(sup, p, tol=1e-3):
    return [s for s in sup if s["minXZ"][0] - tol <= p[0] <= s["maxXZ"][0] + tol and s["minXZ"][1] - tol <= p[2] <= s["maxXZ"][1] + tol
            and abs(s["y"] - p[1]) < tol]


def flood(adj, start, blocked=frozenset()):
    seen, q = set(start), deque(start)
    while q:
        cur = q.popleft()
        for n in adj[cur]:
            if n not in seen and n not in blocked:
                seen.add(n)
                q.append(n)
    return seen


def main():
    with open(MARKERS, encoding="utf-8") as fh:
        m = json.load(fh)
    zones = {z["zoneId"]: z for z in m["zones"]}
    sup = m["nav"]["supports"]
    by = {s["id"]: s for s in sup}
    solids = m["nav"]["solids"]
    sol = {c["id"]: c for c in solids}
    door_solids = {d["solidId"] for d in m["doors"]}
    static_solids = [c for c in solids if c["id"] not in door_solids]
    hot_ovr = {h["hotspotId"]: h for h in m["hotspots"]}
    cam_ovr = {(c["zoneId"], c["nodeId"]): c for c in m["cameraNodes"]}
    door_hotspots = {d.get("transitionHotspotId") for d in m["doors"]}
    for cid, wanted in STORY_NODES.items():
        chunk = next((ch for ch in m["chunks"] if ch["chunkId"] == cid), None)
        mobile_nodes = set(chunk["nodes"] if chunk else ()) - set(m["tierNodes"]["laptopOnly"] + m["tierNodes"]["ultraOnly"])
        if missing := wanted - mobile_nodes:
            err(f"palace: {cid} is missing Mobile story nodes {sorted(missing)}")

    # ---------------------------------------------------------------- walk graph (step links + coplanar touching supports)
    adj = {s["id"]: set() for s in sup}
    for a, b in m["nav"]["stepLinks"]:
        adj[a].add(b)
        adj[b].add(a)
        if abs(by[a]["y"] - by[b]["y"]) > RISE_MAX + 1e-6:
            err(f"stairs: step link {a}-{b} rises {abs(by[a]['y'] - by[b]['y']):.3f} m (> {RISE_MAX})")
    for i, a in enumerate(sup):
        for b in sup[i + 1:]:
            if abs(a["y"] - b["y"]) < 1e-6 and touching(a, b):
                adj[a["id"]].add(b["id"])
                adj[b["id"]].add(a["id"])

    # ---------------------------------------------------------------- C: every support lies in exactly one zone
    support_zone = {}
    for s in sup:
        c = ((s["minXZ"][0] + s["maxXZ"][0]) / 2, s["y"] + 0.01, (s["minXZ"][1] + s["maxXZ"][1]) / 2)
        zs = zones_of(m, c)
        if len(zs) != 1:
            err(f"C: support {s['id']} centre lies in zones {zs} (need exactly one)")
        else:
            support_zone[s["id"]] = zs[0]

    # ---------------------------------------------------------------- spawns valid; reachability with all doors open
    spawn_sup = {}
    for zid, z in zones.items():
        p = z["spawn"]["position"]
        under = support_under(sup, p)
        if not under:
            err(f"spawn of {zid} at {p} is not on a support")
            continue
        spawn_sup[zid] = [s["id"] for s in under]
        if zones_of(m, (p[0], p[1] + 0.01, p[2])) != [zid]:
            err(f"spawn of {zid} is outside its own zone volumes")
        for c in static_solids:
            if c["min"][1] < p[1] + 1.6 and c["max"][1] > p[1] + 0.05 and solid_xz_dist(c, p[0], p[2]) < CAPSULE_R:
                err(f"spawn of {zid} stands within a capsule radius of solid {c['id']}")
    first = m["zones"][0]["zoneId"]
    reached = flood(adj, spawn_sup.get(first, []))
    for zid, ids in spawn_sup.items():
        if not set(ids) & reached:
            err(f"reach: the spawn of {zid} is not reachable on foot from the {first} spawn (all doors open)")
    unreached = [s["id"] for s in sup if s["id"] not in reached]
    if unreached:
        err(f"reach: supports not reachable on foot from the first spawn: {unreached[:10]}")

    # ---------------------------------------------------------------- stairs climbable: tread chains rise <= 0.25 .. 0.30 and connect floor to floor
    chains = {}
    for s in sup:
        mt = re.match(r"(.+)_tread_(\d+)$", s["id"])
        if mt:
            chains.setdefault(mt.group(1), []).append((int(mt.group(2)), s))
    for name, treads in sorted(chains.items()):
        treads.sort()
        for (k0, a), (k1, b) in zip(treads, treads[1:]):
            if b["id"] not in adj[a["id"]]:
                err(f"stairs: {name} tread {k1} is not linked to tread {k0}")
            if not (0 < b["y"] - a["y"] <= RISE_MAX + 1e-6):
                err(f"stairs: {name} tread {k1} rise {b['y'] - a['y']:.3f} m")
        lo, hi = treads[0][1], treads[-1][1]
        if not any(by[n]["y"] < lo["y"] for n in adj[lo["id"]]):
            err(f"stairs: {name} foot does not meet a lower floor")
        if not any(abs(by[n]["y"] - hi["y"]) < 1e-6 and "_tread_" not in n for n in adj[hi["id"]]):
            err(f"stairs: {name} head does not meet its floor")

    # ---------------------------------------------------------------- B: legacy hotspots (origin transform or documented override), reachable
    n_h = n_c = 0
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
            if ov and hid not in ALLOWED_OVERRIDES:
                err(f"B: hotspot {hid} overridden without a documented reason")
            p = tuple(ov["position"]) if ov else transform(org, pos)
            r = ov.get("interactionRadiusMeters", radius) if ov else radius
            if zid not in zones_of(m, p):
                err(f"B: hotspot {hid} at {tuple(round(v, 2) for v in p)} is outside {zid} volumes")
            near = [s for s in sup if s["id"] in reached and support_zone.get(s["id"]) == zid and p[1] - 2.4 <= s["y"] <= p[1] + 0.3]
            best = min((rect_dist(s, p[0], p[2]) for s in near), default=99.0)
            if best > r:
                err(f"B: hotspot {hid} is {best:.2f} m from any reachable {zid} support (radius {r})")
            if kind == "transition" and target in LEGACY:
                rev = any({d["fromZoneId"], d["toZoneId"]} == {zid, target} for d in m["doors"])
                if hid not in door_hotspots and not rev:
                    err(f"B: same-level transition {hid} ({zid} -> {target}) is not carried by a door")
    # ---------------------------------------------------------------- B: camera nodes: on a support at eye height, not inside a solid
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
                err(f"B: camera {zid}/{nid} has no support {EYE_MIN}-{EYE_MAX} m below it")
                continue
            if not any(s["id"] in reached for s in under):
                err(f"B: camera {zid}/{nid} stands on an unreachable support")
            foot = max(s["y"] for s in under)
            for c in static_solids:
                if c["max"][1] > foot + 0.05 and c["min"][1] < foot + 1.6:
                    d = solid_xz_dist(c, p[0], p[2])
                    if d <= 1e-6:
                        err(f"B: camera {zid}/{nid} foot point is inside solid {c['id']}")
                    elif d < CAPSULE_R:
                        warn(f"camera {zid}/{nid} foot is {d:.2f} m from solid {c['id']} (< capsule radius {CAPSULE_R})")

    # Post-rebuild aims must be visible without the controller's legacy embedded-target allowance.
    for suffix, target, classic, roam in FRONT_APPROACHES:
        hid = f"hotspot_{suffix}"
        zid = next(id for id in zones if id[5:7] == suffix[:2])
        origin = zones[zid]["origin"]
        aim = transform(origin, target)
        override = hot_ovr.get(hid)
        if override and math.dist(aim, override["position"]) > .001:
            err(f"palace: {hid} override drifted from the verified approach")
        radius = next(item[2] for item in LEGACY[zid]["hotspots"] if item[0] == hid)
        for mode, pose in (("Classic", classic), ("Free-Roam", roam)):
            eye = transform(origin, pose)
            foot = eye[1] - 1.62
            blocked = [c["id"] for c in static_solids if blocks_ray(c, eye, aim)]
            if blocked or math.dist(eye, aim) > radius:
                err(f"palace: {mode} approach to {hid} is out of reach or blocked by {blocked}")
            if not support_under(sup, (eye[0], foot, eye[2]), tol=.12):
                err(f"palace: {mode} approach to {hid} has no floor below it")
            if any(c["min"][1] < foot + 1.6 and c["max"][1] > foot + .05
                   and solid_xz_dist(c, eye[0], eye[2]) < CAPSULE_R for c in static_solids):
                err(f"palace: {mode} approach to {hid} lacks capsule clearance")

    # Three treads feed the straight route through the middle of the stage wedges.
    stage_solids = [s for s in static_solids if s["id"].startswith(("stage_front_", "stage_monitor"))]
    for s in stage_solids:
        if s["min"][2] <= -3.25 and s["max"][2] >= -4.4 and s["min"][0] < CAPSULE_R and s["max"][0] > -CAPSULE_R:
            err(f"palace: {s['id']} blocks the stage center aisle")

    # ---------------------------------------------------------------- C: doors straddle their zones and are traversable when open
    blocked_by = {}
    for d in m["doors"]:
        c = sol[d["solidId"]]
        size = [c["max"][k] - c["min"][k] for k in range(3)]
        mid = [(c["min"][k] + c["max"][k]) / 2 for k in range(3)]
        sides = set()
        if d["doorId"] in HATCHES:          # horizontal hatch: the zones above and below the plate
            for q in ((mid[0], c["max"][1] - 0.05, mid[2]), (mid[0], c["min"][1] - 0.6, mid[2])):
                sides.update(zones_of(m, q))
        else:
            thin = 0 if size[0] < size[2] else 2
            mid[1] = c["min"][1] + 0.3
            for sg in (-1, 1):
                q = list(mid)
                q[thin] = (c["max"][thin] if sg > 0 else c["min"][thin]) + sg * 0.3
                sides.update(zones_of(m, q))
        want = {d["fromZoneId"], d["toZoneId"]}
        if sides != want:
            err(f"C: door {d['doorId']} sides are in {sorted(sides)}, expected {sorted(want)}")
        blocked = set()
        for s in sup:
            ox = min(s["maxXZ"][0], c["max"][0]) - max(s["minXZ"][0], c["min"][0])
            oz = min(s["maxXZ"][1], c["max"][2]) - max(s["minXZ"][1], c["min"][2])
            if ox > 1e-3 and oz > 1e-3 and c["min"][1] - 1.8 <= s["y"] <= c["max"][1]:
                blocked.add(s["id"])
        blocked_by[d["doorId"]] = blocked
        if d["fromZoneId"] != d["toZoneId"]:
            # traversable when open: from the from-zone spawn, with every OTHER story door shut, the to-zone is reached
            others = set().union(*(blocked_by.get(o["doorId"], set()) for o in m["doors"] if o["doorId"] != d["doorId"] and not o.get("startsOpen")))
            seen = flood(adj, spawn_sup.get(d["fromZoneId"], []), frozenset(others - blocked))
            if not any(support_zone.get(s) == d["toZoneId"] for s in seen):
                err(f"C: door {d['doorId']} open does not let {d['fromZoneId']} reach {d['toZoneId']}")
    # ---------------------------------------------------------------- C: closed story doors gate every zone (starts-open doors stay open)
    shut = set()
    for d in m["doors"]:
        if d["fromZoneId"] != d["toZoneId"] and not d.get("startsOpen"):
            shut |= blocked_by[d["doorId"]]
    open_pairs = {frozenset((d["fromZoneId"], d["toZoneId"])) for d in m["doors"] if d.get("startsOpen")}
    for zid in zones:
        seen = flood(adj, spawn_sup.get(zid, []), frozenset(shut))
        leaks = sorted({support_zone.get(s) for s in seen} - {zid} - {z for z in zones if frozenset((zid, z)) in open_pairs})
        # a starts-open door joins two zones into one walkable area; what lies beyond them must still be gated
        joined = {zid} | {z for z in zones if frozenset((zid, z)) in open_pairs}
        leaks = sorted({support_zone.get(s) for s in seen} - joined)
        if leaks:
            err(f"C: with story doors shut, {zid} spawn reaches {leaks}")
    # ---------------------------------------------------------------- transit links to other levels sit in their zone, reachable
    for zid, leg in LEGACY.items():
        for hid, pos, radius, kind, target in leg["hotspots"]:
            if kind == "transition" and target not in LEGACY:
                p = tuple(hot_ovr[hid]["position"]) if hid in hot_ovr else transform(zones[zid]["origin"], pos)
                if zones_of(m, p) != [zid]:
                    err(f"transit {hid} is not inside {zid} only")

    # ---------------------------------------------------------------- palace: hatch gate, water rectangle, closed chamber
    hatch = next((d for d in m["doors"] if d["doorId"] == "sub_plinth_hatch_6c"), None)
    if not hatch or hatch.get("transitionHotspotId") != "hotspot_6b_to_6c_sub_plinth_chamber":
        err("palace: the 6b -> 6c hatch does not carry hotspot_6b_to_6c_sub_plinth_chamber")
    with open(os.path.join(ROOT, "src", "scenes", "loc6_palace", "zone_6b_whispering_rotunda.tsx"), encoding="utf-8") as fh:
        gate_src = fh.read()
    if not re.search(r'hotspot_6b_to_6c_sub_plinth_chamber"[\s\S]{0,400}?requiredFlags: \["passage_6c_palace_sub_plinth_open"\]', gate_src):
        err("palace: the legacy 6b -> 6c hotspot lost its passage_6c_palace_sub_plinth_open condition")
    # the level look lives in its own atmosphere file since the Phase 4c split (registry.ts before that)
    with open(os.path.join(ROOT, "src", "levels", "atmospheres", "level_6_palace.ts"), encoding="utf-8") as fh:
        reg = fh.read()
    mw = re.search(r"water: \{ y: ([-\d.]+), center: \[([-\d.]+), ([-\d.]+)\], size: \[([-\d.]+), ([-\d.]+)\] \}", reg)
    if not mw:
        err("palace: no exterior.water in src/levels/atmospheres/level_6_palace.ts")
    else:
        wy, wcx, wcz, wsx, wsz = map(float, mw.groups())
        wx0, wx1, wz0, wz1 = wcx - wsx / 2, wcx + wsx / 2, wcz - wsz / 2, wcz + wsz / 2
        for b in zones["zone_6c_sub_plinth_chamber"]["volumes"]:
            if b["max"][0] > wx0 and b["min"][0] < wx1 and b["max"][2] > wz0 and b["min"][2] < wz1 and b["min"][1] < wy < b["max"][1]:
                err("palace: the lagoon water plane cuts through the chamber or the hatch stair volume")
    walls = {c["id"][8] for c in solids if re.match(r"chamber_[nesw]\d+$", c["id"])}
    if walls != set("nesw"):
        err(f"palace: the chamber is not walled on four sides ({sorted(walls)})")

    for w in WARNINGS:
        print("validate WARN:", w)
    for e in ERRORS:
        print("validate FAIL:", e, file=sys.stderr)
    print(f"validate: {n_h} legacy hotspots, {n_c} camera nodes, {len(m['hotspots'])} hotspot overrides, "
          f"{len(m['cameraNodes'])} camera overrides, {len(m['doors'])} doors, {len(sup)} supports, {len(chains)} stairs")
    if ERRORS:
        print(f"validate: {len(ERRORS)} failure(s)", file=sys.stderr)
        return 1
    print("validate: level_6_palace OK (staging, reachability, stairs, doors, zone gating, water, chamber)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
