# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Turns the generated images of the halfling into flat pictures.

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
HEAD = {
    "outline": BLACK,
    "skin": [(232, 162, 100)],
    "skin-shadow": [(202, 138, 82)],
    "hair": [(83, 55, 27)],
}
CLASSIC = {
    "outline": BLACK,
    "skin": [(237, 171, 101)],
    "skin-shadow": [(202, 135, 70)],
    "hair": [(75, 48, 21), (60, 38, 18)],
}


def wider(name, share):
    """An image made wider, because the limbs are drawn too slim for a halfling."""
    image = Image.open(SRC / name)
    image = image.resize((round(image.width * share), image.height), Image.LANCZOS)
    data = BytesIO()
    image.save(data, "png")
    data.seek(0)
    return data


def enlarged(box, **options):
    """A view of the new head. Another size of the image would be another drawing."""
    image = Image.open(SRC / "heads-711.png")
    image = image.resize((round(image.width * 1.6), round(image.height * 1.6)), Image.LANCZOS)
    data = BytesIO()
    image.save(data, "png")
    data.seek(0)
    return Piece(ROLES, data, box, HEAD, line=0.6, pale=0.1, faint=150, bold=2.6, rim=3.5, **options)


def head_side():
    p = enlarged((80, 0, 1000, 1229))

    def g(*points):
        """Points of the whole image."""
        return [(x - 80, y) for x, y in points]

    # The eye, the brow, the mouth and the line of the smile. The renderer draws
    # the first three. The image has the shadow of a beard, which looks dirty.
    p.fill("skin", *g((660, 510), (690, 440), (750, 408), (830, 412), (834, 440), (826, 480), (820, 540), (820, 590), (790, 610), (700, 600)))
    p.fill("skin", *g((700, 730), (770, 675), (800, 700), (800, 740), (862, 742), (862, 786), (852, 812), (720, 812)))
    p.fill("skin", *g((508, 560), (640, 560), (900, 720), (900, 980), (720, 940), (600, 872), (550, 846), (520, 800), (506, 740)),
           only=["skin-shadow"])  # fmt: skip
    p.fill("skin", *g((800, 625), (834, 625), (834, 690), (800, 700)))
    p.line(*g((834, 640), (821, 652), (815, 670), (819, 685), (832, 691)), width=3.5)
    # Smooth edges of the hair around the ear, without the small hairs.
    p.fill("hair", *g((490, 560), (560, 500), (562, 620), (580, 625), (560, 640), (580, 650), (555, 660), (525, 640)), only=["outline", "skin", "skin-shadow"])
    burn = [(624, 385), (622, 425), (602, 470), (574, 505), (562, 550), (564, 600), (556, 656), (530, 632), (508, 600), (480, 566)]
    p.fill("skin", *g(*burn[2:7], (560, 690), (620, 660), (640, 560), (650, 480)), only=["hair", "outline"])
    p.fill("skin", *g(*burn[6:9], (500, 620), (520, 690), (560, 690)), only=["hair", "outline"])
    p.line(*g(*burn[:7]), width=5)
    p.line(*g(*burn[6:]), width=5)
    # Three tufts on the forehead.
    p.fill("hair", *g((600, 360), (680, 300), (790, 280), (815, 352), (780, 332), (740, 350), (700, 370), (640, 380)),
           only=["outline", "skin", "skin-shadow"])  # fmt: skip
    p.fill("skin", *g((626, 390), (655, 378), (678, 345), (682, 372), (656, 404), (700, 392), (716, 352), (770, 334), (778, 346), (764, 370),
                      (796, 366), (814, 350), (846, 400), (830, 420), (700, 420), (630, 420)))
    for tuft in (((622, 388), (652, 376), (670, 352), (680, 318)), ((678, 320), (683, 352), (674, 384), (654, 404)),
                 ((654, 404), (688, 390), (710, 366), (718, 330)), ((716, 356), (748, 348), (768, 332), (778, 306)),
                 ((780, 328), (776, 350), (758, 369)), ((758, 369), (790, 366), (814, 348))):  # fmt: skip
        p.line(*g(*tuft), width=5)
    p.fill("skin", *g((340, 555), (400, 560), (450, 600), (430, 650), (420, 680), (380, 640), (355, 590)), only=["skin-shadow"])
    p.fill("hair-shadow", *g((90, 600), (200, 690), (300, 715), (430, 700), (480, 790), (400, 890), (280, 880), (150, 800)), only=["hair"], smooth=True)
    p.shade_back("hair", "hair-shadow", [(300, 0), (420, 30), (560, 44), (660, 70), (880, 70)], 300, 880)
    p.fill("skin", *g((418, 745), (440, 790), (416, 800), (414, 760)), only=["outline"])

    # Cut along the jaw. The neck is a layer of its own, without the back hair.
    cut = g((418, 712), (470, 733), (501, 726), (506, 770), (522, 815), (552, 848), (610, 876), (690, 905), (760, 932), (800, 952))
    p.fill(None, *cut, *g((800, 1229), (80, 1229), (80, 900), (330, 885), (360, 800)), only=["skin", "skin-shadow"])
    p.erase(*g((346, 874), (392, 872), (392, 852), (400, 848), (440, 790), (505, 790), (552, 852), (690, 908), (704, 943), (704, 1229), (80, 1229), (80, 890), (346, 890)))
    p.erase(*g((700, 956), (1000, 956), (1000, 1229), (700, 1229)))
    p.fill("skin", *g((509, 765), (530, 760), (600, 860), (590, 880), (545, 850), (520, 815)), only=["outline"])
    p.keep_largest()
    jaw = curve(g((502, 727), (507, 775), (524, 818), (552, 846), (590, 866)))
    for i in range(0, len(jaw) - 4, 4):
        p.line(jaw[i], jaw[i + 4], width=max(1, 5 * (1 - i / len(jaw))))
    p.fill("skin-shadow", *g((670, 896), (800, 946), (800, 950), (700, 952)))
    p.fill("skin", *g((690, 905), (760, 932), (796, 946), (796, 900)))
    p.line(*g((698, 952), (730, 947), (770, 948), (810, 950)), width=5)
    p.save(OUT, "head")

    neck = p.copy()
    neck.set(neck.role > -9, None)
    neck.fill("skin-shadow", *g((392, 700), (600, 730), (760, 920), (704, 945), (676, 1000), (652, 1060), (650, 1110), (392, 1110)))
    neck.fill("skin", *g(*curve([(392, 900), (480, 905), (560, 945), (620, 1000), (656, 1050)]), (650, 1110), (392, 1110)), only=["skin-shadow"])
    neck.line(*g((392, 800), (394, 950), (386, 1110)), width=5)
    neck.line(*g((740, 944), (704, 952), (680, 990), (658, 1040), (650, 1080), (650, 1110)), width=5)
    neck.save(OUT, "head-neck")


