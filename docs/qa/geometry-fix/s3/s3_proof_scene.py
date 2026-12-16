"""S3 outdoor kit proof scene (docs/11-geometry-and-look-spec.md, A2 to A4). Not a game level.

A rock face with rubble, skirt cards and boulders; a tree group with a hedge and a lawn; a
three-bay shopfront facade with two upper storeys. It is exported under the id of a real outdoor
level so the dev entry can show it with that level's sky and day and night looks, into a scratch
folder: nothing under public/ or src/ is written.

    BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
    "$BLENDER" --background --factory-startup --python-exit-code 1 \
        --python docs/qa/geometry-fix/s3/s3_proof_scene.py -- <out_root> [--only rock|trees|facade]

Then copy <out_root>/public/assets/levels/level_3_wharf.glb and
<out_root>/src/levels/data/level_3_wharf.markers.json over the repo copies FOR THE CAPTURE ONLY
(restore them with git checkout afterwards) and run s3_capture.mjs.

The committed stills were shot with three local, uncommitted changes that stand in for work owned
by other slices (README.md in this folder lists them): COLOR_0 written by the exporter (done here
through a wrapper, no kit edit), vertex colours switched on in src/levels/materials.ts, and the
back-face normal flip undone for cutout materials in src/scenes/shared/materials.tsx.
"""

import os
import sys

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", ".."))
sys.path.insert(0, os.path.join(REPO, "tools", "blender"))
import sotgg_kit as K  # noqa: E402
import sotgg_outdoor as O  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
# Ground cards (rock skirts, grass tufts) are shaded with their normals straight up, which needs the
# cutout shader to stop flipping normals on back faces (note for the materials owner). The proof
# stills were shot with that one line applied locally; pass --no-ground-bend for today's engine.
O.GROUND_CARD_BEND = "--no-ground-bend" not in ARGS
OUT = ARGS[0] if ARGS and not ARGS[0].startswith("--") else os.path.join(REPO, "tools", "blender", "_previews", "s3_proof")
ONLY = ARGS[ARGS.index("--only") + 1] if "--only" in ARGS else None
LEVEL_ID = "level_3_wharf"
ZONES = ["zone_3a_cable_turnaround", "zone_3b_pier43_boardwalk", "zone_3c_penny_arcade", "zone_3d_chandlery_office",
         "zone_3e_cable_sheave_vault"]
Z = ZONES[0]


def want(part):
    return ONLY is None or ONLY == part


K.reset_scene()

