# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Turns the generated images of the explorer into flat pictures for Linocut.

Usage: uv run --script prep.py <images> <out>

Each pixel gets exactly one color of `COLORS`, so that `linocut redraw` finds
the same roles in every piece. The script also paints what the images lack, such
as the jacket behind the armhole, and strengthens lines that are too thin to
survive the redraw. The coordinates are in the pixels of the cropped images.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)

COLORS = {
    "outline": "#120c0a",
    "skin": "#f1b274",
    "skin-shadow": "#c98a55",
    "lips": "#d27f4a",
    "hair": "#53361e",
    "hair-shadow": "#38220f",
    "brow": "#7a1fa0",
    "eye-white": "#fbf4e6",
    "iris": "#20a040",
    "jacket": "#2c7ac8",
    "jacket-shadow": "#0a4d98",
    "shirt": "#f7ebc8",
    "shirt-shadow": "#d6c08e",
    "scarf": "#dc342d",
    "scarf-shadow": "#a32622",
    "trousers": "#c49e67",
    "trousers-shadow": "#94713f",
    "belt": "#5b3220",
    "boot": "#a05c20",
    "boot-shadow": "#74400f",
    "sock": "#4a3046",
    "boot-sole": "#38231a",
    "boot-welt": "#5a3c29",
    "metal": "#8d8a86",
}
NAMES = list(COLORS)
RGB = np.array([[int(c[i : i + 2], 16) for i in (1, 3, 5)] for c in COLORS.values()])
OUTLINE = NAMES.index("outline")
# The images are enlarged before each pixel gets a role, so that the borders of
# the roles come out smooth. The coordinates below are before that.
ZOOM = 2


def disc(r):
    y, x = np.mgrid[-r : r + 1, -r : r + 1]
    return x * x + y * y <= r * r + r


