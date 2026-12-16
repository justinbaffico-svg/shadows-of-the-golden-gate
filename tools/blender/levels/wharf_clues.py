"""Independent, story-gated meshes for the Wharf. Coordinates are Blender world metres.

Use highlight=True to keep each complete object in a single named glTF node. The
runtime lane registers the same names and gates for nodes, hotspots and decals.
"""

import math

import sotgg_kit as K
from level_3_wharf_parts import _rod, _rx, _ry, _tr


BRASS = "brass"
STEEL = ("castIron", "9b9c96")
BLACK = ("castIron", "202226")
AMBER = ("paintedTimber", "dc8d32")
PAPER = ("linen", "e2ceaa")
LEATHER = ("leather", "51372a")
OAK = ("varnishedWood", "9a6037")


def substation_wrench(x, y, z):
    """The insulated crossbar is centred on the fibreglass shank."""
    g = K.Geo()
    _rod(g, (x, y - 0.19, z + 0.03), (x, y + 0.20, z + 0.03), 0.022, AMBER, 10)
    _rod(g, (x - 0.14, y - 0.16, z + 0.03), (x + 0.14, y - 0.16, z + 0.03), 0.027, AMBER, 10)
    for sign in (-1, 1):
        m = _tr(x + sign * 0.144, y - 0.16, z + 0.03) @ _ry(math.pi / 2)
        g.lathe([(0, -0.008), (0.029, -0.008), (0.029, 0.008), (0, 0.008)],
                (0, 0, 0), AMBER, segments=10, M=m, color=(0.14, 0.09, 0.05))
    # Open six-point socket with a round outside and hexagonal recess at the business end.
    g.lathe([(0, 0), (0.028, 0), (0.035, 0.012), (0.035, 0.069), (0.024, 0.069),
             (0.024, 0.043), (0, 0.043)], (0, 0, 0), STEEL, segments=6,
            M=_tr(x, y + 0.185, z + 0.035) @ _rx(-math.pi / 2))
    g.build("WharfSubstationWrench", highlight=True)


def bell_charm(x, y, z):
    g = K.Geo()
    # Hollow bell with turned rim, clapper and pierced suspension eye.
    g.lathe([(0.039, 0), (0.054, 0), (0.054, 0.008), (0.040, 0.014), (0.031, 0.042),
             (0.020, 0.060), (0, 0.064), (0, 0.052), (0.018, 0.051), (0.027, 0.032)],
            (x, y, z), BRASS, segments=14)
    g.lathe([(0, 0), (0.009, 0.004), (0.009, 0.014), (0.004, 0.019), (0.004, 0.048), (0, 0.048)],
            (x, y, z), BRASS, segments=8)
    g.lathe([(0.008, 0), (0.012, 0), (0.012, 0.005), (0.008, 0.005)],
            (0, 0, 0), BRASS, segments=10, M=_tr(x, y, z + 0.071) @ _rx(math.pi / 2))
    for i in range(8):
        a = i * math.tau / 8
        p = (x + 0.052 * math.cos(a), y + 0.052 * math.sin(a), z + 0.004)
        _rod(g, p, (p[0], p[1], p[2] + 0.005), 0.0012, BRASS, 4)
    g.build("WharfBellCharm", highlight=True)


def coco_fog_bar(x, y, z):
    g = K.Geo()
    foil = ("castIron", "c6a976")
    g.box((x - 0.055, y - 0.066, z), (x + 0.055, y + 0.066, z + 0.024),
          foil, bevel=0.002, color=(0.40, 0.21, 0.46))
    for end in (-1, 1):
        lo, hi = sorted((y + end * 0.066, y + end * 0.098))
        g.box((x - 0.055, lo, z), (x + 0.055, hi, z + 0.019), foil, bevel=0.002)
        for i in range(7):
            a = x - 0.045 + i * 0.015
            b = y + end * 0.089
            g.box((a, b - 0.006, z + 0.019), (a + 0.004, b + 0.006, z + 0.023), foil)
    g.build("WharfCocoFogBar", highlight=True)


