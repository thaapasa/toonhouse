# /// script
# dependencies = ["pillow", "numpy", "scipy", "opencv-python-headless", "svgpathtools"]
# ///
"""Makes the layers of the tavern background.

MISE_ENV=art mise exec -- uv run --script assets/packs/fantasy/backgrounds/tavern/cut.py <folder with the pictures>
"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../tools"))
from layers import *

src = load("src/tavern-301.png")
panes = [(384, 211, 417, 349), (427, 211, 460, 349), (643, 211, 676, 349), (686, 211, 718, 349)]
hole = np.zeros((896, 1536), bool)
for x0, y0, x1, y1 in panes: hole[y0:y1, x0:x1] = True
im = src.copy()
for x0, y0, x1, y1 in panes: im[y0 - 1:y1 + 1, x0 - 1:x1 + 1] = (58, 44, 34)
# The floor and the timber are a little lighter and warmer than in the picture.
floor = poly([(0, 622), (160, 562), (1170, 555), (1170, 578), (1383, 642), (1490, 636), (1536, 648), (1536, 896), (0, 896)])
warm = (im * np.array([1.22, 1.2, 1.18]) + np.array([4, 3, 4])).clip(0, 255).astype(np.uint8)
im = patch(im, warm, floor, 1)
im = (im * .95 + np.array([10, 9, 10])).clip(0, 255).astype(np.uint8)
save(frame(im, ~hole), "out/tavern-ground.png")
install("tavern", ground=dict(colors=30, extra=["#ffb53a", "#fff0a0", "#f0781e"], speckle=26, simplify=1.8, smooth_r=1.3))

# The painted lead lines are uneven, so the panes get new ones, as strokes.
d = ""
for x0, y0, x1, y1 in panes:
    X = lambda x: round(x * 4 / 3, 1); Y = lambda y: round(y * 4 / 3 - 42, 1)
    w = x1 - x0; step = (y1 - y0) / 6
    for k in range(-1, 7):
        for sign in (1, -1):
            # A line from the left edge to the right edge, cut at the top and the bottom.
            ya = y0 + k * step + (0 if sign > 0 else step); yb = ya + sign * step
            pts = [(x0 + w * t, ya + (yb - ya) * t) for t in (0, 1)]
            if min(ya, yb) < y0 - 1 or max(ya, yb) > y1 + 1: continue
            d += "M%s %sL%s %s" % (X(pts[0][0]), Y(pts[0][1]), X(pts[1][0]), Y(pts[1][1]))
p = f"{REPO}/assets/packs/fantasy/backgrounds/tavern/ground.svg"
t = open(p).read().replace("</svg>", f'<path fill="none" stroke="#3a2c22" stroke-width="3" d="{d}"/></svg>')
open(p, "w").write(t)
