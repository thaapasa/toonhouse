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
from flat import Piece, Roles, folders  # noqa: E402

SRC, OUT = folders()
ROLES = Roles(HERE / "roles.json")

BLACK = [(4, 2, 0), (14, 10, 10)]
FACE = {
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


def head_side():
    p = Piece(ROLES, SRC / "heads-403.png", (0, 0, 1024, 1280), FACE,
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
    p.save(OUT, "head")
    neck.keep((280, 790), (500, 740), (560, 800), (690, 872), (700, 1000), (640, 1120), (262, 1120),
              (262, 900))  # fmt: skip
    neck.save(OUT, "head-neck")


def head_front():
    p = Piece(ROLES, SRC / "heads-403.png", (1024, 0, 2048, 1280), FACE,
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
    p.save(OUT, "head-front")
    neck.keep((278, 775), (704, 775), (704, 1030), (640, 1085), (278, 1100))
    neck.save(OUT, "head-front-neck")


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


PIECES = [head_side, head_front, torso, skirt, leg, arm, foot, hand_open, hand_hold]
for piece in PIECES:
    piece()
