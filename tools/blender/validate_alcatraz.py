#!/usr/bin/env python3
"""Validate level_7_alcatraz against the legacy zone staging (no Blender needed).

    python3 tools/blender/validate_alcatraz.py

Goal B (P4 legacy staging): every legacy hotspot and camera node of zones 7a, 7b and 7c, transformed by its
zone origin (translation + quarter-turn yaw) or replaced by a marker override, must lie inside that zone's
volumes; hotspots must be within interaction reach of a walkable support of their zone; camera nodes need a
support under them at eye height (1.2 - 1.9 m) whose foot point is not inside a solid. Every legacy transition
between two hosted zones must be carried by a door. Camera overrides may only re-aim a node (same position).
Goal C: every support lies inside exactly one zone's volumes; each door's two sides are its from/to zones
(the citadel floor hatch is horizontal: above it is 7b, below it 7c); with every story door closed, a flood
fill over supports from each zone's spawn never leaves that zone.
Goal E (docs/11 B4 look slice): the treasury door has a lamp over it; three enamel pendants hang over the generator floor.
Goal F (finds): the story nodes are exported as their own glb nodes; the retired 7b relay stand-in is gone; the brig
lantern costs Mobile no point light.
Goal D: every flight rises at most 0.30 m per tread and links a lower floor to an upper one; every zone spawn
stands on a support of its own zone; the two doors carry the legacy transitions and their story gates.

The legacy tables below were extracted from src/scenes/loc7_alcatraz/zone_7*.tsx (2026-11-15).
"""

import json
import math
import os
import re
import sys
from collections import deque

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
MARKERS = os.path.join(ROOT, "src", "levels", "data", "level_7_alcatraz.markers.json")
EYE_MIN, EYE_MAX = 1.2, 1.9
CAPSULE_R = 0.25
# overrides allowed for non-transition legacy anchors, with the reason (mirrored in the hand-off note)
ALLOWED_OVERRIDES = {
    "hotspot_7a_lighthouse_sweep": "legacy anchor floated 5 m over the water, out of reach; now at the dock's south-east corner",
}
# camera nodes re-aimed at their subject (position unchanged; the legacy quaternions faced away from it)
REAIMED = {
    "zone_7a_alcatraz_powerhouse/node_7a_dock_landing", "zone_7a_alcatraz_powerhouse/node_7a_powerhouse_threshold",
    "zone_7a_alcatraz_powerhouse/node_7a_switchgear_hall", "zone_7b_cellhouse_broadway/node_7b_south_entry",
    "zone_7b_cellhouse_broadway/node_7b_citadel_floor_grate", "zone_7b_cellhouse_broadway/node_7b_times_square_clock",
    "zone_7c_brick_citadel_vault/node_7c_ladder_landing", "zone_7c_brick_citadel_vault/node_7c_dry_moat_bridge",
    "zone_7c_brick_citadel_vault/node_7c_assay_balance_table", "zone_7c_brick_citadel_vault/node_7c_columbiad_triad_door",
    "zone_7c_brick_citadel_vault/node_7c_treasury_sanctum_alcove", "zone_7c_brick_citadel_vault/node_7c_casemate_arch_gallery",
}
# glb nodes the story shows and hides (gates: src/data/finds), and stand-ins that must not come back
STORY_NODES = ("CitadelMoatPortcullis", "TreasuryAlcoveHoard")
RETIRED_NODES = ("PZLSTAND_hotspot_7b_utility_powerhouse_relay",)
# story gates the doors keep (legacy transition conditions)
GATES = {
    "hotspot_7a_transition_cellhouse_broadway": "solved_puzzle_06_alcatraz_powerhouse",
    "hotspot_7b_transition_brick_citadel_vault": "passage_7b_alcatraz_citadel_hatch_open",
}
# transitions to zones outside this level: plain hotspots (travel / era-change flows unchanged)
EXTERNAL = set()