def head_front():
    p = enlarged((1080, 0, 1940, 1229))

    def g(*points):
        """Points of the whole image."""
        return [(x - 1080, y) for x, y in points]

    p.fill("skin", *g((1298, 530), (1312, 480), (1350, 450), (1400, 446), (1440, 440), (1462, 470), (1470, 520), (1484, 560), (1470, 610), (1440, 630), (1340, 620), (1310, 580)))
    p.fill("skin", *g((1552, 480), (1570, 440), (1640, 440), (1690, 460), (1714, 500), (1720, 530), (1700, 600), (1660, 630), (1580, 630), (1530, 590), (1530, 520)))
    p.fill("skin", *g((1276, 680), (1420, 680), (1436, 735), (1470, 748), (1550, 748), (1590, 735), (1600, 680), (1738, 680), (1722, 800), (1680, 870), (1630, 920),
           (1590, 958), (1560, 982), (1510, 989), (1455, 982), (1420, 955), (1380, 918), (1330, 868), (1294, 800)))  # fmt: skip
    p.fill("skin", *g((1420, 655), (1440, 640), (1600, 640), (1600, 750), (1420, 750)))
    for points in (((1448, 672), (1437, 690), (1436, 710), (1446, 724), (1456, 726)), ((1566, 670), (1577, 688), (1578, 708), (1569, 721), (1560, 724))):
        p.line(*g(*points), width=4)
    p.line(*g((1459, 716), (1470, 719), (1486, 730)), width=6)
    p.line(*g((1531, 730), (1545, 719), (1558, 715)), width=6)
    p.line(*g((1486, 738), (1508, 744), (1530, 738)), width=6, role="skin-shadow")

    # The inside of the ears, with the shadow of the hole only.
    p.fill("skin", *g((1150, 556), (1200, 580), (1228, 625), (1206, 640), (1206, 670), (1180, 660), (1160, 600)), only=["skin-shadow", "outline"])
    p.fill("skin", *g((1862, 556), (1812, 580), (1784, 625), (1802, 640), (1802, 670), (1832, 660), (1852, 600)), only=["skin-shadow", "outline"])
    p.line(*g((1147, 551), (1180, 571), (1212, 596), (1232, 622), (1236, 640)), width=5)
    p.line(*g((1855, 553), (1826, 573), (1796, 600), (1778, 624), (1774, 640)), width=5)

    p.fill("hair-shadow", *g((1240, 745), (1310, 745), (1310, 850), (1240, 850)), only=["hair"])
    p.fill("hair-shadow", *g((1710, 745), (1780, 745), (1780, 850), (1710, 850)), only=["hair"])
    p.shade_back("hair", "hair-shadow", [(300, 0), (400, 24), (480, 30), (540, 20)], 300, 540)
    # Clean edges next to the face.
    p.line(*g((1296, 418), (1292, 455), (1280, 485), (1272, 510), (1272, 560), (1277, 620), (1276, 665), (1270, 678)), width=5)
    p.line(*g((1727, 425), (1732, 455), (1742, 500), (1747, 540), (1744, 600), (1737, 650), (1738, 674)), width=5)

    p.fill("skin", *g((1268, 690), (1320, 690), (1320, 860), (1290, 820), (1274, 780)), only=["skin-shadow"])
    p.fill("skin", *g((1742, 690), (1690, 690), (1690, 860), (1722, 820), (1738, 780)), only=["skin-shadow"])
    p.fill("skin", *g((1330, 860), (1690, 860), (1600, 960), (1560, 986), (1450, 986), (1410, 950)), only=["skin-shadow"])
    p.fill("hair", *g((1310, 350), (1350, 350), (1350, 385), (1318, 385)), only=["outline"])
    # The jaw is a little rounder than in the image.
    jaw = [(1262, 745), (1271, 795), (1291, 842), (1320, 884), (1352, 920), (1388, 955), (1418, 978), (1452, 992), (1508, 998), (1562, 993),
           (1596, 979), (1626, 956), (1662, 920), (1694, 884), (1721, 842), (1737, 795), (1746, 745)]  # fmt: skip
    p.fill("skin", *g(*jaw[2:15]))
    p.erase(*g((1300, 840), *jaw[3:14], (1716, 840), (1940, 870), (1940, 1229), (1080, 1229), (1080, 870)))
    p.line(*g(*jaw), width=5.5)
    p.keep_largest()
    p.save(OUT, "head-front")

    neck = p.copy()
    neck.set(neck.role > -9, None)
    body = [(1372, 850), (1374, 980), (1366, 1160), (1650, 1160), (1642, 980), (1644, 850)]
    neck.fill("skin-shadow", *g(*body))
    neck.line(*g(*body[:3]), width=5)
    neck.line(*g(*body[3:]), width=5)
    neck.save(OUT, "head-front-neck")