with K.chunk("waterfront", ZONES):
    # ground: one walkable slab; lawn north of the street, paving in front of the shops
    g = K.Geo()
    g.box((-60, -14, -0.3), (50, -4, 0.0), ("asphalt", None))
    g.box((12, -4, -0.3), (50, 12, 0.0), ("paving", "8d887e"))
    g.box((-60, -4, -0.3), (12, 60, 0.0), ("grass", None))
    g.box((12, 12, -0.3), (50, 60, 0.0), ("grass", None))
    g.build("proof_ground")
    K.nav_box("proof_ground", -60, -14, 50, 32, 0.0)
    K.marker_zone(Z, -60, -14, -2, 50, 60, 30)
    K.marker_origin(Z, (0, -8, 0))
    K.marker_spawn(Z, (0, -8, 0), 0.0)
    for i, zid in enumerate(ZONES[1:]):          # the level's other zones: parked out of sight
        x = 70 + 6 * i
        K.nav_box(f"proof_park_{i}", x, -2, x + 4, 2, 0.0)
        K.marker_zone(zid, x, -2, -1, x + 4, 2, 4)
        K.marker_origin(zid, (x + 2, 0, 0))
        K.marker_spawn(zid, (x + 2, 0, 0), 0.0)

    O.lawn("proof_lawn", -60, -4, 12, 32, 0.0, paths=[[(-22, -4), (-16, 8), (-2, 14), (10, 30)]])

    if want("rock"):
        g, gl = K.Geo(), K.Geo()
        cliff = [(-52, 20), (-40, 23), (-28, 21), (-18, 24)]
        O.crag_wall(g, cliff, -0.5, 9.0, O.ROCK, 41, recede=1.1, shell=gl, gl=gl, hero="auto")
        O.vertical_sheet(g, (-54, 26.5), (-16, 28.5), -0.5, 10.5, O.ROCK, 43, depth=1.0, cell=1.6)
        foot = [(p[0], p[1] - 3.2) for p in cliff]
        O.rubble(g, list(reversed(foot)), 0.0, seed=47, gl=gl, spread=2.2)
        O.rock_skirt(gl, foot, 0.0, kind="grass", seed=53, spread=0.9)
        O.rock_skirt(gl, [(-30, 12), (-27, 13.5), (-24, 12.5)], 0.0, kind="iceplant", seed=59, spread=0.6)
        for k in range(5):
            O.hex_column(g, -15.2 + 0.62 * k, 21.4 - 0.3 * (k % 2), -0.3, 2.2 + 0.5 * ((k * 7) % 3), 0.36, ("rock", "55524e"), 60 + k)
        g.build("proof_cliff")
        gl.build("proof_cliff_laptop", tier="laptop")
        O.boulder("proof_boulder_a", (-27, 12.6, 0), (2.4, 1.8, 1.5), hero="auto")
        O.boulder("proof_boulder_b", (-24.4, 11.2, 0), (1.1, 0.9, 0.7), hero="auto")
        O.boulder("proof_boulder_c", (-33, 9, 0), (1.6, 1.3, 1.0), hero="auto")
        # sea rock standing in water, for the wet band
        g = K.Geo()
        g.box((-59.8, 2, -0.02), (-44, 14, 0.03), ("tile", "2f4a55"))
        O.rock(g, (-52, 8, 0.55), (3.2, 2.4, 2.2), seed=71, subdiv=3, ledges=0.08)
        O.rock(g, (-48.5, 10.5, 0.3), (1.6, 1.3, 1.0), seed=73, subdiv=3)
        wet = g.build("proof_sea_rock")
        O.paint([wet], water_z=0.0)

    if want("trees"):
        path = [(-22, -4), (-16, 8), (-2, 14), (10, 30)]
        O.tree("proof_plane_a", (1.5, 15.0, 0), kind="plane", height=7.5)
        O.tree("proof_plane_b", (7.5, 21.5, 0), kind="plane", height=6.5)
        O.tree("proof_cypress_a", (-6.0, 22.0, 0), kind="cypress", height=9.0, lean_deg=20)
        O.tree("proof_cypress_b", (-12.5, 27.0, 0), kind="cypress", height=7.5, lean_deg=35)
        O.tree("proof_euc_a", (3.0, 27.0, 0), kind="eucalyptus", height=14.0)
        O.tree("proof_euc_b", (-2.0, 30.0, 0), kind="eucalyptus", height=12.0)
        O.tree("proof_pine_a", (9.5, 28.5, 0), kind="pine", height=9.0)
        for k in range(7):
            O.tree_far(f"proof_far_{k}", (-20 + 9 * k, 56 + 2 * (k % 3), 0), kind=("cypress", "eucalyptus", "pine")[k % 3],
                       height=9 + 2 * (k % 3), lean_deg=20)
        O.hedge("proof_hedge", (-9.0, 9.2, 0.0), (5.0, 10.1, 1.25))
        O.hedge("proof_hedge_b", (5.0, 9.2, 0.0), (5.9, 4.0, 1.25))
        O.shrub("proof_shrub_a", (-3.5, 12.0, 0), radius=0.8, height=1.0)
        O.shrub("proof_shrub_b", (-1.8, 11.6, 0), radius=0.55, height=0.7)
        O.shrub("proof_shrub_c", (4.2, 13.2, 0), radius=1.0, height=1.3)
        O.grass_tufts("proof_tufts", [path], count=120, reach=8.0, inside=(-58, -3.5, 11.5, 31.5),
                      avoid=[(-9.5, 8.8, 6.3, 10.5)])

    if want("facade"):
        AWN = ("velvet", "6a3040")
        O.facade("proof_shop", 16.0, 26.4, 12.0, 0.0, storeys=3, style="brick", awning=AWN, door_at=0.72, shop_bays=3,
                 sign=("paintedTimber", "2f4a44"))
        O.facade("proof_shed", 27.0, 37.0, 12.0, 0.0, storeys=2, style="siding", ground="windows", cornice=0.3, parapet=0.0)
        O.facade("proof_far", 39.0, 49.0, 12.0, 0.0, storeys=3, style="stucco", far=True)
        g = K.Geo()                                    # building bodies start on the facade's back line
        yb = 12.0 + O.FACADE_BACK
        g.box((16.0, yb, 0.0), (26.4, 24.0, 10.7), ("redBrick", "8a4a3c"))
        g.box((27.0, yb, 0.0), (37.0, 24.0, 6.9), (O.siding_kind(), "8a9a8a"))
        g.box((39.0, yb, 0.0), (49.0, 24.0, 10.7), ("stucco", "cfc4ae"))
        g.build("proof_bodies")
        for i, lx in enumerate((18.5, 31.5)):
            bulb = K.street_lamp(f"proof_lamp_{i}", (lx, 8.6, 0.0))
            K.marker_light(f"proof_lamp_{i}", "point", bulb, zone_ids=[Z], pool=True)

O.paint()

if "--no-vertex-colour" not in ARGS:
    # Today's exporter is called with export_vertex_color="NONE". Until the kit asks for COLOR_0
    # (note for S1), the proof build overrides that one argument without editing sotgg_kit.py.
    class _Gltf:
        def __init__(self, real):
            self._real = real

        def __getattr__(self, name):
            return _Gltf(getattr(self._real, name))

        def __call__(self, *a, **kw):
            if "export_vertex_color" in kw:
                # the merged STATIC_ meshes are new datablocks: name their active colour attribute
                for o in _REAL_BPY.context.selected_objects:
                    attr = o.data.color_attributes.get(O.COLOR_ATTR) if o.type == "MESH" else None
                    if attr is not None:
                        o.data.color_attributes.active_color = attr
                        o.data.color_attributes.render_color_index = list(o.data.color_attributes).index(attr)
                kw["export_vertex_color"] = "ACTIVE"
                kw["export_all_vertex_colors"] = False
                kw["export_active_vertex_color_when_no_material"] = True
            return self._real(*a, **kw)

    class _Bpy:
        ops = _Gltf(K.bpy.ops)

        def __getattr__(self, name):
            return getattr(_REAL_BPY, name)

    _REAL_BPY = K.bpy
    K.bpy = _Bpy()

K.export_level(LEVEL_ID, out_root=OUT)
