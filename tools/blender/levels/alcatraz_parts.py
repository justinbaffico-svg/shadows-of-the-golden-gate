"""alcatraz_parts: landmark builders for level_7_alcatraz (Alcatraz at midnight, Act V).

Original designs in the general spirit of the island's architecture: industrial steel windows,
a powerhouse with turbine-generator sets, a horizontal fire-tube boiler, a dead-front switchboard
with dials and knife switches; three-tier steel cell blocks (barred fronts, fold-down bunks, toilets,
basins, shelves, folded blankets), galleries and a caged gun gallery; island buildings (lighthouse,
water tower, a burned-out residence, a sally-port guardhouse, a dock barracks); boats; the brick
citadel's casemate dressing. Masonry walls, arches, vaults, flights, lanterns and ordnance come from
`fort_point_parts` (imported, unchanged).

Conventions follow sotgg_kit (README "Conventions"): Blender Z-up metres, Mobile geometry first and
Laptop detail on top, trims of another material >= 10-12 mm proud of the face they dress, things on
the ground sink 2-5 cm into it, no two faces of different materials facing the same way within 8 mm.
"""

import math

import bmesh
import bpy
from mathutils import Matrix, Vector

import sotgg_kit as K
import fort_point_parts as FP
import level_5a_lands_end_parts as LE

tr, rz, rx, ry = LE.tr, LE.rz, LE.rx, LE.ry
fbm, rnd_seq = LE.fbm, LE.rnd_seq


def tube(g, p0, p1, r, mat, seg=8):
    LE.tube(g, p0, p1, r, mat, segments=seg)


def cyl(g, center, r, h, mat, seg=10, M=None, axis="z"):
    """Closed cylinder; `center` = centre of the bottom cap (axis z) or of the axis (axis x / y)."""
    if axis == "z":
        g.lathe([(0.0, 0.0), (r, 0.0), (r, h), (0.0, h)], center, mat, segments=seg, M=M)
        return
    cx, cy, cz = center
    R = ry(math.pi / 2) if axis == "x" else rx(-math.pi / 2)
    Mm = (M if M is not None else Matrix.Identity(4)) @ tr(cx, cy, cz) @ R @ tr(0, 0, -h / 2)
    g.lathe([(0.0, 0.0), (r, 0.0), (r, h), (0.0, h)], (0, 0, 0), mat, segments=seg, M=Mm, phase=math.pi / seg + 0.11)


def ring(R, r, nu, nv):
    return LE._p_ring(R, r, nu, nv)


def clock_numerals(g, face, radius, material):
    """Bake the institutional clock's upright hour numerals from Blender's bundled font."""
    font = bpy.data.curves.new("times_square_numerals", "FONT")
    font.resolution_u = 4
    font.size = radius * 0.25
    font.offset = radius * 0.005
    obj = bpy.data.objects.new("times_square_numerals", font)
    bpy.context.scene.collection.objects.link(obj)
    depsgraph = bpy.context.evaluated_depsgraph_get()

    for hour in range(1, 13):
        font.body = str(hour)
        depsgraph.update()
        evaluated = obj.evaluated_get(depsgraph)
        mesh = evaluated.to_mesh()
        glyph = bmesh.new()
        glyph.from_mesh(mesh)
        evaluated.to_mesh_clear()

        # Use the visible bounds so a single digit and a pair are centred the same way.
        cx = (min(v.co.x for v in glyph.verts) + max(v.co.x for v in glyph.verts)) / 2
        cy = (min(v.co.y for v in glyph.verts) + max(v.co.y for v in glyph.verts)) / 2
        angle = math.tau * hour / 12
        x = radius * 0.66 * math.sin(angle)
        y = radius * 0.66 * math.cos(angle)
        g.add(glyph, material, face @ tr(x - cx, y - cy, 0.010), recalc=False)

    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.curves.remove(font)


def hatch_lock(g, at, iron, brass):
    """A top-facing brass escutcheon with a real opening over a recessed iron lock case."""
    x, y, z = at
    g.box((x - 0.14, y - 0.118, z - 0.024), (x + 0.14, y + 0.118, z), iron,
          bevel=0.008)

    # Each half of the plate meets on the centreline around the round mouth and narrow stem.
    half_w, half_h, chamfer = 0.122, 0.102, 0.016
    radius, mouth_y, stem_half_w = 0.032, 0.019, 0.017
    arc_end = -math.acos(stem_half_w / radius)
    arc = [math.pi / 2 + (arc_end - math.pi / 2) * i / 8 for i in range(9)]
    half_plate = [(0, -half_h), (half_w - chamfer, -half_h), (half_w, -half_h + chamfer),
                  (half_w, half_h - chamfer), (half_w - chamfer, half_h), (0, half_h)]
    half_plate.extend((radius * math.cos(a), mouth_y + radius * math.sin(a)) for a in arc)
    half_plate.extend(((stem_half_w, -0.059), (0, -0.059)))
    for side in (-1, 1):
        g.prism([(side * a, b) for a, b in half_plate], (x, y, z),
                (1, 0, 0), (0, 1, 0), (0, 0, 0.027), brass)
        for end in (-1, 1):
            g.lathe([(0, 0), (0.010, 0), (0.010, 0.008), (0.006, 0.011), (0, 0.011)],
                    (x + side * 0.090, y + end * 0.075, z + 0.027), iron, segments=8)


# ============================================================================ industrial steel windows


def _is_window_mat(m):
    return isinstance(m, (tuple, list)) and str(m[0]).startswith("window:")


_PANE_CELL = [0]


def lit_pane(g, lo, hi, material, M=None):
    """One-bay lit window pane, as `O.lit_pane(g, lo, hi, material, bays=1, M=M)` but with U shifted by a
    running integer per call. Workaround: the `window:*` shader seeds each pane's room (lit or dark, tint)
    from floor(UV), so every one-bay `O.lit_pane` lands in cell (0, 0) and all of them come out the same
    (on this level: every barracks room dark). Shifting U by whole units gives each pane its own cell and
    leaves the look inside the cell unchanged. Deterministic: panes are numbered in build order. The shader
    also blacks out the rooms of cells whose seed is under 0.3; a level picks its lit windows itself, so
    cells with a dark seed are skipped (the hash below is the shader's `sotggWHash(cellId + 3.7)`)."""
    def seed(cx, cy):
        px, py = cx + 3.7, cy + 3.7
        px, py = (px * 0.1031) % 1.0, (py * 0.1030) % 1.0
        d = px * (py + 33.33) + py * (px + 33.33)
        px, py = px + d, py + d
        return ((px + py) * px) % 1.0

    _PANE_CELL[0] += 1
    while seed(_PANE_CELL[0], 0.0) < 0.35:      # 0.05 margin for float32 in the shader
        _PANE_CELL[0] += 1
    cell = _PANE_CELL[0]
    x0, y0, z0 = (min(a, b) for a, b in zip(lo, hi))
    x1, y1, z1 = (max(a, b) for a, b in zip(lo, hi))
    along_x = (x1 - x0) >= (y1 - y0)
    width = max((x1 - x0) if along_x else (y1 - y0), 1e-6)
    dz = max(z1 - z0, 1e-6)

    def uv(co, _nrm):
        u = ((co.x - x0) if along_x else (co.y - y0)) / width
        return (cell + u, 1.0 - (co.z - z0) / dz)

    g.box((x0, y0, z0), (x1, y1, z1), material, M, uv=uv)


