"""Alcatraz manifold with twin steam headers and a three-phase synchronising breaker."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from mechanisms import Device, Part, block, disc, IRON, RED, CREAM, COPPER, BRASS, JADE

d = Device("06", "89958c")
for x in (-.42, .42):
    block(d.body, x, .235, .087, .035, .28, .038, COPPER)
block(d.body, 0, .12, .096, .98, .034, .037, COPPER)
for line, x in (("a", -.42), ("b", .42)):
    d.gauge("gauge_needle_"+line, x, .323, .125, target=.79)
d.gauge("scope_needle", 0, .323, .132, target=0, full=True)
for valve, x in zip("axb", (-.42, 0, .42)):
    d.wheel("wheel_"+valve, x, .065, JADE if valve == "x" else RED)
for i, name in enumerate(("diesel", "exciter", "citadel", "laundry", "dock")):
    d.switch("blade_"+name, (i-2)*.27, -.211)
p = Part()
block(p, -.38, -.413, .175, .176, .048, .056, CREAM, .008)
for x in (-.455, -.305):
    block(p, x, -.413, .175, .036, .059, .061, COPPER)
    block(d.body, x, -.413, .124, .048, .075, .063, BRASS)
d.part("fuse", p, -.38, -.413)
d.hit("fuse", -.38, -.43, .27, .218)
p = Part()
disc(p, .38, -.407, .12, .062, .049, RED)
disc(d.body, .38, -.407, .078, .084, .045, IRON)
d.part("sync_button", p, .38, -.407)
d.hit("sync_button", .38, -.43, .26, .218)
p = Part()
block(p, 0, -.414, .139, .19, .052, .055, IRON, .008)
block(p, 0, -.414, .169, .115, .022, .006, JADE)
d.part("breaker", p, 0, -.415)
for name, x, color in (("exciter_lamp", -.17, "edb15c"), ("route_lamp", .17, "76c5a5"), ("lift_lamp", .54, "99cffa")):
    d.pilot(name, x, -.412, color)
d.export()
