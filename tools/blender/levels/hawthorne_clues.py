"""Hawthorne clue furniture. Coordinates are Blender world metres, Z up.
Highlight nodes survive the level export and can be hidden independently by the story runtime.
"""

import math

from mathutils import Matrix, Vector

import presidio_parts
from presidio_parts import pipe as rod
import sotgg_kit as K

BRASS = "brass"
WOOD = "varnishedWood"
IRON = "wroughtIron"
CREAM = ("paintedTimber", "e8dcc4")
COPPER = (0.89, 0.55, 0.38)


def tr(x, y, z):
    return Matrix.Translation(Vector((x, y, z)))


def bedside_phone(z):
    x, y = 3.39, -5.47
    # Reuse the Presidio candlestick. Add its brass switchhook and cloth receiver cord.
    presidio_parts.telephone("bedroom_candlestick_phone", (x, y, z), metal=IRON, mouthpiece_pitch=1.1)
    g = K.Geo()
    rod(g, (x, y, z + 0.228), (x - 0.050, y, z + 0.230), 0.005, BRASS)
    cord = [
        (-0.05, 0, 0.123),
        (-0.084, -0.015, 0.065),
        (-0.091, -0.035, 0.012),
        (-0.065, -0.065, 0.004),
        (-0.026, -0.072, 0.005),
        (0, -0.038, 0.023),
    ]
    for a, b in zip(cord, cord[1:]):
        rod(g, (x + a[0], y + a[1], z + a[2]), (x + b[0], y + b[1], z + b[2]), 0.003, IRON, 5)
    g.box((3.33, -5.77, z), (3.47, -5.67, z + 0.009), ("leather", "8e6c48"), bevel=0.002)
    g.build("bedroom_blotter_and_phone_fittings")
    # A flared transmitter bell faces the bedside caller. Its recessed black cup,
    # rolled brass rim and the broad hanging earpiece distinguish the two ends.
    detail = K.Geo()
    mouth = tr(x + 0.035, y, z + 0.29) @ Matrix.Rotation(1.1, 4, "X")
    detail.lathe(
        [
            (0.019, 0.054),
            (0.025, 0.061),
            (0.038, 0.081),
            (0.050, 0.090),
            (0.051, 0.097),
            (0.044, 0.096),
            (0.031, 0.083),
            (0.014, 0.067),
        ],
        (0, 0, 0),
        IRON,
        segments=12,
        M=mouth,
    )
    detail.lathe([(0.045, 0.094), (0.051, 0.094), (0.051, 0.098), (0.045, 0.098)], (0, 0, 0), BRASS, segments=12, M=mouth)
    detail.lathe(
        [(0.012, 0.105), (0.030, 0.105), (0.030, 0.115), (0.020, 0.130), (0.014, 0.142)],
        (x - 0.05, y, z),
        IRON,
        segments=10,
    )
    for height in (0.060, 0.225):
        detail.lathe([(0.014, 0), (0.017, 0), (0.017, 0.007), (0.014, 0.007)], (x, y, z + height), BRASS, segments=10)
    detail.build("bedroom_candlestick_accents", tier="laptop")


