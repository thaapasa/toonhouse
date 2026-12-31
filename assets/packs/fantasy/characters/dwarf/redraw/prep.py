# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Turns the generated images of the dwarf into flat pictures.

Usage: uv run --script prep.py <folder of the images> <folder for the pictures>
See assets/jointed-characters.md.
"""

import io
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[5] / "assets" / "tools" / "jointed"))
from flat import ZOOM, Piece, Roles, drop_small, folders  # noqa: E402

SRC, OUT = folders()
ROLES = Roles(HERE / "roles.json")

BLACK = [(4, 2, 0), (14, 10, 10)]
HEAD = {
    "outline": BLACK,
    "skin": [(245, 181, 126), (250, 250, 246)],
    "skin-shadow": [(222, 152, 98)],
    "hair": [(184, 94, 10)],
    "hair-shadow": [(158, 78, 6)],
    "helmet": [(130, 128, 125)],
    "helmet-shadow": [(103, 102, 100)],
}
MOUSTACHE = {
    "outline": BLACK,
    "beard": [(184, 94, 10), (245, 181, 126)],
    "beard-shadow": [(158, 78, 6)],
}
BEARD = {
    "outline": BLACK,
    "beard": [(212, 78, 8)],
    "beard-shadow": [(184, 66, 2)],
    "tunic": [(6, 125, 70)],
}
MAIL = {
    "outline": BLACK,
    "mail": [(146, 146, 146), (125, 125, 125)],
    "mail-shadow": [(106, 107, 109)],
}
BELT = {"belt": [(93, 58, 36)], "belt-shadow": [(70, 44, 28)]}
# The beard is longer than the images of the head.
SIZE = (1024, 1660)


def placed(name, crop, scale, at, size, turn=0):
    """A part of an image, stretched, on an empty canvas."""
    image = Image.open(SRC / name).convert("RGBA")
    if turn:
        image = image.rotate(turn, Image.BICUBIC)
    image = image.crop(crop)
    image = image.resize((round(image.width * scale[0]), round(image.height * scale[1])), Image.LANCZOS)
    canvas = Image.new("RGBA", size)
    canvas.paste(image, at)
    data = io.BytesIO()
    canvas.save(data, "PNG")
    data.seek(0)
    return data


def rivets(p, *points):
    for x, y in points:
        p.fill("outline", *oval(x, y, 15, 15), smooth=True)
        p.fill("helmet-light", *oval(x, y, 11, 11), smooth=True)


def clean(p, area, role, size=120):
    """Paints over the short lines in an area."""
    lines = p.of("outline")
    p.set(lines & ~drop_small(lines, size * ZOOM**2) & p.mask(*area), role)


def only_large(p, *roles, size=1500):
    """Erases the slivers of a fill outside the line around it."""
    fill = p.of(*roles)
    p.set(fill & ~drop_small(fill, size * ZOOM**2), None)
    p.keep_largest()


def head_side():
    def piece(colors):
        return Piece(ROLES, SRC / "heads-401.png", (0, 0, *SIZE), colors,
                     line=0.62, faint=90, bold=2, rim=4)  # fmt: skip

    p = piece(HEAD)
    # The eye, the brow and the wrinkles. The renderer draws the face.
    p.fill("skin", (555, 385), (590, 352), (640, 330), (700, 317), (748, 322), (762, 345), (764, 392),
           (744, 410), (735, 440), (712, 490), (640, 495), (555, 495))  # fmt: skip
    # The beard and the moustache are layers. Behind them is the skin.
    chin = [(400, 612), (440, 560), (500, 540), (540, 590), (590, 640), (640, 578), (700, 560),
            (762, 574), (800, 584), (800, 700), (780, 830), (600, 880), (400, 900), (370, 780),
            (372, 660)]  # fmt: skip
    p.fill("skin", *chin)
    p.fill("hair", (430, 560), (450, 520), (520, 520), (548, 590), (560, 640), (470, 640))
    p.set(p.of("hair", "hair-shadow") & p.mask((640, 540), (900, 540), (900, 900), (300, 920), (370, 680),
          (640, 680)), "skin")  # fmt: skip
    clean(p, [(560, 310), (770, 300), (770, 420), (740, 500), (560, 520)], "skin")
    p.fill("skin-shadow", (372, 660), (400, 612), (450, 640), (470, 760), (470, 890), (400, 900))
    p.erase((804, 580), (1024, 580), (1024, 1660), (0, 1660), (0, 910), (400, 908), (600, 884), (784, 834),
            (804, 700))  # fmt: skip
    p.fill("helmet-light", (292, 190), (340, 150), (325, 195), (290, 260), (274, 340), (262, 330),
           (264, 260), only=["helmet"], smooth=True)  # fmt: skip
    rivets(p, (252, 438), (388, 366), (540, 312), (690, 280))
    neck = p.copy()
    p.erase((0, 690), (230, 690), (300, 668), (352, 640), (430, 700), (600, 800), (790, 838), (790, 1000),
            (0, 1000))  # fmt: skip
    p.save(OUT, "head")
    neck.keep((120, 640), (520, 620), (640, 800), (640, 1000), (240, 1000), (175, 800), (120, 760))
    neck.fill("skin-shadow", (350, 610), (520, 600), (660, 800), (660, 1010), (430, 1010), (410, 890),
              (372, 850), (346, 740))  # fmt: skip
    neck.save(OUT, "head-neck")

    m = piece(MOUSTACHE)
    m.keep((566, 700), (578, 655), (604, 622), (650, 578), (708, 551), (760, 560), (800, 574), (836, 596),
           (852, 645), (834, 728), (822, 728), (806, 690), (795, 652), (778, 652), (732, 692), (680, 712),
           (622, 748), (600, 790), (590, 785), (574, 748))  # fmt: skip
    only_large(m, "beard", "beard-shadow")
    m.save(OUT, "head-moustache")

    b = Piece(ROLES, placed("beard-401.png", (250, 80, 850, 1230), (1.15, 1.03), (282, 390), SIZE), (0, 0, *SIZE), BEARD,
              line=0.62, faint=130, bold=2, rim=3.5)  # fmt: skip
    plain_beard(b, [(540, 660), (560, 640), (640, 690), (700, 690), (780, 610), (900, 610), (900, 745),
                    (832, 745), (822, 742), (800, 742), (700, 765), (600, 750)])  # fmt: skip
    b.erase((0, 0), (1024, 0), (1024, 500), (700, 640), (640, 690), (560, 640), (500, 548), (0, 548))
    b.erase((826, 560), (1024, 560), (1024, 750), (828, 750))
    b.line((824, 728), (825, 752), (829, 780), width=6)
    b.line((500, 548), (530, 594), (562, 636), (600, 672), width=4)
    b.save(OUT, "head-beard")


def head_front():
    def piece(colors):
        return Piece(ROLES, SRC / "heads-401.png", (1024, 0, 1024 + SIZE[0], SIZE[1]), colors,
                     line=0.62, faint=90, bold=2, rim=4)  # fmt: skip

    p = piece(HEAD)
    p.fill("skin", (266, 412), (300, 376), (350, 357), (420, 345), (488, 341), (560, 345), (630, 357),
           (682, 376), (712, 412), (712, 526), (590, 522), (400, 522), (266, 526))  # fmt: skip
    face = [(238, 585), (256, 600), (262, 650), (330, 604), (400, 594), (440, 604), (488, 632), (536, 604),
            (580, 594), (640, 604), (702, 650), (712, 600), (740, 585), (742, 720), (680, 860), (488, 930),
            (300, 860), (236, 720)]  # fmt: skip
    p.fill("skin", *face)
    p.set(p.of("hair", "hair-shadow") & p.mask((262, 560), (714, 560), (742, 640), (700, 940), (280, 940),
          (236, 640)), "skin")  # fmt: skip
    clean(p, [(272, 340), (704, 340), (712, 530), (268, 530)], "skin")
    p.erase((0, 585), (184, 585), (196, 578), (238, 640), (238, 720), (300, 864), (488, 934), (680, 864),
            (742, 720), (742, 640), (786, 578), (796, 585), (1024, 585), (1024, 1660), (0, 1660))  # fmt: skip
    p.fill("helmet-light", (322, 170), (372, 138), (350, 178), (314, 236), (296, 300), (282, 300),
           (292, 236), only=["helmet"], smooth=True)  # fmt: skip
    rivets(p, (238, 372), (352, 311), (488, 296), (626, 311), (742, 372))
    p.save(OUT, "head-front")

    # The image has no neck in the front view.
    p.set(p.role > -9, None)
    p.fill("outline", (290, 700), (690, 700), (700, 990), (280, 990))
    p.fill("skin-shadow", (296, 700), (684, 700), (694, 990), (286, 990))
    p.save(OUT, "head-front-neck")

    m = piece(MOUSTACHE)
    m.keep((244, 742), (256, 664), (300, 624), (370, 584), (412, 583), (432, 598), (460, 616), (488, 624), (516, 616),
           (543, 598), (562, 583), (604, 584), (664, 622), (704, 660), (714, 742), (700, 810), (694, 806), (670, 742),
           (600, 730), (540, 694), (486, 648), (432, 696), (372, 734), (290, 742), (262, 806), (254, 808))  # fmt: skip
    only_large(m, "beard", "beard-shadow")
    m.save(OUT, "head-front-moustache")

    b = Piece(ROLES, placed("beard-401.png", (1050, 100, 1870, 1260), (1.2, 1.03), (-10, 385), SIZE), (0, 0, *SIZE), BEARD,
              line=0.62, faint=220, bold=2, rim=3.5)  # fmt: skip
    plain_beard(b, [(238, 648), (300, 668), (350, 640), (430, 600), (560, 600), (640, 650), (700, 668),
                    (748, 645), (738, 690), (700, 725), (560, 728), (420, 728), (290, 722)])  # fmt: skip
    clean(b, [(244, 620), (330, 620), (330, 690), (244, 690)], "beard")
    clean(b, [(650, 620), (738, 620), (738, 690), (650, 690)], "beard")
    b.erase((0, 0), (1024, 0), (1024, 535), (712, 535), (680, 600), (630, 640), (340, 640), (300, 600),
            (272, 535), (0, 535))  # fmt: skip
    b.line((270, 535), (282, 575), (300, 604), (344, 642), width=4)
    b.line((714, 535), (702, 575), (682, 604), (632, 642), width=4)
    b.save(OUT, "head-front-beard")


def plain_beard(p, moustache):
    """Paints over the moustache of the beard image and the hole in its place."""
    p.fill("beard", *moustache)


def torso():
    colors = {
        **MAIL,
        **BELT,
        "tunic": [(86, 118, 60)],
        "tunic-shadow": [(66, 90, 42)],
    }
    p = Piece(ROLES, SRC / "torso-412.png", (200, 40, 1200, 1560), colors,
              line=0.66, turn=7, faint=120, bold=2.5, rim=4.5)  # fmt: skip
    p.set(p.of("tunic", "tunic-shadow") & ~p.mask((60, 40), (640, 40), (640, 300), (60, 300)), "mail")
    # The skirt of the mail shirt is a piece of its own.
    p.erase((0, 1068), (148, 1068), (300, 1098), (500, 1118), (712, 1130), (716, 1142), (820, 1142),
            (838, 1116), (1000, 1100), (1000, 1520), (0, 1520))  # fmt: skip
    # The buckle is as gray as the mail.
    p.set(p.mask((716, 1022), (828, 1022), (828, 1140), (716, 1140)) & p.of("mail", "mail-shadow"), "buckle")
    p.line((150, 1062), (200, 1080), (300, 1097), (500, 1117), (708, 1129), width=5)
    p.fill("mail", (520, 570), (560, 500), (660, 470), (660, 500), (560, 590))
    p.fill("mail", (240, 625), (420, 590), (420, 640), (240, 665))
    # A smooth round belly.
    p.fill("mail", (640, 330), (688, 388), (736, 446), (774, 500), (794, 548), (690, 560), (660, 440))
    p.line((640, 320), (690, 384), (738, 446), (776, 500), (800, 548), width=5)
    # The seam and the folds around the armhole show beside the arm.
    p.fill("mail", *oval(272, 432, 192, 226), only=["outline", "mail-shadow"], smooth=True)
    p.shade_back("mail", "mail-shadow", [(210, 10), (420, 30), (760, 26), (940, 34)], 210, 950)
    rings(p, [(480, 420), (600, 520), (500, 640), (700, 660), (400, 760), (620, 800), (800, 800),
              (260, 860), (480, 900), (720, 920)])  # fmt: skip
    p.save(OUT, "torso")
    # The inside of the collar, behind the neck.
    p.set(p.role > -9, None)
    inside = [(152, 96), (240, 62), (340, 66), (450, 104), (540, 160), (596, 240), (480, 260), (240, 180)]
    p.fill("tunic-shadow", *inside, smooth=True)
    p.line(*inside[:6], width=5)
    p.save(OUT, "torso-collar")


def rings(p, places):
    """A few marks of three rings each, for the chain mail."""
    for x, y in places:
        for k in range(3):
            a = x + 26 * k
            p.line((a, y), (a + 5, y + 11), (a + 13, y + 14), (a + 21, y + 11), (a + 26, y), width=5,
                   role="mail-shadow", over=["mail"])  # fmt: skip


def skirt():
    # The torso image shows the skirt too short, so it is stretched.
    data = placed("torso-412.png", (200, 920, 1200, 1530), (1, 1.5), (0, 0), (1000, 900), turn=7)
    p = Piece(ROLES, data, (0, 0, 1000, 900), {**MAIL, **BELT}, line=0.66, faint=120, bold=2, rim=4)
    # The belt and the mail above it are a part of the torso.
    p.fill("mail", (150, 0), (840, 0), (842, 402), (500, 372), (150, 312))
    p.set(p.of("belt", "belt-shadow"), "mail")
    p.erase((0, 0), (1000, 0), (1000, 80), (0, 80))
    p.erase((0, 0), (250, 0), (240, 90), (200, 180), (152, 290), (0, 290))
    p.erase((1000, 0), (740, 0), (750, 90), (800, 200), (838, 360), (1000, 360))
    p.line((238, 80), (200, 180), (152, 290), (146, 340), width=5)
    p.line((752, 80), (800, 200), (838, 350), (846, 430), width=5)
    # A level hem, with the edge of the green tunic below the mail.
    p.fill("mail", (400, 500), (850, 500), (866, 790), (500, 830), (180, 800))
    p.fill("mail-shadow", (148, 500), (178, 500), (204, 830), (142, 830))
    p.line((851, 480), (860, 620), (868, 800), width=5)
    p.line((138, 500), (142, 640), (146, 810), width=5)
    hem = [(120, 700), (146, 706), (300, 726), (500, 734), (700, 728), (864, 708), (900, 704)]
    end = [(120, 782), (150, 788), (300, 808), (500, 816), (700, 810), (866, 790), (900, 786)]
    band = [*hem, *end[::-1]]
    p.fill("tunic", *band, only=["mail"])
    p.fill("tunic-shadow", *band, only=["mail-shadow"])
    p.erase(*end, (1000, 780), (1000, 900), (0, 900), (0, 780))
    p.erase((872, 480), (1000, 480), (1000, 900), (874, 900))
    p.line(*hem[1:-1], width=5)
    p.line(*end[1:-1], width=5)
    p.fill("mail", (400, 320), (832, 380), (838, 540), (400, 540), only=["outline"])
    rings(p, [(300, 420), (560, 470), (740, 560), (260, 580), (460, 620), (660, 660)])
    p.save(OUT, "skirt")


def leg_and_foot():
    colors = {
        "outline": BLACK,
        "trousers": [(134, 98, 0)],
        "trousers-shadow": [(112, 78, 2)],
        "boot": [(102, 60, 16)],
        "boot-shadow": [(76, 46, 12)],
    }
    p = Piece(ROLES, SRC / "leg-412.png", (200, 60, 1010, 1500), colors,
              line=0.6, faint=120, bold=2.5, rim=4.5)  # fmt: skip
    p.set(p.of("boot", "boot-shadow") & p.mask((0, 0), (810, 0), (810, 830), (0, 830)), "trousers-shadow")
    p.set(p.of("trousers", "trousers-shadow") & p.mask((0, 875), (810, 875), (810, 1440), (0, 1440)), "boot")
    f = p.copy()
    p.erase((0, 0), (810, 0), (810, 100), (0, 100))
    p.erase((0, 1196), (180, 1196), (360, 1222), (540, 1180), (560, 1166), (810, 1160), (810, 1440), (0, 1440))
    p.squeeze([(100, 0.78), (640, 1)])
    p.save(OUT, "leg")

    # The ankle is a half circle around the joint, inside the boot leg.
    f.erase((0, 0), (810, 0), (810, 1165), (562, 1165), (530, 1120), (450, 1060), (360, 1040), (270, 1060),
            (200, 1120), (176, 1180), (0, 1180))  # fmt: skip
    f.fill("sole", (150, 1346), (300, 1354), (420, 1364), (560, 1382), (700, 1366), (775, 1334), (800, 1340),
           (800, 1440), (100, 1440), (150, 1340), only=["boot", "boot-shadow"])  # fmt: skip
    f.line((166, 1340), (240, 1352), (350, 1352), (460, 1370), (580, 1382), (690, 1370), (766, 1336), width=4)
    f.save(OUT, "foot")


def arm():
    colors = {
        **MAIL,
        "tunic": [(68, 126, 42)],
        "tunic-shadow": [(48, 90, 28)],
        "glove": [(98, 63, 25)],
        "glove-shadow": [(74, 46, 16)],
    }
    p = Piece(ROLES, SRC / "arm-412.png", (100, 40, 660, 1580), colors,
              line=0.6, faint=120, bold=2, rim=4)  # fmt: skip
    q = p.copy()
    p.erase((0, 1140), (120, 1140), (240, 1152), (400, 1132), (560, 1130), (560, 1540), (0, 1540))
    p.shade_back("mail", "mail-shadow", [(80, 10), (200, 40), (540, 46)], 80, 545)
    p.shade_back("tunic", "tunic-shadow", [(560, 40), (700, 50), (890, 40)], 575, 890)
    p.shade_back("glove", "glove-shadow", [(930, 30), (1130, 40)], 940, 1130)
    # The arm and the hand meet without a line.
    p.fill("glove", (130, 1112), (374, 1112), (374, 1140), (240, 1152), (130, 1140), only=["outline"])
    rings(p, [(170, 170), (270, 290), (180, 400), (280, 470)])
    p.save(OUT, "arm")

    # The wrist continues inside the cuff.
    q.erase((0, 0), (560, 0), (560, 1120), (384, 1120), (350, 1070), (180, 1070), (134, 1130), (0, 1130))
    q.save(OUT, "hand")


def oval(x, y, rx, ry):
    d = 0.7071
    return [(x + a * rx, y + b * ry) for a, b in
            [(1, 0), (d, d), (0, 1), (-d, d), (-1, 0), (-d, -d), (0, -1), (d, -d)]]  # fmt: skip


def hand_open():
    colors = {"outline": BLACK, "glove": [(138, 76, 32)], "glove-shadow": [(98, 52, 20)]}
    p = Piece(ROLES, SRC / "hand-open-411.png", (40, 10, 830, 1110), colors,
              line=0.55, faint=500, bold=4, rim=6)  # fmt: skip
    p.erase((0, 985), (790, 985), (790, 1100), (0, 1100))
    p.save(OUT, "hand-open")


def hand_hold():
    colors = {
        "outline": BLACK,
        "glove": [(126, 80, 26)],
        "glove-shadow": [(98, 58, 18)],
        "skin": [(176, 120, 70)],
    }
    p = Piece(ROLES, SRC / "hand-hold-501.png", (130, 380, 780, 1070), colors,
              line=0.55, faint=260, bold=4, rim=6)  # fmt: skip
    p.erase((0, 0), (650, 0), (650, 96), (0, 96))
    p.set(p.of("skin"), "glove")
    p.save(OUT, "hand-hold")


PIECES = [head_side, head_front, torso, skirt, leg_and_foot, arm, hand_open, hand_hold]
for piece in PIECES:
    piece()
