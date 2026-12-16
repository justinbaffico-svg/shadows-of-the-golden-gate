"""Palace clue hardware and flush backing surfaces, authored in zone-local metres."""
import math

import bmesh
from mathutils import Matrix, Vector

import palace_parts as P
import sotgg_kit as K


def face_frame(place, center, normal):
    """Local X is the viewer's right, Y is up on the face, Z points into the aisle."""
    at = Vector(place(*center))
    outward = (Vector(place(*(a + b for a, b in zip(center, normal)))) - at).normalized()
    right = Vector((0, 0, 1)).cross(outward)
    if right.length < 1e-5:  # horizontal paper on a counter: local +X is page right
        right = Vector(place(center[0] + 1, center[1], center[2])) - at
    right.normalize()
    up = outward.cross(right)
    frame = Matrix((right, up, outward)).transposed().to_4x4()
    frame.translation = at
    return frame


def face(name, place, center, normal, size, material, depth=0.016):
    """Build a named, un-bevelled backing. The exporter batches it with its chunk/material."""
    w, h = size
    frame = face_frame(place, center, normal)
    g = K.Geo()
    g.box((-w / 2, -h / 2, -depth), (w / 2, h / 2, 0), material, frame)
    return g.build(name)


def box(g, place, lo, hi, material, **kw):
    """Add an axis-aligned zone-local box to a world-space Geo."""
    a, b = Vector(place(*lo)), Vector(place(*hi))
    g.box(tuple(map(min, a, b)), tuple(map(max, a, b)), material, **kw)


def collider(name, place, lo, hi):
    a, b = place(*lo), place(*hi)
    K.col_box(name, *map(min, a, b), *map(max, a, b))


def rod(g, start, end, radius, material, segments=6, color=None):
    delta = Vector(end) - Vector(start)
    frame = delta.to_track_quat("Z", "Y").to_matrix().to_4x4()
    frame.translation = Vector(start)
    g.add(K._p_lathe([(0, 0), (radius, 0), (radius, delta.length), (0, delta.length)], segments), material, frame,
          color=color)


def gobo_crate(place, shelf_at):
    # One satin material, with colored glass, polished edges and wood written into COLOR_0.
    mat = ("paintedTimber", "efefef")
    wood, end_grain, brass = "885a38", "573725", "bea26e"
    g = K.Geo()
    g.box((-.28, -.21, 0), (.28, .2, .026), mat, color=end_grain)
    for x in (-.28, .258):
        g.box((x, -.21, .026), (x + .022, .2, .19), mat, color=wood, bevel=.003)
    for z, height in ((-.21, .12), (.179, .19)):
        g.box((-.258, z, .026), (.258, z + .021, height), mat, color=wood, bevel=.003)
    # Four upright filters have clear separation, colored panes, and actual brass slide frames.
    for i, (glass, edge) in enumerate((("b92839", "f98783"), ("dd9a27", "ffd68a"), ("20886e", "83dcb0"), ("2454b0", "82b7fb"))):
        x = -.196 + .13 * i
        frame = P._tr(x, -.02, .04) @ P._rx(.18)
        g.box((-.051, -.004, .005), (.051, .004, .181), mat, frame, color=glass)
        g.box((-.043, -.005, .174), (.043, .005, .181), mat, frame, color=edge)
        for rail in (-.061, .051):
            g.box((rail, -.011, 0), (rail + .01, .011, .191), mat, frame, color=brass)
        for rail in (0, .181):
            g.box((-.051, -.011, rail), (.051, .011, rail + .01), mat, frame, color=brass)
    return g.build("PalaceGoboCrate", matrix_world=P._tr(*place(*shelf_at)), highlight=True)


def story_node(geo, name, place, pivot):
    frame = P._tr(*place(*pivot))
    geo.bm.transform(frame.inverted())
    return geo.build(name, matrix_world=frame, highlight=True)


