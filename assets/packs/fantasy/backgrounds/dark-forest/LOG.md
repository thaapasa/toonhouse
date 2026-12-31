# Dark forest: work log

A glade in an old forest on a clear blue night, with two huge trees, a pool, a
standing stone and a pale path. The layers are cut from one flat picture,
`picture.prompt.json`, seed 202.

## Layers

| Layer        | Depth | What it is                                                     |
| ------------ | ----- | -------------------------------------------------------------- |
| `far.svg`    | 0.25  | pale mist with slim blue trees                                 |
| `middle.svg` | 0.6   | the dark trees behind the glade, with holes between the trunks |
| `ground.svg` | 1     | the glade with the two big trees and their crowns              |
| `front.svg`  | 1     | the dark leaves at the bottom right                            |

## How the layers were made

`forest-clear` is the picture without the two big trees, and `forest-far`, an
edit of it, has only the misty forest. `forest-trees` has only the two trunks on
a transparent background, and its alpha is the mask of the trunks. The mask of
the crowns is the difference between the picture and `forest-clear`.

All layers are traced. The redraw was tried only for the castle.

The drawing has the colors of the night, so the forest is a blue night at the
default time, noon. The default sky is a blue gradient, which shows only in the
gap between the crowns. The path of the sun stays behind the trees.

## Size of the actors

A person is 0.8 times as tall as the distance of the feet below the horizon.

## Redo it

The pictures aren't in the repo. They are in
`$AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/backgrounds/`, with the
approved pictures in `src/` and the edits in `gen/`. The `.prompt.json` files
here have the prompts and the seeds. To make the layers again, run from the repo
root:

```sh
MISE_ENV=art mise exec -- uv run --script assets/packs/fantasy/backgrounds/dark-forest/cut.py $AGENTS_DIR/scratch/toonhouse/fantasy-pack-2026-12-31/backgrounds/
```

Then continue the bottom rows of two layers with `../tools/stretch.py`:
`far.svg` from y 580 and `middle.svg` from y 586. Without this, a straight edge
shows between the trees when the camera zooms in and looks up.

`cut.py` has the cuts and the trace settings of each layer, and
`../tools/layers.py` has the shared steps. See "Cutting a flat picture" in
[assets/CLAUDE.md](../../../../CLAUDE.md).

## What could be better

- If the user sets the time of day to night, the app tints the drawing on top of
  its own night colors, and the forest gets very dark.