def steel_window(T, axis, c_face, out_sign, a0, a1, z0, z1, wall_t, frame, glass, cols=4, rows=5, behind=None, sill=None,
                 lintel=None, inner=None, outer=None):
    """Multi-light steel window in a wall opening a0..a1 x z0..z1 (the wall is already cut). `c_face` = the
    outer face coordinate, `out_sign` = +1 if the outer face looks towards +c. The glazing sits 0.12 m in
    from the outer face; frame and glazing bars stand >= 12 mm proud of the glass on both sides. `behind` =
    material of a backing panel 0.35 m behind the glass (a lit or dark room; a `("window:<style>", hex)`
    material is built by `lit_pane`, the O.lit_pane UV contract), `sill` / `lintel` materials of a projecting concrete sill and a
    proud lintel band. Laptop adds a second, finer muntin grid.
    `outer` (Phase 4c): split glazing for a pane seen from both sides. The inner leaf keeps `glass` (what
    the room sees), the outer leaf is a `lit_pane` of `outer` (e.g. `("window:frost", hex)`, what the
    island sees at night); the two leaves stand 10 mm apart, so no face pair is within the coplanar gap."""
    g, gl = T["mobile"], T["laptop"]
    M = FP.wall_frame(axis, c_face)
    s = out_sign
    reveal = min(0.2, wall_t - 0.08)      # docs/11 B4-6: the glass sits 0.2 m inside the outer face (thin walls less)
    d_g = -s * reveal                     # glass plane (towards the inside from the outer face)

    def dbox(a_lo, a_hi, d_lo, d_hi, zz0, zz1, mat, geo=g):
        geo.box((a_lo, min(d_lo, d_hi), zz0), (a_hi, max(d_lo, d_hi), zz1), mat, M)

    if outer is None:
        dbox(a0 + 0.02, a1 - 0.02, d_g - 0.004, d_g + 0.004, z0 + 0.02, z1 - 0.02, glass)
    else:
        dbox(a0 + 0.02, a1 - 0.02, d_g - s * 0.007, d_g - s * 0.003, z0 + 0.02, z1 - 0.02, glass)
        lo_d, hi_d = sorted((d_g + s * 0.003, d_g + s * 0.007))
        lit_pane(g, (a0 + 0.02, lo_d, z0 + 0.02), (a1 - 0.02, hi_d, z1 - 0.02), outer, M=M)
    fw = 0.06
    for (aa0, aa1, zz0, zz1) in ((a0, a0 + fw, z0, z1), (a1 - fw, a1, z0, z1), (a0 + fw, a1 - fw, z0, z0 + fw),
                                 (a0 + fw, a1 - fw, z1 - fw, z1)):
        dbox(aa0, aa1, d_g - 0.03, d_g + 0.03, zz0, zz1, frame)
    w, h = a1 - a0, z1 - z0
    for i in range(1, cols):
        a = a0 + w * i / cols
        dbox(a - 0.016, a + 0.016, d_g - 0.022, d_g + 0.022, z0 + fw, z1 - fw, frame)
    for j in range(1, rows):
        z = z0 + h * j / rows
        dbox(a0 + fw, a1 - fw, d_g - 0.02, d_g + 0.02, z - 0.014, z + 0.014, frame)
    # Laptop: a hopper sash outline in the middle row and a finer bar between the muntins
    for i in range(cols):
        a = a0 + w * (i + 0.5) / cols
        dbox(a - 0.008, a + 0.008, d_g - 0.016, d_g + 0.016, z0 + fw, z1 - fw, frame, gl)
    if behind is not None:
        d_b = -s * max(wall_t + 0.1, reveal + 0.5)      # the interior card stands 0.5 m behind the glass
        if _is_window_mat(behind):
            lit_pane(g, (a0 - 0.13, d_b - 0.02, z0 - 0.13), (a1 + 0.13, d_b + 0.02, z1 + 0.13), behind, M=M)
            behind = inner or ("concrete", "1c2024")
        else:
            dbox(a0 - 0.13, a1 + 0.13, d_b - 0.02, d_b + 0.02, z0 - 0.13, z1 + 0.13, behind)
        # reveal liners from the inner face to the backing panel (a shallow room box, no gaps to the void)
        di, db = -s * wall_t, d_b
        for aa0, aa1 in ((a0 - 0.1, a0 - 0.08), (a1 + 0.08, a1 + 0.1)):
            dbox(aa0, aa1, di, db, z0 - 0.1, z1 + 0.1, inner or behind)
        dbox(a0 - 0.1, a1 + 0.1, di, db, z1 + 0.08, z1 + 0.1, inner or behind)
        dbox(a0 - 0.1, a1 + 0.1, di, db, z0 - 0.1, z0 - 0.08, inner or behind)
        # ceiling line: a pale band along the head of the card, where the room's ceiling meets the back wall
        dbox(a0 - 0.07, a1 + 0.07, d_b + s * 0.025, d_b + s * 0.04, z1 + 0.068 - 0.2, z1 + 0.068, ("concrete", "8e8a82"))
    if sill is not None:
        # sloped sill: the top falls away from the glass so rain runs off, projecting 0.12 m
        g.prism([(-s * 0.06, z0 - 0.07), (s * 0.12, z0 - 0.07), (s * 0.12, z0 - 0.035), (-s * 0.06, z0 + 0.012)],
                (a0 - 0.08, 0, 0), (0, 1, 0), (0, 0, 1), (a1 - a0 + 0.16, 0, 0), sill, M)
    if lintel is not None:
        dbox(a0 - 0.18, a1 + 0.18, 0.0, s * 0.03, z1 + 0.02, z1 + 0.3, lintel)


# ============================================================================ powerhouse machinery


def generator_set(T, at, facing, housing=("paintedTimber", "4a5a52"), iron="castIron", copper="copper", brass="brass",
                  length=4.4, collide=True, name=None):
    """Turbine-generator set on a concrete plinth: a ribbed generator housing (horizontal drum) with end
    bells, a heavy flywheel on the shaft, bearing pedestals, an exciter and a turbine casing with a steam
    inlet. Origin `at` = plinth centre at floor level; the shaft runs along local X; `facing` = the
    walkway side (local +Y)."""
    g, gl = T["mobile"], T["laptop"]
    M = K.frame(at, facing)
    Lh = length / 2
    g.box((-Lh - 0.3, -0.85, -0.05), (Lh + 0.3, 0.85, 0.42), ("concrete", "7a7a74"), M, bevel=0.03, segments=1)
    zs = 1.25                                                     # shaft height
    # generator drum
    g.add(K._p_lathe([(0.0, -0.9), (0.62, -0.9), (0.78, -0.75), (0.8, 0.75), (0.62, 0.9), (0.0, 0.9)], segments=12),
          housing, M @ tr(-0.2, 0, zs) @ ry(math.pi / 2))
    for k in range(5):                                            # cooling ribs
        x = -0.85 + k * 0.33
        g.add(K._p_lathe([(0.79, -0.03), (0.86, -0.03), (0.86, 0.03), (0.79, 0.03)], segments=12), housing,
              M @ tr(x, 0, zs) @ ry(math.pi / 2))
    g.box((-1.0, -0.62, 0.42), (0.6, 0.62, zs - 0.55), housing, M)         # feet / cradle
    # turbine casing (lower half at the far end) and steam chest
    g.add(K._p_lathe([(0.0, -0.6), (0.5, -0.6), (0.62, -0.2), (0.6, 0.6), (0.0, 0.6)], segments=10), iron,
          M @ tr(Lh - 0.75, 0, zs) @ ry(math.pi / 2))
    g.box((Lh - 1.3, -0.5, 0.42), (Lh - 0.2, 0.5, zs - 0.4), iron, M)
    cyl(g, (Lh - 0.75, 0.0, zs + 0.55), 0.16, 0.9, iron, seg=8, M=M)
    # shaft, bearings, flywheel between generator and turbine
    cyl(g, (0.0, 0.0, zs), 0.09, length - 0.2, ("castIron", "6a6e70"), seg=8, M=M, axis="x")
    for x in (-Lh + 0.15, 0.95, Lh - 1.45):
        g.box((x - 0.14, -0.3, 0.42), (x + 0.14, 0.3, zs + 0.14), iron, M, bevel=0.02, segments=1)
    fx = 0.95 + 0.42
    g.add(ring(0.9, 0.11, 18, 6), housing, M @ tr(fx, 0, zs) @ ry(math.pi / 2))
    cyl(g, (fx, 0.0, zs), 0.22, 0.24, brass, seg=10, M=M, axis="x")
    for k in range(6):                                            # spokes
        a = k * math.pi / 3
        g.box((fx - 0.04, -0.035, 0.2), (fx + 0.04, 0.035, 0.82), housing, M @ tr(0, 0, zs) @ rx(a))
    # exciter at the near end, copper brush gear
    cyl(g, (-Lh + 0.15, 0.0, zs), 0.36, 0.5, housing, seg=10, M=M, axis="x")
    gl.add(ring(0.38, 0.03, 12, 4), copper, M @ tr(-Lh + 0.42, 0, zs) @ ry(math.pi / 2))
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        gl.box((-Lh + 0.38, -0.025, 0.37), (-Lh + 0.46, 0.025, 0.46), copper, M @ tr(0, 0, zs) @ rx(a))
    # name plate and gauge on the walkway side
    gl.box((-0.6, 0.79, zs + 0.15), (0.2, 0.81, zs + 0.4), brass, M)
    gl.add(K._p_lathe([(0.0, 0.0), (0.09, 0.0), (0.09, 0.04), (0.0, 0.05)], segments=10), ("porcelain", "f0ead8"),
           M @ tr(Lh - 0.75, 0.62, zs + 0.2) @ rx(-math.pi / 2))
    lo, hi = K._aabb(M, -Lh - 0.3, -0.9, 0.0, Lh + 0.3, 0.9, zs + 0.95)
    if collide:
        K.col_box(name or "genset", *lo, *hi)
    return M


