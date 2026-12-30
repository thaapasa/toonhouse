"""What each prop is made of. `build.py` reads this.

`src` is a piece that `crop.py` cut out, and the points are in its pixels.
`size` is the width or the height of the piece in meters. `roles` lists the
colors of each role in the image: the base, the shadow and the light, with the
material of `colors.py` that gives the final colors and the presets.
A grip has a point and the direction of the handle in the piece, in degrees.
"""

STEEL = ["#b1b9bd #a1a5a6 #cecfd1", "#84888e #6e7278 #7f7e7d", "#e8ecec #f4f3eb"]
GOLD = ["#e4b43f", "#a17313 #bc8c24", "#f7dd8a"]
LEATHER = ["#5b361c #603818", "#3d2412", "#7d5030"]
WOOD = ["#815732 #875a34", "#59391b #4f3215", "#a97442"]

DARK_WOOD = ["#9a683c #8b5e34 #81532b", "#553518 #4b3117 #6b4523 #3d2611", "#ad7a4e #a37145"]



def below(points, y, size=(928, 1204)):
    """The area below a line across a piece. `y` is its height at the sides."""
    w, h = size
    return [(0, y), *points, (w, y), (w, h), (0, h)]


def above(points, y, w=928):
    return [(0, y), *points, (w, y), (w, 0), (0, 0)]


# The pine came as one piece. These lines cut it into four tiers.
PINE_CUTS = [
    ([(420, 275), (424, 266), (433, 258), (456, 233), (478, 260), (486, 275)], 275),
    (
        [(368, 566), (387, 534), (406, 523), (415, 561), (450, 512)]
        + [(487, 558), (494, 523), (508, 536), (526, 566)],
        566,
    ),
    (
        [(332, 868), (346, 855), (350, 850), (398, 823), (421, 863), (462, 806)]
        + [(499, 853), (517, 810), (545, 835), (568, 868)],
        868,
    ),
]
NEEDLES = {"needles:needles": ["#206b38 #1e6d39 #196335", "#024c24 #06401e #0c371b"]}


def pine_tier(i, tops):
    """Tier `i` from the top, with a hidden top that goes under the tier above."""
    spec = {
        "src": "pine-501.0",
        "size": ("h", 5.0),
        "line": 0.3,
        "dark": 0,
        "inset": 2.6,
        "smooth": 1.6,
        "roles": NEEDLES,
        "erase": [],
        "pivot": (456, tops[i] + 60),
    }
    if i < 3:
        spec["erase"].append(below(*PINE_CUTS[i]))
    if i > 0:
        points, y = PINE_CUTS[i - 1]
        spec["erase"].append(above(points, y))
        spec["paint"] = [("#206b38", [points[0], (430, tops[i]), (482, tops[i]), points[-1]])]
    return spec


PINE_TOPS = [0, 190, 440, 720]


def leaves(src, width, base, shadow, back=False, **more):
    """A clump of leaves. One at the back has the darker shades."""
    shades = ["", base, "", shadow] if back else [base, shadow]
    return {
        "src": src,
        "size": ("w", width),
        "line": 0.3,
        "dark": 0,
        "blur": 2,
        "inset": 5,
        "smooth": 2.5,
        "roles": {more.pop("role", "leaves:leaves"): shades},
        **more,
    }


# The image has a shadow on the ground, which is erased.
BUSH_SHADOW = "#0f471f #0c451d #14522a"
FERN = ["#55ac45 #55b147 #4d9d3f", "#408b33 #3e812f #356e29"]
GRASS = ["#56ac3a #58ae3c", "#3d9a2f #39952f #307f26 #2e8023"]
STEM = ["#5b8b3b #5d8d3d", "#415f25 #486826"]


def flower(i, height, pivot, **roles):
    return {
        "src": f"flowers-501.{i}",
        "size": ("h", height),
        "minline": 12,
        "bare": ["stem"],
        "grow": 0.6,
        "line": 0.4,
        "pivot": pivot,
        "roles": {**{k.replace("_", ":"): v for k, v in roles.items()}, "stem:stem": STEM},
    }


