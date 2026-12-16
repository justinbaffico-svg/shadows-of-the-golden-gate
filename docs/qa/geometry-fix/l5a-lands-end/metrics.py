#!/usr/bin/env python3
"""D1 still metrics for the L5a stills (docs/11 Section D): dark fraction (share of pixels with sRGB luma
under 0.10), hot fraction (luma over 0.90 and saturation under 0.05) and mean luma.

    python3 docs/qa/geometry-fix/l5a-lands-end/metrics.py before after

Prints one row per still and writes <dir>/metrics.json. Needs Pillow.
"""
import json
import os
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))


def measure(path):
    im = Image.open(path).convert("RGB")
    px = im.tobytes()
    n = len(px) // 3
    dark = hot = 0
    total = 0.0
    for i in range(0, len(px), 3):
        r, g, b = px[i], px[i + 1], px[i + 2]
        luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255.0
        total += luma
        if luma < 0.10:
            dark += 1
        elif luma > 0.90:
            mx, mn = max(r, g, b), min(r, g, b)
            if mx and (mx - mn) / mx < 0.05:
                hot += 1
    return {"dark": round(dark / n, 3), "hot": round(hot / n, 4), "mean": round(total / n, 3)}


for d in sys.argv[1:] or ["after"]:
    folder = os.path.join(HERE, d)
    rows = {}
    for f in sorted(os.listdir(folder)):
        if f.endswith(".jpg") and "sheet" not in f:
            rows[f] = measure(os.path.join(folder, f))
            print(f"{d:7s} {f:52s} dark {rows[f]['dark']:.3f}  hot {rows[f]['hot']:.4f}  mean {rows[f]['mean']:.3f}")
    with open(os.path.join(folder, "metrics.json"), "w", encoding="utf-8") as fh:
        json.dump(rows, fh, indent=2)
