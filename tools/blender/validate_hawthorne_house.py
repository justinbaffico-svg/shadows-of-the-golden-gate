#!/usr/bin/env python3
"""Validate level_1_hawthorne_house against the legacy zone staging (no Blender needed).

    python3 tools/blender/validate_hawthorne_house.py

Goal B (P4 legacy staging): every legacy hotspot and camera node of the five Hawthorne zones,
transformed by its zone origin (translation + quarter-turn yaw) or replaced by a marker override,
must lie inside that zone's volumes; hotspots must be within interaction reach of a walkable
support of their zone; camera nodes need a support under them at eye height (1.2 - 1.9 m) whose
foot point is not inside a solid (and, as a warning, has 0.25 m capsule clearance). Every legacy
transition between two hosted zones must be carried by a door; transit hotspots to other levels
must sit by the front gate.
Goal C: every support lies inside exactly one zone's volumes; each door's two sides are its from/to
zones; with every story door closed, a flood fill over supports from each zone's spawn never
leaves that zone.

The legacy tables below were extracted from src/scenes/loc1_victorian/zone_1*.tsx (2026-11-14).
"""

import json
import math
import os
import sys
from collections import deque

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
MARKERS = os.path.join(ROOT, "src", "levels", "data", "level_1_hawthorne_house.markers.json")
EYE_MIN, EYE_MAX = 1.2, 1.9
CAPSULE_R = 0.25
GATE = (6.0, -1.44, -9.66)  # three.js position of the front gate (Blender (6.0, 9.66, -1.44))
GATE_RADIUS = 2.5
# overrides that are allowed for non-transition legacy anchors, with the reason (mirrored in the hand-off note)
ALLOWED_OVERRIDES = {
    "hotspot_1e_spiral_servant_treads": "the decorative spiral stair is replaced by a straight servant stair in the shaft",
    "hotspot_1a_alamo_front_stoop_transit": "front-stoop transit bark moves to the front gate with the transit links",
    "zone_1e_hidden_staircase/staircase_mid_landing": "legacy node floated 0.6 m up a spiral; now on a tread of the real stair",
    "zone_1e_hidden_staircase/staircase_secret_study_niche": "legacy node is within 1 cm of the folded-out writing leaf; frame the papers with capsule clearance",
    "zone_1e_hidden_staircase/staircase_dumbwaiter_access": "legacy node stood inside the dumbwaiter shaft obstacle",
}

