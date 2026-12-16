#!/usr/bin/env python3
"""Validate level_3_wharf against the legacy wharf staging (no Blender needed).

    python3 tools/blender/validate_wharf.py [--handoff-tables]

Geometry: every named story mesh survives static batching and loads on Mobile.
The backing surfaces seat a decal at its centre and corners within 1 mm.

Staging (decision P4): every legacy hotspot and camera node of the five wharf zones, transformed by
its zone origin (translation + quarter-turn yaw) or replaced by a documented marker override, lies
inside its zone's volumes; hotspots are within interaction reach of a support of their zone that is
reachable on foot; camera nodes stand on a reachable support at eye height (1.2 - 1.9 m) whose foot
point is not inside a solid (warning under 0.25 m capsule clearance). Same-level transitions are
carried by doors.
Reachability: every support, every spawn and every hotspot is reachable on foot from the first spawn
(3a) with all doors open; spawns stand on a support, in their zone, clear of solids.
Stairs: tread chains are linked tread to tread with rises of 0.30 m or less, meet a lower floor at
the foot and their floor at the head.
Doors: each door's two sides are its from/to zones (above/below for the two floor hatches); an open
story door lets its from-zone reach its to-zone with every other story door shut; with every story
door shut (the starts-open pier gate stays open) a zone's spawn never reaches a zone beyond its doors.

The legacy tables below were extracted from src/scenes/loc3_wharf/Zone3*.tsx (2026-11-14).
The capsule-exact version of the reachability checks is `npm run verify:levels`.
"""

import json
import math
import os
import re
import sys
from collections import deque

from check_level import _cross, _dot, _ray_tri, _sub, glb_triangles, read_glb

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
MARKERS = os.path.join(ROOT, "src", "levels", "data", "level_3_wharf.markers.json")
EYE_MIN, EYE_MAX = 1.2, 1.9
CAPSULE_R = 0.25
RISE_MAX = 0.30
HATCHES = {"substation_hatch_3e", "shanghai_trapdoor_3e"}
# documented overrides (mirrored in docs/qa/phase4-wharf-level-notes.md)
ALLOWED_OVERRIDES = {
    "hotspot_3b_to_3c_penny_arcade": "carried by the arcade door: stands on the apron in front of it",
    "hotspot_3b_to_3d_chandlery_office": "carried by the chandlery door: stands on the apron by its stoop",
    "hotspot_3e_to_3a_cable_turnaround_hatch": "carried by the substation hatch: on the stair under it (the legacy ladder landing is now the gallery)",
    "hotspot_3e_item_pier43_fog_bell_mallet": "the mallet rests on the relocated quay crate",
    "zone_3e_cable_sheave_vault/node_3e_lora_wiretap_closeup": "moved east to clear the tensioner base",
}

