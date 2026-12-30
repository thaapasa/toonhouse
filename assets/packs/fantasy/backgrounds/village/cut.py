# /// script
# dependencies = ["pillow", "numpy", "scipy", "opencv-python-headless", "svgpathtools"]
# ///
"""Makes the layers of the village background.

MISE_ENV=art mise exec -- uv run --script assets/packs/fantasy/backgrounds/village/cut.py <folder with the pictures>
"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../tools"))
from layers import *

src = load("src/bg-village2-202.png")
clear = align(load("gen/village-clear.png"), src)
mid = align(load("gen/village-mid.png"), src)
far = load("gen/village-far.png")
isky = lambda h: (h[..., 0] > 116) & (h[..., 0] < 162) & (h[..., 1] > 60) & (h[..., 2] > 178)
crest = curve([(0, 474), (420, 463), (480, 458), (580, 455), (690, 455), (740, 454), (760, 445), (800, 436), (860, 426), (900, 420), (965, 412), (1075, 405), (1134, 401), (1200, 400), (1535, 398)])
nosky = ~isky(hsv(src))
inn = poly([(0, 0), (335, 0), (335, 150), (388, 232), (442, 298), (465, 330), (462, 343), (447, 347), (437, 347), (437, 352), (470, 350), (479, 352), (478, 357), (470, 360), (480, 362), (479, 415), (442, 418), (440, 365), (432, 360), (437, 426), (421, 448), (421, 480), (0, 480)])
house = poly([(961, 378), (991, 331), (991, 315), (1006, 315), (1007, 325), (1081, 313), (1081, 300), (1096, 300), (1097, 311), (1107, 309), (1138, 371), (1136, 410), (963, 416)])
cottage = poly([(1184, 368), (1256, 277), (1255, 242), (1289, 238), (1289, 263), (1384, 240), (1384, 100), (1536, 100), (1536, 460), (1194, 460), (1194, 371)])
src2 = src.copy()  # The soft shading of the dirt and the grass goes, not the house.
calm = ~(inn | house | cottage) & below(np.full(1536, 470.)) & ~poly([(0, 470), (430, 470), (500, 480), (500, 600), (0, 610)])
src2 = patch(src, flat(cv2.GaussianBlur(src, (0, 0), .8), 14, 13), calm, 1)
gm = blob(below(crest) | ((inn | house | cottage) & nosky), 1, 12)
save(frame(src2, gm), "out/village-ground.png")
# Middle: the trees and the small house, on the meadow behind the crest. The
# church hill and its small pale trees belong to the far layer.
hm = hsv(mid)
hill = poly([(583, 389), (640, 379), (690, 377), (690, 360), (755, 330), (755, 270), (790, 270), (805, 350), (890, 358), (893, 400), (866, 405), (840, 384), (800, 398), (760, 428), (745, 452), (726, 440), (716, 424), (684, 432), (664, 390), (600, 392)])
hill |= poly([(585, 360), (600, 360), (690, 355), (690, 380), (585, 392)])
mm = blob(ndi.binary_erosion(~isky(hm), border_value=1) & ~hill, 1, 12)
grass = curve([(0, 466), (420, 464), (690, 458), (740, 456), (760, 448), (860, 430), (965, 416), (1134, 406), (1535, 400)])
m, mm = down(mid, mm, grass + 6, (140, 154, 58))
save(frame(m, mm), "out/village-middle.png")
# Far: the church hill. The inn is in the way at the left, so that part is
# the right part turned around.
f = far.copy(); f[:, :490] = far[:, ::-1][:, :490]
hf = hsv(f)
fm = blob(~((hf[..., 0] > 118) & (hf[..., 0] < 165) & (hf[..., 2] > 190) & (hf[..., 1] > 40)), 1)
f, fm = down(flat(f), fm, 470, (150, 176, 84))
save(frame(mix(f, (159, 216, 242), .18), fm), "out/village-far.png")
install("village", far=dict(colors=16, speckle=16), middle=dict(colors=26, speckle=30, simplify=2, smooth_r=1.8),
        ground=dict(colors=40, extra=['#2c4a6c'], speckle=36, simplify=2.2, smooth_r=1.5, power=.4))
