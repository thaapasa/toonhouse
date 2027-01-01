# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "scipy"]
# ///
"""Prints the data of an eye for `face` or `faceFront.eyes` in a rig.json.

Usage: uv run --script assets/tools/jointed/eye.py side|left|right <x> <y> \
  <width> <height> [--iris 0.46] [--line 0.1] [--lash 0.13] \
  [--shape round|calm] [--glint 0.24] [--rig <rig.json>]

`x` and `y` are the middle of the white, in head pixels. `side` is the eye of
the side view, and `left` and `right` are the eyes of the front view as they are
in the picture. `--iris` is the radius of the iris, `--line` the width of the
upper line and `--lash` the length of the lash at the outer corner, all against
the height. Use `--lash 0` for a man. `--shape calm` is a small, natural eye with
a low outer corner, and the lids cover the edge of the iris. `--glint` is the
radius of the white dot against the iris, and 0 leaves the dot out. With `--rig`, the script writes the data
into the rig and keeps the brow and the mouth that are there.
"""

import argparse
import json
from pathlib import Path

import numpy as np
from scipy.spatial import ConvexHull

p = argparse.ArgumentParser()
p.add_argument("view", choices=["side", "left", "right"])
for name in ("x", "y", "width", "height"):
    p.add_argument(name, type=float)
p.add_argument("--iris", type=float, default=0.46)
p.add_argument("--line", type=float, default=0.1)
p.add_argument("--lash", type=float, default=0.13)
p.add_argument("--shape", choices=["round", "calm"], default="round")
p.add_argument("--glint", type=float, default=0.24)
p.add_argument("--rig", type=Path)
a = p.parse_args()

W, H = a.width, a.height
flip = -1 if a.view == "right" else 1


def at(x, y):
    """A point from shares of the width and the height."""
    return (round(a.x + flip * x * W, 1), round(a.y + y * H, 1))


def text(command, *points):
    return command + " ".join(f"{x:g} {y:g}" for x, y in points)


def circle(cx, cy, rx, ry):
    x, y = at(cx, cy)
    k = 0.5523
    return text("M", (x - rx, y)) + "".join(
        text("C", *[(round(px, 1), round(py, 1)) for px, py in ps])
        for ps in [
            [(x - rx, y - k * ry), (x - k * rx, y - ry), (x, y - ry)],
            [(x + k * rx, y - ry), (x + rx, y - k * ry), (x + rx, y)],
            [(x + rx, y + k * ry), (x + k * rx, y + ry), (x, y + ry)],
            [(x - k * rx, y + ry), (x - rx, y + k * ry), (x - rx, y)],
        ]
    ) + "Z"


# The outer corner is at the left, and the nose is at the right.
if a.view == "side":
    upper = [(-0.5, 0.02), (-0.3, -0.38), (0.05, -0.55), (0.42, -0.52)]
    front = [(0.5, -0.2), (0.5, 0.2), (0.34, 0.5)]
    lower = [(0, 0.5), (-0.34, 0.36), (-0.5, 0.02)]
    look, narrow = 0.2, 0.62
else:
    upper = [(-0.5, 0.06), (-0.4, -0.4), (-0.12, -0.52), (0.08, -0.5)]
    front = [(0.32, -0.48), (0.46, -0.16), (0.5, 0.18)]
    lower = [(0.36, 0.44), (-0.3, 0.6), (-0.5, 0.06)]
    look, narrow = 0.03, 1
if a.shape == "calm":
    if a.view == "side":
        upper = [(-0.5, 0.26), (-0.3, -0.08), (0.02, -0.4), (0.44, -0.5)]
        front = [(0.5, -0.2), (0.5, 0.2), (0.42, 0.5)]
        lower = [(0.1, 0.52), (-0.26, 0.42), (-0.5, 0.26)]
        look, narrow = 0.34, 0.56
    else:
        upper = [(-0.5, 0.26), (-0.38, -0.14), (-0.14, -0.52), (0.07, -0.5)]
        front = [(0.27, -0.48), (0.42, -0.1), (0.5, 0.3)]
        lower = [(0.3, 0.52), (-0.26, 0.58), (-0.5, 0.26)]
        look = 0.04
