# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Turns the generated images of the mage into flat pictures.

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
    "skin": [(226, 174, 125)],
    "hair": [(155, 149, 141)],
    "hair-shadow": [(120, 115, 108)],
    "hat": [(86, 104, 128)],
    "hat-shadow": [(40, 55, 70)],
}
CLASSIC = {
    "outline": BLACK,
    "skin": [(241, 189, 139)],
    "skin-shadow": [(201, 147, 103)],
    "hair": [(243, 241, 237)],
    "hair-shadow": [(217, 214, 210)],
    "hat": [(49, 92, 161)],
    "hat-shadow": [(31, 67, 125), (22, 54, 103)],
    "hat-band": [(178, 185, 198)],
    "hat-band-shadow": [(136, 144, 160)],
}


def beard_of(p, *points):
    """Gives the hair inside a polygon the roles of the beard."""
    p.fill("beard", *points, only=["hair"])
    p.fill("beard-shadow", *points, only=["hair-shadow"])


def enlarged(box, **options):
    """A view of the new head. Another size of the image would be another drawing."""
    image = Image.open(SRC / "heads-711.png")
    image = image.resize((round(image.width * 1.6), round(image.height * 1.6)), Image.LANCZOS)
    data = BytesIO()
    image.save(data, "png")
    data.seek(0)
    return Piece(ROLES, data, box, HEAD, line=0.6, pale=0.12, faint=150, bold=2, rim=3, **options)


def strand(p, *points, width=5):
    """A strand of hair that gets thinner towards its end."""
    path = curve(points)
    n = len(path) - 1
    for i in range(0, n, 4):
        p.line(path[i], path[min(i + 4, n)], width=max(1, width * (1 - i / n)))


def zigzag(p, *points, width=3):
    for a, b in zip(points, points[1:]):
        p.line(a, b, width=width)


