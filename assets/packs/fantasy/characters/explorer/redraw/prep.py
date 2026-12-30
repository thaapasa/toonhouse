# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Turns the generated images of the explorer into flat pictures.

Usage: uv run --script prep.py <folder of the images> <folder for the pictures>
See assets/jointed-characters.md.
"""

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[5] / "assets" / "tools" / "jointed"))
from flat import Piece, Roles, folders  # noqa: E402

SRC, OUT = folders()
ROLES = Roles(HERE / "roles.json")

BLACK = [(4, 2, 0), (14, 10, 10)]
FACE = {
    "outline": BLACK,
    "skin": [(241, 178, 116), (210, 127, 74), (246, 236, 220)],
    "skin-shadow": [(200, 138, 83)],
    "hair": [(83, 54, 30), (66, 43, 23)],
}
JACKET = {
    "jacket": [(44, 122, 200), (48, 122, 208)],
    "jacket-shadow": [(10, 77, 152), (24, 94, 170), (2, 88, 180)],
}


def head_side():
    p = Piece(ROLES, SRC / "heads-401.png", (0, 0, 1030, 1280), FACE,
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
    p.save(OUT, "head")
    neck.keep((352, 900), (560, 870), (690, 880), (640, 1010), (625, 1080), (360, 1080), (352, 1010))
    neck.save(OUT, "head-neck")


def head_front():
    p = Piece(ROLES, SRC / "heads-401.png", (1030, 0, 2048, 1280), FACE,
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
    p.save(OUT, "head-front")
    neck.keep((366, 840), (494, 890), (630, 840), (626, 960), (620, 1090), (374, 1090), (368, 960))
    neck.save(OUT, "head-front-neck")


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


for piece in (head_side, head_front, torso, leg, arm, hand_open, hand_hold, foot):
    piece()