def chimney():
    # Masonry cheeks and a recessed back. The stack contacts the plaster; there is no
    # wall-sized front face behind the contents. The broken bond exposes individual headers.
    g = K.Geo()
    for y0, y1, z0, z1 in [
        (2.55, 2.85, 0.012, 3.58),
        (3.30, 3.95, 0.012, 3.58),
        (2.85, 3.30, 0.012, 1.02),
        (2.85, 3.30, 1.38, 3.58),
    ]:
        g.box((-5.09, y0, z0), (-4.89, y1, z1), "redBrick")
    g.box((-4.91, 2.85, 1.02), (-4.89, 3.30, 1.38), "redBrick")
    rim = K.Geo()
    for row in range(5):
        for y in (2.85, 3.30):
            left = y < 3
            length = 0.10 if row % 2 else 0.20
            y0, y1 = (y - length, y) if left else (y, y + length)
            z = 1.022 + row * 0.072
            rim.box(
                (-5.102, y0 + 0.003, z),
                (-5.088, y1 - 0.003, z + 0.066),
                "redBrick",
                bevel=0.002,
                color=(0.86, 0.80, 0.76) if row % 2 else (0.95, 0.90, 0.84),
            )
    rim.build("chamber_chimney_headers", tier="laptop")
    g.build("chamber_chimney_back")
    K.col_box("chamber_chimney_back", -5.104, 2.55, 0, -4.89, 3.95, 3.6)

    # A short cedar shelf carries the upper pair; lower tins/papers rest on the masonry sill.
    g = K.Geo()
    g.box((-5.072, 2.85, 1.167), (-4.909, 3.30, 1.180), WOOD)
    g.build("chamber_cedar_shelf")
    contents = K.Geo()
    for y, z, tint in [
        (2.966, 1.02, (0.24, 0.28, 0.33)),
        (2.966, 1.18, (0.72, 0.60, 0.44)),
        (3.174, 1.18, (0.35, 0.36, 0.37)),
    ]:
        contents.box((-5.047, y - 0.072, z), (-4.932, y + 0.072, z + 0.087), BRASS, bevel=0.006, color=tint)
        contents.box((-5.052, y - 0.076, z + 0.087), (-4.928, y + 0.076, z + 0.100), BRASS, bevel=0.003, color=tint)
        contents.box((-5.056, y - 0.024, z + 0.040), (-5.047, y + 0.024, z + 0.066), BRASS)
    x, y, z = -4.987, 3.167, 1.02
    for layer in range(4):
        m = tr(x, y, z + layer * 0.013) @ Matrix.Rotation((layer % 3 - 1) * 0.035, 4, "Z")
        contents.box((-0.053, -0.080, 0), (0.053, 0.080, 0.013), CREAM, m, color=(0.88, 0.81, 0.70))
    for dy in (-0.038, 0.038):
        contents.box(
            (x - 0.055, y + dy - 0.002, z + 0.001), (x + 0.055, y + dy + 0.002, z + 0.055), CREAM, color=(0.17, 0.12, 0.08)
        )
    with K.chunk("cavity_contents", ["zone_1e_hidden_staircase"]):
        contents.build("ChamberCavityContents", tier="laptop", highlight=True)


def writing_leaf():
    g = K.Geo()
    g.box((-8.765, 0.632, 0.735), (-7.815, 0.945, 0.760), WOOD, bevel=0.002)
    g.box((-8.765, 0.930, 0.650), (-7.815, 0.945, 0.735), WOOD)
    for x in (-8.70, -7.92):
        g.box((x, 0.55, 0.690), (x + 0.04, 0.930, 0.735), WOOD)
        rod(g, (x - 0.015, 0.631, 0.744), (x + 0.055, 0.631, 0.744), 0.008, BRASS)
    g.build("niche_desk_writing_leaf")
    K.col_box("niche_writing_leaf", -8.765, 0.632, 0.650, -7.815, 0.945, 0.760)


def blueprint_closet(x, back_y):
    """Closed wardrobe with paired louver openings into a 60 cm deep carcass."""
    front = back_y - 0.60
    g = K.Geo()
    g.box((x - 0.48, front + 0.03, 0), (x + 0.48, back_y, 0.09), WOOD, bevel=0.004)
    g.box((x - 0.525, front - 0.030, 2.065), (x + 0.525, back_y, 2.10), WOOD, bevel=0.008)
    for dx in (-0.50, 0.48):
        g.box((x + dx, front, 0.09), (x + dx + 0.02, back_y, 2.065), WOOD)
    g.box((x - 0.48, back_y - 0.018, 0.09), (x + 0.48, back_y, 2.065), WOOD)
    # Each door has a solid lower panel and four rails/stiles around a genuine opening.
    for lo, hi in ((x - 0.48, x - 0.004), (x + 0.004, x + 0.48)):
        opening_lo, opening_hi = lo + 0.062, hi - 0.062
        face = front - 0.016
        g.box((lo, face, 0.09), (hi, front + 0.008, 1.565), WOOD)
        g.box((lo, face, 1.815), (hi, front + 0.008, 2.065), WOOD)
        for a, b in ((lo, opening_lo), (opening_hi, hi)):
            g.box((a, face, 1.565), (b, front + 0.008, 1.815), WOOD)
        for z in (1.565, 1.799):
            g.box((opening_lo, face - 0.020, z), (opening_hi, front + 0.008, z + 0.016), WOOD)
        for i in range(7):
            m = tr(0, face - 0.003, 1.596 + i * 0.030) @ Matrix.Rotation(math.radians(-35), 4, "X")
            g.box((opening_lo, -0.017, -0.003), (opening_hi, 0.017, 0.003), WOOD, m)
    g.build("blueprint_closet")
    K.col_box("blueprint_closet", x - 0.53, front - 0.03, 0, x + 0.53, back_y, 2.10)