def head_side():
    p = enlarged((0, 0, 1060, 1280))
    # The fold lines are enough on the hat, without its small shadows.
    p.fill("hat", (60, 100), (330, 100), (330, 400), (60, 420), only=["hat-shadow"])
    p.fill("hat", (230, 430), (300, 430), (300, 500), (230, 540), only=["hat-shadow"])

    # The image shows a bit of the far eye and the far brow. This is a side view.
    p.fill("hat-shadow", (790, 420), (850, 420), (850, 522), (814, 546), (780, 528), (766, 505), (784, 455))
    p.fill("skin", (740, 400), (776, 400), (793, 428), (790, 456), (777, 488), (776, 508), (784, 524), (812, 546),
           (780, 560), (740, 540))  # fmt: skip
    p.line((768, 384), (782, 406), (794, 430), (791, 456), (778, 488), (777, 508), (785, 524), (800, 536), (816, 550), width=5)
    # The near eye, the brow and the wrinkles. The renderer draws the first two.
    p.fill("skin", (588, 520), (602, 462), (650, 420), (745, 404), (766, 430), (764, 470), (762, 520), (745, 575), (650, 585), (580, 572))
    p.fill("skin-shadow", (560, 448), (766, 372), (782, 404), (700, 412), (620, 444), (560, 484), only=["skin"])
    p.line((654, 516), (667, 494), (686, 480), (703, 477), (711, 486), width=2.5)
    p.line((652, 552), (670, 565), (692, 569), (712, 560), (722, 547), width=6, role="skin-shadow")
    p.line((596, 530), (632, 536), width=5, role="skin-shadow")
    p.line((600, 551), (634, 543), width=5, role="skin-shadow")

    p.fill("skin", (452, 612), (474, 616), (476, 668), (450, 652), only=["outline"])

    # Few strands, with the width of the lines of the body.
    p.fill("hair", (100, 560), (600, 420), (600, 640), (900, 660), (910, 1230), (80, 1230), only=["hair-shadow"])
    back = [(258, 620), (360, 575), (364, 620), (385, 670), (418, 705), (424, 760), (424, 880), (404, 872), (385, 880),
            (345, 905), (290, 900), (235, 880), (160, 880), (135, 868), (190, 800), (225, 740), (245, 690)]  # fmt: skip
    p.fill("hair", *back, only=["outline"])
    p.fill("hair", (455, 528), (548, 480), (522, 575), (500, 655), (494, 640), (486, 580), only=["outline"])
    p.erase((90, 765), (165, 752), (158, 792), (150, 815), (90, 822))
    p.fill("hair", (196, 735), (230, 735), (190, 820), (140, 850), (130, 836), (160, 800), (176, 765), only=["outline"])
    p.line((208, 715), (192, 745), (168, 785), (138, 818), (110, 850), width=5)
    p.fill("hair", (290, 890), (345, 905), (338, 952), (290, 930))
    strand(p, (312, 590), (298, 640), (305, 690), (325, 740), (312, 790), (302, 840))
    strand(p, (252, 772), (206, 818), (190, 855), (194, 885))
    strand(p, (392, 740), (408, 790), (402, 840), (385, 880))
    strand(p, (545, 500), (522, 524), (480, 540))
    p.fill("hair-shadow", (220, 590), (560, 440), (580, 440), (560, 482), (470, 524), (380, 556), (300, 590), (220, 640),
           only=["hair"])  # fmt: skip

    hat = p.copy()
    brim = [(70, 742), (85, 720), (115, 690), (170, 646), (240, 600), (350, 544), (450, 499), (560, 453), (680, 403),
            (765, 377), (850, 360), (950, 351), (1005, 353), (1032, 363), (1046, 380)]  # fmt: skip
    hat.erase(*brim, (1060, 380), (1060, 1280), (0, 1280), (0, 742))
    hat.line(*[(x, y - 4) for x, y in brim[1:-1]], width=5)
    hat.save(OUT, "head-hat")

    beard_of(p, (480, 640), (500, 672), (512, 640), (524, 664), (533, 590), (640, 640), (900, 640), (910, 1230),
             (480, 1230), (480, 890), (452, 830), (446, 760))  # fmt: skip
    p.fill("beard", (512, 690), (545, 660), (600, 740), (640, 690), (800, 690), (826, 760), (850, 820), (872, 880),
           (874, 990), (846, 1020), (830, 1090), (795, 1130), (740, 1110), (700, 1070), (640, 1010), (590, 950),
           (545, 920), (520, 870), (500, 800), only=["outline", "skin"])  # fmt: skip
    # The cheek ends in three simple tufts of the beard.
    cheek = [(533, 582), (540, 608), (560, 642), (590, 694), (597, 670), (612, 716), (620, 688), (630, 730)]
    p.fill("beard", (533, 600), (560, 630), (640, 690), (630, 745), (590, 745), (530, 660), only=["outline", "skin"])
    p.fill("skin", *cheek, (645, 696), (668, 680), (664, 650), (600, 600))
    p.line(*cheek[:4], width=5)
    p.fill("beard", (588, 701), (600, 701), (596, 716), only=["skin"])
    zigzag(p, *cheek[3:])
    strand(p, (634, 706), (642, 682), (658, 664), width=3)
    # The edge at the neck, as one line.
    back = [(494, 696), (476, 736), (464, 775), (463, 815), (474, 860), (490, 910), (512, 960), (540, 1000)]
    p.fill("beard", *back, (560, 1000), (540, 800), (530, 700), only=["outline", "skin", "hair"])
    p.fill("skin", *back[:6], (440, 890), (444, 760), (478, 716), only=["outline", "beard", "hair"])
    p.line(*back, width=5)
    top = [(618, 790), (622, 748), (634, 714), (654, 690), (690, 671), (735, 662), (770, 666), (805, 672)]
    p.fill("beard", *curve(top), (822, 680), (828, 700), (800, 720), (680, 730), (640, 790), only=["outline", "skin"])
    p.line(*top, width=5)
    # The front edge of the beard, without the loose hairs.
    front = [(830, 786), (852, 804), (876, 834), (889, 870), (891, 905), (896, 945), (892, 990)]
    p.erase((836, 784), *[(x + 3, y - 3) for x, y in front[1:]], (930, 990), (930, 770))
    p.line(*front, width=5)
    lip = [(670, 790), (676, 752), (684, 730), (702, 718), (758, 711), (799, 714)]
    p.fill("beard-shadow", (799, 714), (820, 722), (827, 750), (820, 780), (800, 768))
    p.line(*lip, width=4)
    p.line((800, 716), (805, 740), (800, 768), width=1)
    must = p.copy()
    must.keep((590, 810), (606, 740), (625, 695), (665, 668), (740, 652), (780, 664), (822, 668), (870, 690), (870, 760),
              (842, 796), (797, 786), (797, 717), (758, 714), (703, 721), (687, 732), (679, 753), (672, 800), (640, 830),
              (600, 830))  # fmt: skip
    must.set(must.of("skin", "skin-shadow", "hair", "hat-shadow"), None)
    must.keep_largest()
    must.save(OUT, "head-moustache")

    # The beard has a hole for the mouth, where the skin of the head shows.
    beard = p.copy()
    beard.fill("beard", (578, 699), (594, 699), (612, 722), (630, 738), (600, 750), only=["skin"])
    beard.fill("beard", (640, 690), (800, 690), (824, 720), (824, 790), (700, 830), (612, 830), (612, 745))
    tufts = [(676, 738), (687, 786), (699, 770), (711, 808), (722, 786), (734, 806), (748, 774), (752, 754)]
    zigzag(beard, *tufts)
    strand(beard, (566, 760), (553, 815), (563, 880))
    strand(beard, (655, 845), (650, 900), (668, 970), (700, 1040))
    strand(beard, (790, 810), (832, 865), (838, 930), (818, 1000))
    strand(beard, (740, 900), (752, 960), (778, 1020), (782, 1090))
    strand(beard, (600, 830), (604, 880), (632, 940))
    beard.fill("beard-shadow", (486, 790), (500, 870), (540, 960), (575, 975), (620, 1040), (690, 1100), (700, 1160),
               (640, 1120), (480, 960), only=["beard"])  # fmt: skip
    beard.erase(*tufts, (775, 758), (800, 752), (800, 705), (690, 705))
    beard.set(beard.of("skin", "skin-shadow", "hair", "hair-shadow", "hat-shadow"), None)
    beard.erase((0, 0), (1060, 0), (1060, 668), (600, 668), (585, 600), (530, 560), (478, 600), (478, 660), (430, 700), (0, 700))
    beard.erase((0, 700), (446, 700), (446, 1280), (0, 1280))
    beard.keep_largest()
    beard.save(OUT, "head-beard")

    # The head without them has a chin.
    p.fill("skin", (497, 690), (560, 660), (640, 700), (700, 672), (805, 678), (812, 700), (812, 750), (790, 800),
           (710, 826), (600, 790), (520, 745), (497, 720))  # fmt: skip
    p.erase((812, 678), (1060, 640), (1060, 1280), (480, 1280), (480, 730), (520, 745), (600, 790), (710, 826), (790, 800), (812, 750))
    p.fill("skin-shadow", (424, 719), (500, 719), (500, 900), (424, 900), only=["skin"])
    neck = p.copy()
    p.erase((0, 0), (0, 660), (140, 625), (240, 568), (350, 512), (450, 467), (560, 421), (680, 371), (765, 345),
            (850, 328), (950, 320), (1060, 340), (1060, 0))  # fmt: skip
    p.erase((438, 832), (500, 832), (500, 1280), (438, 1280))
    p.keep_largest()
    p.save(OUT, "head")

    neck.set(neck.role > -9, None)
    body = [(366, 720), (366, 860), (384, 1010), (540, 1010), (596, 900), (616, 760)]
    neck.fill("skin-shadow", *body)
    neck.line(*body[:3], width=5)
    neck.line(*body[3:], width=5)
    neck.save(OUT, "head-neck")


