"""Tile the polish-pass stills of one puzzle into a contact sheet, with the previous sheet below it.

    python3 docs/qa/phase5-tier-b/polish/contact_sheet.py puzzle_01
    python3 docs/qa/phase5-tier-b/polish/contact_sheet.py puzzle_21

Top: the new stills (Laptop 1280 x 720 on top, phone 390 x 844 below), before, open, mid and
solved (plus any extra step). Below: the sheet from before the polish pass, scaled to the same
width. Writes polish/<puzzle>/contact-sheet.jpg.
"""
import os
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
PUZZLES = {
    "puzzle_01": ("p01", ["before", "open", "blown", "mid", "solved"], "../puzzle_01/p01-contact-sheet.jpg"),
    "puzzle_21": ("p21", ["before", "open", "mid", "closer", "solved"], "../puzzle_21/contact-sheet.jpg"),
}
GAP = 8
BG = (20, 20, 20)


def label(im, text):
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 8 + 7 * len(text), 18), fill=(0, 0, 0))
    d.text((4, 3), text, fill=(255, 255, 255))
    return im


def main():
    key = sys.argv[1] if len(sys.argv) > 1 else "puzzle_01"
    prefix, order, previous = PUZZLES[key]
    folder = os.path.join(HERE, key)
    rows = []
    for device, height in (("laptop", 300), ("mobile", 560)):
        tiles = []
        for name in order:
            path = os.path.join(folder, f"{prefix}-{name}-{device}.jpg")
            if not os.path.exists(path):
                continue
            im = Image.open(path).convert("RGB")
            im = im.resize((round(im.width * height / im.height), height))
            tiles.append(label(im, f"{name} / {device}"))
        if tiles:
            rows.append(tiles)
    width = max(sum(t.width for t in row) + GAP * (len(row) - 1) for row in rows)
    height = sum(row[0].height for row in rows) + GAP * (len(rows) - 1)
    new = Image.new("RGB", (width, height), BG)
    y = 0
    for row in rows:
        x = 0
        for tile in row:
            new.paste(tile, (x, y))
            x += tile.width + GAP
        y += row[0].height + GAP
    label(new, "AFTER (polish pass)")

    old = Image.open(os.path.join(HERE, previous)).convert("RGB")
    old = old.resize((width, round(old.height * width / old.width)))
    label(old, "BEFORE (previous sheet)")

    sheet = Image.new("RGB", (width, height + 3 * GAP + old.height), BG)
    sheet.paste(new, (0, 0))
    sheet.paste(old, (0, height + 3 * GAP))
    out = os.path.join(folder, "contact-sheet.jpg")
    sheet.save(out, quality=82)
    print(out, sheet.size)


main()