def boiler(T, x0, x1, y0, y1, z, shell=("castIron", "4a4440"), brick=("redBrick", "6e3e30"), iron="castIron", brass="brass",
           front="w", collide=True, name="boiler"):
    """Horizontal fire-tube boiler on a brick setting x0..x1 / y0..y1 (the drum runs along X), the firing
    front (doors, gauge glass, safety valves) facing `front` ('w' or 'e'). Returns the drum axis height."""
    g, gl = T["mobile"], T["laptop"]
    cy, R = (y0 + y1) / 2, (y1 - y0) / 2 - 0.15
    zc = z + 0.9 + R
    g.box((x0, y0, z - 0.05), (x1, y1, z + 0.9 + R * 0.45), brick)                       # setting
    g.box((x0 - 0.05, y0 - 0.05, z + 0.9 + R * 0.45), (x1 + 0.05, y1 + 0.05, z + 0.9 + R * 0.55), ("concrete", "7a7672"))
    cyl(g, ((x0 + x1) / 2, cy, zc), R, x1 - x0 - 0.2, shell, seg=16, axis="x")
    for x in (x0 + 0.5, (x0 + x1) / 2, x1 - 0.5):                                    # shell straps
        g.add(ring(R + 0.02, 0.035, 16, 4), shell, tr(x, cy, zc) @ ry(math.pi / 2))
    sgn = -1 if front == "w" else 1
    xf = x0 if front == "w" else x1
    # firing front on the brick setting (fire doors, ash-pit doors), the drum end above with its smoke-box door,
    # gauge glass and pressure gauge
    zs = z + 0.9 + R * 0.45
    g.box((xf + sgn * 0.0, y0 + 0.05, z), (xf + sgn * 0.08, y1 - 0.05, zs), iron)
    for dy in (-0.55, 0.55):
        g.box((xf + sgn * 0.08, cy + dy - 0.32, z + 0.55), (xf + sgn * 0.13, cy + dy + 0.32, z + 1.15), iron)
        g.box((xf + sgn * 0.08, cy + dy - 0.28, z + 0.08), (xf + sgn * 0.12, cy + dy + 0.28, z + 0.35), iron)
        gl.box((xf + sgn * 0.13, cy + dy - 0.1, z + 0.85), (xf + sgn * 0.18, cy + dy + 0.1, z + 0.91), brass)
    xe = xf - sgn * 0.1                     # drum end plane
    g.add(K._p_lathe([(0.0, 0.0), (R * 0.55, 0.0), (R * 0.55, 0.05), (0.0, 0.06)], segments=14), iron,
          tr(xe, cy, zc + 0.1) @ ry(sgn * math.pi / 2))
    g.add(ring(R * 0.55, 0.03, 14, 4), brass, tr(xe + sgn * 0.06, cy, zc + 0.1) @ ry(math.pi / 2))
    gl.box((xe + sgn * 0.02, cy + 0.85, zc - 0.5), (xe + sgn * 0.05, cy + 0.9, zc + 0.1), ("glass"))
    g.add(K._p_lathe([(0.0, 0.0), (0.16, 0.0), (0.16, 0.06), (0.0, 0.07)], segments=12), ("porcelain", "f0ead8"),
          tr(xe + sgn * 0.02, cy - 0.85, zc + 0.6) @ ry(sgn * math.pi / 2))
    for x in (x0 + 1.2, x1 - 1.2):
        cyl(g, (x, cy, zc + R - 0.05), 0.09, 0.55, brass, seg=8)
    cyl(g, ((x0 + x1) / 2, cy, zc + R - 0.05), 0.14, 1.4, iron, seg=8)
    if collide:
        K.col_box(name, x0 - 0.15, y0, z, x1 + 0.15, y1, zc + R + 0.2)
    return zc + R + 1.35


def pipe_run(g, pts, r, mat, flanges=None, seg=8):
    """Pipe along a polyline with elbows (a sphere-ish lathe at each corner) and optional flanges."""
    for a, b in zip(pts, pts[1:]):
        tube(g, a, b, r, mat, seg)
    for p in pts[1:-1]:
        g.add(K._p_lathe([(0.0, -r * 1.15), (r * 1.15, -r * 0.4), (r * 1.15, r * 0.4), (0.0, r * 1.15)], segments=seg), mat, tr(*p))
    if flanges is not None:
        for a, b in zip(pts, pts[1:]):
            A, B = Vector(a), Vector(b)
            d = (B - A)
            if d.length < 1.2:
                continue
            for t in (0.5,):
                c = A + d * t
                q = d.normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
                flanges.add(K._p_lathe([(0.0, -0.025), (r * 1.6, -0.025), (r * 1.6, 0.025), (0.0, 0.025)], segments=seg), mat, tr(*c) @ q)


def switchboard(T, x0, x1, y_front, z, depth=0.9, height=2.7, slate=("concrete", "2e3236"), frame=("castIron", "2a2c2e"),
                brass="brass", copper="copper", dial=("porcelain", "f0ead8"), name="switchboard", collide=True, skip_switches=()):
    """Dead-front switchboard along X facing -Y (the operator side is y < y_front): steel frame, slate
    panels in three rows, round meters with porcelain faces, knife switches with copper blades and black
    handles, rheostat handwheels, a top pilot-lamp rail and a cable trench cover. The synchroscope dial
    sits over the centre panel. `skip_switches` = {(panel, k), ...} knife switches left off (room for a
    fitting). Returns the panel count."""
    g, gl = T["mobile"], T["laptop"]
    yb = y_front + depth
    g.box((x0, y_front + 0.05, z), (x1, yb, z + height), frame)                       # carcass
    n = max(3, int(round((x1 - x0) / 1.0)))
    pw = (x1 - x0) / n
    for i in range(n):
        a0, a1 = x0 + i * pw + 0.03, x0 + (i + 1) * pw - 0.03
        g.box((a0, y_front, z + 0.25), (a1, y_front + 0.05, z + height - 0.15), slate)
        # meters (upper row)
        for k in range(2):
            ax = a0 + (a1 - a0) * (0.3 + 0.4 * k)
            g.add(K._p_lathe([(0.0, 0.0), (0.13, 0.0), (0.13, 0.05), (0.0, 0.05)], segments=10), frame,
                  tr(ax, y_front, z + 2.1) @ rx(math.pi / 2))
            g.add(K._p_lathe([(0.0, 0.0), (0.105, 0.0), (0.105, 0.012), (0.0, 0.012)], segments=10), dial,
                  tr(ax, y_front - 0.05, z + 2.1) @ rx(math.pi / 2))
            gl.box((ax - 0.004, y_front - 0.075, z + 2.1), (ax + 0.004, y_front - 0.065, z + 2.19), frame)
        # knife switches (middle row): base, two copper blades, handle
        for k in range(3):
            if (i, k) in skip_switches:
                continue
            ax = a0 + (a1 - a0) * (0.2 + 0.3 * k)
            g.box((ax - 0.05, y_front - 0.03, z + 1.25), (ax + 0.05, y_front, z + 1.6), dial)
            g.box((ax - 0.035, y_front - 0.1, z + 1.3), (ax - 0.02, y_front - 0.03, z + 1.58), copper)
            g.box((ax + 0.02, y_front - 0.1, z + 1.3), (ax + 0.035, y_front - 0.03, z + 1.58), copper)
            g.box((ax - 0.04, y_front - 0.16, z + 1.56), (ax + 0.04, y_front - 0.1, z + 1.6), frame)
        # rheostat handwheel (lower row)
        hx = (a0 + a1) / 2
        g.add(ring(0.12, 0.014, 12, 4), brass, tr(hx, y_front - 0.08, z + 0.8) @ rx(math.pi / 2))
        gl.box((hx - 0.012, y_front - 0.08, z + 0.69), (hx + 0.012, y_front, z + 0.91), brass)
        gl.box((a0 + 0.05, y_front - 0.012, z + 0.32), (a1 - 0.05, y_front, z + 0.4), brass)            # label strip
    g.box((x0 - 0.05, y_front - 0.08, z + height - 0.12), (x1 + 0.05, yb, z + height), frame)          # top rail
    g.box((x0 - 0.05, y_front - 0.25, z - 0.02), (x1 + 0.05, y_front + 0.05, z + 0.012), ("castIron", "3a3c3e"))  # trench plate
    if collide:
        K.col_box(name, x0 - 0.05, y_front - 0.1, z, x1 + 0.05, yb, z + height)
    return n


def synchroscope(g, at, frame=("castIron", "2a2c2e"), dial=("porcelain", "f0ead8"), brass="brass"):
    """Large round synchroscope on a bracket over the board (facing -Y): bezel, dial, pointer boss."""
    x, y, z = at
    g.add(K._p_lathe([(0.0, 0.0), (0.42, 0.0), (0.44, 0.06), (0.42, 0.14), (0.0, 0.14)], segments=16), frame, tr(x, y, z) @ rx(math.pi / 2))
    g.add(K._p_lathe([(0.0, 0.0), (0.36, 0.0), (0.36, 0.012), (0.0, 0.012)], segments=16), dial, tr(x, y - 0.14, z) @ rx(math.pi / 2))
    g.add(ring(0.38, 0.025, 16, 4), brass, tr(x, y - 0.15, z) @ rx(math.pi / 2))


