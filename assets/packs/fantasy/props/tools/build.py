# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy", "scikit-image"]
# ///
"""Makes the props of the fantasy pack from the cut-out images.

Usage, from the repo root:

    MISE_ENV=art mise exec -- uv run --script \
        assets/packs/fantasy/props/tools/build.py <crops> [<prop>...]

`<crops>` has the pieces of the generated sheets, cut out by `crop.py`. For each
prop in `specs.py`, the script writes a flat picture of each part to
`assets/work/fantasy-props/`, a Linocut config to `<prop>/redraw/`, the redrawn
SVGs and `rig.json`.

The flat picture has one color for each role. The script draws the outline and
the lines again with one width, measured in the units of the drawing, so that a
key and a table have equally thick lines next to each other.
"""

import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from skimage.measure import label, regionprops
from skimage.morphology import skeletonize

sys.path.insert(0, str(Path(__file__).parent))
from colors import MATERIALS, OUTLINE, starting  # noqa: E402
from specs import PROPS  # noqa: E402

# An adult is about 1.75 m and 800 units tall, as in the Adventure pack.
UNITS = 457
# The widths of the outline and of the lines inside it, in units.
EDGE = 4
LINE = 2.7
WORK = Path("assets/work/fantasy-props")
OUT = Path(__file__).parent.parent
SHADES = ("", "-shadow", "-light", "-dark")


def rgb(color):
    return np.array([int(color[i : i + 2], 16) for i in (1, 3, 5)], float)


def lab(pixels):
    """The pixels in Oklab, where the distances match what the eye sees."""
    c = pixels / 255
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    m1 = [[0.4122, 0.5363, 0.0515], [0.2119, 0.6807, 0.1074], [0.0883, 0.2817, 0.6300]]
    m2 = [[0.2105, 0.7936, -0.0041], [1.978, -2.4286, 0.4506], [0.0259, 0.7828, -0.8087]]
    return np.cbrt(c @ np.array(m1).T) @ np.array(m2).T