def classic_side():
    p = Piece(ROLES, SRC / "heads-413.png", (80, 0, 1000, 1280), CLASSIC,
              line=0.62, pale=0.1, faint=80, bold=2.8, rim=3.5)  # fmt: skip
    # The eye, the brow and the mouth. The renderer draws them.
    p.fill("skin", (592, 545), (596, 480), (640, 440), (690, 422), (728, 424), (738, 470), (731, 560),
           (728, 615), (640, 645), (600, 610))  # fmt: skip
    p.fill("skin", (640, 712), (700, 716), (748, 740), (756, 764), (750, 776), (700, 776), (640, 760))
    p.fill("skin", (410, 740), (460, 800), (440, 830), (380, 830), (412, 770), only=["skin-shadow"])
    p.shade_back("hair", "hair-shadow", [(240, 0), (380, 34), (560, 44), (700, 60), (880, 60)], 240, 890)
    p.fill("hair-shadow", (180, 690), (280, 730), (420, 750), (430, 800), (360, 890), (180, 860),
           only=["hair"], smooth=True)  # fmt: skip
    p.fill("blush", *oval(612, 704, 40, 25), only=["skin"], smooth=True)
    neck = p.copy()
    p.erase((200, 1280), (200, 930), (275, 900), (302, 886), (345, 868), (392, 812), (412, 772), (470, 850), (545, 915), (604, 941),
            (660, 945), (660, 1280))  # fmt: skip
    p.erase((0, 960), (920, 960), (920, 1280), (0, 1280))
    p.save(OUT, "head-classic")
    neck.keep((302, 870), (340, 780), (430, 720), (600, 900), (605, 940), (560, 990), (562, 1062), (580, 1130), (560, 1130),
              (215, 1056), (230, 1010), (290, 920))  # fmt: skip
    neck.fill("skin-shadow", (302, 700), (640, 700), (600, 960), (520, 1000), (400, 940), (296, 930),
              only=["skin", "hair", "hair-shadow"], smooth=True)  # fmt: skip
    neck.erase((0, 890), (318, 890), (318, 1000), (330, 1300), (0, 1300))
    neck.erase((0, 1090), (430, 1100), (520, 1060), (590, 1000), (700, 1000), (700, 1300), (0, 1300))
    neck.line((302, 890), (318, 960), (326, 1090), width=5)
    neck.keep_largest()
    neck.save(OUT, "head-classic-neck")


