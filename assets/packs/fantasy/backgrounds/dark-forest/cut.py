# /// script
# dependencies = ["pillow", "numpy", "scipy", "opencv-python-headless", "svgpathtools"]
# ///
"""Makes the layers of the dark-forest background.

MISE_ENV=art mise exec -- uv run --script assets/packs/fantasy/backgrounds/dark-forest/cut.py <folder with the pictures>
"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../tools"))
from layers import *

src = load("src/bg-darkforest2-202.png")
clear = align(load("gen/forest-clear.png"), src)
fard = load("gen/forest-far.png")
trees = np.array(Image.open("gen/forest-trees.png"))
L = lambda im: cv2.cvtColor(im, cv2.COLOR_RGB2LAB)[..., 0].astype(int)
isky = lambda h: (h[..., 0] > 135) & (h[..., 2] > 185)
notch = poly([(900, 0), (1035, 0), (1035, 130), (900, 130)])
# Far: the misty forest, in the blues of the picture. The ground is one color.
f = flat(cv2.GaussianBlur(fard, (0, 0), 1.2), 12, 22).astype(float)
f = f * np.array([.62, .84, .92])
yy = np.arange(896)[:, None, None]
u = np.clip((230 - yy) / 110, 0, 1)        # dark crowns above, pale mist below
f = f * (1 - u) + (f * .35 + np.array([8, 52, 84]) * .65) * u
f = f.round().clip(0, 255).astype(np.uint8)
fm = ~(isky(hsv(fard)) & notch)
f, fm = down(f, fm, 470, (30, 88, 128))
save(frame(f, blob(fm)), "out/dark-forest-far.png")
# Middle: the dark trees at the edge of the glade. The gaps are holes.
gaps = (L(clear) > 76) & (np.arange(896)[:, None] < 432) & (np.arange(896)[:, None] > 215)
gaps = ndi.binary_opening(gaps, iterations=2)
mm = ~smooth(gaps, 1.5) & ~(isky(hsv(clear)) & notch)
m, mm = down(clear, mm, 474, (44, 92, 60))
save(frame(m, blob(mm, 1, 60)), "out/dark-forest-middle.png")
# Ground: the glade, the two big trees and their crowns.
d = np.abs(src.astype(int) - clear).sum(2)
crown = cv2.GaussianBlur(d.astype(np.float32), (0, 0), 2.5) > 26
lc = poly([(0, 0), (610, 0), (600, 130), (420, 190), (330, 170), (0, 180)]); rc = poly([(1090, 0), (1536, 0), (1536, 235), (1400, 262), (1230, 250), (1090, 235)])
crown &= lc | rc
crown = blob(ndi.binary_closing(crown, iterations=3), 2, 900)
trunk = trees[..., 3] > 128
crest = curve([(0, 458), (190, 452), (340, 456), (470, 464), (620, 467), (860, 463), (1060, 464), (1210, 463), (1340, 454), (1535, 450)])
gm = blob(below(crest) | trunk | crown, 1, 900)
# The hole between the branches of the right tree shows the forest.
gm &= ~(poly([(1335, 175), (1372, 168), (1392, 215), (1392, 268), (1345, 235)]) & ~trunk & ~crown)
plant = poly([(1285, 830), (1360, 820), (1440, 780), (1466, 740), (1490, 745), (1510, 810), (1536, 812), (1536, 896), (1300, 896)])
plant = tidy(plant & (L(src) < 62), 1, 6)
g = cv2.inpaint(src, (ndi.binary_dilation(plant, iterations=5) * 255).astype(np.uint8), 5, cv2.INPAINT_TELEA)
lift = lambda im: (im * np.array([.95, .95, .93]) + np.array([5, 14, 24])).round().clip(0, 255).astype(np.uint8)
save(frame(lift(g), gm), "out/dark-forest-ground.png")
save(frame(lift(src), plant), "out/dark-forest-front.png")
install("dark-forest", far=dict(colors=10, speckle=100, simplify=3.5, smooth_r=4), middle=dict(colors=18, speckle=60, simplify=2.8, smooth_r=2.6),
        ground=dict(colors=25, extra=['#5fdcff'], speckle=36, simplify=2.6, smooth_r=2.1), front=dict(colors=6, speckle=24, simplify=2))