def head_front():
    p = enlarged((1070, 0, 2048, 1280))

    def g(*points):
        """Points of the whole image."""
        return [(x - 1070, y) for x, y in points]

    p.fill("hat", *g((1300, 90), (1500, 90), (1500, 240), (1300, 240)), only=["hat-shadow"])
    # The loose locks and the gaps between them.
    p.fill("hair", *g((1206, 652), (1236, 640), (1236, 690), (1212, 716), (1198, 700)))
    p.line(*g((1204, 655), (1197, 680), (1199, 704), (1206, 716)), width=5)
    p.fill("hair", *g((1852, 705), (1872, 715), (1888, 745), (1890, 775), (1874, 806), (1856, 800)))
    p.fill("hair", *g((1845, 862), (1818, 895), (1826, 930), (1850, 905)))
    p.erase(*g((1150, 852), (1204, 858), (1210, 880), (1204, 896), (1150, 900)))
    p.line(*g((1196, 850), (1208, 866), (1210, 890), (1200, 906)), width=5)
    p.erase(*g((1880, 815), (1920, 815), (1920, 875), (1888, 880), (1886, 850)))
    p.line(*g((1876, 806), (1886, 832), (1887, 856), (1872, 882), (1846, 903), (1830, 922)), width=5)

    # The eyes, the brows and the wrinkles.
    p.fill("skin", *g((1349, 500), (1354, 472), (1440, 444), (1500, 430), (1500, 480), (1512, 515), (1500, 580), (1440, 592), (1349, 575)))
    p.fill("skin", *g((1545, 420), (1640, 414), (1694, 420), (1704, 470), (1712, 510), (1712, 570), (1640, 592), (1545, 575)))
    p.fill("skin", *g((1360, 460), (1440, 439), (1440, 452), (1360, 478)))
    p.fill("skin-shadow", *g((1330, 462), (1500, 414), (1706, 402), (1712, 432), (1620, 432), (1500, 444), (1400, 466), (1330, 492)),
           only=["skin"])  # fmt: skip
    p.line(*g((1494, 484), (1505, 513), (1500, 540), (1491, 574), (1491, 608)), width=3)
    p.line(*g((1404, 502), (1420, 490), (1445, 485), (1463, 489), (1474, 500)), width=2.5)
    p.line(*g((1586, 497), (1600, 486), (1624, 483), (1645, 491), (1659, 508)), width=2.5)
    for points in [
        [(1396, 556), (1412, 564), (1434, 567), (1460, 561), (1476, 550)],
        [(1584, 550), (1604, 562), (1632, 566), (1652, 562), (1666, 553)],
        [(1360, 530), (1386, 535)], [(1362, 549), (1387, 544)],
        [(1674, 535), (1698, 530)], [(1673, 544), (1696, 549)],
    ]:  # fmt: skip
        p.line(*g(*points), width=5, role="skin-shadow")

    p.fill("hair", *g((1100, 480), (1340, 440), (1340, 700), (1700, 700), (1700, 400), (1900, 480), (1900, 1250), (1100, 1250)),
           only=["hair-shadow"])  # fmt: skip
    p.fill("hair", *g((1246, 620), (1284, 630), (1308, 672), (1328, 690), (1300, 745), (1284, 800), (1276, 860), (1262, 878),
           (1226, 850), (1222, 830), (1186, 800), (1190, 765), (1228, 722), (1246, 690)), only=["outline"])  # fmt: skip
    p.fill("hair", *g((1306, 496), (1332, 470), (1334, 530), (1318, 520)), only=["outline"])
    p.fill("hair", *g((1770, 650), (1795, 600), (1832, 610), (1836, 680), (1862, 712), (1856, 760), (1860, 820), (1862, 860),
           (1835, 870), (1812, 900), (1784, 890), (1784, 800), (1766, 720)), only=["outline"])  # fmt: skip
    p.fill("hair", *g((1712, 430), (1750, 440), (1790, 520), (1760, 505), (1728, 520)), only=["outline"])
    p.fill("hair", *g((1316, 590), (1328, 590), (1340, 625), (1345, 650), (1320, 660)), only=["outline"])
    p.fill("hair", *g((1296, 715), (1320, 703), (1320, 738), (1300, 747)), only=["outline"])
    strand(p, *g((1284, 690), (1254, 742), (1238, 790), (1246, 850)))
    strand(p, *g((1795, 640), (1822, 710), (1836, 780), (1822, 850)))
    p.fill("hair-shadow", *g((1260, 470), (1345, 440), (1345, 480), (1260, 520)), only=["hair"])
    p.fill("hair-shadow", *g((1700, 400), (1800, 420), (1800, 480), (1755, 462), (1706, 444)), only=["hair"])

    hat = p.copy()
    brim = g((1085, 590), (1098, 572), (1122, 548), (1160, 522), (1200, 504), (1300, 470), (1345, 455), (1400, 438), (1500, 418),
             (1600, 409), (1690, 407), (1760, 420), (1830, 446), (1900, 477), (1950, 510), (1972, 528), (1986, 548))  # fmt: skip
    hat.erase(*brim, (978, 1280), (0, 1280), (0, 590))
    hat.line(*[(x, y - 4) for x, y in brim[1:-1]], width=5)
    hat.set(hat.of("skin", "skin-shadow", "hair-shadow"), None)
    hat.save(OUT, "head-front-hat")

    beard_of(p, *g((1326, 676), (1340, 650), (1352, 676), (1366, 640), (1380, 700), (1440, 655), (1600, 655), (1676, 700), (1688, 640),
             (1700, 676), (1712, 650), (1732, 676), (1772, 740), (1778, 790), (1768, 900), (1730, 1000), (1700, 1240), (1460, 1240),
             (1300, 960), (1289, 900), (1288, 830), (1312, 745)))  # fmt: skip
    p.fill("beard", *g((1338, 690), (1375, 700), (1525, 680), (1680, 700), (1718, 690), (1738, 780), (1752, 840), (1750, 880),
           (1728, 900), (1700, 945), (1676, 985), (1640, 1050), (1600, 1100), (1555, 1135), (1490, 1135), (1440, 1085),
           (1405, 1050), (1365, 990), (1330, 930), (1308, 870), (1306, 810)), only=["outline", "skin"])  # fmt: skip
    # The cheeks end in tufts of the beard.
    for s in (-1, 1):
        cheek = g(*[(1530 + s * x, y) for x, y in [(190, 590), (182, 612), (164, 638), (156, 690), (150, 664), (142, 700)]])
        p.fill("beard", *g(*[(1530 + s * x, y) for x, y in [(184, 620), (150, 640), (132, 690), (142, 715), (170, 700)]]),
               only=["outline", "skin", "hair"])  # fmt: skip
        p.fill("skin", *cheek, *g(*[(1530 + s * x, y) for x, y in [(110, 680), (120, 640), (150, 600)]]), only=["beard", "outline", "hair"])
        p.line(*cheek[:4], width=5)
        zigzag(p, *cheek[3:])
        strand(p, *g(*[(1526 + s * x, y) for x, y in [(133, 686), (132, 668), (124, 654)]]), width=3)
        p.line(*g(*[(1526 + s * x, y) for x, y in [(66, 620), (84, 640), (100, 662)]]), width=3)
        # The image has only one side of the nose.
        wing = g(*[(1526 + s * x, y) for x, y in [(50, 606), (60, 613), (63, 628), (57, 641), (44, 648), (32, 657)]])
        p.fill("skin", *g(*[(1526 + s * x, y) for x, y in [(44, 598), (64, 600), (70, 620), (63, 645), (40, 654), (34, 648)]]), only=["outline"])
        p.line(*wing, width=4)
    left = [(1362, 800), (1364, 750), (1378, 712), (1402, 685), (1440, 667), (1478, 659), (1500, 662)]
    right = [(1690, 800), (1688, 750), (1674, 712), (1650, 685), (1612, 667), (1574, 659), (1552, 662)]
    p.fill("beard", *curve(g(*left)), *g((1525, 684)), *reversed(curve(g(*right))), *g((1640, 760), (1525, 700), (1410, 760)),
           only=["outline", "skin"])  # fmt: skip
    p.line(*g(*left), width=5)
    p.line(*g(*right), width=5)
    p.line(*g((1494, 657), (1508, 668), (1525, 675), (1543, 668), (1557, 657)), width=5)
    lip = g((1410, 790), (1417, 752), (1428, 731), (1456, 717), (1492, 713), (1525, 702), (1558, 713), (1594, 717), (1622, 731),
            (1634, 752), (1641, 790))  # fmt: skip
    p.line(*lip, width=4)
    must = p.copy()
    must.keep(*g((1340, 820), (1346, 750), (1364, 706), (1394, 678), (1438, 658), (1482, 650), (1502, 664), (1525, 676), (1548, 664),
              (1570, 650), (1614, 658), (1658, 678), (1688, 706), (1706, 750), (1712, 820), (1660, 830), (1638, 790),
              (1632, 754), (1620, 733), (1594, 720), (1557, 716), (1525, 705), (1493, 716), (1456, 720), (1430, 733),
              (1418, 754), (1412, 790), (1392, 830)))  # fmt: skip
    must.set(must.of("skin", "skin-shadow", "hair"), None)
    must.keep_largest()
    must.save(OUT, "head-front-moustache")

    beard = p.copy()
    beard.fill("beard", *g((1384, 700), (1480, 674), (1572, 674), (1668, 700), (1706, 830), (1346, 830)))
    half = [(1420, 742), (1438, 790), (1449, 772), (1462, 810), (1478, 786), (1500, 770), (1510, 754)]
    other = [(3051 - x, y) for x, y in half]
    zigzag(beard, *g(*half))
    zigzag(beard, *g(*other))
    strand(beard, *g((1420, 800), (1404, 860), (1414, 930)))
    strand(beard, *g((1480, 850), (1472, 920), (1488, 1000), (1480, 1070)))
    strand(beard, *g((1586, 840), (1596, 910), (1572, 985), (1578, 1050)))
    strand(beard, *g((1650, 820), (1676, 885), (1664, 960)))
    strand(beard, *g((1318, 790), (1306, 850), (1318, 920)))
    # The point of the beard is cut off in the image.
    beard.fill("beard", *g((1482, 1180), (1478, 1215), (1462, 1240), (1492, 1232), (1516, 1210), (1530, 1180)))
    beard.line(*g((1482, 1180), (1478, 1215), (1460, 1242)), width=5)
    beard.line(*g((1460, 1242), (1496, 1231), (1524, 1205)), width=5)
    beard.erase(*g(*half), *g(*reversed(other)), *g((1634, 742), (1620, 712), (1525, 690), (1430, 712)))
    beard.set(beard.of("skin", "skin-shadow", "hair", "hair-shadow", "hat-shadow"), None)
    beard.erase((0, 0), (978, 0), *g((2048, 660), (1790, 660), (1715, 590), (1690, 600), (1664, 660), (1525, 670), (1396, 660),
                (1366, 600), (1345, 590), (1270, 660)), (0, 660))  # fmt: skip
    beard.keep_largest()
    beard.save(OUT, "head-front-beard")

    p.fill("skin", *g((1340, 690), (1400, 690), (1502, 664), (1525, 676), (1548, 664), (1650, 690), (1712, 690), (1690, 760), (1620, 815),
           (1525, 830), (1430, 815), (1362, 760)))  # fmt: skip
    p.line(*g((1494, 657), (1508, 668), (1525, 675), (1543, 668), (1557, 657)), width=5)
    p.erase(*g((1340, 708), (1362, 760), (1430, 815), (1525, 830), (1620, 815), (1690, 760), (1712, 710), (1732, 700),
            (1756, 800), (1756, 1280), (1312, 1280), (1312, 800), (1322, 756)))  # fmt: skip
    neck = p.copy()
    p.erase((0, 0), *g((1070, 510), (1120, 510), (1200, 470), (1345, 420), (1500, 384), (1600, 375), (1690, 373), (1760, 386),
            (1830, 412), (1900, 443), (2048, 510), (2048, 0)))  # fmt: skip
    p.save(OUT, "head-front")

    neck.set(neck.role > -9, None)
    body = g((1401, 740), (1403, 860), (1395, 1060), (1657, 1060), (1649, 860), (1651, 740))
    neck.fill("skin-shadow", *body)
    neck.line(*body[:3], width=5)
    neck.line(*body[3:], width=5)
    neck.save(OUT, "head-front-neck")


