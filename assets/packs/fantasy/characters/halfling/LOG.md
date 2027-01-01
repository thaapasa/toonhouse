# Halfling log

The halfling was made as
[jointed-characters.md](../../../../jointed-characters.md) describes.

The generated PNG files are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/characters/halfling/`.

He has two heads, which are the options of the piece setting `head` in
`rig.json`:

- `curious`, the default, is a young adult with small eyes and a crooked smile.
  His pieces are `head` and `head-front`.
- `classic` is the first head of the halfling, with large eyes and a round face.
  His pieces are `head-classic` and `head-classic-front`.

## Images

| Image            | Pieces                                                              |
| ---------------- | ------------------------------------------------------------------- |
| `heads-711`      | `head` and `head-front`, with their necks                           |
| `heads-413`      | `head-classic` and `head-classic-front`, with their necks           |
| `torso-402`      | `torso` and `torso-collar`                                          |
| `arm-402`        | `arm`, from an image that is 40% wider, and `hand`                  |
| `hand-open-401`  | `hand-open`                                                         |
| `hand-hold-401`  | `hand-hold`                                                         |
| `hand-point-403` | `hand-point`                                                        |
| `leg-401`        | `leg`, from an image that is 30% wider                              |
| `foot-401`       | `foot`, turned by 7 degrees                                         |
| `cloak-402`      | `cloak`, `cloak-inside`, and `cloak-cape`, 30% wider than the image |

## Redo the SVGs

From the repo root, with `$IMAGES` set to the folder above:

```sh
X=assets/packs/fantasy/characters/halfling
mise exec -- uv run --script $X/redraw/prep.py $IMAGES $IMAGES/flat
MISE_ENV=art mise exec -- uv run --script assets/tools/jointed/redraw.py $X $IMAGES/flat
python3 assets/tools/jointed/colors.py $X
```

## Fixes in prep.py

- The drawn eyes, brows, and mouths are painted over with skin. The renderer
  draws them.
- `heads-711` was generated at 1280x800, and the file is 1280x768. `prep.py`
  enlarges it, because another size gives another drawing. The whole prompt is
  in the `.prompt.json` next to the image. `generate.py` adds other words to the
  prompt in `prompts.json`, so it gives another drawing too.
- The shadow of a beard in `heads-711` is painted over, because it looks dirty
  in flat colors. So are the folds around the eyes and the mouth.
- The jaw in the front view of `heads-711` is a little rounder than in the
  image, where it is pointed.
- The nails turned into black spots, so they are painted over.
- The bare wrist and ankle are as wide on both pieces at the joint, and the end
  that hides under the other piece is narrower. Otherwise the outline shows a
  step.
- The hood and the shoulders of the cloak are the layer `cape`, which goes in
  front of the arm.
- The wrist of `hand-point-403` is made narrower, so that it fits the bare arm.

## Eyes

The eyes of the head `curious` have about the size of the eyes in the image:

```sh
E="mise exec -- uv run --script assets/tools/jointed/eye.py"
O="--shape calm --iris 0.52 --line 0.14 --lash 0 --glint 0.18 --rig $X/rig.json"
$E side 669 541 66 68 $O
$E left 319 565 102 62 $O
$E right 544 565 102 62 $O
```

The eyes of the head `classic` were made with these commands. `--rig` writes to
the default head, so leave it out and copy the result to the option by hand:

```sh
$E side 672 572 98 116 --line 0.12 --iris 0.42 --lash 0
$E left 348 596 130 116 --line 0.11 --iris 0.37 --lash 0
$E right 589 596 130 116 --line 0.11 --iris 0.37 --lash 0
```
