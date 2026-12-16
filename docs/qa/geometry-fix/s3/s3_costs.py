"""Triangle and material cost of each S3 kit piece, per tier. Prints a markdown table.

    "$BLENDER" --background --factory-startup --python-exit-code 1 --python docs/qa/geometry-fix/s3/s3_costs.py

Mobile = objects with no tier tag (drawn on every tier). Laptop = Mobile + Laptop-tagged objects
(Ultra is the same as Laptop for every piece here). "mats" = distinct materials per tier, which
is the piece's draw calls if it were alone in its chunk; in a level each material is one draw
call per chunk and tier however many pieces share it.
"""

import os
import sys

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", ".."))
sys.path.insert(0, os.path.join(REPO, "tools", "blender"))
import bpy  # noqa: E402
import sotgg_kit as K  # noqa: E402
import sotgg_outdoor as O  # noqa: E402


def measure(label, build):
    K.reset_scene()
    build()
    tris = {"mobile": 0, "laptop": 0}
    mats = {"mobile": set(), "laptop": set()}
    for o in bpy.data.objects:
        if o.type != "MESH" or K._is_marker(o.name):
            continue
        n = K._tri_count(o.data)
        used = {o.data.materials[p.material_index].name for p in o.data.polygons}
        t = o.get("sotgg_tier", "mobile")
        tris["laptop"] += n
        mats["laptop"] |= {(t, m) for m in used}
        if t == "mobile":
            tris["mobile"] += n
            mats["mobile"] |= {(t, m) for m in used}
    print(f"| {label} | {tris['mobile']} | {len(mats['mobile'])} | {tris['laptop']} | {len(mats['laptop'])} |")


def geo2(fn):
    def build():
        g, gl = K.Geo(), K.Geo()
        fn(g, gl)
        g.build("piece")
        gl.build("piece_laptop", tier="laptop")
    return build


print("| piece | Mobile tris | Mobile mats | Laptop tris | Laptop mats |")
print("| --- | --- | --- | --- | --- |")
PIECES = [
    ("boulder 2.4 m", lambda: O.boulder("b", (0, 0, 0), (2.4, 1.8, 1.5))),
    ("boulder 2.4 m, hero", lambda: O.boulder("b", (0, 0, 0), (2.4, 1.8, 1.5), hero=True)),
    ("crag_block, shell subdiv 3", geo2(lambda g, gl: O.crag_block(g, gl, (0, 0, 0), (4.6, 3.0, 3.2), O.ROCK, 1))),
    ("crag_block, shell subdiv 2", geo2(lambda g, gl: O.crag_block(g, gl, (0, 0, 0), (4.6, 3.0, 3.2), O.ROCK, 1, shell_subdiv=2))),
    ("crag_wall 36 m x 9.5 m, hero shells", geo2(lambda g, gl: O.crag_wall(g, [(0, 0), (36, 0)], 0, 9.5, O.ROCK, 41, recede=1.1, shell=gl, gl=gl, hero=lambda x, y, z: True))),
    ("vertical_sheet 38 m x 11 m, cell 1.6", geo2(lambda g, gl: O.vertical_sheet(g, (0, 0), (38, 0), 0, 11, O.ROCK, 43, cell=1.6))),
    ("hex_column", geo2(lambda g, gl: O.hex_column(g, 0, 0, 0, 2.5, 0.36, O.ROCK, 1))),
    ("rubble, 40 m of cliff foot", geo2(lambda g, gl: O.rubble(g, [(0, 0), (40, 0)], seed=47, gl=gl))),
    ("rock_skirt, 40 m", geo2(lambda g, gl: O.rock_skirt(gl, [(0, 0), (40, 0)], seed=53))),
    ("lawn 40 x 30 m, cell 2", lambda: O.lawn("l", 0, 0, 40, 30)),
]
if hasattr(O, "tree_far"):
    PIECES += [
        ("tree plane 7.5 m", lambda: O.tree("t", (0, 0, 0), kind="plane", height=7.5)),
        ("tree cypress 9 m", lambda: O.tree("t", (0, 0, 0), kind="cypress", height=9.0, lean_deg=20)),
        ("tree eucalyptus 14 m", lambda: O.tree("t", (0, 0, 0), kind="eucalyptus", height=14.0)),
        ("tree pine 9 m", lambda: O.tree("t", (0, 0, 0), kind="pine", height=9.0)),
        ("tree plane, cards=False", lambda: O.tree("t", (0, 0, 0), kind="plane", height=7.5, cards=False)),
        ("tree_far", lambda: O.tree_far("t", (0, 0, 0), kind="cypress")),
        ("shrub", lambda: O.shrub("s", (0, 0, 0))),
        ("hedge 10 m", lambda: O.hedge("h", (0, 0, 0), (10, 0.9, 1.25))),
        ("grass_tufts, 120", lambda: O.grass_tufts("g", [[(0, 0), (40, 0)]], count=120)),
    ]
if hasattr(O, "facade"):
    PIECES += O.COST_PIECES if hasattr(O, "COST_PIECES") else []
for label, build in PIECES:
    measure(label, build)