def classic_side():
    p = Piece(ROLES, SRC / "heads-401.png", (0, 0, 1010, 1280), CLASSIC,
              line=0.7, pale=0.12, faint=60, bold=2.2, rim=3)  # fmt: skip
    # The eye, the brow and the wrinkles. The renderer draws the first two.
    p.fill("skin", (560, 484), (600, 462), (706, 446), (713, 470), (716, 510), (700, 545),
           (718, 600), (700, 625), (560, 625), (552, 540))  # fmt: skip
    p.fill("skin-shadow", (530, 470), (600, 440), (705, 416), (716, 452), (640, 470), (560, 502),
           (520, 510), only=["skin", "outline"], smooth=True)  # fmt: skip
    p.line((702, 414), (715, 440), (728, 474), (733, 494), (727, 512), (714, 535), (716, 552),
           (735, 578), (755, 610), width=5)  # fmt: skip
    p.fill("hair-shadow", (100, 600), (240, 590), (530, 475), (720, 430), (720, 760), (100, 760),
           only=["hat-band", "hat-band-shadow"])  # fmt: skip
    p.fill("blush", *oval(612, 668, 40, 20), only=["skin"], smooth=True)

    hat = p.copy()
    brim = [(40, 712), (70, 676), (140, 628), (240, 580), (380, 520), (530, 468), (700, 419),
            (800, 401), (890, 396), (960, 402), (984, 412)]  # fmt: skip
    hat.erase(*brim, (1010, 420), (1010, 1280), (0, 1280), (0, 712))
    hat.line((44, 706), *[(x, y - 4) for x, y in brim[1:]], width=5)
    hat.save(OUT, "head-classic-hat")

    # The moustache goes in front of the mouth.
    beard_of(p, (440, 700), (520, 690), (575, 735), (590, 700), (680, 670), (900, 690), (900, 1280),
             (300, 1280), (398, 900), (400, 760))  # fmt: skip
    p.fill("beard", (640, 722), (712, 722), (732, 742), (712, 752), (640, 752))
    lip = [(618, 800), (624, 768), (642, 750), (676, 748), (712, 750), (733, 742)]
    p.line(*lip, width=5)
    must = p.copy()
    must.keep((576, 800), (570, 760), (590, 700), (640, 672), (700, 670), (742, 690), (775, 720),
              (775, 840), (752, 826), (733, 790), (729, 746), (712, 753), (676, 751), (642, 753),
              (627, 770), (621, 800), (604, 872), (588, 850))  # fmt: skip
    must.fill("beard", (690, 700), (726, 696), (736, 740), (700, 740), only=["skin"])
    must.set(must.of("skin", "skin-shadow", "blush", "hat-band"), None)
    must.keep_largest()
    must.save(OUT, "head-classic-moustache")

    # The beard has a hole for the mouth, where the skin of the head shows.
    beard = p.copy()
    beard.keep((398, 760), (440, 700), (520, 690), (560, 720), (640, 680), (712, 700), (732, 742),
               (722, 775), (760, 815), (900, 900), (900, 1280), (300, 1280), (396, 900))  # fmt: skip
    mouth = [(620, 800), (626, 768), (642, 753), (676, 750), (722, 745), (728, 770), (712, 798),
             (690, 822), (655, 832), (632, 818)]  # fmt: skip
    beard.erase(*curve(mouth))
    beard.set(beard.of("skin", "skin-shadow", "hair", "hair-shadow"), None)
    beard.fill("beard", (620, 690), (712, 700), (732, 742), (676, 748), (642, 750), (610, 790))
    beard.keep_largest()
    beard.save(OUT, "head-classic-beard")

    # The head without them has a chin.
    p.fill("hair", (440, 690), (510, 660), (560, 730), (540, 820), (420, 820), only=["beard", "beard-shadow", "outline"])
    p.fill("skin", (580, 700), (640, 680), (742, 698), (732, 720), (722, 742), (724, 764),
           (712, 790), (712, 840), (680, 890), (620, 900), (540, 860), (550, 740))  # fmt: skip
    p.line((746, 696), (734, 716), (727, 738), (729, 758), (722, 774), (714, 790), (712, 830), (690, 880), width=5)
    neck = p.copy()
    p.erase((0, 0), (0, 640), (70, 640), (140, 598), (240, 550), (380, 490), (530, 438), (700, 389),
            (800, 371), (890, 370), (1010, 392), (1010, 0))  # fmt: skip
    p.erase((318, 1000), (318, 890), (350, 858), (404, 800), (404, 760), (440, 700), (520, 840), (640, 905),
            (800, 880), (900, 1280), (318, 1280))  # fmt: skip
    p.erase((0, 930), (1010, 930), (1010, 1280), (0, 1280))
    # The far end of the moustache.
    p.erase((736, 716), (780, 704), (830, 900), (722, 900), (718, 800), (734, 758))
    p.save(OUT, "head-classic")

    neck.set(neck.role > -9, None)
    body = [(322, 760), (322, 900), (340, 1050), (490, 1050), (540, 940), (560, 760)]
    neck.fill("skin-shadow", *body)
    neck.line(*body[:3], width=5)
    neck.line(*body[3:], width=5)
    neck.save(OUT, "head-classic-neck")


