"""Tile the puzzle 01 stills into one contact sheet: python3 docs/qa/phase5-tier-b/puzzle_01/contact_sheet.py [out.jpg] [names...]"""
import os
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ORDER = ["before", "open", "whole", "blown", "mid", "solved"]


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "p01-contact-sheet.jpg")
    rows = []
    for device, height in (("laptop", 300), ("mobile", 520)):
        tiles = []
        for name in ORDER:
            path = os.path.join(HERE, f"p01-{name}-{device}.jpg")
            if not os.path.exists(path):
                continue
            im = Image.open(path).convert("RGB")
            im = im.resize((round(im.width * height / im.height), height))
            d = ImageDraw.Draw(im)
            d.rectangle((0, 0, 150, 18), fill=(0, 0, 0))
            d.text((4, 3), f"{name} / {device}", fill=(255, 255, 255))
            tiles.append(im)
        if tiles:
            rows.append(tiles)
    width = max(sum(t.width for t in row) + 6 * (len(row) - 1) for row in rows)
    height = sum(row[0].height for row in rows) + 6 * (len(rows) - 1)
    sheet = Image.new("RGB", (width, height), (20, 20, 20))
    y = 0
    for row in rows:
        x = 0
        for tile in row:
            sheet.paste(tile, (x, y))
            x += tile.width + 6
        y += row[0].height + 6
    sheet.save(out, quality=82)
    print(out, sheet.size)


main()
