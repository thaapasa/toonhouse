"""Turns generated images into flat pictures for `linocut redraw`.

Each pixel gets exactly one color role, so that Linocut finds the same roles in
every piece of a character. The `prep.py` of a character imports this module. See
assets/jointed-characters.md.

The coordinates are in the pixels of the cropped image. They are also the pixels
of the finished SVG, so they are the ones to use in rig.json.
"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

# The images are enlarged before each pixel gets a role, so that the borders of
# the roles come out smooth. `redraw.py` undoes it.
ZOOM = 2


class Roles:
    """The roles of a character and their colors, from its roles.json.

    The value of a role is its color, or its color and a stand-in color for the
    redraw. Linocut mixes up colors that are close, such as brown hair and a
    brown belt, so one of them needs a stand-in.
    """

    def __init__(self, path):
        table = json.loads(Path(path).read_text())
        self.names = list(table)
        source = [c if isinstance(c, str) else c[1] for c in table.values()]
        self.rgb = np.array([[int(c[i : i + 2], 16) for i in (1, 3, 5)] for c in source])
        self.outline = self.names.index("outline")

    def __getitem__(self, name):
        return self.names.index(name)


def disc(r):
    y, x = np.mgrid[-r : r + 1, -r : r + 1]
    return x * x + y * y <= r * r + r


class Piece:
    """An image as one role for each pixel. -1 is transparent."""

    def __init__(
        self,
        roles,
        path,
        box,
        colors,
        *,
        line=0.62,
        pale=0.1,
        faint=14,
        reach=4,
        turn=0,
        bold=1.5,
        rim=1.5,
        flip=False,
    ):
        """`box` is the crop: left, top, right, bottom.

        `colors` maps each role to its colors in the image, as (r, g, b). A
        pixel takes the role of the nearest color. `outline` is one of them.

        A pixel is a line if it is darker than `line` times its surroundings,
        or `line + pale` times where it continues a line. Raise `line` if lines
        are missing, and lower it if shadows become lines. Lines with an area
        below `faint` are dropped. `turn` rotates the image first, in degrees.
        `bold` is how many pixels to add to each side of the lines when the
        piece is saved, and `rim` how many more to add around the piece. An edge
        that `erase` or `keep` cut has no line, so it gets no rim.
        """
        self.roles = roles
        self.bold = bold
        self.rim = rim
        image = Image.open(path).convert("RGBA")
        if flip:
            image = image.transpose(Image.FLIP_LEFT_RIGHT)
        if turn:
            image = image.rotate(turn, Image.BICUBIC)
        image = image.crop(box)
        image = image.resize((image.width * ZOOM, image.height * ZOOM), Image.BICUBIC)
        pixels = np.array(image).astype(float)
        self.solid = largest(ndimage.binary_opening(pixels[..., 3] > 140, disc(2 * ZOOM)))
        rgb = np.where(self.solid[..., None], pixels[..., :3], 255)
        self.light = rgb @ [0.299, 0.587, 0.114]
        distances = np.stack(
            [
                np.min([((rgb - np.array(c)) ** 2).sum(-1) for c in cs], axis=0)
                for cs in colors.values()
            ]
        )
        ids = np.array([roles[r] for r in colors])
        nearest = ids[distances.argmin(0)]

        # A line is darker than what surrounds it, also when it is thin and pale.
        around = ndimage.grey_closing(self.light, size=2 * reach * ZOOM + 1)
        clear = (self.light < line * around) & (around > 45)
        weak = (self.light < (line + pale) * around) & (around > 45)
        lines = ndimage.binary_propagation(clear, np.ones((3, 3)), weak)
        lines = drop_small(lines, faint * ZOOM**2)
        thin = lines & ~ndimage.binary_opening(lines, disc(1))
        lines |= ndimage.binary_dilation(thin, disc(1))
        dark = nearest == roles.outline

        # Each other pixel takes the role that is most common around it. This
        # removes the mixed colors along the lines and the noise in the fills.
        fills = [i for i in ids if i != roles.outline]
        clean = ~lines & ~dark & self.solid
        votes = [
            ndimage.gaussian_filter(((nearest == i) & clean).astype(float), 1.6 * ZOOM)
            for i in fills
        ]
        self.role = np.array(fills)[np.argmax(votes, axis=0)]
        self.role[lines | dark] = roles.outline
        # The outline of the image is pale in places. Close it.
        inner = ndimage.binary_erosion(self.solid, disc(2 * ZOOM), border_value=1)
        self.role[self.solid & ~inner] = roles.outline
        self.role[~self.solid] = -1

    def copy(self):
        other = object.__new__(Piece)
        other.__dict__ = {
            k: v.copy() if isinstance(v, np.ndarray) else v for k, v in self.__dict__.items()
        }
        return other

    def mask(self, *points, smooth=False):
        """The inside of a polygon, or of a smooth curve through the points."""
        image = Image.new("1", self.role.shape[::-1])
        path = curve([*points, points[0]]) if smooth else points
        ImageDraw.Draw(image).polygon([(x * ZOOM, y * ZOOM) for x, y in path], fill=1)
        return np.array(image)

    def of(self, *names):
        return np.isin(self.role, [self.roles[n] for n in names])

    def set(self, where, role):
        """Paints a mask. The role `None` makes it transparent."""
        self.role[where] = -1 if role is None else self.roles[role]

    def fill(self, role, *points, only=None, smooth=False):
        """Paints a polygon, or only the pixels in it that have a role of `only`."""
        where = self.mask(*points, smooth=smooth)
        self.set(where & self.of(*only) if only else where, role)

    def erase(self, *points):
        self.fill(None, *points)

    def keep(self, *points):
        """Erases everything outside a polygon."""
        self.set(~self.mask(*points), None)

    def keep_largest(self):
        """Erases the loose bits."""
        self.set(~largest(self.role >= 0), None)

    def line(self, *points, width=4, role="outline", over=None):
        """A smooth line through the points, or only on top of the roles `over`."""
        image = Image.new("1", self.role.shape[::-1])
        path = [(x * ZOOM, y * ZOOM) for x, y in curve(points)]
        ImageDraw.Draw(image).line(path, fill=1, width=round(width * ZOOM), joint="curve")
        where = np.array(image)
        self.set(where & self.of(*over) if over else where, role)

    def close_holes(self, role, edge=8):
        """Fills the holes, such as an empty armhole, with the line around them."""
        hole = ndimage.binary_fill_holes(self.role >= 0) & (self.role < 0)
        ring = ndimage.binary_dilation(hole, disc(edge * ZOOM))
        self.set(hole | (ring & self.of("outline")), role)

    def split(self, base, shadow, level, soft=14):
        """Divides a fill in two at a brightness from 0 to 255."""
        where = self.of(base, shadow)
        weight = ndimage.gaussian_filter(where.astype(float), soft)
        light = ndimage.gaussian_filter(np.where(where, self.light, 0), soft)
        self.set(where, base)
        self.set(where & (light / np.maximum(weight, 1e-6) < level), shadow)

    def shade_back(self, base, shadow, width, top, bottom, line=None):
        """A shadow along the left edge. `width` has (y, width) points.

        With `line`, the edge becomes smooth and gets a clean line of this width,
        and the shadow covers the small creases next to it.
        """
        ys, ws = zip(*width)
        rows = [y for y in range(top * ZOOM, bottom * ZOOM) if (self.role[y] >= 0).any()]
        edge = np.array([np.flatnonzero(self.role[y] >= 0)[0] for y in rows])
        if line:
            smooth = ndimage.gaussian_filter1d(edge.astype(float), 14 * ZOOM, mode="nearest")
            # The ends stay in place, so that the edge has no step there.
            ends = np.minimum(np.arange(len(rows)), np.arange(len(rows))[::-1]) / (20 * ZOOM)
            edge = np.round(edge + (smooth - edge) * np.clip(ends, 0, 1)).astype(int)
        for y, x in zip(rows, edge):
            part = self.role[y, x : x + round(np.interp(y / ZOOM, ys, ws) * ZOOM)]
            if line:
                self.role[y, :x] = -1
                part[line * ZOOM :] = self.roles[shadow]
                part[: line * ZOOM] = self.roles.outline
            else:
                part[part == self.roles[base]] = self.roles[shadow]

    def squeeze(self, points):
        """Makes the piece narrower. `points` has (y, share of the width)."""
        ys, ws = zip(*points)
        for y in range(self.role.shape[0]):
            k = np.interp(y / ZOOM, ys, ws)
            xs = np.flatnonzero(self.role[y] >= 0)
            if k == 1 or not len(xs):
                continue
            middle = (xs[0] + xs[-1]) / 2
            at = np.round((np.arange(self.role.shape[1]) - middle) / k + middle).astype(int)
            inside = (at >= 0) & (at < self.role.shape[1])
            row = self.role[y].copy()
            self.role[y] = np.where(inside, row[at.clip(0, len(at) - 1)], -1)

    def save(self, folder, name, islands=240):
        """Writes the picture, with the lines at their full width."""
        role, line = self.role, self.roles.outline
        # Small islands of a fill take the role around them.
        for i in np.unique(role):
            if i in (-1, line):
                continue
            where = role == i
            small = where & ~drop_small(where, islands)
            if small.any():
                keep = ~small & (role >= 0) & (role != line)
                near = ndimage.distance_transform_edt(
                    ~keep, return_distances=False, return_indices=True
                )
                role[small] = role[tuple(n[small] for n in near)]
        solid = role >= 0
        if self.bold > 0:
            role[solid & ndimage.binary_dilation(role == line, disc(round(self.bold * ZOOM)))] = line
        if self.rim > 0:
            role[~solid & ndimage.binary_dilation(role == line, disc(round(self.rim * ZOOM)))] = line
        out = np.zeros((*role.shape, 4), np.uint8)
        out[..., :3] = self.roles.rgb[role]
        out[..., 3] = np.where(role >= 0, 255, 0)
        Path(folder).mkdir(parents=True, exist_ok=True)
        Image.fromarray(out).save(Path(folder) / f"{name}.png")
        ys, xs = np.nonzero(role >= 0)
        size = (role.shape[1] // ZOOM, role.shape[0] // ZOOM)
        box = tuple(int(v) // ZOOM for v in (xs.min(), ys.min(), xs.max(), ys.max()))
        used = " ".join(self.roles.names[i] for i in np.unique(role) if i >= 0)
        print(f"{name}: size {size[0]}x{size[1]}, drawn from {box[:2]} to {box[2:]}, {used}")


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
                b
                + 0.5
                * (
                    (c - a) * u
                    + (2 * a - 5 * b + 4 * c - d) * u**2
                    + (3 * b - a - 3 * c + d) * u**3
                )
            )
    return [tuple(q) for q in [*out, p[-1]]]


def folders():
    """The folder of the images and the one for the flat pictures."""
    if len(sys.argv) != 3:
        sys.exit("Usage: prep.py <folder of the images> <folder for the flat pictures>")
    return Path(sys.argv[1]), Path(sys.argv[2])