def bell_plate():
    K.bevel_box(
        "chamber_call_bell_plate",
        (-8.72, 3.002, 1.585),
        (-8.54, 3.013, 1.655),
        BRASS,
        bevel=0.003,
        segments=1,
        tier_level="laptop",
    )


def gasoliers():
    g, detail = K.Geo(), K.Geo()
    g.box((-4.215, 2.68, 1.4), (-4.17, 4.32, 1.85), WOOD, bevel=0.004)
    rod(detail, (-4.16, 3.5, 1.82), (-4.16, 3.5, 2.18), 0.013, BRASS)
    for y in (3.10, 3.50, 3.90):
        rod(detail, (-4.17, y, 1.62), (-4.146, y, 1.62), 0.072, BRASS, 12)
        rod(g, (-4.17, y, 1.62), (-4.035, y, 1.62), 0.017, BRASS)
        rod(g, (-4.035, y, 1.62), (-4.035, y, 1.70), 0.012, BRASS, 5)
        detail.lathe(
            [(0, 0), (0.019, 0), (0.019, 0.045), (0.031, 0.064), (0.035, 0.079), (0, 0.079)],
            (-4.035, y, 1.62),
            BRASS,
            segments=8,
        )
        g.lathe(
            [(0.018, 0), (0.049, 0.04), (0.065, 0.099), (0.056, 0.099), (0.014, 0.014)],
            (-4.035, y, 1.698),
            "porcelain",
            segments=8,
        )
        # Stopcock keys face the player. Eight radial cuts surround each dial.
        rod(detail, (-4.154, y, 1.529), (-4.125, y, 1.529), 0.048, BRASS, 16)
        for i in range(8):
            m = tr(-4.124, y, 1.529) @ Matrix.Rotation(i * math.pi / 4, 4, "X")
            detail.box((0, -0.002, 0.033), (0.004, 0.002, 0.045), BRASS, m, color=(0.34, 0.30, 0.26))
        rod(detail, (-4.125, y, 1.529), (-4.086, y, 1.529), 0.009, BRASS)
        detail.box((-4.092, y - 0.030, 1.525), (-4.078, y + 0.030, 1.533), BRASS, bevel=0.002)
    g.build("parlor_gas_sconce_board")
    detail.build("parlor_gas_sconce_dials", tier="laptop")


def spirit_level():
    g = K.Geo()
    z = 0.92
    # Two brass rails enclose the glass vial. The central sight is open from above.
    for x in (3.855, 3.913):
        g.box((x, -0.945, z), (x + 0.012, -0.595, z + 0.029), BRASS, bevel=0.002)
    for y0, y1 in ((-0.945, -0.805), (-0.735, -0.595)):
        g.box((3.867, y0, z), (3.913, y1, z + 0.029), BRASS, bevel=0.002)
    rod(g, (3.890, -0.805, z + 0.018), (3.890, -0.735, z + 0.018), 0.009, "glass")
    for y in (-0.784, -0.758):
        rod(g, (3.890, y, z + 0.018), (3.890, y + 0.002, z + 0.018), 0.0095, BRASS)
    g.build("parlor_brass_spirit_level", tier="laptop")


def cellar_padlock():
    g = K.Geo()
    # The hasp runs from the casing onto the leaf; laminated lock hangs through its staple.
    g.box((-4.659, -3.054, 1.143), (-4.619, -2.816, 1.171), BRASS, bevel=0.003)
    g.box((-4.621, -2.848, 1.144), (-4.595, -2.831, 1.166), BRASS)
    yz = [
        (-2.857, 1.112),
        (-2.857, 1.145),
        (-2.852, 1.154),
        (-2.840, 1.159),
        (-2.828, 1.154),
        (-2.823, 1.145),
        (-2.823, 1.112),
    ]
    for a, b in zip(yz, yz[1:]):
        rod(g, (-4.600, *a), (-4.600, *b), 0.0045, BRASS)
    for i in range(5):
        g.box(
            (-4.615, -2.868, 1.069 + i * 0.009),
            (-4.586, -2.812, 1.078 + i * 0.009),
            BRASS,
            bevel=0.0015,
            color=(0.75, 0.73, 0.68) if i % 2 else (0.95, 0.92, 0.82),
        )
    g.build("CellarDoorPadlock", tier="laptop", highlight=True)


