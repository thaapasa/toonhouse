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
    """Gives the white hair inside a polygon the roles of the beard."""
    p.fill("beard", *points, only=["hair"])
    p.fill("beard-shadow", *points, only=["hair-shadow"])


def head_side():
    p = Piece(ROLES, SRC / "heads-401.png", (0, 0, 1010, 1280), HEAD,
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
    hat.save(OUT, "head-hat")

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
    must.save(OUT, "head-moustache")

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
    beard.save(OUT, "head-beard")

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
    p.save(OUT, "head")

    neck.set(neck.role > -9, None)
    body = [(322, 760), (322, 900), (340, 1050), (490, 1050), (540, 940), (560, 760)]
    neck.fill("skin-shadow", *body)
    neck.line(*body[:3], width=5)
    neck.line(*body[3:], width=5)
    neck.save(OUT, "head-neck")


def head_front():
    p = Piece(ROLES, SRC / "heads-401.png", (0, 0, 1020, 1280), HEAD, flip=True,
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
    hat.save(OUT, "head-front-hat")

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
    must.save(OUT, "head-front-moustache")

    beard = p.copy()
    beard.keep((284, 860), (300, 780), (330, 700), (380, 690), (430, 720), (535, 716), (640, 720), (690, 690),
               (740, 700), (770, 780), (786, 860), (840, 1000), (840, 1280), (240, 1280), (240, 1000))  # fmt: skip
    mouth = [(430, 800), (442, 773), (470, 761), (505, 757), (535, 743), (565, 757), (600, 761),
             (628, 773), (642, 800), (622, 826), (580, 828), (535, 812), (490, 828), (450, 826)]  # fmt: skip
    beard.erase(*curve(mouth))
    beard.set(beard.of("skin", "skin-shadow", "hair", "hair-shadow"), None)
    beard.fill("beard", (430, 730), (535, 716), (640, 730), (630, 770), (535, 742), (442, 770))
    beard.keep_largest()
    beard.save(OUT, "head-front-beard")

    p.fill("skin", (400, 740), (440, 706), (490, 704), (535, 726), (580, 704), (640, 706), (672, 740),
           (672, 830), (600, 880), (470, 880), (400, 830))  # fmt: skip
    neck = p.copy()
    p.erase((0, 0), (0, 540), (52, 520), (100, 486), (200, 457), (320, 439), (430, 428), (535, 425),
            (640, 428), (750, 439), (850, 452), (950, 478), (1020, 520), (1020, 0))  # fmt: skip
    p.erase((292, 910), (296, 830), (400, 830), (470, 880), (600, 880), (672, 830), (776, 830), (782, 910), (782, 1280),
            (292, 1280))  # fmt: skip
    p.erase((0, 930), (1020, 930), (1020, 1280), (0, 1280))
    p.save(OUT, "head-front")

    neck.set(neck.role > -9, None)
    body = [(410, 780), (412, 900), (404, 1120), (666, 1120), (658, 900), (660, 780)]
    neck.fill("skin-shadow", *body)
    neck.line(*body[:3], width=5)
    neck.line(*body[3:], width=5)
    neck.save(OUT, "head-front-neck")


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


PIECES = [head_side, head_front, torso, skirt, pouch, leg, arm, hand_open, hand_hold, foot]
for piece in PIECES:
    piece()