class Piece:
    """An image as one role for each pixel. -1 is transparent."""

    def __init__(
        self, name, box, roles, *, line=0.62, pale=0.1, faint=14, reach=4, turn=0, details=()
    ):
        """`roles` maps each role to its colors in the image.

        A pixel is a line if it is darker than `line` times its surroundings,
        or `line + pale` times where it continues
        a line. Lines with an area below `faint` are dropped.
        `details` has a role and a box for each dark detail that isn't a line.
        """
        image = Image.open(SRC / name).convert("RGBA")
        if turn:
            image = image.rotate(turn, Image.BICUBIC)
        image = image.crop(box)
        image = image.resize((image.width * ZOOM, image.height * ZOOM), Image.BICUBIC)
        pixels = np.array(image).astype(float)
        self.rgb = pixels[..., :3]
        self.solid = largest(ndimage.binary_opening(pixels[..., 3] > 140, disc(2 * ZOOM)))
        rgb = np.where(self.solid[..., None], self.rgb, 255)
        self.light = rgb @ [0.299, 0.587, 0.114]

        distances = np.stack(
            [
                np.min(
                    [((rgb - np.array(c)) ** 2).sum(-1) for c in colors], axis=0
                )
                for colors in roles.values()
            ]
        )
        ids = np.array([NAMES.index(r) for r in roles])
        nearest = ids[distances.argmin(0)]

        # A line is darker than what surrounds it, also when it is thin and pale.
        around = ndimage.grey_closing(self.light, size=2 * reach * ZOOM + 1)
        # A pale part counts too if it continues a clear line.
        clear = (self.light < line * around) & (around > 45)
        pale = (self.light < (line + pale) * around) & (around > 45)
        lines = ndimage.binary_propagation(clear, np.ones((3, 3)), pale)
        lines = drop_small(lines, faint * ZOOM**2)
        thin = lines & ~ndimage.binary_opening(lines, disc(1))
        lines |= ndimage.binary_dilation(thin, disc(1))
        dark = nearest == OUTLINE
        for role, (x0, y0, x1, y1) in details:
            part = np.zeros_like(lines)
            part[y0 * ZOOM : y1 * ZOOM, x0 * ZOOM : x1 * ZOOM] = True
            part &= (self.light > 26) & (self.light < 85)
            part = biggest(ndimage.binary_opening(part, disc(3)))
            lines &= ~part
            dark &= ~part
            nearest[part] = NAMES.index(role)

        # Each other pixel takes the role that is most common around it. This
        # removes the mixed colors along the lines and the noise in the fills.
        fills = [i for i in ids if i != OUTLINE]
        clean = ~lines & ~dark & self.solid
        votes = [
            ndimage.gaussian_filter(((nearest == i) & clean).astype(float), 1.6 * ZOOM)
            for i in fills
        ]
        self.role = np.array(fills)[np.argmax(votes, axis=0)]
        self.role[lines | dark] = OUTLINE
        # The outline of the image is pale in places. Close it.
        inner = ndimage.binary_erosion(self.solid, disc(2 * ZOOM), border_value=1)
        self.role[self.solid & ~inner] = OUTLINE
        # A brow has no outline of its own.
        brow = self.role == NAMES.index("brow")
        if brow.any() and details:
            brow = ndimage.binary_dilation(brow, disc(4 * ZOOM)) & self.of("outline")
            self.role[brow] = NAMES.index("brow")
        self.role[~self.solid] = -1

    def mask(self, *points):
        image = Image.new("1", self.role.shape[::-1])
        ImageDraw.Draw(image).polygon([(x * ZOOM, y * ZOOM) for x, y in points], fill=1)
        return np.array(image)

    def of(self, *names):
        return np.isin(self.role, [NAMES.index(n) for n in names])

    def set(self, where, role):
        self.role[where] = NAMES.index(role)

    def fill(self, role, *points, only=None):
        where = self.mask(*curve(points))
        self.set(where & self.of(*only) if only else where, role)

    def fill_flat(self, role, *points):
        self.set(self.mask(*points), role)

    def line(self, *points, width=4, role="outline", over=None):
        image = Image.new("1", self.role.shape[::-1])
        path = [(x * ZOOM, y * ZOOM) for x, y in curve(points)]
        ImageDraw.Draw(image).line(path, fill=1, width=width * ZOOM, joint="curve")
        where = np.array(image)
        self.set(where & self.of(*over) if over else where, role)

    def erase(self, *points):
        self.role[self.mask(*points)] = -1

    def swap(self, old, new, *box):
        """Gives a role that belongs only inside `box` its real role outside."""
        inside = np.zeros_like(self.solid)
        x0, y0, x1, y1 = box
        inside[y0 * ZOOM : y1 * ZOOM, x0 * ZOOM : x1 * ZOOM] = True
        self.set(self.of(old) & ~inside, new)

    def split(self, base, shadow, level, soft=14):
        """Divides a fill in two at a brightness, with a smooth border."""
        where = self.of(base, shadow)
        weight = ndimage.gaussian_filter(where.astype(float), soft)
        light = ndimage.gaussian_filter(np.where(where, self.light, 0), soft)
        self.set(where, base)
        self.set(where & (light / np.maximum(weight, 1e-6) < level), shadow)

    def shade_back(self, base, shadow, width, top, bottom):
        """A shadow along the back edge. `width` has (y, width) points."""
        ys, ws = zip(*width)
        for y in range(top * ZOOM, bottom * ZOOM):
            xs = np.flatnonzero(self.role[y] >= 0)
            if len(xs):
                part = self.role[y, xs[0] : xs[0] + round(np.interp(y / ZOOM, ys, ws) * ZOOM)]
                part[part == NAMES.index(base)] = NAMES.index(shadow)

    def save(self, name, islands=240):
        # Small islands of a fill take the role around them.
        for i in np.unique(self.role):
            if i in (-1, OUTLINE):
                continue
            where = self.role == i
            small = where & ~drop_small(where, islands)
            if small.any():
                keep = ~small & (self.role >= 0) & (self.role != OUTLINE)
                near = ndimage.distance_transform_edt(
                    ~keep, return_distances=False, return_indices=True
                )
                self.role[small] = self.role[tuple(n[small] for n in near)]
        out = np.zeros((*self.role.shape, 4), np.uint8)
        out[..., :3] = RGB[self.role]
        out[..., 3] = np.where(self.role >= 0, 255, 0)
        Image.fromarray(out).save(OUT / f"{name}.png")
        used = [NAMES[i] for i in np.unique(self.role) if i >= 0]
        print(name, self.role.shape[::-1], used)