def classic_front():
    p = Piece(ROLES, SRC / "heads-413.png", (1020, 0, 2048, 1280), CLASSIC,
              line=0.62, pale=0.1, faint=80, bold=2.8, rim=3.5)  # fmt: skip
    p.fill("skin", (258, 555), (262, 510), (300, 476), (350, 470), (412, 472), (416, 510), (414, 640),
           (400, 662), (300, 662), (282, 600))  # fmt: skip
    p.fill("skin", (526, 640), (522, 500), (532, 462), (600, 464), (660, 500), (680, 550), (662, 600), (650, 662), (540, 662))
    p.fill("skin", (322, 462), (412, 462), (412, 485), (322, 485), only=["outline"])
    p.fill("skin", (526, 452), (610, 452), (672, 496), (660, 520), (526, 490), only=["outline"])
    p.fill("skin", (430, 600), (470, 600), (460, 660), (430, 660), only=["outline", "skin-shadow"])
    p.fill("skin", (330, 748), (605, 748), (600, 850), (330, 850))
    p.fill("hair-shadow", (165, 740), (300, 740), (300, 900), (165, 900), only=["hair"])
    p.fill("hair-shadow", (630, 740), (790, 740), (790, 900), (630, 900), only=["hair"])
    p.shade_back("hair", "hair-shadow", [(200, 0), (330, 22), (480, 30), (540, 20)], 200, 540)
    p.fill("blush", *oval(296, 722, 40, 24), only=["skin"], smooth=True)
    p.fill("blush", *oval(640, 722, 40, 24), only=["skin"], smooth=True)
    p.erase((308, 1280), (310, 903), (350, 933), (400, 959), (468, 975), (540, 959), (590, 932), (628, 903),
            (630, 1280))  # fmt: skip
    p.erase((0, 980), (1028, 980), (1028, 1280), (0, 1280))
    p.keep_largest()
    p.save(OUT, "head-classic-front")
    neck = p.copy()
    neck.set(neck.role > -9, None)
    body = [(334, 850), (336, 960), (326, 1130), (614, 1130), (604, 960), (606, 850)]
    neck.fill("skin-shadow", *body)
    neck.line(*body[:3], width=5)
    neck.line(*body[3:], width=5)
    neck.save(OUT, "head-classic-front-neck")


def torso():
    colors = {
        "outline": BLACK,
        "vest": [(222, 171, 27)],
        "vest-shadow": [(150, 112, 10)],
        "shirt": [(248, 244, 232)],
        "shirt-shadow": [(222, 220, 205)],
        "buttons": [(105, 72, 18)],
    }
    p = Piece(ROLES, SRC / "torso-402.png", (200, 60, 1120, 1500), colors, line=0.6, faint=90, bold=2.6, rim=3.6)
    p.fill("vest", *oval(262, 507, 168, 212), only=["outline", "shirt", "shirt-shadow", "vest-shadow", "vest"], smooth=True)
    p.fill("vest", *oval(256, 507, 150, 195), smooth=True)
    p.line((230, 262), (170, 330), (120, 415), (97, 505), (92, 590), (100, 680), width=5)
    # A smooth back, and seams that don't end in dashes.
    p.fill("vest", (180, 640), (345, 640), (345, 1060), (150, 1040), (165, 990), (165, 930), only=["outline", "vest-shadow"])
    p.fill("vest", (255, 230), (345, 230), (345, 330), (240, 330), only=["outline"])
    p.fill("vest", (230, 285), (330, 285), (330, 340), (230, 340))
    p.shade_back("vest", "vest-shadow", [(300, 10), (500, 34), (800, 46), (1000, 50), (1190, 60)], 330, 1190, line=5)
    p.line((282, 1286), (288, 1200), (300, 1100), width=5, over=["vest"])
    collar = p.copy()
    top = [(303, 133), (345, 148), (430, 172), (505, 197), (548, 218)]
    p.erase(*top, (560, 214), (600, 210), (600, 90), (300, 90))
    p.line(*top, width=5)
    p.save(OUT, "torso")
    collar.set(collar.role > -9, None)
    inside = [(303, 133), (380, 143), (480, 172), (580, 216), (582, 330)]
    collar.fill("shirt-shadow", *curve(inside), (500, 340), (330, 250))
    collar.line(*inside, width=5)
    collar.save(OUT, "torso-collar")