def workbench(T, at, facing, wood=("varnishedWood", "6a4a30"), iron="castIron", length=2.2):
    """Steel-framed fitter's bench with a vice, a drawer bank, a back board of hung tools and parts bins.
    `at` = wall face, centre; the bench stands in front of it (local +Y = `facing`)."""
    g, gl = T["mobile"], T["laptop"]
    M = K.frame(at, facing)
    Lh = length / 2
    g.box((-Lh, 0.02, 0.86), (Lh, 0.72, 0.92), wood, M)
    for sx in (-Lh + 0.05, Lh - 0.05):
        for sy in (0.07, 0.67):
            g.box((sx - 0.03, sy - 0.03, -0.02), (sx + 0.03, sy + 0.03, 0.86), iron, M)
    g.box((-Lh + 0.08, 0.07, 0.15), (Lh - 0.08, 0.67, 0.19), wood, M)
    g.box((Lh - 0.6, 0.08, 0.2), (Lh - 0.1, 0.68, 0.84), ("paintedTimber", "4a5a52"), M)              # drawer bank
    for k in range(4):
        gl.box((Lh - 0.42, 0.68, 0.28 + k * 0.15), (Lh - 0.28, 0.695, 0.3 + k * 0.15), "brass", M)
    g.box((-Lh, 0.012, 0.92), (Lh, 0.04, 2.0), ("paintedTimber", "6e6a58"), M)                         # back board
    gl.box((-Lh + 0.3, 0.3, 0.92), (-Lh + 0.5, 0.5, 1.04), iron, M)                                    # vice
    for k in range(7):
        x = -Lh + 0.2 + k * 0.27
        gl.box((x - 0.012, 0.04, 1.3 + 0.05 * (k % 3)), (x + 0.012, 0.07, 1.62 + 0.05 * (k % 3)), iron, M)   # hung tools
    for k in range(4):
        x = -Lh + 0.3 + k * 0.5
        gl.box((x - 0.18, 0.04, 1.72), (x + 0.18, 0.27, 1.86), ("paintedTimber", "8a5a2a"), M)          # parts bins
    lo, hi = K._aabb(M, -Lh, 0.0, 0.0, Lh, 0.74, 1.0)
    T.cols.append((tuple(lo), tuple(hi)))


def parts_shelf(T, at, facing, width=1.8, height=2.1, depth=0.45, steel=("paintedTimber", "4a5a52"), seed=7):
    """Steel parts shelving stocked with boxed spares, coils of cable and drums of oil (closed back
    and sides). `at` = back wall face, centre."""
    g, gl = T["mobile"], T["laptop"]
    M = K.frame(at, facing)
    w = width / 2
    g.box((-w, 0.0, 0.0), (w, 0.02, height), steel, M)
    for sx in (-w, w - 0.03):
        g.box((sx, 0.0, 0.0), (sx + 0.03, depth, height), steel, M)
    r = rnd_seq(seed)
    nsh = 5
    for k in range(nsh):
        z = 0.08 + k * (height - 0.12) / (nsh - 1)
        g.box((-w + 0.03, 0.02, z - 0.025), (w - 0.03, depth, z), steel, M)
        if k == nsh - 1:
            break
        x = -w + 0.08
        while x < w - 0.25:
            bw = 0.18 + 0.2 * r()
            bh = 0.12 + 0.18 * r()
            kind = int(r() * 3)
            geo = g if (int(x * 10) % 2 == 0) else gl
            if kind == 0:
                geo.box((x, 0.06, z + 0.012), (x + bw, depth - 0.05, z + 0.012 + bh), ("paintedTimber", "a08a5a"), M)
            elif kind == 1:
                geo.add(K._p_lathe([(0.0, 0.0), (0.12, 0.0), (0.12, 0.24), (0.0, 0.24)], segments=8), ("castIron", "5a3a2a"),
                        M @ tr(x + 0.12, depth / 2, z + 0.012))
                bw = 0.25
            else:
                geo.add(ring(0.1, 0.04, 8, 4), ("leather", "2a2420"), M @ tr(x + 0.12, depth / 2, z + 0.052))
                bw = 0.26
            x += bw + 0.05
    lo, hi = K._aabb(M, -w, 0.0, 0.0, w, depth, height)
    T.cols.append((tuple(lo), tuple(hi)))


# ============================================================================ cell blocks


_BULB_N = [0]


def cell_row(T, x_front, sgn, y0, y1, z_floor, pitch, cell_h, depth, wall, bars, paint, steel, porcelain, linen, wood,
             skip=(), utility_at=None, detail="full", seed=1, bulb_zone=None, bulb_glow=("emissive", "ffd6a0")):
    """One tier of cells along Y from y0 to y1 with their fronts on the plane x = x_front; the cells open
    towards -sgn*X (sgn = +1: cells extend to +X). Each cell: side walls, back wall, ceiling (the next floor),
    a barred front with a sliding door panel, a fold-down steel bunk with mattress, pillow and a folded
    blanket, a toilet and a basin on the back wall, a wall shelf with cup and books. `detail`: 'full'
    (every piece on Mobile), 'upper' (bunk, shelf, blanket on Mobile; toilet and basin on Laptop).
    Indices in `skip` are left as a plain wall (a utility door), `utility_at` = index of the
    utility-corridor door. Every cell also gets a caged ceiling bulb (docs/11 B4-1): the emissive core is
    drawn on every tier for the ground tier (`detail='full'`) and on Laptop for the upper tiers, the steel
    cage on Laptop; each bulb is a bake-only light source (K.bake_source) for zone `bulb_zone`, so the cell
    walls, cot and shelf are lit at night without a runtime light.
    Returns the list of cell centres."""
    g, gl = T["mobile"], T["laptop"]
    n = int(round((y1 - y0) / pitch))
    r = rnd_seq(seed)
    xb = x_front + sgn * depth
    centres = []

    def X(a):                       # depth into the cell (0 at the front) -> world x
        return x_front + sgn * a

    def xbox(a0, a1, yy0, yy1, zz0, zz1, mat, geo=g):
        xa, xb_ = sorted((X(a0), X(a1)))
        geo.box((xa, yy0, zz0), (xb_, yy1, zz1), mat)

    # back wall (utility side) and the slab above the tier
    xbox(depth, depth + wall, y0, y1, z_floor - 0.25, z_floor + cell_h, paint)
    for k in range(n):
        ya, yb = y0 + k * pitch, y0 + (k + 1) * pitch
        cy = (ya + yb) / 2
        # partition wall on the low side of each cell (and the end wall)
        xbox(0.0, depth, ya, ya + 0.12, z_floor, z_floor + cell_h, paint)
        if k == n - 1:
            xbox(0.0, depth, yb - 0.12, yb, z_floor, z_floor + cell_h, paint)
        if k in skip:
            xbox(0.0, 0.14, ya + 0.12, yb, z_floor, z_floor + cell_h, paint)
            if k == utility_at:
                # steel door into the utility corridor, 12 mm proud of the wall
                xbox(-0.012, 0.0, cy + 0.05, cy + 0.8, z_floor, z_floor + 2.05, steel)
                xbox(-0.026, -0.012, cy + 0.62, cy + 0.7, z_floor + 1.0, z_floor + 1.1, "brass")
            continue
        centres.append((X(depth / 2), cy))
        yi0, yi1 = ya + 0.12, (yb - 0.12 if k == n - 1 else yb)
        # barred front: head and foot rails, vertical flat bars, the door panel's cross bars
        xbox(-0.02, 0.06, yi0, yi1, z_floor + cell_h - 0.22, z_floor + cell_h, steel)
        xbox(-0.02, 0.06, yi0, yi1, z_floor - 0.02, z_floor + 0.06, steel)
        nb = 7
        for b in range(nb):
            yy = yi0 + 0.08 + (yi1 - yi0 - 0.16) * b / (nb - 1)
            xbox(0.0, 0.035, yy - 0.012, yy + 0.012, z_floor + 0.06, z_floor + cell_h - 0.22, bars)
        for zz in (0.95, 1.85):
            xbox(-0.012, 0.047, yi0 + 0.05, yi1 - 0.05, z_floor + zz, z_floor + zz + 0.05, bars)
        # Laptop: the doubled bars of the door panel and the lock box
        for b in range(nb - 1):
            yy = yi0 + 0.08 + (yi1 - yi0 - 0.16) * (b + 0.5) / (nb - 1)
            xbox(0.0, 0.03, yy - 0.009, yy + 0.009, z_floor + 0.06, z_floor + cell_h - 0.22, bars, gl)
        xbox(-0.09, -0.02, yi1 - 0.2, yi1 - 0.05, z_floor + 1.0, z_floor + 1.3, steel, gl)
        # bunk along the low side: steel pan on two chains, mattress, pillow, folded blanket
        bz = z_floor + 0.42
        xbox(0.55, depth - 0.02, yi0 + 0.0, yi0 + 0.72, bz - 0.04, bz, steel)
        xbox(0.6, depth - 0.06, yi0 + 0.03, yi0 + 0.69, bz, bz + 0.1, linen)
        xbox(depth - 0.42, depth - 0.1, yi0 + 0.1, yi0 + 0.6, bz + 0.1, bz + 0.2, ("linen", "d8d4c4"), gl)        # pillow
        xbox(0.7, 1.05, yi0 + 0.06, yi0 + 0.66, bz + 0.1, bz + 0.2, ("linen", "5a5e58"))                        # folded blanket
        xbox(0.72, 1.03, yi0 + 0.08, yi0 + 0.64, bz + 0.2, bz + 0.26, ("linen", "5a5e58"), gl)                  # second fold
        for a in (0.7, depth - 0.15):
            xbox(a - 0.01, a + 0.01, yi0 + 0.3, yi0 + 0.32, bz, z_floor + 1.55, steel, gl)                       # chains
        # toilet and basin against the back wall (high side), shelf above
        tx = depth - 0.3
        ty = yi1 - 0.38
        geo_t = g if detail == "full" else gl
        geo_t.add(K._p_lathe([(0.0, 0.0), (0.13, 0.0), (0.16, 0.25), (0.2, 0.38), (0.0, 0.38)], segments=8), porcelain,
                  tr(X(tx), ty, z_floor - 0.01))
        xbox(depth - 0.3, depth - 0.02, ty + 0.16, yi1 - 0.03, z_floor + 0.72, z_floor + 0.88, porcelain, geo_t)
        xbox(depth - 0.28, depth - 0.04, ty + 0.2, yi1 - 0.05, z_floor + 0.88, z_floor + 0.9, steel, gl)
        xbox(depth - 0.3, depth - 0.02, yi0 + 0.6, yi1 - 0.03, z_floor + 1.75, z_floor + 1.78, wood)             # shelf
        xbox(depth - 0.2, depth - 0.05, yi1 - 0.42, yi1 - 0.18, z_floor + 1.78, z_floor + 1.86, ("linen", "d8d4c4"), gl)  # folded shirts
        xbox(depth - 0.19, depth - 0.06, yi1 - 0.4, yi1 - 0.2, z_floor + 1.86, z_floor + 1.92, ("linen", "5a5e58"), gl)
        gl.add(K._p_lathe([(0.0, 0.0), (0.04, 0.0), (0.045, 0.1), (0.0, 0.1)], segments=6), porcelain,
               tr(X(depth - 0.15), yi0 + 0.85, z_floor + 1.78))
        if r() > 0.55:                                            # a few personal effects (Laptop)
            xbox(0.4, 0.75, yi1 - 0.5, yi1 - 0.12, z_floor - 0.01, z_floor + 0.4, wood, gl)   # stool / box
        # a small mirror over the basin
        xbox(depth - 0.012, depth, ty + 0.2, yi1 - 0.08, z_floor + 1.15, z_floor + 1.45, porcelain, gl)
        # caged ceiling bulb: ceiling plate, glowing core, steel cage (the lamp is hung from the slab above)
        bx_, by_, bz_ = X(depth * 0.45), cy, z_floor + cell_h
        core = g if detail == "full" else gl
        core.lathe([(0.0, -0.03), (0.04, -0.05), (0.05, -0.1), (0.0, -0.16)], (bx_, by_, bz_), bulb_glow, segments=6)
        gl.lathe([(0.0, 0.0), (0.085, 0.0), (0.085, -0.03), (0.0, -0.03)], (bx_, by_, bz_), steel, segments=8)
        for zz_ in (-0.07, -0.16):                                # the cage: two steel hoops round the core
            gl.add(ring(0.082, 0.007, 6, 3), steel, tr(bx_, by_, bz_ + zz_))
        _BULB_N[0] += 1
        K.bake_source(f"cellbulb_{_BULB_N[0]:03d}", (bx_, by_, bz_ - 0.12), color="ffd9a0", radius=3.4, strength=0.8,
                      zone_ids=(bulb_zone,) if bulb_zone else ())
    return centres, n


