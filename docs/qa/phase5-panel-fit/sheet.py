"""Tile stills into a contact sheet.

usage: python3 sheet.py TAG SIZE OUT COLS [IDS...]
  TAG   shots-TAG folder written by capture.mjs
  SIZE  1280x720 | 1440x900 | 390x844
  IDS   two-digit puzzle numbers (default: all). Set BOTH=1 to add the scrolled-to-bottom
        phone stills (files ending -b.jpg) next to each top still.
"""
import glob
import os
import sys

from PIL import Image, ImageDraw

tag, size, out, cols = sys.argv[1:5]
cols = int(cols)
ids = sys.argv[5:]
both = bool(os.environ.get("BOTH"))
files = []
for f in sorted(glob.glob(f"shots-{tag}/{size}-*.jpg")):
    name = os.path.basename(f)[len(size) + 1 : -4]
    num = name[:2]
    if name.endswith("-b") and not both:
        continue
    if ids and num not in ids:
        continue
    files.append((name, f))
ims = [(n, Image.open(f)) for n, f in files]
w, h = ims[0][1].size
tw = 600 if w > 600 else 300
th = int(h * tw / w)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new("RGB", (tw * cols, th * rows), "#111")
for i, (n, im) in enumerate(ims):
    t = im.resize((tw, th))
    d = ImageDraw.Draw(t)
    d.rectangle([0, 0, 34, 14], fill="black")
    d.text((2, 1), n, fill="white")
    sheet.paste(t, ((i % cols) * tw, (i // cols) * th))
sheet.save(out, quality=80)
