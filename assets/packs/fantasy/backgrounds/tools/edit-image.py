# /// script
# dependencies = ["pillow"]
# ///
"""Changes a picture with a prompt, through the HTTP API of Draw Things.

MISE_ENV=art mise exec -- uv run --script assets/packs/fantasy/backgrounds/tools/edit-image.py \
  <picture.png> <out.png> <prompt.txt> <seed>

The model edits the picture that it gets: a prompt such as "Remove the tower.
Keep everything else exactly the same." changes only the tower. The API knows
no mask. The request is saved next to the result as `<out>.prompt.json`.
"""
import base64
import json
import os
import sys
import time
import urllib.error
import urllib.request

from PIL import Image

picture, out, prompt, seed = sys.argv[1:5]
url = os.environ.get("DRAW_THINGS_URL", "http://localhost:7860")
size = Image.open(picture).size
request = {
    "model": "qwen_image_2.1_turbo_q8p.ckpt",
    "sampler": "DDIM Trailing",
    "guidance_scale": 1,
    "shift": 6.5,
    "resolution_dependent_shift": False,
    "batch_size": 1,
    "batch_count": 1,
    "steps": 8,
    "strength": 1,
    "seed": int(seed),
    "prompt": " ".join(open(prompt).read().split()),
    "negative_prompt": "people, animals, text, border, fine texture, photo",
    "width": size[0],
    "height": size[1],
}
with open(picture, "rb") as f:
    images = [base64.b64encode(f.read()).decode()]
started = time.time()
try:
    answer = urllib.request.urlopen(
        urllib.request.Request(
            f"{url}/sdapi/v1/img2img",
            json.dumps({**request, "init_images": images}).encode(),
            {"Content-Type": "application/json"},
        ),
        timeout=900,
    )
except urllib.error.HTTPError as e:
    sys.exit(f"{e.code} {e.read().decode()[:600]}")
with open(out, "wb") as f:
    f.write(base64.b64decode(json.load(answer)["images"][0]))
with open(os.path.splitext(out)[0] + ".prompt.json", "w") as f:
    json.dump({**request, "init": picture}, f, indent=2)
print(out, f"{time.time() - started:.0f} s")