def classic_front():
    p = Piece(ROLES, SRC / "heads-401.png", (0, 0, 1020, 1280), CLASSIC, flip=True,
              line=0.7, pale=0.12, faint=60, bold=2.2, rim=3)  # fmt: skip
    p.fill("skin", (366, 486), (505, 476), (512, 560), (498, 628), (380, 628), (362, 560))
    p.fill("skin", (562, 476), (704, 486), (706, 560), (692, 628), (574, 628), (570, 640), (560, 580))
    p.fill("skin-shadow", (366, 462), (704, 462), (708, 500), (640, 490), (535, 494), (440, 490),
           (360, 502), smooth=True)  # fmt: skip
    p.fill("blush", *oval(410, 672, 34, 18), only=["skin"], smooth=True)
    p.fill("blush", *oval(660, 672, 34, 18), only=["skin"], smooth=True)

    hat = p.copy()
    brim = [(30, 580), (52, 556), (100, 516), (200, 487), (320, 469), (430, 458), (535, 455),
            (640, 458), (750, 469), (850, 482), (950, 508), (1003, 548), (1018, 575)]  # fmt: skip
    hat.erase(*brim, (1020, 1280), (0, 1280), (0, 580))
    hat.line(*[(x, y - 4) for x, y in brim[1:-1]], width=5)
    hat.save(OUT, "head-classic-front-hat")

    beard_of(p, (380, 690), (398, 740), (440, 690), (535, 700), (640, 690), (676, 740),
             (690, 690), (735, 700), (766, 770), (784, 850), (840, 900), (840, 1280), (240, 1280), (240, 900), (286, 850), (305, 770), (330, 700))  # fmt: skip
    p.fill("beard", (440, 720), (520, 722), (550, 722), (636, 720), (640, 772), (600, 764), (470, 764), (436, 776))
    lip = [(430, 800), (442, 772), (470, 760), (505, 756), (535, 742), (565, 756), (600, 760),
           (628, 772), (642, 800)]  # fmt: skip
    p.line(*lip, width=5)
    must = p.copy()
    must.keep((380, 800), (384, 750), (420, 710), (480, 690), (535, 700), (590, 690), (650, 708),
              (686, 750), (690, 800), (688, 850), (676, 884), (655, 840), (644, 800), (630, 774),
              (600, 763), (565, 759), (535, 745), (505, 759), (470, 763), (440, 774), (427, 800),
              (412, 840), (396, 876), (384, 850))  # fmt: skip
    must.set(must.of("skin", "skin-shadow"), None)
    must.keep_largest()
    must.save(OUT, "head-classic-front-moustache")

    beard = p.copy()
    beard.keep((284, 860), (300, 780), (330, 700), (380, 690), (430, 720), (535, 716), (640, 720), (690, 690),
               (740, 700), (770, 780), (786, 860), (840, 1000), (840, 1280), (240, 1280), (240, 1000))  # fmt: skip
    mouth = [(430, 800), (442, 773), (470, 761), (505, 757), (535, 743), (565, 757), (600, 761),
             (628, 773), (642, 800), (622, 826), (580, 828), (535, 812), (490, 828), (450, 826)]  # fmt: skip
    beard.erase(*curve(mouth))
    beard.set(beard.of("skin", "skin-shadow", "hair", "hair-shadow"), None)
    beard.fill("beard", (430, 730), (535, 716), (640, 730), (630, 770), (535, 742), (442, 770))
    beard.keep_largest()
    beard.save(OUT, "head-classic-front-beard")

    p.fill("skin", (400, 740), (440, 706), (490, 704), (535, 726), (580, 704), (640, 706), (672, 740),
           (672, 830), (600, 880), (470, 880), (400, 830))  # fmt: skip
    neck = p.copy()
    p.erase((0, 0), (0, 540), (52, 520), (100, 486), (200, 457), (320, 439), (430, 428), (535, 425),
            (640, 428), (750, 439), (850, 452), (950, 478), (1020, 520), (1020, 0))  # fmt: skip
    p.erase((292, 910), (296, 830), (400, 830), (470, 880), (600, 880), (672, 830), (776, 830), (782, 910), (782, 1280),
            (292, 1280))  # fmt: skip
    p.erase((0, 930), (1020, 930), (1020, 1280), (0, 1280))
    p.save(OUT, "head-classic-front")

    neck.set(neck.role > -9, None)
    body = [(410, 780), (412, 900), (404, 1120), (666, 1120), (658, 900), (660, 780)]
    neck.fill("skin-shadow", *body)
    neck.line(*body[:3], width=5)
    neck.line(*body[3:], width=5)
    neck.save(OUT, "head-classic-front-neck")


