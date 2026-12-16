"""Salt-weathered gang of rack stems, travelling crank and four float gauges."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from mechanisms import Device, Part, block, disc, BRASS, COPPER, IRON, BLACK, JADE

d = Device("17", "68685a", height=.93)
for i, pool in enumerate(("upper", "middle", "cave", "west")):
    x = (i-1.5)*.33
    block(d.body, x, .18, .093, .246, .352, .04, BLACK, .008)
    for k in range(7):
        block(d.body, x-.086, .052+k*.042, .122, .04 if k%2==0 else .022, .006, .01, BRASS)
    p = Part()
    block(p, x+.035, .035, .131, .118, .022, .019, JADE)
    block(p, x+.035, .046, .135, .117, .006, .021, "a9d7b8")
    d.part("float_"+pool, p, x, .035)
    for dx in (-.088, .088):
        block(d.body, x+dx, -.208, .111, .026, .26, .045, IRON)
    p = Part()
    block(p, x, -.208, .135, .15, .19, .037, "81553b", .006)
    for h in (-.27,-.18):
        block(p, x, h, .156, .146, .019, .016, IRON)
    disc(p, x, -.151, .151, .03, .043, BRASS, 8)
    name = "g"+str(i+1)
    d.part(name, p, x, -.151)
    d.hit(name, x, -.15, .30, .27)
d.wheel("wheel", .495, -.151, "81503b", .106, control=False)
# Sliding brass latch across the cave gauge; the float remains visible above it.
x, h = .165, .135
block(d.body, x, h, .147, .24, .045, .026, IRON)
bolt = Part()
block(bolt, x, h, .17, .14, .025, .024, BRASS, .005)
disc(bolt, x+.042, h, .181, .021, .027, BRASS, 12)
d.part("latch", bolt, x, h)
d.hit("latch", x, h, .30, .27)
d.export()