def quarter_roll(x, y, z):
    g = K.Geo()
    kraft = ("linen", "ad8253")
    axis = _tr(x, y - 0.045, z + 0.013) @ _rx(-math.pi / 2)
    g.lathe([(0.011, 0), (0.013, 0.003), (0.013, 0.087), (0.011, 0.09), (0.010, 0.086),
             (0.012, 0.083), (0.012, 0.007), (0.010, 0.004)], (0, 0, 0), kraft, segments=14, M=axis)
    for end in (0.004, 0.083):
        g.lathe([(0, 0), (0.012, 0), (0.012, 0.002), (0, 0.002)], (0, 0, end), STEEL, segments=14, M=axis)
    g.build("WharfQuarterRoll", highlight=True)


def otis_hex_key(x, y, z):
    g = K.Geo()
    tarnished = ("brass", "957341")
    _rod(g, (x - 0.076, y - 0.09, z + 0.012), (x - 0.076, y + 0.13, z + 0.012), 0.012, tarnished, 6)
    _rod(g, (x - 0.081, y - 0.088, z + 0.012), (x + 0.03, y - 0.088, z + 0.012), 0.012, tarnished, 6)
    g.build("WharfOtisHexKey", highlight=True)


def chandlery_deadbolt(x, y, z, strike_y):
    g = K.Geo()
    g.box((x - 0.018, y - 0.077, z - 0.045), (x, y + 0.077, z + 0.045), BRASS, bevel=0.005)
    g.box((x - 0.035, strike_y - 0.043, z - 0.042), (x + 0.005, strike_y + 0.043, z + 0.042), BRASS, bevel=0.004)
    _rod(g, (x - 0.025, strike_y + 0.033, z), (x - 0.025, y - 0.028, z), 0.015, BRASS, 10)
    _rod(g, (x - 0.025, y - 0.037, z), (x - 0.052, y - 0.037, z + 0.028), 0.009, BRASS)
    for dy in (-0.061, 0.061):
        for dz in (-0.029, 0.029):
            _rod(g, (x - 0.022, y + dy, z + dz), (x - 0.017, y + dy, z + dz), 0.005, BRASS)
    g.build("WharfChandleryDeadbolt", highlight=True)


def lora_transceiver(x, feeder_y, z):
    """The feeder is vertical. The split jaws circle it in the horizontal plane."""
    g = K.Geo()
    y = feeder_y - 0.077
    g.box((x - 0.061, y - 0.078, z - 0.108), (x + 0.055, y + 0.058, z + 0.032), BLACK, bevel=0.009)
    _rod(g, (x - 0.029, y - 0.05, z + 0.025), (x - 0.029, y - 0.05, z + 0.133), 0.009, BLACK, 8)
    _rod(g, (x, y + 0.045, z), (x, feeder_y - 0.027, z), 0.019, BLACK, 8)
    g.lathe([(0.015, -0.015), (0.030, -0.015), (0.033, -0.009), (0.033, 0.009),
             (0.030, 0.015), (0.015, 0.015)], (x, feeder_y, z), BLACK, segments=12)
    g.box((x + 0.029, y + 0.026, z - 0.019), (x + 0.061, y + 0.071, z + 0.011), STEEL, bevel=0.003)
    g.box((x + 0.038, y + 0.070, z - 0.011), (x + 0.052, y + 0.074, z + 0.001), ("emissive", "29d7c9"), bevel=0.001)
    g.build("WharfLoRaTransceiver", highlight=True)