def lamp_yoke(z):
    g = K.Geo()
    x, y = 0.22, 1.06
    g.lathe([(0, 0), (0.035, 0), (0.033, 0.007), (0.013, 0.016), (0.011, 0.062), (0, 0.062)], (x, y, z), BRASS, segments=10)
    arc = [(x + 0.035 * math.sin(a * math.pi / 8), y, z + 0.099 - 0.038 * math.cos(a * math.pi / 8)) for a in range(-4, 5)]
    for a, b in zip(arc, arc[1:]):
        rod(g, a, b, 0.005, BRASS)
    for sign in (-1, 1):
        rod(g, (x + sign * 0.026, y, z + 0.099), (x + sign * 0.045, y, z + 0.099), 0.007, BRASS)
    g.build("library_empty_prism_yoke", tier="laptop")


def silvered_prism(z):
    # Second shelf, between two dividers. A silvered hypotenuse reflects through the two glass faces.
    g = K.Geo()
    m = tr(3.012, 1.871, z + 0.915) @ Matrix.Rotation(math.radians(75), 4, "Z") @ tr(-0.026, -0.0275, 0)
    g.prism([(0, 0), (0.052, 0), (0, 0.052)], (0, 0, 0), (1, 0, 0), (0, 0, 1), (0, 0.055, 0), "glass", m)
    g.prism(
        [(0.052, 0), (0.054, 0.002), (0.002, 0.054), (0, 0.052)],
        (0, 0, 0),
        (1, 0, 0),
        (0, 0, 1),
        (0, 0.055, 0),
        ("castIron", "d8dad8"),
        m,
    )
    g.build("OpticalPrism", tier="laptop", highlight=True)


def spare_fuses(z):
    x, y = -6.69, 0.90
    g = K.Geo()
    g.box((x - 0.13, y - 0.09, z), (x + 0.13, y + 0.09, z + 0.012), "porcelain", bevel=0.004)
    for dy in (-0.09, 0.082):
        g.box((x - 0.13, y + dy, z + 0.012), (x + 0.13, y + dy + 0.008, z + 0.028), "porcelain", bevel=0.003)
    for dx in (-0.13, 0.122):
        g.box((x + dx, y - 0.082, z + 0.012), (x + dx + 0.008, y + 0.082, z + 0.028), "porcelain", bevel=0.003)
    g.build("cellar_spare_fuse_tray")
    g = K.Geo()
    for dx, dy in ((-0.045, -0.018), (0.043, 0.020)):
        p = (x + dx, y + dy, z + 0.012)
        g.lathe(
            [
                (0, 0),
                (0.014, 0),
                (0.020, 0.004),
                (0.018, 0.014),
                (0.021, 0.011),
                (0.018, 0.015),
                (0.021, 0.018),
                (0.019, 0.021),
                (0.024, 0.026),
                (0.024, 0.034),
                (0, 0.034),
            ],
            p,
            BRASS,
            segments=10,
        )
        g.lathe([(0, 0.034), (0.023, 0.034), (0.022, 0.041), (0.017, 0.046), (0, 0.047)], p, "glass", segments=10)
    g.build("SpareGlassFuses", highlight=True)


def reed_contact():
    # The magnet rides on the moving leaf. The sensor and wire stay on its head casing.
    g = K.Geo()
    g.box((-0.873, -1.815, -0.669), (-0.848, -1.72, -0.644), "porcelain", bevel=0.003)
    g.box((-0.855, -1.813, -0.752), (-0.830, -1.734, -0.728), "porcelain", bevel=0.003)
    for y in (-1.802, -1.792):
        route = [(-0.869, y, -0.647), (-0.888, y, -0.583), (-0.882, y - 0.025, -0.527), (-0.85, y - 0.025, -0.527)]
        for a, b in zip(route, route[1:]):
            rod(g, a, b, 0.0025, IRON, 6)
    g.build("cellar_contact_body_and_magnet", tier="laptop")
    g = K.Geo()
    pivot = tr(-0.882, -1.724, -0.650) @ Matrix.Rotation(math.radians(34), 4, "X")
    g.box((-0.004, -0.006, -0.070), (0.003, 0.006, 0.006), BRASS, pivot)
    g.box((-0.018, -0.006, -0.070), (-0.004, 0.006, -0.060), BRASS, pivot)
    rod(g, (-0.889, -1.724, -0.650), (-0.872, -1.724, -0.650), 0.007, BRASS)
    g.build("cellar_reed_sensor", tier="laptop", highlight=True)


