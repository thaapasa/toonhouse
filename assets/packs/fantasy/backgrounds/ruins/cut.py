# /// script
# dependencies = ["pillow", "numpy", "scipy", "opencv-python-headless", "svgpathtools"]
# ///
"""Makes the layers of the ruins background.

MISE_ENV=art mise exec -- uv run --script assets/packs/fantasy/backgrounds/ruins/cut.py <folder with the pictures>
"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../tools"))
from layers import *

src = load("src/bg-ruins-201.png")
edit = align(load("gen/ruins-tower.png"), src)
pic = patch(src, edit, poly([(660, 0), (1030, 0), (1030, 445), (900, 450), (660, 445)]), 4)
far = load("gen/ruins-far.png")
i = pic.astype(int); blue = i[..., 2] > i[..., 0] + 14   # the sky and the mountains
h = hsv(pic); sky = (h[..., 0] > 125) & (h[..., 0] < 160) & (h[..., 1] > 70) & (h[..., 2] > 180)
crest = curve([(0, 531), (100, 525), (200, 510), (300, 491), (400, 481), (500, 466), (600, 447), (700, 431), (800, 428), (960, 421), (1060, 428), (1200, 440), (1300, 449), (1400, 459), (1535, 474)]) - 2
# Far: the mountains, from an edit of the picture.
hf = hsv(far); fs = (hf[..., 1] > 60) & (hf[..., 2] > 212)
top = np.array([np.argmax(~fs[:, x]) for x in range(1536)])
fm = below(np.minimum(ndi.median_filter(top, 9), 500))
f, fm = down(flat(far), fm, 520, (128, 160, 140))
save(frame(f, fm), "out/ruins-far.png")
# Middle: the pines and the rocks behind the crest, on a low hill of their own.
hill = curve([(0, 512), (60, 513), (150, 505), (290, 490), (400, 496), (700, 500), (1100, 486), (1300, 466), (1420, 462), (1535, 456)])
pines = poly([(0, 190), (180, 190), (290, 440), (290, 520), (0, 530)]) & ~blue
m = pic.copy(); g = below(hill) & ~pines; m[g] = (118, 140, 56)
m = edge_line(m, None, hill, (58, 74, 40), 1.1, (285, 1535))
mm = blob(below(hill) | pines, 1, 25)
m[below(np.full(1536, 545.))] = (118, 140, 56)
save(frame(m, mm), "out/ruins-middle.png")
# Ground: the hill with the tower, the arch and the rocks.
tower = poly([(676, 434), (700, 415), (765, 385), (782, 110), (985, 110), (990, 375), (1020, 375), (1030, 395), (1050, 390), (1062, 300), (1150, 300), (1195, 445)]) & ~sky & ~(blue & poly([(676, 300), (775, 300), (765, 440), (676, 440)]))
rocks = poly([(1355, 435), (1536, 435), (1536, 480), (1355, 470)]) & ~blue
fr = poly([(0, 696), (20, 696), (60, 702), (101, 719), (125, 745), (134, 775), (144, 802), (158, 816), (185, 824), (208, 840), (222, 846), (290, 846), (300, 842), (345, 862), (380, 880), (400, 896), (0, 896)])
dark = cv2.cvtColor(cv2.GaussianBlur(src, (0, 0), .7), cv2.COLOR_RGB2LAB)[..., 0] < 112
tuft = poly([(140, 775), (240, 775), (300, 800), (400, 800), (440, 896), (140, 896)]) & dark
fr = smooth(blob(fr | tuft, 1, 60), 1)
g = hide(pic, fr, (133, 151, 58))
gm = smooth(blob((below(crest - 5) & ~blue) | below(crest + 9) | tower | rocks, 1, 12), 1)
hs = hsv(pic)
grass = below(crest + 12) & (hs[..., 0] > 44) & (hs[..., 0] < 75) & ~ndi.binary_dilation(fr, iterations=8)
grass = ndi.binary_opening(ndi.binary_closing(np.pad(grass, 9, mode="edge"), iterations=4), iterations=8)[9:-9, 9:-9]
g = shades(g, grass, 400)
save(frame(g, gm), "out/ruins-ground.png")
save(frame(src, fr), "out/ruins-front.png")
install("ruins", far=dict(colors=12, speckle=30, simplify=2), middle=dict(colors=16, speckle=24, simplify=2),
        ground=dict(colors=28, speckle=28, simplify=2.3, smooth_r=1.4), front=dict(colors=12, speckle=30, simplify=2, smooth_r=1.6))
tufts(f"{REPO}/assets/packs/fantasy/backgrounds/ruins/ground.svg", grass, 400, "#5f7a2a", 45)
