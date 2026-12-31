# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow", "numpy", "scipy"]
# ///
"""Splits the sheet of clouds into one PNG for each cloud, in two flat colors.

The base of a generated cloud is ragged, with loose wisps and thin gaps. The
script closes the gaps, drops the loose bits and rounds the edges, so that the
redraw gets clean shapes.

Usage: prep-clouds.py <sheet.png> <output folder>
"""
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

LIGHT, SHADE = (255, 255, 255), (189, 216, 245)
PAD = 6

sheet, out = sys.argv[1:]
rgba = np.array(Image.open(sheet).convert("RGBA")).astype(float)
solid = rgba[..., 3] > 127


def smooth(mask, r):
    return ndi.gaussian_filter(mask.astype(float), r) > 0.5


def drop_small(mask, least):
    labels, n = ndi.label(mask)
    sizes = ndi.sum(mask, labels, range(1, n + 1))
    return np.isin(labels, 1 + np.nonzero(sizes >= least)[0])


body = ndi.binary_closing(solid, iterations=4)
body = ndi.binary_opening(ndi.binary_fill_holes(body), iterations=2)
body = drop_small(smooth(body, 3), 10_000)
labels, n = ndi.label(body)

# The shade is bluer than the light part. The nearest opaque pixel gives the
# color where the script filled a gap.
near = ndi.distance_transform_edt(~solid, return_distances=False, return_indices=True)
red = rgba[..., 0][tuple(near)]
# A small spot of one color in the other looks like a hole.
light = drop_small(smooth(red > 226, 2.5) & body, 1200)
light = ~drop_small(~light, 700)

# Row by row from the top left.
boxes = ndi.find_objects(labels)
order = sorted(
    range(n), key=lambda i: (round(boxes[i][0].stop / 350), boxes[i][1].start)
)
for k, i in enumerate(order, 1):
    y, x = boxes[i]
    y = slice(max(y.start - PAD, 0), y.stop + PAD)
    x = slice(max(x.start - PAD, 0), x.stop + PAD)
    own = labels[y, x] == i + 1
    im = np.zeros((*own.shape, 4), np.uint8)
    im[own] = (*SHADE, 255)
    im[own & light[y, x]] = (*LIGHT, 255)
    Image.fromarray(im).save(f"{out}/cloud-{k}.png")
    print(k, im.shape[1], im.shape[0])
