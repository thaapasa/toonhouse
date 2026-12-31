# Knight log

The knight was made as
[jointed-characters.md](../../../../jointed-characters.md) describes. The
prompts are in `redraw/prompts.json`. The generated PNG files are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/characters/knight/`.

## Images

| Image           | Pieces                                                         |
| --------------- | -------------------------------------------------------------- |
| `heads-403`     | `head`, `head-neck`, `head-front`, `head-front-neck`           |
| `torso-411`     | `torso`, `torso-collar`, `skirt`                               |
| `leg-411`       | `leg`                                                          |
| `arm-413`       | `arm`, `hand`                                                  |
| `foot-412`      | `foot`, turned by 4 degrees to stand flat on the ground        |
| `hand-open-411` | `hand-open`                                                    |
| `hand-hold-501` | `hand-hold`                                                    |
| `skirt-*`       | not used, because the skirts were too long and had many frills |

## Redo the SVGs

From the repo root, with `$IMAGES` set to the folder above:

```sh
X=assets/packs/fantasy/characters/knight
mise exec -- uv run --script $X/redraw/prep.py $IMAGES $IMAGES/flat
MISE_ENV=art mise exec -- uv run --script assets/tools/jointed/redraw.py $X $IMAGES/flat
python3 assets/tools/jointed/colors.py $X
```

## Fixes in prep.py

- The skirt of the surcoat is the lower part of the torso image, stretched to
  1.4 times its height. The gold edge along the hem is drawn.
- The skirt gets narrower above the belt, so that it stays under the torso in a
  bow.
- The jaw had only a shadow in the side view, so its line is drawn.
- The thigh is squeezed to 68% at the top, so that it stays under the surcoat.
- The shoe that the leg image shows is cut off, because the foot is a piece of
  its own.

## Eyes

```sh
E="mise exec -- uv run --script assets/tools/jointed/eye.py"
$E side 768 515 92 92 --lash 0 --line 0.12 --rig $X/rig.json
$E left 370 530 124 86 --lash 0 --line 0.12 --rig $X/rig.json
$E right 610 530 124 86 --lash 0 --line 0.12 --rig $X/rig.json
```

## Colors

The armor has a third tone, `armor-light`, for the bright stripes. The hands are
bare, as in the concept art, so they follow the skin.