LEGACY = {
    "zone_1a_parlor": {
        "spawn": (0.0, 0.0, 3.2),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_1a_clue_eleanor_flight_letter", (-0.35, 0.82, -0.25), 1.6, "clue", None),
            ("hotspot_1a_clue_smashed_case_plaque", (-2.98, 1.18, -0.78), 1.6, "clue", None),
            ("hotspot_1a_clue_trident_cufflink_crest", (-2.38, 1.2, -0.74), 1.5, "clue", None),
            ("hotspot_1a_item_silver_trident_cufflink", (-2.38, 1.2, -0.74), 1.5, "item", None),
            ("hotspot_1a_puzzle_16_gas_sconce_dumbwaiter_passage", (-3.6, 1.55, -2.35), 1.8, "puzzle", None),
            ("hotspot_1a_dialogue_opening_arrival", (0.0, 1.35, 3.0), 2.2, "dialogue", None),
            ("hotspot_1a_dialogue_smashed_case_deduction", (-2.6, 1.15, -0.85), 1.8, "dialogue", None),
            ("hotspot_1a_dialogue_julian_interrogation", (3.2, 1.45, 0.5), 2.2, "dialogue", None),
            ("hotspot_1a_dialogue_wainscot_passage_unlock", (-3.55, 1.4, -2.15), 1.8, "dialogue", None),
            ("hotspot_1a_dialogue_act5_sunny_alamo_epilogue", (0.0, 1.4, -0.4), 2.5, "dialogue", None),
            ("hotspot_1a_smashed_civil_war_case", (-2.8, 1.1, -0.9), 1.7, "bark", None),
            ("hotspot_1a_smashed_civil_war_case_cleared", (-2.8, 1.1, -0.9), 1.7, "bark", None),
            ("hotspot_1a_brass_gasolier_sconces", (-3.5, 1.65, -2.3), 1.7, "bark", None),
            ("hotspot_1a_brass_gasolier_sconces_energized", (-3.5, 1.65, -2.3), 1.7, "bark", None),
            ("hotspot_1a_wainscot_pocket_door", (-3.95, 1.25, -2.0), 1.6, "bark", None),
            ("hotspot_1a_cellar_stair_door", (-4.2, 1.2, 2.5), 1.7, "bark", None),
            ("hotspot_1a_alamo_front_stoop_transit", (0.0, 1.25, 4.15), 1.9, "bark", None),
            ("hotspot_1a_epilogue_triad_display", (-2.75, 1.15, -0.95), 1.7, "bark", None),
            ("hotspot_1a_epilogue_bay_window", (0.0, 1.45, -3.7), 1.9, "bark", None),
            ("hotspot_1a_epilogue_tea_tray", (0.2, 0.85, -0.15), 1.6, "bark", None),
            ("hotspot_1a_epilogue_1907_stereoscope", (1.1, 0.92, -3.55), 1.5, "bark", None),
            ("hotspot_1a_epilogue_julian_dado", (3.4, 1.1, 0.45), 1.7, "bark", None),
            ("hotspot_1a_wayfarer_curb", (3.2, -0.35, -13.2), 2.5, "bark", None),
            ("hotspot_1a_to_1b_turret_library", (3.8, 1.4, -3.2), 1.9, "transition", "zone_1b_turret_library"),
            ("hotspot_1a_to_1c_guest_bedroom", (4.2, 1.4, 2.8), 1.9, "transition", "zone_1c_guest_bedroom"),
            ("hotspot_1a_to_1d_cellar_workshop", (-4.2, 1.25, 2.5), 1.8, "transition", "zone_1d_cellar_workshop"),
            ("hotspot_1a_to_1e_hidden_staircase", (-3.95, 1.25, -2.0), 1.8, "transition", "zone_1e_hidden_staircase"),
            ("hotspot_1a_transit_to_2a_military_archive", (-0.6, 1.25, 4.15), 2.0, "transition", "zone_2a_military_archive"),
            ("hotspot_1a_transit_to_3a_cable_turnaround", (-0.2, 1.25, 4.15), 2.0, "transition", "zone_3a_cable_turnaround"),
            ("hotspot_1a_transit_to_5a1_lands_end_terrace", (0.2, 1.25, 4.15), 2.0, "transition", "zone_5a1_lands_end_terrace"),
            ("hotspot_1a_transit_to_6a_lagoon_pavilion", (0.6, 1.25, 4.15), 2.0, "transition", "zone_6a_lagoon_pavilion"),
        ],
        "cameras": [  # (nodeId, position, (pitch, yaw, roll))
            ("parlor_entry_foyer", (0.0, 1.65, 3.4), (0.0, 0.0, 0.0)),
            ("parlor_center_rug", (0.0, 1.65, 0.4), (-0.04, 0.0, 0.0)),
            ("parlor_smashed_case", (-1.65, 1.55, 0.35), (-0.34, 0.67, 0.0)),
            ("parlor_bay_window", (0.0, 1.65, -2.9), (0.0, 0.0, 0.0)),
            ("parlor_workbench_east", (2.7, 1.6, 0.5), (-0.12, -1.35, 0.0)),
            ("parlor_wainscot_sconces", (-2.8, 1.62, -2.1), (-0.05, 1.15, 0.0)),
            ("parlor_cellar_landing", (-2.9, 1.62, 2.4), (-0.08, 1.45, 0.0)),
        ],
    },
    "zone_1b_turret_library": {
        "spawn": (0.0, 0.0, 2.8),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_1b_clue_hawthorne_family_portraits", (-3.35, 1.65, 0.35), 1.8, "clue", None),
            ("hotspot_1b_clue_wayfarer_steiner_sighting", (0.15, 1.35, -3.15), 1.8, "clue", None),
            ("hotspot_1b_item_infrared_prism_mirror", (2.55, 1.05, -1.4), 1.6, "item", None),
            ("hotspot_1b_dialogue_turret_library_investigation", (0.0, 1.4, -0.3), 2.2, "dialogue", None),
            ("hotspot_1b_octagonal_bay_window", (0.0, 1.45, -3.25), 1.9, "bark", None),
            ("hotspot_1b_hawthorne_portraits", (-3.4, 1.65, 0.4), 1.8, "bark", None),
            ("hotspot_1b_eleanor_rolltop_desk", (2.6, 1.1, -1.4), 1.7, "bark", None),
            ("hotspot_1b_brass_observatory_lamp", (0.0, 1.15, -0.25), 1.6, "bark", None),
            ("hotspot_1b_heritage_bookshelves", (-2.1, 1.45, -3.2), 1.8, "bark", None),
            ("hotspot_1b_to_1a_parlor", (-1.4, 1.35, 3.35), 1.9, "transition", "zone_1a_parlor"),
            ("hotspot_1b_to_1c_guest_bedroom", (1.8, 1.35, 3.35), 1.9, "transition", "zone_1c_guest_bedroom"),
        ],
        "cameras": [  # (nodeId, position, (pitch, yaw, roll))
            ("library_entry_arch", (0.0, 1.65, 2.8), (0.0, 0.0, 0.0)),
            ("library_center_reading_table", (0.0, 1.65, 0.3), (-0.08, 0.0, 0.0)),
            ("library_octagonal_bay", (0.0, 1.65, -2.35), (-0.05, 0.0, 0.0)),
            ("library_rolltop_desk", (2.1, 1.58, -1.1), (-0.15, -1.1, 0.0)),
            ("library_portrait_gallery", (-2.2, 1.62, 0.4), (0.04, 1.35, 0.0)),
            ("library_heritage_stacks", (-1.8, 1.62, -2.2), (-0.04, 0.45, 0.0)),
        ],
    },
    "zone_1c_guest_bedroom": {
        "spawn": (0.0, 0.0, 2.7),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_1c_clue_lidar_planted_cufflink_proof", (2.35, 1.05, -0.85), 1.7, "clue", None),
            ("hotspot_1c_clue_spectrogram_presidio_foghorn_signature", (2.35, 1.05, -0.15), 1.7, "clue", None),
            ("hotspot_1c_item_wayfarer_lidar_capture_drive", (2.25, 0.96, -1.15), 1.6, "item", None),
            ("hotspot_1c_puzzle_20_wayfarer_lidar_forensics", (2.4, 1.08, -0.75), 1.8, "puzzle", None),
            ("hotspot_1c_puzzle_22_deepfake_foghorn_spectrogram", (2.4, 1.08, 0.05), 1.8, "puzzle", None),
            ("hotspot_1c_dialogue_guest_bedroom_basecamp", (-2.1, 0.72, 1.05), 1.9, "dialogue", None),
            ("hotspot_1c_dialogue_phone_client_hospital_checkin", (-0.55, 0.95, -2.2), 1.7, "dialogue", None),
            ("hotspot_1c_dialogue_phone_cousins_act1", (-0.45, 0.95, -2.1), 1.7, "dialogue", None),
            ("hotspot_1c_dialogue_act3_wayfarer_lidar_breakthrough_call", (2.2, 1.05, -1.2), 1.8, "dialogue", None),
            ("hotspot_1c_dialogue_act3_wayfarer_lidar_forensics_reveal", (2.35, 1.08, -0.75), 1.8, "dialogue", None),
            ("hotspot_1c_dialogue_phone_brothers_act3_4", (-0.5, 0.95, -2.15), 1.7, "dialogue", None),
            ("hotspot_1c_day_night_alarm_clock", (-0.55, 0.92, -2.25), 1.6, "bark", None),
            ("hotspot_1c_day_night_alarm_clock_ready", (-0.55, 0.92, -2.25), 1.6, "bark", None),
            ("hotspot_1c_detective_trunk", (-2.1, 0.65, 1.05), 1.7, "bark", None),
            ("hotspot_1c_forensics_workbench", (2.4, 1.02, -0.65), 1.8, "bark", None),
            ("hotspot_1c_side_alley_window", (3.55, 1.55, -2.25), 1.8, "bark", None),
            ("hotspot_bedroom_alley_window_angle", (3.55, 1.55, -2.15), 1.8, "bark", None),
            ("hotspot_forensic_lidar_tablet", (2.35, 1.06, -0.8), 1.7, "bark", None),
            ("hotspot_1c_spectrogram_workbench", (2.35, 1.06, 0.0), 1.7, "bark", None),
            ("hotspot_1c_to_1a_parlor", (-1.2, 1.35, 3.25), 1.9, "transition", "zone_1a_parlor"),
            ("hotspot_1c_to_1b_turret_library", (1.4, 1.35, 3.25), 1.9, "transition", "zone_1b_turret_library"),
        ],
        "cameras": [  # (nodeId, position, (pitch, yaw, roll))
            ("bedroom_door_entry", (0.0, 1.65, 2.7), (0.0, 0.0, 0.0)),
            ("bedroom_center_rug", (0.0, 1.65, 0.3), (-0.06, 0.0, 0.0)),
            ("bedroom_four_poster_bed", (-1.35, 1.6, 0.45), (-0.1, 0.65, 0.0)),
            ("bedroom_alarm_nightstand", (-0.45, 1.55, -1.45), (-0.18, 0.12, 0.0)),
            ("bedroom_forensics_workbench", (1.35, 1.58, -0.55), (-0.16, -1.25, 0.0)),
            ("bedroom_side_alley_window", (2.2, 1.62, -2.1), (-0.05, -0.65, 0.0)),
        ],
    },
    "zone_1d_cellar_workshop": {
        "spawn": (0.0, 0.0, 3.2),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_1d_clue_knob_and_tube_wattage_tags", (3.06, 1.5, -1.02), 1.7, "clue", None),
            ("hotspot_1d_item_glass_fuses_set", (-1.29, 0.99, -0.82), 1.6, "item", None),
            ("hotspot_1d_item_iron_sash_weights", (-2.05, 0.62, -3.55), 1.7, "item", None),         # on the locker (3b)
            ("hotspot_1d_puzzle_15_stained_glass_transom", (-1.8, 0.98, -0.5), 1.8, "puzzle", None),
            ("hotspot_1d_puzzle_01_victorian_fuse_box", (3.2, 1.45, -1.6), 1.8, "puzzle", None),
            ("hotspot_1d_dialogue_cellar_workshop_investigation", (0.0, 1.4, 0.4), 2.2, "dialogue", None),
            ("hotspot_1d_stained_glass_bench", (-2.36, 0.98, 0.06), 1.8, "bark", None),
            ("hotspot_1d_porcelain_fuse_box", (3.16, 1.2, -1.92), 1.8, "bark", None),
            ("hotspot_1d_porcelain_fuse_box_solved", (3.16, 1.2, -1.92), 1.8, "bark", None),
            ("hotspot_1d_puzzle_16_dumbwaiter_car", (-3.15, 0.95, -2.4), 1.8, "puzzle", None),       # on the car (3b)
            ("hotspot_1d_dumbwaiter_hoist", (-3.15, 2.05, -2.75), 1.8, "bark", None),               # on the pulley (3b)
            ("hotspot_1d_tradesman_door_sensor", (3.75, 1.3, 2.55), 1.7, "bark", None),
            ("hotspot_1d_to_1a_parlor", (0.0, 1.35, 3.65), 1.9, "transition", "zone_1a_parlor"),
            ("hotspot_1d_to_1e_hidden_staircase", (-3.1, 1.35, -3.55), 1.8, "transition", "zone_1e_hidden_staircase"),
        ],
        "cameras": [  # (nodeId, position, (pitch, yaw, roll))
            ("cellar_stair_foot", (0.0, 1.62, 3.2), (0.0, 0.0, 0.0)),
            ("cellar_center_aisle", (0.0, 1.62, 0.4), (-0.05, 0.0, 0.0)),
            ("cellar_stained_glass_table", (-0.55, 1.55, -0.5), (-0.22, 1.25, 0.0)),
            ("cellar_fuse_box_wall", (1.85, 1.58, -1.6), (-0.08, -1.35, 0.0)),
            ("cellar_dumbwaiter_hoist", (-1.8, 1.6, -2.1), (-0.06, 0.55, 0.0)),
            ("cellar_tradesman_door", (2.3, 1.6, 2.3), (-0.06, -1.1, 0.0)),
        ],
    },
    "zone_1e_hidden_staircase": {
        "spawn": (0.0, 0.0, 1.8),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_1e_clue_julian_salvage_pawn_receipt", (1.25, 1.2, 1.05), 1.6, "clue", None),
            ("hotspot_1e_clue_pythia_ai_archive_contract", (1.25, 1.35, 0.95), 1.6, "clue", None),
            ("hotspot_1e_clue_1864_ordnance_map_fragment", (-1.25, 1.05, -1.1), 1.6, "clue", None),
            ("hotspot_1e_item_sf_clipper_transit_pass", (-1.2, 0.98, -1.0), 1.6, "item", None),
            ("hotspot_1e_item_ordnance_map_half_a", (-1.3, 1.02, -1.15), 1.6, "item", None),
            ("hotspot_1e_item_rolltop_desk_key", (1.2, 1.15, 1.1), 1.6, "item", None),
            ("hotspot_1e_dialogue_hidden_staircase_snoop_sequence", (1.15, 1.35, -0.1), 2.0, "dialogue", None),
            ("hotspot_1e_spiral_servant_treads", (0.0, 1.35, 0.0), 1.7, "bark", None),
            ("hotspot_1e_eleanor_study_niche", (-1.25, 1.05, -1.1), 1.7, "bark", None),
            ("hotspot_1e_dumbwaiter_call_bell", (1.25, 1.45, -1.3), 1.7, "bark", None),
            ("hotspot_1e_julian_blueprint_hatch", (1.25, 1.25, 1.05), 1.7, "bark", None),
            ("hotspot_1e_to_1a_parlor", (0.0, 1.35, 2.05), 1.8, "transition", "zone_1a_parlor"),
            ("hotspot_1e_to_1d_cellar_workshop", (0.0, 0.65, -2.05), 1.8, "transition", "zone_1d_cellar_workshop"),
        ],
        "cameras": [  # (nodeId, position, (pitch, yaw, roll))
            ("staircase_parlor_threshold", (0.0, 1.62, 1.8), (0.0, 0.0, 0.0)),
            ("staircase_lower_spiral", (-0.55, 1.65, 0.55), (0.08, 0.25, 0.0)),
            ("staircase_mid_landing", (0.45, 2.25, -0.35), (-0.1, -0.35, 0.0)),
            ("staircase_secret_study_niche", (-1.15, 1.58, -0.95), (-0.14, 0.85, 0.0)),
            ("staircase_dumbwaiter_access", (1.05, 1.65, -1.15), (-0.08, -0.95, 0.0)),
            ("staircase_blueprint_closet", (1.05, 1.58, 0.95), (-0.12, -1.25, 0.0)),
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
                if math.dist(p, GATE) > GATE_RADIUS:
                    err(f"B: transit hotspot {hid} at {p} is not by the front gate")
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
    print("validate: level_1_hawthorne_house OK (goals B and C)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