# The robe is drawn too slim for an old man, so its image is made wider.
WIDE = 1.2
ROBE = {
    "outline": BLACK,
    "robe": [(26, 81, 171), (24, 88, 202), (60, 80, 190)],
    "robe-shadow": [(16, 64, 137), (5, 43, 93), (15, 63, 140)],
    "trim": [(172, 177, 185)],
    "trim-shadow": [(133, 138, 147), (73, 78, 89)],
}
LEATHER = {
    "leather": [(91, 66, 52), (100, 70, 54)],
    "leather-shadow": [(56, 42, 33)],
    "buckle": [(222, 184, 84), (205, 165, 70)],
}


def robe_image(box, colors, **options):
    image = Image.open(SRC / "robe-402.png")
    image = image.resize((round(image.width * WIDE), image.height), Image.LANCZOS)
    data = BytesIO()
    image.save(data, "png")
    data.seek(0)
    return Piece(ROLES, data, box, colors, bold=0.9, rim=1.6, **options)


def torso():
    p = robe_image((420, 60, 960, 700), {**ROBE, **LEATHER}, line=0.6, faint=60)
    drawn = p.role.copy()
    # The armhole with its edge, which the sleeve covers.
    p.fill("robe", *oval(174 * WIDE, 226, 82 * WIDE, 112), smooth=True)
    p.line((116 * WIDE, 130), (99 * WIDE, 160), (90 * WIDE, 205), (90 * WIDE, 240), width=3)
    p.fill("robe", *oval(267, 131, 22, 14), only=["outline", "robe-shadow"])
    # The silver edge at the front is too thin in the image.
    left = [(301 * WIDE, 192), (320 * WIDE, 250), (330 * WIDE, 320), (331 * WIDE, 400), (330 * WIDE, 505)]
    right = [(312 * WIDE, 188), (332 * WIDE, 250), (342 * WIDE, 320), (343 * WIDE, 400), (342 * WIDE, 505)]
    p.fill("robe", (296 * WIDE, 205), (340 * WIDE, 215), (352 * WIDE, 300), (350 * WIDE, 500), (322 * WIDE, 500),
           (322 * WIDE, 330), only=["outline", "trim", "trim-shadow", "robe-shadow"])  # fmt: skip
    p.fill("trim", *curve(left), *reversed(curve(right)), only=["robe", "robe-shadow", "trim", "trim-shadow", "outline"])
    p.line(*left, width=3)
    p.line(*right, width=3)
    p.line((383, 186), (396, 212), (407, 236), (415, 258), (420, 284), width=3)
    belt = p.mask((312 * WIDE, 502), (372 * WIDE, 502), (372 * WIDE, 556), (312 * WIDE, 556))
    p.role[belt] = drawn[belt]
    # The far side of the hood and its inside go behind the neck.
    neck = [(150 * WIDE, 0), (166 * WIDE, 56), (212 * WIDE, 70), (250 * WIDE, 92), (280 * WIDE, 128),
            (302 * WIDE, 172), (310 * WIDE, 196)]  # fmt: skip
    collar = p.copy()
    p.erase(*neck, (330 * WIDE, 190), (330 * WIDE, 0))
    p.line(*neck[1:], width=3)
    belt = [(100 * WIDE, 520), (126 * WIDE, 530), (220 * WIDE, 543), (318 * WIDE, 550), (324 * WIDE, 556),
            (358 * WIDE, 554), (380 * WIDE, 550)]  # fmt: skip
    p.erase(*belt, (540, 700), (0, 700))
    p.keep_largest()
    p.save(OUT, "torso")

    collar.fill("robe-shadow", (150 * WIDE, 62), (164 * WIDE, 50), (276 * WIDE, 86), (296 * WIDE, 104), (306 * WIDE, 150),
                (310 * WIDE, 230), (220 * WIDE, 230))  # fmt: skip
    collar.line((130 * WIDE, 56), (150 * WIDE, 49), (164 * WIDE, 48), (220 * WIDE, 62), (274 * WIDE, 86), width=3)
    collar.keep((120 * WIDE, 40), (330 * WIDE, 40), (330 * WIDE, 230), (200 * WIDE, 230))
    collar.save(OUT, "torso-collar")


