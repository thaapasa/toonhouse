"""The colors of the materials and the presets that change them.

A material has its default color, its shadow, light and dark tones, and the other
colors that the user can pick. `tones` makes the tones that are not given.
"""

OUTLINE = [
    ("black", "#120c0a"),
    ("dark-brown", "#422517"),
    ("charcoal", "#3a3a3f"),
    ("navy", "#1c2444"),
    ("plum", "#3b1d33"),
]


def tones(base):
    rgb = [int(base[i : i + 2], 16) for i in (1, 3, 5)]
    shadow = [v * f for v, f in zip(rgb, (0.72, 0.70, 0.76))]
    light = [v + (255 - v) * 0.42 for v in rgb]
    dark = [v * f for v, f in zip(rgb, (0.5, 0.48, 0.54))]
    return (base, *("#" + "".join(f"{round(v):02x}" for v in c) for c in (shadow, light, dark)))


def table(*rows):
    return [(name, *c, *tones(c[0])[len(c) :]) for name, *c in rows]


CLOTH = {
    "red": ("#c8322c", "#94211f", "#e4665a"),
    "blue": ("#2a6fb5", "#1b4e87", "#6aa5dc"),
    "green": ("#4b8f3c", "#336a2a", "#86bd6e"),
    "yellow": ("#e8b830", "#b98a1c", "#f8dc80"),
    "purple": ("#8250b0", "#5d3684", "#b08ad4"),
    "teal": ("#2a9490", "#1b6c6a", "#6cc2bc"),
    "black": ("#4a4a52", "#34343b", "#74747e"),
    "white": ("#ece6d8", "#c4bba8", "#fbf8f0"),
    "brown": ("#8a5a34", "#633d20", "#b0835a"),
    "tan": ("#d2ac74", "#a5804c", "#ead0a4"),
    "pink": ("#e2809c", "#b4587a", "#f4b4c6"),
    "orange": ("#e2802c", "#b05c1a", "#f4ac6c"),
}


def cloth(*names):
    return [(n, *CLOTH[n]) for n in names]


