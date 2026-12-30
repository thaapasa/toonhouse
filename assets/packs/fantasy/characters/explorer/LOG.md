# Explorer log

The explorer is the first jointed character. She was made as
[jointed-characters.md](../../../../jointed-characters.md) describes, before
that recipe existed, so her image prompts are in `.prompt.json` files instead of
a `prompts.json`.

The generated PNG files are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/characters/explorer/`.

## Images

| Image       | Pieces                                                    |
| ----------- | --------------------------------------------------------- |
| `heads-401` | `head`, `head-neck`, `head-front`, `head-front-neck`      |
| `torso-412` | `torso`, `torso-collar`                                   |
| `leg-411`   | `leg`                                                     |
| `arm-411`   | `arm`, `hand`                                             |
| `open-411`  | `hand-open`                                               |
| `fist-501`  | `hand-hold`; seeds 502 and 503 were tried too             |
| `boot-411`  | `foot`, turned by 5.3 degrees to stand flat on the ground |

## Redo the SVGs

From the repo root, with `$IMAGES` set to the folder above:

```sh
X=assets/packs/fantasy/characters/explorer
mise exec -- uv run --script $X/redraw/prep.py $IMAGES $IMAGES/flat
MISE_ENV=art mise exec -- uv run --script assets/tools/jointed/redraw.py $X $IMAGES/flat
python3 assets/tools/jointed/colors.py $X
```

## Fixes in prep.py

- The drawn eyes, brows, and mouths are painted over with skin. The renderer
  draws them.
- The loose hairs in front of the ear made a tangle of short lines. One drawn
  lock covers them.
- The hair is darker than in the image. Its color comes from `roles.json`.
- The buckle of the belt stuck out in front of the jacket, so it is cut off.
- The waist of the trousers was wider than the jacket, so it is squeezed to 84%.
- The back edge of the sleeve was ragged. `shade_back` with `line` draws it
  again.

## Eyes

```sh
E="mise exec -- uv run --script assets/tools/jointed/eye.py"
$E side 790 548 104 106 --line 0.14 --rig $X/rig.json
$E left 369 572 132 100 --line 0.14 --rig $X/rig.json
$E right 616 570 132 100 --line 0.14 --rig $X/rig.json
```

The eyes are larger than in the image, so that the whites show at the size of
the stage.
