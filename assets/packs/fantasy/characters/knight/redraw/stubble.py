"""Adds the color of the stubble to the skin presets of the knight.

Usage, from the repo root, after `colors.py`:
  python3 assets/packs/fantasy/characters/knight/redraw/stubble.py

The stubble is the color of the skin mixed with a dark brown, so that it shows
on every skin. `colors.py` has no role that is a mix of two colors.
"""

import json
from pathlib import Path

DARK = "#2a201c"
SHARE = 0.3


def mix(a, b, share):
    pairs = [(int(a[i : i + 2], 16), int(b[i : i + 2], 16)) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(x + (y - x) * share):02x}" for x, y in pairs)


path = Path(__file__).resolve().parents[1] / "rig.json"
rig = json.loads(path.read_text())
skin = next(s for s in rig["colorSettings"] if s["id"] == "skin")
for preset in skin["presets"]:
    preset["colors"]["stubble"] = mix(preset["colors"]["skin"], DARK, SHARE)
path.write_text(json.dumps(rig, indent=2) + "\n")
print(", ".join(p["colors"]["stubble"] for p in skin["presets"]))