PLUMP = 1.4


def arm():
    colors = {
        "outline": BLACK,
        "shirt": [(247, 246, 240)],
        "shirt-shadow": [(222, 220, 212)],
        "skin": [(245, 186, 127)],
        "skin-shadow": [(211, 149, 98)],
    }
    options = {"line": 0.74, "faint": 90}
    p = Piece(ROLES, wider("arm-402.png", PLUMP), (140, 20, 760, 1600), colors, bold=3.4, rim=4.4, **options)
    p.fill("shirt", *oval(300 * PLUMP, 70, 60 * PLUMP, 26), only=["outline"])
    p.shade_back("shirt", "shirt-shadow", [(100, 0), (250, 34), (600, 40), (790, 40)], 100, 790)
    p.shade_back("skin", "skin-shadow", [(780, 26), (1200, 20)], 780, 1200)
    p.erase((0, 1156), (620, 1156), (620, 1580), (0, 1580))
    p.save(OUT, "arm")

    q = Piece(ROLES, SRC / "arm-402.png", (100, 20, 620, 1600), colors, bold=3, rim=4, **options)
    q.set(q.of("shirt", "shirt-shadow"), "skin")
    q.keep((150, 1080), (460, 1080), (520, 1580), (150, 1580))
    # The nails are too small to show.
    for x, y, r in ((453, 1412, 14), (357, 1508, 17), (392, 1498, 14)):
        q.fill("skin", *oval(x, y, r, 20), only=["outline"])
    q.fill("skin", (240, 1080), (368, 1080), (376, 1185), (262, 1225), (246, 1200), only=["outline", "skin-shadow"])
    q.line((233, 1080), (240, 1130), (246, 1180), (249, 1210), width=5)
    q.shade_back("skin", "skin-shadow", [(1080, 20), (1180, 16)], 1080, 1190)
    q.erase((0, 0), (520, 0), (520, 1104), (0, 1104))
    q.squeeze([(1104, 0.88), (1144, 1)])
    q.save(OUT, "hand")


def leg():
    colors = {
        "outline": BLACK,
        "breeches": [(56, 142, 66)],
        "breeches-shadow": [(38, 105, 48)],
        "skin": [(236, 183, 127)],
        "skin-shadow": [(217, 164, 112)],
    }
    p = Piece(ROLES, wider("leg-401.png", 1.3), (290, 60, 820, 1500), colors, line=0.72, faint=90, bold=3, rim=4)
    p.shade_back("breeches", "breeches-shadow", [(60, 20), (250, 50), (420, 40), (760, 44), (860, 40)], 30, 860)
    p.erase((0, 1256), (530, 1256), (530, 1440), (0, 1440))
    p.keep_largest()
    p.save(OUT, "leg")


def hand_open():
    colors = {"outline": BLACK, "skin": [(241, 183, 124)], "skin-shadow": [(208, 148, 92)]}
    p = Piece(ROLES, SRC / "hand-open-401.png", (170, 100, 740, 1000), colors, faint=260, bold=4, rim=6)
    p.fill("skin", (200, 420), (380, 420), (400, 600), (240, 600), only=["outline"])
    p.erase((0, 820), (570, 820), (570, 900), (0, 900))
    p.save(OUT, "hand-open")