def gallery(T, x_edge, sgn, y0, y1, z, width, deck=("concrete", "7a7e7a"), rail=("castIron", "3c4644"), post_every=1.65):
    """Cantilevered gallery slab in front of a tier (from the cell fronts at x_edge outwards by `width`
    towards -sgn*X) with brackets beneath and a two-rail pipe railing."""
    g, gl = T["mobile"], T["laptop"]
    xo = x_edge - sgn * width
    xa, xb = sorted((x_edge, xo))
    g.box((xa, y0, z - 0.16), (xb, y1, z), deck)
    n = int((y1 - y0) / post_every)
    for k in range(n + 1):
        y = y0 + (y1 - y0) * k / max(1, n)
        g.box((xo + sgn * 0.02 - 0.025, y - 0.025, z), (xo + sgn * 0.02 + 0.025, y + 0.025, z + 1.05), rail)
        # bracket under the slab (triangle in the x-z plane)
        g.prism([(0.0, 0.0), (width * 0.7, 0.0), (0.0, -0.5)], (x_edge, y - 0.04, z - 0.16), (-sgn, 0, 0), (0, 0, 1), (0, 0.08, 0), rail)
    for zz in (0.5, 1.03):
        g.box((xo + sgn * 0.02 - 0.02, y0, z + zz - 0.02), (xo + sgn * 0.02 + 0.02, y1, z + zz + 0.02), rail)
    gl.box((xo + sgn * 0.02 - 0.012, y0, z + 0.06), (xo + sgn * 0.02 + 0.012, y1, z + 0.1), rail)


# ============================================================================ island buildings


def lighthouse(T, at, base_z, height=18.0, body=("stucco", "dcd8cc"), trim=("castIron", "2a2e30"), lens=("emissive", "fff2c8"),
               glass="glass", brick=("redBrick", "7a4a3c"), lit_window=None):
    """Tapered octagonal concrete light tower on a two-storey keeper's base, gallery with railing, glazed
    lantern room with a glowing lens, domed cap with ventilator ball. Returns the lens centre."""
    g, gl = T["mobile"], T["laptop"]
    x, y = at
    z = base_z
    # keeper's base block with doorway and windows (stucco)
    g.box((x - 3.0, y - 2.6, z - 0.4), (x + 3.0, y + 2.6, z + 4.2), body)
    g.box((x - 3.15, y - 2.75, z + 4.2), (x + 3.15, y + 2.75, z + 4.45), body)
    for sx in (-1.6, 1.6):
        for face in (-1, 1):
            yy = y + face * 2.6
            lo = (x + sx - 0.45, yy - 0.012 if face < 0 else yy - 0.03, z + 1.6)
            hi = (x + sx + 0.45, yy + 0.03 if face > 0 else yy + 0.012, z + 3.2)
            if sx > 0 and face < 0 and lit_window is not None:     # the keeper's lit room (seen from outdoors only)
                lit_pane(g, lo, hi, lit_window)
            else:
                g.box(lo, hi, ("emissive", "8a6a40") if (sx > 0 and face < 0) else ("concrete", "2a2e32"))
            g.box((x + sx - 0.55, yy - 0.06 if face < 0 else yy, z + 1.5), (x + sx + 0.55, yy if face < 0 else yy + 0.06, z + 1.6), trim)
    g.box((x - 0.6, y - 2.62, z), (x + 0.6, y - 2.6, z + 2.3), ("paintedTimber", "3a4a44"))
    # tower: tapered octagon
    zt = z + 4.45
    g.add(K._p_lathe([(0.0, 0.0), (2.1, 0.0), (1.55, height), (0.0, height)], segments=8, phase=math.pi / 8), body, tr(x, y, zt - 0.1))
    for k in range(3):                                            # string courses
        zz = zt + height * (0.3 + 0.3 * k)
        rr = 2.1 - 0.55 * (0.3 + 0.3 * k) + 0.05
        g.add(K._p_lathe([(rr - 0.1, 0.0), (rr, 0.0), (rr, 0.18), (rr - 0.1, 0.18)], segments=8, phase=math.pi / 8), body, tr(x, y, zz))
    for k in range(4):                                            # stair windows
        zz = zt + 2.5 + k * 3.8
        a = k * math.pi / 2
        rr = 2.1 - 0.55 * (zz - zt) / height
        M = tr(x, y, zz) @ rz(a) @ tr(0, -rr * 0.93, 0)
        g.box((-0.22, -0.06, 0.0), (0.22, 0.02, 0.8), ("concrete", "2a2e32"), M)
    zg = zt + height
    g.add(K._p_lathe([(0.0, 0.0), (2.3, 0.0), (2.3, 0.22), (0.0, 0.22)], segments=12), ("concrete", "8a8a84"), tr(x, y, zg))  # gallery
    for k in range(16):                                           # railing stanchions
        a = k * math.pi / 8
        g.box((x + 2.15 * math.cos(a) - 0.02, y + 2.15 * math.sin(a) - 0.02, zg + 0.22), (x + 2.15 * math.cos(a) + 0.02,
              y + 2.15 * math.sin(a) + 0.02, zg + 1.2), trim)
    g.add(ring(2.15, 0.03, 16, 4), trim, tr(x, y, zg + 1.2))
    gl.add(ring(2.15, 0.02, 16, 4), trim, tr(x, y, zg + 0.7))
    # lantern room: plinth, glazing between astragals, roof
    g.add(K._p_lathe([(0.0, 0.0), (1.2, 0.0), (1.2, 0.9), (0.0, 0.9)], segments=10), trim, tr(x, y, zg + 0.22))
    g.add(K._p_lathe([(0.0, 0.0), (1.1, 0.0), (1.1, 1.9), (0.0, 1.9)], segments=10), glass, tr(x, y, zg + 1.12))
    for k in range(10):
        a = k * math.pi / 5 + math.pi / 10
        g.box((x + 1.12 * math.cos(a) - 0.03, y + 1.12 * math.sin(a) - 0.03, zg + 1.12), (x + 1.12 * math.cos(a) + 0.03,
              y + 1.12 * math.sin(a) + 0.03, zg + 3.02), trim)
    g.add(K._p_lathe([(0.0, 0.0), (0.42, 0.0), (0.5, 0.6), (0.42, 1.2), (0.0, 1.2)], segments=10), lens, tr(x, y, zg + 1.45))
    g.add(K._p_lathe([(0.0, 0.0), (1.35, 0.0), (1.25, 0.12), (0.4, 0.95), (0.0, 1.05)], segments=10), trim, tr(x, y, zg + 3.02))
    g.add(K._p_lathe([(0.0, 0.0), (0.18, 0.08), (0.2, 0.25), (0.12, 0.42), (0.0, 0.46)], segments=8), trim, tr(x, y, zg + 4.05))
    return (x, y, zg + 2.05)