LEGACY = {
    "zone_7a_alcatraz_powerhouse": {
        "spawn": (0, 0, -6.5),
        "hotspots": [
            ("hotspot_7a_lighthouse_sweep", (-10.2, 5.2, -12), 4, "bark", None),
            ("hotspot_7a_culprit_speedboats", (-7.4, 0.4, -9.2), 2.6, "bark", None),
            ("hotspot_7a_400a_fuse_block", (-2.2, 1.35, 5.2), 2, "bark", None),
            ("hotspot_7a_westinghouse_synchroscope", (0, 2.4, 5.2), 2.2, "bark", None),
            ("hotspot_7a_citadel_conduit_plaque", (4.2, 1.4, 5.4), 2.2, "bark", None),
            ("hotspot_7a_item_synchroscope_fuse", (-2.2, 0.45, -9.4), 2.2, "item", None),
            ("hotspot_7a_puzzle_24_radar_crossing", (-4.5, 1.15, -10), 2.5, "puzzle", None),
            ("hotspot_7a_puzzle_06_powerhouse_manifold", (-0.8, 1.65, 5.3), 2.4, "puzzle", None),
            ("hotspot_7a_dialogue_radar_and_powerhouse", (-1.2, 1.3, -8.4), 2.6, "dialogue", None),
            ("hotspot_7a_dialogue_fail_radar_shoal", (-5.4, 1.1, -11.4), 2, "dialogue", None),
            ("hotspot_7a_dialogue_phone_cousins_finale", (-3.2, 1.5, -6.8), 2.2, "dialogue", None),
            ("hotspot_7a_transition_cellhouse_broadway", (8.2, 1.4, 4.8), 2.6, "transition", "zone_7b_cellhouse_broadway"),
        ],
        "cameras": [
            ("node_7a_dock_landing", (0, 1.7, -8.2)),
            ("node_7a_radar_helm", (-4.5, 1.75, -10.4)),
            ("node_7a_culprit_ribs", (-7.2, 1.65, -7.8)),
            ("node_7a_powerhouse_threshold", (0, 1.7, -1.6)),
            ("node_7a_switchgear_hall", (0, 1.7, 3.4)),
            ("node_7a_steam_manifold", (-4.8, 1.7, 3)),
            ("node_7a_cliff_guard_walk", (6.8, 2, 4.4)),
        ],
    },
    "zone_7b_cellhouse_broadway": {
        "spawn": (0, 0, -11.2),
        "hotspots": [
            ("hotspot_7b_three_tier_gallery", (-2.9, 3.2, -4), 3.2, "bark", None),
            ("hotspot_7b_citadel_iron_grating", (0, 0.15, 0), 2.5, "bark", None),
            ("hotspot_7b_broadway_painted_stencil", (0, 2.8, 12.8), 3, "bark", None),
            ("hotspot_7b_cell_14d_bars", (3.1, 1.4, -2.5), 2.4, "bark", None),
            ("hotspot_7b_item_citadel_hatch_key", (0.65, 0.2, 0.55), 2.2, "item", None),
            ("hotspot_7b_dialogue_broadway_double_cross", (2.4, 1.4, -2.2), 2.8, "dialogue", None),
            ("hotspot_7b_utility_powerhouse_relay", (-3.1, 1.5, -5.8), 2.2, "puzzle", None),
            ("hotspot_7b_transition_powerhouse", (0, 1.2, -12.8), 2.5, "transition", "zone_7a_alcatraz_powerhouse"),
            ("hotspot_7b_transition_brick_citadel_vault", (0, 0.2, -0.3), 2.4, "transition", "zone_7c_brick_citadel_vault"),
        ],
        "cameras": [
            ("node_7b_south_entry", (0, 1.7, -11.6)),
            ("node_7b_utility_cutoff_niche", (-2.1, 1.7, -5.8)),
            ("node_7b_broadway_south_aisle", (0, 1.7, -5.2)),
            ("node_7b_cell_14d_front", (1.8, 1.7, -2.5)),
            ("node_7b_citadel_floor_grate", (0, 1.65, -1.8)),
            ("node_7b_broadway_north_aisle", (0, 1.7, 5.4)),
            ("node_7b_times_square_clock", (0, 1.7, 10.6)),
        ],
    },
    "zone_7c_brick_citadel_vault": {
        "spawn": (0, 0, -7.8),
        "hotspots": [
            ("hotspot_7c_civil_war_masonry", (4.2, 2.4, -1.5), 2.8, "bark", None),
            ("hotspot_7c_creeping_tidal_cistern", (-4.6, 0.1, -2), 2.8, "bark", None),
            ("hotspot_7c_1864_assay_plate", (-3.5, 1.25, 2.55), 2.2, "bark", None),
            ("hotspot_7c_octagonal_slug_casket", (-1.9, 1.25, 2.1), 2.2, "bark", None),
            ("hotspot_7c_triad_vault_door", (0, 2.6, 8.1), 3, "bark", None),
            ("hotspot_7c_union_reserve_alcove", (0, 1.5, 9.8), 2.8, "bark", None),
            ("hotspot_7c_clue_assay_specific_gravity_table", (-3.4, 1.3, 2.4), 2.2, "clue", None),
            ("hotspot_7c_clue_triad_treasury_manifest", (0.4, 1.2, 9.6), 2.4, "clue", None),
            ("hotspot_7c_item_octagonal_gold_slugs", (-1.95, 1.22, 2.15), 2.2, "item", None),
            ("hotspot_7c_puzzle_13_assay_triad_vault", (-2.6, 1.4, 2.2), 2.6, "puzzle", None),
            ("hotspot_7c_dialogue_citadel_vault_showdown", (2.2, 1.4, 3.6), 2.8, "dialogue", None),
            ("hotspot_7c_dialogue_fail_citadel_flood_trap", (-3.8, 0.8, -0.6), 2.2, "dialogue", None),
            ("hotspot_7c_dialogue_phone_dad_citadel", (-1.4, 1.5, -5.4), 2.2, "dialogue", None),
            ("hotspot_7c_transition_cellhouse_broadway", (0, 1.5, -9.1), 2.4, "transition", "zone_7b_cellhouse_broadway"),
        ],
        "cameras": [
            ("node_7c_ladder_landing", (0, 1.7, -8)),
            ("node_7c_dry_moat_bridge", (0, 1.7, -3.4)),
            ("node_7c_tidal_cistern_sluice", (-4.2, 1.6, -2.2)),
            ("node_7c_casemate_arch_gallery", (3.6, 1.7, -0.8)),
            ("node_7c_assay_balance_table", (-2.2, 1.65, 0.4)),
            ("node_7c_columbiad_triad_door", (0, 1.75, 4.8)),
            ("node_7c_treasury_sanctum_alcove", (0, 1.7, 7.6)),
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
            reach = [s for s in sup if support_zone.get(s["id"]) == zid and p[1] - 4.1 <= s["y"] <= p[1] + 0.3]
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
            if ov and f"{zid}/{nid}" not in REAIMED:
                err(f"B: camera {zid}/{nid} overridden without a documented reason")
            if ov and max(abs(a - b) for a, b in zip(ov["position"], transform(org, pos))) > 1e-3:
                err(f"B: camera {zid}/{nid} override moves the node (only re-aiming is allowed)")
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
        if d["doorId"] == "citadel_hatch":
            mid = [(c["min"][k] + c["max"][k]) / 2 for k in range(3)]
            above = zones_of(m, (mid[0], c["max"][1] + 0.2, mid[2]))
            below = zones_of(m, (mid[0], c["min"][1] - 0.6, mid[2]))
            if set(above) != {d["fromZoneId"]} or set(below) != {d["toZoneId"]}:
                err(f"C: hatch {d['doorId']}: above {above}, below {below}")
            continue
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
    # ---------------------------------------------------------------- goal D: story gates on the doors
    carried = {d.get("transitionHotspotId") for d in m["doors"]}
    scenes = os.path.join(ROOT, "src", "scenes", "loc7_alcatraz")
    ts = "".join(open(os.path.join(scenes, f), encoding="utf-8").read() for f in
                 ("zone_7a_alcatraz_powerhouse.tsx", "zone_7b_cellhouse_broadway.tsx"))
    for hid, flag in GATES.items():
        if hid not in carried:
            err(f"D: no door carries {hid} (gate {flag})")
        i = ts.find(f'hotspotId: "{hid}"')
        if i < 0 or flag not in ts[i:i + 600].split("hotspotId", 2)[1]:
            err(f"D: legacy condition {flag} missing from {hid}")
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
    # ---------------------------------------------------------------- goal E: look slice (docs/11 B4)
    lights = {l["id"]: l for l in m["lights"]}
    ZA_, ZC_ = "zone_7a_alcatraz_powerhouse", "zone_7c_brick_citadel_vault"
    # B4-4: a lamp over the treasury door (the door stands at the vault's north wall, x = -32), inside the vault zone
    lamp = lights.get("vault_door_lamp")
    if lamp is None:
        err("E: vault_door_lamp is missing (the treasury door must have a lamp over it)")
    else:
        x, y, z = lamp["position"]
        if ZC_ not in lamp["zoneIds"] or abs(x - (-32.0)) > 0.5 or lamp["intensity"] < 4.0:
            err(f"E: vault_door_lamp at {lamp['position']} zones {lamp['zoneIds']} is not over the treasury door")
    # B4-5: three enamel pendants over the generator floor, Laptop and Ultra, inside the powerhouse
    pend = [lights[k] for k in sorted(lights) if k.startswith("ph_enamel_")]
    if len(pend) != 3:
        err(f"E: expected 3 enamel pendants over the generator floor, found {len(pend)}")
    for l in pend:
        x, y, z = l["position"]
        if l["minTier"] != "laptop" or ZA_ not in l["zoneIds"] or not (-10.0 < x < 10.0 and 0.0 < -z < 9.0 and 3.0 < y < 5.5):
            err(f"E: enamel pendant {l['id']} at {l['position']} is not over the generator floor (tier {l['minTier']})")
    # ---------------------------------------------------------------- goal F: story nodes and the brig lantern
    nodes = [n for c in m["chunks"] for n in c["nodes"]]
    for name in STORY_NODES:
        if nodes.count(name) != 1:
            err(f"F: story node {name} is exported {nodes.count(name)} times (need 1)")
    for name in RETIRED_NODES:
        if name in nodes:
            err(f"F: retired node {name} is still exported")
    brig = lights.get("brig_lantern")
    if brig is None or brig["minTier"] != "laptop":
        err("F: brig_lantern must exist with minTier laptop")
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
    print("validate: level_7_alcatraz OK (goals B, C, D, E and F)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
