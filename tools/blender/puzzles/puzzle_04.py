"""Twin commutator ends, governor trims, field rheostats and carbon brush rockers."""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from mechanisms import Device, Part, block, disc, bar, IRON, RED, BLACK, CREAM, COPPER, BRASS, JADE

d = Device("04", "cdc9b2", height=1.18)
for side, x in (("a", -.35), ("b", .35)):
    d.gauge("volt_needle_"+side, x, .376, .151, target=1.12)
    for dx in (-.119, .119):
        block(d.body, x+dx, .088, .116, .083, .189, .086, IRON, .018)
        for k in range(5):
            block(d.body, x+dx, .021+k*.031, .165, .082, .013, .022, COPPER)
    p = Part()
    disc(p, x, .09, .086, .091, .087, BLACK)
    for i in range(12):
        bar(p, x, .09, .178, .087, .018, .008, i*math.tau/12, COPPER)
    disc(p, x, .09, .185, .034, .022, BRASS)
    d.part("armature_"+side, p, x, .09, .17)
    d.wheel("governor_"+side, x-.135, -.164, RED, .088)
    p = Part()
    disc(p, x+.145, -.164, .093, .088, .075, BLACK)
    bar(p, x+.145, -.164, .17, .078, .012, .005, 0, CREAM)
    for i in range(12):
        a = i*math.tau/12
        disc(d.body, x+.145+.102*math.sin(a), -.164+.102*math.cos(a), .08, .009, .014, BRASS, 6)
    d.part("rheostat_"+side, p, x+.145, -.164)
    d.hit("rheostat_"+side, x+.145, -.164)
    p = Part()
    disc(p, x, -.408, .09, .062, .054, COPPER)
    bar(p, x, -.408, .155, .084, .042, .034, 0, IRON)
    d.part("rocker_"+side, p, x, -.408)
    d.hit("rocker_"+side, x, -.408)
p = Part()
for dx in (-.054,.054):
    block(p, .35+dx, .098, .207, .042, .109, .038, BLACK, .006)
block(p, .35, .15, .204, .134, .016, .02, BRASS)
d.part("brush_set", p, .35, .09)
d.hit("brush_set", .35, .09)
d.switch("parallel_switch", 0, -.409)
d.export()