shape = (
    text("M", at(*upper[0]))
    + text("C", *[at(*q) for q in upper[1:]])
    + text("C", *[at(*q) for q in front])
    + text("C", *[at(*q) for q in lower])
    + "Z"
)
lower_line = [at(-0.26, 0.41), at(0, 0.51), at(0.24, 0.45)]
width = round(a.line * H, 1)
lines = [
    {
        "d": text("M", at(*upper[0]))
        + text("C", *[at(*q) for q in upper[1:]])
        + ("" if a.view == "side" else text("C", *[at(*q) for q in front])),
        "width": width,
    }
]
if a.lash:
    lash = [at(*upper[0]), at(-0.5 - 0.5 * a.lash, -0.02), at(-0.5 - a.lash, -0.12)]
    lines.append({"d": text("M", lash[0]) + text("Q", *lash[1:]), "width": round(0.75 * width, 1)})
lines.append(
    {
        "d": text("M", lower_line[0]) + text("Q", *lower_line[1:]),
        "width": round(0.35 * width, 1),
    }
)
r = a.iris * H
middle = at(look, -0.02)


def bezier(points):
    u = np.linspace(0, 1, 24)[:, None]
    q = [np.array(v, float) for v in points]
    return (1 - u) ** 3 * q[0] + 3 * (1 - u) ** 2 * u * q[1] + 3 * (1 - u) * u**2 * q[2] + u**3 * q[3]


# The lids close inside this outline: the eye with its lines and some room.
edge = np.concatenate(
    [
        np.array(lower_line, float),
        bezier([at(*q) for q in upper]),
        bezier([at(*q) for q in [upper[-1], *front]]),
        bezier([at(*q) for q in [front[-1], *lower]]),
    ]
)
if a.lash:
    edge = np.concatenate([edge, np.array(lash, float)])
turns = np.linspace(0, 2 * np.pi, 24, endpoint=False)
room = width / 2 + 2
around = np.concatenate([edge + room * np.array([np.cos(t), np.sin(t)]) for t in turns])
hull = around[ConvexHull(around).vertices]
clip = "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in hull) + "Z"
low, high = hull.min(0), hull.max(0)
box = {
    "cx": round(float(low[0] + high[0]) / 2, 1),
    "cy": round(float(low[1] + high[1]) / 2, 1),
    "rx": round(float(high[0] - low[0]) / 2, 1),
    "ry": round(float(high[1] - low[1]) / 2, 1),
}
glint = circle(
    look - flip * 0.3 * narrow * r / W, -0.02 - 0.36 * r / H, a.glint * r, a.glint * r
)
data = {
    "eye": box,
    "eyeClip": clip,
    "shutY": round(a.y + 0.3 * H, 1),
    "lash": {"width": width, "sag": round(0.2 * H, 1)},
    "eyeDrawing": {
        "shape": shape,
        "iris": circle(look, -0.02, narrow * r, r),
        "pupil": circle(look, -0.02, narrow * 0.52 * r, 0.52 * r),
        **({"glint": glint} if a.glint else {}),
        "pupilAt": {"x": middle[0], "y": middle[1]},
        "lines": lines,
        "grow": {"x": 0.06, "y": 0.18},
        "reach": {"x": round(0.12 * W, 1), "y": round(0.12 * H, 1)},
    },
}
if a.rig:
    rig = json.loads(a.rig.read_text())
    if a.view == "side":
        rig["face"].update(data)
    else:
        rig["faceFront"]["eyes"][0 if a.view == "left" else 1].update(data)
    a.rig.write_text(json.dumps(rig, indent=2) + "\n")
else:
    print(json.dumps(data, indent=2))
