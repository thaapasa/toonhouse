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

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[5] / "assets" / "tools" / "jointed"))
from flat import ZOOM, Piece, Roles, biggest, curve, disc, drop_small, folders  # noqa: E402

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


def classic_side():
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
    helmet(p.copy(), 20, "head-helmeted-helmet")
    neck = p.copy()
    p.erase((0, 690), (230, 690), (300, 668), (352, 640), (430, 700), (600, 800), (790, 838), (790, 1000),
            (0, 1000))  # fmt: skip
    p.save(OUT, "head-classic")
    neck.keep((120, 640), (520, 620), (640, 800), (640, 1000), (240, 1000), (175, 800), (120, 760))
    neck.fill("skin-shadow", (350, 610), (520, 600), (660, 800), (660, 1010), (430, 1010), (410, 890),
              (372, 850), (346, 740))  # fmt: skip
    neck.save(OUT, "head-classic-neck")

    m = piece(MOUSTACHE)
    m.keep((566, 700), (578, 655), (604, 622), (650, 578), (708, 551), (760, 560), (800, 574), (836, 596),
           (852, 645), (834, 728), (822, 728), (806, 690), (795, 652), (778, 652), (732, 692), (680, 712),
           (622, 748), (600, 790), (590, 785), (574, 748))  # fmt: skip
    only_large(m, "beard", "beard-shadow")
    m.save(OUT, "head-classic-moustache")

    b = Piece(ROLES, placed("beard-401.png", (250, 80, 850, 1230), (1.15, 1.03), (282, 390), SIZE), (0, 0, *SIZE), BEARD,
              line=0.62, faint=130, bold=2, rim=3.5)  # fmt: skip
    plain_beard(b, [(540, 660), (560, 640), (640, 690), (700, 690), (780, 610), (900, 610), (900, 745),
                    (832, 745), (822, 742), (800, 742), (700, 765), (600, 750)])  # fmt: skip
    b.erase((0, 0), (1024, 0), (1024, 500), (700, 640), (640, 690), (560, 640), (500, 548), (0, 548))
    b.erase((826, 560), (1024, 560), (1024, 750), (828, 750))
    b.line((824, 728), (825, 752), (829, 780), width=6)
    b.line((500, 548), (530, 594), (562, 636), (600, 672), width=4)
    b.save(OUT, "head-classic-beard")


def classic_front():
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
    helmet(p.copy(), 20, "head-helmeted-front-helmet")
    p.save(OUT, "head-classic-front")

    # The image has no neck in the front view.
    p.set(p.role > -9, None)
    p.fill("outline", (290, 700), (690, 700), (700, 990), (280, 990))
    p.fill("skin-shadow", (296, 700), (684, 700), (694, 990), (286, 990))
    p.save(OUT, "head-classic-front-neck")

    m = piece(MOUSTACHE)
    m.keep((244, 742), (256, 664), (300, 624), (370, 584), (412, 583), (432, 598), (460, 616), (488, 624), (516, 616),
           (543, 598), (562, 583), (604, 584), (664, 622), (704, 660), (714, 742), (700, 810), (694, 806), (670, 742),
           (600, 730), (540, 694), (486, 648), (432, 696), (372, 734), (290, 742), (262, 806), (254, 808))  # fmt: skip
    only_large(m, "beard", "beard-shadow")
    m.save(OUT, "head-classic-front-moustache")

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
    b.save(OUT, "head-classic-front-beard")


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
    p.fill("mail", (640, 330), (688, 388), (736, 446), (770, 490), (788, 522), (803, 554), (790, 566), (690, 560), (660, 440))
    p.line((640, 320), (690, 384), (738, 446), (770, 490), (790, 525), (806, 558), (820, 580), width=5)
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


def hand_point():
    colors = {"outline": BLACK, "glove": [(148, 100, 44)], "glove-shadow": [(120, 78, 26)]}
    # The crop ends at the fingertip, because the renderer takes the right edge as the tip.
    p = Piece(ROLES, SRC / "hand-point-504.png", (90, 220, 1103, 760), colors, line=0.55, faint=260, bold=5.5, rim=7.5)
    p.erase((0, 0), (125, 0), (125, 540), (0, 540))
    # A wider wrist, to fit the arm. `squeeze` works along y, and the hand lies along x.
    p.role = p.role.T.copy()
    p.squeeze([(125, 1.12), (200, 1.26), (330, 1.08), (450, 1)])
    p.role = p.role.T.copy()
    p.save(OUT, "hand-point")