def water_tower(T, at, base_z, tank_z=14.0, steel=("rustedSteel", "7a5a44"), legs=("castIron", "3a3e40"), paint=("paintedTimber", "c8c2b0")):
    """Elevated steel water tank on eight braced legs with a ladder and a conical roof; rust streaks run
    down the painted tank (two-tone)."""
    g, gl = T["mobile"], T["laptop"]
    x, y = at
    R = 4.2
    zt = base_z + tank_z
    for k in range(8):
        a = k * math.pi / 4
        px, py = x + R * 0.86 * math.cos(a), y + R * 0.86 * math.sin(a)
        g.lathe([(0.0, 0.0), (0.4, 0.0), (0.4, 0.5), (0.0, 0.5)], (px, py, base_z - 0.3), ("concrete", "8a8780"), segments=6)
        tube(g, (px, py, base_z + 0.2), (x + R * 0.8 * math.cos(a), y + R * 0.8 * math.sin(a), zt), 0.14, legs, 6)
    for zz in (base_z + 4.0, base_z + 9.0):                         # struts
        for k in range(8):
            a0, a1 = k * math.pi / 4, (k + 1) * math.pi / 4
            tube(g, (x + R * 0.84 * math.cos(a0), y + R * 0.84 * math.sin(a0), zz), (x + R * 0.84 * math.cos(a1),
                 y + R * 0.84 * math.sin(a1), zz), 0.07, legs, 5)
            tube(gl, (x + R * 0.85 * math.cos(a0), y + R * 0.85 * math.sin(a0), zz - 3.4), (x + R * 0.83 * math.cos(a1),
                  y + R * 0.83 * math.sin(a1), zz + 0.3), 0.03, legs, 4)
    g.lathe([(0.0, 0.0), (R - 0.4, 0.0), (R, 0.6), (R, 5.6), (0.0, 5.6)], (x, y, zt), paint, segments=16)
    g.lathe([(R + 0.012, 0.0), (R + 0.025, 0.0), (R + 0.025, 2.2), (R + 0.012, 2.2)], (x, y, zt + 0.7), steel, segments=16)
    g.lathe([(0.0, 0.0), (R + 0.2, 0.0), (R + 0.15, 0.12), (0.4, 1.8), (0.0, 1.9)], (x, y, zt + 5.6), steel, segments=16)
    g.add(ring(R + 0.35, 0.03, 16, 4), legs, tr(x, y, zt + 1.0))                              # catwalk rail
    gl.lathe([(R, 0.0), (R + 0.6, 0.0), (R + 0.6, 0.06), (R, 0.06)], (x, y, zt - 0.1), legs, segments=16)
    for zz in range(int(tank_z + 5)):                              # ladder rungs
        gl.box((x - 0.2, y - R * 0.86 - 0.3, base_z + zz + 0.3), (x + 0.2, y - R * 0.86 - 0.26, base_z + zz + 0.33), legs)
    for sx in (-0.2, 0.2):
        g.box((x + sx - 0.02, y - R * 0.86 - 0.32, base_z), (x + sx + 0.02, y - R * 0.86 - 0.26, zt + 0.6), legs)


def window_bay(T, axis, c_face, out_sign, a0, a1, z0, z1, wall_t, lit, frame=("paintedTimber", "d8d2c0"), sill=("concrete", "a29e94"),
               dark=("concrete", "1e2226")):
    """Double-hung residential window in a cut opening: sash frames, meeting rail, glazing bars, a deep
    reveal back to a lit (emissive) or dark room panel 0.3 m behind the wall."""
    steel_window(T, axis, c_face, out_sign, a0, a1, z0, z1, wall_t, frame, "glass", cols=2, rows=2,
                 behind=(lit if lit else dark), sill=sill, inner=("plaster", "6a6458"))


def ruin_house(T, x0, y0, x1, y1, z, height=7.0, body=("stucco", "b8ae9c"), soot=("sootBrick", "3a3430"), brick=("redBrick", "6e3e30"),
               seed=5):
    """Burned-out residence: three-storey stucco walls with empty window openings, charred lintels, broken
    tops, chimney stacks standing above, rubble inside and vegetation pushing through. Walls only (no roof)."""
    g, gl = T["mobile"], T["laptop"]
    r = rnd_seq(seed)
    t = 0.4
    for axis, c0, a0, a1, out in (("x", y0, x0, x1, -1), ("x", y1 - t, x0, x1, 1), ("y", x0, y0 + t, y1 - t, -1), ("y", x1 - t, y0 + t, y1 - t, 1)):
        L = a1 - a0
        n = max(2, int(L / 2.6))
        ops = []
        for k in range(n):
            ac = a0 + L * (k + 0.5) / n
            for zz in (1.1, 4.0):
                ops.append(FP.Op(ac - 0.5, ac + 0.5, z + zz, z + zz + 1.7, kind="rect", passable=False))
        # broken top: wall built in strips of varying height
        strips = max(3, int(L / 1.5))
        for s in range(strips):
            sa0, sa1 = a0 + L * s / strips, a0 + L * (s + 1) / strips
            top = z + height - 2.2 * r() * (0.4 + 0.6 * abs(math.sin(s * 1.7 + seed)))
            sub = [o for o in ops if o.a1 > sa0 and o.a0 < sa1]
            sub = [FP.Op(max(o.a0, sa0), min(o.a1, sa1), o.sill, min(o.head, top - 0.3), kind="rect", passable=False)
                   for o in sub if min(o.head, top - 0.3) > o.sill + 0.2]
            FP.wall(g, axis, sa0, sa1, c0, c0 + t, z - 0.3, top, body, ops=sub, emit_nav=False, thr_mat=None)
        for o in ops:                                              # charred lintels
            M = FP.wall_frame(axis, c0)
            d0, d1 = (-0.03, 0.0) if out < 0 else (t, t + 0.03)
            g.box((o.a0 - 0.12, d0, o.head), (o.a1 + 0.12, d1, o.head + 0.18), soot, M)
    for cx in (x0 + 1.2, x1 - 1.2):                                # chimney stacks
        g.box((cx - 0.5, y1 - 1.0, z - 0.25), (cx + 0.5, y1 - 0.2, z + height + 2.2), brick)
        g.box((cx - 0.6, y1 - 1.1, z + height + 2.0), (cx + 0.6, y1 - 0.1, z + height + 2.25), soot)
    for k in range(7):                                             # rubble and charred joists
        px, py = x0 + 1.0 + (x1 - x0 - 2.0) * r(), y0 + 1.0 + (y1 - y0 - 2.0) * r()
        LE.rock(g, (px, py, z), (0.9 + 0.5 * r(), 0.7, 0.5), ("concrete", "6a6660"), seed * 10 + k)
    for k in range(4):
        px = x0 + 1.0 + (x1 - x0 - 2.0) * r()
        tube(gl, (px, y0 + 0.5, z + 0.2), (px + 0.6, y1 - 0.6, z + 2.4 * r() + 0.8), 0.09, soot, 4)


