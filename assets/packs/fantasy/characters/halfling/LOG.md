# Halfling log

The halfling was made as
[jointed-characters.md](../../../../jointed-characters.md) describes.

The generated PNG files are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/characters/halfling/`.

## Images

| Image           | Pieces                                                              |
| --------------- | ------------------------------------------------------------------- |
| `heads-413`     | both heads with their necks; 401 to 403 looked too adult            |
| `torso-402`     | `torso` and `torso-collar`                                          |
| `arm-402`       | `arm`, from an image that is 40% wider, and `hand`                  |
| `hand-open-401` | `hand-open`                                                         |
| `hand-hold-401` | `hand-hold`                                                         |
| `leg-401`       | `leg`, from an image that is 30% wider                              |
| `foot-401`      | `foot`, turned by 7 degrees                                         |
| `cloak-402`     | `cloak`, `cloak-inside`, and `cloak-cape`, 30% wider than the image |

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
- The nails turned into black spots, so they are painted over.
- The bare wrist and ankle are as wide on both pieces at the joint, and the end
  that hides under the other piece is narrower. Otherwise the outline shows a
  step.
- The hood and the shoulders of the cloak are the layer `cape`, which goes in
  front of the arm.

## Eyes

```sh
E="mise exec -- uv run --script assets/tools/jointed/eye.py"
$E side 672 572 98 116 --line 0.12 --iris 0.42 --lash 0 --rig $X/rig.json
$E left 348 596 130 116 --line 0.11 --iris 0.37 --lash 0 --rig $X/rig.json
$E right 589 596 130 116 --line 0.11 --iris 0.37 --lash 0 --rig $X/rig.json
```
