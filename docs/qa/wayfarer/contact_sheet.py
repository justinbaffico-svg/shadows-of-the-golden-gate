"""Tile the Wayfarer QA stills into docs/qa/wayfarer/contact-sheet.jpg (run from the repo root):

    python3 docs/qa/wayfarer/contact_sheet.py

Row 1-2: the car alone (render_wayfarer.py), Mobile then Laptop: side, front 3/4, rear 3/4, top.
Row 3: before, the old Palace kerb van (day 15 m, night 15 m, day 7 m).
Row 4-5: after, the Wayfarer at the Palace kerb (capture-wayfarer.mjs --set after).
"""

import os

from PIL import Image, ImageDraw

D = os.path.join("docs", "qa", "wayfarer")
CELL = (480, 300)
ROWS = [
    [f"car-mobile-{v}.jpg" for v in ("side", "front34", "rear34", "top")],
    [f"car-laptop-{v}.jpg" for v in ("side", "front34", "rear34", "top")],
    ["ingame-before-palace-15m-front-day-laptop.jpg", "ingame-before-palace-15m-front-night-laptop.jpg",
     "ingame-before-palace-7m-day-laptop.jpg"],
    ["ingame-after-palace-15m-front-day-laptop.jpg", "ingame-after-palace-15m-front-night-laptop.jpg",
     "ingame-after-palace-7m-day-laptop.jpg", "ingame-after-palace-7m-night-laptop.jpg"],
    ["ingame-after-palace-15m-rear-day-laptop.jpg", "ingame-after-palace-15m-rear-night-laptop.jpg",
     "ingame-after-palace-15m-front-day-mobile.jpg"],
]

sheet = Image.new("RGB", (CELL[0] * 4, CELL[1] * len(ROWS)), (17, 17, 17))
draw = ImageDraw.Draw(sheet)
for r, row in enumerate(ROWS):
    for c, name in enumerate(row):
        im = Image.open(os.path.join(D, name)).convert("RGB")
        w, h = im.size
        scale = min(CELL[0] / w, CELL[1] / h)
        im = im.resize((int(w * scale), int(h * scale)))
        x, y = c * CELL[0] + (CELL[0] - im.size[0]) // 2, r * CELL[1] + (CELL[1] - im.size[1]) // 2
        sheet.paste(im, (x, y))
        label = name.replace(".jpg", "").replace("ingame-", "")
        draw.rectangle((c * CELL[0], r * CELL[1], c * CELL[0] + 7 * len(label) + 8, r * CELL[1] + 15), fill=(0, 0, 0))
        draw.text((c * CELL[0] + 4, r * CELL[1] + 2), label, fill=(255, 255, 255))
sheet.save(os.path.join(D, "contact-sheet.jpg"), quality=85)
print("contact sheet", sheet.size)
