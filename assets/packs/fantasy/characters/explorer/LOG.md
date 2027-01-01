# Explorer log

The explorer is the first jointed character. She was made as
[jointed-characters.md](../../../../jointed-characters.md) describes, before
that recipe existed, so her image prompts are in `.prompt.json` files instead of
a `prompts.json`.

The generated PNG files are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/characters/explorer/`.

She has two heads, which are the options of the piece setting `head` in
`rig.json`:

- `friendly`, the default, is a woman of about thirty with a side fringe and a
  short ponytail. Her pieces are `head` and `head-front`.
- `classic` is the first head of the explorer, with large eyes and blush. Her
  pieces are `head-classic` and `head-classic-front`.

## Images

| Image       | Pieces                                                         |
| ----------- | -------------------------------------------------------------- |
| `heads-712` | `head` and `head-front`, with the layers `neck` and `long`     |
| `heads-401` | `head-classic` and `head-classic-front`, with the layer `neck` |
| `torso-412` | `torso`, `torso-collar`                                        |
| `leg-411`   | `leg`                                                          |
| `arm-411`   | `arm`, `hand`                                                  |
| `open-411`  | `hand-open`                                                    |
| `fist-501`  | `hand-hold`; seeds 502 and 503 were tried too                  |
| `point-622` | `hand-point`                                                   |
| `boot-411`  | `foot`, turned by 5.3 degrees to stand flat on the ground      |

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
- The loose hairs of `heads-401` in front of the ear made a tangle of short
  lines. One drawn lock covers them.
- `heads-712` was generated at 1280x800, and the file is 1280x768. `prep.py`
  enlarges it, because another size gives another drawing.
- The hair of `heads-712` has many fine strands. `prep.py` draws the locks of
  the fringe and only a few strands.
- Of the nose, only the small marks of the nostrils are left. The lines at the
  corners of the mouth and the freckles are painted over.
- The neck of `heads-712` gets wide at the shoulders, so `prep.py` draws one
  that ends under the scarf.
- The ponytail is the layer `long`, which hangs in front of the hood. In the
  front view it is larger than in the image, where it hardly shows.
- The edge of the hood had a gap at the top, which the hair of `classic` covers.
  `prep.py` closes it.
- The hair of `heads-401` is darker than in the image. Its color comes from
  `roles.json`.
- The buckle of the belt stuck out in front of the jacket, so it is cut off.
- The waist of the trousers was wider than the jacket, so it is squeezed to 84%.
- The back edge of the sleeve was ragged. `shade_back` with `line` draws it
  again.
- The nail of `point-622` looks like dirt at the size of the stage, so it is
  painted over.

## Eyes

The eyes of the head `friendly` are about 12% larger than in the image:

```sh
E="mise exec -- uv run --script assets/tools/jointed/eye.py"
O="--shape calm --iris 0.5 --line 0.24 --lash 0.22 --glint 0.18 --rig $X/rig.json"
$E side 776 460 66 56 $O
$E left 236 480 106 53 $O
$E right 458 480 106 53 $O
```

The lash that `eye.py` draws points up too steeply on these eyes, so its line in
`eyeDrawing.lines` is replaced by hand. Replace it again after you run the
commands. `--lash 0.22` makes room for it in `eyeClip`:

| Eye   | Line, with the width 8     |
| ----- | -------------------------- |
| side  | `M752 465Q743 468 734 462` |
| left  | `M194 481Q183 486 172 481` |
| right | `M500 481Q511 486 522 481` |

The eyes of the head `classic` were made with these commands. `--rig` writes to
the default head, so leave it out and copy the result to the option by hand:

```sh
$E side 790 548 104 106 --line 0.14
$E left 369 572 132 100 --line 0.14
$E right 616 570 132 100 --line 0.14
```

These eyes are larger than in the image, so that the whites show at the size of
the stage.