def enlarged(left):
    """A view of the new head. Another size of the image would be another drawing."""
    image = Image.open(SRC / "heads-711.png").convert("RGBA")
    image = image.resize((round(image.width * 1.6), round(image.height * 1.6)), Image.LANCZOS)
    data = io.BytesIO()
    image.save(data, "PNG")
    data.seek(0)
    colors = {"outline": BLACK, "skin": [(235, 175, 118)], "hair": [(141, 77, 22)]}
    return Piece(ROLES, data, (left, 0, left + 1024, 1280), colors,
                 line=0.55, faint=200, bold=2, rim=4)  # fmt: skip


def strand(p, *points, width=5):
    """A strand of hair that gets thinner towards its end."""
    path = curve(points)
    n = len(path) - 1
    for i in range(0, n, 4):
        p.line(path[i], path[min(i + 4, n)], width=max(1, width * (1 - i / n)))


def zigzag(p, *points, width=4):
    for a, b in zip(points, points[1:]):
        p.line(a, b, width=width)


def mirror(points):
    """The same points on the other side of the front view."""
    return [(976 - x, y) for x, y in points]


def beard_of(p, *points):
    """Gives the hair inside a polygon the role of the beard."""
    p.fill("beard", *points, only=["hair", "hair-shadow"])


def drawn(p, edge, role, *lines):
    """Empties the piece and draws one smooth shape in it, with these lines."""
    p.set(p.role > -9, None)
    p.fill(role, *curve([*edge, edge[0]]))
    for points in lines:
        p.line(*points, width=5)


def helmet(p, up, name):
    """The helmet of the first head, as a layer that goes `up` by some pixels."""
    iron = ndimage.binary_fill_holes(p.of("helmet", "helmet-shadow", "helmet-light"))
    iron = biggest(ndimage.binary_closing(iron, disc(5 * ZOOM)))
    edge = ndimage.binary_dilation(iron, disc(5 * ZOOM)) & ~iron
    p.set(~iron & ~edge, None)
    p.set(edge, "outline")
    p.set(iron & p.of("skin", "skin-shadow", "hair", "hair-shadow"), "helmet-shadow")
    p.role = np.roll(p.role, -up * ZOOM, axis=0)[: 1280 * ZOOM]
    p.save(OUT, name)


