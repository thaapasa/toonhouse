# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Reduces the painted woodland to flat colors for Linocut.

Usage: uv run --script prep-woodland.py <images> <out>

The sky becomes transparent, because the page draws it as a gradient. The rest
gets a small number of colors.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.cluster.vq import kmeans2

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
COUNT = 24
# The trees meet the meadow here, so there is no sky below it.
HORIZON = 600


def drop_small(where, size):
    labels, _ = ndimage.label(where)
    return where & (np.bincount(labels.ravel())[labels] >= size)


image = np.array(Image.open(SRC / "bg-302.png").convert("RGB")).astype(float)
image = ndimage.median_filter(image, size=(5, 5, 1))
r, g, b = np.moveaxis(image, -1, 0)

# The color of the sky in each row. Near the horizon the trees hide most of it,
# so the last clear row counts for the rows below.
blue = (b > g - 4) & (b > r + 25)
rows = np.zeros((len(image), 3))
for y in range(len(image)):
    clear = blue[y] if y < HORIZON else blue[y] & False
    rows[y] = np.median(image[y][clear], axis=0) if clear.sum() > 40 else rows[y - 1]
sky = np.abs(image - rows[:, None]).max(-1) < 19
sky[HORIZON:] = False
sky = ndimage.binary_opening(sky, iterations=2)
sky = drop_small(~drop_small(~sky, 1500), 3000)
print("sky", [f"{y}: {rows[y].round().astype(int)}" for y in (0, 150, 300, 450, 540)])

land = image[~sky]
sample = land[np.random.default_rng(1).choice(len(land), 30000, replace=False)]
colors, _ = kmeans2(sample, COUNT, minit="++", seed=3)
# Smooth distances give smooth borders between the colors.
distances = [
    ndimage.gaussian_filter(((image - c) ** 2).sum(-1), 1.8) for c in colors
]
flat = colors[np.argmin(distances, axis=0)]
out = np.dstack([flat, np.where(sky, 0, 255)]).astype(np.uint8)
OUT.mkdir(parents=True, exist_ok=True)
Image.fromarray(out).save(OUT / "woodland.png")