class Part:
    """A part of a prop, as roles for each pixel."""

    def __init__(self, crops, spec, prop):
        self.spec = spec
        image = Image.open(crops / f"{spec['src']}.png").convert("RGBA")
        self.source = np.array(image.size, float)
        self.turn = spec.get("turn", 0)
        if spec.get("mirror"):
            image = image.transpose(Image.FLIP_LEFT_RIGHT)
        for area in spec.get("erase", []):
            self.paint(image, None, area)
        for color, area, *only in spec.get("paint", []):
            self.paint(image, color, area, *only)
        size = np.array(image.size, float)
        # The size in meters is that of the piece before it is turned.
        side, meters = spec["size"]
        length = {"w": size[0], "h": size[1]}[side]
        # Enough pixels for the lines of a large prop.
        long = min(2400, max(1000, 2 * meters * UNITS * max(size) / length))
        self.zoom = long / max(size)
        self.ppu = length * self.zoom / (meters * UNITS)
        # A premultiplied resize, so that no color leaks in from the empty area.
        image = image.convert("RGBa").resize(
            [round(v * self.zoom) for v in size], Image.LANCZOS
        )
        if self.turn:
            image = image.rotate(self.turn, Image.BICUBIC, expand=True)
        image = image.convert("RGBA")
        # Small things have a little thinner lines, so that they stay readable.
        thin = spec.get("thin", prop.get("thin", 1))
        self.edge, self.line = EDGE * thin * self.ppu, LINE * thin * self.ppu
        self.pad = round(2 * self.edge) + 3
        pixels = np.pad(np.array(image), ((self.pad,) * 2, (self.pad,) * 2, (0, 0)))
        self.turned = np.array(image.size, float)
        self.draw(pixels.astype(float))
        self.trim()

    @staticmethod
    def paint(image, color, area, only=None):
        """Paints a box or a polygon of the crop, or erases it without a color.

        `only` limits the paint to the pixels near these colors.
        """
        mask = Image.new("L", image.size)
        pen = ImageDraw.Draw(mask)
        if isinstance(area[0], tuple):
            pen.polygon(area, fill=255)
        else:
            pen.rectangle(area, fill=255)
        if only:
            found = lab(np.array(image)[..., :3].astype(float))
            near = [((found - lab(rgb(c))) ** 2).sum(-1) for c in only.split()]
            near = np.min(near, axis=0) < 0.004
            mask = Image.fromarray(np.where(near, np.array(mask), 0).astype(np.uint8))
        image.paste(color or (0, 0, 0, 0), (0, 0, *image.size), mask)

    def draw(self, pixels):
        spec, k = self.spec, self.ppu
        solid = pixels[..., 3] > 128
        parts, _ = ndimage.label(solid)
        areas = np.bincount(parts.ravel())
        areas[0] = 0
        solid = np.isin(parts, np.flatnonzero(areas > 0.01 * areas.max()))
        # Close pinholes, and keep the real openings.
        holes, _ = ndimage.label(~solid)
        areas = np.bincount(holes.ravel())
        solid |= areas[holes] < spec.get("hole", 20) * k * k
        solid = ndimage.gaussian_filter(solid.astype(float), 0.25 * self.edge) > 0.5
        color = pixels[..., :3]
        light = np.where(solid, color @ [0.299, 0.587, 0.114], 255)
        px = max(1, self.zoom * 1.5)

        # A line is darker than what is around it.
        around = ndimage.grey_closing(light, size=2 * round(5 * self.zoom) + 3)
        dark = (light < spec.get("line", 0.5) * around) | (light < spec.get("dark", 42))
        dark &= solid
        inside = ndimage.distance_transform_edt(solid)
        # The outline of the source goes to the fills. A new one is drawn.
        fills = ~ndimage.binary_dilation(dark, iterations=round(px)) & (inside > 3 * px)
        roles, sources = [], []
        for key, shades in spec["roles"].items():
            for suffix, shade in zip(SHADES, shades):
                for c in shade.split():
                    roles.append(key.split(":")[0] + suffix)
                    sources.append(lab(rgb(c)))
        self.names = list(dict.fromkeys(roles))
        ids = np.array([self.names.index(r) for r in roles])
        found = lab(color)
        nearest = ids[
            np.argmin([((found - s) ** 2).sum(-1) for s in sources], axis=0)
        ]
        for role, (x0, y0, x1, y1) in spec.get("areas", []):
            # An area in the crop that has only the shades of one role.
            a = self.at((x0, y0), trim=False)
            b = self.at((x1, y1), trim=False)
            (x0, x1), (y0, y1) = sorted((a[0], b[0])), sorted((a[1], b[1]))
            box = (slice(int(y0), int(y1)), slice(int(x0), int(x1)))
            own = [i for i, r in enumerate(roles) if r in {role + s for s in SHADES}]
            nearest[box] = ids[own][
                np.argmin([((found[box] - sources[i]) ** 2).sum(-1) for i in own], 0)
            ]
        near = ndimage.distance_transform_edt(~fills, return_indices=True)[1]
        nearest = nearest[tuple(near)]
        # Each pixel takes the role that is most common around it.
        blur = spec.get("blur", 1) * max(0.9 * k, 1.5)
        votes = [
            ndimage.gaussian_filter((nearest == i).astype(float), blur)
            for i in range(len(self.names))
        ]
        fill = np.argmax(votes, axis=0)

        # The lines inside, as their middles with one width.
        middles = skeletonize(ndimage.binary_opening(dark, iterations=1) | dark)
        # Not the middle of the outline of the source, which a new one replaces.
        middles &= inside > max(self.edge * spec.get("inset", 0.9), 4.5 * self.zoom)
        middles = self.prune(middles, spec.get("minline", 9) * k)
        half = self.line * spec.get("lines", 1) / 2
        lines = ndimage.distance_transform_edt(~middles) <= half
        # A curve through the steps of the pixels.
        lines = ndimage.gaussian_filter(lines.astype(float), 0.35 * half) > 0.5
        for role in spec.get("bare", []):
            # A role without lines over it, such as a thin cord.
            lines &= ~np.isin(fill, [self.names.index(role + s) for s in SHADES if role + s in self.names])
        # The middle of the new outline is a little outside the old edge.
        whole = ndimage.distance_transform_edt(~solid) <= spec.get("grow", 0.35) * self.edge
        lines |= ndimage.distance_transform_edt(whole) <= self.edge
        # Wide dark areas stay dark, such as the gap under a lid.
        wide = spec.get("wide")
        if wide:
            lines |= ndimage.binary_opening(dark, iterations=round(wide * k)) & whole
        self.whole = whole
        self.ids = np.where(lines, -1, fill)

    @staticmethod
    def prune(middles, shortest):
        keep = np.zeros_like(middles)
        for r in regionprops(label(middles, connectivity=2)):
            if r.area >= shortest:
                keep[tuple(r.coords.T)] = True
        return keep

    def trim(self):
        ys, xs = np.nonzero(self.whole)
        self.origin = np.array([xs.min() - 2, ys.min() - 2], float)
        box = (slice(ys.min() - 2, ys.max() + 3), slice(xs.min() - 2, xs.max() + 3))
        self.ids, self.whole = self.ids[box], self.whole[box]
        self.height, self.width = self.whole.shape

    def at(self, point, trim=True):
        """A point of the crop in the pixels of the part."""
        p = np.array(point, float)
        if self.spec.get("mirror"):
            p[0] = self.source[0] - p[0]
        p = (p - self.source / 2) * self.zoom
        a = np.radians(self.turn)
        x = p[0] * np.cos(a) + p[1] * np.sin(a)
        y = -p[0] * np.sin(a) + p[1] * np.cos(a)
        q = np.array([x, y]) + self.turned / 2 + self.pad
        return q - self.origin if trim else q

    def ground(self):
        """The middle of the lowest edge, or of the whole piece if it lies."""
        low = self.whole[self.height - 3 - round(self.edge) :].any(0)
        xs = np.flatnonzero(low)
        middle = (xs[0] + xs[-1]) / 2
        if xs[-1] - xs[0] < 0.4 * self.width and self.width > 0.6 * self.height:
            middle = self.width / 2
        return np.array([middle, self.height - 2 - self.edge / 2])

    def save(self, png, colors):
        out = np.zeros((*self.ids.shape, 4), np.uint8)
        table = np.array([[*rgb(colors[n]), 255] for n in [*self.names, "outline"]])
        out[self.whole] = table[self.ids][self.whole]
        png.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(out).save(png)