def head_side():
    p = enlarged(0)
    # The loose locks and the broken lines at the top.
    p.erase((590, 30), (700, 30), (700, 84), (660, 68), (620, 64), (575, 70), (540, 74), (540, 50))
    p.erase((700, 60), (900, 60), (900, 290), (748, 262), (742, 244), (754, 215), (760, 180), (762, 150), (750, 120), (725, 95))
    top = [(535, 79), (575, 73), (620, 67), (660, 71), (700, 86), (728, 102), (748, 126), (757, 152), (755, 182), (748, 212), (736, 238)]
    p.fill("hair", *top, (700, 200), (700, 120), (540, 100))
    p.line(*top, width=5)
    hair = [(205, 210), (350, 135), (560, 88), (670, 84), (725, 115), (742, 155), (735, 200), (715, 212), (690, 195), (660, 175), (620, 180),
            (585, 205), (545, 235), (525, 300), (522, 420), (510, 520), (470, 540), (470, 480), (440, 420), (380, 395), (330, 410),
            (295, 480), (300, 560), (335, 600), (330, 660), (300, 650), (250, 660), (230, 690), (160, 680), (130, 690), (125, 600), (150, 560), (165, 500),
            (150, 430), (160, 360), (200, 290)]  # fmt: skip
    p.fill("hair", *hair, only=["outline", "skin"])
    # The eye, the brow and the wrinkles. The renderer draws the face.
    p.fill("skin", (560, 300), (640, 300), (740, 300), (768, 340), (752, 380), (744, 410), (750, 470), (704, 480), (700, 560), (640, 590),
           (600, 560), (545, 520), (545, 400))  # fmt: skip
    p.fill("skin", (690, 480), (712, 480), (712, 530), (722, 541), (690, 570))
    hairline = [(704, 220), (672, 205), (640, 201), (608, 206), (592, 235), (574, 262), (552, 282), (532, 290), (548, 266), (562, 236), (574, 205), (600, 172), (640, 152), (676, 158)]
    p.fill("skin", (540, 285), (556, 232), (566, 240), (560, 275), (552, 300), (540, 300))
    p.fill("hair", *curve(hairline[3:12]), (640, 170), (610, 195))
    p.line(*hairline, width=5)
    temple = [(545, 268), (537, 300), (541, 335), (531, 375), (521, 415), (518, 455), (524, 495)]
    p.fill("hair", *curve(temple), (480, 520), (480, 268), only=["skin", "outline"])
    p.fill("skin", *curve(temple), (580, 495), (580, 300), (548, 290), only=["hair"])
    p.line(*temple, width=5)
    strand(p, (196, 262), (250, 205), (330, 165))
    strand(p, (530, 262), (460, 290), (380, 300))
    strand(p, (510, 395), (440, 385), (370, 372), (320, 382))
    strand(p, (300, 420), (255, 455), (225, 500))
    strand(p, (290, 570), (262, 600), (252, 640))
    strand(p, (200, 590), (172, 630), (170, 672), (184, 704))
    strand(p, (722, 120), (733, 160), (722, 200))
    # The lower edge of the hair at the neck.
    nape = [(352, 592), (346, 625), (330, 648), (306, 662), (312, 680), (280, 690), (250, 684), (246, 706), (215, 720), (185, 712)]
    p.fill("skin", *nape, (200, 760), (400, 760), (400, 600))
    p.fill("hair", *nape, (180, 690), (250, 640), (330, 600), only=["skin", "outline"])
    p.line(*nape, width=5)
    shade = curve([(110, 650), (160, 668), (230, 650), (290, 605), (330, 545)])
    p.fill("hair-shadow", *shade, (360, 590), (340, 660), (200, 730), (110, 730), only=["hair"])
    p.fill("skin-shadow", (376, 480), (400, 478), (410, 490), (402, 510), (412, 540), (390, 535), (372, 520), only=["skin"])

    p.line((450, 478), (456, 508), (453, 542), (442, 570), width=5)

    head = p.copy()
    beard_of(p, (440, 556), (458, 536), (470, 566), (484, 532), (498, 566), (512, 526), (530, 500), (700, 540), (1024, 540), (1024, 1280), (340, 1280), (340, 690))
    clear = [(440, 590), (480, 560), (540, 560), (600, 600), (700, 660), (716, 700), (800, 680), (850, 700), (885, 760), (880, 830), (800, 820),
             (770, 860), (800, 920), (815, 1000), (815, 1080), (760, 1080), (680, 1040), (620, 1005), (575, 985), (545, 965), (510, 900), (470, 850), (420, 780), (405, 700)]  # fmt: skip
    p.fill("beard", *clear, only=["outline", "skin"])
    back = [(446, 566), (424, 612), (400, 655), (388, 700), (392, 742), (404, 774), (414, 818), (436, 850), (466, 874), (490, 896)]
    p.fill("beard", *curve(back), (520, 860), (480, 566), only=["outline", "skin", "hair"])
    p.erase(*curve(back), (490, 960), (300, 960), (300, 540), (446, 540))
    p.line(*back, (498, 925), width=5)
    front = [(802, 652), (822, 668), (850, 684), (874, 708), (890, 745), (898, 790)]
    p.fill("beard", *curve(front), (840, 790), (760, 700), (780, 660), only=["outline", "skin"])
    p.erase(*curve(front), (960, 790), (960, 600), (802, 600))
    p.line(*front, width=5)
    # The braid, with its band and its tip.
    p.fill("beard", (745, 760), (880, 810), (880, 850), (862, 880), (800, 850), only=["outline"])
    p.line((742, 742), (754, 785), (786, 825), (830, 848), (872, 880), width=5)
    p.fill("beard", (868, 790), (892, 800), (890, 850), (874, 880), (858, 866), only=["outline"])
    p.line((898, 790), (893, 830), (880, 865), width=5)
    p.fill("tunic", (846, 980), (912, 975), (912, 1018), (846, 1022), only=["beard", "hair"])
    p.fill("beard", (838, 1060), (846, 1130), (836, 1158), (870, 1185), (894, 1140), (918, 1100), (926, 1060), (900, 1030))
    tip = [(912, 1016), (928, 1046), (930, 1076), (918, 1108), (898, 1134), (888, 1160), (870, 1188)]
    p.erase(*curve(tip), (870, 1260), (1000, 1260), (1000, 1016))
    p.erase((870, 1188), (838, 1166), (806, 1142), (790, 1260), (870, 1260))
    p.line(*tip, width=5)
    p.line((870, 1188), (838, 1164), (800, 1136), (760, 1112), width=5)
    p.line((846, 1018), (832, 1055), (834, 1100), (850, 1145), width=5)
    strand(p, (890, 1040), (894, 1080), (880, 1120))
    cheek = [(521, 480), (536, 528), (543, 515), (557, 553), (567, 540), (585, 577), (596, 563), (613, 595), (624, 582), (642, 608)]
    p.fill("beard", *cheek, (650, 640), (540, 600), (505, 540), only=["outline", "skin", "hair"])
    strand(p, (560, 700), (540, 760), (546, 830), (580, 900))
    strand(p, (690, 760), (676, 850), (700, 950), (750, 1030))
    strand(p, (620, 850), (616, 910), (650, 980))
    strand(p, (470, 640), (452, 700), (460, 760))
    shade = curve([(390, 660), (420, 720), (450, 790), (505, 860), (590, 940), (690, 1015), (780, 1065), (838, 1110)])
    p.fill("beard-shadow", *shade, (850, 1200), (600, 1060), (380, 900), only=["beard"])
    p.fill("beard-shadow", *curve([(590, 630), (640, 660), (690, 668), (712, 664), (712, 690), (670, 696), (620, 676), (590, 630)]), only=["beard"])
    # The hole for the mouth, where the skin of the head shows.
    tufts = [(706, 640), (716, 676), (728, 668), (740, 696), (752, 678), (766, 696), (776, 664), (806, 655)]
    zigzag(p, *tufts[:-1])
    p.erase(*tufts, (812, 600), (706, 600))
    p.erase(*cheek, (700, 600), (806, 640), (1024, 640), (1024, 0), (0, 0), (0, 560), (436, 560), (458, 536), (470, 566), (484, 532), (498, 566), (512, 526))
    zigzag(p, *cheek)
    p.set(p.of("skin", "skin-shadow", "hair", "hair-shadow"), None)
    p.keep_largest()
    p.save(OUT, "head-beard")

    p = head.copy()
    top = [(586, 606), (604, 618), (630, 612), (656, 588), (688, 566), (725, 551), (762, 548), (800, 555), (826, 562), (842, 578), (848, 606), (840, 632)]
    low = [(824, 634), (808, 624), (788, 618), (764, 628), (735, 646), (700, 657), (660, 659), (622, 646), (598, 628)]
    drawn(p, top + low, "beard", top, [top[-1], *low, top[0]])
    strand(p, (806, 568), (776, 592), (738, 616), (700, 626))
    strand(p, (822, 580), (828, 604), (820, 622), width=4)
    p.fill("beard-shadow", (600, 622), (660, 640), (720, 632), (790, 602), (840, 618), (840, 640), (790, 640), (700, 670), (600, 650), only=["beard"])
    p.save(OUT, "head-moustache")

    p = head
    # Behind the beard is the skin of the chin.
    p.fill("skin", (528, 500), (560, 540), (640, 580), (700, 556), (760, 548), (804, 556), (806, 700), (770, 790), (620, 820), (480, 740),
           (400, 740), (400, 690), (430, 610), (452, 580), (500, 600), (516, 560))  # fmt: skip
    p.fill("hair", (452, 530), (522, 500), (560, 560), (540, 620), (446, 620), (440, 580), only=["skin", "outline"])
    p.erase((808, 556), (1024, 500), (1024, 1280), (0, 1280), (0, 735), (210, 735), (262, 700), (400, 700), (480, 740), (620, 820), (770, 790), (806, 700))
    p.fill("skin", (730, 548), (765, 534), (830, 552), (800, 600), (720, 600), only=["hair"])
    p.fill("skin", (384, 612), (432, 600), (432, 700), (384, 700))
    p.erase((802, 562), (860, 562), (860, 800), (790, 800), (800, 690))
    p.line((804, 552), (801, 590), (796, 612), (806, 628), (803, 652), (796, 668), (803, 690), (790, 740), width=5)
    p.fill("skin-shadow", *curve([(350, 594), (366, 630), (372, 670), (370, 720)]), (440, 720), (440, 590), (420, 604), only=["skin"])
    # The collar starts here.
    p.fill(None, (100, 702), (262, 702), (262, 760), (100, 760), only=["skin"])
    bare = p.copy()
    p.save(OUT, "head")

    brim = [(168, 498), (190, 490), (300, 414), (400, 366), (500, 328), (600, 300), (700, 284), (760, 284)]
    low = [(170, 530), (210, 500), (305, 446), (400, 404), (500, 364), (600, 335), (700, 318), (780, 314)]
    bare.erase(*brim, (1024, 284), (1024, 0), (0, 0), (0, 536), (100, 536), (134, 530), (168, 516))
    bare.line((96, 543), (134, 536), (160, 520), (178, 498), width=5)
    bare.fill("hair-shadow", *brim[:-1], *low[-2::-1], only=["hair"])
    bare.fill("skin-shadow", *brim, (780, 300), (700, 304), (600, 320), (500, 350), only=["skin"])
    bare.save(OUT, "head-helmeted")

    p.set(p.role > -9, None)
    body = [(215, 690), (190, 740), (160, 790), (260, 970), (470, 970), (520, 890), (545, 800), (520, 620), (330, 620)]
    p.fill("skin", *body)
    p.fill("skin-shadow", (370, 600), (700, 600), (700, 1010), (420, 1010), (400, 860), (350, 760), only=["skin"])
    p.line(*body[:3], width=5)
    p.line(*body[4:7], width=5)
    p.save(OUT, "head-neck")


