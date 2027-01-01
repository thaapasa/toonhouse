"""Writes the color settings of a jointed character into its rig.json.

Usage, from the repo root: python3 assets/tools/jointed/colors.py <folder of the character>

It reads `redraw/presets.json`, which has the settings in the order of the app:

  "jacket": { "roles": ["jacket"], "presets": ["blue", "red", "moss=#5a7040"] }

The first preset is the drawing as it is, with the colors of `redraw/roles.json`.
The others give their color to each of the roles. A color comes from the list
below by its name, or after a `=`. If a role has a `-shadow` role, that one gets
a darker color, and a `-light` role gets a lighter one. Skin also colors the
blush and the lower lip. To set the darker color too, write both colors, such as
`white=#eeebe4/#c9c4bc`.
"""

import colorsys
import json
import sys
from pathlib import Path

SKIN = {
    "pale": "#fbdcc0", "light": "#f6c491", "tan": "#f1b274", "olive": "#d29a62",
    "brown": "#b27444", "dark-brown": "#875231", "deep": "#5f3a25", "green": "#8fae5c",
}  # fmt: skip
HAIR = {
    "black": "#2b2423", "espresso": "#38251c", "brown": "#6e4526", "auburn": "#8a3f22",
    "red": "#c2552a", "blond": "#dfb458", "light-blond": "#f0d894", "gray": "#9a9b9e",
    "white": "#e9e6de", "ash": "#9b958d", "blue": "#3f6fb8", "green": "#4c8a50", "pink": "#dc7fa4",
}  # fmt: skip
EYES = {
    "black": "#1d1714", "dark-brown": "#4a2812", "brown": "#7a4418", "hazel": "#8d6a28",
    "green": "#3f8a3c", "blue": "#2f78c4", "gray": "#76828e", "violet": "#7a4fb0",
}  # fmt: skip
CLOTH = {
    "red": "#d2352e", "burgundy": "#7e2530", "orange": "#e07a2a", "yellow": "#eebf38",
    "ochre": "#c8932f", "green": "#3f8a45", "forest": "#2f5a3a", "olive": "#737a3a",
    "teal": "#23808a", "light-blue": "#8cc0e2", "blue": "#2c7ac8", "navy": "#27406e",
    "purple": "#6f479e", "plum": "#5d3350", "pink": "#e08aa8", "brown": "#7a5030",
    "dark-brown": "#50331f", "tan": "#b98a54", "khaki": "#c49e67", "cream": "#f2e6c8",
    "white": "#f3f1ea", "gray": "#8b9096", "charcoal": "#4a4e55", "black": "#2f2f35",
    "gray-blue": "#566880",
}  # fmt: skip
METAL = {
    "steel": "#a9b4bf", "silver": "#cdd6de", "iron": "#6f7780", "black": "#3a3d44",
    "gold": "#e0b03c", "brass": "#c9a14a", "bronze": "#a8743c", "copper": "#c0703e",
}  # fmt: skip
OUTLINE = {
    "black": "#120c0a", "dark-brown": "#3a2218", "charcoal": "#33363c",
    "navy": "#1b2547", "plum": "#3c1c3a",
}  # fmt: skip
PALETTES = {"skin": SKIN, "hair": HAIR, "beard": HAIR, "eyes": EYES, "metal": METAL,
            "armor": METAL, "outline": OUTLINE}  # fmt: skip


def rgb(c):
    return [int(c[i : i + 2], 16) / 255 for i in (1, 3, 5)]


def text(c):
    return "#" + "".join(f"{round(255 * min(1, max(0, v))):02x}" for v in c)


def shadow(c, setting):
    """The cel shadow: darker, a little richer and closer to blue."""
    h, l, s = colorsys.rgb_to_hls(*rgb(c))
    if setting == "skin":
        return text(colorsys.hls_to_rgb(h * 0.93, l * 0.8, s * 0.72))
    r, g, b = colorsys.hls_to_rgb(h, l * (0.7 if l > 0.25 else 0.66), min(1, s * 1.05))
    return text([r * 0.98, g * 0.98, b * 1.06])


def mix(a, b, k):
    return text([x + (y - x) * k for x, y in zip(rgb(a), rgb(b))])


def main(folder):
    table = json.loads((folder / "redraw" / "roles.json").read_text())
    # Only the roles that ended up in the drawings can get colors.
    svgs = "".join(p.read_text() for p in folder.glob("*.svg"))
    drawn = {
        k: v if isinstance(v, str) else v[0]
        for k, v in table.items()
        if f'class="c-{k}"' in svgs
    }
    settings = []
    path = folder / "rig.json"
    rig = json.loads(path.read_text())
    names = rig.get("colorRoles", {})
    drawn |= {names.get(k, k): c for k, c in rig["colors"].items() if names.get(k, k) not in drawn}
    for setting, data in json.loads((folder / "redraw" / "presets.json").read_text()).items():
        palette = PALETTES.get(data.get("palette", setting), CLOTH)
        presets = []
        for i, preset in enumerate(data["presets"]):
            name, _, color = preset.partition("=")
            color, _, dark = color.partition("/")
            color = color or palette.get(name)
            colors = {}
            for role in data["roles"]:
                if i > 0 and not color:
                    sys.exit(f"{setting}: no color for {name}, write {name}=#rrggbb")
                colors[role] = color
                if f"{role}-shadow" in drawn:
                    colors[f"{role}-shadow"] = dark or (color and shadow(color, setting))
                if f"{role}-light" in drawn:
                    colors[f"{role}-light"] = color and mix(color, "#ffffff", 0.5)
                if role == "skin":
                    if "blush" in drawn:
                        colors["blush"] = color and mix(color, "#e0603c", 0.16)
                    if "lip" in drawn:
                        colors["lip"] = color and mix(shadow(color, "skin"), "#d0503c", 0.3)
            if i == 0:
                colors = {role: drawn[role] for role in colors}
            presets.append({"id": name, "colors": colors})
        settings.append({"id": setting, "presets": presets})
    rig["colorSettings"] = settings
    path.write_text(json.dumps(rig, indent=2) + "\n")
    print(", ".join(f"{s['id']} {len(s['presets'])}" for s in settings))


if len(sys.argv) != 2:
    sys.exit(__doc__)
main(Path(sys.argv[1]))
