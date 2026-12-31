# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""Crops the generated sun to a square around the middle of its disc.

The redraw keeps the frame of its source, and `sky.json` puts the sun by the
middle of the frame. The edge of the generated rays is jagged, so the script
also smooths it, and it makes the disc a true ellipse.

Usage: prep-sun.py <sun.png> <out.png>
"""
import sys

from PIL import Image, ImageDraw, ImageFilter

PAD = 6
# The disc is yellower than the rays, so it has more green.
DISC_GREEN = 215

im = Image.open(sys.argv[1]).convert("RGBA")
alpha = im.getchannel("A").point(lambda a: 255 if a > 127 else 0)
alpha = alpha.filter(ImageFilter.GaussianBlur(2)).point(lambda a: 255 if a > 127 else 0)
im.putalpha(alpha)
x0, y0, x1, y1 = alpha.getbbox()

# A blur removes the specks in the rays.
green = im.getchannel("G").filter(ImageFilter.GaussianBlur(3))
disc = Image.composite(green, Image.new("L", im.size), alpha)
dx0, dy0, dx1, dy1 = disc.point(lambda g: 255 if g > DISC_GREEN else 0).getbbox()
# Some gaps between the rays cut a notch into the edge of the disc.
ImageDraw.Draw(im).ellipse((dx0, dy0, dx1, dy1), fill="#fbe213")
cx, cy = (dx0 + dx1) / 2, (dy0 + dy1) / 2
r = round(max(cx - x0, x1 - cx, cy - y0, y1 - cy)) + PAD
left, top = round(cx) - r, round(cy) - r
im.crop((left, top, left + 2 * r, top + 2 * r)).save(sys.argv[2])
print(2 * r, "disc", dx0, dy0, dx1, dy1)