def barracks(T, x0, y0, x1, y1, z, storeys=3, storey_h=3.3, body=("stucco", "c2b8a4"), trim=("concrete", "8e8a80"),
             roof=("concrete", "4a4a48"), lit_every=3, seed=11, faces=("s", "w", "n", "e"), lit=("emissive", "b88a50")):
    """Flat-roofed concrete dock barracks with a parapet: punched windows on every listed face (deep
    reveals, steel sashes, sills, lintels), some lit, a door with a hood on the south front, roof
    water tank and stair bulkhead."""
    g, gl = T["mobile"], T["laptop"]
    t = 0.35
    H = storeys * storey_h
    r = rnd_seq(seed)
    walls = {"s": ("x", y0, x0, x1, -1), "n": ("x", y1 - t, x0, x1, 1), "w": ("y", x0, y0 + t, y1 - t, -1), "e": ("y", x1 - t, y0 + t, y1 - t, 1)}
    idx = 0
    for f, (axis, c0, a0, a1, out) in walls.items():
        L = a1 - a0
        n = max(1, int(L / 2.8))
        ops = []
        if f in faces:
            for s in range(storeys):
                for k in range(n):
                    ac = a0 + L * (k + 0.5) / n
                    if f == "s" and s == 0 and k == n // 2:
                        ops.append(FP.Op(ac - 0.7, ac + 0.7, z + 0.15, z + 2.4, kind="rect", passable=False))
                        continue
                    ops.append(FP.Op(ac - 0.6, ac + 0.6, z + s * storey_h + 0.9, z + s * storey_h + 2.5, kind="rect", passable=False))
        FP.wall(g, axis, a0, a1, c0, c0 + t, z - 0.3, z + H + 0.9, body, ops=ops, emit_nav=False, thr_mat=None)
        c_face = c0 if out < 0 else c0 + t
        for o in ops:
            if o.sill <= z + 0.2:
                M = FP.wall_frame(axis, c_face)
                g.box((o.a0, -out * 0.2, z), (o.a1, -out * 0.25, o.head), ("paintedTimber", "3a4a44"), M) if out > 0 else \
                    g.box((o.a0, 0.2, z), (o.a1, 0.25, o.head), ("paintedTimber", "3a4a44"), M)
                d0, d1 = (0.0, out * 0.7) if out > 0 else (out * 0.7, 0.0)
                g.box((o.a0 - 0.3, min(d0, d1), o.head + 0.05), (o.a1 + 0.3, max(d0, d1), o.head + 0.2), trim, M)
                continue
            idx += 1
            is_lit = (idx % lit_every == 0)
            steel_window(T, axis, c_face, out, o.a0, o.a1, o.sill, o.head, t, ("castIron", "2e3236"), "glass", cols=2, rows=3,
                         behind=lit if is_lit else ("concrete", "1c2024"), sill=trim, lintel=trim, inner=("plaster", "5a5650"))
    g.box((x0 + t, y0 + t, z + H - 0.2), (x1 - t, y1 - t, z + H), roof)
    g.box((x0 - 0.05, y0 - 0.05, z + H + 0.9), (x1 + 0.05, y1 + 0.05, z + H + 1.02), trim)          # parapet coping
    g.box((x0 + 1.0, y1 - 3.5, z + H), (x0 + 3.5, y1 - 1.0, z + H + 2.4), body)                       # stair bulkhead
    g.lathe([(0.0, 0.0), (1.1, 0.0), (1.1, 1.8), (0.0, 1.9)], ((x0 + x1) / 2, (y0 + y1) / 2, z + H), ("varnishedWood", "5a4a3a"), segments=10)


def guardhouse(T, x0, y0, x1, y1, z, height=5.2, brick=("redBrick", "7a4a3c"), stone=("concrete", "a29e94"), wood=("paintedTimber", "4a5a52")):
    """Brick sally-port guardhouse spanning the road: an arched carriage passage through it along Y (x
    centre), crenellated parapet, gunslits, a timber gate leaf thrown open against the passage wall.
    Emits COL_ for the two piers. Returns the passage x range."""
    g, gl = T["mobile"], T["laptop"]
    cx = (x0 + x1) / 2
    pw = 3.6
    ops = [FP.Op(cx - pw / 2, cx + pw / 2, z, z + 3.9, kind="arch")]
    for c0, out in ((y0, -1), (y1 - 0.8, 1)):
        FP.wall(g, "x", x0, x1, c0, c0 + 0.8, z, z + height, brick, ops=ops, emit_nav=False, thr_mat=None)
        FP.arch_rings(g, "x", c0 if out < 0 else c0 + 0.8, out, ops, stone, width=0.3)
        FP.face_band(g, "x", c0 if out < 0 else c0 + 0.8, out, x0, x1, z + height - 0.6, z + height - 0.45, stone)
    # passage side walls and the vault over it
    for xa, xb in ((x0, cx - pw / 2), (cx + pw / 2, x1)):
        g.box((xa, y0 + 0.8, z - 0.3), (xb, y1 - 0.8, z + height), brick)
        K.col_box(f"guardhouse_{'w' if xa == x0 else 'e'}", xa, y0, z, xb, y1, z + height)
    FP.vault(g, "y", y0 + 0.8, y1 - 0.8, cx - pw / 2, cx + pw / 2, z + 3.9 - pw / 2, pw / 2, z + height, brick, segs=10)
    # crenellations
    k = 0
    xx = x0
    while xx < x1 - 0.5:
        g.box((xx, y0 - 0.02, z + height), (min(xx + 0.7, x1), y1 + 0.02, z + height + 0.7), brick)
        xx += 1.3
        k += 1
    for sx in (x0 + 1.0, x1 - 1.0):                                 # gunslits (dark recesses)
        for c, s in ((y0, -1), (y1, 1)):
            g.box((sx - 0.08, c - 0.02 if s < 0 else c - 0.02, z + 1.6), (sx + 0.08, c + 0.02, z + 2.8), ("concrete", "1c2024"))
    return cx - pw / 2, cx + pw / 2


def launch(T, at, facing, hull=("paintedTimber", "2e3c4c"), top=("paintedTimber", "d8d2c0"), trim=("varnishedWood", "6a4a30"),
           iron="castIron", screen=("emissive", "36d39a"), glass="glass", length=9.2, beam=3.0):
    """Harbor launch moored alongside: a displacement hull with white topsides, a raised foredeck, a
    pilothouse with windows forward, the open stern cockpit with a helm console and a glowing radar
    scope, bitts, fenders and a mast with a riding light. Bow faces `facing`. Returns the helm position."""
    import level_3_wharf_parts as W
    g, gl = T["mobile"], T["laptop"]
    W.fishing_boat(T.name + "_hull", at, facing, length=length, beam=beam, depth=1.25, hull=hull, topsides=top, cabin=top, trim=trim,
                   mast=True)
    M = K.frame(at, facing) @ tr(0, 0, -0.55)
    dz = 1.27
    # stern helm console with radar scope (towards -Y local, the cockpit)
    g.box((-0.45, -length * 0.22, dz), (0.45, -length * 0.22 + 0.5, dz + 1.05), top, M, bevel=0.02)
    g.box((-0.32, -length * 0.22 - 0.02, dz + 0.55), (0.32, -length * 0.22 + 0.02, dz + 0.95), iron, M)
    g.add(K._p_lathe([(0.0, 0.0), (0.16, 0.0), (0.16, 0.02), (0.0, 0.02)], segments=12), screen,
          M @ tr(0, -length * 0.22 - 0.02, dz + 0.75) @ rx(math.pi / 2))
    g.add(ring(0.22, 0.02, 10, 4), trim, M @ tr(0.2, -length * 0.22 - 0.1, dz + 0.95) @ rx(math.pi / 2 - 0.4))
    for sx in (-1, 1):                                             # fenders hung over the side
        for yy in (-length * 0.3, length * 0.05):
            gl.add(K._p_lathe([(0.0, 0.0), (0.12, 0.05), (0.12, 0.5), (0.0, 0.55)], segments=6), ("paintedTimber", "e8e2d0"),
                   M @ tr(sx * (beam / 2 + 0.05), yy, dz - 0.75))
    h = M @ Vector((0, -length * 0.22, dz + 0.75))
    return (h.x, h.y, h.z)


