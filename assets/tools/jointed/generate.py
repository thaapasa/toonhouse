"""Generates the images of the pieces of a jointed character with Draw Things.

Usage, from the repo root:
  mise exec -- python3 assets/tools/jointed/generate.py <folder of the character> \
    <folder for the images> <piece> [seed] [number of images]

`redraw/prompts.json` has the prompt and the size of each piece:

  "arm": { "size": [768, 1600], "prompt": "the arm of ..." }

The script adds the shared words about the style. Each image goes to
`<piece>-<seed>.png`, with its `.prompt.json` next to it.
"""

import json
import subprocess
import sys
from pathlib import Path

START = "RGBA image with an alpha channel and a fully transparent background."
STYLE = (
    "Modern hand-drawn animation cel art in flat colors: smooth, unbroken black outlines around "
    "every shape, flat solid color fills with no gradients and no texture, exactly one crisp "
    "darker shadow tone per color with a hard edge, a few clean thin fold lines. Every fill is "
    "clearly lighter than the black outline. Clear, clean, vibrant colors, not muddy and not "
    "neon. No text, no labels, no ground shadow."
)
NEGATIVE = (
    "gradient, texture, soft shading, blush, freckles, loose hairs, sketch lines, scenery, "
    "ground shadow, thick outlines, chibi, manga, big eyes, red nose, "
    "stern face, angry face, 3D render, photo, text, labels"
)

if len(sys.argv) < 4:
    sys.exit(__doc__)
character, out, piece = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
seed = int(sys.argv[4]) if len(sys.argv) > 4 else 401
count = int(sys.argv[5]) if len(sys.argv) > 5 else 1
data = json.loads((character / "redraw" / "prompts.json").read_text())[piece]
width, height = data["size"]
out.mkdir(parents=True, exist_ok=True)
for s in range(seed, seed + count):
    subprocess.run(
        ["node", "scripts/generate-image.ts", "--prompt", f"{START} {data['prompt']} {STYLE}",
         "--negative", NEGATIVE, "--width", str(width), "--height", str(height),
         "--seed", str(s), "--out", str(out / f"{piece}-{s}.png")],
        check=True,
    )  # fmt: skip