def hand_hold():
    colors = {"outline": BLACK, "skin": [(243, 190, 130)], "skin-shadow": [(222, 160, 98)]}
    p = Piece(ROLES, SRC / "hand-hold-401.png", (180, 280, 740, 980), colors, faint=260, bold=4.5, rim=6.5)
    p.fill("skin", *oval(469, 623, 24, 34), only=["outline"])
    p.erase((0, 0), (560, 0), (560, 50), (0, 50))
    p.save(OUT, "hand-hold")


def hand_point():
    colors = {"outline": BLACK, "skin": [(252, 188, 126)], "skin-shadow": [(214, 152, 100)]}
    # The crop ends at the fingertip, because the renderer takes the right edge as the tip.
    p = Piece(ROLES, SRC / "hand-point-403.png", (160, 228, 970, 725), colors, faint=110, bold=3.5, rim=5.5)
    p.erase((0, 0), (110, 0), (110, 497), (0, 497))
    # A narrower wrist, to fit the arm. `squeeze` works along y, and the hand lies along x.
    p.role = p.role.T.copy()
    p.squeeze([(110, 0.8), (170, 0.83), (250, 0.93), (340, 1)])
    p.role = p.role.T.copy()
    p.save(OUT, "hand-point")


def foot():
    colors = {"outline": BLACK, "skin": [(245, 183, 116)], "skin-shadow": [(208, 150, 92)]}
    p = Piece(ROLES, SRC / "foot-401.png", (40, 0, 1140, 900), colors, line=0.72, faint=120, turn=7, bold=5, rim=7)
    # The nails are too small to show.
    for x, y in ((812, 767), (891, 737), (946, 699), (997, 651), (1014, 593)):
        p.fill("skin", *oval(x, y, 25, 20), only=["outline"])
    p.erase((0, 0), (600, 0), (600, 205), (0, 205))
    p.squeeze([(205, 0.88), (255, 1)])
    p.save(OUT, "foot")


def cloak():
    colors = {
        "outline": BLACK,
        "cloak": [(105, 79, 48)],
        "cloak-shadow": [(74, 56, 32), (51, 39, 26)],
    }
    p = Piece(ROLES, wider("cloak-402.png", 1.3), (320, 180, 1260, 1520), colors, line=0.72, faint=90, bold=2.4, rim=3.2)
    p.fill("cloak", *oval(607, 231, 42, 38), smooth=True)
    rim = [(250, 60), (300, 72), (400, 88), (470, 110), (540, 145), (580, 180), (594, 206)]
    hem = [(606, 264), (604, 310), (575, 362), (520, 408), (440, 440), (340, 458), (230, 462), (146, 462)]

    # The part over the near shoulder goes in front of the arm.
    cape = p.copy()
    cape.fill("cloak", (175, 300), (230, 300), (230, 480), (160, 480), only=["outline", "cloak-shadow"])
    cape.fill("cloak", (500, 400), (570, 330), (570, 480), (500, 480), only=["outline", "cloak-shadow"])
    cape.erase(*curve(hem), (0, 462), (0, 1340), (940, 1340), (940, 0), (652, 0), (652, 180), (630, 200))
    cape.erase((0, 300), (110, 300), (134, 470), (0, 470))
    cape.erase((205, 0), (205, 46), *rim, (606, 160), (606, 0))
    cape.line((206, 90), (212, 66), (228, 56), *rim, width=5)
    cape.line(*hem, width=5)
    cape.keep_largest()
    knob = oval(607, 231, 31, 28)
    cape.fill("brooch", *knob, smooth=True)
    cape.line(*knob, knob[0], width=5)
    cape.save(OUT, "cloak-cape")

    inside = p.copy()
    inside.keep((200, 20), (660, 20), (660, 180), (600, 215), (500, 200), (300, 130), (200, 110))
    inside.save(OUT, "cloak-inside")

    # The back hangs behind the body.
    p.erase((0, 0), (940, 0), (940, 1340), (560, 1340), (560, 300), (0, 300))
    p.line((560, 300), (556, 1340), width=5, over=["cloak", "cloak-shadow"])
    p.keep_largest()
    p.save(OUT, "cloak")


def oval(x, y, rx, ry):
    d = 0.7071
    return [(x + a * rx, y + b * ry) for a, b in
            [(1, 0), (d, d), (0, 1), (-d, d), (-1, 0), (-d, -d), (0, -1), (d, -d)]]  # fmt: skip


PIECES = [head_side, head_front, classic_side, classic_front, torso, arm, hand_open, hand_hold, hand_point, leg, foot, cloak]
for piece in PIECES:
    piece()
