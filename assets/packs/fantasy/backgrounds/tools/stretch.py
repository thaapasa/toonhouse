# /// script
# dependencies = ["pillow"]
# ///
"""Continues the colors of one row of a layer straight down to its bottom.

A far layer moves down on the screen when the camera zooms in and looks up. If
the layer ends in one flat color, a straight edge then shows in the gaps of the
layer in front of it. The script adds the new shapes on top of the others.

Usage, from the repo root:
  mise exec -- pnpm render-svg <layer.svg> <layer.png>
  mise exec -- uv run --script assets/packs/fantasy/backgrounds/tools/stretch.py <layer.svg> <layer.png> <y>
"""

import re
import sys
from collections import Counter
from pathlib import Path

from PIL import Image

svg, png, y = Path(sys.argv[1]), sys.argv[2], int(sys.argv[3])
image = Image.open(png).convert("RGB")
text = svg.read_text()
row = ["#%02x%02x%02x" % image.getpixel((x, y)) for x in range(image.width)]
fills = set(re.findall(r'fill="(#[0-9a-f]{6})"', text))
# The colors between two shapes come from the smooth edges of the picture.
known = [c for c, _ in Counter(row).most_common() if c in fills]
last = known[0]
runs = []
for x, color in enumerate(row):
    if color in known:
        last = color
    if runs and runs[-1][0] == last:
        runs[-1][2] = x + 1
    else:
        runs.append([last, x, x + 1])
runs[0][1], runs[-1][2] = -16, image.width + 16
bottom = image.height + 16
paths = [f'<path fill="{known[0]}" d="M-16 {y}h{image.width + 32}v{bottom - y}H-16z"/>']
for color in known[1:]:
    d = "".join(f"M{a} {y}h{b - a}v{bottom - y}h{a - b}z" for c, a, b in runs if c == color)
    if d:
        paths.append(f'<path fill="{color}" d="{d}"/>')
svg.write_text(text.replace("</svg>", "".join(paths) + "</svg>"))