def largest(solid):
    """The main shape, without the thin sketch lines around it."""
    core = biggest(ndimage.binary_opening(solid, disc(4 * ZOOM)))
    return ndimage.binary_dilation(core, disc(7 * ZOOM)) & solid


def biggest(where):
    labels, _ = ndimage.label(where)
    sizes = np.bincount(labels.ravel())
    sizes[0] = 0
    return labels == sizes.argmax()


def drop_small(where, size):
    labels, _ = ndimage.label(where, np.ones((3, 3)))
    sizes = np.bincount(labels.ravel())
    sizes[0] = 0
    return (sizes >= size)[labels]


def curve(points, steps=16):
    """A smooth curve through the points."""
    p = np.array([points[0], *points, points[-1]], float)
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for u in np.linspace(0, 1, steps, endpoint=False):
            out.append(
                b + 0.5 * ((c - a) * u + (2 * a - 5 * b + 4 * c - d) * u**2
                + (3 * b - a - 3 * c + d) * u**3)
            )  # fmt: skip
    return [tuple(q) for q in [*out, p[-1]]]


BLACK = [(4, 2, 0), (14, 10, 10)]
SKIN = {"skin": [(241, 178, 116)], "skin-shadow": [(200, 138, 83)]}
FACE = {
    "outline": BLACK,
    **SKIN,
    "lips": [(210, 127, 74)],
    "hair": [(83, 54, 30), (66, 43, 23)],
    "brow": [(58, 31, 12)],
    "eye-white": [(246, 236, 220), (225, 214, 200)],
    "iris": [(90, 47, 10), (70, 36, 8)],
}
JACKET = {
    "jacket": [(44, 122, 200), (48, 122, 208)],
    "jacket-shadow": [(10, 77, 152), (24, 94, 170), (2, 88, 180)],
}


def head_side():
    p = Piece("heads-401.png", (0, 0, 1030, 1280), FACE, line=0.66, pale=0.14, faint=40, details=[("brow", (735, 425, 880, 490)), ("iris", (803, 510, 828, 542)), ("iris", (803, 542, 828, 588))])
    p.swap("brow", "hair", 725, 420, 885, 492)
    p.swap("iris", "hair", 795, 508, 832, 590)
    p.swap("eye-white", "skin", 750, 505, 830, 590)
    p.swap("lips", "skin-shadow", 795, 725, 910, 800)
    p.split("hair", "hair-shadow", 47)
    p.erase((0, 1010), (352, 1010), (360, 1080), (625, 1080), (640, 1010), (1030, 1010), (1030, 1280), (0, 1280))
    p.save("head-side")


def head_front():
    p = Piece("heads-401.png", (1030, 0, 2048, 1280), FACE, line=0.66, pale=0.14, faint=40, details=[("brow", (280, 470, 435, 520)), ("brow", (540, 462, 700, 512)), ("iris", (345, 542, 408, 608)), ("iris", (575, 535, 640, 606))])
    for role, real, y0, y1 in [
        ("brow", "hair", 460, 520),
        ("iris", "hair", 530, 610),
        ("eye-white", "skin", 530, 612),
    ]:
        left = p.of(role)
        p.swap(role, real, 270, y0, 700, y1)
        # Between the eyes there is only skin.
        p.set(left & p.mask((440, y0), (540, y0), (540, y1), (440, y1)), "skin")
    p.swap("lips", "skin-shadow", 400, 750, 590, 815)
    p.split("hair", "hair-shadow", 47)
    # Only the straight part of the neck, because the jacket hides the rest.
    p.erase((0, 960), (368, 960), (374, 1090), (620, 1090), (626, 960), (1018, 960), (1018, 1280), (0, 1280))
    p.save("head-front")