MATERIALS = {
    "wood": table(
        ("brown", "#96622f", "#6c421c", "#b68249"),
        ("light", "#cfa062"),
        ("dark-brown", "#6e4628"),
        ("auburn", "#a4502c"),
        ("gray", "#928a80"),
        ("white", "#e4ddce"),
        ("green", "#5f8a4a"),
        ("blue", "#4a78a0"),
    ),
    "steel": table(
        ("silver", "#b6bcc2", "#868d96", "#e2e6e9"),
        ("charcoal", "#6a6d76"),
        ("gold", "#e2b13a"),
        ("copper", "#c87c4c"),
        ("light-blue", "#9cc6de"),
        ("green", "#8dbf98"),
        ("red", "#cc6458"),
    ),
    "iron": table(
        ("gray", "#7c8088", "#575b63", "#a4a8af"),
        ("charcoal", "#54565e"),
        ("silver", "#b6bcc2"),
        ("gold", "#dcac3a"),
        ("copper", "#b96f42"),
        ("brown", "#80644c"),
    ),
    "gold": table(
        ("gold", "#e4b338", "#b07e1c", "#f8dc82"),
        ("silver", "#bcc2c8"),
        ("copper", "#cc7e4c"),
        ("charcoal", "#6a6d76"),
        ("green", "#62a070"),
        ("purple", "#9464be"),
    ),
    "leather": table(
        ("brown", "#7c4826", "#573018", "#a06c44"),
        ("dark-brown", "#5c3a26"),
        ("tan", "#bf8c54"),
        ("black", "#4c4a50"),
        ("red", "#a8342c"),
        ("green", "#4a7a42"),
        ("blue", "#35659a"),
        ("purple", "#75489a"),
    ),
    "blue": cloth("blue", "red", "green", "yellow", "purple", "teal", "black", "white"),
    "red": cloth("red", "blue", "green", "yellow", "purple", "teal", "brown", "white"),
    "cover": table(
        ("red", "#a43428", "#742018", "#cc6250"),
        ("blue", "#2c62a4"),
        ("green", "#3f7c44"),
        ("purple", "#70449c"),
        ("brown", "#845430"),
        ("black", "#4c4a54"),
        ("teal", "#2a8080"),
        ("white", "#e6e0d2"),
    ),
    "sack": table(
        ("brown", "#8a5630", "#643a1c", "#ac7a50"),
        ("tan", "#cda66c"),
        ("green", "#54804a"),
        ("red", "#b03a30"),
        ("blue", "#3a6ea6"),
        ("purple", "#7a4ca0"),
        ("black", "#504e56"),
    ),
    "canvas": table(
        ("cream", "#e8d6ae", "#c0a878", "#f8eed4"),
        ("white", "#f0ece2"),
        ("tan", "#c49a62"),
        ("green", "#6c9458"),
        ("blue", "#5c8cbc"),
        ("red", "#c04a3e"),
        ("purple", "#8c64b0"),
    ),
    "paper": table(
        ("cream", "#f2e2b8", "#ccb27c", "#fdf6e0"),
        ("white", "#f6f3ea"),
        ("tan", "#d2ab70"),
        ("blue", "#b4d2e8"),
        ("green", "#bcd8a8"),
        ("pink", "#f0c0c8"),
    ),
    "string": table(
        ("yellow", "#ecbc2c", "#b8881a", "#fae07c"),
        ("cream", "#ead9b4"),
        ("red", "#cc3a30"),
        ("blue", "#3c80c8"),
        ("green", "#5ca04a"),
        ("black", "#55555d"),
    ),
    "liquid": table(
        ("red", "#d42420", "#a01416", "#f4584a"),
        ("blue", "#2a7ee0", "#1b58ac", "#66b2fa"),
        ("green", "#46b03c", "#2c8028", "#8cdc6c"),
        ("purple", "#9440c4", "#6a2894", "#c480ea"),
        ("yellow", "#f0c020", "#c0901a", "#fce47a"),
        ("orange", "#f08420", "#ba5c12", "#fcb466"),
        ("pink", "#ec6aa8", "#b84480", "#faa8d0"),
        ("cyan", "#30c4d4", "#1c909e", "#8ceaf0"),
        ("black", "#565060", "#3c3844", "#847c90"),
    ),
    "brew": table(
        ("green", "#6cbc3a", "#468c26", "#b0e67c"),
        ("purple", "#9848c4", "#6e2e94", "#cc8cec"),
        ("blue", "#3490dc", "#2066a8", "#84c4f6"),
        ("red", "#c83c2c", "#94261c", "#ee7a62"),
        ("orange", "#e88a2c", "#b2621a", "#f8ba74"),
        ("brown", "#94623a", "#6a4224", "#bc8c62"),
        ("cream", "#ecdcb4", "#c4ae80", "#fbf4de"),
    ),
    "crystal": table(
        ("blue", "#28a4f4", "#1474cc", "#9ae4fc"),
        ("red", "#ec3c34", "#b01e24", "#fc9c8c"),
        ("green", "#3cbc4c", "#208a38", "#a4f09c"),
        ("purple", "#a450e0", "#7430ac", "#dcaafa"),
        ("yellow", "#f8c828", "#cc961a", "#fef09c"),
        ("orange", "#f88c28", "#c46014", "#fecb8c"),
        ("pink", "#f470b0", "#c04488", "#fec0dc"),
        ("white", "#dce8f0", "#acbecc", "#fbfdfe"),
    ),
    "spots": table(
        ("cream", "#fcf4dc"),
        ("yellow", "#f4d050"),
        ("blue", "#9ad4f4"),
        ("green", "#b4e48c"),
        ("pink", "#f8b8cc"),
        ("brown", "#8c5c38"),
    ),
    "band": table(
        ("gold", "#e4b338"),
        ("cream", "#f0e4c4"),
        ("red", "#c8322c"),
        ("blue", "#3a78bc"),
        ("green", "#5a9848"),
        ("black", "#4c4a52"),
    ),
    # The dark tone of a flame is its bright middle.
    "flame": table(
        ("orange", "#fa8418", "#e05a10", "#fdc420", "#fdee70"),
        ("blue", "#2c8cf0", "#1c64cc", "#8cdcfc", "#e0f8fe"),
        ("green", "#3cb848", "#248c38", "#b4f07c", "#eefcc8"),
        ("purple", "#a044dc", "#782cb0", "#e4a0fa", "#fae4fe"),
        ("red", "#ec3c24", "#b82018", "#fc9444", "#fed48c"),
        ("pink", "#f05ca8", "#c43c84", "#fcb8d8", "#fef0f6"),
    ),
    "candle-flame": table(
        ("yellow", "#fcc830", "#ee9818", "#fef4b8"),
        ("orange", "#fc8c24", "#dc6414", "#fee08c"),
        ("blue", "#4ca8f8", "#2878dc", "#ccf0fe"),
        ("green", "#6ccc54", "#40a03c", "#dcfab8"),
        ("purple", "#b06cec", "#8444c8", "#ecd4fe"),
    ),
    "glow": table(
        ("yellow", "#fccc34", "#f0a01c", "#fef0a0"),
        ("orange", "#fc9c34", "#e87018", "#fed89c"),
        ("blue", "#54b4f8", "#2c88dc", "#c0ecfe"),
        ("green", "#74d060", "#48a840", "#d0f8b0"),
        ("purple", "#b878ec", "#8c4cc8", "#e8ccfc"),
        ("red", "#f46450", "#cc3c30", "#fcbcac"),
        ("white", "#e4e8ea", "#b4bcc4", "#fcfdfd"),
    ),
    "apple": table(
        ("red", "#d8302a", "#a41c1e", "#f47c68"),
        ("green", "#84bc3c", "#5e9028", "#c4e484"),
        ("yellow", "#f0c838", "#c49820", "#fcec9c"),
        ("pink", "#ec8078", "#bc545c", "#fac0b4"),
        ("gold", "#e4b338", "#a87414", "#fcec9c"),
    ),
    "crust": table(
        ("golden", "#d8923c", "#a96622", "#f0bc70"),
        ("light", "#e8bc78", "#c08e4c", "#f8dca8"),
        ("brown", "#a4642c", "#78441a", "#c88c54"),
        ("dark-brown", "#74482c", "#50301c", "#987050"),
    ),
    "cheese": table(
        ("yellow", "#f8cc48", "#d89c24", "#fce890"),
        ("orange", "#f09c34", "#c4701c", "#fac87c"),
        ("cream", "#f4e6bc", "#d0ba84", "#fdf8e4"),
        ("blue", "#c4d4d8", "#94a8b4", "#ecf4f4"),
    ),
    "rind": table(
        ("orange", "#ec8624", "#b45e14"),
        ("yellow", "#e8b440"),
        ("red", "#c43c30"),
        ("brown", "#94643a"),
        ("black", "#54504e"),
        ("white", "#f0ece0"),
    ),
    "meat": table(
        ("brown", "#b4602c", "#84401a", "#d88c54"),
        ("golden", "#dc9840", "#ac6c24", "#f4c47c"),
        ("dark-brown", "#80482c", "#582e1a", "#a87454"),
        ("red", "#c04c3c", "#8c3028", "#e08470"),
    ),
    "rope": table(
        ("tan", "#d0a868", "#a07c42", "#ecd09c"),
        ("cream", "#ece0c0"),
        ("brown", "#94683e"),
        ("gray", "#a4a29c"),
        ("red", "#bc4034"),
        ("gold", "#e4b338"),
    ),
    "wax": table(
        ("cream", "#f4e8c4", "#d0bc8c", "#fefaea"),
        ("white", "#f6f4ee"),
        ("red", "#cc3c34"),
        ("yellow", "#eccc58"),
        ("green", "#64a058"),
        ("blue", "#5088c4"),
        ("purple", "#9468bc"),
        ("black", "#54525a"),
    ),
    "stone": table(
        ("gray", "#9a9c9e", "#6e7278", "#c0c2c2"),
        ("tan", "#c8ac80"),
        ("brown", "#92745a"),
        ("blue", "#7c98b0"),
        ("charcoal", "#66686f"),
        ("auburn", "#b06c50"),
        ("white", "#e0ded8"),
    ),
    "roof": table(
        ("red", "#b84432", "#842c20"),
        ("brown", "#8c6038"),
        ("blue", "#46709c"),
        ("green", "#5a8850"),
        ("gray", "#84868c"),
        ("yellow", "#d0a84c"),
        ("purple", "#785494"),
    ),
    "moss": table(
        ("green", "#6fa03c", "#4c7628", "#a0c868"),
        ("yellow", "#c4b040"),
        ("orange", "#cc8038"),
        ("teal", "#3c9484"),
        ("white", "#eef2f4", "#bccad6", "#ffffff"),
        ("purple", "#8c64a8"),
    ),
    "bark": table(
        ("brown", "#86603c", "#5e4026", "#a88058"),
        ("dark-brown", "#694a36"),
        ("gray", "#8c8680"),
        ("auburn", "#925034"),
        ("tan", "#b8905c"),
        ("blue", "#5c7490"),
        ("purple", "#785c80"),
    ),
    "birch-bark": table(
        ("white", "#f0ece0", "#c4beb0", "#fdfcf6"),
        ("cream", "#ecd8ac"),
        ("gray", "#b0aeac"),
        ("tan", "#d0a068"),
        ("pink", "#ecc4c0"),
    ),
    "leaves": table(
        ("green", "#4c9438", "#326c2a", "#80bc58"),
        ("teal", "#2c8474", "#1c5e56", "#64b09c"),
        ("light-green", "#8cbc44", "#64902c", "#bce07c"),
        ("yellow", "#e4bc34", "#b48a20", "#f8e084"),
        ("orange", "#e08030", "#ac5820", "#f4ac68"),
        ("red", "#c4402c", "#922a20", "#e47c60"),
        ("blue", "#3c7cac", "#28587e", "#7cb0d4"),
        ("purple", "#8054a4", "#5a387a", "#b08ccc"),
        ("white", "#e8f0f4", "#b4c8d8", "#ffffff"),
    ),
    "needles": table(
        ("green", "#317f48", "#1f5a34", "#68ac74"),
        ("teal", "#2f7f7c"),
        ("blue", "#4a7c98"),
        ("light-green", "#74a648"),
        ("yellow", "#d4ac3c"),
        ("brown", "#8c6440"),
        ("white", "#e8f0f4", "#b4c8d8", "#fefefe"),
    ),
    "stem": table(
        ("green", "#5f9a40", "#40702c"),
        ("light-green", "#94bc50"),
        ("teal", "#3c8c78"),
        ("brown", "#8c6c44"),
    ),
    "petals": table(
        ("blue", "#4c80dc", "#3258a8", "#90b8f4"),
        ("red", "#dc3c30", "#a42424", "#f48070"),
        ("yellow", "#f8d034", "#d09c1c", "#fef090"),
        ("white", "#f8f6ee", "#ccccd0", "#ffffff"),
        ("pink", "#f084ac", "#c05884", "#fabcd4"),
        ("purple", "#9c5cc8", "#703c98", "#cc9ce8"),
        ("orange", "#f49034", "#c4681c", "#fcc084"),
    ),
}


def starting(material, first):
    """The presets of a material with another one as the default."""
    rows = MATERIALS[material]
    return [r for r in rows if r[0] == first] + [r for r in rows if r[0] != first]