LEGACY = {
    "zone_3a_cable_turnaround": {
        "spawn": (0, 0, 5.4),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_3a_powell_hyde_turntable", (0, 0.45, 2.6), 2.2, "bark", None),
            ("hotspot_3a_grip_workbench", (-5.4, 1.05, -2.2), 1.8, "bark", None),
            ("hotspot_3a_substation_manhole_hatch", (3.8, 0.15, 4.2), 1.75, "bark", None),
            ("hotspot_3a_bell_contest_plaque", (4.8, 1.45, -1.1), 1.8, "bark", None),
            ("hotspot_3a_hyde_street_crossing", (-4.2, 1.1, 4.4), 2.2, "bark", None),
            ("hotspot_3a_dialogue_otis_turnaround", (4.3, 1.35, -1.6), 2.2, "dialogue", None),
            ("hotspot_3a_puzzle_cable_bell_rhythm", (3.7, 1.42, -0.7), 1.9, "puzzle", None),
            ("hotspot_3a_item_substation_wrench", (-4.85, 1.1, -2.1), 1.6, "item", None),
            ("hotspot_3a_item_brass_bell_charm", (4.6, 1.25, -0.95), 1.6, "item", None),
            ("hotspot_3a_to_3b_pier43_boardwalk", (0, 1.1, -8.4), 2.5, "transition", "zone_3b_pier43_boardwalk"),
            ("hotspot_3a_to_3e_sheave_vault", (3.8, 0.25, 4.2), 1.85, "transition", "zone_3e_cable_sheave_vault"),
            ("hotspot_3a_transit_to_1a_parlor", (-1.8, 1.2, 7.6), 2.4, "transition", "zone_1a_parlor"),
        ],
        "cameras": [  # (nodeId, position)
            ("node_3a_plaza_entry", (0, 1.7, 6.2)),
            ("node_3a_turntable_center", (0, 1.75, 3.4)),
            ("node_3a_gripman_kiosk", (3.2, 1.7, -0.8)),
            ("node_3a_tool_bench", (-3.4, 1.7, -1.2)),
            ("node_3a_manhole_hatch", (2.8, 1.65, 4.8)),
            ("node_3a_boardwalk_promenade", (0, 1.75, -5.2)),
        ],
    },
    "zone_3b_pier43_boardwalk": {
        "spawn": (0, 0, 6),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_3b_sea_lion_floats", (-6.8, 0.9, -7.2), 2.4, "bark", None),
            ("hotspot_3b_sourdough_oven_timer", (-6.4, 1.35, -1.5), 1.8, "bark", None),
            ("hotspot_3b_matcha_order_rail", (-5.1, 1.4, -0.9), 1.8, "bark", None),
            ("hotspot_3b_souvenir_snack_rack", (-4.15, 1.38, -0.85), 1.75, "bark", None),
            ("hotspot_3b_staff_corkboard", (-5.8, 1.55, -1.85), 1.8, "bark", None),
            ("hotspot_3b_alcatraz_telescope", (3.2, 1.38, -6.4), 1.9, "bark", None),
            ("hotspot_3b_pier43_fog_bell", (-4.5, 1.85, -6.4), 2, "bark", None),
            ("hotspot_3b_vintage_shipping_crate", (4.2, 0.75, -3.5), 1.85, "bark", None),
            ("hotspot_3b_dialogue_dante_act2", (3.35, 1.35, -1.72), 2.2, "dialogue", None),
            ("hotspot_3b_dialogue_dante_act5_alliance", (-3.55, 1.35, -7.6), 2.2, "dialogue", None),
            ("hotspot_3b_phone_cousins_act2", (-2.2, 1.25, 4.6), 1.8, "dialogue", None),
            ("hotspot_3b_phone_brothers_act5", (2.2, 1.25, 4.6), 1.8, "dialogue", None),
            ("hotspot_3b_puzzle_chowder_matcha_rush", (-5.5, 1.25, -1.1), 2, "puzzle", None),
            ("hotspot_3b_puzzle_midnight_radar_launch", (8.2, 1.1, -8.2), 2.2, "puzzle", None),
            ("hotspot_3b_item_coco_fog_crisp_bar", (-4.2, 1.28, -0.75), 1.6, "item", None),
            ("hotspot_3b_item_silver_wharf_quarters", (-5.2, 1.18, -0.8), 1.6, "item", None),
            ("hotspot_3b_clue_bay_shoal_radar_vectors", (5.6, 1.6, -0.4), 1.8, "clue", None),
            ("hotspot_3b_clue_fog_bell_watch_cipher", (-4.5, 1.6, -6.3), 1.8, "clue", None),
            ("hotspot_3b_to_3a_cable_turnaround", (0, 1.1, 8), 2.4, "transition", "zone_3a_cable_turnaround"),
            ("hotspot_3b_to_3c_penny_arcade", (-9.8, 1.1, 1.8), 2.3, "transition", "zone_3c_penny_arcade"),
            ("hotspot_3b_to_3d_chandlery_office", (9.6, 1.1, 1.6), 2.3, "transition", "zone_3d_chandlery_office"),
            ("hotspot_3b_transit_to_7a_alcatraz", (8.94, 0.9, -8.2), 2.4, "transition", "zone_7a_alcatraz_powerhouse"),
        ],
        "cameras": [  # (nodeId, position)
            ("node_3b_boardwalk_south_entry", (0, 1.7, 6.4)),
            ("node_3b_boardwalk_center", (0, 1.72, 1.2)),
            ("node_3b_chowder_matcha_counter", (-3.2, 1.68, -1.2)),
            ("node_3b_charter_boat_booth", (1.1, 1.68, -1.2)),
            ("node_3b_ferry_arch_overlook", (0, 1.75, -5.2)),
            ("node_3b_fog_bell_slip", (-2.75, 1.7, -4.85)),
            ("node_3b_alcatraz_telescope_rail", (2.8, 1.7, -5.4)),
        ],
    },
    "zone_3c_penny_arcade": {
        "spawn": (0, 0, 5.8),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_3c_steam_calliope", (-5.2, 1.35, -2.5), 2, "bark", None),
            ("hotspot_3c_cliff_house_mutoscope", (4.8, 1.25, -1.8), 1.9, "bark", None),
            ("hotspot_3c_oracle_glass_eye", (-0.07, 1.95, -2.5), 1.75, "bark", None),
            ("hotspot_3c_floorboard_coax_cable", (5.4, 0.25, -0.6), 1.85, "bark", None),
            ("hotspot_oracle_left_eye_pinhole", (-0.08, 2.01, -2.48), 1.75, "bark", None),
            ("hotspot_oracle_brass_cam_housing", (0, 0.55, -2.45), 1.75, "bark", None),
            ("hotspot_oracle_restored_fortune_slot", (0.35, 1.05, -2.48), 1.75, "bark", None),
            ("hotspot_3c_dialogue_oracle_and_otis_act2", (0, 1.5, -2.35), 2.2, "dialogue", None),
            ("hotspot_3c_dialogue_otis_1907_diary_act3", (-1.8, 1.4, -2.2), 2.1, "dialogue", None),
            ("hotspot_3c_dialogue_hacked_oracle_override_act3", (0.4, 1.45, -2.35), 2, "dialogue", None),
            ("hotspot_3c_puzzle_hacked_golden_gate_oracle", (0, 0.95, -2.4), 2, "puzzle", None),
            ("hotspot_3c_item_otis_cabinet_hex_key", (-1.4, 1.15, -2.3), 1.7, "item", None),
            ("hotspot_3c_item_artifact_sea_cliff_ring", (0.15, 0.72, -2.42), 1.7, "item", None),
            ("hotspot_3c_clue_automaton_cloned_voice", (-0.25, 1.65, -2.45), 1.8, "clue", None),
            ("hotspot_3c_clue_oracle_edge_ai_board_serial", (0.28, 0.85, -2.44), 1.8, "clue", None),
            ("hotspot_3c_to_3b_pier43_boardwalk", (0, 1.1, 7.2), 2.3, "transition", "zone_3b_pier43_boardwalk"),
        ],
        "cameras": [  # (nodeId, position)
            ("node_3c_arcade_door_entry", (0, 1.68, 6.2)),
            ("node_3c_central_promenade", (0, 1.68, 1.8)),
            ("node_3c_oracle_booth_front", (0, 1.68, -1.2)),
            ("node_3c_oracle_apron_closeup", (0, 1.35, -2)),
            ("node_3c_steam_calliope_alcove", (-3.2, 1.68, -2.2)),
            ("node_3c_mutoscope_row", (3.2, 1.68, -1.6)),
            ("node_3c_back_baseboard_conduit", (3.8, 1.45, -0.4)),
        ],
    },
    "zone_3d_chandlery_office": {
        "spawn": (0, 0, 4.4),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_3d_chandlery_brass_deadbolt", (-2.2, 1.2, 5.8), 1.85, "bark", None),
            ("hotspot_3d_frosted_porthole_window", (-1.1, 1.5, 5.8), 1.85, "bark", None),
            ("hotspot_3d_flying_cloud_painting", (1.85, 1.65, -6.4), 1.9, "bark", None),
            ("hotspot_3d_ais_chart_plotter", (0, 1.05, -1.2), 2, "bark", None),
            ("hotspot_3d_dialogue_night_snoop_and_deepfake", (0.4, 1.2, -1.4), 2.1, "dialogue", None),
            ("hotspot_3d_dialogue_fail_wharf_snoop_caught", (-1.8, 1.2, 5.2), 1.9, "dialogue", None),
            ("hotspot_3d_puzzle_ais_spoof_trace", (-0.35, 1.05, -1.1), 2, "puzzle", None),
            ("hotspot_3d_puzzle_clipper_ship_safe", (2.2, 1.65, -6.45), 1.85, "puzzle", None),
            ("hotspot_3d_item_cloned_voicemail_microcassette", (2.25, 1.58, -6.38), 1.7, "item", None),
            ("hotspot_3d_clue_ais_marina_sdr_spoofer_log", (0.45, 1.06, -1.05), 1.8, "clue", None),
            ("hotspot_3d_clue_ship_watch_bells_cipher", (1.55, 1.62, -6.42), 1.8, "clue", None),
            ("hotspot_3d_to_3b_pier43_boardwalk", (-2, 1.1, 6), 2.2, "transition", "zone_3b_pier43_boardwalk"),
            ("hotspot_3d_to_3e_sheave_vault_trapdoor", (3.4, 0.25, 2.6), 1.9, "transition", "zone_3e_cable_sheave_vault"),
        ],
        "cameras": [  # (nodeId, position)
            ("node_3d_office_threshold", (-1.8, 1.65, 4.6)),
            ("node_3d_ais_chart_center", (0, 1.68, 1.4)),
            ("node_3d_ship_telegraphs_west", (-2, 1.65, -2.6)),
            ("node_3d_clipper_painting_north", (1.6, 1.68, -4.2)),
            ("node_3d_wall_safe_closeup", (2.2, 1.65, -5.3)),
            ("node_3d_shanghai_trapdoor_corner", (2.6, 1.6, 1.2)),
        ],
    },
    "zone_3e_cable_sheave_vault": {
        "spawn": (-1.5, 0, -5.6),
        "hotspots": [  # (hotspotId, position, radius, kind, targetZoneId)
            ("hotspot_3e_twelve_foot_sheaves", (-0.2, 0.75, -2.2), 2.3, "bark", None),
            ("hotspot_3e_600v_busbar_cage", (-5.7, 1.55, -1.8), 1.9, "bark", None),
            ("hotspot_3e_parasitic_lora_tap", (-5.68, 1.32, -0.95), 1.8, "bark", None),
            ("hotspot_3e_tidal_slip_trapdoor", (5.2, 1.4, 3.5), 2.1, "bark", None),
            ("hotspot_3e_dialogue_vault_investigation", (-1.2, 1.35, -3.8), 2.1, "dialogue", None),
            ("hotspot_3e_dialogue_fail_600v_arc", (-5.65, 1.6, -2.2), 1.9, "dialogue", None),
            ("hotspot_3e_puzzle_substation_sheave_tensioner", (-5.6, 1.45, -1.5), 2.1, "puzzle", None),
            ("hotspot_3e_puzzle_midnight_radar_navigation", (3.6, 0.95, 4.8), 2.2, "puzzle", None),
            ("hotspot_3e_item_rogue_lora_transceiver", (-5.65, 1.32, -0.92), 1.75, "item", None),
            ("hotspot_3e_item_pier43_fog_bell_mallet", (2.8, 0.75, 3.6), 1.75, "item", None),
            ("hotspot_3e_clue_substation_lora_wiretap", (-5.62, 1.35, -0.9), 1.8, "clue", None),
            ("hotspot_3e_to_3a_cable_turnaround_hatch", (-1.8, 1.8, -6.4), 2.1, "transition", "zone_3a_cable_turnaround"),
            ("hotspot_3e_to_3d_chandlery_office_trapdoor", (5.4, 1.8, 3.6), 2.1, "transition", "zone_3d_chandlery_office"),
            ("hotspot_3e_transit_to_7a_alcatraz_launch", (3.6, 0.85, 5.4), 2.4, "transition", "zone_7a_alcatraz_powerhouse"),
        ],
        "cameras": [  # (nodeId, position)
            ("node_3e_manhole_ladder_landing", (-1.6, 1.68, -5.8)),
            ("node_3e_sheave_gallery_center", (-0.2, 1.72, 0.8)),
            ("node_3e_600v_busbar_rack", (-4.4, 1.65, -1.8)),
            ("node_3e_lora_wiretap_closeup", (-4.9, 1.42, -0.95)),
            ("node_3e_hydraulic_tensioner_rig", (4.2, 1.65, -1.6)),
            ("node_3e_tidal_slip_mooring", (1.8, 1.55, 3.4)),
            ("node_3e_shanghai_trapdoor_ladder", (4.6, 1.65, 2.8)),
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


# Authored Blender-world faces. In-plane dimensions are width along the given
# vector, then height perpendicular to it and the outward normal.
UP, SOUTH, WEST, EAST = (0, 0, 1), (0, -1, 0), (-1, 0, 0), (1, 0, 0)
X_AXIS, Y_AXIS = (1, 0, 0), (0, 1, 0)
D = math.sqrt(0.5)
C8, S8 = math.cos(math.radians(8)), math.sin(math.radians(8))
C12, S12 = math.cos(math.radians(12)), math.sin(math.radians(12))
FLAT_SUPPORTS = [
    ("3a", "bell_contest_plaque", (4.409, 1.0, 1.316), (0.420, 0.192), WEST, Y_AXIS),
    ("3a", "tool_bench_kit / stall sign", (-6.13, 2.2, 1.625), (1.8, 0.65), WEST, Y_AXIS),
    ("3a", "car_stop / sign insert", (-1.95, -7.44, 2.425), (0.70, 0.45), SOUTH, X_AXIS),
    ("3a", "substation_hatch_collar_plate", (2.9875, -4.89, 0.013), (0.66, 0.255), UP, Y_AXIS),
    ("3a", "WharfOtisJournal / west page", (-5.283, 3.01, 0.992), (0.392, 0.148), UP, Y_AXIS),
    ("3a", "WharfOtisJournal / east page", (-5.117, 3.01, 0.992), (0.392, 0.148), UP, Y_AXIS),
    ("3b", "ferry_arch / cartouche", (0, 27.48, 6.975), (5.2, 0.85), SOUTH, X_AXIS),
    ("3b", "chowder_stand / menu board", (-6.7, 20.08, 2.175), (1.2, 0.45), SOUTH, X_AXIS),
    ("3b", "chowder_stand / ticket backing", (-5.81, 19.015, 1.2225), (0.66, 0.165), SOUTH, X_AXIS),
    ("3b", "chowder_stand / cork insert", (-6.92, 19.104, 1.99), (0.652, 0.40), SOUTH, X_AXIS),
    ("3b", "deck oven / regular crust label", (-7.17, 19.793, 1.524), (0.198, 0.030), SOUTH, X_AXIS),
    ("3b", "deck oven / extra-dark label", (-6.71, 19.793, 1.524), (0.198, 0.030), SOUTH, X_AXIS),
    ("3b", "fog_bell_delivery_plate", (-4.5 + 0.204 * D, 25.1 - 0.204 * D, 1.45),
     (0.196, 0.164), (D, -D, 0), (D, D, 0)),
    ("3b", "charter_radar_easel", (5.6, 19.095, 1.295), (0.90, 0.56), SOUTH, X_AXIS),
    ("3b", "charter_booth / fascia", (5.6, 19.24, 2.86), (2.2, 0.48), SOUTH, X_AXIS),
    ("3b", "shipping_crate_stencil", (4.2 + 0.412 * S8, 22.15 - 0.412 * C8, 0.36),
     (0.82, 0.454), (S8, -C8, 0), (C8, S8, 0)),
    ("3a", "arcade_sign / south fascia", (-24.0, 9.65, 3.025), (11.98, 0.53), SOUTH, X_AXIS),
    ("3b", "arcade_sign_e / east fascia", (-11.65, 18.7, 3.15), (3.18, 0.48), EAST, Y_AXIS),
    ("3c", "oracle_provenance_plate", (-22.266, 18.7, 0.84), (0.52, 0.12), EAST, Y_AXIS),
    ("3c", "steam_calliope_nameplate", (-21.735, 13.5, 1.75), (0.70, 0.18), EAST, Y_AXIS),
    ("3c", "mutoscope_marquee", (-21.318, 23.5, 1.75), (0.466, 0.24), EAST, Y_AXIS),
    ("3c", "pennant_pitch_marquee_and_target / marquee", (-22.807, 16.52, 2.075), (0.68, 0.17), EAST, Y_AXIS),
    ("3c", "pennant_pitch_marquee_and_target / target", (-22.68, 16.52, 1.7085), (0.498, 0.317), EAST, Y_AXIS),
    ("3b", "chn_sign / west fascia", (11.66, 19.6, 3.44), (4.38, 0.58), WEST, Y_AXIS),
    ("3d", "chn_ais_chart_plate", (19.6, 17.335, 1.452), (1.69, 1.30), UP, Y_AXIS),
    ("3d", "WharfHarborBinder / west page", (19.272, 16.08, 1.472), (0.412, 0.138), UP, Y_AXIS),
    ("3d", "WharfHarborBinder / east page", (19.428, 16.08, 1.472), (0.412, 0.138), UP, Y_AXIS),
    ("3d", "WharfWatchBellFrame / inset", (25.057, 16.12, 2.12), (0.428, 0.466), WEST, Y_AXIS),
    ("3e", "busbar_rack / enamel sign", (10.2, 0.31, -0.96), (0.92, 0.24), (0, 1, 0), X_AXIS),
    ("3e", "tensioner_station / dial face", (11.75, 0.51 + 0.034 * C12, -1.54 + 0.034 * S12),
     (0.170, 0.170), (0, C12, S12), X_AXIS),
]
FLAT_SUPPORTS += [
    ("3e", f"busbar_rack / {tag}", (10.152 + dx, -0.042, -1.5125), (0.14, 0.055), (0, 1, 0), X_AXIS)
    for tag, dx in (("#151-F", -1.08), ("#217-F", -0.70), ("#305-F", -0.26), ("#402-DC", 0.85), ("#118-GND", 1.20))
]

STORY_NODES = {
    "WharfSubstationWrench": ("3a", "turnaround_finds"),
    "WharfBellCharm": ("3a", "turnaround_finds"),
    "WharfOtisJournal": ("3a", "turnaround_finds"),
    "WharfCocoFogBar": ("3b", "counter_finds"),
    "WharfQuarterRoll": ("3b", "counter_finds"),
    "WharfChandleryDeadbolt": ("3b", "chandlery_lock"),
    "WharfOtisHexKey": ("3c", "arcade"),
    "WharfHarborBinder": ("3d", "chandlery"),
    "WharfWatchBellFrame": ("3d", "chandlery"),
    "WharfLoRaTransceiver": ("3e", "vault"),
    "WharfFogBellMallet": ("3e", "vault"),
}


def from_blender(p):
    return p[0], p[2], -p[1]


def local_vector(origin, vector):
    x, y, z = vector
    q = origin["yawQuarterTurns"]
    return ((x, y, z), (-z, y, x), (-x, y, -z), (z, y, -x))[q]


def local_point(origin, point):
    return local_vector(origin, _sub(point, origin["position"]))


def check_wharf_geometry(markers, zones, report):
    """Read the shipped GLB. Each support's centre and four corners must seat within 1 mm."""
    origins = {zid[5:7]: zone["origin"] for zid, zone in zones.items()}
    src = os.path.join(ROOT, "public", markers["glb"].lstrip("/"))
    gltf, blob = read_glb(src, with_bin=True)
    meshes = list(glb_triangles(gltf, blob))
    chunks = {c["chunkId"]: c for c in markers["chunks"]}
    nodes = {node for node, _, ts in meshes if ts and node.startswith("Wharf")}
    if nodes != set(STORY_NODES):
        err(f"geometry: story nodes missing {sorted(set(STORY_NODES) - nodes)}, unexpected {sorted(nodes - set(STORY_NODES))}")
    for node, (zone, chunk) in STORY_NODES.items():
        if node not in nodes:
            continue
        if node not in chunks[chunk]["nodes"]:
            err(f"geometry: {node} must be in chunk {chunk}")
        if node in markers["tierNodes"]["laptopOnly"] or node in markers["tierNodes"]["ultraOnly"]:
            err(f"geometry: {node} must also be available on Mobile")
        if report:
            origin = origins[zone]
            points = [local_point(origin, p) for name, _, ts in meshes if name == node for t in ts for p in t]
            low = tuple(min(p[i] for p in points) for i in range(3))
            high = tuple(max(p[i] for p in points) for i in range(3))
            centre = tuple((a + b) / 2 for a, b in zip(low, high))
            print(f"| `{node}` | {zone} | {coords(centre)} | {coords(low)} to {coords(high)} |")

    # Index the three coordinate-aligned normal directions and the few sloped
    # faces used by the dockside boards and tension dial.
    by_normal = {}
    for _, _, _, _, normal, _ in FLAT_SUPPORTS:
        if normal in by_normal:
            continue
        n = from_blender(normal)
        bins = {}
        for _, _, ts in meshes:
            for t in ts:
                dist = [_dot(n, p) for p in t]
                if max(dist) - min(dist) > 0.0004:
                    continue
                if _dot(_cross(_sub(t[1], t[0]), _sub(t[2], t[0])), n) > 0:
                    bins.setdefault(round(sum(dist) / 3, 3), []).append(t)
        by_normal[normal] = bins

    for zone, name, at, size, normal, width in FLAT_SUPPORTS:
        c, n, u = (from_blender(v) for v in (at, normal, width))
        v = _cross(n, u)
        plane = _dot(n, c)
        tris = [t for d in (-0.001, 0, 0.001)
                for t in by_normal[normal].get(round(plane + d, 3), ())]
        misses = []
        for x, y in ((0, 0), (-1, -1), (-1, 1), (1, -1), (1, 1)):
            # Inset the sampled corners by half a millimetre to avoid edge roundoff.
            p = tuple(c[i] + n[i] * 0.002 + u[i] * x * (size[0] / 2 - 0.0005)
                      + v[i] * y * (size[1] / 2 - 0.0005) for i in range(3))
            if not any(d is not None and abs(d - 0.002) <= 0.001
                       for d in (_ray_tri(p, tuple(-a for a in n), t) for t in tris)):
                misses.append((x, y))
        if misses:
            err(f"geometry: {zone} {name} seat misses on the exported plane at {misses}")
        if report:
            origin = origins[zone]
            lc = local_point(origin, c)
            ln = local_vector(origin, n)
            lu = local_vector(origin, u)
            print(f"| {zone} | `{name}` | {coords(lc)} | {size[0]:.4f} × {size[1]:.4f} | "
                  f"{coords(ln)} | {coords(lu)} | {_dot(ln, lc):.6f} |")

    if any(zid.startswith("zone_3e_") for zid in chunks["waterfront"]["visibleFromZones"]):
        err("geometry: the vault must not load the full waterfront by default")
    if any(light["kind"] == "point" and light.get("castShadow") for light in markers["lights"]):
        err("geometry: a point light casts a shadow")


def coords(p):
    return "[" + ", ".join(f"{0 if abs(a) < 0.0000005 else a:.6f}" for a in p) + "]"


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

    check_wharf_geometry(m, zones, "--handoff-tables" in sys.argv)
    print(f"validate: {len(STORY_NODES)} story nodes, {len(FLAT_SUPPORTS)} flat supports")

    for w in WARNINGS:
        print("validate WARN:", w)
    for e in ERRORS:
        print("validate FAIL:", e, file=sys.stderr)
    print(f"validate: {n_h} legacy hotspots, {n_c} camera nodes, {len(m['hotspots'])} hotspot overrides, "
          f"{len(m['cameraNodes'])} camera overrides, {len(m['doors'])} doors, {len(sup)} supports, {len(chains)} stairs")
    if ERRORS:
        print(f"validate: {len(ERRORS)} failure(s)", file=sys.stderr)
        return 1
    print("validate: level_3_wharf OK (staging, reachability, stairs, doors, zone gating)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
