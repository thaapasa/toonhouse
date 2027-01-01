# Dwarf log

The dwarf was made as [jointed-characters.md](../../../../jointed-characters.md)
describes. The prompts are in `redraw/prompts.json`. The generated PNG files are
in `$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/characters/dwarf/`.

He has three heads, which are the options of the piece setting `head` in
`rig.json`:

- `proud`, the default, is bareheaded, with small eyes and one braid in the
  middle of a square beard. His pieces are `head` and `head-front`.
- `helmeted` is the same face with the helmet. The pieces `head-helmeted` and
  `head-helmeted-front` have only the hair below the helmet, and the layer
  `helmet` has the helmet. The neck, the beard, and the moustache are the files
  of `proud`.
- `classic` is the first head of the dwarf, with the helmet, large eyes, and two
  braids. His pieces are `head-classic` and `head-classic-front`.

## Images

| Image            | Pieces                                                                                                                      |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `heads-711`      | `head`, `head-front`, `head-helmeted`, and `head-helmeted-front`, with the layers `beard` and `moustache`                   |
| `heads-401`      | `head-classic` and `head-classic-front`, the side neck, both `moustache` layers, and the `helmet` layers of `head-helmeted` |
| `beard-401`      | both `beard` layers of `head-classic`, with the braids                                                                      |
| `torso-412`      | `torso`, `torso-collar`, `skirt`, turned by 7 degrees                                                                       |
| `leg-412`        | `leg`, `foot`                                                                                                               |
| `arm-412`        | `arm`, `hand`                                                                                                               |
| `hand-open-411`  | `hand-open`                                                                                                                 |
| `hand-hold-501`  | `hand-hold`                                                                                                                 |
| `hand-point-504` | `hand-point`                                                                                                                |
| `heads-bare-*`   | not used, because the face under the beard is only plain skin                                                               |
| `foot-411`       | not used, because the boot of `leg-412` matches the shaft better                                                            |

## Redo the SVGs

From the repo root, with `$IMAGES` set to the folder above:

```sh
X=assets/packs/fantasy/characters/dwarf
mise exec -- uv run --script $X/redraw/prep.py $IMAGES $IMAGES/flat
MISE_ENV=art mise exec -- uv run --script assets/tools/jointed/redraw.py $X $IMAGES/flat
python3 assets/tools/jointed/colors.py $X
```

## Fixes in prep.py

The heads `proud` and `helmeted`:

- `heads-711` was generated at 1280x800, and the file is 1280x768. `prep.py`
  enlarges it, because another size gives another drawing. The whole prompt is
  in the `.prompt.json` next to the image. `generate.py` adds other words to the
  prompt in `prompts.json`, so it gives another drawing too.
- The moustache, the nose in the front view, the hairline, the strands, the tip
  of the braid, and the neck are drawn. The rest of the outlines come from the
  image.
- The loose locks and the folds of the cheeks are left out.
- The helmet comes from `heads-401` and sits 20 pixels higher than on `classic`,
  to leave room for the brows. Its layer goes after `face` in the draw order, so
  that raised brows go under it.
- The short beard shows the edge of the chest. `prep.py` draws it without a
  step.

The head `classic` and the body:

- The short beard of the heads image is painted over with skin. The long beard
  with braids comes from an image of its own, and the moustache is a separate
  layer on top of the mouth.
- The rivets and the bright spot of the helmet are drawn.
- The skirt of the mail shirt is the lower part of the torso image, stretched to
  1.5 times its height, with a drawn level hem and the green edge of the tunic.
- The buckle is as gray as the mail, so its role comes from its place.
- The rings of the mail are drawn.
- The front view has no neck in the image, so it is drawn. The beard covers it.
- `head-classic-front-beard.json` has a higher `smooth` and `minArea`, to stay
  near 25 kB.
- The wrist of `hand-point-504` is made wider, so that it meets the wide cuff of
  the glove. Its scale and pivot are a compromise, because the hand is mirrored
  when the dwarf points back, and the end of the sleeve isn't symmetric.

## Eyes

The eyes of `proud` and `helmeted` have the size of the eyes in the image:

```sh
E="mise exec -- uv run --script assets/tools/jointed/eye.py"
O="--shape calm --iris 0.5 --line 0.17 --lash 0 --glint 0.16 --rig $X/rig.json"
$E side 680 416 62 48 $O
$E left 377 429 88 46 $O
$E right 599 429 88 46 $O
```

The eyes of `classic` were made with these commands. `--rig` writes to the
default head, so leave it out and copy the result to the option by hand:

```sh
$E side 684 438 88 80 --lash 0 --line 0.13
$E left 373 458 114 80 --lash 0 --line 0.13
$E right 603 458 114 80 --lash 0 --line 0.13
```

## Colors

The hair and the beard have their own settings. The eyebrows follow the hair,
and the bands of the braids follow the tunic.

The default hair and beard are `auburn`, as in `heads-711`. `red` has the colors
that the first drawings had.
