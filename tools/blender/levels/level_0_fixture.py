"""level_0_fixture: Phase 2 pipeline fixture (docs/specs/phase2-level-pipeline.md section 8).

Two rooms on two floors:
- zone_fixture_a: tall stair hall (6 x 5 m, 4.6 m ceiling) with a fireplace, table, pendant lamp and
  a 12-step stair (0.18 m rise x 0.27 m run) up the north wall to a landing at 2.16 m.
- zone_fixture_b: study (4 x 5 m, floor at 2.16 m) reached through a hinged door off the landing,
  with a sash window, bookshelf, desk and table lamp.

Run: tools/blender/build-level.sh level_0_fixture [--previews]
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import sotgg_kit as K  # noqa: E402

LEVEL_ID = "level_0_fixture"
ZA, ZB = "zone_fixture_a", "zone_fixture_b"
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

RISE, RUN, STEPS = 0.18, 0.27, 12
UPPER = RISE * STEPS  # 2.16
T = 0.12              # wall thickness per room (shared partitions are 2T)

K.reset_scene()

# ------------------------------------------------------------------ hall (zone a)
HALL = dict(x0=0.0, y0=0.0, x1=6.0, y1=5.0)
with K.chunk("hall", [ZA, ZB]):  # the study looks back down onto the landing
    hall_door = K.opening("e", offset=3.85, width=0.92, height=2.1, sill=UPPER, kind="door")
    K.room("hall", HALL["x0"], HALL["y0"], HALL["x1"], HALL["y1"], 0.0, 4.6,
           floor_mat="woodFloor", wall_mat=("wallpaper", "6e3f3a"), ceil_mat="plaster",
           openings=[hall_door], wall_t=T, wainscot=("s", "w"))

    K.fireplace("hall_fireplace", at=(3.0, 0.0, 0.0), facing="n", breast_top=4.6, wall_mat=("wallpaper", "6e3f3a"))
    K.mantel_clock("HL_mantel_clock", at=(3.0, 0.52, 1.185), facing="n")
    K.table("hall_table", at=(2.3, 2.5, 0.0), size=(1.4, 0.85))
    K.rug("hall_rug", 1.0, 1.4, 3.6, 3.6, 0.0, tint="6b2a2a", border="2e2a44")
    bulb_a = K.pendant_lamp("hall_pendant", (3.0, 2.5, 4.6), drop=1.15)

    stair = K.stairs("hall_stair", start=(1.56, 4.5, 0.0), direction="e", rise=RISE, run=RUN, width=1.0,
                     steps=STEPS, open_side="right")
    K.landing("hall_landing", 4.8, 3.5, 6.0, 5.0, UPPER, base_z=0.0, enclose=("s", "w"))
    nx, ny, _ = stair["top_newel_right"]
    K.balustrade("hall_landing_rail_w", (nx, ny), (nx, 3.56), UPPER, newel_start=False, newel_end=True)
    K.balustrade("hall_landing_rail_s", (nx, 3.56), (5.995, 3.56), UPPER, newel_start=False, newel_end=False)


# ------------------------------------------------------------------ study (zone b)
BX0 = HALL["x1"] + 2 * T  # 6.24
with K.chunk("study", [ZA, ZB]):  # visible from the landing through the door
    study_door = K.opening("w", offset=3.85, width=0.92, height=2.1, sill=0.0, kind="door")
    study_window = K.opening("e", offset=1.9, width=1.0, height=1.6, sill=0.95, kind="window", lites=(2, 2))
    K.room("study", BX0, 0.0, BX0 + 4.0, 5.0, UPPER, 3.0,
           floor_mat="woodFloor", wall_mat=("wallpaper", "3f4a3a"), ceil_mat="plaster",
           openings=[study_door, study_window], wall_t=T, wainscot=True)
    K.door("fixture_door", study_door, kind="hinged", from_zone=ZA, to_zone=ZB, hinge="low")

    K.bookshelf("study_bookshelf", at=(BX0 + 2.0, 5.0, UPPER), facing="s", width=1.4, height=2.2)
    K.table("study_desk", at=(BX0 + 2.2, 2.2, UPPER), size=(1.2, 0.7))
    K.rug("study_rug", BX0 + 0.8, 1.0, BX0 + 3.4, 3.6, UPPER, tint="2e3a5a", border="5a3a1e")
    bulb_b = K.table_lamp("study_lamp", (BX0 + 2.62, 2.3, UPPER + 0.76))
    K.bevel_box("HL_ledger_book", (BX0 + 1.9, 2.05, UPPER + 0.76), (BX0 + 2.22, 2.28, UPPER + 0.805),
                ("rug", "4a1f1a"), bevel=0.006, segments=2, highlight=True)


# ------------------------------------------------------------------ markers
K.marker_zone(ZA, 0.0, 0.0, -0.1, HALL["x1"] + T, 5.0, 4.6)
K.marker_zone(ZB, HALL["x1"] + T, 0.0, UPPER - 0.1, BX0 + 4.0, 5.0, UPPER + 3.0)
K.marker_origin(ZA, (0.0, 0.0, 0.0), 0)
K.marker_origin(ZB, (BX0, 0.0, UPPER), 0)
K.marker_spawn(ZA, (1.0, 1.2, 0.0), yaw_rad=-math.pi / 4)
K.marker_spawn(ZB, (BX0 + 1.0, 4.2, UPPER), yaw_rad=math.pi)

K.marker_hotspot("fixture_mantel_clock", ZA, (3.0, 0.52, 1.33), radius=1.6, highlight=["HL_mantel_clock"])
K.marker_hotspot("fixture_ledger", ZB, (BX0 + 2.06, 2.16, UPPER + 0.82), radius=1.4, highlight=["HL_ledger_book"])

K.marker_camera(ZA, "hall_overview", (0.6, 0.6, 1.62), (4.6, 4.0, 1.4))
K.marker_camera(ZB, "study_overview", (BX0 + 3.6, 0.5, UPPER + 1.62), (BX0 + 1.0, 4.6, UPPER + 0.9))

K.marker_light("hall_pendant", "point", tuple(bulb_a), color="ffd9a0", intensity=8.0, distance=9.0, zone_ids=[ZA])
K.marker_light("study_lamp", "point", tuple(bulb_b), color="ffcf8a", intensity=5.0, distance=6.0, zone_ids=[ZB])
K.marker_light("study_window", "spot", (BX0 + 5.5, 2.4, UPPER + 2.4), color="cfdcff", intensity=30.0, distance=10.0,
               zone_ids=[ZB], target=(BX0 + 2.0, 2.4, UPPER), angle_rad=0.55, cast_shadow=True, min_tier="laptop")

K.export_level(LEVEL_ID)

if "--previews" in ARGS:
    K.render_preview("level_0_fixture/hall.png", (0.5, 0.4, 1.65), (4.0, 4.2, 1.3))
    K.render_preview("level_0_fixture/fireplace.png", (3.0, 3.2, 1.5), (3.0, 0.0, 1.0), lens=24)
    K.render_preview("level_0_fixture/stair.png", (0.6, 2.6, 1.2), (3.4, 4.4, 1.2), lens=22)
    K.render_preview("level_0_fixture/door.png", (4.3, 3.3, UPPER + 1.6), (6.2, 4.3, UPPER + 1.0), lens=22)
    K.render_preview("level_0_fixture/study.png", (BX0 + 3.7, 0.4, UPPER + 1.6), (BX0 + 1.4, 4.5, UPPER + 1.0))
    K.render_preview("level_0_fixture/window.png", (BX0 + 1.4, 1.6, UPPER + 1.4), (BX0 + 4.0, 2.4, UPPER + 1.3), lens=26)
