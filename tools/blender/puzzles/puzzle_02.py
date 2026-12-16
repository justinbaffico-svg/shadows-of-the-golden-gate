"""Cable traction relay bank, reeving bed, hydraulic counterweight and clutch."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from mechanisms import Device, Part, block, disc, BRASS, COPPER, IRON, BLACK, JADE

d = Device("02", "485e59")
block(d.body, 0, .389, .096, 1.23, .035, .032, COPPER)
for i in range(4):
    d.switch("relay_"+str(i+1), (i-1.5)*.30, .283)
for i, letter in enumerate("abcde"):
    x = (i-2)*.268
    p = Part()
    block(p, x, -.021, .121, .055, .13, .044, BRASS, .009)
    disc(p, x, 0, .141, .087, .027, BLACK)
    disc(p, x, 0, .167, .076, .018, IRON)
    disc(p, x, 0, .185, .030, .016, BRASS, 8)
    d.part("arm_"+letter, p, x, 0)
    d.hit("arm_"+letter, x, .008, .246, .234)
d.wheel("counterweight", -.414, -.325, JADE)
d.gauge("tension_needle", 0, -.315, .128, target=.945)
d.switch("clutch", .46, -.32)
p = Part()
for i in range(4):
    block(p, -.212, -.39+i*.038, .132, .088, .032, .073, IRON, .005)
d.part("weights", p, -.212, -.31)
d.pilot("bus_lamp", -.611, .28, "f7a248")
d.export()
