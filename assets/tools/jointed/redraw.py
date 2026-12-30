# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Redraws the flat pictures of a jointed character as SVG with Linocut.

Usage, from the repo root:
  MISE_ENV=art mise exec -- uv run --script assets/tools/jointed/redraw.py \
    <folder of the character> <folder of the flat pictures> [piece ...]

For each picture, it writes the config `redraw/<piece>.json` next to the
character if there is none, runs `linocut redraw`, and writes `<piece>.svg` with
the real colors of roles.json. An existing config stays as it is, so that you can
tune it by hand. Delete it to start over.
"""

import json
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

from fit import fewer

ZOOM = 2

if len(sys.argv) < 3:
    sys.exit(__doc__)
character, flat = Path(sys.argv[1]), Path(sys.argv[2])
table = json.loads((character / "redraw" / "roles.json").read_text())
real = {k: v if isinstance(v, str) else v[0] for k, v in table.items()}
source = {k: v if isinstance(v, str) else v[1] for k, v in table.items()}
pieces = sys.argv[3:] or sorted(p.stem for p in flat.glob("*.png"))


def config(piece):
    path = character / "redraw" / f"{piece}.json"
    if not path.exists():
        pixels = np.array(Image.open(flat / f"{piece}.png"))
        used = {tuple(c) for c in np.unique(pixels[pixels[..., 3] > 0][:, :3], axis=0)}
        rgb = {k: tuple(int(c[i : i + 2], 16) for i in (1, 3, 5)) for k, c in source.items()}
        # The outline is the bottom layer, because it shows around all the fills.
        roles = [k for k in source if rgb[k] in used]
        roles.sort(key=lambda k: k != "outline")
        data = {
            "layers": [{"name": k, "color": source[k]} for k in roles],
            "lines": {},
            "scale": 1,
            "smooth": 2.5,
            "minLine": 1.5,
            "minArea": 90,
            "opttolerance": 4,
            "minify": False,
        }
        path.write_text(json.dumps(data, indent=2) + "\n")
    data = json.loads(path.read_text())
    # Linocut wants the paths in the config. They depend on the machine.
    full = flat / f"{piece}.config.json"
    data = {"src": str(flat / f"{piece}.png"), "out": str(flat / f"{piece}.redraw.svg"), **data}
    full.write_text(json.dumps(data))
    return full


def num(v):
    text = f"{v:.1f}".rstrip("0").rstrip(".")
    if text in ("-0", ""):
        return "0"
    return re.sub(r"^(-?)0\.", r"\1.", text)


def shorten(d):
    """The path with fewer curves, in relative curves with the size of the image."""
    out = []
    for line in re.findall(r"M[^M]*", d):
        at = start = None
        curves = []
        for command, values in re.findall(r"([MCLZ])([^MCLZ]*)", line):
            v = [float(n) / ZOOM for n in re.findall(r"-?[\d.]+", values)]
            points = np.array(v).reshape(-1, 2)
            if command == "M":
                at = start = points[0]
            elif command == "Z":
                points = np.array([start])
            if command in "LZ":
                for p in points:
                    if np.hypot(*(p - at)) > 1e-6:
                        curves.append(np.array([at, at + (p - at) / 3, p - (p - at) / 3, p]))
                    at = p
            elif command == "C":
                for i in range(0, len(points), 3):
                    curves.append(np.array([at, *points[i : i + 3]]))
                    at = points[i + 2]
        if not curves:
            continue
        curves = [np.round(c, 1) for c in fewer(curves)]
        at = curves[0][0]
        out.append("M" + " ".join(num(n) for n in at) + "c")
        rel = []
        for c in curves:
            rel += [num(n) for n in (c[1:] - at).ravel()]
            at = c[3]
        out.append(" ".join(rel) + "z")
    return "".join(out)


def linocut(path):
    done = subprocess.run(["linocut", "redraw", str(path)], capture_output=True, text=True)
    if done.returncode:
        raise RuntimeError(done.stderr[-2000:])
    return Path(json.loads(path.read_text())["out"]).read_text()


def path_of(text, role):
    return re.search(rf'<path[^>]*class="c-{role}"[^>]*>', text)[0]


def without_cut_edges(piece, path):
    """The outline layer without the edges that prep.py cut, or None without cuts.

    The outline is under all the fills. On a cut edge it would show as a thin
    dark line, such as between the head and the neck.
    """
    pixels = np.array(Image.open(flat / f"{piece}.png"))
    line = np.array([int(source["outline"][i : i + 2], 16) for i in (1, 3, 5)])
    solid = pixels[..., 3] > 0
    fill = solid & (pixels[..., :3] != line).any(-1)
    room = 3 * ZOOM
    near = ndimage.distance_transform_cdt(solid) <= room
    edge = fill & (ndimage.distance_transform_cdt(solid) <= 1)
    if edge.sum() < 10 * ZOOM:
        return None
    cut = near & ndimage.binary_dilation(edge, np.ones((3, 3)), iterations=room)
    pixels[cut & fill] = 0
    data = json.loads(path.read_text())
    data["src"] = str(flat / f"{piece}.cut.webp")
    data["out"] = str(flat / f"{piece}.cut.svg")
    Image.fromarray(pixels).save(data["src"], lossless=True, exact=True)
    cut_path = flat / f"{piece}.cut.json"
    cut_path.write_text(json.dumps(data))
    return path_of(linocut(cut_path), "outline")


def redraw(piece):
    path = config(piece)
    try:
        text = linocut(path)
        base = without_cut_edges(piece, path)
    except RuntimeError as e:
        return f"{piece}: FAILED\n{e}"
    if base:
        text = text.replace(path_of(text, "outline"), base)
    size = [round(int(n) / ZOOM) for n in re.search(r'viewBox="0 0 (\d+) (\d+)"', text).groups()]
    lines = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size[0]} {size[1]}">']
    for tag in re.findall(r"<path[^>]*>", text):
        role = re.search(r'class="c-([\w-]+)"', tag)[1]
        d = shorten(re.search(r' d="([^"]+)"', tag)[1])
        lines.append(f'<path class="c-{role}" fill="{real[role]}" d="{d}"/>')
    out = character / f"{piece}.svg"
    out.write_text("\n".join([*lines, "</svg>", ""]))
    return f"{piece}: {out.stat().st_size / 1000:.0f} kB, {size[0]}x{size[1]}"


with ThreadPoolExecutor(4) as pool:
    for line in pool.map(redraw, pieces):
        print(line)
