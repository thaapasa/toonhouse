# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Turns the generated images of the knight into flat pictures.

Usage: uv run --script prep.py <folder of the images> <folder for the pictures>
See assets/jointed-characters.md.
"""

import io
import sys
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
    "skin": [(228, 175, 119)],
    "skin-shadow": [(190, 136, 86)],
    "stubble": [(151, 118, 86)],
    "hair": [(94, 75, 55)],
}
CLASSIC = {
    "outline": BLACK,
    "skin": [(240, 178, 120), (246, 236, 220)],
    "skin-shadow": [(172, 120, 68), (205, 145, 90)],
    "hair": [(94, 62, 34), (66, 40, 18)],
}
STEEL = {
    "armor": [(157, 159, 164), (155, 154, 152)],
    "armor-shadow": [(118, 121, 126), (103, 105, 104)],
    "armor-light": [(186, 188, 191), (198, 197, 196)],
    "mail": [(50, 50, 51), (68, 66, 67)],
}
CLOTH = {
    "surcoat": [(41, 97, 168)],
    "surcoat-shadow": [(30, 66, 128)],
}


def enlarged(box):
    """A view of the new head. Another size of the image would be another drawing."""
    image = Image.open(SRC / "heads-711.png")
    image = image.resize((round(image.width * 1.6), round(image.height * 1.6)), Image.LANCZOS)
    data = io.BytesIO()
    image.save(data, "PNG")
    data.seek(0)
    return Piece(ROLES, data, box, FACE, line=0.6, faint=150, bold=2, rim=3.5)


def strand(p, *points, width=5):
    """A strand of hair that gets thinner towards its end."""
    path = curve(points)
    n = len(path) - 1
    for i in range(0, n, 4):
        p.line(path[i], path[min(i + 4, n)], width=max(1, width * (1 - i / n)))


def head_side():
    p = enlarged((0, 0, 1000, 1229))
    p.set(p.of("stubble"), "skin")
    # The eye, the brow, the mouth and the wrinkles. The renderer draws the first three.
    p.fill("skin", (600, 300), (832, 300), (846, 352), (868, 392), (868, 440), (846, 470), (862, 500), (862, 570),
           (600, 570))  # fmt: skip
    p.fill("skin", (745, 715), (872, 715), (872, 752), (745, 800))
    p.fill("skin", (700, 620), (780, 615), (803, 628), (800, 645), (745, 720), (700, 720))
    p.fill("skin", (488, 200), (1000, 200), (1000, 850), (488, 830), only=["skin-shadow"])
    # The image shows the far brow in front of the forehead.
    p.erase((858, 340), (910, 380), (910, 440), (880, 468), (862, 468), (880, 425), (878, 398))
    p.fill("skin", (835, 340), (856, 345), (876, 395), (878, 425), (860, 468), (835, 468))
    p.line((842, 310), (852, 348), (868, 378), (878, 404), (876, 430), (864, 454), (861, 470), (872, 490), width=5)
    p.line((722, 538), (748, 552), (778, 550), (800, 536), width=5, role="skin-shadow")
    p.line((792, 634), (765, 664), (740, 690), width=5, role="skin-shadow")
    p.line((640, 612), (676, 562), width=5, role="skin-shadow")

    # The hair, with few strands and smooth edges.
    p.fill("hair", (150, 440), (165, 372), (190, 300), (205, 260), (235, 200), (350, 125), (480, 95), (650, 105), (780, 145),
           (815, 180), (790, 205), (620, 205), (560, 260), (560, 300), (580, 345), (590, 385), (560, 430), (545, 480),
           (540, 575), (490, 575), (482, 540), (440, 480), (390, 445), (330, 460), (300, 530), (310, 620), (345, 660),
           (335, 700), (310, 745), (245, 785), (235, 720), (212, 650), (180, 560), (155, 470), only=["outline"])  # fmt: skip
    p.erase((590, 60), (780, 60), (780, 126), (740, 112), (690, 98), (640, 87), (590, 82))
    p.line((540, 88), (590, 86), (640, 91), (690, 102), (740, 116), (790, 136), width=5)
    temple = [(612, 212), (580, 238), (560, 276), (570, 312), (584, 348), (590, 380), (572, 410), (554, 446), (547, 500),
              (545, 576)]  # fmt: skip
    p.fill("skin", *temple, (640, 560), (640, 230), only=["hair", "outline"])
    p.fill("hair", *temple, (500, 576), (500, 212), only=["skin", "stubble"])
    p.line(*temple, width=5)
    p.line((436, 476), (462, 506), (478, 540), (486, 577), width=5)
    nape = [(354, 650), (348, 690), (326, 730), (290, 764), (236, 802)]
    p.fill("skin", *nape, (380, 800), (400, 700), only=["hair", "outline"])
    p.line(*nape, width=5)
    p.erase((160, 600), (177, 600), (191, 650), (207, 710), (220, 770), (232, 808), (170, 808))
    p.line((180, 600), (195, 650), (211, 710), (225, 770), (233, 802), (226, 850), width=5)
    p.fill("hair-shadow", *curve([(186, 590), (230, 560), (270, 620), (300, 690), (300, 760), (240, 796), (210, 700), (186, 590)]),
           only=["hair"])  # fmt: skip
    strand(p, (420, 124), (350, 150), (290, 190))
    strand(p, (556, 238), (510, 262), (478, 300))
    strand(p, (660, 205), (700, 180), (720, 160))
    strand(p, (520, 400), (480, 400), (440, 420))

    p.fill("skin", (332, 520), (375, 530), (375, 620), (345, 600), only=["skin-shadow", "stubble"])
    p.fill("skin", (440, 780), (474, 770), (480, 812), (540, 860), (545, 1010), (445, 900), (445, 740), only=["outline", "skin-shadow"])
    cheek = [(546, 575), (552, 620), (572, 665), (605, 697), (648, 716), (682, 740), (702, 772), (713, 792)]
    lip = [(713, 792), (722, 760), (728, 728), (748, 702), (790, 682), (840, 666), (900, 658)]
    mouth = [(900, 722), (830, 722), (778, 728), (754, 744), (749, 772), (762, 804), (790, 830), (810, 838), (830, 826),
             (843, 804), (838, 784), (856, 775), (900, 772)]  # fmt: skip
    p.fill("stubble", *curve(cheek), *curve(lip), *curve(mouth), (930, 870), (880, 948), (800, 950), (735, 940),
           (640, 905), (560, 868), (500, 828), (482, 790), (477, 740), (484, 660), (487, 577),
           only=["skin", "skin-shadow"])  # fmt: skip

    jaw = [(481, 760), (486, 800), (508, 832), (560, 866), (640, 902), (720, 932), (780, 946)]
    p.erase((0, 840), *jaw[2:], (780, 1229), (0, 1229))
    p.erase((0, 960), (1000, 960), (1000, 1229), (0, 1229))
    p.line(*jaw, width=5)
    p.save(OUT, "head")
    neck(p, [(233, 790), (232, 850), (240, 950), (250, 1190)], [(770, 946), (722, 966), (698, 1010), (684, 1060), (660, 1120), (610, 1170)],
         [(440, 790), (520, 900), (600, 990), (690, 1060), (790, 940), (700, 860)], "head-neck", top=[(560, 830), (480, 780)])  # fmt: skip


def neck(p, back, front, shadow, name, top=()):
    """Draws a neck that fits in the collar. The neck in the image is wider."""
    p.set(p.role > -9, None)
    body = [*curve(back), *reversed(curve(front)), *top]
    p.fill("skin", *body)
    p.fill("skin-shadow", *curve([*shadow, shadow[0]]), only=["skin"])
    p.line(*back, width=5)
    p.line(*front, width=5)
    p.save(OUT, name)


def head_front():
    p = enlarged((1000, 0, 1960, 1229))

    def both(*points):
        """Points on the left side of the face, and the same ones on the right."""
        return points, [(1000 - x, y) for x, y in points]

    p.set(p.of("stubble"), "skin")
    p.fill("skin", (238, 200), (762, 200), (762, 800), (238, 800), only=["skin-shadow"])
    p.fill("skin", (275, 290), (725, 290), (732, 400), (735, 610), (560, 595), (550, 620), (440, 620), (430, 640),
           (400, 700), (380, 730), (320, 730), (262, 620), (262, 400))  # fmt: skip
    p.fill("skin", (560, 590), (590, 600), (600, 690), (640, 760), (720, 760), (720, 590))
    p.fill("skin", (350, 725), (650, 725), (650, 800), (560, 860), (440, 860), (350, 800))
    p.line((546, 468), (538, 498), (540, 530), (546, 562), width=5, role="skin-shadow")
    for wing in both((434, 612), (422, 634), (424, 658), (440, 672)):
        p.line(*wing, width=4)
    for side in both((340, 544), (372, 554), (404, 548)):
        p.line(*side, width=5, role="skin-shadow")
    for side in both((402, 650), (376, 676), (354, 700)):
        p.line(*side, width=5, role="skin-shadow")
    p.line((280, 606), (316, 556), width=5, role="skin-shadow")

    p.fill("hair", (195, 440), (195, 340), (215, 260), (260, 190), (330, 140), (420, 90), (580, 90), (700, 145), (770, 220),
           (800, 320), (800, 440), (772, 470), (757, 420), (745, 330), (700, 240), (640, 205), (360, 205), (300, 250),
           (262, 320), (250, 420), (238, 480), only=["outline"])  # fmt: skip
    for i, temple in enumerate(both((372, 210), (322, 232), (288, 272), (270, 314), (263, 360), (258, 410), (250, 460),
                                    (246, 520), (244, 592))):  # fmt: skip
        inner, outer = both((300, 592), (300, 320), (380, 230))[i], both((236, 592), (230, 480), (230, 300), (320, 205))[i]
        p.fill("hair", *temple, *outer, only=["skin", "outline", "stubble"])
        p.fill("skin", *temple, *inner, only=["hair", "outline", "stubble"])
        p.line(*temple, width=5)
    p.erase((170, 190), (213, 192), (203, 225), (194, 252), (178, 285), (166, 280))
    p.line((222, 198), (206, 226), (196, 258), (184, 292), (178, 330), width=5)
    strand(p, (330, 210), (290, 222), (254, 250))
    strand(p, (520, 196), (556, 162), (590, 148))
    strand(p, (430, 196), (462, 160), (500, 142))
    strand(p, (690, 214), (722, 226), (752, 252))

    for i, ear in enumerate(both((172, 505), (186, 478), (216, 520), (226, 610), (200, 640), (172, 560))):
        p.fill("skin", *ear)
        p.fill("skin-shadow", *both((214, 544), (222, 560), (216, 586), (224, 612), (204, 592), (202, 568))[i])
        p.line(*both((178, 560), (173, 522), (181, 490), (200, 510), (216, 542))[i], width=4)
        p.line(*both((214, 544), (221, 562), (216, 586), (224, 612))[i], width=4)

    cheek, other = both((244, 590), (250, 640), (268, 688), (294, 724), (314, 748), (328, 772))
    lip, lip2 = both((328, 772), (333, 738), (352, 708), (396, 692), (446, 684), (500, 692))
    mouth = [(500, 741), (430, 739), (380, 746), (366, 770), (371, 806), (390, 838), (416, 850), (440, 836), (450, 808),
             (500, 802)]  # fmt: skip
    edge = [*curve(cheek), *curve(lip), *reversed(curve(lip2)), *reversed(curve(other))]
    p.fill("stubble", *edge, (766, 590), (766, 800), (670, 900), (600, 952), (500, 972), (400, 952), (330, 900),
           (234, 800), (234, 590),
           only=["skin", "skin-shadow"])  # fmt: skip
    for half in both(*mouth):
        p.fill("skin", *curve(half), only=["stubble"])

    jaw = [(250, 782), (262, 812), (290, 850), (335, 898), (382, 938), (438, 960), (500, 966)]
    left, right = both(*jaw)
    p.fill("stubble", (262, 790), (738, 790), (700, 850), (620, 930), (500, 955), (380, 930), (300, 850), only=["outline"])
    p.erase(*left, *reversed(right), (760, 1229), (240, 1229))
    p.erase((0, 800), (249, 790), (262, 1229), (0, 1229))
    p.erase((1000, 800), (751, 790), (738, 1229), (1000, 1229))
    p.line(*left, *reversed(right[:-1]), width=7)
    p.save(OUT, "head-front")
    neck(p, [(283, 770), (281, 900), (279, 1190)], [(717, 770), (719, 900), (720, 1050), (700, 1100), (640, 1150)],
         [(240, 780), (330, 940), (420, 1016), (500, 1034), (580, 1016), (670, 940), (760, 780), (500, 700)],
         "head-front-neck")  # fmt: skip


def classic_side():
    p = Piece(ROLES, SRC / "heads-403.png", (0, 0, 1024, 1280), CLASSIC,
              line=0.62, faint=60, bold=2, rim=4)  # fmt: skip
    # The eye, the brow and the mouth. The renderer draws them.
    p.fill("skin", (682, 470), (755, 402), (851, 408), (851, 436), (838, 468), (838, 500),
           (826, 570), (715, 560), (700, 500))  # fmt: skip
    p.fill("skin", (748, 692), (846, 712), (848, 738), (838, 752), (748, 745))
    p.line((860, 700), (850, 718), (840, 726), (848, 740), (849, 752), width=5)
    p.line((826, 624), (820, 640), (830, 650), (852, 644), (882, 640), width=4)
    p.line((644, 306), (644, 350), (640, 384), width=4)
    p.fill("hair-shadow", (100, 330), (190, 330), (212, 420), (262, 540), (322, 650), (330, 720),
           (300, 800), (100, 800), only=["hair"], smooth=True)  # fmt: skip
    p.erase((520, 70), (620, 70), (620, 96), (580, 96), (520, 91))
    # The image has only a shadow along the jaw.
    p.line((545, 795), (580, 815), (650, 848), (720, 878), (770, 890), width=6)
    neck = p.copy()
    # The collar covers the neck, but the chin and the ends of the hair are in
    # front of it.
    p.erase((0, 838), (500, 838), (570, 850), (640, 878), (668, 890), (668, 1280), (0, 1280))
    p.save(OUT, "head-classic")
    neck.keep((280, 790), (500, 740), (560, 800), (690, 872), (700, 1000), (640, 1120), (262, 1120),
              (262, 900))  # fmt: skip
    neck.save(OUT, "head-classic-neck")


def classic_front():
    p = Piece(ROLES, SRC / "heads-403.png", (1024, 0, 2048, 1280), CLASSIC,
              line=0.62, faint=60, bold=2, rim=4)  # fmt: skip
    p.fill("skin", (262, 500), (262, 470), (310, 430), (440, 436), (472, 480), (472, 635),
           (440, 635), (430, 580), (290, 580))  # fmt: skip
    p.fill("skin", (525, 440), (650, 425), (716, 480), (716, 580), (540, 580), (525, 540))
    p.fill("skin", (372, 730), (608, 730), (608, 822), (372, 822))
    # The loose tuft is a tangle of lines.
    p.erase((702, 100), (790, 100), (790, 215), (740, 200), (715, 180), (697, 165))
    p.fill("hair", (680, 150), (715, 176), (745, 192), (772, 220), (772, 260), (680, 200))
    p.line((694, 158), (715, 176), (745, 192), (772, 220), width=8)
    p.fill("hair-shadow", (120, 260), (196, 270), (200, 330), (206, 400), (222, 480), (120, 480),
           only=["hair"], smooth=True)  # fmt: skip
    p.line((727, 570), (728, 600), (724, 630), width=5)
    neck = p.copy()
    p.erase((0, 806), (284, 806), (302, 822), (352, 872), (398, 916), (440, 933), (490, 936),
            (540, 933), (582, 916), (628, 872), (678, 822), (696, 806), (1024, 806), (1024, 1280),
            (0, 1280))  # fmt: skip
    p.line((286, 780), (302, 806), (352, 858), (398, 904), (425, 924), (460, 932), (520, 932),
           (555, 924), (582, 904), (628, 858), (678, 806), (694, 780), width=7)  # fmt: skip
    p.save(OUT, "head-classic-front")
    neck.keep((278, 775), (704, 775), (704, 1030), (640, 1085), (278, 1100))
    neck.save(OUT, "head-classic-front-neck")


def torso():
    colors = {
        "outline": BLACK,
        **CLOTH,
        "trim": [(205, 165, 65)],
        "armor": [(160, 160, 168)],
        "armor-shadow": [(105, 108, 116)],
        "armor-light": [(206, 206, 210)],
        "belt": [(100, 62, 38)],
        "belt-shadow": [(75, 48, 30)],
    }
    p = Piece(ROLES, SRC / "torso-411.png", (340, 180, 900, 1100), colors,
              line=0.7, faint=60, bold=2, rim=4)  # fmt: skip
    # The skirt of the surcoat is a piece of its own.
    p.erase((0, 822), (140, 824), (240, 833), (350, 844), (450, 844), (560, 838), (560, 920), (0, 920))
    # Short fold lines around the armhole, which the arm covers in part.
    for crease in ([(130, 225), (250, 210), (250, 240), (178, 268), (150, 340), (130, 345)],
                   [(130, 400), (158, 400), (205, 500), (160, 490)],
                   [(262, 556), (310, 520), (350, 440), (385, 430), (385, 520), (280, 610), (262, 600)]):
        p.fill("surcoat", *crease, only=["outline", "surcoat-shadow"])
    p.line((372, 238), (384, 262), (396, 292), width=4)
    p.save(OUT, "torso")
    # The inside of the collar, behind the neck.
    p.set(p.role > -9, None)
    inside = [(191, 62), (240, 36), (310, 46), (370, 90), (396, 156), (360, 190), (260, 160), (200, 110)]
    p.fill("armor-shadow", *inside, smooth=True)
    p.line(*inside[:5], width=4)
    p.save(OUT, "torso-collar")


def skirt():
    # The torso image shows the skirt too short, so it is stretched.
    image = Image.open(SRC / "torso-411.png").convert("RGBA").crop((340, 860, 900, 1480))
    image = image.resize((560, 868), Image.LANCZOS)
    data = io.BytesIO()
    image.save(data, "PNG")
    data.seek(0)
    colors = {"outline": BLACK, **CLOTH, "belt": [(100, 62, 38)], "belt-shadow": [(75, 48, 30)]}
    p = Piece(ROLES, data, (0, 0, 560, 868), colors, line=0.7, faint=60, bold=1.5, rim=3.5)
    # The belt and the cloth above it are a part of the torso.
    p.fill("surcoat", (150, 0), (430, 0), (438, 236), (150, 212))
    p.set(p.of("belt", "belt-shadow"), "surcoat")
    # What is under the torso is narrower, so that it doesn't stick out in a bow.
    p.erase((0, 0), (560, 0), (560, 60), (0, 60))
    p.erase((0, 0), (200, 0), (200, 60), (165, 150), (136, 200), (120, 232), (0, 232))
    p.erase((560, 0), (400, 0), (400, 60), (420, 150), (452, 236), (560, 236))
    p.line((206, 60), (180, 130), (150, 182), (136, 214), width=4)
    p.line((394, 60), (416, 150), (446, 236), width=4)
    # The gold edge, along the hem.
    hem = [(40, 752), (100, 768), (200, 783), (300, 786), (420, 778), (510, 760)]
    band = [*hem, (560, 868), (0, 868)]
    p.fill("trim", *band, only=["surcoat"])
    p.fill("trim-shadow", *band, only=["surcoat-shadow"])
    p.line(*hem, width=4, over=["surcoat", "surcoat-shadow", "trim", "trim-shadow"])
    p.save(OUT, "skirt")


def leg():
    p = Piece(ROLES, SRC / "leg-411.png", (180, 0, 720, 1600), {"outline": BLACK, **STEEL},
              line=0.6, faint=60, bold=0.5, rim=1.5)  # fmt: skip
    # The shoe is a piece of its own.
    p.erase((0, 1476), (165, 1476), (215, 1516), (262, 1484), (300, 1456), (340, 1442), (540, 1442),
            (540, 1600), (0, 1600))  # fmt: skip
    p.erase((0, 0), (540, 0), (540, 120), (0, 120))
    # The point at the front of the ankle would stick out.
    p.erase((316, 1385), (400, 1385), (400, 1500), (316, 1500), (305, 1462))
    p.line((308, 1370), (310, 1410), (311, 1450), width=5)
    # The step at the seat would show under the surcoat.
    p.fill("armor-shadow", (88, 290), (135, 290), (140, 345), (108, 370))
    p.squeeze([(120, 0.68), (720, 1)])
    p.save(OUT, "leg")


def arm():
    colors = {"outline": BLACK, **STEEL, "skin": [(246, 184, 130)], "skin-shadow": [(200, 145, 96)]}
    p = Piece(ROLES, SRC / "arm-413.png", (220, 40, 680, 1520), colors,
              line=0.6, faint=60, bold=1, rim=2)  # fmt: skip
    q = p.copy()
    p.erase((0, 1172), (145, 1170), (200, 1156), (268, 1141), (460, 1130), (460, 1480), (0, 1480))
    p.set(p.of("skin", "skin-shadow"), None)
    p.keep_largest()
    p.save(OUT, "arm")

    # The wrist continues behind the cuff.
    q.erase((0, 0), (460, 0), (460, 1132), (268, 1143), (200, 1158), (145, 1172), (0, 1176))
    q.fill("outline", (170, 1118), (240, 1112), (264, 1150), (146, 1184))
    q.fill("skin-shadow", (173, 1122), (238, 1116), (258, 1152), (151, 1184))
    q.keep_largest()
    q.save(OUT, "hand")


def foot():
    colors = {
        "outline": BLACK,
        "armor": [(140, 143, 147)],
        "armor-shadow": [(108, 111, 115)],
        "armor-light": [(176, 178, 182)],
        "sole": [(62, 60, 64)],
    }
    p = Piece(ROLES, SRC / "foot-412.png", (150, 130, 1070, 830), colors,
              line=0.7, turn=4, faint=120, bold=4, rim=5)  # fmt: skip
    p.save(OUT, "foot")


def hand_open():
    colors = {"outline": BLACK, "skin": [(252, 184, 118)], "skin-shadow": [(220, 150, 88)]}
    p = Piece(ROLES, SRC / "hand-open-411.png", (180, 20, 780, 1120), colors,
              line=0.5, faint=400, bold=3.5, rim=5)  # fmt: skip
    p.erase((0, 960), (600, 960), (600, 1100), (0, 1100))
    p.save(OUT, "hand-open")


def hand_hold():
    colors = {"outline": BLACK, "skin": [(232, 172, 108)], "skin-shadow": [(204, 140, 82)]}
    p = Piece(ROLES, SRC / "hand-hold-501.png", (160, 300, 760, 1080), colors,
              faint=110, bold=3, rim=5)  # fmt: skip
    # The gap at the thumb.
    p.fill("skin-shadow", (438, 520), (462, 520), (462, 590), (452, 640), (440, 600))
    p.line((432, 500), (440, 550), (434, 610), (434, 670), width=7)
    p.erase((0, 0), (600, 0), (600, 60), (0, 60))
    p.save(OUT, "hand-hold")


def hand_point():
    colors = {"outline": BLACK, "skin": [(252, 180, 110)], "skin-shadow": [(228, 148, 92)]}
    # The crop ends at the fingertip, because the renderer takes the right edge as the tip.
    p = Piece(ROLES, SRC / "hand-point-403.png", (90, 180, 1059, 695), colors, faint=110, bold=3.5, rim=5.5)
    p.erase((0, 0), (60, 0), (60, 515), (0, 515))
    p.save(OUT, "hand-point")


PIECES = [head_side, head_front, classic_side, classic_front, torso, skirt, leg, arm, foot, hand_open, hand_hold, hand_point]
for piece in PIECES:
    piece()
