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


def head_side():
    p = Piece(ROLES, SRC / "heads-413.png", (80, 0, 1000, 1280), HEAD,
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
    p.save(OUT, "head")
    neck.keep((302, 870), (340, 780), (430, 720), (600, 900), (605, 940), (560, 990), (562, 1062), (580, 1130), (560, 1130),
              (215, 1056), (230, 1010), (290, 920))  # fmt: skip
    neck.fill("skin-shadow", (302, 700), (640, 700), (600, 960), (520, 1000), (400, 940), (296, 930),
              only=["skin", "hair", "hair-shadow"], smooth=True)  # fmt: skip
    neck.erase((0, 890), (318, 890), (318, 1000), (330, 1300), (0, 1300))
    neck.erase((0, 1090), (430, 1100), (520, 1060), (590, 1000), (700, 1000), (700, 1300), (0, 1300))
    neck.line((302, 890), (318, 960), (326, 1090), width=5)
    neck.keep_largest()
    neck.save(OUT, "head-neck")


def head_front():
    p = Piece(ROLES, SRC / "heads-413.png", (1020, 0, 2048, 1280), HEAD,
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
    p.save(OUT, "head-front")
    neck = p.copy()
    neck.set(neck.role > -9, None)
    body = [(334, 850), (336, 960), (326, 1130), (614, 1130), (604, 960), (606, 850)]
    neck.fill("skin-shadow", *body)
    neck.line(*body[:3], width=5)
    neck.line(*body[3:], width=5)
    neck.save(OUT, "head-front-neck")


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


PIECES = [head_side, head_front, torso, arm, hand_open, hand_hold, leg, foot, cloak]
for piece in PIECES:
    piece()
