# Elf log

The elf was made as [jointed-characters.md](../../../../jointed-characters.md)
describes.

The generated PNG files are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/characters/elf/`.

She has two heads, which are the options of the piece setting `head` in
`rig.json`:

- `ranger`, the default, is a grown-up woman with small eyes and one thick
  braid. Her pieces are `head` and `head-front`.
- `classic` is the first head of the elf, with large eyes and long loose hair.
  Her pieces are `head-classic` and `head-classic-front`.

## Images

| Image            | Pieces                                                              |
| ---------------- | ------------------------------------------------------------------- |
| `heads-711`      | `head` and `head-front`, with the layers `neck`, `long`, and `lock` |
| `heads-401`      | `head-classic` and `head-classic-front`, with the same layers       |
| `tunic-402`      | `torso` and `skirt`                                                 |
| `arm-402`        | `arm` and `hand`                                                    |
| `leg-401`        | `leg`, with the shaft of the boot                                   |
| `foot-401`       | `foot`                                                              |
| `hand-open-401`  | `hand-open`                                                         |
| `hand-hold-401`  | `hand-hold`                                                         |
| `hand-point-501` | `hand-point`                                                        |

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
- `heads-711` was generated at 1280x800, and the file is 1280x768. `prep.py`
  enlarges it, because another size gives another drawing. The whole prompt is
  in the `.prompt.json` next to the image. `generate.py` adds other words to the
  prompt in `prompts.json`, so it gives another drawing too.
- The braid of `heads-711` ends at the neck in the image, so `braid` draws it,
  with a tie and a tuft at its end. It is the layer `long`. It hangs at almost
  the same place in both views, so that it doesn't jump when the head turns. The
  tie has the color role `bodice`.
- The lines at the corners of the mouth in `heads-711` are left out, because
  they make the face look old at the size of the stage. Most of the strands of
  the hair are left out too.
- The hair ends at the shoulders in `heads-401`, so the long hair is drawn. The
  locks in front of the ears are drawn too, because theirs had too many lines.
- The laces of the bodice are too small to show, so they are painted over.
- The hips of the leg are narrower, or they show in front of the skirt.
- The skirt has no fold lines at the front of the hips, because they tangle when
  she sits.
- The nail of `hand-point-501` looks like dirt at the size of the stage, so it
  is painted over.

## Eyes

The eyes of the head `ranger` are a little larger than in the image:

```sh
E="mise exec -- uv run --script assets/tools/jointed/eye.py"
O="--shape calm --iris 0.5 --line 0.19 --lash 0.2 --glint 0.16 --rig $X/rig.json"
$E side 727 454 64 58 $O
$E left 332 470 110 56 $O
$E right 558 470 110 56 $O
```

`eye.py` draws the lash of a calm eye pointing up. In `rig.json`, the lash is
changed by hand so that it continues the line of the upper lid. It is the second
of the `lines` in each `eyeDrawing`.

The eyes of the head `classic` were made with these commands. `--rig` writes to
the default head, so leave it out and copy the result to the option by hand:

```sh
$E side 822 502 104 100 --line 0.13
$E left 344 505 132 98 --line 0.13
$E right 594 505 132 98 --line 0.13
```
