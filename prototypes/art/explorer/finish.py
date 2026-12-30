"""Writes the redrawn pieces of the explorer as the SVG files of the page.

Usage: python finish.py <redrawn-dir> <out-dir>

Linocut needs source colors that differ clearly, so the brows, the iris and the
sock have stand-in colors until here. The script also halves the coordinates of
the pieces, because their source pictures have twice the size, and writes the curves in the
short relative form that the page reads: `M`, `c`, `l` and `z`.
"""

import re
import sys
from pathlib import Path

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
COLORS = {"brow": "#3a1f0c", "iris": "#7d4516", "sock": "#4a352a"}


def num(v):
    text = f"{v:.1f}".rstrip("0").rstrip(".")
    return "0" if text in ("-0", "") else text.replace("0.", ".", 1) if abs(v) < 1 else text


def shorten(d, zoom):
    out = []
    at = (0.0, 0.0)
    for command, values in re.findall(r"([MCLZ])([^MCLZ]*)", d):
        v = [round(float(n) / zoom, 1) for n in re.findall(r"-?[\d.]+", values)]
        points = list(zip(v[::2], v[1::2]))
        if command == "M":
            out.append("M" + " ".join(num(n) for n in v))
        elif command == "Z":
            out.append("z")
            continue
        else:
            rel = [num(c - a) for p in points for c, a in zip(p, at)]
            out.append(command.lower() + " ".join(rel))
        at = points[-1]
    return "".join(out)


for path in sorted(SRC.glob("*.svg")):
    text = path.read_text()
    zoom = 1 if path.stem == "woodland" else 2
    size = [round(int(n) / zoom) for n in re.search(r'viewBox="0 0 (\d+) (\d+)"', text).groups()]
    lines = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size[0]} {size[1]}">']
    for tag in re.findall(r"<path[^>]*>", text):
        role = re.search(r'class="c-([\w-]+)"', tag)[1]
        color = COLORS.get(role) or re.search(r'fill="([^"]+)"', tag)[1]
        d = shorten(re.search(r' d="([^"]+)"', tag)[1], zoom)
        lines.append(f'<path class="c-{role}" fill="{color}" d="{d}"/>')
    (OUT / path.name).write_text("\n".join([*lines, "</svg>", ""]))