def skirt():
    p = robe_image((420, 440, 1000, 1580), {**ROBE, "leather": [(91, 66, 52), (56, 42, 33)]}, line=0.6, faint=60)
    # The robe goes on under the belt, narrower, so that it stays there in a bow.
    p.erase((0, 0), (580, 0), (580, 152), (0, 152))
    p.fill("robe", (185, 50), (385, 50), (352 * WIDE, 185), (126 * WIDE, 185))
    p.fill("robe", (136 * WIDE, 170), (322 * WIDE, 170), (322 * WIDE, 310), (124 * WIDE, 310), only=["robe-shadow", "outline"])
    p.shade_back("robe", "robe-shadow", [(170, 8), (300, 22), (460, 30)], 170, 330)
    p.fill("trim", (328 * WIDE, 150), (341 * WIDE, 150), (344 * WIDE, 190), (332 * WIDE, 190))
    p.fill("robe", (343 * WIDE, 150), (350 * WIDE, 150), (357 * WIDE, 205), (346 * WIDE, 205))
    p.erase((354 * WIDE, 0), (580, 0), (580, 205), (363 * WIDE, 205), (358 * WIDE, 180))
    p.line((328 * WIDE, 150), (330 * WIDE, 195), width=3)
    p.line((341 * WIDE, 150), (341 * WIDE, 195), width=3)
    p.line((185, 50), (128 * WIDE, 150), (119 * WIDE, 180), (112 * WIDE, 205), width=4)
    p.line((385, 50), (350 * WIDE, 150), (355 * WIDE, 180), (359 * WIDE, 205), width=4)
    p.keep_largest()
    p.save(OUT, "skirt")


def leg():
    """The under-robe of a leg. It joins the boot to the robe when a foot swings out."""
    p = Piece(ROLES, SRC / "foot-401.png", (0, 0, 300, 1000), {"outline": BLACK, "boot": [(138, 79, 32)]},
              bold=0, rim=0)  # fmt: skip
    p.set(p.role > -9, None)
    back = [(118, 100), (108, 200), (90, 490), (52, 870), (46, 935)]
    front = [(178, 100), (182, 200), (180, 490), (142, 870), (134, 935)]
    p.fill("robe-shadow", *curve(back), *reversed(curve(front)))
    p.line(*back, width=5)
    p.line(*front, width=5)
    p.line((50, 880), (96, 892), (138, 880), width=5)
    p.erase((0, 890), (300, 890), (300, 1000), (0, 1000))
    p.save(OUT, "leg")


def pouch():
    """The pouch is a layer of the skirt, so its image goes on a canvas of that size."""
    image = Image.open(SRC / "pouch-401.png").convert("RGBA")
    image.paste((0, 0, 0, 0), (0, 0, image.width, 642))
    k = 0.36
    image = image.resize((round(image.width * k), round(image.height * k)), Image.LANCZOS)
    canvas = Image.new("RGBA", (580, 1140))
    canvas.paste(image, (126, -15))
    data = BytesIO()
    canvas.save(data, "png")
    data.seek(0)
    colors = {
        "outline": BLACK,
        "leather": [(143, 80, 33)],
        "leather-shadow": [(92, 50, 20)],
        "buckle": [(222, 170, 60)],
    }
    p = Piece(ROLES, data, (0, 0, 580, 1140), colors, line=0.55, faint=30, bold=0.9, rim=1.6)
    for x, top in ((230, 244), (334, 310)):
        p.fill("leather", (top, 130), (top + 16, 130), (x + 16, 232), (x, 232))
        p.line((top, 130), (x, 232), width=3)
        p.line((top + 16, 130), (x + 16, 232), width=3)
    p.save(OUT, "skirt-pouch")


