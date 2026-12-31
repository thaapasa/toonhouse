# Mage log

The mage was made as [jointed-characters.md](../../../../jointed-characters.md)
describes.

The generated PNG files are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/characters/mage/`.

## Images

| Image           | Pieces                                                                 |
| --------------- | ---------------------------------------------------------------------- |
| `heads-401`     | both heads, with the layers `neck`, `beard`, `moustache`, and `hat`    |
| `robe-402`      | `torso`, `torso-collar`, and `skirt`, from one image that is 20% wider |
| `arm-402`       | `arm`, `arm-inside`, and `hand`                                        |
| `hand-open-401` | `hand-open`                                                            |
| `hand-hold-402` | `hand-hold`                                                            |
| `foot-401`      | `foot`, turned by 2.1 degrees, with a longer shaft                     |
| `pouch-401`     | `skirt-pouch`                                                          |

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

- The front view is mirrored, so that the tip of the hat bends the same way in
  both views.
- The drawn eyes, brows, and mouths are painted over with skin. The renderer
  draws them.
- The robe is cut in two at the belt. The part of the skirt above the belt is
  narrower than the belt, or it would stick out behind the belt in a bow.
- The inside of the wide sleeve is a layer of its own, so that the hand comes
  out of the sleeve.

## Eyes

```sh
E="mise exec -- uv run --script assets/tools/jointed/eye.py"
$E side 646 574 84 82 --line 0.14 --lash 0 --rig $X/rig.json
$E left 440 578 104 80 --line 0.14 --lash 0 --rig $X/rig.json
$E right 630 578 104 80 --line 0.14 --lash 0 --rig $X/rig.json
```
