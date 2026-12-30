# /// script
# dependencies = ["pillow", "numpy", "scipy", "opencv-python-headless", "svgpathtools"]
# ///
"""Makes the layers of the castle background.

MISE_ENV=art mise exec -- uv run --script assets/packs/fantasy/backgrounds/castle/cut.py <folder with the pictures>
"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../tools"))
from layers import *

src = load("src/bg-castle-201.png")
edit = align(load("gen/castle-clean.png"), src)
clean = patch(src, edit, poly([(0, 640), (120, 640), (230, 720), (230, 830), (0, 840)]) | poly([(1190, 660), (1536, 650), (1536, 896), (1330, 896), (1190, 780)]), 8)
far = load("gen/castle-far.png")
isky = lambda h: (h[..., 0] > 125) & (h[..., 0] < 160) & (h[..., 1] > 40) & (h[..., 2] > 180)
# Far: the hills, a little paler than in the picture. The lower half is one color.
fm = blob(~isky(hsv(far)))
top = curve([(0, 482), (500, 470), (820, 476), (1535, 478)])
f, fm = down(flat(far), fm, top + 8, (150, 186, 122))
save(frame(mix(f, (159, 216, 242), .12), fm), "out/castle-far.png")
# Middle: the castle on its hill, with the ground under the crest.
h = hsv(clean)
hill = (h[..., 1] < 95) & (h[..., 0] > 60) & (h[..., 0] < 110) & (h[..., 2] > 125)
hill &= ~poly([(700, 0), (1010, 0), (1010, 400), (700, 400)])
mm = blob(~isky(h) & ~blob(hill, 2, 60), 1, 60)
crest = curve([(0, 516), (170, 504), (360, 517), (560, 499), (760, 509), (980, 502), (1200, 480), (1380, 487), (1535, 476)])
m = clean.copy(); m[below(np.full(1536, 640.))] = (118, 139, 48)
save(frame(m, mm), "out/castle-middle.png")
# Ground: from the crest down.
hs = hsv(clean)
grass = below(crest + 12) & (hs[..., 0] > 44) & (hs[..., 0] < 75) & ~poly([(1200, 650), (1536, 720), (1536, 896), (1450, 896), (1200, 770)]) & ~poly([(0, 720), (180, 800), (180, 896), (0, 896)])
grass = ndi.binary_opening(ndi.binary_closing(np.pad(grass, 9, mode="edge"), iterations=4), iterations=8)[9:-9, 9:-9]
g = shades(clean, grass, 430)
g = edge_line(g, None, crest, (78, 94, 34), 1.1)
save(frame(g, below(crest)), "out/castle-ground.png")
# Front: the wall, and the boulder moved down to the bottom of the frame.
hs = hsv(src)
green = (hs[..., 0] > 48) & (hs[..., 0] < 100) & (hs[..., 1] > 120) & (hs[..., 2] > 60)
wall = poly([(1222, 700), (1236, 676), (1310, 674), (1536, 745), (1536, 896), (1500, 896), (1440, 850), (1290, 768), (1226, 752)]) & ~green
rock = poly([(0, 690), (30, 664), (85, 654), (130, 676), (172, 740), (172, 800), (0, 800)]) & ~green
A = np.float32([[1.15, 0, -18], [0, 1.15, 70]])
fr = src.copy()
r2 = cv2.warpAffine(src, A, (1536, 896), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
m2 = cv2.warpAffine(tidy(rock).astype(np.uint8) * 255, A, (1536, 896), borderMode=cv2.BORDER_REPLICATE) > 127
fr[m2] = r2[m2]
save(frame(flat(fr, 3, 6), tidy(wall) | m2), "out/castle-front.png")
install("castle", far=dict(colors=9), middle=dict(colors=30, speckle=14, simplify=1.8), ground=dict(colors=18, speckle=20, simplify=1.8, smooth_r=1.2), front=dict(colors=14, speckle=20))
tufts(f"{REPO}/assets/packs/fantasy/backgrounds/castle/ground.svg", grass, 430, "#557024", 45)