def fog_bell_mallet(x, y, z):
    g = K.Geo()
    m = _tr(x, y - 0.23, z + 0.064) @ _rx(-math.pi / 2)
    g.lathe([(0, 0), (0.026, 0), (0.025, 0.025), (0.018, 0.070), (0.024, 0.23),
             (0.018, 0.39), (0, 0.39)], (0, 0, 0), OAK, segments=10, M=m)
    head = _tr(x - 0.1, y + 0.125, z + 0.064) @ _ry(math.pi / 2)
    for start, end in ((0.0, 0.028), (0.172, 0.2)):
        g.lathe([(0, start), (0.051, start), (0.060, (start + end) / 2), (0.060, end), (0, end)],
                (0, 0, 0), BRASS, segments=12, M=head)
    g.lathe([(0, 0.028), (0.061, 0.028), (0.064, 0.034), (0.064, 0.166), (0.061, 0.172), (0, 0.172)],
            (0, 0, 0), LEATHER, segments=12, M=head)
    for i in range(6):
        dx = x - 0.058 + 0.022 * i
        _rod(g, (dx, y + 0.119, z + 0.126), (dx + 0.007, y + 0.132, z + 0.126), 0.002, OAK, 4)
    g.build("WharfFogBellMallet", highlight=True)


def _open_book(g, x, y, z, width, depth):
    # Each page stack has a broad, parallel top face. The gutter is a separate roll.
    g.box((x - width / 2, y - depth / 2, z), (x + width / 2, y + depth / 2, z + 0.012), LEATHER, bevel=0.007)
    for sign in (-1, 1):
        a, b = sorted((x + sign * 0.009, x + sign * (width / 2 - 0.013)))
        g.box((a, y - depth / 2 + 0.014, z + 0.011), (b, y + depth / 2 - 0.014, z + 0.032), PAPER)
    _rod(g, (x, y - depth / 2 + 0.007, z + 0.025), (x, y + depth / 2 - 0.007, z + 0.025), 0.010, LEATHER)
    return z + 0.032


def harbor_binder(x, y, z):
    g = K.Geo()
    _open_book(g, x, y, z, 0.32, 0.44)
    hinge = (x + 0.25, y - 0.09, z + 0.014)
    for end in ((x + 0.218, y + 0.11, z + 0.005), (x + 0.311, y + 0.10, z + 0.005)):
        _rod(g, hinge, end, 0.005, BRASS, 8)
    g.lathe([(0, 0), (0.014, 0), (0.014, 0.024), (0, 0.024)], (hinge[0], hinge[1], z + 0.003), BRASS, segments=10)
    g.build("WharfHarborBinder", highlight=True)


def watch_bell_frame(x, y, z):
    g = K.Geo()
    # Paper lies on a recessed wooden back. Brass fasteners sit on the rails.
    g.box((x - 0.009, y - 0.25, z - 0.27), (x, y + 0.25, z + 0.27), OAK)
    g.box((x - 0.023, y - 0.214, z - 0.233), (x - 0.009, y + 0.214, z + 0.233), PAPER)
    for dy in (-0.233, 0.233):
        g.box((x - 0.034, y + dy - 0.018, z - 0.27), (x - 0.009, y + dy + 0.018, z + 0.27),
              OAK, bevel=0.003)
        for dz in (-0.25, 0.25):
            _rod(g, (x - 0.032, y + dy, z + dz), (x - 0.039, y + dy, z + dz), 0.008, BRASS, 8)
    for dz in (-0.252, 0.252):
        g.box((x - 0.034, y - 0.215, z + dz - 0.018), (x - 0.009, y + 0.215, z + dz + 0.018),
              OAK, bevel=0.003)
    g.build("WharfWatchBellFrame", highlight=True)


def otis_journal(x, y, z):
    g = K.Geo()
    top = _open_book(g, x, y, z, 0.34, 0.42)
    # Dark rubbed edges on the cover and a cloth bookmark. The paper stays flat.
    g.box((x + 0.08, y - 0.242, top - 0.029), (x + 0.098, y - 0.16, top - 0.025), LEATHER, color=(0.82, 0.23, 0.20))
    for dy in (-0.176, 0.06):
        g.box((x - 0.169, y + dy, z + 0.011), (x - 0.157, y + dy + 0.062, z + 0.019), LEATHER)
    g.build("WharfOtisJournal", highlight=True)
