# Mage log

The mage was made as [jointed-characters.md](../../../../jointed-characters.md)
describes.

The generated PNG files are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/characters/mage/`.

He has two heads, which are the options of the piece setting `head` in
`rig.json`:

- `wise`, the default, is a calm old man with small eyes and a worn hat without
  a band. His pieces are `head` and `head-front`.
- `classic` is the first head of the mage, with large eyes and a band on the
  hat. His pieces are `head-classic` and `head-classic-front`. The setting
  `hat-band` changes only this head.

## Images

| Image            | Pieces                                                                           |
| ---------------- | -------------------------------------------------------------------------------- |
| `heads-711`      | `head` and `head-front`, with the layers `neck`, `beard`, `moustache`, and `hat` |
| `heads-401`      | `head-classic` and `head-classic-front`, with the same layers                    |
| `robe-402`       | `torso`, `torso-collar`, and `skirt`, from one image that is 20% wider           |
| `arm-402`        | `arm`, `arm-inside`, and `hand`                                                  |
| `hand-open-401`  | `hand-open`                                                                      |
| `hand-hold-402`  | `hand-hold`                                                                      |
| `hand-point-403` | `hand-point`                                                                     |
| `foot-401`       | `foot`, turned by 2.1 degrees, with a longer shaft                               |
| `pouch-401`      | `skirt-pouch`                                                                    |

`prep.py` draws the `leg` without an image. It is a narrow under-robe that joins
the boot to the robe when a foot swings out in front of the hem.

## Redo the SVGs

From the repo root, with `$IMAGES` set to the folder above:

```sh
X=assets/packs/fantasy/characters/mage
mise exec -- uv run --script $X/redraw/prep.py $IMAGES $IMAGES/flat
MISE_ENV=art mise exec -- uv run --script assets/tools/jointed/redraw.py $X $IMAGES/flat
python3 assets/tools/jointed/colors.py $X
```

## Fixes in prep.py

- `heads-711` was generated at 1280x800, and the file is 1280x768. `prep.py`
  enlarges it, because another size gives another drawing. The whole prompt is
  in the `.prompt.json` next to the image. `generate.py` adds other words to the
  prompt in `prompts.json`, so it gives another drawing too.
- The image has thin outlines and fine hair. The lines are made thicker, and the
  strands of the hair and the beard are drawn in `prep.py`, with only a few
  left.
- The side view of `heads-711` shows a bit of the far eye and the far brow. They
  are painted over with the inside of the brim.
- The tip of the beard is cut off in the front view of `heads-711`, and the left
  side of the nose is missing. `prep.py` draws them.
- The front view of `heads-401` is mirrored, so that the tip of the hat bends
  the same way in both views.
- The drawn eyes, brows, and mouths are painted over with skin. The renderer
  draws them.
- The line at the front edge of the robe had a gap below the neck. `prep.py`
  draws the line there.
- The robe is cut in two at the belt. The part of the skirt above the belt is
  narrower than the belt, or it would stick out behind the belt in a bow.
- The inside of the wide sleeve is a layer of its own, so that the hand comes
  out of the sleeve.
- The nail and the creases of the finger in `hand-point-403` look like dirt at
  the size of the stage, so they are painted over.

## Eyes

The eyes of the head `wise` have the size of the eyes in the image:

```sh
E="mise exec -- uv run --script assets/tools/jointed/eye.py"
O="--shape calm --iris 0.5 --line 0.17 --lash 0 --glint 0.16 --rig $X/rig.json"
$E side 683 517 62 50 $O
$E left 366 520 82 43 $O
$E right 551 519 82 43 $O
```

His brows have the color role `hair-shadow`, because the gray of the hair is
hard to see on the skin. They have `bushy` 0.5 in both views, like the brows in
the image. The brows of `classic` are plain strokes.

The eyes of the head `classic` were made with these commands. `--rig` writes to
the default head, so leave it out and copy the result to the option by hand:

```sh
$E side 646 574 84 82 --line 0.14 --lash 0
$E left 440 578 104 80 --line 0.14 --lash 0
$E right 630 578 104 80 --line 0.14 --lash 0
```