def arm():
    colors = {
        "outline": BLACK,
        "robe": [(31, 90, 158)],
        "robe-shadow": [(15, 69, 125), (9, 58, 106)],
        "trim": [(194, 197, 203)],
        "trim-shadow": [(150, 155, 165)],
        "skin": [(241, 186, 124)],
        "skin-shadow": [(200, 146, 95)],
    }
    p = Piece(ROLES, SRC / "arm-402.png", (120, 20, 640, 1600), colors, line=0.7, faint=60, bold=2.6, rim=3.2)
    hand = p.copy()
    under = [(40, 1352), (70, 1338), (150, 1322), (250, 1297), (340, 1270), (400, 1254), (440, 1252), (470, 1262)]
    p.erase(*under, (520, 1262), (520, 1580), (0, 1580), (0, 1352))
    p.line(*under, width=5)
    p.keep_largest()
    p.save(OUT, "arm")

    # The inside of the wide cuff goes behind the hand.
    inside = p.copy()
    inside.set(inside.role > -9, None)
    rim = [(43, 1346), (60, 1364), (110, 1374), (180, 1375), (260, 1364), (340, 1340), (410, 1310),
           (452, 1282), (467, 1262)]  # fmt: skip
    inside.fill("robe-shadow", *curve(rim), (440, 1240), (340, 1250), (150, 1300))
    inside.line(*rim, width=5)
    inside.save(OUT, "arm-inside")

    hand.fill("skin", (262, 1300), (372, 1270), (392, 1310), (330, 1330), (262, 1350), only=["skin-shadow"])
    hand.keep((225, 1310), (262, 1296), (372, 1268), (402, 1308), (460, 1380), (460, 1500), (400, 1580), (200, 1560))
    hand.fill("skin-shadow", (262, 1180), (380, 1180), (384, 1290), (330, 1318), (256, 1334))
    hand.line((262, 1180), (261, 1260), (254, 1330), (253, 1380), width=5)
    hand.line((380, 1180), (376, 1270), (396, 1310), (414, 1336), width=5)
    hand.keep_largest()
    hand.bold, hand.rim = 2, 3
    hand.save(OUT, "hand")


def hand_open():
    colors = {"outline": BLACK, "skin": [(241, 185, 125)], "skin-shadow": [(214, 152, 92)]}
    p = Piece(ROLES, SRC / "hand-open-401.png", (170, 50, 740, 1080), colors, faint=260, bold=4, rim=6)
    p.fill("skin", *oval(300, 520, 90, 60), only=["outline"])
    p.erase((0, 960), (570, 960), (570, 1030), (0, 1030))
    p.save(OUT, "hand-open")


def hand_hold():
    colors = {"outline": BLACK, "skin": [(241, 185, 125)], "skin-shadow": [(205, 143, 92)]}
    p = Piece(ROLES, SRC / "hand-hold-402.png", (230, 220, 690, 930), colors, faint=260, bold=4, rim=6)
    p.erase((0, 0), (460, 0), (460, 40), (0, 40))
    p.save(OUT, "hand-hold")


def hand_point():
    colors = {"outline": BLACK, "skin": [(252, 188, 124), (252, 204, 164)], "skin-shadow": [(224, 154, 98)]}
    # The crop ends at the fingertip, because the renderer takes the right edge as the tip.
    p = Piece(ROLES, SRC / "hand-point-403.png", (110, 224, 1044, 730), colors, faint=110, bold=4.5, rim=7)
    # The nail and the small creases look like dirt at the final size.
    p.fill("skin", (655, 51), (715, 51), (715, 92), (655, 92), only=["outline"])
    p.fill("skin", (790, 54), (805, 54), (805, 90), (790, 90), only=["outline"])
    p.fill("skin", (843, 58), (880, 60), (905, 64), (915, 71), (916, 84), (910, 95), (843, 95), only=["outline"])
    p.erase((0, 0), (50, 0), (50, 506), (0, 506))
    p.save(OUT, "hand-point")


def foot():
    colors = {
        "outline": BLACK,
        "boot": [(138, 79, 32)],
        "boot-shadow": [(108, 60, 24)],
        "boot-sole": [(46, 36, 32)],
    }
    p = Piece(ROLES, SRC / "foot-401.png", (60, 40, 1120, 880), colors, line=0.6, faint=60, turn=2.1, bold=4, rim=5)
    p.shade_back("boot", "boot-shadow", [(230, 34), (420, 46), (640, 40)], 200, 640)
    # The shaft goes on up behind the hem.
    shaft = [(68, 40), (440, 40), (446, 175), (440, 250), (300, 230), (60, 260)]
    p.fill("boot", *shaft)
    p.fill("boot-shadow", (68, 40), (108, 40), (106, 262), (64, 262))
    p.line((68, 36), (66, 150), (64, 220), (76, 330), width=5)
    p.line((440, 36), (440, 110), (452, 200), (478, 290), width=5)
    p.erase((0, 0), (600, 0), (600, 44), (0, 44))
    p.save(OUT, "foot")


def oval(x, y, rx, ry):
    d = 0.7071
    return [(x + a * rx, y + b * ry) for a, b in
            [(1, 0), (d, d), (0, 1), (-d, d), (-1, 0), (-d, -d), (0, -1), (d, -d)]]  # fmt: skip


PIECES = [head_side, head_front, classic_side, classic_front, torso, skirt, pouch, leg, arm, hand_open, hand_hold, hand_point, foot]
for piece in PIECES:
    piece()