def vip_devices(place, stage):
    center = (9.30, 1.25, -3.04)
    frame = face_frame(place, center, (0, 0, 1))
    guard_mat = ("castIron", "8a8c90")
    g = K.Geo()
    # One continuous folded-metal cassette with a flat sign field inset behind its rim.
    cassette = bmesh.new()
    rings = []
    for x, y, z in ((.367, .255, .005), (.367, .255, .037), (.350, .239, .049),
                    (.326, .214, .049), (.307, .203, .027)):
        rings.append([cassette.verts.new((sx * x, sy * y, z))
                      for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    cassette.faces.new(rings[0][::-1])
    for back, front in zip(rings, rings[1:]):
        for i in range(4):
            j = (i + 1) % 4
            cassette.faces.new((back[i], back[j], front[j], front[i]))
    cassette.faces.new(rings[-1])
    g.add(cassette, guard_mat, frame, color="4a505a")
    story_node(g, "PalaceVipShutter", place, center)

    g = K.Geo()
    # I/O rail sits below the common screen backing. The exchangeable hardware and the active
    # surface can be hidden as a unit without removing the backing shared by decrypted records.
    for x in (-.300, .292):
        g.box((x, -.183, -.004), (x + .008, .183, .010), stage, frame, color="bcc8b7")
    g.box((-.32, -.28, -.045), (.32, -.244, .012), stage, frame)
    for x in (-.24, -.16, .16, .24):
        g.box((x - .015, -.271, .012), (x + .015, -.255, .022), stage, frame, color="bcc8b7")
    story_node(g, "PZLSTAND_puzzle_23_pythia_tensor_firewall", place, center)


def searchlight_controls(place, front, material):
    frame = face_frame(place, front, (0, 0, 1))
    g = K.Geo()
    g.box((-.43, -.14, -.050), (.43, .14, 0), material, frame, color="514638")
    for x in (-.30, -.10, .10, .30):
        g.lathe([(0, 0), (.041, 0), (.041, .016), (.031, .027), (0, .027)],
                (x, .02, 0), material, M=frame, segments=8, color="b7a57a")
    for i in range(6):
        x = -.31 + i * .124
        g.box((x - .022, -.095, 0), (x + .022, -.071, .004), material, frame, color="c0b28a")
    story_node(g, "PZLSTAND_puzzle_05_keynote_rgb_searchlight", place, front)


def chime_hardware(place, sockets, bronze):
    """One mesh/material per gated state. The North insert fits inside its separate collar."""
    collars, north, tubes = K.Geo(), K.Geo(), K.Geo()
    for index, (label, (center, normal)) in enumerate(sockets.items()):
        mount = face_frame(place, center, normal)
        profile = [(.068, -.024), (.068, .011), (.058, .026), (.050, .026), (.050, .015),
                   (.045, .014), (.050, .011), (.045, .009), (.045, -.024)]
        collars.add(P.rev_bm(profile, segments=8, closed=True), bronze, mount, recalc=False)
        if label == "North":
            north.lathe([(0, -.007), (.039, -.007), (.039, .007), (.032, .013), (0, .013)],
                        (0, 0, 0), bronze, M=mount, segments=10, color="c1ae86")
            north.box((-.018, -.003, .013), (.018, .003, .016), bronze, mount, color="67615a")
        # Each tube hangs vertically from an L-shaped pin on the collar, with a rolled hollow end.
        tubes.lathe([(0, -.007), (.027, -.007), (.027, .069), (0, .069)],
                   (0, 0, 0), bronze, M=mount, segments=8)
        bottom = -.29 + .026 * index
        tubes.lathe([(.022, bottom + .015), (.022, bottom), (.033, bottom), (.034, bottom + .012),
                     (.034, -.027), (.029, -.017), (0, -.017)],
                    (0, 0, 0), bronze, M=mount @ P._tr(0, 0, .069) @ P._rx(-math.pi / 2), segments=10,
                    color="debd86")
        tubes.box((-.013, -.031, .056), (.013, 0, .082), bronze, mount)
    story_node(collars, "PalaceAcousticCollars", place, (0, 0, 0))
    story_node(north, "PZLSTAND_puzzle_12_whispering_rotunda_resonance", place, sockets["North"][0])
    story_node(tubes, "PalaceChimesMounted", place, (0, 0, 0))


def distant_ev(g, at, foot_y, paint):
    """Small curbside crossover silhouette sharing the hero vehicle's paint draw."""
    frame = P._tr(at, foot_y, -.16)
    g.prism([(-2.29, .34), (-2.19, 1.00), (-1.6, 1.11), (1.53, 1.02), (2.18, .78), (2.31, .40),
             (1.59, .26), (-1.65, .26)], (0, -.9, 0), (1, 0, 0), (0, 0, 1), (0, 1.8, 0), paint, frame)
    g.prism([(-1.65, 1.07), (-1.28, 1.49), (.05, 1.56), (.84, 1.05)],
            (0, -.77, 0), (1, 0, 0), (0, 0, 1), (0, 1.54, 0), paint, frame, color="333a42")
    g.lathe([(0, 0), (.25, 0), (.19, .12), (0, .16)], (-.43, 0, 1.55), paint, M=frame, color="292f35", segments=8)
    for x in (-1.47, 1.47):
        for sign in (-1, 1):
            g.lathe([(0, 0), (.355, 0), (.355, .2), (0, .2)], (0, 0, 0), paint,
                    M=frame @ P._tr(x, sign * .74, .355) @ P._rx(-sign * math.pi / 2), color="2d3033", segments=8)