def torso():
    roles = {
        "outline": BLACK,
        **JACKET,
        "scarf": [(220, 52, 45)],
        "scarf-shadow": [(163, 38, 34), (180, 40, 34)],
        "shirt": [(247, 235, 200)],
        "shirt-shadow": [(214, 192, 142)],
    }
    p = Piece("torso-412.png", (260, 100, 1030, 1520), roles)
    # Close the armhole. The arm covers it, except in a wide swing.
    hole = ndimage.binary_fill_holes(p.role >= 0) & (p.role < 0)
    ring = ndimage.binary_dilation(hole, disc(8 * ZOOM))
    p.set(hole | (ring & p.of("outline")), "jacket")
    p.shade_back(
        "jacket", "jacket-shadow", [(350, 10), (520, 60), (1000, 52), (1400, 70)], 345, 1400
    )
    # The shirt ends in the trousers, so that the belt shows.
    p.erase((608, 1236), (686, 1239), (686, 1420), (608, 1420))
    p.line((604, 1234), (650, 1239), (690, 1237), width=5)
    p.line((688, 1230), (689, 1290), (690, 1330), width=5, over=["jacket-shadow"])
    p.save("torso")


def leg():
    roles = {
        "outline": BLACK,
        "trousers": [(196, 158, 103)],
        "trousers-shadow": [(150, 116, 68), (168, 132, 82)],
        "belt": [(91, 50, 32)],
        "metal": [(150, 150, 155)],
    }
    p = Piece("leg-411.png", (260, 20, 640, 1440), roles, line=0.82, faint=40)
    p.erase((0, 1393), (85, 1393), (140, 1396), (230, 1392), (380, 1380), (380, 1420), (0, 1420))
    p.erase((0, 0), (380, 0), (380, 40), (300, 27), (190, 18), (80, 26), (0, 40))
    # The buckle would stick out in front of the jacket.
    p.erase((338, 0), (380, 0), (380, 122), (352, 122), (338, 100))
    p.line((337, 28), (338, 60), (340, 104), (351, 126), width=4, over=["trousers", "trousers-shadow", "belt", "metal"])
    p.set(p.of("metal"), "belt")
    p.shade_back(
        "trousers",
        "trousers-shadow",
        [(100, 6), (260, 34), (420, 20), (760, 30), (1000, 26), (1290, 34)],
        100,
        1330,
    )
    p.save("leg")


def arm():
    roles = {"outline": BLACK, **JACKET, "skin": [(250, 190, 140)], "skin-shadow": [(205, 145, 100)]}
    p = Piece("arm-411.png", (230, 80, 530, 1490), roles)
    q = Piece("arm-411.png", (230, 80, 530, 1490), roles)
    p.erase((0, 1160), (55, 1160), (110, 1151), (170, 1143), (246, 1129), (300, 1118), (300, 1410), (0, 1410))
    p.role[p.of("skin", "skin-shadow")] = -1
    p.role[~largest(p.role >= 0)] = -1
    p.save("arm")

    # The wrist continues behind the cuff.
    q.erase((0, 0), (300, 0), (300, 1128), (245, 1140), (138, 1158), (0, 1170))
    q.fill_flat("outline", (134, 1080), (249, 1080), (249, 1150), (134, 1166))
    q.fill_flat("skin-shadow", (139, 1085), (244, 1085), (244, 1152), (139, 1168))
    q.role[~largest(q.role >= 0)] = -1
    q.save("hand")


def hand_open():
    roles = {"outline": BLACK, "skin": [(251, 186, 122)], "skin-shadow": [(222, 152, 92)]}
    p = Piece("open-411.png", (180, 20, 770, 1120), roles, faint=110)
    p.erase((0, 950), (590, 950), (590, 1100), (0, 1100))
    p.save("hand-open")


def boot():
    roles = {
        "outline": BLACK,
        "boot": [(160, 92, 32)],
        "boot-sole": [(56, 35, 26)],
        "boot-welt": [(80, 53, 36)],
        "metal": [(110, 105, 100)],
    }
    p = Piece("boot-411.png", (120, 60, 1060, 900), roles, line=0.6, turn=5.3)
    p.shade_back("boot", "boot-shadow", [(180, 60), (400, 70), (620, 60)], 160, 700)
    top = p.mask((0, 0), (312, 0), (312, 245), (0, 245))
    p.set(top & p.of("boot-sole", "boot-welt"), "sock")
    p.save("boot")


head_side()
head_front()
torso()
leg()
arm()
hand_open()
boot()
