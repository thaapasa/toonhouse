# Dwarf log

The dwarf was made as [jointed-characters.md](../../../../jointed-characters.md)
describes. The prompts are in `redraw/prompts.json`. The generated PNG files are
in `$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/characters/dwarf/`.

## Images

| Image           | Pieces                                                           |
| --------------- | ---------------------------------------------------------------- |
| `heads-401`     | both heads, the side neck, and both `moustache` layers           |
| `beard-401`     | both `beard` layers, with the braids                             |
| `torso-412`     | `torso`, `torso-collar`, `skirt`, turned by 7 degrees            |
| `leg-412`       | `leg`, `foot`                                                    |
| `arm-412`       | `arm`, `hand`                                                    |
| `hand-open-411` | `hand-open`                                                      |
| `hand-hold-501` | `hand-hold`                                                      |
| `heads-bare-*`  | not used, because the face under the beard is only plain skin    |
| `foot-411`      | not used, because the boot of `leg-412` matches the shaft better |

## Redo the SVGs

From the repo root, with `$IMAGES` set to the folder above:

```sh
X=assets/packs/fantasy/characters/dwarf
mise exec -- uv run --script $X/redraw/prep.py $IMAGES $IMAGES/flat
MISE_ENV=art mise exec -- uv run --script assets/tools/jointed/redraw.py $X $IMAGES/flat
python3 assets/tools/jointed/colors.py $X
```

## Fixes in prep.py

- The short beard of the heads image is painted over with skin. The long beard
  with braids comes from an image of its own, and the moustache is a separate
  layer on top of the mouth.
- The rivets and the bright spot of the helmet are drawn.
- The skirt of the mail shirt is the lower part of the torso image, stretched to
  1.5 times its height, with a drawn level hem and the green edge of the tunic.
- The buckle is as gray as the mail, so its role comes from its place.
- The rings of the mail are drawn.
- The front view has no neck in the image, so it is drawn. The beard covers it.
- `head-front-beard.json` has a higher `smooth` and `minArea`, to stay near 25
  kB.

## Eyes

```sh
E="mise exec -- uv run --script assets/tools/jointed/eye.py"
$E side 684 438 88 80 --lash 0 --line 0.13 --rig $X/rig.json
$E left 373 458 114 80 --lash 0 --line 0.13 --rig $X/rig.json
$E right 603 458 114 80 --lash 0 --line 0.13 --rig $X/rig.json
```

## Colors

The hair and the beard have their own settings. The eyebrows follow the hair,
and the bands of the braids follow the tunic.