def fuse_board(x, y, z):
    g, tags = K.Geo(), K.Geo()
    m = tr(x - 0.05, y, z) @ Matrix.Rotation(math.pi / 2, 4, "Z")
    # Both banks fit on a single porcelain board on the player's side of the timber.
    g.box((-0.58, 0, 1.31), (0.46, 0.034, 2.02), "porcelain", m, bevel=0.009, color=(0.50, 0.49, 0.45))
    for row in range(2):
        for col in range(3):
            mf = m @ tr(-0.47 + 0.155 * col, 0.034, 1.78 + row * 0.145) @ Matrix.Rotation(-math.pi / 2, 4, "X")
            # Annular porcelain seat with an Edison brass thread and recessed contact well.
            g.lathe(
                [
                    (0.024, 0),
                    (0.055, 0),
                    (0.055, 0.016),
                    (0.047, 0.025),
                    (0.045, 0.044),
                    (0.029, 0.047),
                    (0.024, 0.038),
                    (0.024, 0),
                ],
                (0, 0, 0),
                "porcelain",
                M=mf,
                segments=12,
            )
            g.lathe(
                [(0, 0.010), (0.029, 0.010), (0.028, 0.031), (0.024, 0.032), (0.021, 0.028), (0.021, 0.017), (0, 0.017)],
                (0, 0, 0),
                BRASS,
                M=mf,
                segments=10,
            )
    meter = m @ tr(0.204, 0.034, 1.83) @ Matrix.Rotation(-math.pi / 2, 4, "X")
    g.lathe([(0, 0), (0.126, 0), (0.124, 0.031), (0.106, 0.042), (0, 0.042)], (0, 0, 0), BRASS, M=meter, segments=16)
    g.lathe([(0, 0.042), (0.103, 0.042), (0.103, 0.052), (0, 0.052)], (0, 0, 0), "porcelain", M=meter, segments=16)
    g.box((-0.003, 0, 0.052), (0.003, 0.078, 0.056), BRASS, meter @ Matrix.Rotation(0.64, 4, "Z"), color=(0.13, 0.12, 0.12))
    for i in range(5):
        cx = -0.46 + i * 0.165
        for cz in (1.365, 1.495, 1.625):
            g.box((cx - 0.024, 0.034, cz - 0.020), (cx + 0.024, 0.070, cz + 0.020), "porcelain", m)
            for side in (-1, 1):
                g.box(
                    (cx + side * 0.014 - 0.004, 0.070, cz - 0.014),
                    (cx + side * 0.014 + 0.004, 0.092, cz + 0.014),
                    BRASS,
                    m,
                    color=COPPER,
                )
        blade = m @ tr(cx, 0.080, 1.495) @ Matrix.Rotation(-0.32, 4, "X")
        g.box((-0.008, -0.004, -0.018), (0.008, 0.004, 0.120), BRASS, blade, color=COPPER)
        g.box((-0.022, -0.013, 0.115), (0.022, 0.013, 0.162), "porcelain", blade, bevel=0.003, color=(0.12, 0.065, 0.033))
    g.build("PZLSTAND_puzzle_01_victorian_fuse_box", highlight=True)
    for cx, angle in ((-0.48, -0.12), (-0.365, 0.11)):
        tag = m @ tr(cx, 0.052, 1.31) @ Matrix.Rotation(angle, 4, "Y")
        tags.box((-0.002, -0.002, -0.057), (0.002, 0.002, 0), ("linen", "cfb98d"), tag, color=(0.25, 0.20, 0.12))
        tags.prism(
            [(-0.014, 0), (0.014, 0), (0.029, -0.015), (0.029, -0.109), (-0.029, -0.109), (-0.029, -0.015)],
            (0, 0, -0.054),
            (1, 0, 0),
            (0, 0, 1),
            (0, 0.004, 0),
            ("linen", "cfb98d"),
            tag,
        )
    tags.build("CellarWattageTags", highlight=True)
