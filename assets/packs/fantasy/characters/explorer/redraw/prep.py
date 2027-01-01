# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Turns the generated images of the explorer into flat pictures.

Usage: uv run --script prep.py <folder of the images> <folder for the pictures>
See assets/jointed-characters.md.
"""

import sys
from io import BytesIO
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[5] / "assets" / "tools" / "jointed"))
from flat import Piece, Roles, curve, folders  # noqa: E402

SRC, OUT = folders()
ROLES = Roles(HERE / "roles.json")

BLACK = [(4, 2, 0), (14, 10, 10)]
FACE = {
    "outline": BLACK,
    "skin": [(232, 160, 94), (208, 126, 78)],
    "skin-shadow": [(206, 136, 78)],
    "hair": [(57, 40, 28)],
}
CLASSIC = {
    "outline": BLACK,
    "skin": [(241, 178, 116), (210, 127, 74), (246, 236, 220)],
    "skin-shadow": [(200, 138, 83)],
    "hair": [(83, 54, 30), (66, 43, 23)],
}
JACKET = {
    "jacket": [(44, 122, 200), (48, 122, 208)],
    "jacket-shadow": [(10, 77, 152), (24, 94, 170), (2, 88, 180)],
}


def enlarged(box):
    """A view of the new head. Another size of the image would be another drawing."""
    image = Image.open(SRC / "heads-712.png")
    image = image.resize((round(image.width * 1.6), round(image.height * 1.6)), Image.LANCZOS)
    data = BytesIO()
    image.save(data, "PNG")
    data.seek(0)
    return Piece(ROLES, data, box, FACE, line=0.6, faint=150, bold=1.5, rim=3)


def strand(p, *points, width=5):
    """A strand of hair that gets thinner towards its end."""
    path = curve(points)
    n = len(path) - 1
    for i in range(0, n, 4):
        p.line(path[i], path[min(i + 4, n)], width=max(1, width * (1 - i / n)))


def fringe_of(p, *locks):
    """Draws the lower edge of the fringe. Each lock is a curve that ends in a corner."""
    for lock in locks:
        p.line(*lock, width=3.5)


def head_side():
    p = enlarged((0, 0, 1000, 1229))
    # The eye, the brow, the nose, and the mouth. The renderer draws most of them.
    p.fill("skin", (640, 440), (700, 400), (850, 372), (852, 400), (838, 440), (838, 485), (880, 535), (900, 560), (898, 578),
           (866, 596), (856, 615), (858, 640), (846, 656), (848, 690), (834, 715), (720, 715), (640, 600))  # fmt: skip
    p.line((856, 589), (868, 585), (879, 587), width=3)
    chin = [(848, 706), (843, 722), (845, 742), (842, 765), (830, 783), (808, 794), (776, 796), (736, 792), (704, 787), (682, 787),
            (668, 799), (655, 840), (646, 880)]  # fmt: skip
    p.fill("skin", *curve(chin), (600, 880), (760, 700), only=["outline"])
    p.erase(*curve(chin), (700, 900), (1000, 900), (1000, 706))
    p.line(*chin, width=5)

    # The hair, with few strands and smooth edges.
    p.fill("hair", (207, 440), (206, 390), (214, 330), (270, 230), (370, 145), (500, 100), (620, 102), (740, 152), (830, 165), (900, 215),
           (915, 250), (900, 290), (880, 330), (868, 340), (840, 270), (740, 325), (650, 390), (612, 480), (540, 480), (490, 430),
           (440, 460), (430, 530), (470, 600), (440, 680), (400, 705), (290, 650), (262, 590), (240, 552), (216, 500),
           only=["outline", "skin", "skin-shadow"])  # fmt: skip
    locks = [
        [(576, 514), (604, 492), (618, 456), (632, 422), (651, 396)],
        [(651, 396), (690, 374), (720, 348), (744, 322)],
        [(744, 322), (728, 354), (704, 382), (674, 403)],
        [(674, 403), (722, 386), (768, 346), (808, 290)],
        [(808, 290), (796, 322), (780, 346), (757, 368)],
        [(757, 368), (796, 348), (828, 312), (848, 270)],
        [(848, 270), (857, 304), (864, 334), (867, 360)],
    ]
    edge = [q for lock in locks for q in curve(lock)]
    p.fill("skin", *edge, (850, 400), (700, 480), (576, 530), only=["hair", "outline", "skin-shadow"])
    p.fill("hair", *edge, (880, 330), (860, 220), (600, 300), (540, 480), (560, 505), only=["skin", "skin-shadow"])
    p.line((508, 444), (530, 466), (550, 490), (576, 514), width=5)
    fringe_of(p, *locks)
    strand(p, (806, 292), (822, 250), (828, 205))
    strand(p, (742, 324), (766, 290), (780, 250))
    strand(p, (740, 142), (680, 172), (620, 230), (540, 290))
    strand(p, (262, 596), (300, 480), (380, 390), (480, 350))
    strand(p, (270, 600), (340, 560), (400, 490))
    strand(p, (230, 360), (262, 290), (310, 240))
    p.fill("hair-shadow", *curve([(290, 648), (350, 606), (410, 520), (430, 470), (446, 540), (474, 590), (452, 660), (404, 712), (340, 690),
           (290, 648)]), only=["hair"])  # fmt: skip

    nape = [(474, 588), (466, 630), (446, 672), (416, 706), (396, 722)]
    p.fill("skin", *nape, (420, 760), (500, 700), (500, 610), only=["hair", "outline"])
    p.fill("skin", (380, 690), (462, 650), (462, 800), (380, 800), only=["skin-shadow"])
    p.line(*nape, width=5)
    p.erase((396, 722), (360, 705), (340, 720), (340, 780), (396, 780))
    p.line((290, 655), (330, 684), (370, 704), (396, 722), width=5)
    p.fill("skin", *curve([(452, 510), (462, 470), (490, 448), (520, 466), (538, 500), (545, 560), (530, 598), (496, 584), (464, 550)]))
    p.fill("skin-shadow", (516, 500), (494, 514), (490, 536), (504, 548), (522, 552), (534, 562), (526, 536), (530, 518))
    p.line((464, 530), (462, 490), (482, 464), (508, 468), (522, 490), (516, 502), (496, 512), (490, 534), (502, 548), (522, 550), (534, 563), width=3.5)

    tail = p.copy()
    band = [(240, 618), (252, 602), (292, 640), (290, 663), (276, 660)]
    p.erase((0, 606), (238, 606), *band[1:2], (262, 596), (286, 655), (286, 1229), (0, 1229))
    p.fill("hair", *band)
    p.line(*band, band[0], width=5)
    p.erase((286, 740), (396, 730), (450, 782), (556, 855), (650, 872), (1000, 872), (1000, 1229), (286, 1229))
    p.save(OUT, "head")

    tail.keep((0, 590), (236, 590), (262, 606), (288, 650), (276, 662), (290, 720), (345, 790), (345, 1000), (0, 1000))
    tail.fill("hair", (110, 740), (150, 670), (230, 634), (262, 640), (272, 720), (306, 800), (296, 850), (270, 905), (222, 935),
              (200, 890), (150, 850), (112, 830), only=["outline", "skin"])  # fmt: skip
    tail.fill("hair", (225, 620), (252, 602), (286, 645), (270, 680))
    tail.set(tail.of("skin", "skin-shadow"), None)
    tail.keep_largest()
    tail.fill("hair-shadow", *curve([(256, 640), (216, 740), (206, 850), (220, 940), (278, 896), (300, 830), (276, 730), (256, 640)]), only=["hair"])
    strand(tail, (236, 634), (180, 690), (146, 780), (148, 840))
    strand(tail, (252, 650), (244, 760), (252, 860))
    tail.save(OUT, "head-long")
    neck(p, [(408, 690), (396, 760), (388, 830), (386, 880)], [(668, 799), (655, 840), (644, 890), (620, 940), (560, 970)],
         [(540, 640), (590, 740), (650, 850), (700, 800), (620, 700)], "head-neck")  # fmt: skip


def neck(p, back, front, shadow, name):
    """Draws a neck that ends under the scarf."""
    p.set(p.role > -9, None)
    p.fill("skin", *curve(back), *reversed(curve(front)))
    p.fill("skin-shadow", *curve([*shadow, shadow[0]]), only=["skin"])
    p.line(*back, width=5)
    p.line(*front, width=5)
    p.save(OUT, name)


def head_front():
    p = enlarged((1170, 0, 1850, 1229))

    def g(*points):
        """Points of the whole image."""
        return [(x - 1170, y) for x, y in points]

    def both(*points):
        """Points on the left side of the face, and the same ones on the right."""
        return g(*points), g(*[(3034 - x, y) for x, y in points])

    p.fill("skin", *g((1312, 430), (1490, 385), (1600, 380), (1700, 400), (1722, 440), (1722, 540), (1700, 620), (1660, 700), (1560, 790),
           (1470, 790), (1370, 700), (1330, 620), (1312, 540)))  # fmt: skip

    # The hair, with few strands and smooth edges.
    p.fill("hair", *g((1222, 440), (1213, 400), (1213, 340), (1236, 260), (1290, 180), (1380, 110), (1500, 86), (1590, 100), (1618, 128), (1660, 122),
           (1730, 170), (1790, 260), (1809, 340), (1810, 400), (1792, 450), (1765, 450), (1742, 540), (1738, 440), (1700, 350), (1607, 240),
           (1500, 380), (1310, 430), (1292, 520), (1268, 470), (1240, 470)), only=["outline", "skin", "skin-shadow"])  # fmt: skip
    locks = [
        g((1302, 434), (1340, 412), (1388, 386), (1436, 350), (1478, 304), (1515, 260)),
        g((1515, 260), (1496, 306), (1464, 352), (1410, 401)),
        g((1410, 401), (1462, 382), (1512, 342), (1562, 282)),
        g((1562, 282), (1546, 322), (1522, 352), (1490, 383)),
        g((1490, 383), (1540, 350), (1580, 302), (1607, 238)),
        g((1607, 238), (1640, 282), (1680, 332), (1710, 364), (1726, 400), (1733, 440)),
    ]
    edge = [q for lock in locks for q in curve(lock)]
    left = g((1302, 434), (1298, 480), (1298, 524), (1303, 572), (1312, 620), (1326, 662), (1348, 704), (1380, 744))
    right = g((1733, 440), (1736, 490), (1733, 540), (1726, 584), (1717, 628), (1704, 668), (1684, 708), (1654, 744))
    jaw = [left[-1], *g((1428, 788), (1474, 815), (1517, 823), (1560, 815), (1606, 788)), right[-1]]
    p.fill("skin", *edge, *curve(right), *reversed(curve(jaw)), *reversed(curve(left)), only=["hair", "outline", "skin-shadow"])
    p.fill("hair", *edge, *g((1745, 440), (1700, 260), (1600, 180), (1400, 260), (1290, 400)), only=["skin", "skin-shadow"])
    # The loose lock in front of the ear.
    p.erase(*g((1190, 458), (1217, 458), (1232, 484), (1238, 520), (1240, 570), (1190, 570)))
    p.line(*g((1212, 438), (1218, 458), (1230, 480), (1240, 484)), width=5)
    for i, ear in enumerate(both((1250, 500), (1262, 478), (1280, 510), (1294, 560), (1298, 604), (1276, 590), (1254, 550))):
        p.fill("skin", *ear)
        p.fill("skin-shadow", *both((1282, 520), (1290, 544), (1288, 572), (1274, 556), (1270, 536))[i])
        p.line(*both((1254, 530), (1251, 496), (1262, 490), (1278, 512), (1288, 540), (1286, 560))[i], width=3.5)
    strand(p, *g((1514, 262), (1530, 232), (1556, 206)))
    strand(p, *g((1562, 284), (1578, 250), (1584, 216)))
    strand(p, *g((1618, 114), (1580, 142), (1500, 156), (1430, 196)))
    strand(p, *g((1618, 114), (1612, 160), (1607, 200)))
    strand(p, *g((1250, 400), (1290, 330), (1360, 270)))
    strand(p, *g((1620, 190), (1690, 240), (1740, 320)))
    p.line(*left, width=5)
    p.line(*right, width=5)
    fringe_of(p, *locks)
    for mark in both((1481, 617), (1490, 613), (1501, 618)):
        p.line(*mark, width=3)

    tail = p.copy()
    p.erase(*curve(jaw), *g((1850, 744), (1850, 1229), (1170, 1229), (1170, 744)))
    p.erase(*left[4:], *g((1170, 744), (1170, 634)))
    p.erase(*right[4:], *g((1850, 744), (1850, 634)))
    for side in (left[3:], right[3:], jaw):
        p.line(*side, width=5)
    p.save(OUT, "head-front")

    # The ponytail is larger than in the image, where it hardly shows.
    locks = [
        g((1386, 738), (1344, 746), (1306, 774), (1282, 814), (1274, 866)),
        g((1274, 866), (1284, 850), (1294, 842)),
        g((1294, 842), (1292, 886), (1304, 926), (1318, 942)),
        g((1318, 942), (1320, 924), (1325, 910)),
        g((1325, 910), (1336, 946), (1364, 976)),
        g((1364, 976), (1380, 930), (1388, 860), (1387, 790), (1386, 738)),
    ]
    tail.set(tail.role > -9, None)
    tail.fill("hair", *[q for lock in locks for q in curve(lock)])
    for lock in locks:
        tail.line(*lock, width=5)
    strand(tail, *g((1376, 752), (1344, 800), (1338, 870)))
    tail.save(OUT, "head-front-long")
    neck(p, g((1386, 720), (1385, 880), (1392, 960)), g((1648, 720), (1649, 880), (1630, 920), (1580, 945)),
         g((1370, 740), (1430, 850), (1517, 888), (1604, 850), (1664, 740)), "head-front-neck")  # fmt: skip


def classic_side():
    p = Piece(ROLES, SRC / "heads-401.png", (0, 0, 1030, 1280), CLASSIC,
              line=0.66, pale=0.14, faint=40, bold=2, rim=4)  # fmt: skip
    # The eye, the brow and the mouth. The renderer draws them.
    p.fill("skin", (728, 500), (742, 460), (800, 425), (874, 427), (879, 455), (864, 480),
           (864, 592), (745, 592))  # fmt: skip
    p.fill("skin", (795, 722), (892, 727), (886, 757), (882, 785), (800, 792))
    p.split("hair", "hair-shadow", 47)
    # A clean lock in front of the ear, instead of the loose hairs.
    p.fill("skin", (566, 575), (578, 630), (625, 630), (668, 512), (640, 512), (600, 560))
    lock = [(520, 532), (600, 480), (672, 488), (648, 532), (622, 592), (597, 668), (586, 622),
            (572, 582), (548, 552)]  # fmt: skip
    p.fill("hair", *lock, smooth=True)
    p.line((668, 492), (648, 532), (622, 592), (597, 668), width=4)
    p.line((597, 668), (586, 622), (572, 582), (548, 552), (520, 532), width=4)
    p.fill("blush", *oval(748, 668, 46, 26), only=["skin"], smooth=True)
    p.line((895, 733), (885, 748), (884, 760), (889, 770), width=4)
    neck = p.copy()
    # The scarf covers the neck, but the hair and the chin are in front of it.
    p.erase((345, 950), (540, 948), (560, 912), (680, 912), (680, 1280), (345, 1280))
    p.erase((0, 960), (1030, 960), (1030, 1280), (0, 1280))
    p.save(OUT, "head-classic")
    neck.keep((352, 900), (560, 870), (690, 880), (640, 1010), (625, 1080), (360, 1080), (352, 1010))
    neck.save(OUT, "head-classic-neck")


def classic_front():
    p = Piece(ROLES, SRC / "heads-401.png", (1030, 0, 2048, 1280), CLASSIC,
              line=0.66, pale=0.14, faint=40, bold=2, rim=4)  # fmt: skip
    p.fill("skin", (276, 530), (296, 500), (345, 474), (440, 474), (440, 612), (276, 612))
    p.fill("skin", (540, 460), (690, 455), (704, 480), (704, 608), (540, 612))
    p.fill("skin", (395, 742), (600, 742), (600, 818), (395, 818))
    p.split("hair", "hair-shadow", 47)
    p.fill("blush", *oval(332, 690, 42, 26), only=["skin"], smooth=True)
    p.fill("blush", *oval(650, 690, 42, 26), only=["skin"], smooth=True)
    neck = p.copy()
    # Along the jaw, so that the scarf reaches up under the chin.
    p.erase((377, 854), (400, 871), (440, 897), (494, 913), (550, 897), (590, 871), (617, 851),
            (619, 955), (660, 966), (660, 1280), (330, 1280), (330, 966), (375, 955))  # fmt: skip
    p.erase((0, 985), (1018, 985), (1018, 1280), (0, 1280))
    p.save(OUT, "head-classic-front")
    neck.keep((366, 840), (494, 890), (630, 840), (626, 960), (620, 1090), (374, 1090), (368, 960))
    neck.save(OUT, "head-classic-front-neck")


def torso():
    colors = {
        "outline": BLACK,
        **JACKET,
        "scarf": [(220, 52, 45)],
        "scarf-shadow": [(163, 38, 34), (180, 40, 34)],
        "shirt": [(247, 235, 200)],
        "shirt-shadow": [(214, 192, 142)],
    }
    p = Piece(ROLES, SRC / "torso-412.png", (260, 100, 1030, 1520), colors, bold=1.5, rim=3)
    p.close_holes("jacket")
    # The edge of the hood has a gap at the top.
    p.line((148, 45), (162, 43), (176, 45), width=5)
    p.shade_back("jacket", "jacket-shadow",
                 [(350, 10), (520, 60), (1000, 52), (1400, 70)], 345, 1400)  # fmt: skip
    # The shirt ends in the trousers, so that the belt shows.
    p.erase((608, 1236), (686, 1239), (686, 1420), (608, 1420))
    p.line((604, 1234), (650, 1239), (690, 1237), width=5)
    p.line((688, 1230), (689, 1290), (690, 1330), width=5, over=["jacket-shadow"])
    p.save(OUT, "torso")
    # The inside of the scarf, behind the neck.
    p.set(p.role > -9, None)
    inside = [(262, 28), (330, 6), (420, 18), (480, 60), (512, 118), (505, 250), (330, 200)]
    p.fill("scarf-shadow", *inside, smooth=True)
    p.line(*inside[:5], width=7)
    p.save(OUT, "torso-collar")


def leg():
    colors = {
        "outline": BLACK,
        "trousers": [(196, 158, 103)],
        "trousers-shadow": [(150, 116, 68), (168, 132, 82)],
        "belt": [(91, 50, 32), (150, 150, 155)],
    }
    p = Piece(ROLES, SRC / "leg-411.png", (260, 20, 640, 1440), colors,
              line=0.82, faint=40, bold=0.5, rim=2)  # fmt: skip
    p.erase((0, 1393), (85, 1393), (140, 1396), (230, 1392), (380, 1380), (380, 1420), (0, 1420))
    p.erase((0, 0), (380, 0), (380, 40), (300, 27), (190, 18), (80, 26), (0, 40))
    # The buckle would stick out in front of the jacket.
    p.erase((338, 0), (380, 0), (380, 175), (364, 175), (350, 128), (338, 100))
    p.line((337, 28), (338, 60), (340, 104), (352, 132), (363, 172), width=4,
           over=["trousers", "trousers-shadow", "belt"])  # fmt: skip
    p.shade_back("trousers", "trousers-shadow",
                 [(100, 6), (260, 34), (420, 20), (760, 30), (1000, 26), (1290, 34)],
                 100, 1330)  # fmt: skip
    # The waist is drawn too wide for the jacket.
    p.squeeze([(60, 0.84), (330, 1)])
    p.save(OUT, "leg")


def arm():
    colors = {
        "outline": BLACK,
        **JACKET,
        "skin": [(250, 190, 140)],
        "skin-shadow": [(205, 145, 100)],
    }
    p = Piece(ROLES, SRC / "arm-411.png", (230, 80, 530, 1490), colors, bold=1.5, rim=2.5)
    q = p.copy()
    p.shade_back("jacket", "jacket-shadow",
                 [(130, 7), (180, 12), (300, 28), (560, 30), (800, 34), (1110, 40)], 130, 1090, line=5)  # fmt: skip
    p.erase((0, 1160), (55, 1160), (96, 1151), (138, 1143), (170, 1139), (246, 1127), (300, 1118),
            (300, 1410), (0, 1410))  # fmt: skip
    p.set(p.of("skin", "skin-shadow"), None)
    p.line((92, 1149), (138, 1140), (190, 1133), (270, 1119), width=5, over=["jacket", "jacket-shadow"])
    p.keep_largest()
    p.save(OUT, "arm")

    # The wrist continues behind the cuff.
    q.erase((0, 0), (300, 0), (300, 1128), (245, 1140), (138, 1158), (0, 1170))
    q.fill("outline", (134, 1080), (249, 1080), (249, 1150), (134, 1166))
    q.fill("skin-shadow", (139, 1085), (244, 1085), (244, 1152), (139, 1168))
    q.keep_largest()
    q.bold, q.rim = 1, 2
    q.save(OUT, "hand")


def hand_open():
    colors = {"outline": BLACK, "skin": [(251, 186, 122)], "skin-shadow": [(222, 152, 92)]}
    p = Piece(ROLES, SRC / "open-411.png", (180, 20, 770, 1120), colors, faint=110, bold=3, rim=5)
    p.erase((0, 950), (590, 950), (590, 1100), (0, 1100))
    p.save(OUT, "hand-open")


def hand_hold():
    colors = {"outline": BLACK, "skin": [(228, 166, 102)], "skin-shadow": [(200, 138, 78)]}
    p = Piece(ROLES, SRC / "fist-501.png", (150, 300, 770, 1110), colors, faint=110, bold=3, rim=5)
    p.erase((0, 0), (620, 0), (620, 60), (0, 60))
    p.save(OUT, "hand-hold")


def hand_point():
    colors = {"outline": BLACK, "skin": [(240, 178, 120)], "skin-shadow": [(208, 142, 90)]}
    # The crop ends at the fingertip, because the renderer takes the right edge as the tip.
    p = Piece(ROLES, SRC / "point-622.png", (40, 220, 1086, 640), colors, faint=110, bold=4, rim=6.5)
    # The nail and the small creases look like dirt at the final size.
    p.fill("skin", (960, 46), (1025, 47), (1029, 52), (1031, 60), (1015, 75), (960, 75), only=["outline"])
    p.erase((0, 0), (170, 0), (170, 420), (0, 420))
    p.save(OUT, "hand-point")


def foot():
    colors = {
        "outline": BLACK,
        "boot": [(160, 92, 32), (110, 105, 100)],
        "boot-sole": [(56, 35, 26)],
        "boot-welt": [(80, 53, 36)],
    }
    p = Piece(ROLES, SRC / "boot-411.png", (120, 60, 1060, 900), colors,
              line=0.6, turn=5.3, bold=3, rim=5)  # fmt: skip
    p.shade_back("boot", "boot-shadow", [(180, 60), (400, 70), (620, 60)], 160, 700)
    top = p.mask((0, 0), (312, 0), (312, 245), (0, 245))
    p.set(top & p.of("boot-sole", "boot-welt"), "sock")
    p.save(OUT, "foot")


def oval(x, y, rx, ry):
    d = 0.7071
    return [(x + a * rx, y + b * ry) for a, b in
            [(1, 0), (d, d), (0, 1), (-d, d), (-1, 0), (-d, -d), (0, -1), (d, -d)]]  # fmt: skip


for piece in (head_side, head_front, classic_side, classic_front, torso, leg, arm, hand_open, hand_hold, hand_point, foot):
    piece()
