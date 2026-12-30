# /// script
# dependencies = ["pillow", "numpy", "scipy", "opencv-python-headless", "svgpathtools"]
# ///
"""Makes the layers of the dwarven-hall background.

MISE_ENV=art mise exec -- uv run --script assets/packs/fantasy/backgrounds/dwarven-hall/cut.py <folder with the pictures>
"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../tools"))
from layers import *

src = load("src/bg-dungeon2-202.png")
clear = align(load("gen/hall-clear.png"), src)
far = load("gen/hall-far.png")
lift = lambda im: (im * np.array([.96, .97, .97]) + np.array([8, 13, 20])).round().clip(0, 255).astype(np.uint8)
opening = poly([(347, -5), (340, 40), (327, 90), (340, 130), (348, 165), (368, 190), (376, 215), (373, 280), (380, 310), (381, 340), (395, 345), (408, 391), (448, 401), (454, 420), (456, 449), (530, 451), (662, 454), (660, 369), (712, 364), (717, 346), (702, 300), (690, 230), (701, 180), (729, 110), (737, 60), (742, -5)])
save(frame(flat(far, 10, 14), np.ones((896, 1536), bool)), "out/dwarven-hall-far.png")
# Middle: the bridge over the chasm, made longer at both ends with its own mirror picture.
b = clear.copy()
b[:, :396] = clear[:, 396:792][:, ::-1]; b[:, 200:396] = clear[:, 396:592][:, ::-1]
b[:, :200] = clear[:, 396:596]
b[:, 660:924] = clear[:, 396:660][:, ::-1]; b[:, 924:1188] = clear[:, 396:660]; b[:, 1188:1452] = clear[:, 396:660][:, ::-1]; b[:, 1452:] = clear[:, 396:480]
top = curve([(0, 341), (395, 340), (540, 338), (660, 341), (1535, 341)])
hole = poly([(494, 470), (493, 420), (500, 388), (514, 370), (525, 366), (537, 372), (543, 400), (543, 470)])
mm = below(top) & ~hole
b[below(np.full(1536, 470.))] = (22, 44, 76)
save(frame(lift(b), mm), "out/dwarven-hall-middle.png")
# Front: the face of the rock at the lower floor.
rock = poly([(1416, 713), (1438, 724), (1476, 768), (1500, 796), (1536, 808), (1536, 900), (1376, 900), (1386, 850), (1404, 762)])
g = hide(src, rock, (40, 64, 92))
door = poly([(1031, 312), (1031, 165), (1040, 138), (1060, 118), (1088, 110), (1116, 118), (1136, 138), (1144, 165), (1144, 312)])
warm = (g * np.array([1.9, 1.7, 1.5]) + np.array([14, 6, 0])).clip(0, 255).astype(np.uint8)
g = patch(g, warm, door, .8)  # The gate is almost black in the picture.
k = ndi.binary_dilation(opening, iterations=2) & ~opening  # a dark line around the opening in the rock
k &= np.arange(896)[:, None] < 345
g = patch(g, np.full_like(g, (18, 30, 46)), k, .7)
save(frame(lift(g), ~opening), "out/dwarven-hall-ground.png")
save(frame(lift(src), rock), "out/dwarven-hall-front.png")
install("dwarven-hall", far=dict(colors=9, speckle=100, simplify=3.2, smooth_r=2.5), middle=dict(colors=12, speckle=40, simplify=2.2, smooth_r=2),
        ground=dict(colors=34, extra=['#6b4a34', '#54392a', '#3a2820', '#ffb52e', '#ffe27a'], speckle=26, simplify=2.6, smooth_r=1.5), front=dict(colors=8, speckle=30, simplify=2, smooth_r=2))