def material_rows(key):
    """The role, and the presets of its material: `role:material[=first]`."""
    role, material = key.split(":")
    material, _, first = material.partition("=")
    if material.startswith("#"):
        return role, [("only", *material.split("/"))]
    return role, starting(material, first) if first else MATERIALS[material]


def point(p):
    return {"x": round(float(p[0]), 1), "y": round(float(p[1]), 1)}


def build(crops, name):
    prop = PROPS[name]
    folder = OUT / name
    (folder / "redraw").mkdir(parents=True, exist_ok=True)
    parts = {k: Part(crops, s, prop) for k, s in prop["parts"].items()}

    colors = {"outline": OUTLINE[0][1]}
    settings, used = {}, {n for p in parts.values() for n in p.names}
    for part in parts.values():
        for key in part.spec["roles"]:
            role, rows = material_rows(key)
            for suffix, c in zip(SHADES, rows[0][1:]):
                colors[role + suffix] = c
            if rows[0][0] == "only":
                continue
            presets = settings.setdefault(role, {r[0]: {} for r in rows})
            for row in rows:
                for suffix, c in zip(SHADES, row[1:]):
                    if role + suffix in used:
                        presets[row[0]][role + suffix] = c
    # A setting can color several things, such as all the books.
    for setting, rows in prop.get("settings", {}).items():
        settings[setting] = {name: dict(zip(rows["roles"], c)) for name, c in rows["presets"].items()}
    settings["outline"] = {n: {"outline": c} for n, c in OUTLINE}

    def redraw(item):
        key, part = item
        png = WORK / name / f"{key}.png"
        part.save(png, colors)
        layers = [{"name": n, "color": colors[n]} for n in ["outline", *part.names]]
        config = {
            "src": str(png),
            "out": str((folder / f"{key}.svg").relative_to(Path.cwd())),
            "layers": layers,
            "lines": {"maxWidth": round(part.line * 1.6, 1)},
            "scale": 1,
            "smooth": round(min(5, 0.3 * part.line * part.spec.get("smooth", 1)), 2),
            "minLine": 1.5,
            "minArea": max(40, round(part.spec.get("speck", prop.get("speck", 14)) * part.ppu**2)),
            "opttolerance": 4,
        }
        file = folder / "redraw" / f"{key}.json"
        # Potrace fails on some curves with a high tolerance.
        for tolerance in (3, 2, 1, 0.4):
            config["opttolerance"] = tolerance
            file.write_text(json.dumps(config, indent=2) + "\n")
            run = subprocess.run(["linocut", "redraw", str(file)], capture_output=True, text=True)
            if run.returncode == 0:
                break
        if run.returncode:
            raise RuntimeError(f"{name}/{key}: {run.stderr}")

    for item in parts.items():
        redraw(item)

    # A role that the redraw left out, because it was only specks.
    svg = "".join((folder / f"{k}.svg").read_text() for k in parts)
    for presets in settings.values():
        for p in presets.values():
            for role in [r for r in p if f'"c-{r}"' not in svg]:
                del p[role]
    settings = {k: v for k, v in settings.items() if all(v.values())}

    rig = {"kind": "prop", "parts": {}, "bones": []}
    pivots = {}
    for key, part in parts.items():
        pivot = part.spec.get("pivot")
        pivots[key] = part.at(pivot) if pivot else part.ground()
        rig["parts"][key] = {
            "svg": f"{key}.svg",
            "width": part.width,
            "height": part.height,
            "pivot": point(pivots[key]),
        }
    bones = prop.get("bones") or [{"id": k} for k in parts]
    part_of = {}
    for b in bones:
        key = b.get("part", b["id"])
        part_of[b["id"]] = key
        bone = {"id": b["id"], "part": key}
        scale = b.get("scale", 1) / parts[key].ppu
        if "parent" in b:
            up = parts[part_of[b["parent"]]]
            bone["parent"] = b["parent"]
            # In the crop of the parent, or from its pivot in units.
            bone["at"] = point(
                up.at(b["at"])
                if "at" in b
                else pivots[part_of[b["parent"]]] + np.array(b["off"]) * up.ppu
            )
            scale *= up.ppu
        bone["scale"] = round(scale, 4)
        if "sway" in b:
            angle, *squash = b["sway"]
            bone["sway"] = {"angle": angle, **({"squash": squash[0]} if squash else {})}
        rig["bones"].append(bone)
    if "order" in prop:
        rig["drawOrder"] = prop["order"]
    root = parts[part_of[bones[0]["id"]]]
    rx = prop.get("shadow", root.width / root.ppu / 2 * 0.96)
    if rx:
        rx, ry = rx if isinstance(rx, tuple) else (rx, min(24, max(3, rx * 0.13)))
        rig["shadow"] = {"rx": round(rx), "ry": round(ry)}
    if "grips" in prop:
        rig["grips"] = []
        for grip, (x, y, direction) in prop["grips"].items():
            angle = (direction - root.turn) % 360
            rig["grips"].append(
                {"id": grip, "at": point(root.at((x, y))), "angle": angle}
            )
    rig["colorSettings"] = [
        {"id": s, "presets": [{"id": i, "colors": c} for i, c in presets.items()]}
        for s, presets in settings.items()
    ]
    (folder / "rig.json").write_text(json.dumps(rig, indent=2) + "\n")
    sizes = [(folder / f"{k}.svg").stat().st_size for k in parts]
    print(f"{name}: {[p.names for p in parts.values()][0]} {sum(sizes) / 1000:.1f} kB", flush=True)


if __name__ == "__main__":
    source = Path(sys.argv[1])
    names = sys.argv[2:] or list(PROPS)
    OUT = OUT.resolve()

    def attempt(name):
        try:
            build(source, name)
        except Exception as e:  # The other props go on.
            print(f"{name} FAILED: {e!r}", flush=True)

    with ThreadPoolExecutor(4) as pool:
        list(pool.map(attempt, names))