def head_front():
    p = enlarged(1022)
    # The loose bits on both sides.
    p.erase((130, 335), (176, 335), (182, 345), (172, 368), (130, 375))
    p.erase((806, 320), (850, 320), (850, 400), (812, 392), (800, 372), (803, 350))
    p.line((186, 318), (186, 345), (174, 370), (165, 395), (168, 422), width=5)
    p.line((796, 310), (804, 345), (806, 375), (812, 398), (806, 418), width=5)
    hair = [(200, 330), (210, 270), (260, 190), (320, 130), (400, 85), (470, 72), (560, 78), (600, 110), (608, 150), (680, 150), (720, 200), (760, 290), (785, 350),
            (790, 400), (745, 420), (735, 500), (712, 520), (716, 400), (712, 330), (690, 260), (650, 215), (600, 205), (530, 210), (500, 225), (460, 205), (400, 196),
            (350, 210), (290, 245), (262, 300), (254, 500), (238, 540), (236, 460), (210, 408), (180, 400)]  # fmt: skip
    p.fill("hair", *hair, only=["outline"])
    # The eyes, the brows and the wrinkles.
    p.fill("skin", (284, 325), (692, 325), (700, 480), (576, 480), (576, 530), (566, 552), (600, 552), (690, 560), (700, 590), (280, 590), (280, 560), (376, 552), (412, 552), (398, 530), (398, 480), (280, 480))
    p.fill("skin", (412, 400), (570, 400), (560, 484), (416, 484))
    line = [(338, 322), (294, 326), (318, 306), (330, 276), (336, 236), (346, 196), (372, 166), (412, 152)]
    lock = [(300, 325), (326, 314), (344, 288), (354, 252), (366, 216), (388, 206), (430, 207), (466, 220), (496, 234), (520, 222), (560, 210), (600, 206),
            (640, 214), (672, 238), (696, 276), (708, 320), (713, 380), (714, 440), (712, 505)]  # fmt: skip
    left = [(336, 226), (304, 246), (282, 280), (272, 325), (266, 385), (262, 445), (262, 505)]
    p.fill("skin", *curve(lock), (600, 520), (400, 520), (290, 400), (290, 335))
    p.fill("skin", *curve(left), (400, 505), (400, 330), (318, 306), (332, 270), only=["hair", "outline"])
    p.fill("hair", *curve(line[1:]), *curve(lock[:6])[::-1], only=["skin", "outline"])
    p.line(*line[1:], (450, 160), (486, 186), width=5)
    p.line(*lock, width=5)
    p.line(*left, width=5)
    strand(p, (536, 205), (580, 170), (590, 130), (578, 98))
    strand(p, (532, 196), (542, 150), (520, 110), (480, 92))
    strand(p, (626, 138), (614, 168), (588, 192))
    strand(p, (326, 236), (262, 282), (212, 330))
    strand(p, (660, 160), (710, 185), (745, 235))
    strand(p, (722, 300), (758, 330), (782, 362))
    strand(p, (290, 190), (335, 150), (380, 132))
    for points in [(205, 470), (226, 480), (222, 500), (214, 530), (202, 510)], [(750, 480), (770, 470), (776, 510), (762, 530), (752, 505)]:
        p.fill("skin-shadow", *points, only=["skin"])
    p.fill("skin", (780, 440), (806, 440), (806, 480), (790, 480), only=["hair"])
    # The nose, which the brush above took along.
    wing = [(404, 496), (387, 511), (383, 530), (391, 545), (407, 550)]
    p.fill("skin", (370, 490), (606, 490), (606, 580), (370, 580))
    p.line(*wing, width=5)
    p.line(*mirror(wing), width=5)
    p.line((404, 548), (424, 553), (444, 567), (466, 574), (488, 576), (510, 574), (532, 567), (552, 553), (572, 548), width=5)

    shade = [(190, 400), (214, 372), (244, 340), (266, 322)]
    p.fill("skin", (786, 450), (806, 450), (806, 480), (786, 480), only=["outline"])
    p.line((222, 424), (233, 448), (234, 480), (224, 510), (216, 540), (198, 568), width=5)
    p.line((752, 424), (744, 448), (746, 482), (756, 516), (764, 544), (780, 568), width=5)
    for side in (lambda points: points), mirror:
        p.fill("hair-shadow", *side([*shade, *curve([(266, 430), (254, 470), (236, 500)]), (180, 540)]), *side([(190, 560), (100, 540), (100, 680), (150, 680)]), only=["hair"])

    for side in (lambda points: points), mirror:
        p.fill("hair", *side([(238, 590), (262, 590), (262, 630), (238, 630)]), only=["outline"])

    head = p.copy()
    jaw = [(192, 566), (174, 610), (158, 640), (150, 672), (128, 712), (104, 762)]
    other = [(784, 566), (806, 614), (826, 656), (850, 698), (870, 742), (864, 790), (864, 830)]
    top = [(262, 505), (256, 560), (248, 520), (240, 566), (230, 535), (222, 560), (206, 540)]
    cheek = [(262, 490), (270, 540), (277, 526), (287, 566), (296, 552), (310, 588), (320, 576), (336, 606)]
    beard_of(p, *top, *jaw, (60, 800), (60, 1280), (940, 1280), (940, 740), *other[::-1], *mirror(top)[::-1], (640, 560), (340, 560))
    p.fill("beard", *curve(other), (800, 860), (760, 700), (740, 600), only=["outline", "hair", "hair-shadow"])
    p.fill("beard", *curve(other)[40:], (830, 820), (820, 720))
    p.erase(*curve(other[1:]), (960, 830), (960, 600), (806, 600))
    p.fill("beard", (800, 850), (826, 856), (818, 896), (806, 920), (796, 900), only=["outline"])
    p.fill("beard", (176, 860), (190, 900), (182, 930), (160, 920), (162, 870), only=["outline"])
    # The place of the moustache.
    p.fill("beard", (262, 560), (330, 590), (646, 590), (714, 560), (740, 640), (640, 700), (590, 720), (390, 720), (330, 700), (236, 640))
    for c in cheek, mirror(cheek):
        p.fill("skin", *c, (488, 606), (488, 490))
        p.fill("beard", *c, (c[-1][0], 660), (c[0][0], 660))
        zigzag(p, *c)
    p.fill("beard", (370, 680), (606, 680), (600, 830), (500, 915), (476, 915), (372, 830), only=["outline"])
    knot = [(430, 668), (404, 700), (388, 740), (389, 785), (410, 822), (446, 850), (472, 876), (488, 902)]
    p.line(*knot, width=5)
    p.line(*mirror(knot), width=5)
    p.fill("tunic", (454, 997), (526, 997), (526, 1019), (454, 1019), only=["beard"])
    for points in [
        [(330, 720), (300, 800), (310, 900), (350, 980)],
        [(646, 720), (676, 800), (666, 900), (626, 980)],
        [(220, 680), (192, 760), (200, 850)],
        [(756, 680), (784, 760), (776, 850)],
    ]:  # fmt: skip
        strand(p, *points)
    low = curve([(110, 800), (190, 920), (290, 1020), (400, 1085), (488, 1110), (580, 1085), (690, 1010), (790, 900), (870, 790)])
    p.fill("beard-shadow", *low, (940, 1280), (60, 1280), only=["beard"])
    # The tip of the braid.
    tail = [(454, 1026), (430, 1066), (434, 1120), (460, 1164), (490, 1198), (518, 1164), (544, 1120), (548, 1066), (526, 1026)]
    p.erase((440, 1146), (536, 1146), (560, 1240), (420, 1240))
    p.fill("beard", *curve(tail))
    p.line(*tail[:5], width=5)
    p.line(*tail[4:], width=5)
    strand(p, (474, 1046), (466, 1086), (480, 1130))
    for side in (lambda points: points), mirror:
        shade = side([(240, 622), (290, 654), (340, 664), (390, 656), (384, 682), (330, 692), (270, 664)])
        p.fill("beard-shadow", *curve([*shade, shade[0]]), only=["beard"])
    # The hole for the mouth, where the skin of the head shows.
    half = [(346, 630), (366, 686), (378, 672), (394, 704), (410, 682), (424, 692), (440, 668), (464, 658), (488, 656)]
    zigzag(p, *half[:-3])
    zigzag(p, *mirror(half[:-3]))
    p.line(*half[-4:], *mirror(half[-4:])[::-1][1:], width=4)
    p.erase(*half, *mirror(half)[::-1], (600, 600), (376, 600))
    p.erase(*cheek, (360, 612), (616, 612), *mirror(cheek)[::-1], (714, 0), (262, 0))
    p.erase(*top, *jaw[:1], (0, 566), (0, 0), (262, 0))
    p.erase(*mirror(top), *other[:1], (1024, 566), (1024, 0), (714, 0))
    for c in cheek, mirror(cheek):
        zigzag(p, *c)
    p.erase(*curve(jaw[:4]), (100, 690), (60, 690), (60, 540))
    p.line(*jaw[:5], width=5)
    p.line(*other, width=5)
    p.set(p.of("skin", "skin-shadow", "hair", "hair-shadow"), None)
    p.keep_largest()
    p.save(OUT, "head-front-beard")

    p = head.copy()
    top = [(488, 578), (460, 562), (430, 553), (398, 553), (360, 564), (322, 586), (292, 608), (264, 614), (240, 598)]
    low = [(250, 626), (285, 648), (330, 657), (372, 652), (412, 640), (450, 622), (474, 602), (488, 586)]
    drawn(p, [*top, *low, *mirror(low)[::-1], *mirror(top)[::-1]], "beard", [*top, *low], mirror([*top, *low]))
    for side in (lambda points: points), mirror:
        strand(p, *side([(452, 580), (420, 606), (376, 624), (336, 628)]))
        strand(p, *side([(396, 570), (360, 592), (322, 612)]), width=4)
        p.fill("beard-shadow", *curve(side([(262, 626), (330, 640), (400, 626), (456, 596), (482, 584)])), *side([(482, 620), (330, 670), (250, 640)]), only=["beard"])
    p.save(OUT, "head-front-moustache")

    p = head
    chin = [(250, 560), (256, 690), (340, 790), (488, 840), *mirror([(250, 560), (256, 690), (340, 790)])[::-1]]
    p.fill("skin", (280, 540), (400, 556), (488, 582), (576, 556), (696, 540), *chin[::-1])
    p.erase((0, 672), (252, 672), *chin[1:-1], (724, 672), (1024, 672), (1024, 1280), (0, 1280))
    bare = p.copy()
    p.save(OUT, "head-front")

    brim = [(176, 408), (205, 388), (255, 342), (310, 320), (400, 301), (488, 295)]
    brim = [*brim, *mirror(brim)[::-1][1:]]
    low = [(x, y + 46) for x, y in brim]
    bare.erase(*brim, (804, 426), (1024, 426), (1024, 0), (0, 0), (0, 426), (172, 426))
    bare.fill("hair-shadow", *brim, *low[::-1], only=["hair"])
    bare.fill("skin-shadow", *brim, *[(x, y - 8) for x, y in low[::-1]], only=["skin"])
    bare.save(OUT, "head-helmeted-front")

    # The beard covers the neck.
    p.set(p.role > -9, None)
    p.fill("outline", (290, 690), (690, 690), (700, 990), (280, 990))
    p.fill("skin-shadow", (296, 690), (684, 690), (694, 990), (286, 990))
    p.save(OUT, "head-front-neck")


PIECES = [classic_side, classic_front, head_side, head_front, torso, skirt, leg_and_foot, arm, hand_open, hand_hold, hand_point]
for piece in PIECES:
    piece()
