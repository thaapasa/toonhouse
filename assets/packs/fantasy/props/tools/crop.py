# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "scipy"]
# ///
"""Cuts each generated sheet into its separate pieces.

Usage, from the repo root:

    MISE_ENV=art mise exec -- uv run --script \
        assets/packs/fantasy/props/tools/crop.py <crops> <sheet.png>...

The pieces of `blades-501.png` go to `<crops>/blades-501.0.png` and so on.
`blades-501.view.png` shows the number of each piece. The script also runs
`linocut init` on each piece and prints the colors that it finds, which are the
starting point for the `roles` in `specs.py`.
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

MIN_PIXELS = 800


def crop(sheet: Path, crops: Path) -> None:
    image = Image.open(sheet).convert("RGBA")
    solid = np.array(image)[..., 3] > 128
    # The dilation keeps a piece whole when a thin line in it has a gap.
    labels, _ = ndimage.label(ndimage.binary_dilation(solid, iterations=4))
    view = Image.new("RGBA", image.size, "#9fc4d8")
    view.alpha_composite(image)
    draw = ImageDraw.Draw(view)
    number = 0
    for i, (y, x) in enumerate(ndimage.find_objects(labels), 1):
        mine = labels[y, x] == i
        if (solid[y, x] & mine).sum() < MIN_PIXELS:
            continue
        pixels = np.array(image.crop((x.start, y.start, x.stop, y.stop)))
        pixels[~mine] = 0
        out = crops / f"{sheet.stem}.{number}.png"
        Image.fromarray(pixels).save(out)
        config = out.with_suffix(".json")
        subprocess.run(
            ["linocut", "init", out, config, "--colors", "12"],
            check=True,
            capture_output=True,
        )
        layers = json.loads(config.read_text())["layers"]
        colors = [c for l in layers for c in [l["color"], *l.get("also", [])]]
        print(out.stem, pixels.shape[1::-1], *colors)
        draw.text((x.start, y.start), str(number), fill="red", font_size=40)
        number += 1
    view.save(crops / f"{sheet.stem}.view.png")


if __name__ == "__main__":
    crops = Path(sys.argv[1])
    crops.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[2:]:
        crop(Path(name), crops)