PROPS = {
    # Things to hold. The ones that lie on the ground are turned.
    "sword": {
        "parts": {
            "sword": {
                "src": "blades-501.1",
                "turn": -90,
                "size": ("h", 1.05),
                "line": 0.6,
                "roles": {"blade:steel": STEEL, "guard:gold": GOLD, "grip:leather": LEATHER},
                "pivot": (190, 515),
            }
        },
        "shadow": (225, 9),
        "grips": {"handle": (118, 855, 0)},
    },
    "dagger": {
        "thin": 0.85,
        "parts": {
            "dagger": {
                "src": "blades-501.3",
                "turn": -90,
                "size": ("h", 0.44),
                "roles": {"blade:steel": STEEL, "guard:gold": GOLD, "grip:leather": LEATHER},
                "pivot": (130, 285),
            }
        },
        "shadow": (92, 6),
        "grips": {"handle": (80, 420, 0)},
    },
    "axe": {
        "parts": {
            "axe": {
                "src": "blades-501.2",
                "turn": -101,
                "size": ("h", 0.95),
                "roles": {
                    "blade:steel": ["#8e9398", "#596067", "#dedfe0 #c1c3c7 #f2f4f4"],
                    "wood:wood": WOOD,
                },
            }
        },
        "shadow": (195, 9),
        "grips": {"handle": (42, 860, 0), "middle": (42, 480, 0)},
    },
    "staff": {
        "parts": {
            "staff": {
                "src": "blades-501.0",
                "size": ("h", 1.85),
                "minline": 22,
                "blur": 1.5,
                "roles": {
                    "wood:wood": ["#815732 #704b28", "#4f3215 #402912", "#a97442"],
                    "crystal:crystal": ["#00b4ff #0caefc", "#0078e8 #0088f0", "#b8faff #70e8fe"],
                },
            }
        },
        "shadow": (34, 7),
        "grips": {"middle": (50, 420, 0), "lower": (45, 720, 0)},
    },
    "arrow": {
        "thin": 0.8,
        "parts": {
            "arrow": {
                "src": "archery-501.2",
                "turn": -90,
                "size": ("h", 0.8),
                "grow": 0.95,
                "minline": 40,
                "roles": {
                    "wood:wood=light": ["#f2ce81 #d19f4f", "#a17c3e"],
                    "head:steel": ["#b1b6b9 #e0e4e5", "#6b6d70"],
                    "feathers:red": ["#ba1910", "#871005"],
                },
                "bare": ["wood"],
                "pivot": (95, 487),
            }
        },
        "shadow": (165, 6),
        "grips": {"shaft": (47, 600, 0)},
    },
    "bottle": {
        "thin": 0.85,
        "parts": {
            "bottle": {
                "src": "vessels-501.1",
                "size": ("h", 0.3),
                "minline": 20,
                "inset": 2,
                "roles": {
                    "liquid:liquid": ["#ce0304", "#b20203", "#f62a1c"],
                    "glass:#d4e6ec/#a9c4d0/#fafeff": ["#cedbe2", "#b2c1c8", "#ffffff #ffe0e8"],
                    "cork:#c08c50/#91642f": ["#b3834b", "#976b38"],
                },
            }
        },
        "grips": {"neck": (131, 110, 0), "body": (131, 260, 0)},
    },
    "tankard": {
        "thin": 0.85,
        "parts": {
            "tankard": {
                "src": "vessels-501.2",
                "size": ("h", 0.27),
                "minline": 14,
                "roles": {
                    "wood:wood": ["#956629 #ba8442", "#6b4419 #4a3118"],
                    "bands:iron": ["#7d7c7b #a2a09b", "#575653"],
                    "foam:#fbf4dc/#e2d2a8": ["#fbf6e1", "#f0e0b0"],
                },
            }
        },
        "grips": {"handle": (20, 165, 0)},
    },
    "coin-pouch": {
        "thin": 0.85,
        "parts": {
            "pouch": {
                "src": "vessels-501.3",
                "size": ("h", 0.24),
                "minline": 16,
                "roles": {
                    "pouch:sack": ["#845225 #7d4c22", "#683817 #5e3415 #48270d"],
                    "cord:string": ["#f6b807 #e6a606", "#ca8d07"],
                },
                "bare": ["cord"],
            }
        },
        "grips": {"neck": (133, 85, 0)},
    },
    "bread": {
        "thin": 0.85,
        "parts": {
            "bread": {
                "src": "food-501.1",
                "size": ("w", 0.4),
                "minline": 14,
                "roles": {
                    "crust:crust": ["#bb7426 #b77021", "#96520f #aa641a"],
                    "crumb:#f6dca4/#dcb06a": ["#f4d192", "#e4b569 #ca9853"],
                },
            }
        },
        "grips": {"middle": (330, 220, 0)},
    },
    "cheese": {
        "thin": 0.85,
        "parts": {
            "cheese": {
                "src": "food-501.0",
                "size": ("w", 0.25),
                "roles": {
                    "cheese:cheese": ["#f9c82b #fbd84c #edad10", "#e09806 #c47d03 #d68e06", "#fae57a"],
                    "rind:rind": ["#e57900 #ee8400", "#b76601 #954d01"],
                },
            }
        },
        "grips": {"middle": (300, 250, 0)},
    },
    "apple": {
        "thin": 0.8,
        "parts": {
            "apple": {
                "src": "food-501.2",
                "size": ("h", 0.14),
                "minline": 7,
                "bare": ["stem", "leaf"],
                "roles": {
                    "apple:apple": ["#bb1401 #c71603 #ac1301", "#940f01 #851b15", "#f57b71 #db2c1c"],
                    "leaf:#6fa836/#4c7a22": ["#5a810d", "#395105"],
                    "stem:#84552c": ["#632d02"],
                },
            }
        },
        "grips": {"middle": (170, 230, 0)},
    },
    "roast-leg": {
        "thin": 0.85,
        "parts": {
            "leg": {
                "src": "food-501.3",
                "size": ("w", 0.36),
                "minline": 16,
                "roles": {
                    "meat:meat": ["#c85e00 #c05800 #ae4c01", "#823301 #9a4002 #6b2701", "#ec9a3c"],
                    "bone:#f2ead8/#cabda4": ["#ded6ca", "#b1a292 #cdc1b4"],
                },
            }
        },
        "grips": {"bone": (130, 180, 90)},
    },
    "book": {
        "thin": 0.85,
        "parts": {
            "book": {
                "src": "things-501.0",
                "size": ("h", 0.34),
                "minline": 16,
                "roles": {
                    "cover:cover": ["#8c2c1e", "#601d12", "#af4233"],
                    "metal:gold": ["#d4a02a", "#886117 #ac7d1d", "#edc448"],
                    "pages:#f6e6bc/#cfb07c": ["#f0d8a5", "#bda070"],
                },
            }
        },
        "grips": {"spine": (30, 260, 0), "middle": (210, 260, 0)},
    },
    "scroll": {
        "thin": 0.85,
        "parts": {
            "scroll": {
                "src": "things-501.1",
                "size": ("w", 0.36),
                "minline": 14,
                "roles": {
                    "paper:paper": ["#f0d9aa", "#cbaa76 #bb9b6a #9d815a"],
                    "ribbon:red": ["#b01f1a", "#921b14 #75100c"],
                },
            }
        },
        "grips": {"middle": (190, 95, 90)},
    },
    "key": {
        "thin": 0.8,
        "parts": {
            "key": {
                "src": "things-501.3",
                "size": ("w", 0.22),
                "grow": 0.6,
                "minline": 12,
                "roles": {"metal:gold": ["#bc9024 #b1841d #cea12b", "#75530a #664805 #936c15", "#efcf5c"]},
            }
        },
        "grips": {"bow": (90, 100, 90)},
    },
    "rope": {
        "thin": 0.85,
        "parts": {
            "rope": {
                "src": "things-501.2",
                "size": ("w", 0.42),
                "minline": 9,
                "roles": {"rope:rope": ["#d1aa70 #c69f66 #b7905a", "#977445 #88673a #77572f"]},
            }
        },
        "grips": {"coil": (440, 130, 0)},
    },
    # Furniture.
    "chair": {
        "speck": 60,
        "parts": {
            "chair": {
        "speck": 60,
                "src": "seats-501.0",
                "size": ("h", 1.08),
                "minline": 24,
                "blur": 1.3,
                "roles": {"wood:wood": DARK_WOOD},
            }
        },
    },
    "bench": {
        "speck": 60,
        "parts": {
            "bench": {
        "speck": 60,
                "src": "seats-501.1",
                "size": ("w", 1.6),
                "minline": 24,
                "blur": 1.3,
                "roles": {"wood:wood": DARK_WOOD},
            }
        },
    },
    "table": {
        "speck": 60,
        "parts": {
            "table": {
        "speck": 60,
                "src": "seats-501.3",
                "size": ("w", 1.7),
                "minline": 40,
                "line": 0.6,
                "blur": 1.3,
                "roles": {"wood:wood": DARK_WOOD},
            }
        },
    },
    "throne": {
        "speck": 60,
        "parts": {
            "throne": {
        "speck": 60,
                "src": "redo2-501.0",
                "size": ("h", 1.75),
                "minline": 20,
                "roles": {
                    "frame:gold": ["#b6873e", "#6b4a1a #845b22 #563b16", "#d7ae6a"],
                    "cushion:red": ["#9d231b", "#7d1c13 #67170f"],
                },
            }
        },
    },
    "chest": {
        "speck": 60,
        "parts": {
            "chest": {
        "speck": 60,
                "src": "storage-501.1",
                "wide": 2.2,
                "size": ("w", 0.85),
                "minline": 20,
                "roles": {
                    "wood:wood=dark-brown": ["#663b19 #5e3616", "#472a0d"],
                    "metal:gold": ["#cc9e39 #c49633 #deb34d", "#724f15 #92681f", "#f0d078"],
                },
            }
        },
    },
    "barrel": {
        "speck": 60,
        "parts": {
            "barrel": {
        "speck": 60,
                "src": "storage-501.0",
                "size": ("h", 0.95),
                "minline": 26,
                "roles": {
                    "wood:wood": ["#8a5827", "#5f3a18 #472d14 #71471c"],
                    "hoops:iron": ["#7f7f7f #797877 #939391", "#585957 #686a6a"],
                },
            }
        },
    },
    "crate": {
        "speck": 60,
        "parts": {
            "crate": {
        "speck": 60,
                "src": "storage-501.3",
                "size": ("w", 0.75),
                "minline": 30,
                "blur": 1.4,
                "roles": {"wood:wood": ["#8e5d29 #905f2b #875826 #996835", "#573917 #654018 #452d11", "#b8864e"]},
            }
        },
    },
    "bookshelf": {
        "speck": 60,
        "parts": {
            "shelf": {
                "src": "storage-501.2",
                "smooth": 1.4,
                "size": ("h", 1.95),
                "dark": 26,
                "minline": 26,
                "line": 0.45,
                "roles": {
                    "wood:wood": ["#7e4e23 #754720 #864321", "#5e3919", "#966531", "#3e260d #321f0a"],
                    "book:#c43a30": ["#9c2018 #882619"],
                    "book-alt:#4f9048": ["#4c7a3a #436034 #515942"],
                    "book-third:#3470b8": ["#24509a #204279 #1d2f45"],
                    "book-fourth:#e6b43c": ["#b88a2a #a27225"],
                    "pages:#ead9b0": ["#736349 #594d3b #564c40 #4d4731"],
                    "book-fifth:#d87c3c": ["#b4562a"],
                },
            }
        },
        "settings": {
            "books": {
                "roles": ["book", "book-alt", "book-third", "book-fourth", "book-fifth"],
                "presets": {
                    "mixed": ["#c43a30", "#4f9048", "#3470b8", "#e6b43c", "#d87c3c"],
                    "red": ["#b8342c", "#d8685a", "#8c2a28", "#e89a84", "#cc4c3c"],
                    "blue": ["#2f68ac", "#5c96cc", "#28508a", "#9cc4e4", "#4480c0"],
                    "green": ["#44803c", "#7cac5c", "#2f6440", "#b4cc84", "#5c9450"],
                    "brown": ["#8a5a34", "#b48858", "#6c4830", "#d8b888", "#a06c40"],
                    "purple": ["#7c4ca8", "#a880cc", "#5c3c88", "#ccb0e4", "#9060b8"],
                },
            }
        },
    },
    "bed": {
        "speck": 60,
        "parts": {
            "bed": {
                "src": "bedroom-501.0",
                "size": ("w", 2.15),
                "minline": 30,
                "roles": {
                    "wood:wood": ["#865b2b #926430", "#5f3d17 #3d2913 #774f23", "#b28657"],
                    "blanket:blue": ["#4178a6", "#376a95", "#578cbb"],
                    "sheet:#f6f0e2/#cfc2aa": ["#f6f0e3", "#ccbea8"],
                },
            }
        },
    },
    "cauldron": {
        "speck": 30,
        "parts": {
            "cauldron": {
                "src": "bedroom-501.1",
                "size": ("w", 0.72),
                "dark": 22,
                "hole": 4,
                "line": 0.45,
                "minline": 20,
                "roles": {
                    "iron:iron=charcoal": ["#494a48 #606362", "#2a2e2d #303433 #202321", "#717372"],
                    "brew:brew": ["#78b42b", "#609919 #2e550c", "#a0d755 #d7f3a2"],
                },
            }
        },
    },
    "candle": {
        "thin": 0.85,
        "parts": {
            "holder": {
                "src": "bedroom-501.2",
                "size": ("h", 0.34),
                "erase": [(0, 0, 225, 84)],
                "minline": 14,
                "roles": {
                    "wax:wax": ["#fbebba", "#f3d695 #c8af77"],
                    "metal:gold": ["#c59114 #e1ac28", "#a47408 #855b03 #614104", "#fbd84f"],
                },
            },
            "flame": {
                "src": "bedroom-501.2",
                "size": ("h", 0.34),
                "erase": [(0, 88, 225, 347)],
                "minline": 40,
                "thin": 0.5,
                "pivot": (101, 84),
                "roles": {"flame:candle-flame": ["#fbd84f #e1ac28", "#c59114", "#fdfae4 #fff4c0"]},
            },
        },
        "bones": [
            {"id": "holder"},
            {"id": "flame", "parent": "holder", "at": (101, 88), "sway": (7, 0.08)},
        ],
        "order": ["flame", "holder"],
        "shadow": (44, 7),
        "grips": {"handle": (188, 240, 0), "candle": (101, 160, 0)},
    },
    "torch": {
        "parts": {
            "torch": {
                "src": "archery-501.1",
                "size": ("h", 0.85),
                "erase": [(0, 0, 201, 328)],
                "minline": 20,
                "speck": 30,
                "roles": {
                    "wood:wood": ["#784d28", "#5e3b18 #40260f"],
                    "wrap:#e2c48c/#b8945c": ["#d6b273", "#b59153"],
                },
            },
            "flame": {
                "src": "archery-501.1",
                "size": ("h", 0.85),
                "erase": [(0, 336, 201, 995)],
                "minline": 60,
                "thin": 0.7,
                "line": 0.3,
                "speck": 30,
                "pivot": (93, 325),
                "roles": {"flame:flame": ["#fb8103", "", "#fcbc02 #fdcf17", "#fde855"]},
            },
        },
        "bones": [
            {"id": "torch"},
            {"id": "flame", "parent": "torch", "at": (93, 336), "sway": (5, 0.07)},
        ],
        "order": ["flame", "torch"],
        "shadow": (26, 6),
        "grips": {"handle": (92, 720, 0)},
    },
    "rug": {
        "speck": 60,
        "parts": {
            "rug": {
                "src": "rug-501.0",
                "size": ("w", 2.2),
                "line": 0.4,
                "minline": 200,
                "roles": {
                    "rug:red": ["#b02d21 #ae2e22 #9e271b", "#802117 #661d12"],
                    "band:band": ["#ca8633 #be7732"],
                },
                # On the far edge, so that what stands on the rug is in front.
                "pivot": (713, 8),
            }
        },
        "shadow": 0,
    },
    # Outdoors.
    "campfire": {
        "speck": 30,
        "parts": {
            "logs": {
                "src": "camp-501.1",
                "size": ("w", 1.0),
                "minline": 40,
                "roles": {
                    "stone:stone": ["#a2a09b", "#84827f #7a7875 #625d57"],
                    "wood:wood=dark-brown": ["#6a3d1c", "#44220a #562e10", "#c68442 #9b6430"],
                },
            },
            "flame": {
                "src": "camp-501.0",
                "size": ("h", 0.8),
                "thin": 0.8,
                "line": 0.3,
                "minline": 60,
                "pivot": (182, 505),
                "roles": {"flame:flame": ["#fa7405 #e96c06", "", "#fcbc02 #fdcc13 #fca606", "#fce635"]},
            },
        },
        "bones": [
            {"id": "logs"},
            {"id": "flame", "parent": "logs", "at": (268, 132), "sway": (3, 0.07)},
        ],
    },
    "tent": {
        "speck": 60,
        "parts": {
            "tent": {
                "src": "camp-501.3",
                "size": ("h", 1.95),
                "erase": [(0, 385, 24, 430), (752, 345, 793, 392), (566, 442, 600, 468)],
                "dark": 26,
                "line": 0.72,
                "minline": 45,
                "roles": {
                    "canvas:canvas": ["#e0c88c", "#bea370 #a0865a"],
                    "trim:red": ["#b03a2e", "#86271c #9a2f24 #621f13"],
                    "inside:#4c3a2a": ["#362610"],
                },
            }
        },
    },
    "signpost": {
        "speck": 60,
        "parts": {
            "post": {
                "src": "camp-501.2",
                "size": ("h", 1.75),
                "minline": 45,
                "pivot": (129, 516),
                "roles": {"wood:wood": ["#9e683b #965f33 #8d572b #b07745", "#693b15 #603513 #502c0f #75451d"]},
            }
        },
        "shadow": (62, 11),
    },
    "cart": {
        "speck": 60,
        "parts": {
            "cart": {
                "src": "village-501.0",
                "size": ("w", 3.0),
                "minline": 45,
                "dark": 30,
                "blur": 1.3,
                "roles": {"wood:wood": ["#805933 #79522f #8e653f", "#52371d #5a3e22 #432e19 #342311", "#a87a50"]},
                "pivot": (420, 445),
            }
        },
        "shadow": (400, 20),
    },
    "well": {
        "speck": 120,
        "parts": {
            "well": {
                "blur": 2.2,
                "src": "village-501.1",
                "size": ("h", 2.35),
                "minline": 22,
                "roles": {
                    "stone:stone": ["#87857a #75746d", "#5f5f58 #4a4a45", "#aba99e"],
                    "roof:roof": ["#993525", "#722519 #5a1c12"],
                    "wood:wood": ["#815b35", "#583c20 #472c18"],
                },
                "pivot": (196, 545),
            }
        },
        "shadow": (200, 24),
    },
    "fence": {
        "speck": 60,
        "parts": {
            "fence": {
                "src": "village-501.2",
                "size": ("w", 2.3),
                "minline": 60,
                "blur": 1.3,
                "roles": {"wood:wood": ["#76512f #7d5632 #835c38 #704b2b", "#50351b #5b3d20 #412a14", "#9e7149"]},
            }
        },
        "shadow": (400, 10),
    },
    "boulder": {
        "speck": 80,
        "parts": {
            "boulder": {
                "src": "rocks-501.1",
                "size": ("w", 1.15),
                "line": 0.4,
                "minline": 60,
                "blur": 2,
                "roles": {
                    "stone:stone": ["#9e9c93", "#6f6e67 #57564f #77766f", "#b5b3aa"],
                    "moss:moss": ["#708224", "#5d6f18 #455115"],
                },
            }
        },
    },
    "tree-stump": {
        "speck": 60,
        "parts": {
            "stump": {
                "src": "rocks-501.2",
                "size": ("w", 1.0),
                "minline": 40,
                "blur": 1.6,
                "roles": {
                    "bark:bark": ["#835b30 #785329 #714c23", "#563816 #61401b #694820"],
                    "wood:#ecca96/#c0955e": ["#ebc996", "#b8905c #a47d4d"],
                },
            }
        },
    },
    "mushrooms": {
        "thin": 0.85,
        "speck": 10,
        "parts": {
            "large": {
                "src": "rocks-501.0",
                "areas": [("stem", (135, 165, 300, 429)), ("stem", (55, 314, 135, 429))],
                "size": ("h", 0.44),
                "minline": 14,
                "roles": {
                    "cap:red": ["#d72819", "#b11609 #671408"],
                    "spots:spots": ["#fdf4dd"],
                    "stem:#f6ebcd/#d2bd92": ["#f0e6c6", "#dbc7a6 #b09267 #bda076 #917953"],
                },
            },
            "small": {
                "src": "rocks-501.3",
                "areas": [("stem", (10, 120, 110, 220))],
                "size": ("h", 0.226),
                "minline": 14,
                "roles": {
                    "cap:red": ["#d72819", "#b11609 #671408"],
                    "spots:spots": ["#fdf4dd"],
                    "stem:#f6ebcd/#d2bd92": ["#f0e6c6", "#dbc7a6 #b09267 #bda076 #917953"],
                },
            },
        },
        "bones": [{"id": "large"}, {"id": "small", "parent": "large", "at": (300, 412)}],
        "shadow": (92, 10),
        "grips": {"stem": (192, 330, 0)},
    },
    # The rest of the things to hold.
    "bow": {
        "thin": 0.8,
        "parts": {
            "bow": {
                "src": "redo1-501.0",
                "turn": 90,
                "size": ("h", 1.4),
                "grow": 0.75,
                "minline": 40,
                "roles": {
                    "wood:wood": ["#986d38 #906733", "#644723 #57391c", ""],
                    "grip:leather=dark-brown": ["#4b3115", "#39240f"],
                    "string:string=cream": ["#e1d8b4 #b09f75"],
                },
                "areas": [("string", (0, 45, 14, 915)), ("grip", (120, 402, 190, 600))],
                "bare": ["string"],
                "pivot": (8, 480),
            }
        },
        "shadow": (290, 8),
        "grips": {"handle": (155, 500, 0)},
    },
    "shield": {
        "parts": {
            "shield": {
                "src": "archery-501.3",
                "size": ("h", 0.8),
                "minline": 24,
                "hole": 60,
                "paint": [
                    ("#1d699c", (150, 66, 232, 494)),
                    ("#1d699c", (56, 203, 328, 287)),
                    ("#c69b34", [(0, 300), (193, 190), (386, 300), (386, 400), (193, 290), (0, 400)], "#1d699c #0f4e78"),
                    ("#1d140b", [(0, 298), (193, 188), (386, 298), (386, 304), (193, 194), (0, 304)], "#1d699c #0f4e78 #c69b34"),
                    ("#1d140b", [(0, 398), (193, 288), (386, 398), (386, 404), (193, 294), (0, 404)], "#1d699c #0f4e78 #c69b34"),
                ],
                "roles": {
                    "field:blue": ["#1d699c", "#0f4e78"],
                    "emblem:band": ["#c69b34"],
                    "rim:steel": ["#9da0a5 #cbcdd1", "#7f7f81 #5d5d5d"],
                },
            }
        },
        "shadow": (95, 9),
        "grips": {"middle": (193, 250, 0)},
    },
    "lantern": {
        "thin": 0.85,
        "parts": {
            "lantern": {
                "src": "redo1-501.1",
                "size": ("h", 0.46),
                "dark": 34,
                "minline": 14,
                "roles": {
                    "frame:iron": ["#4d4f4d #5a5c5b", "#3d3f3d", "#6d6f6f"],
                    "glow:glow": ["#f9d13f #fbe544", "#edb72e #d39d2e", "#fadf8a #fdf0b8"],
                },
            }
        },
        "grips": {"ring": (190, 26, 0)},
    },
    # Plants. Their pieces sway in the rustle clip.
    "gnarled-tree": {
        "speck": 150,
        "parts": {
            "trunk": {
                "src": "gnarled-trunk-501.0",
                "size": ("h", 4.6),
                "minline": 90,
                "wide": 17,
                "blur": 3,
                "pivot": (375, 1070),
                "roles": {"bark:bark": ["#614d35 #644f37 #5c4831", "#4a3825 #433221 #3c2e1d"]},
            },
            "clumpBig": leaves("gnarled-leaves-501.0", 4.3, "#006d43 #006b41 #005d37", "#00522f #004f2d #002919", back=True, pivot=(407, 400), role="leaves:leaves=teal"),
            "clumpWide": leaves("gnarled-leaves-501.2", 2.9, "#2d9a2b #2a9c2c", "#0e811f #107d1c #1e6d1d #002919", pivot=(346, 270), role="leaves:leaves=teal"),
            "clumpSmall": leaves("gnarled-leaves-501.1", 2.4, "#2d9a2b #2b9d2e", "#0e7f1b #178420 #1c6a1f #002919", pivot=(254, 260), role="leaves:leaves=teal"),
        },
        "bones": [
            {"id": "trunk", "part": "trunk", "sway": (0.4,)},
            {"id": "back", "part": "clumpBig", "parent": "trunk", "at": (420, 200), "sway": (1.2, 0.025)},
            {"id": "left", "part": "clumpWide", "parent": "trunk", "at": (90, 270), "sway": (2, 0.03)},
            {"id": "right", "part": "clumpSmall", "parent": "trunk", "at": (735, 300), "sway": (2.3, 0.035)},
            {"id": "top", "part": "clumpWide", "parent": "trunk", "at": (470, 30), "scale": 0.9, "sway": (2.6, 0.035)},
        ],
        "order": ["back", "trunk", "left", "right", "top"],
        "shadow": (500, 34),
    },
    "pine": {
        "speck": 900,
        "parts": {
            "trunk": {
                "src": "pine-501.1",
                "size": ("h", 4.8),
                "minline": 90,
                "roles": {"bark:bark": ["#6d4829 #6b4627", "#523821 #47301b"]},
            },
            **{f"tier{i + 1}": pine_tier(i, PINE_TOPS) for i in range(4)},
        },
        "bones": [
            {"id": "trunk", "sway": (0.4,)},
            *(
                {
                    "id": f"tier{i + 1}",
                    "parent": "trunk",
                    "off": (0, -(0.6 + 5.0 * (1204 - PINE_TOPS[i] - 60) / 1204) * 457),
                    "sway": (2.2 - 0.4 * i, 0.02),
                }
                for i in (3, 2, 1, 0)
            ),
        ],
        "shadow": (330, 30),
    },
    "birch": {
        "speck": 100,
        "parts": {
            "trunk": {
                "src": "birch-501.0",
                "size": ("h", 5.4),
                "minline": 20,
                "grow": 0.5,
                "roles": {"bark:birch-bark": ["#f2f3ef #e3e3dd", "#c9cac6 #aeaca9"]},
            },
            "clumpBig": leaves("birch-leaves-501.2", 3.4, "#98d335 #8eca31", "#619d12 #6ca81d", back=True, pivot=(379, 250), role="leaves:leaves=light-green"),
            "clumpMedium": leaves("birch-leaves-501.0", 2.5, "#9ad433 #8ec732", "#619d12 #6ca61e", pivot=(333, 260), role="leaves:leaves=light-green"),
            "clumpSmall": leaves("birch-leaves-501.1", 1.9, "#98d332 #8dc930", "#5f9f14 #69a718", pivot=(216, 170), role="leaves:leaves=light-green"),
        },
        "bones": [
            {"id": "trunk", "sway": (0.6,)},
            {"id": "back", "part": "clumpBig", "parent": "trunk", "at": (250, 210), "sway": (1.8, 0.03)},
            {"id": "left", "part": "clumpMedium", "parent": "trunk", "at": (60, 290), "sway": (3, 0.04)},
            {"id": "right", "part": "clumpSmall", "parent": "trunk", "at": (440, 310), "sway": (3.4, 0.04)},
            {"id": "top", "part": "clumpMedium", "parent": "trunk", "at": (270, 20), "scale": 0.9, "sway": (3.2, 0.04)},
        ],
        "order": ["back", "trunk", "left", "right", "top"],
        "shadow": (300, 28),
    },
    "bush": {
        "speck": 60,
        "parts": {
            "clumpBig": leaves("bush-501.0", 1.15, "#4aa13b #499d3a", "#2a6b21 #357728", back=True, paint=[(None, (0, 590, 632, 671), BUSH_SHADOW)]),
            "clumpMedium": leaves("bush-501.1", 0.95, "#49a03a #4a9f3b", "#2b6c22 #3b7f2d", paint=[(None, (0, 400, 415, 473), BUSH_SHADOW)]),
            "clumpSmall": leaves("bush-501.2", 0.75, "#4ba139 #4b9f39", "#276b1f #2a651e", paint=[(None, (0, 220, 317, 282), BUSH_SHADOW)]),
        },
        "bones": [
            {"id": "back", "part": "clumpBig", "sway": (1, 0.02)},
            {"id": "right", "part": "clumpMedium", "parent": "back", "off": (195, 6), "sway": (2, 0.03)},
            {"id": "left", "part": "clumpSmall", "parent": "back", "off": (-200, 10), "sway": (2.4, 0.035)},
        ],
        "shadow": (390, 22),
    },
    "fern": {
        "speck": 20,
        "parts": {
            "frondTall": {"src": "fern-501.0", "size": ("h", 0.95), "smooth": 1.4, "minline": 40, "pivot": (173, 925), "roles": {"leaves:leaves": FERN}},
            "frondRight": {"src": "fern-501.1", "size": ("h", 0.78), "smooth": 1.4, "minline": 40, "turn": -14, "pivot": (148, 725), "roles": {"leaves:leaves": FERN}},
            "frondLeft": {"src": "fern-501.1", "mirror": True, "size": ("h", 0.78), "smooth": 1.4, "minline": 40, "turn": 20, "pivot": (148, 725), "roles": {"leaves:leaves": FERN}},
            "frondYoung": {"src": "fern-501.2", "size": ("h", 0.6), "smooth": 1.4, "minline": 40, "pivot": (102, 560), "roles": {"leaves:leaves": FERN}},
        },
        "bones": [
            {"id": "tall", "part": "frondTall", "sway": (2, 0.01)},
            {"id": "right", "part": "frondRight", "parent": "tall", "off": (10, 2), "sway": (4, 0.02)},
            {"id": "left", "part": "frondLeft", "parent": "tall", "off": (-8, 2), "sway": (4, 0.02)},
            {"id": "young", "part": "frondYoung", "parent": "tall", "off": (4, 5), "sway": (5, 0.02)},
        ],
        "shadow": (110, 10),
    },
    "flowers": {
        "thin": 0.85,
        "speck": 10,
        "parts": {
            "daisy": flower(2, 0.5, (165, 640), **{"daisy_petals=white": ["#f8f7f1", "#e9e6d4 #adaba1"], "middle_#f6c420/#cc9418": ["#f5c70c", "#dfa506"]}),
            "bell": flower(0, 0.62, (88, 795), **{"bell_petals": ["#428fee #3787e8", "#2979d5 #155bb0"]}),
            "poppy": flower(1, 0.52, (163, 667), **{"poppy_petals=red": ["#dc2010 #ce160b", "#bd0a07 #940905"]}),
            "buttercup": flower(3, 0.394, (105, 503), **{"buttercup_petals=yellow": ["#f7d412 #eac20a", "#d6ae02 #b89406"]}),
        },
        "bones": [
            {"id": "daisy", "sway": (4, 0.01)},
            {"id": "bell", "parent": "daisy", "off": (-105, -5), "sway": (5, 0.01)},
            {"id": "poppy", "parent": "daisy", "off": (108, -4), "sway": (4.5, 0.01)},
            {"id": "buttercup", "parent": "daisy", "off": (52, 6), "sway": (6, 0.01)},
        ],
        "shadow": (150, 9),
    },
    "tall-grass": {
        "speck": 20,
        "parts": {
            "tall": {"src": "grass-501.0", "size": ("h", 0.72), "minline": 45, "roles": {"grass:leaves": GRASS}},
            "right": {"src": "grass-501.1", "size": ("h", 0.54), "minline": 45, "roles": {"grass:leaves": GRASS}},
            "left": {"src": "grass-501.2", "size": ("h", 0.46), "mirror": True, "minline": 45, "roles": {"grass:leaves": GRASS}},
        },
        "bones": [
            {"id": "tall", "sway": (2.5, 0.02)},
            {"id": "right", "parent": "tall", "off": (115, 5), "sway": (3.5, 0.03)},
            {"id": "left", "parent": "tall", "off": (-105, 6), "sway": (4, 0.03)},
        ],
        "shadow": (190, 11),
    },
    # More things to hold and to stage a scene with.
    "hammer": {
        "parts": {
            "hammer": {
                "src": "extra1-501.1",
                "turn": -90,
                "size": ("h", 0.95),
                "minline": 24,
                "roles": {
                    "head:steel": ["#a3a4a6", "#6c6b6f #848689", "#cecfd1"],
                    "wood:wood": ["#9d6b3d #8c5e32", "#7e5227"],
                    "grip:leather": ["#5d381f", "#4a2914"],
                },
                "areas": [("wood", (100, 200, 145, 730)), ("grip", (90, 752, 155, 854))],
            }
        },
        "shadow": (200, 9),
        "grips": {"handle": (121, 790, 0), "middle": (121, 450, 0)},
    },
    "spear": {
        "parts": {
            "spear": {
                "src": "extra1-501.0",
                "size": ("h", 2.0),
                "minline": 60,
                "roles": {
                    "blade:steel": ["#cbcdd1", "#97999c #898c91", ""],
                    "wood:wood": ["#9a693c", "#7b5228 #6f4a27"],
                },
            }
        },
        "shadow": (26, 6),
        "grips": {"middle": (39, 560, 0), "lower": (39, 800, 0)},
    },
    "crown": {
        "thin": 0.85,
        "parts": {
            "crown": {
                "src": "extra1-501.3",
                "size": ("w", 0.3),
                "minline": 14,
                "roles": {
                    "metal:gold": ["#f1bf2b #e4b129 #d49f1f", "#815505 #b8841a #9e7318", ""],
                    "gem:crystal=red": ["#be0d15", "", "#f99495"],
                },
            }
        },
        "grips": {"rim": (40, 160, 0)},
    },
    "horn": {
        "thin": 0.85,
        "parts": {
            "horn": {
                "src": "extra1-501.2",
                "size": ("w", 0.42),
                "minline": 16,
                "hole": 60,
                "roles": {
                    "horn:paper": ["#f0e2bd", "#d1bd94 #a69573"],
                    "metal:gold": ["#f1bd2d", "#cb9617 #754e04"],
                    "strap:leather": ["#6d4428", "#53351d"],
                },
            }
        },
        "grips": {"middle": (170, 205, 90)},
    },
    "sack": {
        "speck": 60,
        "parts": {
            "sack": {
                "src": "extra2-501.2",
                "size": ("h", 0.8),
                "minline": 22,
                "roles": {
                    "sack:sack=tan": ["#ad8754 #a47f4a #977341", "#816030 #775627", "#be9a69"],
                    "cord:rope=brown": ["#6a4a20", "#47300f"],
                },
                "areas": [("sack", (0, 175, 374, 552)), ("sack", (0, 0, 374, 80))],
            }
        },
    },
    "crystals": {
        "speck": 40,
        "parts": {
            "crystals": {
                "src": "extra2-501.1",
                "areas": [("crystal", (0, 0, 330, 525))],
                "size": ("h", 0.85),
                "line": 0.3,
                "dark": 30,
                "minline": 30,
                "roles": {
                    "crystal:crystal": ["#00aafe #0099ff #1fc1fe", "#0074fb #005df6 #0088fe", "#50dfff #acf2ff"],
                    "stone:stone": ["#9b9b97 #86867f", "#5f6261"],
                },
            }
        },
    },
    "gravestone": {
        "speck": 80,
        "parts": {
            "stone": {
                "src": "extra2-501.3",
                "size": ("h", 1.0),
                "minline": 40,
                "line": 0.6,
                "blur": 1.5,
                "roles": {
                    "stone:stone": ["#95978f #93948d", "#75766f #62635a", "#b8b7af #a5a39c"],
                    "moss:moss": ["#65782b", "#4c5c1f"],
                },
            }
        },
    },
    "banner": {
        "speck": 60,
        "parts": {
            "pole": {
                "src": "extra2-501.0",
                "size": ("h", 2.6),
                "minline": 40,
                "paint": [("#764718", (56, 118, 86, 760))],
                "erase": [(89, 118, 270, 760)],
                "roles": {
                    "wood:wood": ["#825120 #a06c32", "#6a3d13 #57310a #764718"],
                    "edge:gold": ["#dd9922", "#be7e19"],
                },
                "pivot": (66, 885),
            },
            "cloth": {
                "src": "extra2-501.0",
                "size": ("h", 2.6),
                "minline": 40,
                "erase": [(0, 0, 270, 116), (0, 0, 73, 894), (0, 742, 270, 894)],
                "roles": {
                    "cloth:red": ["#b62414", "#881d0a"],
                    "edge:gold": ["#dd9922", "#be7e19"],
                },
                "pivot": (156, 118),
            },
        },
        "bones": [
            {"id": "pole", "sway": (0.3,)},
            {"id": "cloth", "parent": "pole", "at": (156, 116), "sway": (2.5, 0.02)},
        ],
        "shadow": (46, 8),
        "grips": {"pole": (66, 640, 0)},
    },
}
