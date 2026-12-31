# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""Draws the pictures that you check a jointed character with.

Usage, from the repo root:
  mise exec -- uv run --script assets/tools/jointed/sheet.py \
    <folder of the character> <folder for the pictures> [body|motions|changes|holds|faces|colors ...]

  body.png     the side view, the head to the camera, and the bones, at a large size
  motions.png  one row for each clip
  changes.png  the moments after one clip changes to the next
  holds.png    props in each hand while it walks, picking up a lantern, waving, and
               a staff and a sword in the other clips
  faces.png    each expression in both views, at rest and talking, and the blinks
  colors.png   one row for each color setting
"""

import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

EXPRESSIONS = ["neutral", "happy", "sad", "angry", "surprised", "scared", "sleepy"]

if len(sys.argv) < 3:
    sys.exit(__doc__)
character, out = Path(sys.argv[1]), Path(sys.argv[2])
rig = json.loads((character / "rig.json").read_text())


def scale(part):
    s = rig["scales"].get(part, 1)
    return s if isinstance(s, dict) else {"x": s, "y": s}


def below(part, point):
    """How far a point is below the pivot of its part, in rig pixels."""
    return (point["y"] - rig["parts"][part]["pivot"]["y"]) * scale(part)["y"]


leg = below("leg", rig["leg"]["ankle"]) if "leg" in rig["parts"] else rig["leg"]["ankle"]["y"]
neck = (
    -below("foot", rig["foot"]["heel"])
    - leg
    + rig["hips"]["waist"]["y"]
    + below("torso", rig["torso"]["neck"])
)
top = neck - rig["parts"]["head"]["pivot"]["y"] * scale("head")["y"]
wide = rig["parts"]["head"]["width"] * scale("head")["x"]
tall = -top + 90
body = f"--box={-0.42 * tall:.0f},{top - 60:.0f},{0.84 * tall:.0f},{tall:.0f}"
head = f"--box={-wide * 0.75:.0f},{top - 10:.0f},{wide * 1.5:.0f},{neck - top + 50:.0f}"


def draw(name, *options):
    path = out / f"tmp-{name}.png"
    subprocess.run(
        ["node", "scripts/render-rig.ts", str(character), str(path), *options],
        check=True, stdout=subprocess.DEVNULL,
    )  # fmt: skip
    return path


def stack(name, rows, across=False):
    """Joins the pictures of the rows, each a list of options, into one."""
    with ThreadPoolExecutor(6) as pool:
        paths = list(pool.map(lambda r: draw(f"{name}-{r[0]}", *r[1]), enumerate(rows)))
    images = [Image.open(p).convert("RGB") for p in paths]
    if across:
        size = (sum(i.width for i in images), max(i.height for i in images))
    else:
        size = (max(i.width for i in images), sum(i.height for i in images))
    sheet = Image.new("RGB", size, "white")
    at = 0
    for i in images:
        sheet.paste(i, (at, 0) if across else (0, at))
        at += i.width if across else i.height
    sheet.save(out / f"{name}.png")
    for p in paths:
        p.unlink()
    print(out / f"{name}.png")


def draw_body():
    stack("body", [[body], [body, "--camera"], [body, "--bones"]], across=True)


def draw_motions():
    times = {
        "idle": "0,0.5,1,1.5,2,2.5,3,3.5",
        "walk": "0,0.15,0.3,0.45,0.6,0.75,0.9,1.05",
        "wave": "0,0.2,0.4,0.6,0.8,1,1.2,1.4",
        "bow": "0,0.3,0.6,0.9,1.3,1.7,2,2.3",
        "sit": "0,0.5,1,1.5,2,2.5,3,3.5",
        "crouch": "0,0.5,1,1.5,2,2.5,3,3.5",
        "dance": "0,0.4,0.8,1.6,2.1,2.3,2.75,3.75",
    }
    small = [body, "--scale", "0.4"]
    stack("motions", [["--clip", c, "--at", t, *small] for c, t in times.items()])


def draw_changes():
    small = ["--scale", "0.4", body]
    changes = ["walk 0 360; bow 1", "idle 0; sit 1", "sit 0; walk 1 360", "bow 0; crouch 1", "wave 0; dance 1"]
    times = "0.95,1.05,1.15,1.3,1.45,1.6,1.9,2.2"
    stack("changes", [["--script", c, "--at", times, *small] for c in changes])


def draw_holds():
    props = Path("assets/packs/fantasy/props")
    # Raised blades and long staffs reach far outside the box of the body.
    wide_body = f"--box={-0.5 * tall:.0f},{top - 0.6 * tall:.0f},{tall:.0f},{1.6 * tall:.0f}"
    small = [wide_body, "--scale", "0.3"]
    rows = []
    for near, far in [("sword", "shield"), ("lantern", "torch"), ("staff", "bottle"), ("bread", "axe")]:
        held = ["--hold", f"{props / near} near", "--hold", f"{props / far} far"]
        rows.append(["--clip", "walk", "--at", "0,0.15,0.3,0.45,0.6,0.75,0.9,1.05", *held, *small])
    pick = ["--hold", f"{props / 'lantern'} near 0.5 5", f"--prop-at={0.2 * tall:.0f},0"]
    rows.append(["--clip", "idle", "--at", "0.4,0.7,1,1.3,1.6,2,4.4,4.8", *pick, *small])
    rows.append(["--clip", "walk", "--at", "0.4,0.7,1,1.3,1.6,1.9,2.2,2.6", "--wave", "far 0.5 2.5", *small])
    armed = ["--hold", f"{props / 'staff'} near", "--hold", f"{props / 'sword'} far"]
    for clip in ("bow", "sit", "crouch", "dance"):
        rows.append(["--clip", clip, "--at", "0,0.3,0.6,0.9,1.3,1.7,2,2.3", *armed, *small])
    stack("holds", rows)


def draw_faces():
    rows = []
    for view in ([], ["--camera"]):
        for talk in ("0", "0.8"):
            for e in EXPRESSIONS:
                rows.append([*view, "--face", e, "--talk", talk, head])
        for blink in ("0.5", "1"):
            rows.append([*view, "--blink", blink, head])
    # A row for each expression would be too tall, so the pictures go in a grid.
    with ThreadPoolExecutor(6) as pool:
        paths = list(pool.map(lambda r: draw(f"faces-{r[0]}", *r[1]), enumerate(rows)))
    images = [Image.open(p).convert("RGB") for p in paths]
    w, h = images[0].size
    columns = len(EXPRESSIONS)
    order = [*range(0, 14), *range(16, 30), 14, 15, 30, 31]
    sheet = Image.new("RGB", (w * columns, h * 5), "white")
    for i, k in enumerate(order):
        sheet.paste(images[k], (i % columns * w, i // columns * h))
    sheet.save(out / "faces.png")
    for p in paths:
        p.unlink()
    print(out / "faces.png")


def draw_colors():
    slim = f"--box={-0.21 * tall:.0f},{top - 20:.0f},{0.42 * tall:.0f},{tall - 40:.0f}"

    def view(setting):
        return [head] if setting in ("skin", "hair", "eyes", "beard") else [slim, "--scale", "0.5"]

    settings = rig["colorSettings"]
    pictures = [(r, c, s["id"], p["id"]) for r, s in enumerate(settings) for c, p in enumerate(s["presets"])]  # fmt: skip
    with ThreadPoolExecutor(6) as pool:
        paths = list(
            pool.map(
                lambda q: draw(f"colors-{q[0]}-{q[1]}", "--camera", *view(q[2]), "--colors", f"{q[2]}={q[3]}"),
                pictures,
            )
        )
    images = [Image.open(p).convert("RGB") for p in paths]
    w = max(i.width for i in images)
    heights = [max(i.height for q, i in zip(pictures, images) if q[0] == r) for r in range(len(settings))]
    sheet = Image.new("RGB", (w * (1 + max(q[1] for q in pictures)), sum(heights)), "white")
    for (r, c, *_), i in zip(pictures, images):
        sheet.paste(i, (c * w, sum(heights[:r])))
    sheet.save(out / "colors.png")
    for p in paths:
        p.unlink()
    print(out / "colors.png")


SHEETS = {
    "body": draw_body, "motions": draw_motions, "changes": draw_changes,
    "holds": draw_holds, "faces": draw_faces, "colors": draw_colors,
}  # fmt: skip

out.mkdir(parents=True, exist_ok=True)
for name in sys.argv[3:] or SHEETS:
    SHEETS[name]()
