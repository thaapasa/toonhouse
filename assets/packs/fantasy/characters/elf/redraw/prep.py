# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Turns the generated images of the elf into flat pictures.

Usage: uv run --script prep.py <folder of the images> <folder for the pictures>
See assets/jointed-characters.md.
"""

import sys
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[5] / "assets" / "tools" / "jointed"))
from flat import ZOOM, Piece, Roles, curve, disc, folders  # noqa: E402

SRC, OUT = folders()
ROLES = Roles(HERE / "roles.json")

BLACK = [(4, 2, 0), (14, 10, 10)]
HEAD = {
    "outline": BLACK,
    "skin": [(232, 177, 121)],
    "skin-shadow": [(201, 145, 90)],
    "hair": [(210, 200, 183)],
    "hair-shadow": [(187, 173, 154)],
}
CLASSIC = {
    "outline": BLACK,
    "skin": [(239, 191, 139)],
    "skin-shadow": [(203, 151, 99)],
    "hair": [(216, 208, 190)],
    "hair-shadow": [(171, 159, 141), (187, 177, 160)],
}
LINES = {"line": 0.6, "pale": 0.08, "faint": 200, "bold": 2.8, "rim": 3.5}


def hanging_hair(p, edge, strands, shadow):
    """Draws the hair below the head. In the image it ends at the shoulders."""
    p.set(p.role > -9, None)
    p.fill("hair", *edge)
    p.fill("hair-shadow", *curve(shadow), only=["hair"])
    for strand in strands:
        p.line(*strand, width=3.4, over=["hair", "hair-shadow"])


def lock_of_hair(p, left, right, strand):
    """Draws a lock that hangs in front of the ear. The one in the image has too many lines."""
    p.fill("hair", *curve(left), *curve(right[::-1]))
    p.fill("hair-shadow", *curve(left), *curve([(x + 13, y) for x, y in left])[::-1], only=["hair"])
    p.line(*strand, width=3, over=["hair"])
    p.line(*left, width=5)
    p.line(*right, width=5)


def enlarged(box, **options):
    """A view of the new head. Another size of the image would be another drawing."""
    image = Image.open(SRC / "heads-711.png")
    image = image.resize((round(image.width * 1.6), round(image.height * 1.6)), Image.LANCZOS)
    data = BytesIO()
    image.save(data, "png")
    data.seek(0)
    return Piece(ROLES, data, box, HEAD, line=0.6, pale=0.1, faint=150, bold=2.6, rim=3.5, **options)


def strand(p, *points, width=5):
    """A strand of hair that gets thinner towards its end."""
    path = curve(points)
    n = len(path) - 1
    for i in range(0, n, 4):
        p.line(path[i], path[min(i + 4, n)], width=max(1, width * (1 - i / n)), over=["hair", "hair-shadow"])


def edge_line(p, *points, width=4.5):
    """Gives the hair inside a polygon a smooth outline along its outer edge."""
    solid = ndimage.binary_opening(p.role >= 0, disc(6 * ZOOM))
    inner = ndimage.binary_erosion(solid, disc(round(width * ZOOM)), border_value=1)
    where = p.mask(*points) & p.of("hair", "hair-shadow", "outline")
    p.set(where & ~solid, None)
    p.set(where & solid & ~inner, "outline")


def braid(p, left, right, step, middle, half, end):
    """Draws a braid that hangs down and ends in a tie and a tuft.

    `left` and `right` are the heights of the first notches on the two sides, and
    `step` is the distance between the notches of a side. `middle` and `half` give
    the middle and half the width at a height. `end` is the height of the tie.
    """

    def at(k, y):
        return (middle(y) + k * half(y), y)

    sides = []
    for side, top in ((-1, left), (1, right)):
        edge = [at(0.8 * side, top)]
        y = top
        while y < end:
            low = y + step if y + 1.4 * step < end else end
            deep = 0.8 if low < end else 0.5
            edge += [at(1.02 * side, y + 0.3 * (low - y)), at(1.04 * side, y + 0.6 * (low - y)), at(deep * side, low)]
            y = low
        sides.append(edge)
    arcs = [[curve(e[i : i + 4]) for i in range(0, len(e) - 1, 3)] for e in sides]
    shape = [q for a in arcs[0] for q in a] + [q for a in arcs[1][::-1] for q in a[::-1]]

    tuft = [at(-0.45, end + 20), at(-0.8, end + 60), at(-0.75, end + 110), at(-0.2, end + 165), at(0.05, end + 140), at(0.3, end + 170),
            at(0.8, end + 100), at(0.75, end + 55), at(0.45, end + 20)]  # fmt: skip
    p.fill("hair", *tuft[:4], *tuft[4:])
    p.line(*tuft[:4], width=5)
    p.line(*tuft[3:6], width=5)
    p.line(*tuft[5:], width=5)
    strand(p, at(0, end + 20), at(-0.05, end + 70), at(0.05, end + 120), width=5)

    p.fill("hair", *shape)
    for a in arcs[1]:
        # Each strand from the right has a shadow along its outer edge.
        depth = np.sin(np.linspace(0, np.pi, len(a))) * 0.34
        inside = [(x - d * half(y), y) for (x, y), d in zip(a, depth)]
        p.fill("hair-shadow", *a, *inside[::-1], only=["hair"])
    for side in arcs:
        for a in side:
            p.line(a[0], *a[5::6], a[-1], width=5)
    for y in np.arange(left, end - 0.5 * step, step):
        p.line(at(-0.8, y), at(-0.4, y + 0.2 * step), at(-0.1, y + 0.45 * step), at(-0.02, y + 0.62 * step), width=5, over=["hair", "hair-shadow"])
    for y in np.arange(right, end - 0.5 * step, step):
        p.line(at(0.8, y), at(0.3, y + 0.18 * step), at(-0.05, y + 0.45 * step), at(-0.1, y + 0.8 * step), at(0, y + 1.1 * step),
               width=5, over=["hair", "hair-shadow"])  # fmt: skip

    tie = [at(-0.58, end - 16), at(-0.62, end + 24), at(0.62, end + 24), at(0.58, end - 16)]
    p.fill("bodice", *tie)
    for a, b in zip(tie, [*tie[1:], tie[0]]):
        p.line(a, b, width=5)


def head_side():
    p = enlarged((60, 0, 980, 1700))

    def g(*points):
        """Points of the whole image."""
        return [(x - 60, y) for x, y in points]

    # The eye, the brow and the mouth, which the renderer draws, and the line of the
    # smile, which makes her look old.
    p.fill("skin", *g((725, 420), (745, 370), (800, 350), (870, 352), (872, 395), (858, 425), (854, 460), (858, 510), (740, 515), (725, 470)))
    p.fill("skin", *g((755, 700), (765, 640), (810, 590), (830, 610), (830, 634), (884, 634), (886, 646), (874, 660), (872, 690), (860, 705), (760, 720)))

    # One clean hairline, without the gaps between the strands.
    line = [(742, 245), (736, 290), (722, 345), (692, 388), (652, 414), (622, 436), (598, 474), (570, 500), (546, 486)]
    p.fill("hair", *g((700, 230), *line, (520, 450), (600, 330)), only=["skin", "skin-shadow", "outline"])
    p.fill("skin", *g(*line[3:8], (556, 560), (556, 740), (620, 740), (760, 420)))
    p.line(*g(*line), width=5)

    # Few strands, in place of the many of the image.
    p.fill("hair", *g((100, 530), (100, 290), (280, 60), (560, 40), (745, 80), (780, 142), (780, 152), (740, 220), (725, 290), (700, 350),
           (640, 405), (560, 452), (540, 462), (500, 436), (420, 412), (330, 398), (300, 410), (330, 450), (420, 570), (250, 620), (140, 620)),
           only=["outline", "hair-shadow"])  # fmt: skip
    edge_line(p, *g((100, 540), (100, 290), (280, 40), (560, 30), (765, 80), (765, 170), (300, 300), (230, 540)))
    # The loose tuft at the forehead, in a simple shape.
    p.erase(*g((846, 182), (930, 170), (930, 330), (874, 318), (864, 284), (850, 240), (838, 212)))
    p.line(*g((824, 210), (842, 238), (856, 270), (866, 306), (874, 340)), width=5)
    tuft = [(832, 196), (856, 190), (878, 206), (892, 238), (893, 276), (886, 300), (878, 264), (862, 234), (842, 218), (826, 214)]
    p.fill("hair", *curve(g(*tuft[:6])), *curve(g(*tuft[5:])))
    p.line(*g(*tuft[:6]), width=4)
    p.line(*g(*tuft[5:]), width=4)
    strand(p, *g((818, 205), (822, 178), (805, 152), (760, 137), (690, 135), (600, 155), (520, 195)))
    strand(p, *g((728, 190), (690, 232), (630, 285), (540, 330), (420, 356)))
    strand(p, *g((700, 352), (640, 385), (560, 404), (470, 404)))
    p.fill("hair", *g((322, 380), (420, 380), (560, 420), (560, 458), (505, 441), (450, 422), (380, 408), (322, 402)), only=["outline"])
    strand(p, *g((168, 500), (182, 430), (212, 360), (250, 300)))

    lock = p.copy()
    lock.set(lock.role > -9, None)
    thin_lock(lock, g((546, 486), (536, 530), (530, 590), (538, 660), (532, 730), (546, 800), (566, 870)),
              g((594, 480), (574, 530), (562, 590), (572, 660), (564, 730), (566, 800), (566, 870)))  # fmt: skip
    lock.save(OUT, "head-lock")

    hair = p.copy()
    hair.set(hair.role > -9, None)
    hair.line(*g((147, 430), (151, 485), (160, 530)), width=5)
    back = [(160, 530), (138, 565), (129, 605), (135, 640), (152, 665)]
    low = [(462, 560), (462, 620), (446, 690), (410, 745), (350, 795), (296, 850), (268, 893)]
    hair.fill("hair", *g((147, 430), (151, 485), *curve(back), (180, 860), *curve(low)[::-1], (500, 440)))
    braid(hair, 665, 743, 150, lambda y: 185 - 60 - 20 * np.sin((y - 700) / 320), lambda y: np.interp(y, [650, 900, 1440], [62, 92, 58]), 1440)
    hair.fill("hair", *g((300, 560), (458, 560), (440, 690), (350, 790), (262, 880), (200, 820), (185, 700)), only=["outline", "hair-shadow"])
    hair.fill("hair-shadow", *g(*curve(low), (230, 880), (300, 790), (390, 690), (410, 560)), only=["hair"])
    hair.line(*g(*back), width=5)
    hair.line(*g(*low), width=5)
    strand(hair, *g((178, 735), (172, 670), (200, 600), (270, 530), (330, 480)))
    strand(hair, *g((182, 800), (205, 730), (270, 670), (350, 610), (390, 560)))
    strand(hair, *g((190, 880), (225, 820), (300, 765), (380, 710), (425, 640)))
    hair.save(OUT, "head-long")

    # Cut the hair below the ear and the neck along the jaw.
    p.erase(*g((60, 540), (150, 540), (230, 505), (330, 448), (352, 485), (400, 542), (450, 598), (478, 616), (502, 621), (526, 612), (532, 604), (545, 650),
            (566, 700), (600, 738), (660, 770), (740, 797), (790, 812), (790, 1700), (60, 1700)))  # fmt: skip
    p.erase(*g((700, 824), (980, 824), (980, 1700), (700, 1700)))
    p.line(*g((698, 813), (740, 808), (800, 815), (840, 815)), width=5)
    p.line(*g((310, 408), (380, 412), (450, 426), (505, 446), (545, 476)), width=5)
    p.line(*g((310, 408), (322, 440), (352, 485), (400, 542), (446, 590), (474, 611), (502, 617), (522, 612), (530, 602)), width=5.5)
    p.keep_largest()
    p.save(OUT, "head")

    neck = p.copy()
    neck.set(neck.role > -9, None)
    neck.fill("skin-shadow", *g((440, 560), (560, 560), (780, 800), (712, 818), (680, 860), (660, 905), (648, 960), (646, 1060), (440, 1060)))
    neck.fill("skin", *g((440, 690), (540, 740), (600, 850), (660, 905), (648, 960), (646, 1060), (440, 1060)), only=["skin-shadow"])
    neck.line(*g((440, 620), (446, 850), (440, 1060)), width=5)
    neck.line(*g((745, 808), (704, 822), (678, 865), (658, 905), (646, 965), (646, 1060)), width=5)
    neck.save(OUT, "head-neck")


def thin_lock(p, left, right):
    """A lock that comes out of the hair at its top, where it has no line."""
    top = (left[0][0] + right[0][0]) / 2, min(left[0][1], right[0][1]) - 14
    p.fill("hair", top, *curve(left), *curve(right)[::-1])
    p.line(*left, width=3.5)
    p.line(*right, width=3.5)


def head_front():
    p = enlarged((1070, 0, 1950, 1740))

    def g(*points):
        """Points of the whole image."""
        return [(x - 1070, y) for x, y in points]

    p.fill("skin", *g((1310, 430), (1330, 395), (1400, 385), (1470, 400), (1480, 440), (1500, 500), (1470, 540), (1330, 530), (1304, 490)))
    p.fill("skin", *g((1550, 430), (1560, 395), (1640, 380), (1700, 395), (1722, 430), (1730, 490), (1700, 540), (1560, 560), (1528, 575), (1528, 470)))
    p.fill("skin", *g((1330, 620), (1440, 620), (1450, 645), (1590, 645), (1600, 620), (1690, 620), (1690, 690), (1640, 745), (1400, 745), (1340, 690)))
    p.line(*g((1536, 470), (1531, 500), (1532, 530), (1538, 556)), width=5, role="skin-shadow")

    left = [(1354, 245), (1350, 300), (1343, 350), (1322, 400), (1292, 450), (1286, 500), (1292, 560), (1303, 614)]
    right = [(1670, 245), (1676, 300), (1686, 350), (1712, 400), (1742, 445), (1748, 500), (1742, 560), (1730, 614)]
    # One clean hairline, and whole ears under the locks.
    p.fill("hair", *g(*left[:5], (1262, 470), (1220, 445), (1290, 330)), only=["skin", "skin-shadow", "outline"])
    p.fill("hair", *g(*right[:5], (1772, 462), (1806, 440), (1730, 330)), only=["skin", "skin-shadow", "outline"])
    p.fill("skin", *g((1262, 474), *left[4:], (1278, 606), (1254, 590), (1246, 540), (1254, 500)))
    p.fill("skin", *g((1770, 466), *right[4:], (1754, 604), (1776, 588), (1784, 540), (1776, 500)))
    p.fill("skin", *g(*left[2:], (1340, 640), (1350, 440)), only=["outline", "hair", "hair-shadow", "skin-shadow"])
    p.fill("skin", *g(*right[2:], (1694, 640), (1690, 440)), only=["outline", "hair", "hair-shadow", "skin-shadow"])
    p.line(*g((1142, 430), (1190, 452), (1226, 482), (1248, 520)), width=5)
    p.line(*g((1868, 426), (1830, 452), (1796, 486), (1774, 522)), width=5)
    for ear in (((1232, 492), (1228, 530), (1246, 556), (1262, 530), (1252, 500)), ((1792, 492), (1796, 530), (1778, 556), (1762, 530), (1770, 500))):
        p.fill("skin-shadow", *g(*ear), smooth=True)
    p.line(*g(*left), width=5)
    p.line(*g(*right), width=5)
    p.line(*g((1292, 452), (1262, 470), (1228, 448), (1180, 424)), width=5)
    p.line(*g((1742, 447), (1770, 462), (1800, 444), (1846, 420)), width=5)

    for side in (
        ((1160, 402), (1140, 330), (1200, 160), (1330, 60), (1440, 30), (1530, 30), (1530, 218), (1480, 190), (1420, 170), (1362, 200), (1342, 250), (1338, 345),
         (1290, 440), (1262, 462), (1220, 440)),
        ((1846, 400), (1860, 330), (1820, 160), (1690, 60), (1590, 30), (1526, 30), (1530, 218), (1580, 190), (1640, 180), (1672, 210), (1682, 280), (1694, 345),
         (1738, 434), (1770, 454), (1806, 436)),
    ):  # fmt: skip
        p.fill("hair", *g(*side), only=["outline", "hair-shadow"])
    edge_line(p, *g((1150, 412), (1150, 20), (1862, 20), (1862, 402), (1770, 402), (1700, 330), (1340, 330), (1260, 412)))
    # The hairline at the forehead, with the shadow under the hair.
    for top, low in (
        ([(1352, 275), (1360, 232), (1382, 200), (1412, 186), (1450, 192), (1492, 214), (1528, 238)], [(1352, 275), (1376, 244), (1412, 226), (1452, 220), (1492, 226), (1528, 238)]),
        ([(1672, 275), (1664, 232), (1644, 204), (1612, 191), (1578, 198), (1550, 217), (1528, 238)], [(1672, 275), (1656, 242), (1624, 226), (1590, 220), (1556, 228), (1528, 238)]),
    ):  # fmt: skip
        p.fill("skin", *g(*curve(low), (1528, 300), (top[0][0], 330)))
        p.fill("hair-shadow", *g(*curve(top), *curve(low)[::-1]))
        p.line(*g(*low), width=3.5)
        p.line(*g(*top), width=4.5)
    strand(p, *g((1526, 228), (1534, 180), (1516, 130), (1470, 92)))
    strand(p, *g((1512, 205), (1470, 165), (1400, 158), (1330, 190), (1280, 250)))
    strand(p, *g((1540, 215), (1580, 165), (1650, 155), (1720, 190), (1768, 250)))
    strand(p, *g((1340, 330), (1300, 385), (1250, 415)))
    strand(p, *g((1690, 330), (1724, 380), (1778, 410)))
    strand(p, *g((1200, 370), (1230, 320), (1280, 280)))
    strand(p, *g((1822, 360), (1800, 310), (1756, 270)))

    lock = p.copy()
    lock.set(lock.role > -9, None)
    thin_lock(lock, g((1262, 472), (1250, 520), (1240, 590), (1248, 660), (1266, 730), (1272, 790), (1266, 850)),
              g((1292, 452), (1282, 520), (1268, 590), (1280, 660), (1294, 730), (1290, 790), (1266, 850)))  # fmt: skip
    thin_lock(lock, g((1742, 447), (1754, 520), (1766, 590), (1754, 660), (1742, 730), (1750, 790), (1772, 850)),
              g((1770, 464), (1784, 520), (1796, 590), (1784, 660), (1772, 730), (1776, 790), (1772, 850)))  # fmt: skip
    lock.save(OUT, "head-front-lock")

    hair = p.copy()
    hair.set(hair.role > -9, None)
    roll = [(1830, 480), (1846, 560), (1846, 620), (1826, 690), (1786, 752), (1740, 805), (1700, 836), (1664, 846)]
    hair.fill("hair-shadow", *g(*curve(roll), (1644, 846), (1644, 700), (1730, 480)))
    hair.fill("hair", *g((1816, 480), (1850, 560), (1850, 620), (1830, 690), (1780, 752), (1780, 690), (1808, 600)), only=["hair-shadow"])
    hair.line(*g(*roll), width=5)

    back = [(1190, 470), (1170, 540), (1163, 610), (1172, 665), (1197, 706)]
    low = [(1330, 640), (1352, 730), (1364, 800), (1362, 870), (1332, 930)]
    hair.fill("hair", *g(*curve(back), (1260, 900), *curve(low)[::-1], (1320, 470)))
    braid(hair, 706, 780, 150, lambda y: 1250 - 1070 + 0 * y, lambda y: np.interp(y, [700, 950, 1488], [70, 92, 60]), 1488)
    hair.fill("hair", *g((1290, 560), (1330, 640), (1350, 730), (1360, 800), (1356, 870), (1322, 924), (1262, 860), (1240, 740)), only=["outline", "hair-shadow"])
    hair.fill("hair-shadow", *g(*curve(low), (1290, 905), (1318, 820), (1290, 700), (1280, 600)), only=["hair"])
    hair.line(*g(*back), width=5)
    hair.line(*g(*low), width=5)
    strand(hair, *g((1240, 786), (1218, 710), (1216, 640), (1206, 580)))
    strand(hair, *g((1246, 900), (1262, 820), (1290, 760), (1296, 690)))
    hair.save(OUT, "head-front-long")

    ear = [(1118, 412), (1128, 440), (1150, 475), (1185, 525), (1225, 570), (1250, 595), (1275, 610), (1303, 614)]
    jaw = [(1303, 614), (1315, 655), (1330, 700), (1350, 735), (1380, 766), (1430, 812), (1460, 832), (1490, 842), (1517, 845), (1548, 842),
           (1580, 830), (1610, 805), (1652, 765), (1682, 733), (1702, 695), (1717, 655), (1730, 614)]  # fmt: skip
    far = [(1730, 614), (1755, 610), (1780, 590), (1820, 545), (1850, 500), (1875, 455), (1896, 406)]
    p.keep(*g((1070, 0), (1070, 410), *ear, *jaw, *far, (1950, 400), (1950, 0)))
    for edge in (ear, jaw, far):
        p.line(*g(*edge), width=5.5)
    p.keep_largest()
    p.save(OUT, "head-front")

    neck = p.copy()
    neck.set(neck.role > -9, None)
    neck.fill("skin", *g((1392, 740), (1642, 740), (1648, 1060), (1386, 1060)))
    neck.fill("skin-shadow", *g((1392, 740), (1642, 740), *curve([(1644, 830), (1590, 900), (1517, 925), (1446, 900), (1392, 830)])))
    neck.line(*g((1392, 740), (1394, 880), (1386, 1060)), width=5)
    neck.line(*g((1642, 740), (1640, 880), (1648, 1060)), width=5)
    neck.save(OUT, "head-front-neck")


def classic_side():
    p = Piece(ROLES, SRC / "heads-401.png", (0, 120, 1000, 1820), CLASSIC, **LINES)
    # The eye, the brow and the mouth. The renderer draws them.
    p.fill("skin", (728, 460), (735, 395), (830, 380), (895, 385), (905, 420), (889, 450), (884, 500),
           (884, 550), (760, 560), (745, 500))  # fmt: skip
    p.erase((909, 448), (950, 448), (950, 490), (903, 490))
    p.line((916, 425), (902, 458), (896, 485), (901, 512), width=5)
    p.fill("skin", (812, 680), (900, 676), (914, 690), (896, 712), (899, 735), (878, 765), (812, 765),
           only=["outline", "skin-shadow", "hair", "hair-shadow"])  # fmt: skip
    p.fill("blush", *oval(775, 655, 46, 27), only=["skin"], smooth=True)
    p.shade_back("hair", "hair-shadow", [(90, 0), (260, 26), (420, 22), (600, 0)], 90, 600)

    # The lock in front of the ear hangs on its own.
    lock = p.copy()
    lock.set(lock.role > -9, None)
    lock_of_hair(
        lock,
        [(561, 484), (564, 640), (574, 840), (592, 1040), (618, 1190), (654, 1300)],
        [(638, 484), (633, 600), (633, 760), (642, 980), (656, 1150), (654, 1300)],
        [(600, 520), (600, 700), (608, 880), (622, 1060)],
    )
    lock.save(OUT, "head-classic-lock")

    p.fill("skin", (556, 620), (650, 620), (650, 860), (556, 860))
    p.fill("skin", (640, 740), (712, 780), (712, 840), (640, 800))
    p.fill("skin", (545, 560), (562, 560), (562, 700), (545, 700), only=["skin-shadow"])
    p.erase((0, 640), (150, 640), (300, 600), (430, 560), (470, 606), (512, 646), (556, 652), (590, 716), (640, 776), (708, 834),
            (780, 846), (850, 858), (850, 1700), (0, 1700))  # fmt: skip
    p.erase((0, 870), (1000, 870), (1000, 1700), (0, 1700))
    p.keep_largest()
    p.save(OUT, "head-classic")

    neck = p.copy()
    neck.set(neck.role > -9, None)
    neck.fill("skin", (500, 640), (730, 780), (705, 880), (672, 1000), (664, 1080), (480, 1080), (480, 900))
    neck.fill("skin-shadow", (500, 600), (650, 620), (740, 780), (690, 905), (600, 860), (500, 800))
    neck.line((710, 820), (690, 900), (672, 1000), (664, 1080), width=5)
    neck.line((486, 640), (484, 900), (480, 1080), width=5)
    neck.save(OUT, "head-classic-neck")

    front = [(520, 610), (518, 700), (508, 790), (484, 880), (444, 960), (390, 1040), (336, 1120), (298, 1210), (276, 1310),
             (258, 1410), (232, 1500), (206, 1560)]  # fmt: skip
    back = [(118, 1620), (72, 1500), (56, 1380), (62, 1230), (90, 1090), (122, 960), (152, 840), (172, 740), (182, 600), (190, 420)]
    hair = p.copy()
    hanging_hair(
        hair,
        [*curve(front), (196, 1480), (168, 1600), (150, 1530), *curve(back), (300, 360), (520, 480)],
        [
            [(362, 505), (330, 650), (270, 830), (190, 1020), (140, 1180), (124, 1340)],
            [(446, 590), (410, 740), (330, 920), (250, 1080), (206, 1230), (196, 1360)],
            [(246, 610), (226, 740), (178, 900), (150, 1010)],
        ],
        [(446, 590), (440, 760), (380, 920), (300, 1080), (244, 1240), (226, 1400), (212, 1530), (262, 1420), (300, 1220),
         (350, 1120), (450, 970), (520, 780), (524, 600)],
    )
    hair.line(*front, width=5)
    hair.line((206, 1560), (200, 1520), (196, 1480), width=5)
    hair.line((196, 1480), (184, 1550), (168, 1600), width=5)
    hair.line((168, 1600), (156, 1560), (150, 1530), width=5)
    hair.line((150, 1530), (136, 1580), (118, 1620), width=5)
    hair.line(*back, width=5)
    hair.save(OUT, "head-classic-long")


def classic_front():
    p = Piece(ROLES, SRC / "heads-401.png", (1040, 120, 2048, 1820), CLASSIC, **LINES)
    p.fill("skin", (250, 455), (262, 425), (330, 405), (420, 415), (432, 460), (452, 470), (452, 580), (400, 580), (300, 570),
           (252, 520))  # fmt: skip
    p.fill("skin", (684, 455), (672, 425), (604, 405), (514, 415), (502, 460), (502, 560), (534, 580), (634, 570), (682, 520))
    p.fill("skin", *oval(253, 446, 7, 14), only=["outline"])
    p.fill("skin", *oval(682, 442, 9, 18), only=["outline"])
    p.fill("skin", (380, 700), (560, 700), (560, 780), (380, 780))
    p.fill("blush", *oval(318, 650, 48, 27), only=["skin"], smooth=True)
    p.fill("blush", *oval(619, 650, 48, 27), only=["skin"], smooth=True)
    p.shade_back("hair", "hair-shadow", [(60, 0), (200, 20), (420, 30)], 60, 420)

    lock = p.copy()
    lock.set(lock.role > -9, None)
    for m in (lambda *points: points, lambda *points: [(943 - x, y) for x, y in points]):
        lock_of_hair(
            lock,
            m((195, 484), (199, 700), (205, 900), (209, 1100), (214, 1200), (230, 1300)),
            m((241, 484), (243, 600), (250, 760), (258, 980), (260, 1130), (230, 1300)),
            m((220, 560), (226, 760), (233, 960), (235, 1100)),
        )
    lock.save(OUT, "head-classic-front-lock")

    side = [(0, 430), (64, 430), (88, 478), (113, 530), (146, 580), (192, 622), (240, 630), (254, 690), (284, 745), (332, 791),
            (392, 837), (432, 862), (468, 868)]  # fmt: skip
    p.erase(*side, *[(937 - x, y) for x, y in side[::-1]], (1008, 430), (1008, 1700), (0, 1700))
    for ring in ([(0, 440), (188, 440), (188, 640), (0, 640)], [(1008, 440), (749, 440), (749, 640), (1008, 640)],
                 [(236, 626), (701, 626), (701, 1000), (236, 1000)]):  # fmt: skip
        p.fill(None, *ring, only=["hair", "hair-shadow"])
    # The ends of the lines that crossed the cut.
    ticks = (p.role >= 0) & ~ndimage.binary_opening(p.role >= 0, disc(9))
    p.set(ticks & p.mask((0, 460), (1008, 460), (1008, 850), (0, 850)), None)
    p.keep_largest()
    p.save(OUT, "head-classic-front")

    neck = p.copy()
    neck.set(neck.role > -9, None)
    neck.fill("skin", (346, 760), (592, 760), (594, 1080), (344, 1080))
    neck.fill("skin-shadow", (346, 760), (592, 760), *curve([(594, 860), (540, 925), (469, 948), (398, 925), (346, 860)]))
    neck.line((346, 760), (348, 900), (344, 1080), width=5)
    neck.line((592, 760), (590, 900), (594, 1080), width=5)
    neck.save(OUT, "head-classic-front-neck")

    hair = p.copy()
    hair.set(hair.role > -9, None)
    for flip, low in ((False, 0), (True, 240)):
        def at(points, low=low, flip=flip):
            moved = [(x, y - low * max(0, y - 900) / 700) for x, y in points]
            return [(937 - x, y) for x, y in moved] if flip else moved

        half = p.copy()
        inner = at([(344, 740), (348, 850), (334, 940), (300, 1010), (268, 1090), (250, 1200), (240, 1320), (214, 1440)])
        outer = at([(110, 1570), (60, 1450), (44, 1300), (46, 1120), (72, 960), (98, 800), (118, 620), (130, 400)])
        tips = at([(214, 1440), (200, 1390), (168, 1530), (146, 1460), (110, 1570)])
        hanging_hair(
            half,
            [*curve(inner), *tips, *curve(outer), *at([(300, 380), (330, 600)])],
            [
                at([(178, 600), (170, 780), (140, 980), (112, 1180), (108, 1340)]),
                at([(230, 640), (222, 860), (190, 1060), (166, 1240), (164, 1380)]),
            ],
            at([(170, 560), (180, 760), (172, 960), (180, 1160), (196, 1360), (214, 1440), (250, 1200), (300, 1010), (360, 850),
                (350, 600)]),
        )
        half.line(*inner, width=5)
        half.line(*outer, width=5)
        for a, b in zip(tips, tips[1:]):
            half.line(a, b, width=5)
        hair.role[half.role >= 0] = half.role[half.role >= 0]
    hair.save(OUT, "head-classic-front-long")


def tunic():
    colors = {
        "outline": BLACK,
        "tunic": [(69, 130, 63)],
        "tunic-shadow": [(50, 105, 45), (57, 116, 62)],
        "bodice": [(88, 61, 38)],
        "bodice-shadow": [(60, 40, 24)],
        "brooch": [(250, 250, 250)],
    }
    p = Piece(ROLES, SRC / "tunic-402.png", (300, 60, 860, 1480), colors, line=0.6, faint=220, bold=1.6, rim=2.4)
    # The mannequin is white. The arm covers the hole of the sleeve.
    p.fill("tunic", *oval(150, 236, 94, 142), smooth=True)
    p.fill("tunic", (205, 90), (290, 120), (330, 180), (290, 200), (240, 190), only=["outline", "tunic-shadow"])
    p.set(p.of("brooch"), None)
    front = [(296, 138), (322, 164), (352, 196), (384, 232), (410, 264), (432, 306), (437, 345), (429, 410), (418, 490), (410, 570),
             (413, 640), (424, 690), (430, 712)]  # fmt: skip
    low = [(148, 664), (154, 646), (200, 637), (260, 650), (312, 680), (356, 718), (392, 744), (416, 750), (430, 712)]
    skirt = p.copy()

    # The laces are too small to show.
    p.fill("bodice", (342, 285), (360, 276), (408, 266), *front[5:], *low[::-1][:3], (340, 690), (352, 640))
    chest = [(116, 384), (160, 378), (212, 336), (258, 290), (310, 268), (362, 262), (408, 266)]
    p.fill("bodice", *curve(chest), (420, 300), (400, 700), (352, 690), (300, 640), (200, 622), (185, 560), (150, 440))
    p.fill("tunic", *curve(chest), (408, 262), (372, 226), (340, 194), (316, 172), (200, 250), only=["outline", "bodice", "tunic-shadow"])
    p.erase(*curve(front), (560, 712), (560, 0), (300, 0))
    p.fill("tunic", *curve(front[:5]), (300, 266), (250, 150))
    p.line(*front, width=4)
    p.line(*chest, width=4)
    p.line((262, 300), (296, 400), (300, 500), (292, 590), (306, 672), width=3)
    p.erase(*curve(low), (560, 712), (560, 1420), (0, 1420), (0, 664))
    p.line(*low, width=4)
    p.line(*[(x + 1, y - 13) for x, y in low[1:-1]], width=2.6)
    top = [(160, 47), (205, 57), (253, 82), (281, 112), (296, 138)]
    p.erase(*curve(top), (310, 138), (310, 0), (150, 0))
    p.line(*top, width=4)
    p.shade_back("tunic", "tunic-shadow", [(90, 14), (250, 18), (384, 14)], 60, 384, line=4)
    p.shade_back("bodice", "bodice-shadow", [(384, 14), (520, 26), (650, 20)], 384, 646, line=4)
    p.keep_largest()
    p.save(OUT, "torso")

    collar = p.copy()
    collar.set(collar.role > -9, None)
    rim = [(160, 47), (200, 36), (252, 46), (292, 78), (306, 112), (300, 142)]
    collar.fill("tunic-shadow", *curve(rim), (290, 190), (170, 120))
    collar.line(*rim, width=4)
    collar.save(OUT, "torso-collar")

    # The skirt starts under the bodice. There it is narrower, so that it stays
    # behind the bodice in a bow.
    skirt.fill("tunic", (150, 480), (430, 480), (424, 790), (300, 790), (150, 690))
    skirt.erase((0, 0), (560, 0), (560, 716), (431, 716), (398, 650), (376, 560), (240, 560), (210, 620), (149, 668), (0, 668))
    # Folds at the hips would tangle in the lap of a sitting elf.
    skirt.fill("tunic", (340, 760), (428, 760), (442, 1010), (340, 1010), only=["outline", "tunic-shadow"])
    skirt.line((240, 562), (210, 620), (149, 674), width=4)
    skirt.line((376, 562), (398, 650), (431, 736), width=4)
    skirt.shade_back("tunic", "tunic-shadow", [(700, 16), (1000, 24), (1240, 24)], 700, 1240)
    skirt.set((skirt.role >= 0) & ~ndimage.binary_opening(skirt.role >= 0, disc(12)), None)
    skirt.keep_largest()
    skirt.save(OUT, "skirt")


def arm():
    colors = {
        "outline": BLACK,
        "tunic": [(43, 141, 70)],
        "tunic-shadow": [(31, 112, 54)],
        "skin": [(238, 178, 111)],
        "skin-shadow": [(200, 146, 92)],
    }
    options = {"line": 0.66, "faint": 160, "bold": 2.6, "rim": 3.6}
    p = Piece(ROLES, SRC / "arm-402.png", (180, 20, 600, 1600), colors, **options)
    hand = p.copy()
    # The seams of the shoulder show as a second outline.
    p.fill("tunic", (90, 130), (130, 130), (130, 520), (116, 520), (84, 300), only=["outline", "tunic-shadow"])
    p.fill("tunic", (268, 170), (294, 190), (297, 260), (288, 330), (286, 680), (262, 640), (262, 330), only=["outline", "tunic-shadow"])
    p.shade_back("tunic", "tunic-shadow", [(90, 8), (300, 24), (700, 30), (1240, 34)], 90, 1236, line=4)
    p.fill("tunic", (150, 1140), (300, 1140), (300, 1220), (150, 1220), only=["outline"])
    p.erase((184, 1243), (260, 1244), (318, 1238), (420, 1250), (420, 1580), (0, 1580), (0, 1236), (130, 1236))
    p.keep_largest()
    p.save(OUT, "arm")

    # The hand goes on inside the sleeve.
    hand.set(hand.of("tunic", "tunic-shadow"), "skin")
    hand.fill("skin", (190, 1170), (312, 1170), (320, 1252), (184, 1252))
    hand.fill("skin", *oval(279, 1522, 15, 20), only=["outline"])
    hand.fill("skin-shadow", (180, 1236), (330, 1236), (325, 1256), (182, 1258), only=["skin"])
    hand.line((190, 1170), (186, 1230), (182, 1262), width=4)
    hand.line((306, 1170), (312, 1230), (321, 1262), width=4)
    hand.erase((0, 0), (420, 0), (420, 1262), (322, 1262), (314, 1172), (188, 1172), (180, 1262), (0, 1262))
    hand.keep_largest()
    hand.save(OUT, "hand")


def leg():
    colors = {
        "outline": BLACK,
        "leggings": [(136, 137, 138)],
        "leggings-shadow": [(108, 109, 110)],
        "boots": [(106, 68, 40), (128, 88, 58)],
        "boots-shadow": [(74, 48, 30)],
    }
    p = Piece(ROLES, SRC / "leg-401.png", (240, 40, 640, 1400), colors, line=0.68, faint=200, bold=1.4, rim=2)
    p.fill("leggings", (300, 130), (326, 130), (324, 260), (300, 240), only=["outline"])
    p.fill("leggings", (147, 700), (258, 700), (250, 822), (134, 822), only=["outline"])
    p.erase((0, 1266), (400, 1266), (400, 1360), (0, 1360))
    p.keep_largest()
    # The hips are narrower, or they show in front of the skirt.
    p.squeeze([(27, 0.7), (330, 0.8), (520, 1)])
    p.save(OUT, "leg")


def foot():
    colors = {
        "outline": BLACK,
        "boots": [(160, 103, 48)],
        "boots-shadow": [(128, 80, 35)],
        "sole": [(70, 45, 38)],
    }
    p = Piece(ROLES, SRC / "foot-401.png", (60, 60, 1120, 920), colors, line=0.6, faint=260, bold=5, rim=7)
    p.fill("boots", (133, 400), (137, 350), (330, 480), (350, 660), (322, 681), (300, 668), (270, 560), only=["outline", "boots-shadow"])
    p.fill("sole", (110, 690), (285, 690), (282, 748), (115, 748), only=["outline"])
    p.fill("boots", (120, 60), (500, 60), (500, 150), (120, 150), only=["outline", "boots-shadow"])
    p.line((122, 60), (127, 160), width=5)
    p.line((474, 60), (490, 150), width=5)
    p.erase((0, 0), (1060, 0), (1060, 125), (0, 125))
    p.squeeze([(125, 0.88), (185, 1)])
    p.save(OUT, "foot")


def hand_open():
    colors = {"outline": BLACK, "skin": [(236, 172, 108)], "skin-shadow": [(210, 143, 84)]}
    p = Piece(ROLES, SRC / "hand-open-401.png", (190, 60, 730, 1100), colors, line=0.55, pale=0.05, faint=700, bold=4.4, rim=6.4)
    p.erase((0, 960), (540, 960), (540, 1040), (0, 1040))
    p.save(OUT, "hand-open")


def hand_hold():
    colors = {"outline": BLACK, "skin": [(236, 174, 112)], "skin-shadow": [(205, 145, 88)]}
    p = Piece(ROLES, SRC / "hand-hold-401.png", (190, 240, 720, 1000), colors, line=0.6, faint=260, bold=3.6, rim=5.6)
    p.fill("skin", *oval(424, 668, 12, 28), only=["outline"])
    p.save(OUT, "hand-hold")


def hand_point():
    colors = {"outline": BLACK, "skin": [(244, 180, 120)], "skin-shadow": [(216, 148, 92)]}
    # The crop ends at the fingertip, because the renderer takes the right edge as the tip.
    p = Piece(ROLES, SRC / "hand-point-501.png", (60, 236, 1093, 680), colors, faint=110, bold=5, rim=7.5)
    # The nail and the small creases look like dirt at the final size.
    p.fill("skin", (950, 57), (980, 57), (1004, 60), (1014, 68), (1015, 74), (1005, 88), (950, 88), only=["outline"])
    p.erase((0, 0), (60, 0), (60, 444), (0, 444))
    p.save(OUT, "hand-point")


def cloak():
    """Draws the cloak. In every image that was tried, the hood is on the head.

    The points are on the picture of the torso. `at` moves them to the cloak.
    """

    def at(*points):
        return [(x + 250, y + 60) for x, y in points]

    blank = Piece(ROLES, SRC / "tunic-402.png", (0, 0, 720, 2100), {"outline": BLACK, "tunic": [(69, 130, 63)]},
                  bold=1.4, rim=2.2)  # fmt: skip
    blank.set(blank.role > -9, None)

    # The hood and the part over the shoulders, in front of the arm.
    cape = blank.copy()
    rim = at((300, 146), (272, 110), (226, 80), (172, 55), (128, 44), (84, 54), (46, 88), (20, 138), (12, 192), (30, 236), (50, 250))
    back = at((50, 250), (22, 310), (4, 380), (-8, 450), (-14, 516))
    hem = at((-14, 516), (60, 520), (140, 505), (220, 468), (284, 408), (320, 330), (326, 250), (308, 170))
    seam = at((292, 172), (226, 166), (140, 186), (80, 222), (50, 250))
    cape.fill("cloak", *curve(rim), *curve(back), *curve(hem))
    cape.fill("cloak-shadow", *curve(seam), *curve(at((50, 250), (96, 240), (150, 212), (228, 188), (292, 186))))
    cape.fill("cloak-shadow", *curve(back), *curve(at((14, 516), (18, 450), (30, 380), (44, 310), (50, 250))))
    cape.fill("cloak-shadow", *curve(at((116, 330), (104, 420), (98, 512))), *curve(at((124, 508), (122, 420), (116, 330))))
    cape.line(*at((286, 160), (220, 128), (150, 118), (92, 138), (52, 176)), width=3)
    cape.line(*at((116, 330), (104, 420), (98, 512)), width=3)
    cape.line(*at((236, 270), (230, 350), (208, 430)), width=3)
    for edge in (rim, back, hem, seam):
        cape.line(*edge, width=4)
    knob = at(*oval(305, 165, 27, 31))
    cape.fill("brooch", *knob, smooth=True)
    cape.line(*knob, knob[0], width=4)
    cape.save(OUT, "cloak-cape")

    # The inside of the hood, behind the neck.
    inside = blank.copy()
    rim = at((140, 56), (184, 24), (244, 22), (298, 56), (324, 104), (318, 160))
    inside.fill("lining", *curve(rim), *at((250, 190), (130, 120)))
    inside.line(*rim, width=4)
    inside.save(OUT, "cloak-inside")

    # The back.
    back = at((-2, 440), (-16, 560), (-40, 800), (-72, 1150), (-104, 1500), (-136, 1780))
    hem = at((-136, 1780), (-100, 1800), (-62, 1802), (-58, 1836), (0, 1860), (70, 1858), (124, 1840))
    front = at((124, 1840), (134, 1600), (150, 1200), (180, 800), (214, 560), (226, 440))

    # The far side, which shows its lining. It is a layer of its own, because it
    # goes behind the body and the cloak goes in front. Its left part is under
    # the cloak, so that no gap shows between them.
    far = at((124, 1796), (180, 1780), (226, 1750), (222, 1500), (222, 1100), (222, 700), (226, 440))
    lining = blank.copy()
    lining.fill("lining", *at((40, 1796)), *curve(far), *at((60, 440)))
    lining.line(*at((40, 1796), (124, 1796)), width=4)
    lining.line(*far, width=4)
    lining.save(OUT, "cloak-lining")

    p = blank.copy()
    p.fill("cloak", *curve(back), *curve(hem), *curve(front))
    p.fill("cloak-shadow", *curve(at((-26, 1000), (-46, 1450), (-62, 1802))), *at((-58, 1836), (-22, 1850)),
           *curve(at((-22, 1850), (-20, 1450), (-26, 1000))))  # fmt: skip
    p.fill("cloak-shadow", *curve(at((74, 900), (54, 1400), (44, 1860))), *curve(at((82, 1856), (78, 1400), (74, 900))))
    p.line(*at((-26, 1000), (-46, 1450), (-62, 1802)), width=3)
    p.line(*at((74, 900), (54, 1400), (44, 1856)), width=3)
    for edge in (back, hem, front):
        p.line(*edge, width=4)
    p.save(OUT, "cloak")


def oval(x, y, rx, ry):
    d = 0.7071
    return [(x + a * rx, y + b * ry) for a, b in
            [(1, 0), (d, d), (0, 1), (-d, d), (-1, 0), (-d, -d), (0, -1), (d, -d)]]  # fmt: skip


PIECES = [head_side, head_front, classic_side, classic_front, tunic, arm, leg, foot, hand_open, hand_hold, hand_point, cloak]
for piece in PIECES:
    piece()
