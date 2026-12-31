# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Turns the generated images of the elf into flat pictures.

Usage: uv run --script prep.py <folder of the images> <folder for the pictures>
See assets/jointed-characters.md.
"""

import sys
from pathlib import Path

from scipy import ndimage

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[5] / "assets" / "tools" / "jointed"))
from flat import ZOOM, Piece, Roles, curve, disc, folders  # noqa: E402

SRC, OUT = folders()
ROLES = Roles(HERE / "roles.json")

BLACK = [(4, 2, 0), (14, 10, 10)]
HEAD = {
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


def head_side():
    p = Piece(ROLES, SRC / "heads-401.png", (0, 120, 1000, 1820), HEAD, **LINES)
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
    lock.save(OUT, "head-lock")

    p.fill("skin", (556, 620), (650, 620), (650, 860), (556, 860))
    p.fill("skin", (640, 740), (712, 780), (712, 840), (640, 800))
    p.fill("skin", (545, 560), (562, 560), (562, 700), (545, 700), only=["skin-shadow"])
    p.erase((0, 640), (150, 640), (300, 600), (430, 560), (470, 606), (512, 646), (556, 652), (590, 716), (640, 776), (708, 834),
            (780, 846), (850, 858), (850, 1700), (0, 1700))  # fmt: skip
    p.erase((0, 870), (1000, 870), (1000, 1700), (0, 1700))
    p.keep_largest()
    p.save(OUT, "head")

    neck = p.copy()
    neck.set(neck.role > -9, None)
    neck.fill("skin", (500, 640), (730, 780), (705, 880), (672, 1000), (664, 1080), (480, 1080), (480, 900))
    neck.fill("skin-shadow", (500, 600), (650, 620), (740, 780), (690, 905), (600, 860), (500, 800))
    neck.line((710, 820), (690, 900), (672, 1000), (664, 1080), width=5)
    neck.line((486, 640), (484, 900), (480, 1080), width=5)
    neck.save(OUT, "head-neck")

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
    hair.save(OUT, "head-long")


def head_front():
    p = Piece(ROLES, SRC / "heads-401.png", (1040, 120, 2048, 1820), HEAD, **LINES)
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
    lock.save(OUT, "head-front-lock")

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
    p.save(OUT, "head-front")

    neck = p.copy()
    neck.set(neck.role > -9, None)
    neck.fill("skin", (346, 760), (592, 760), (594, 1080), (344, 1080))
    neck.fill("skin-shadow", (346, 760), (592, 760), *curve([(594, 860), (540, 925), (469, 948), (398, 925), (346, 860)]))
    neck.line((346, 760), (348, 900), (344, 1080), width=5)
    neck.line((592, 760), (590, 900), (594, 1080), width=5)
    neck.save(OUT, "head-front-neck")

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
    hair.save(OUT, "head-front-long")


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


PIECES = [head_side, head_front, tunic, arm, leg, foot, hand_open, hand_hold, cloak]
for piece in PIECES:
    piece()
