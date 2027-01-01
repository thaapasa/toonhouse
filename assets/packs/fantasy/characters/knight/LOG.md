# Knight log

The knight was made as
[jointed-characters.md](../../../../jointed-characters.md) describes. The
prompts are in `redraw/prompts.json`. The generated PNG files are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/characters/knight/`.

He has two heads, which are the options of the piece setting `head` in
`rig.json`:

- `seasoned`, the default, is a middle-aged man with stubble, small eyes, and a
  thin scar on the cheek. His pieces are `head` and `head-front`.
- `classic` is the first head of the knight, a young man with larger eyes. His
  pieces are `head-classic` and `head-classic-front`.

## Images

| Image            | Pieces                                                         |
| ---------------- | -------------------------------------------------------------- |
| `heads-711`      | `head` and `head-front`, with the layer `neck`                 |
| `heads-403`      | `head-classic` and `head-classic-front`, with the layer `neck` |
| `torso-411`      | `torso`, `torso-collar`, `skirt`                               |
| `leg-411`        | `leg`                                                          |
| `arm-413`        | `arm`, `hand`                                                  |
| `foot-412`       | `foot`, turned by 4 degrees to stand flat on the ground        |
| `hand-open-411`  | `hand-open`                                                    |
| `hand-hold-501`  | `hand-hold`                                                    |
| `hand-point-403` | `hand-point`                                                   |
| `skirt-*`        | not used, because the skirts were too long and had many frills |

## Redo the SVGs

From the repo root, with `$IMAGES` set to the folder above:

```sh
X=assets/packs/fantasy/characters/knight
mise exec -- uv run --script $X/redraw/prep.py $IMAGES $IMAGES/flat
MISE_ENV=art mise exec -- uv run --script assets/tools/jointed/redraw.py $X $IMAGES/flat
python3 assets/tools/jointed/colors.py $X
python3 $X/redraw/stubble.py
```

## Fixes in prep.py

- `heads-711` was generated at 1280x800, and the file is 1280x768. `prep.py`
  enlarges it, because another size gives another drawing. The whole prompt is
  in the `.prompt.json` next to the image. `generate.py` adds other words to the
  prompt in `prompts.json`, so it gives another drawing too.
- The stubble, the edges of the hair, and the ears of `heads-711` had rough
  edges, so `prep.py` draws them as smooth shapes with a few strands.
- Most wrinkles are left out, and the rest have the color `skin-shadow`. The
  scar has it too, because a darker line looks like dirt at the size of the
  stage. The image has the scar only in the front view, so `prep.py` adds it to
  the side view.
- The neck in `heads-711` is wider than the steel collar, so `prep.py` draws a
  narrower one.
- The skirt of the surcoat is the lower part of the torso image, stretched to
  1.4 times its height. The gold edge along the hem is drawn.
- The skirt gets narrower above the belt, so that it stays under the torso in a
  bow.
- The jaw of `heads-403` had only a shadow in the side view, so its line is
  drawn.
- The thigh is squeezed to 68% at the top, so that it stays under the surcoat.
- The shoe that the leg image shows is cut off, because the foot is a piece of
  its own.

## Eyes

The eyes of the head `seasoned` have the size of the eyes in the image:

```sh
E="mise exec -- uv run --script assets/tools/jointed/eye.py"
O="--shape calm --iris 0.5 --line 0.17 --lash 0 --glint 0.16 --rig $X/rig.json"
$E side 758 487 70 50 $O
$E left 375 497 94 46 $O
$E right 625 497 94 46 $O
```

The eyes of the head `classic` were made with these commands. `--rig` writes to
the default head, so leave it out and copy the result to the option by hand:

```sh
$E side 768 515 92 92 --lash 0 --line 0.12
$E left 370 530 124 86 --lash 0 --line 0.12
$E right 610 530 124 86 --lash 0 --line 0.12
```

## Colors

The stubble is the role `stubble`. `stubble.py` mixes its color from each skin
preset and a dark brown, so that it shows on light and dark skin. Run it each
time after `colors.py`, which removes the color.

The armor has a third tone, `armor-light`, for the bright stripes. The hands are
bare, as in the concept art, so they follow the skin.