def rib(g, gl, at, yaw, length=5.2, beam=2.1, tube_mat=("leather", "1e2228"), hull=("castIron", "2a2c30"), console=("castIron", "2a2c30")):
    """Black rigid-hull inflatable: two inflated tubes meeting at a bow cone, a V hull, a centre console
    with a windscreen, an outboard motor at the transom."""
    M = tr(*at) @ rz(yaw)
    r = 0.27
    for sx in (-1, 1):
        g.add(K._p_lathe([(0.0, 0.0), (r, 0.05), (r, length - 1.4), (0.0, length - 0.95)], segments=8),
              tube_mat, M @ tr(sx * (beam / 2 - r), -length / 2 + 0.2, r) @ rx(-math.pi / 2) @ ry(sx * 0.12))
    g.prism([(-beam / 2 + r, 0.0), (beam / 2 - r, 0.0), (0.0, -0.32)], (0, -length / 2 + 0.2, 0.15), (1, 0, 0), (0, 0, 1),
            (0, length - 1.2, 0), hull, M)
    g.box((-0.35, -0.3, 0.15), (0.35, 0.4, 0.95), console, M, bevel=0.03)
    gl.box((-0.33, 0.35, 0.95), (0.33, 0.4, 1.25), "glass", M)
    g.box((-0.22, -length / 2 - 0.15, 0.1), (0.22, -length / 2 + 0.25, 0.9), console, M, bevel=0.04)
    g.box((-0.06, -length / 2 - 0.1, -0.5), (0.06, -length / 2 + 0.05, 0.12), console, M)


# ============================================================================ citadel dressing


def gunport(T, axis, c_face, out_sign, a_c, z_sill, mat_iron=("castIron", "2e3236"), w=0.9, h=1.0):
    """Iron gunport shutter pair set 12 mm proud of a scarp wall face, hinged at the sides, with strap
    hinges and a sighting slot (the opening behind is solid wall: the casemate is underground)."""
    g, gl = T["mobile"], T["laptop"]
    M = FP.wall_frame(axis, c_face)
    d0, d1 = (0.012, 0.06) if out_sign > 0 else (-0.06, -0.012)
    for side in (-1, 1):
        a0, a1 = (a_c - w / 2, a_c - 0.01) if side < 0 else (a_c + 0.01, a_c + w / 2)
        g.box((a0, d0, z_sill), (a1, d1, z_sill + h), mat_iron, M)
        for zz in (0.18, h - 0.22):
            gl.box((a0 + 0.04, d1 if out_sign > 0 else d0 - 0.012, z_sill + zz), (a1 - 0.04, d1 + 0.012 if out_sign > 0 else d0,
                   z_sill + zz + 0.06), mat_iron, M)
    gl.box((a_c - 0.2, d1 if out_sign > 0 else d0 - 0.014, z_sill + h * 0.55), (a_c + 0.2, d1 + 0.014 if out_sign > 0 else d0,
           z_sill + h * 0.62), ("concrete", "0c0e10"), M)


def bar_grille(g, axis, c, a0, a1, z0, z1, mat, spacing=0.13, r=0.016, rails=(0.12, None), rail_z=None):
    """A cage front of round bars in the plane c (along axis), with top and bottom flat rails.
    `rail_z` = explicit rail heights, replacing the default bottom, top and middle rails."""
    n = max(2, int((a1 - a0) / spacing))
    for k in range(n + 1):
        a = a0 + (a1 - a0) * k / n
        p0 = (a, c, z0) if axis == "x" else (c, a, z0)
        p1 = (a, c, z1) if axis == "x" else (c, a, z1)
        tube(g, p0, p1, r, mat, 5)
    for zz in (z0 + 0.1, z1 - 0.1, (z0 + z1) / 2) if rail_z is None else rail_z:
        if axis == "x":
            g.box((a0 - 0.03, c - 0.03, zz - 0.03), (a1 + 0.03, c + 0.03, zz + 0.03), mat)
        else:
            g.box((c - 0.03, a0 - 0.03, zz - 0.03), (c + 0.03, a1 + 0.03, zz + 0.03), mat)


def chain(g, x, y, z_lo, z_hi, mat, R=0.04, r=0.009, stretch=1.5, pitch=0.1):
    """A vertical run of oval links from z_lo to z_hi, alternate links turned a quarter about the chain."""
    half = (R + r) * stretch
    n = max(2, int(round((z_hi - z_lo - 2 * half) / pitch)) + 1)
    step = (z_hi - z_lo - 2 * half) / (n - 1)
    for k in range(n):
        turn = rx(math.pi / 2) if k % 2 else ry(math.pi / 2)
        g.add(ring(R, r, 6, 3), mat, tr(x, y, z_lo + half + step * k) @ Matrix.Scale(stretch, 4, (0, 0, 1)) @ turn)


def pocket_tray(g, centre, width, depth, height, mat, count, pitch, apothem, recess):
    """A solid tray along X, bottom centre at `centre`, with `count` octagonal pockets `recess` deep in its
    top, `pitch` apart. `apothem` = pocket centre to flat; flats face along X and Y. One closed mesh."""
    cx, cy, z0 = centre
    z1, zf = z0 + height, z0 + height - recess
    R = apothem / math.cos(math.pi / 8)
    bm = bmesh.new()
    corners = ((-width / 2, -depth / 2), (width / 2, -depth / 2), (width / 2, depth / 2), (-width / 2, depth / 2))
    lo = [bm.verts.new((cx + a, cy + b, z0)) for a, b in corners]
    hi = [bm.verts.new((cx + a, cy + b, z1)) for a, b in corners]
    bm.faces.new(lo)
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    rim = [bm.edges.get((hi[i], hi[(i + 1) % 4])) for i in range(4)]
    for k in range(count):
        px = cx + (k - (count - 1) / 2) * pitch
        pts = [(px + R * math.cos(math.pi / 8 + a * math.pi / 4), cy + R * math.sin(math.pi / 8 + a * math.pi / 4)) for a in range(8)]
        top = [bm.verts.new((x, y, z1)) for x, y in pts]
        floor = [bm.verts.new((x, y, zf)) for x, y in pts]
        bm.faces.new(floor)
        for i in range(8):
            j = (i + 1) % 8
            bm.faces.new((floor[i], floor[j], top[j], top[i]))
        rim += [bm.edges.get((top[i], top[(i + 1) % 8])) for i in range(8)]
    bmesh.ops.triangle_fill(bm, edges=rim, use_beauty=True, use_dissolve=False, normal=(0.0, 0.0, 1.0))
    g.add(bm, mat)


def dry_bag(g, at, mat, strap, length=0.5, radius=0.15):
    """A rolled federal dry-bag lying along Y on a flat side, one carry strap round the middle.
    `at` = centre of its footprint on the deck."""
    x, y, z = at
    zc = z + radius * math.cos(math.pi / 8) - 0.004
    profile = [(0.0, 0.0), (radius * 0.68, 0.015), (radius, 0.07), (radius, length - 0.07), (radius * 0.68, length - 0.015), (0.0, length)]
    g.add(K._p_lathe(profile, segments=8, phase=math.pi / 8), mat, tr(x, y + length / 2, zc) @ rx(math.pi / 2))
    g.add(ring(radius, 0.01, 8, 3), strap, tr(x, y, zc) @ rx(math.pi / 2) @ rz(math.pi / 8))


def table_bench_set(T, at, along_x=True, length=3.0, wood=("varnishedWood", "6a4a30"), iron=("castIron", "3a3e40")):
    """Mess table with two fixed benches (iron pedestals), plates and cups laid out (Laptop)."""
    g, gl = T["mobile"], T["laptop"]
    x, y, z = at
    M = tr(x, y, z) @ (Matrix.Identity(4) if along_x else rz(math.pi / 2))
    Lh = length / 2
    g.box((-Lh, -0.4, 0.74), (Lh, 0.4, 0.78), wood, M)
    for sy in (-0.72, 0.72):
        g.box((-Lh, sy - 0.15, 0.44), (Lh, sy + 0.15, 0.47), wood, M)
    for sx in (-Lh + 0.4, Lh - 0.4):
        g.box((sx - 0.06, -0.06, -0.02), (sx + 0.06, 0.06, 0.74), iron, M)
        g.box((sx - 0.04, -0.75, 0.38), (sx + 0.04, 0.75, 0.44), iron, M)
        for sy in (-0.72, 0.72):
            g.box((sx - 0.05, sy - 0.05, -0.02), (sx + 0.05, sy + 0.05, 0.44), iron, M)
    for k in range(int(length / 0.6)):
        px = -Lh + 0.3 + k * 0.6
        for sy in (-0.22, 0.22):
            gl.add(K._p_lathe([(0.0, 0.0), (0.1, 0.0), (0.12, 0.02), (0.0, 0.02)], segments=8), ("castIron", "9aa0a0"), M @ tr(px, sy, 0.78))
            gl.add(K._p_lathe([(0.0, 0.0), (0.035, 0.0), (0.04, 0.09), (0.0, 0.09)], segments=6), ("castIron", "9aa0a0"), M @ tr(px + 0.16, sy * 0.5, 0.78))
    lo, hi = K._aabb(M, -Lh, -0.9, 0.0, Lh, 0.9, 0.8)
    T.cols.append((tuple(lo), tuple(hi)))
