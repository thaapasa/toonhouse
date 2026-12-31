# Elf log

The elf was made as [jointed-characters.md](../../../../jointed-characters.md)
describes.

The generated PNG files are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/characters/elf/`.

## Images

| Image           | Pieces                                                 |
| --------------- | ------------------------------------------------------ |
| `heads-401`     | both heads, with the layers `neck`, `long`, and `lock` |
| `tunic-402`     | `torso` and `skirt`                                    |
| `arm-402`       | `arm` and `hand`                                       |
| `leg-401`       | `leg`, with the shaft of the boot                      |
| `foot-401`      | `foot`                                                 |
| `hand-open-401` | `hand-open`                                            |
| `hand-hold-401` | `hand-hold`                                            |

`prep.py` draws the `cloak` with its layers `inside`, `lining`, and `cape`,
without an image. The generated cloaks have the hood up.

## Redo the SVGs

From the repo root, with `$IMAGES` set to the folder above:

```sh
X=assets/packs/fantasy/characters/elf
mise exec -- uv run --script $X/redraw/prep.py $IMAGES $IMAGES/flat
MISE_ENV=art mise exec -- uv run --script assets/tools/jointed/redraw.py $X $IMAGES/flat
python3 assets/tools/jointed/colors.py $X
```

## Fixes in prep.py

- The drawn eyes, brows, and mouths are painted over with skin. The renderer
  draws them.
- The hair ends at the shoulders in the image, so the long hair is drawn. The
  locks in front of the ears are drawn too, because theirs had too many lines.
- The laces of the bodice are too small to show, so they are painted over.
- The hips of the leg are narrower, or they show in front of the skirt.
- The skirt has no fold lines at the front of the hips, because they tangle when
  she sits.

## Eyes

```sh
E="mise exec -- uv run --script assets/tools/jointed/eye.py"
$E side 822 502 104 100 --line 0.13 --rig $X/rig.json
$E left 344 505 132 98 --line 0.13 --rig $X/rig.json
$E right 594 505 132 98 --line 0.13 --rig $X/rig.json
```
